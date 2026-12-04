"use client";
import { useEffect, useRef, useState } from "react";
import { useWidget } from "../../widget-context.tsx";
import { usePanelCommand, describePanelFiles, settlePanelRender } from "../../../../../local/adapters/unit_5faf58fc95d2bd86.ts";
import { ScrollDropZone, Bar, SwitchRow, useCoarse } from "../others/ui.tsx";
import { Card, FormatTiles, IconBtn, Notice, Section, SK, Slider, bytes, clock } from "../studio/Studio.tsx";
import { ConverterChoice, ConverterFile, ConverterFoot, ConverterFrame, VideoThumb, fileStatus, outputMeta } from "../image-convert/converter-frame.tsx";
import { OutputPreview, QueueUndo, useKeptState, useQueueUndo } from "../image-convert/queue-tools.tsx";
import { ACCEPT, MAX_OUTPUT, estimatedVideoSize, convertVideo, download, errorText, inspectVideo, zipResults, type MediaInfo, type Options, type Result } from "./engine.ts";
import "./video-convert.css";
type Item = {
    id: number;
    file: File;
    info?: MediaInfo;
    result?: Result;
    progress: number;
    status: "waiting" | "reading" | "converting" | "done" | "error" | "cancelled";
    error?: string;
};
const VIDEO = ["MP4", "WebM", "MOV", "MKV", "GIF", "Sound only"] as const;
const SOUND = ["M4A", "MP3", "WAV", "OGG", "WebM audio"] as const;
let nextId = 0;
const reviveItems = (items: Item[]) => items.map((item): Item => item.status === "reading" || item.status === "converting" ? { ...item, status: "waiting", progress: 0 } : item);
const formats = { MP4: "mp4", WebM: "webm", MOV: "mov", MKV: "mkv", GIF: "gif", M4A: "m4a", MP3: "mp3", WAV: "wav", OGG: "ogg", "WebM audio": "webm-audio" } as const;
export default function VideoConvertBody({ wkey }: {
    wkey: string;
}) {
    const widget = useWidget(), canEdit = widget?.canEdit ?? false, coarse = useCoarse(), keep = widget?.id ?? wkey;
    const [items, setItems] = useKeptState<Item[]>(keep, "items", [], reviveItems), [format, setFormat] = useKeptState<(typeof VIDEO)[number]>(keep, "format", "MP4"), [sound, setSound] = useKeptState<(typeof SOUND)[number]>(keep, "sound", "M4A");
    const [resolution, setResolution] = useKeptState<Options["resolution"]>(keep, "resolution", "Original"), [quality, setQuality] = useKeptState<Options["quality"]>(keep, "quality", "Medium");
    const [videoMbps, setVideoMbps] = useKeptState(keep, "videoMbps", 4), [audioKbps, setAudioKbps] = useKeptState(keep, "audioKbps", 160), [metadata, setMetadata] = useKeptState<"strip" | "keep">(keep, "metadata", "strip"), [gifSeconds, setGifSeconds] = useKeptState(keep, "gifSeconds", 10);
    const [previewId, setPreviewId] = useState<number>();
    const [fps, setFps] = useKeptState(keep, "fps", "Keep"), [gifFps, setGifFps] = useKeptState(keep, "gifFps", "10"), [mute, setMute] = useKeptState(keep, "mute", false);
    const [busy, setBusy] = useState(false), [opening, setOpening] = useState(false), [zipping, setZipping] = useState(false), [error, setError] = useState(""), [dropping, setDropping] = useState(false);
    const [writable, setWritable] = useState<string[]>([]), hasFiles = !!items.length;
    const picker = useRef<HTMLInputElement>(null), job = useRef<AbortController | null>(null), alive = useRef(true), depth = useRef(0);
    const undo = useQueueUndo(items, setItems);
    useEffect(() => { alive.current = true; return () => { alive.current = false; job.current?.abort(); }; }, []);
    useEffect(() => {
        if (!canEdit)
            job.current?.abort();
    }, [canEdit]);
    useEffect(() => {
        if (!hasFiles)
            return;
        let current = true;
        void (async () => {
            const m = await import("mediabunny");
            const [avc, hevc, av1, vp9, vp8, aac, opus, mp3, pcm] = await Promise.all([
                m.canEncodeVideo("avc"), m.canEncodeVideo("hevc"), m.canEncodeVideo("av1"), m.canEncodeVideo("vp9"), m.canEncodeVideo("vp8"),
                m.canEncodeAudio("aac"), m.canEncodeAudio("opus"), m.canEncodeAudio("mp3"), m.canEncodeAudio("pcm-s16")
            ]);
            const next = ["Sound only"];
            if (avc || hevc || av1)
                next.push("MP4", "MOV");
            if (vp9 || vp8)
                next.push("WebM");
            if (avc || vp9 || vp8 || hevc || av1)
                next.push("MKV");
            if (document.createElement("canvas").getContext("2d"))
                next.push("GIF");
            if (aac)
                next.push("M4A");
            if (opus)
                next.push("OGG", "WebM audio");
            if (pcm)
                next.push("WAV");
            if (mp3 || typeof WebAssembly !== "undefined" && typeof Worker !== "undefined")
                next.push("MP3");
            if (current) {
                setWritable(next);
                setFormat(value => next.includes(value) ? value : next.includes("WebM") ? "WebM" : "Sound only");
                setSound(value => next.includes(value) ? value : SOUND.find(value => next.includes(value)) ?? value);
            }
        })().catch(() => {
            if (current) {
                setWritable(["Sound only"]);
                setError("This browser could not check output formats. Try an up-to-date browser.");
            }
        });
        return () => { current = false; };
    }, [hasFiles]);
    const settingsKey = [format, sound, resolution, quality, fps, gifFps, mute, videoMbps, audioKbps, metadata, gifSeconds].join("|"), made = useRef(settingsKey);
    useEffect(() => {
        if (made.current === settingsKey)
            return;
        made.current = settingsKey;
        undo.forget();
        setPreviewId(undefined);
        setItems(old => old.map(item => ({ ...item, result: undefined, progress: 0, status: item.error && !item.info ? "error" as const : item.status === "reading" ? "reading" as const : "waiting" as const, error: item.info ? undefined : item.error })));
    }, [format, sound, resolution, quality, fps, gifFps, mute, videoMbps, audioKbps, metadata, gifSeconds]);
    const completed = items.flatMap(item => item.result ? [item.result] : []), total = completed.reduce((sum, result) => sum + result.blob.size, 0);
    const patch = (id: number, value: Partial<Item>) => {
        if (alive.current)
            setItems(old => old.map(item => item.id === id ? { ...item, ...value } : item));
    };
    async function intake(files: File[]) {
        if (!canEdit || job.current || !files.length)
            return;
        setError("");
        if (items.length + files.length > 20 || items.reduce((n, i) => n + i.file.size, 0) + files.reduce((n, f) => n + f.size, 0) > 4 * 1024 ** 3) {
            setError("Keep each queue to 20 files and 4 GB in total.");
            return;
        }
        undo.forget();
        setPreviewId(undefined);
        const added: Item[] = files.map(file => ({ id: ++nextId, file, progress: 0, status: "waiting" }));
        setItems(old => [...old, ...added]);
        const controller = new AbortController();
        job.current = controller;
        setBusy(true);
        setOpening(true);
        try {
            for (const item of added) {
                if (controller.signal.aborted)
                    break;
                patch(item.id, { status: "reading" });
                try {
                    const info = await inspectVideo(item.file, controller.signal);
                    if (controller.signal.aborted)
                        break;
                    patch(item.id, { info, status: "waiting" });
                }
                catch (reason) {
                    if (!controller.signal.aborted)
                        patch(item.id, { status: "error", error: errorText(reason) });
                }
            }
        }
        finally {
            if (job.current === controller)
                job.current = null;
            if (alive.current) {
                setBusy(false);
                setOpening(false);
                setItems(old => old.map(item => item.status === "reading" ? { ...item, status: "cancelled" } : item));
            }
        }
    }
    const [local_b5ad9e4de6bc, local_3bcb269d50a6] = useKeptState<Partial<Options>>(keep, "local_b5ad9e4de6bc", {});
    const selectedOptions: Options = { format: formats[format === "Sound only" ? sound : format], resolution, quality,
        videoBitrate: Math.round(videoMbps * 1000000), audioBitrate: (format === "Sound only" && sound === "MP3" ? audioKbps : Math.min(256, audioKbps)) * 1000, metadata,
        frameRate: format === "GIF" ? Number(gifFps) : fps === "Keep" ? undefined : Number(fps), mute: format === "Sound only" ? false : mute, ...local_b5ad9e4de6bc };
    function applyPreset(value: string) {
        if (value === "custom")
            return;
        setResolution(value === "small" ? "720p" : value === "master" ? "Original" : "1080p");
        setVideoMbps(value === "small" ? 1.5 : value === "master" ? 8 : 4);
        setAudioKbps(value === "small" ? 96 : value === "master" ? 256 : 160);
        setFps("Keep");
        setMute(false);
    }
    const preset = fps !== "Keep" || mute ? "custom" : resolution === "720p" && videoMbps === 1.5 && audioKbps === 96 ? "small" : resolution === "1080p" && videoMbps === 4 && audioKbps === 160 ? "balanced" : resolution === "Original" && videoMbps === 8 && audioKbps === 256 ? "master" : "custom";
    async function run() {
        if (!canEdit || job.current || !items.length)
            return;
        const controller = new AbortController();
        job.current = controller;
        setBusy(true);
        setError("");
        undo.forget();
        setPreviewId(undefined);
        const options = selectedOptions;
        let held = total;
        const usedNames = new Set(completed.map(result => result.name.toLowerCase()));
        try {
            for (const item of items) {
                if (controller.signal.aborted)
                    break;
                if (item.result)
                    continue;
                patch(item.id, { status: "reading", progress: 0, error: undefined });
                try {
                    const info = item.info ?? await inspectVideo(item.file, controller.signal);
                    patch(item.id, { info, status: "converting" });
                    const result = await convertVideo(item.file, format === "GIF" ? { ...options, end: Math.min(info.duration, gifSeconds) } : options, controller.signal, progress => patch(item.id, { progress }), info, Math.min(MAX_OUTPUT, MAX_OUTPUT - held));
                    held += result.blob.size;
                    let name = result.name, suffix = 2;
                    while (usedNames.has(name.toLowerCase()))
                        name = result.name.replace(/(\.[^.]+)$/, `-${suffix++}$1`);
                    result.name = name;
                    usedNames.add(name.toLowerCase());
                    patch(item.id, { result, status: "done", progress: 1 });
                }
                catch (reason) {
                    patch(item.id, { status: controller.signal.aborted ? "cancelled" : "error", error: controller.signal.aborted ? undefined : errorText(reason) });
                }
            }
        }
        finally {
            job.current = null;
            if (alive.current)
                setBusy(false);
        }
    }
    async function all() {
        if (job.current || !completed.length || !canEdit)
            return;
        const controller = new AbortController();
        job.current = controller;
        setZipping(true);
        setError("");
        try {
            const result = await zipResults(completed, controller.signal);
            if (!controller.signal.aborted)
                download(result, "converted-videos.zip");
        }
        catch (reason) {
            if (!controller.signal.aborted)
                setError(errorText(reason));
        }
        finally {
            job.current = null;
            if (alive.current)
                setZipping(false);
        }
    }
    const pending = items.filter(item => !item.result).length, disabled = !canEdit || busy || zipping;
    const preview = items.find(item => item.id === previewId && item.result);
    const hints: Record<string, string> = { MP4: "Widely used", WebM: "Web video", MOV: "QuickTime", MKV: "Flexible", GIF: "Animated", "Sound only": "Extract audio", M4A: "AAC audio", MP3: "Compact", WAV: "Uncompressed", OGG: "Opus audio", "WebM audio": "Opus audio" };
    function downloadReady() {
        if (completed.length === 1)
            download(completed[0].blob, completed[0].name);
        else
            void all();
    }
    const local_c08c6acfff81 = useRef({ items, intake, run, selectedOptions, writable });
    local_c08c6acfff81.current = { items, intake, run, selectedOptions, writable };
    usePanelCommand("videoconvert", {
        describe: () => describePanelFiles(local_c08c6acfff81.current.items.map(item => item.file), local_c08c6acfff81.current.selectedOptions),
        preflight: (command, incoming) => job.current || zipping ? "Finish the current video operation first." : command.arguments.action === "export" && !local_c08c6acfff81.current.items.length && !incoming.length ? "Add videos to this exact converter first." : undefined,
        execute: async (command, ctx) => {
            const args = command.arguments, count = local_c08c6acfff81.current.items.length;
            if (ctx.files.length) {
                await local_c08c6acfff81.current.intake(ctx.files);
                await settlePanelRender(ctx.signal);
                if (local_c08c6acfff81.current.items.length !== count + ctx.files.length || local_c08c6acfff81.current.items.some(item => !item.info || item.error))
                    throw Error("Some approved video files could not be opened. Check the converter before preparing another request.");
            }
            if (!ctx.current())
                throw Error("The selected converter changed.");
            const chosen = args.format ? Object.entries(formats).find(([, value]) => value === args.format)?.[0] : undefined;
            if (chosen && local_c08c6acfff81.current.writable.length && !local_c08c6acfff81.current.writable.includes(chosen))
                throw Error("This browser cannot encode the requested output format.");
            if (chosen && VIDEO.includes(chosen as typeof VIDEO[number]))
                setFormat(chosen as typeof VIDEO[number]);
            else if (chosen) {
                setFormat("Sound only");
                setSound(chosen as typeof SOUND[number]);
            }
            if (args.resolution)
                setResolution(args.resolution);
            if (args.quality)
                setQuality(args.quality);
            if (args.mute !== undefined)
                setMute(args.mute);
            if (args.frame_rate !== undefined) {
                setFps(String(args.frame_rate));
                setGifFps(String(args.frame_rate));
            }
            local_3bcb269d50a6({ ...(args.start !== undefined ? { start: args.start } : {}), ...(args.end !== undefined ? { end: args.end } : {}), ...(args.volume !== undefined ? { volume: args.volume } : {}) });
            setItems(current => current.map(item => ({ ...item, result: undefined, progress: 0, status: item.info ? "waiting" : item.status })));
            await settlePanelRender(ctx.signal);
            if (!ctx.current())
                throw Error("The selected converter changed.");
            if (args.action === "configure")
                return { applied: true, text: "Video converter settings updated in this app." };
            const abort = () => job.current?.abort();
            ctx.signal.addEventListener("abort", abort, { once: true });
            try {
                await local_c08c6acfff81.current.run();
            }
            finally {
                ctx.signal.removeEventListener("abort", abort);
            }
            await settlePanelRender(ctx.signal);
            const outputs = local_c08c6acfff81.current.items.flatMap(item => item.result ? [item.result] : []);
            if (!outputs.length || local_c08c6acfff81.current.items.some(item => !item.result))
                throw Error("Some videos could not be converted. Completed outputs remain in this app.");
            return { applied: true, text: `${outputs.length} converted file${outputs.length === 1 ? "" : "s"} ready to download.`, artifacts: outputs.map(output => ctx.artifact(output.blob, output.name)) };
        },
    });
    return <div className="tf ot stu vc" data-tool={wkey} data-coarse={coarse || undefined} data-drop-files={dropping || undefined} onDragEnter={event => {
            if (!event.dataTransfer.types.includes("Files"))
                return;
            event.preventDefault();
            event.stopPropagation();
            depth.current++;
            setDropping(true);
        }} onDragOver={event => {
            if (event.dataTransfer.types.includes("Files")) {
                event.preventDefault();
                event.stopPropagation();
                event.dataTransfer.dropEffect = disabled ? "none" : "copy";
            }
        }} onDragLeave={event => {
            event.preventDefault();
            event.stopPropagation();
            if (--depth.current <= 0) {
                depth.current = 0;
                setDropping(false);
            }
        }} onDrop={event => { event.preventDefault(); event.stopPropagation(); depth.current = 0; setDropping(false); intake(Array.from(event.dataTransfer.files)); }}>
    {(local_b5ad9e4de6bc.start !== undefined || local_b5ad9e4de6bc.end !== undefined || local_b5ad9e4de6bc.volume !== undefined) && <p className="stu-notice">Trim: {local_b5ad9e4de6bc.start ?? 0}s–{local_b5ad9e4de6bc.end ?? "end"} · Volume: {Math.round((local_b5ad9e4de6bc.volume ?? 1) * 100)}%</p>}
    <Bar name="Video converter" mobilePrimary={<IconBtn icon={SK.plus} label="Open videos" disabled={disabled} onClick={() => picker.current?.click()}/>} mobileItems={[{ label: "Clear files", icon: SK.trash, disabled: disabled || !items.length, onSelect: () => { undo.clear(); setError(""); } }]}><IconBtn icon={SK.plus} label="Open videos" disabled={disabled} onClick={() => picker.current?.click()}/><IconBtn icon={SK.trash} label="Clear files" disabled={disabled || !items.length} onClick={() => { undo.clear(); setError(""); }}/></Bar>
    <input className="vc-file" aria-label="Choose videos" ref={picker} type="file" accept={ACCEPT} multiple disabled={!canEdit || busy || zipping} onChange={event => { intake(Array.from(event.target.files ?? [])); event.target.value = ""; }}/>
    {error && <Notice tone="error" onDismiss={() => setError("")}>{error}</Notice>}
    {undo.snapshot && <QueueUndo disabled={disabled} onUndo={undo.restore} onDismiss={undo.forget}/>}
    {!canEdit && <Notice>This app is read-only.</Notice>}
    {!items.length ? <ScrollDropZone icon={SK.video} title="Convert videos" line="Change video formats or save just the sound." action={{ label: "Choose files", disabled, onClick: () => picker.current?.click() }} formats={["MP4", "MOV", "M4V", "WebM", "MKV"]}/>
            : <ConverterFrame label="Video files" inspector={<fieldset className="cf-options" disabled={disabled}><legend>Conversion options</legend>
        {format !== "Sound only" && format !== "GIF" && <Section title="Start from"><Card><ConverterChoice label="Preset" value={preset} disabled={disabled} options={[...(preset === "custom" ? [{ value: "custom", label: "Custom" }] : []), { value: "balanced", label: "1080p · Balanced" }, { value: "small", label: "720p · Smaller file" }, { value: "master", label: "Original · High quality" }]} onChange={applyPreset}/></Card></Section>}
        <Section title="Convert to"><FormatTiles label="Output" value={format} disabled={disabled} onChange={setFormat} options={VIDEO.map(value => ({ value, label: value, disabled: !writable.includes(value), hint: writable.includes(value) ? hints[value] : "Not in this browser" }))}/>
          {format === "Sound only" && <div className="vc-sound-formats"><FormatTiles label="Sound format" value={sound} disabled={disabled} onChange={setSound} options={SOUND.map(value => ({ value, label: value, disabled: !writable.includes(value), hint: writable.includes(value) ? hints[value] : "Not in this browser" }))}/></div>}
        </Section><Section title="Options"><Card>
          {format === "GIF" ? <><Slider label="Colors" min={0} max={2} value={["Low", "Medium", "High"].indexOf(quality)} format={value => `${[64, 128, 256][value]}`} disabled={disabled} onChange={value => setQuality((["Low", "Medium", "High"] as const)[value])}/>
            <Slider label="First seconds" min={1} max={15} value={gifSeconds} format={value => `${value} s`} disabled={disabled} onChange={setGifSeconds}/></>
                        : <>{format !== "Sound only" && <Slider label="Video bitrate" min={.25} max={30} step={.25} value={videoMbps} format={value => `${value.toFixed(2)} Mbps`} disabled={disabled} onChange={setVideoMbps}/>}
            {(format === "Sound only" ? sound !== "WAV" : !mute) && <Slider label="Audio bitrate" min={32} max={sound === "MP3" && format === "Sound only" ? 320 : 256} step={8} value={format === "Sound only" && sound === "MP3" ? audioKbps : Math.min(256, audioKbps)} format={value => `${value} kbps`} disabled={disabled} onChange={setAudioKbps}/>}</>}
          {format !== "Sound only" && <><ConverterChoice<Options["resolution"]> label={format === "GIF" ? "Longest edge" : "Resolution"} value={format === "GIF" && resolution !== "480p" ? "Original" : resolution} disabled={disabled} options={format === "GIF" ? [{ value: "Original", label: "640 px" }, { value: "480p", label: "480 px" }] : (["Original", "1080p", "720p", "480p"] as const).map(value => ({ value, label: value }))} onChange={setResolution}/>
            <ConverterChoice label="Frame rate" value={format === "GIF" ? gifFps : fps} disabled={disabled} options={(format === "GIF" ? ["10", "15"] : ["Keep", "60", "30", "24"]).map(value => ({ value, label: value === "Keep" ? "Keep source" : `${value} fps` }))} onChange={format === "GIF" ? setGifFps : setFps}/>
            {format !== "GIF" && <SwitchRow label="Keep sound" on={!mute} disabled={disabled} onChange={keep => setMute(!keep)}/>}</>}
          {format !== "GIF" && <ConverterChoice<"strip" | "keep"> label="Metadata" value={metadata} disabled={disabled} options={[{ value: "strip", label: "Remove" }, { value: "keep", label: "Keep descriptive tags" }]} onChange={setMetadata}/>}
          <div className="cq-preflight"><p>{format === "GIF" ? "Converts the opening seconds only. GIF is silent." : "Target bitrates; size varies. Tags exclude cover art, raw tags and location fields."}</p></div>
          {format === "Sound only" && sound === "WAV" && <div className="vc-spec">16-bit PCM · Stereo · 48 kHz</div>}
        </Card></Section></fieldset>} note={total > 100 * 1024 ** 2 && completed.length > 1 ? "Results exceed 100 MB; download each file individually." : format === "GIF" ? "GIF is silent; video decoding depends on this browser." : format === "Sound only" ? "Extracts the primary sound track as stereo at 48 kHz." : "Codec support varies; extra tracks and subtitles are omitted."} foot={<ConverterFoot summary={`${items.length} ${items.length === 1 ? "file" : "files"}`} busy={busy || zipping ? { label: zipping ? "Preparing ZIP…" : opening ? "Reading videos…" : "Converting videos…", progress: zipping || opening ? undefined : items.reduce((sum, item) => sum + item.progress, 0) / items.length, onCancel: () => job.current?.abort() } : undefined} primary={pending ? { label: `Convert ${pending} ${pending === 1 ? "file" : "files"}`, disabled: !canEdit || !writable.includes(format === "Sound only" ? sound : format), onClick: () => void run() }
                        : { label: "Download all", disabled: !canEdit || !completed.length || completed.length > 1 && total > 100 * 1024 ** 2, onClick: downloadReady }} secondary={pending && completed.length ? { label: "Download all", disabled: !canEdit || completed.length > 1 && total > 100 * 1024 ** 2, onClick: downloadReady } : undefined}/>}>
        {preview?.result && <OutputPreview key={preview.id} source={preview.file} sourceKind="video" result={preview.result.blob} name={preview.result.name} kind={format === "GIF" ? "image" : format === "Sound only" ? "audio" : "video"} detail={preview.result.description}/>}
        {items.map((item, index) => {
                    const info = item.info;
                    return <ConverterFile key={item.id} name={item.file.name} kind="video" ext={item.file.name.split(".").pop()} thumb={index < 4 ? <VideoThumb file={item.file}/> : undefined} error={item.error} meta={<>{info ? `${info.width.toLocaleString()} × ${info.height.toLocaleString()} · ${clock(info.duration, false)} · ` : ""}{item.result ? outputMeta(item.file.size, item.result.blob.size) : <>{bytes(item.file.size)}{info && estimatedVideoSize(info.duration, selectedOptions, item.info?.hasAudio) !== undefined ? ` · Est. ${bytes(estimatedVideoSize(info.duration, selectedOptions, item.info?.hasAudio)!)}` : ""}</>}</>} status={item.error ? fileStatus("error", "Failed") : item.result ? fileStatus("done", "Done") : item.status === "reading" || item.status === "converting" ? fileStatus("busy", item.status === "reading" ? "Opening" : "Converting") : fileStatus("idle", item.status === "cancelled" ? "Canceled" : "Ready")} progress={item.status === "reading" ? -1 : item.status === "converting" ? item.progress : undefined} actions={<>{item.result && <><IconBtn icon={SK.compare} disabled={disabled} label={`Preview ${item.result.name}`} pressed={previewId === item.id} onClick={() => setPreviewId(previewId === item.id ? undefined : item.id)}/><IconBtn icon={SK.download} label={`Download ${item.result.name}`} disabled={!canEdit} onClick={() => download(item.result!.blob, item.result!.name)}/></>}
            <IconBtn icon={SK.close} label={`Remove ${item.file.name}`} disabled={disabled} onClick={() => undo.remove(i => i.id !== item.id)}/></>}/>;
                })}
      </ConverterFrame>}
    {dropping && <div className="cf-drop">Drop videos to add them</div>}
  </div>;
}
