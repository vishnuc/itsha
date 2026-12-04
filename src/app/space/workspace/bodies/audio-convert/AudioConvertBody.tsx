"use client";
import { useEffect, useRef, useState } from "react";
import { useWidget } from "../../widget-context.tsx";
import { usePanelCommand, describePanelFiles, settlePanelRender } from "../../../../../local/adapters/unit_5faf58fc95d2bd86.ts";
import { ScrollDropZone, Bar, useCoarse } from "../others/ui.tsx";
import { IconBtn, Notice, SK, bytes, clock } from "../studio/Studio.tsx";
import { ConverterFile, ConverterFoot, ConverterFrame, fileStatus, outputMeta } from "../image-convert/converter-frame.tsx";
import { OutputPreview, QueueUndo, useKeptState, useQueueUndo } from "../image-convert/queue-tools.tsx";
import { mediaArchive } from "../image-convert/archive.ts";
import AudioOptions from "./Options.tsx";
import { ACCEPT, DEFAULT_SETTINGS, check, decode, inspectAudio, estimatedAudioSize, download, encode, fileProblem, filename, original, pause, reason, type AudioInfo, type Settings } from "./engine.ts";
import "./audio-convert.css";
type Item = {
    id: number;
    file: File;
    status: string;
    progress: number;
    duration?: number;
    info?: AudioInfo;
    error?: string;
    output?: {
        blob: Blob;
        name: string;
    };
};
const MAX_OUTPUT = 128 * 1024 * 1024;
let nextId = 0;
const reviveItems = (items: Item[]) => items.map(item => item.output || item.error || item.status === "Ready" ? item : { ...item, status: "Ready", progress: 0 });
export default function AudioConvertBody({ wkey }: {
    wkey: string;
}) {
    const widget = useWidget(), canEdit = widget?.canEdit ?? false, coarse = useCoarse();
    const keep = widget?.id ?? wkey;
    const [items, setItems] = useKeptState<Item[]>(keep, "items", [], reviveItems), [settings, setSettings] = useKeptState<Settings>(keep, "settings", DEFAULT_SETTINGS);
    const [busy, setBusy] = useState(false), [error, setError] = useState(""), [dropping, setDropping] = useState(false), [notice, setNotice] = useState("");
    const undo = useQueueUndo(items, setItems), [previewId, setPreviewId] = useState<number>(), [phase, setPhase] = useState<"opening" | "converting" | "zip">("converting");
    const alive = useRef(true);
    const files = useRef<HTMLInputElement>(null), job = useRef<AbortController | null>(null), depth = useRef(0);
    useEffect(() => { alive.current = true; return () => { alive.current = false; job.current?.abort(); }; }, []);
    useEffect(() => {
        if (!canEdit)
            job.current?.abort();
    }, [canEdit]);
    function update(id: number, patch: Partial<Item>) {
        if (!alive.current)
            return;
        setItems(current => current.map(item => item.id === id ? { ...item, ...patch } : item));
    }
    async function add(incoming: File[]) {
        if (job.current || !canEdit || !incoming.length)
            return;
        setError("");
        setNotice("");
        if (incoming.length + items.length > 20) {
            setError("Choose up to 20 files at a time.");
            return;
        }
        if ([...items.map(item => item.file), ...incoming].reduce((sum, file) => sum + file.size, 0) > 2 * 1024 ** 3) {
            setError("The queue exceeds 2 GB. Convert a smaller batch.");
            return;
        }
        undo.forget();
        setPreviewId(undefined);
        const added = incoming.map(file => { const error = fileProblem(file); return { id: ++nextId, file, status: error ? "Unsupported" : "Waiting", progress: 0, error: error || undefined }; });
        setItems(current => [...current, ...added]);
        const controller = new AbortController();
        job.current = controller;
        setBusy(true);
        setPhase("opening");
        try {
            for (const item of added) {
                check(controller.signal);
                if (item.error)
                    continue;
                update(item.id, { status: "Opening" });
                try {
                    const info = await inspectAudio(item.file, controller.signal);
                    check(controller.signal);
                    update(item.id, { info, duration: info.duration, status: "Ready" });
                }
                catch (e) {
                    check(controller.signal);
                    update(item.id, { status: "Needs attention", error: reason(e) });
                }
            }
        }
        catch (e) {
            if (!controller.signal.aborted && alive.current)
                setError(reason(e));
        }
        finally {
            if (alive.current) {
                setItems(current => current.map(item => ["Opening", "Waiting"].includes(item.status) ? { ...item, status: "Ready" } : item));
                setBusy(false);
            }
            if (job.current === controller)
                job.current = null;
        }
    }
    function changeSettings(next: Settings) {
        if (!job.current && canEdit) {
            undo.forget();
            setPreviewId(undefined);
            setSettings(next);
            setItems(current => current.map(item => ({ ...item, output: undefined, error: fileProblem(item.file) || undefined, status: fileProblem(item.file) ? "Unsupported" : "Ready", progress: 0 })));
            setNotice("");
        }
    }
    async function convert() {
        if (job.current || !items.length || !canEdit)
            return;
        const controller = new AbortController();
        job.current = controller;
        setBusy(true);
        setPhase("converting");
        setError("");
        setNotice("");
        undo.forget();
        setPreviewId(undefined);
        let active: number | null = null, outputBytes = items.reduce((sum, item) => sum + (item.output?.blob.size ?? 0), 0), completed = 0;
        const usedNames = new Set(items.flatMap(item => item.output ? [item.output.name.toLowerCase()] : []));
        setItems(current => current.map(item => item.output ? item : ({ ...item, progress: 0, status: fileProblem(item.file) ? "Unsupported" : "Waiting" })));
        try {
            for (const item of items) {
                check(controller.signal);
                if (fileProblem(item.file) || item.output)
                    continue;
                if (outputBytes >= MAX_OUTPUT)
                    throw new Error("Batch output memory is full. Download and remove completed files before continuing.");
                active = item.id;
                update(item.id, { status: "Opening", progress: 0, error: undefined });
                try {
                    const audio = await decode(item.file, controller.signal, progress => update(item.id, { progress: progress * .35 }), settings.metadata === "keep" && settings.format !== "wav");
                    check(controller.signal);
                    update(item.id, { status: "Converting", duration: audio.duration, info: { duration: audio.duration, rate: audio.rate, channels: audio.channels.length } });
                    const blob = await encode(audio, original(audio), settings, controller.signal, progress => update(item.id, { progress: .35 + progress * .65 }), MAX_OUTPUT - outputBytes);
                    check(controller.signal);
                    if (outputBytes + blob.size > MAX_OUTPUT)
                        throw new Error("This batch exceeds the 128 MB output limit. Download the completed files, then convert a smaller batch.");
                    outputBytes += blob.size;
                    completed++;
                    const base = filename(item.file.name, "converted", settings.format);
                    let name = base, suffix = 2;
                    while (usedNames.has(name.toLowerCase()))
                        name = base.replace(/(\.[^.]+)$/, `-${suffix++}$1`);
                    usedNames.add(name.toLowerCase());
                    update(item.id, { status: "Done", progress: 1, output: { blob, name } });
                }
                catch (e) {
                    check(controller.signal);
                    update(item.id, { status: "Could not convert", progress: 0, error: reason(e) });
                }
                active = null;
                await pause();
            }
            const done = completed + items.filter(item => item.output).length;
            if (alive.current)
                setNotice(`${done} ${done === 1 ? "file" : "files"} ready to download.`);
        }
        catch (e) {
            if (!alive.current)
                return;
            if (controller.signal.aborted) {
                if (active !== null)
                    update(active, { status: "Cancelled", progress: 0 });
                setItems(current => current.map(item => item.status === "Waiting" ? { ...item, status: "Ready" } : item));
                setNotice("Conversion canceled. Completed files are still available.");
            }
            else
                setError(reason(e));
        }
        finally {
            if (job.current === controller) {
                job.current = null;
                if (alive.current)
                    setBusy(false);
            }
        }
    }
    async function downloadAll() {
        if (job.current || !canEdit)
            return;
        const outputs = items.flatMap(item => item.output ? [item.output] : []);
        if (!outputs.length)
            return;
        const controller = new AbortController();
        job.current = controller;
        setBusy(true);
        setPhase("zip");
        setError("");
        setNotice("Preparing ZIP…");
        try {
            const blob = await mediaArchive(outputs, controller.signal);
            check(controller.signal);
            download(blob, "converted-audio.zip");
            if (alive.current)
                setNotice("ZIP ready.");
        }
        catch (e) {
            if (alive.current) {
                if (controller.signal.aborted)
                    setNotice("ZIP canceled.");
                else
                    setError(reason(e));
            }
        }
        finally {
            if (job.current === controller) {
                job.current = null;
                if (alive.current)
                    setBusy(false);
            }
        }
    }
    const count = items.filter(item => item.output).length;
    const ready = items.filter(item => !fileProblem(item.file) && !item.output).length;
    const preview = items.find(item => item.id === previewId && item.output);
    function downloadReady() {
        const outputs = items.flatMap(item => item.output ? [item.output] : []);
        if (outputs.length === 1)
            download(outputs[0].blob, outputs[0].name);
        else
            void downloadAll();
    }
    const local_c08c6acfff81 = useRef({ items, settings, add, convert, changeSettings });
    local_c08c6acfff81.current = { items, settings, add, convert, changeSettings };
    usePanelCommand("audioconvert", {
        describe: () => describePanelFiles(local_c08c6acfff81.current.items.map(item => item.file), local_c08c6acfff81.current.settings),
        preflight: (command, incoming) => job.current ? "Finish the current audio operation first." : command.arguments.action === "export" && !local_c08c6acfff81.current.items.length && !incoming.length ? "Add audio files to this exact converter first." : undefined,
        execute: async (command, ctx) => {
            const args = command.arguments, before = local_c08c6acfff81.current.items.length;
            if (ctx.files.length) {
                await local_c08c6acfff81.current.add(ctx.files);
                await settlePanelRender(ctx.signal);
                if (local_c08c6acfff81.current.items.length !== before + ctx.files.length || local_c08c6acfff81.current.items.some(item => item.error))
                    throw Error("Some approved audio files could not be opened. Check the converter before preparing another request.");
            }
            if (!ctx.current())
                throw Error("The selected converter changed.");
            const next: Settings = { ...local_c08c6acfff81.current.settings, ...(args.format ? { format: args.format } : {}), ...(args.bitrate !== undefined ? { bitrate: args.bitrate } : {}), ...(args.bits !== undefined ? { bits: args.bits } : {}), ...(args.sample_rate !== undefined ? { sampleRate: args.sample_rate } : {}), ...(args.channels !== undefined ? { channels: args.channels } : {}), ...(args.metadata ? { metadata: args.metadata } : {}) };
            local_c08c6acfff81.current.changeSettings(next);
            await settlePanelRender(ctx.signal);
            if (!ctx.current())
                throw Error("The selected converter changed.");
            if (args.action === "configure")
                return { applied: true, text: "Audio converter settings updated in this app." };
            const abort = () => job.current?.abort();
            ctx.signal.addEventListener("abort", abort, { once: true });
            try {
                await local_c08c6acfff81.current.convert();
            }
            finally {
                ctx.signal.removeEventListener("abort", abort);
            }
            await settlePanelRender(ctx.signal);
            const outputs = local_c08c6acfff81.current.items.flatMap(item => item.output ? [item.output] : []);
            if (!outputs.length || local_c08c6acfff81.current.items.some(item => !item.output))
                throw Error("Some audio files could not be converted. Check the converter; any completed files are kept.");
            return { applied: true, text: `${outputs.length} audio file${outputs.length === 1 ? "" : "s"} ready to download.`, artifacts: outputs.map(output => ctx.artifact(output.blob, output.name)) };
        },
    });
    return <div className="ot tf stu ac" data-wkey={wkey} data-coarse={coarse || undefined} data-drop={dropping || undefined} onDragEnter={event => {
            if (event.dataTransfer.types.includes("Files")) {
                event.preventDefault();
                event.stopPropagation();
                depth.current++;
                setDropping(true);
            }
        }} onDragOver={event => {
            if (event.dataTransfer.types.includes("Files")) {
                event.preventDefault();
                event.stopPropagation();
                event.dataTransfer.dropEffect = busy || !canEdit ? "none" : "copy";
            }
        }} onDragLeave={event => {
            event.stopPropagation();
            depth.current = Math.max(0, depth.current - 1);
            if (!depth.current)
                setDropping(false);
        }} onDrop={event => {
            if (!event.dataTransfer.types.includes("Files"))
                return;
            event.preventDefault();
            event.stopPropagation();
            depth.current = 0;
            setDropping(false);
            add(Array.from(event.dataTransfer.files));
        }}>
    <Bar name="Audio converter" mobilePrimary={<IconBtn icon={SK.plus} label="Add files" disabled={busy || !canEdit} onClick={() => files.current?.click()}/>} mobileItems={[{ label: "Clear files", icon: SK.trash, disabled: busy || !items.length || !canEdit, onSelect: () => { undo.clear(); setNotice(""); setError(""); } }]}><IconBtn icon={SK.plus} label="Add files" disabled={busy || !canEdit} onClick={() => files.current?.click()}/><IconBtn icon={SK.trash} label="Clear files" disabled={busy || !items.length || !canEdit} onClick={() => { undo.clear(); setNotice(""); setError(""); }}/></Bar>
    <input ref={files} className="ac-file" type="file" multiple accept={ACCEPT} disabled={busy || !canEdit} aria-label="Choose audio or video files" onChange={event => { add(Array.from(event.target.files ?? [])); event.target.value = ""; }}/>
    {error && <Notice tone="error" onDismiss={() => setError("")}>{error}</Notice>}
    {undo.snapshot && <QueueUndo disabled={busy || !canEdit} onUndo={undo.restore} onDismiss={undo.forget}/>}
    {!canEdit && <Notice>This app is read-only.</Notice>}
    {!items.length ? <ScrollDropZone icon={SK.audio} title="Convert audio" line="Change audio formats or extract sound from a video." action={{ label: "Choose files", disabled: busy || !canEdit, onClick: () => files.current?.click() }} formats={["MP3", "M4A", "AAC", "WAV", "OGG", "Opus", "FLAC", "MP4", "MOV", "WebM", "MKV"]}/>
            : <ConverterFrame label="Audio files" inspector={<fieldset className="cf-options" disabled={busy || !canEdit}><legend>Output</legend><AudioOptions studio disabled={busy || !canEdit} value={settings} onChange={changeSettings} onError={setError}/></fieldset>} note={settings.format === "mp3" ? <>MP3 uses <a href="https://lame.sourceforge.io/" target="_blank" rel="noopener noreferrer">LAME</a>, loaded when you choose it.</> : "Reading and encoding depend on this browser."} foot={<ConverterFoot summary={busy ? undefined : notice || `${items.length} ${items.length === 1 ? "file" : "files"}`} busy={busy ? { label: phase === "zip" ? "Preparing ZIP…" : phase === "opening" ? "Reading audio…" : "Converting audio…", progress: phase !== "converting" ? undefined : items.reduce((sum, item) => sum + item.progress, 0) / items.length, onCancel: () => job.current?.abort() } : undefined} primary={ready ? { label: `Convert ${ready} ${ready === 1 ? "file" : "files"}`, disabled: !canEdit, onClick: () => void convert() } : count ? { label: "Download all", disabled: !canEdit, onClick: downloadReady } : undefined} secondary={ready && count ? { label: "Download all", disabled: !canEdit, onClick: downloadReady } : undefined}/>}>
        {preview?.output && <OutputPreview key={preview.id} source={preview.file} sourceKind={(preview.file.type.startsWith("video/") || /\.(mp4|mov|mkv)$/i.test(preview.file.name)) ? "video" : "audio"} result={preview.output.blob} name={preview.output.name} kind="audio"/>}
        {items.map(item => <ConverterFile key={item.id} name={item.file.name} kind="audio" ext={item.file.name.split(".").pop()} error={item.error} meta={<>{item.duration !== undefined ? `${clock(item.duration, false)} · ` : ""}{item.output ? outputMeta(item.file.size, item.output.blob.size) : <>{bytes(item.file.size)}{item.info && estimatedAudioSize(item.info, settings) !== undefined ? ` · ${settings.format === "wav" ? "PCM" : "Est."} ${bytes(estimatedAudioSize(item.info, settings)!)}` : ""}</>}</>} status={item.error ? fileStatus("error", "Failed") : item.output ? fileStatus("done", "Done") : item.status === "Opening" || item.status === "Converting" ? fileStatus("busy", item.status === "Opening" ? "Opening" : "Converting") : fileStatus("idle", item.status === "Waiting" ? "Waiting" : item.status === "Cancelled" ? "Canceled" : "Ready")} progress={item.status === "Opening" || item.status === "Converting" ? item.progress : undefined} actions={<>{item.output && <><IconBtn icon={SK.compare} disabled={busy} label={`Preview ${item.output.name}`} pressed={previewId === item.id} onClick={() => setPreviewId(previewId === item.id ? undefined : item.id)}/><IconBtn icon={SK.download} label={`Download ${item.output.name}`} disabled={!canEdit} onClick={() => download(item.output!.blob, item.output!.name)}/></>}
            <IconBtn icon={SK.close} label={`Remove ${item.file.name}`} disabled={busy || !canEdit} onClick={() => undo.remove(other => other.id !== item.id)}/></>}/>)}
      </ConverterFrame>}
    {dropping && <div className="cf-drop">Drop files to add them</div>}
  </div>;
}
