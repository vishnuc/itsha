"use client";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useWidget } from "../../widget-context.tsx";
import { panelInputFingerprint, usePanelCommand } from "../../../../../local/adapters/unit_5faf58fc95d2bd86.ts";
import { useKeptState } from "../image-convert/queue-tools.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
import { barPage, ScrollDropZone, Bar, Row, Rows, Tool, isTyping, useCoarse, useMobileAppHeader } from "../others/ui.tsx";
import { ButtonRow, Btn, Card, IconBtn, Notice, Progress, Section, SK, SkIcon, Slider, signed } from "../studio/Studio.tsx";
import AudioOptions, { Choice } from "./Options.tsx";
import { ACCEPT, DEFAULT_SETTINGS, change, check, clamp, clipId, clipsOf, decode, download, duplicate, durationOf, encode, fileProblem, filename, noiseGate, original, peakOf, reason, retainedBytes, section, timeLabel as clock, type Audio, type Edit, type Settings, type Span } from "./engine.ts";
import Waveform, { type Range, type View } from "./Waveform.tsx";
import { Playback } from "./playback.ts";
import "./audio-editor.css";
import "../media-fields/media-fields.css";
type Step = {
    label: string;
    spans: Span[];
};
const labels: Record<Edit, string> = { trim: "Trim", delete: "Delete", silence: "Silence", fadeIn: "Fade in", fadeOut: "Fade out", volume: "Volume", speed: "Speed" };
const SPEEDS = [.5, .75, 1, 1.25, 1.5, 2];
const ICON = { copy: "M9 9h11v11H9zM5 15H3V3h12v2", cut: "M9 9 20 3M9 15l11 6M9 9a3 3 0 1 0-6 0 3 3 0 0 0 6 0Zm0 6a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z", paste: "M8 5H5v16h14V5h-3M8 3h8v4H8zM9 12h6M9 16h6", split: "M12 3v18M8 7H3v10h5M16 7h5v10h-5", loop: "m17 2 4 4-4 4M3 11V8a2 2 0 0 1 2-2h16M7 22l-4-4 4-4M21 13v3a2 2 0 0 1-2 2H3" };
function NumberField({ label, value, min, max, step, onChange }: {
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    onChange: (value: number) => void;
}) {
    const [draft, setDraft] = useState(String(Number(value.toFixed(3)))), focused = useRef(false);
    useEffect(() => {
        if (!focused.current || Number(draft) !== value)
            setDraft(String(Number(value.toFixed(3))));
    }, [value]);
    function commit() { const n = draft.trim() ? Number(draft) : NaN, next = Number.isFinite(n) ? clamp(n, min, max) : value; setDraft(String(Number(next.toFixed(3)))); onChange(next); }
    return <label className="stu-field">{label}<input type="number" min={min} max={max} step={step} value={draft} onFocus={() => { focused.current = true; }} onChange={event => {
            setDraft(event.target.value);
            const n = event.currentTarget.valueAsNumber;
            if (Number.isFinite(n) && n >= min && n <= max)
                onChange(n);
        }} onBlur={() => { focused.current = false; commit(); }} onKeyDown={event => {
            if (event.key === "Enter") {
                event.preventDefault();
                event.stopPropagation();
                commit();
            }
        }}/></label>;
}
export default function AudioEditorBody({ wkey }: {
    wkey: string;
}) {
    const mobileHeader = useMobileAppHeader();
    const widget = useWidget(), canEdit = widget?.canEdit ?? true, coarse = useCoarse();
    const keep = widget?.id ?? wkey;
    const [audio, setAudio] = useKeptState<Audio | null>(keep, "audio", null), [history, setHistory] = useKeptState<Step[]>(keep, "history", []), [cursor, setCursor] = useKeptState(keep, "cursor", 0);
    const [selection, setSelection] = useKeptState<Range>(keep, "selection", { start: 0, end: 0 }), [view, setView] = useKeptState<View>(keep, "view", { start: 0, duration: 1 });
    const [head, setHead] = useKeptState(keep, "head", 0), [playing, setPlaying] = useState(false), [busy, setBusy] = useState(false), [progress, setProgress] = useState(0), [status, setStatus] = useState("");
    const [error, setError] = useState(""), [dropping, setDropping] = useState(false), [settings, setSettings] = useKeptState<Settings>(keep, "settings", { ...DEFAULT_SETTINGS, channels: 2 });
    const [fade, setFade] = useKeptState(keep, "fade", 1), [volume, setVolume] = useKeptState(keep, "volume", 0), [speed, setSpeed] = useKeptState(keep, "speed", 1), [fadeScope, setFadeScope] = useKeptState<"selection" | "edges">(keep, "fadeScope", "selection");
    const [threshold, setThreshold] = useKeptState(keep, "threshold", -40), [clipboard, setClipboard] = useKeptState<Span[]>(keep, "clipboard", []), [loop, setLoop] = useKeptState(keep, "loop", false), [checking, setChecking] = useState(false);
    const [pendingFiles, setPendingFiles] = useState<File[]>([]);
    const [exportScope, setExportScope] = useKeptState<"all" | "selection">(keep, "exportScope", "all"), [ready, setReady] = useKeptState<{
        blob: Blob;
        name: string;
    } | null>(keep, "ready", null);
    const picker = useRef<HTMLInputElement>(null), intent = useRef<"replace" | "append">("replace"), playback = useRef<Playback | null>(null), job = useRef<AbortController | null>(null), depth = useRef(0), playGeneration = useRef(0);
    const audioInputId = useMemo(() => audio ? crypto.randomUUID() : "", [audio]);
    const spans = history[cursor]?.spans ?? [], duration = durationOf(spans), sample = audio ? 1 / audio.rate : .001, valid = selection.end - selection.start >= sample * .99;
    const blocked = busy || !canEdit, clips = useMemo(() => audio ? clipsOf(audio, history[cursor]?.spans ?? []) : [], [audio, history, cursor]);
    function stop() { playGeneration.current++; playback.current?.stop(); setPlaying(false); }
    useEffect(() => () => { playGeneration.current++; job.current?.abort(); playback.current?.close(); }, []);
    useEffect(() => {
        if (widget?.active === false) {
            playGeneration.current++;
            playback.current?.stop();
            setPlaying(false);
        }
    }, [widget?.active]);
    useEffect(() => {
        if (!canEdit) {
            job.current?.abort();
            setPendingFiles([]);
        }
    }, [canEdit]);
    const [shown] = useKeptState<{
        deps?: unknown[];
    }>(keep, "shown", {});
    useEffect(() => {
        const deps = [audio, cursor, history, settings, exportScope, selection];
        if (shown.deps?.every((value, i) => value === deps[i]))
            return;
        const first = !shown.deps;
        shown.deps = deps;
        if (!first)
            setReady(null);
    }, [audio, cursor, history, settings, exportScope, selection]);
    function issue(next: Span[], nextCursor = cursor) {
        if (nextCursor >= 200 || next.length > 2000)
            return "The edit history is full. Export and reopen a copy to keep editing.";
        if (durationOf(next) > 3 * 60 * 60)
            return "This edit would make the timeline longer than 3 hours.";
        if (next.some(span => span.ramps.length > 64 || (span.gates?.length ?? 0) > 4))
            return "This clip has reached its effects limit. Export and reopen it before adding more effects.";
        const envelopes = new Set<Float32Array>();
        for (const step of [...history.slice(0, cursor + 1), { spans: next }])
            for (const span of step.spans)
                for (const gate of span.gates ?? [])
                    envelopes.add(gate.gains);
        if (Array.from(envelopes).reduce((n, gains) => n + gains.byteLength, 0) > 64 * 1024 * 1024)
            return "The noise gate history is full. Export and reopen a copy to continue.";
        return "";
    }
    function record(label: string, next: Span[], range: Range = { start: 0, end: 0 }, fit = false) {
        const problem = issue(next);
        if (problem) {
            setError(problem);
            return false;
        }
        stop();
        const length = durationOf(next);
        setHistory(current => [...current.slice(0, cursor + 1), { label, spans: next }]);
        setCursor(cursor + 1);
        setHead(range.start);
        setReady(null);
        setSelection(range);
        setView(current => fit ? { start: 0, duration: length || 1 } : { start: clamp(current.start, 0, Math.max(0, length - Math.min(current.duration, length))), duration: Math.min(current.duration, length) || 1 });
        setError("");
        setStatus(`${label} applied.`);
        return true;
    }
    async function openFiles(files: File[], mode: "replace" | "append") {
        if (job.current || !canEdit || !files.length)
            return;
        if (files.length > 32) {
            setError("Add up to 32 files at a time.");
            return;
        }
        for (const file of files) {
            const problem = fileProblem(file);
            if (problem) {
                setError(`${file.name}: ${problem}`);
                return;
            }
        }
        if (mode === "append" && (!audio || issue(spans))) {
            setError(issue(spans) || "Open a file first.");
            return;
        }
        stop();
        setPendingFiles([]);
        setError("");
        setBusy(true);
        setProgress(0);
        setStatus("Opening audio");
        const controller = new AbortController();
        job.current = controller;
        try {
            const sources = mode === "append" && audio ? [...(audio.sources ?? [audio])] : [], nextSpans: Span[] = [];
            let bytes = mode === "append" && audio ? retainedBytes(audio) : 0;
            for (let i = 0; i < files.length; i++) {
                setStatus(`Opening ${files[i].name}`);
                const next = await decode(files[i], controller.signal, n => setProgress((i + n) / files.length));
                check(controller.signal);
                bytes += retainedBytes(next);
                if (bytes > 256 * 1024 * 1024)
                    throw new Error("These clips exceed the 256 MB decoded-audio limit. Add shorter or lower-rate files.");
                nextSpans.push({ ...original(next)[0], sourceId: sources.length });
                sources.push(next);
            }
            const project: Audio = { ...sources[0], channels: sources.reduce((best, source) => source.channels.length > best.length ? source.channels : best, sources[0].channels), sources }, next = mode === "append" ? [...spans, ...nextSpans] : nextSpans;
            if (durationOf(next) > 3 * 60 * 60 || next.length > 2000)
                throw new Error("These clips exceed the 3-hour or 2,000-span timeline limit.");
            if (mode === "append") {
                if (!record("Add clips", next, { start: duration, end: durationOf(next) }))
                    return;
            }
            else {
                setHistory([{ label: "Original", spans: next }]);
                setCursor(0);
                setClipboard([]);
                setSelection({ start: 0, end: 0 });
                setHead(0);
                setView({ start: 0, duration: durationOf(next) });
                setStatus("");
                setSettings(current => ({ ...current, channels: sources.some(source => source.channels.length > 1) ? 2 : 1 }));
            }
            setAudio(project);
            setReady(null);
            if (mode === "append" && sources.some(source => source.channels.length > 1))
                setSettings(current => ({ ...current, channels: 2 }));
        }
        catch (e) {
            if (!controller.signal.aborted)
                setError(reason(e));
            else
                setStatus("Opening canceled.");
        }
        finally {
            if (job.current === controller) {
                job.current = null;
                setBusy(false);
            }
        }
    }
    function pick(mode: "replace" | "append") { intent.current = mode; picker.current?.click(); }
    async function play(from = head, audition = false) {
        if (!audio || busy || !duration)
            return;
        const bounds = audition && valid ? { ...selection, loop } : undefined;
        const offset = bounds ? selection.start : from >= duration - sample ? 0 : from;
        playback.current ??= new Playback();
        const generation = ++playGeneration.current;
        setError("");
        setPlaying(true);
        try {
            await playback.current.start(audio, spans, offset, setHead, () => {
                if (generation === playGeneration.current)
                    setPlaying(false);
            }, e => {
                if (generation === playGeneration.current) {
                    setPlaying(false);
                    setError(`Audio preview stopped. ${reason(e)}`);
                }
            }, bounds);
        }
        catch (e) {
            if (generation === playGeneration.current) {
                setPlaying(false);
                setError(reason(e));
            }
        }
    }
    function select(range: Range) { stop(); setSelection(range); }
    function seek(time: number) {
        const wasPlaying = playing;
        stop();
        setHead(time);
        setSelection({ start: time, end: time });
        if (wasPlaying)
            void play(time);
    }
    function apply(kind: Edit, value = 1) {
        if (!audio || blocked)
            return;
        const range = (kind === "fadeIn" || kind === "fadeOut") && fadeScope === "edges" ? { start: 0, end: duration } : selection;
        if (range.end - range.start < sample * .99) {
            setError("Select some audio first.");
            return;
        }
        const next = change(spans, kind, range.start, range.end, value);
        const nextRange = kind === "trim" ? { start: 0, end: range.end - range.start } : kind === "delete" ? { start: range.start, end: range.start } : { start: range.start, end: range.start + (range.end - range.start) / (kind === "speed" ? value : 1) };
        record(labels[kind], next, nextRange, kind === "trim");
    }
    function copy(cut = false) {
        if (!valid || busy || (cut && !canEdit))
            return;
        const copied = section(spans, selection.start, selection.end);
        if (cut && !record("Cut", change(spans, "delete", selection.start, selection.end), { start: selection.start, end: selection.start }))
            return;
        setClipboard(copied);
        if (!cut)
            setStatus(`Copied ${clock(durationOf(copied))} of audio.`);
    }
    function paste() {
        if (blocked || !clipboard.length)
            return;
        const at = selection.start, end = valid ? selection.end : at, inserted = duplicate(clipboard);
        record("Paste", [...section(spans, 0, at), ...inserted, ...section(spans, end, duration)], { start: at, end: at + durationOf(inserted) });
    }
    function split() {
        if (blocked || head < sample || head > duration - sample)
            return;
        const before = section(spans, 0, head), after = section(spans, head, duration), first = after[0]?.clipId, id = clipId();
        let within = true;
        record("Split clip", [...before, ...after.map(span => { within &&= span.clipId === first; return within ? { ...span, clipId: id } : span; })], { start: head, end: head });
    }
    async function process(kind: "normalize" | "gate") {
        if (!audio || blocked || !valid || job.current)
            return;
        const problem = issue(spans);
        if (problem) {
            setError(problem);
            return;
        }
        if (kind === "gate" && section(spans, selection.start, selection.end).some(span => (span.gates?.length ?? 0) >= 4)) {
            setError("This selection has reached its noise gate limit. Export and reopen a copy to continue.");
            return;
        }
        stop();
        const controller = new AbortController();
        job.current = controller;
        setBusy(true);
        setProgress(0);
        setStatus(kind === "gate" ? "Applying noise gate" : "Measuring peak");
        setError("");
        try {
            let next: Span[];
            if (kind === "gate") {
                const changed = await noiseGate(audio, section(spans, selection.start, selection.end), threshold, controller.signal, setProgress);
                next = [...section(spans, 0, selection.start), ...changed, ...section(spans, selection.end, duration)];
            }
            else {
                const peak = await peakOf(audio, section(spans, selection.start, selection.end), controller.signal, setProgress);
                check(controller.signal);
                if (!peak) {
                    setStatus("The selection is silent.");
                    return;
                }
                next = change(spans, "volume", selection.start, selection.end, 10 ** (-1 / 20) / peak);
            }
            check(controller.signal);
            record(kind === "gate" ? "Noise gate" : "Normalize to −1 dBFS", next, selection);
        }
        catch (e) {
            if (!controller.signal.aborted)
                setError(reason(e));
            else
                setStatus("Processing canceled.");
        }
        finally {
            if (job.current === controller) {
                job.current = null;
                setBusy(false);
            }
        }
    }
    function undo(nextCursor: number) {
        if (blocked || nextCursor < 0 || nextCursor >= history.length)
            return;
        stop();
        setCursor(nextCursor);
        const length = durationOf(history[nextCursor].spans);
        setSelection({ start: 0, end: 0 });
        setView({ start: 0, duration: length || 1 });
        setHead(0);
        setStatus(history[nextCursor].label);
    }
    function zoom(factor: number) {
        if (!duration)
            return;
        const length = clamp(view.duration * factor, Math.min(.01, duration), duration), focus = valid ? (selection.start + selection.end) / 2 : head, center = focus >= view.start && focus <= view.start + view.duration ? focus : view.start + view.duration / 2;
        setView({ start: clamp(center - length / 2, 0, duration - length), duration: length });
    }
    async function exportAudio() {
        if (!audio || busy || checking || job.current || !duration || (exportScope === "selection" && !valid))
            return;
        if (ready) {
            download(ready.blob, ready.name);
            return;
        }
        stop();
        const controller = new AbortController();
        job.current = controller;
        setBusy(true);
        setError("");
        setProgress(0);
        setStatus("Exporting audio");
        try {
            const output = exportScope === "selection" ? section(spans, selection.start, selection.end) : spans;
            const blob = await encode(audio, output, settings, controller.signal, setProgress);
            check(controller.signal);
            const name = filename(audio.name, exportScope === "selection" ? "selection" : "edited", settings.format);
            setReady({ blob, name });
            download(blob, name);
            setStatus("Audio exported. Download again any time before the next edit.");
        }
        catch (e) {
            if (!controller.signal.aborted)
                setError(reason(e));
            else
                setStatus("Export canceled.");
        }
        finally {
            if (job.current === controller) {
                job.current = null;
                setBusy(false);
            }
        }
    }
    function keyDown(event: KeyboardEvent<HTMLDivElement>) {
        if (isTyping(event.target))
            return;
        const control = event.target instanceof HTMLElement && event.target.closest("button,summary,[role=slider]");
        const command = event.ctrlKey || event.metaKey, key = event.key.toLowerCase();
        if (command && ["z", "y", "a", "c", "x", "v"].includes(key)) {
            event.preventDefault();
            event.stopPropagation();
            if (event.repeat || busy)
                return;
            if (key === "z")
                undo(cursor + (event.shiftKey ? 1 : -1));
            else if (key === "y")
                undo(cursor + 1);
            else if (key === "a")
                select({ start: 0, end: duration });
            else if (key === "c")
                copy();
            else if (key === "x")
                copy(true);
            else
                paste();
        }
        else if (event.key === " " || event.key === "Delete" || event.key === "Backspace") {
            if (event.key === " " && control)
                return;
            event.preventDefault();
            event.stopPropagation();
            if (event.repeat || busy)
                return;
            if (event.key === " ") {
                if (playing)
                    stop();
                else
                    void play();
            }
            else if (valid)
                apply("delete");
        }
    }
    const moveClip = (index: number, direction: number) => {
        if (blocked || index + direction < 0 || index + direction >= clips.length)
            return;
        const next = [...clips], [clip] = next.splice(index, 1);
        next.splice(index + direction, 0, clip);
        const start = next.slice(0, index + direction).reduce((sum, item) => sum + item.end - item.start, 0);
        record("Move clip", next.flatMap(item => item.spans), { start, end: start + clip.end - clip.start });
    };
    usePanelCommand("audioedit", {
        describe: () => ({ fingerprint: panelInputFingerprint([audioInputId, audio?.name, audio?.rate, audio?.frames, spans.map(({ source, duration, rate, gain, ramps, sourceId, gates }) => ({ source, duration, rate, gain, ramps, sourceId, gates: gates?.map(gate => [gate.source, gate.step, gate.gains.length]) })), history.length, cursor, settings]), count: audio ? (audio.sources?.length ?? 1) : 0, files: audio ? (audio.sources ?? [audio]).map(source => ({ name: source.name, type: "audio/*", size: source.channels.reduce((bytes, channel) => bytes + channel.byteLength, 0) })) : [] }),
        preflight: (_command, files) => !canEdit ? "This app is read-only." : busy || checking || job.current ? "Wait for the current audio operation." : files.length > 1 ? "Use one approved source file for this audio edit." : !audio && !files.length ? "Open an audio file in this app first." : files.map(fileProblem).find(Boolean) || undefined,
        execute: async (command, ctx) => {
            const a = command.arguments, controller = new AbortController();
            const abort = () => controller.abort();
            ctx.signal.addEventListener("abort", abort, { once: true });
            job.current = controller;
            setBusy(true);
            setError("");
            stop();
            try {
                let source = audio, next = spans;
                if (ctx.files.length) {
                    source = await decode(ctx.files[0], controller.signal, setProgress);
                    if (!ctx.current())
                        throw Error("This app changed.");
                    next = original(source);
                }
                if (!source)
                    throw Error("A readable audio source is required.");
                const length = durationOf(next), start = a.start ?? 0, end = a.end ?? length;
                if (start >= end || end > length + .0001)
                    throw Error("The requested trim falls outside this audio timeline.");
                if (a.start !== undefined || a.end !== undefined)
                    next = change(next, "trim", start, end);
                let seconds = durationOf(next);
                if (a.fade_in !== undefined) {
                    if (a.fade_in > seconds)
                        throw Error("The fade-in is longer than the edited audio.");
                    next = change(next, "fadeIn", 0, seconds, a.fade_in);
                }
                if (a.fade_out !== undefined) {
                    if (a.fade_out > seconds)
                        throw Error("The fade-out is longer than the edited audio.");
                    next = change(next, "fadeOut", 0, seconds, a.fade_out);
                }
                if (a.volume !== undefined)
                    next = change(next, "volume", 0, seconds, a.volume);
                if (a.speed !== undefined) {
                    next = change(next, "speed", 0, seconds, a.speed);
                    seconds = durationOf(next);
                }
                const problem = issue(next);
                if (problem)
                    throw Error(problem);
                const nextSettings: Settings = { ...settings, ...(a.format ? { format: a.format } : {}), ...(a.bitrate !== undefined ? { bitrate: a.bitrate } : {}), ...(a.channels !== undefined ? { channels: a.channels } : {}) };
                if (!ctx.current())
                    throw Error("This app changed.");
                if (ctx.files.length) {
                    setAudio(source);
                    setHistory([{ label: "Original", spans: original(source) }, { label: "Itsha audio edit", spans: next }]);
                    setCursor(1);
                    setClipboard([]);
                }
                else {
                    setHistory(all => [...all.slice(0, cursor + 1), { label: "Itsha audio edit", spans: next }]);
                    setCursor(cursor + 1);
                }
                setSettings(nextSettings);
                setSelection({ start: 0, end: seconds });
                setView({ start: 0, duration: seconds });
                setHead(0);
                setReady(null);
                if (a.action === "configure") {
                    setStatus("Itsha audio edit applied.");
                    return { applied: true, text: "Updated this audio timeline's trim, fades and export settings." };
                }
                const blob = await encode(source, next, nextSettings, controller.signal, setProgress);
                if (!ctx.current())
                    throw Error("This app changed before export finished.");
                const name = filename(source.name, "edited", nextSettings.format), artifact = ctx.artifact(blob, name);
                setReady({ blob, name });
                setStatus("Audio export is ready.");
                return { applied: true, text: "Created the edited audio export.", artifacts: [artifact] };
            }
            finally {
                ctx.signal.removeEventListener("abort", abort);
                if (job.current === controller) {
                    job.current = null;
                    setBusy(false);
                }
            }
        },
    });
    return <div className="ot tf stu ae" data-wkey={wkey} data-coarse={coarse || undefined} data-drop={dropping || undefined} tabIndex={0} aria-label="Audio editor" aria-busy={busy} onKeyDown={keyDown} onPointerDownCapture={keepKeyboard.onPointerDown} onMouseDownCapture={event => {
            if (!(event.target instanceof Element && event.target.closest("input,textarea,select,label,[contenteditable]")))
                keepKeyboard.onMouseDown(event);
        }} onDragEnter={event => {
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
                event.dataTransfer.dropEffect = blocked ? "none" : "copy";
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
            if (!blocked)
                void openFiles(Array.from(event.dataTransfer.files), audio ? "append" : "replace");
        }}>
    <Bar name="Audio editor" mobilePrimary={audio
            ? <IconBtn icon={ready ? SK.download : SK.export} label={ready ? "Download" : "Export"} disabled={busy || checking || !duration || (exportScope === "selection" && !valid)} onClick={() => void exportAudio()}/>
            : <Tool icon="replace" label="Open audio or video" disabled={blocked} onClick={() => pick("replace")}/>} mobileItems={[
            ...(audio ? [{ label: "Replace session", onSelect: () => pick("replace"), disabled: blocked },
                { label: "Undo", icon: SK.undo, disabled: blocked || !cursor, onSelect: () => undo(cursor - 1) },
                { label: "Redo", icon: SK.redo, disabled: blocked || cursor >= history.length - 1, onSelect: () => undo(cursor + 1) },
                { label: "Zoom out", icon: SK.zoomOut, disabled: busy || view.duration >= duration, onSelect: () => zoom(2) },
                { label: "Zoom in", icon: SK.zoomIn, disabled: busy || !duration || view.duration <= .01, onSelect: () => zoom(.5) },
                { label: "Fit timeline", icon: SK.fit, disabled: busy || !duration, onSelect: () => setView({ start: 0, duration }) }] : []),
            { label: "Reset edits", disabled: blocked || !audio || cursor === 0, onSelect: () => {
                    if (audio)
                        record("Reset", history[0].spans, { start: 0, end: 0 }, true);
                } }
        ]}><Tool icon="replace" label={audio ? "Replace session" : "Open audio or video"} disabled={blocked} onClick={() => pick("replace")}/><Tool icon="clear" label="Reset edits" disabled={blocked || !audio || cursor === 0} onClick={() => {
            if (audio)
                record("Reset", history[0].spans, { start: 0, end: 0 }, true);
        }}/></Bar>
    <input className="ae-file" ref={picker} type="file" multiple accept={ACCEPT} aria-label="Choose audio or video files" disabled={blocked} onChange={event => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = "";
            if (audio && intent.current === "replace" && files.length)
                setPendingFiles(files);
            else
                void openFiles(files, intent.current);
        }}/>
    {pendingFiles.length > 0 && <Notice onDismiss={() => setPendingFiles([])}>Replace this session with {pendingFiles.length === 1 ? pendingFiles[0].name : `${pendingFiles.length} files`}? Export first to keep your current edit.<ButtonRow className="ae-confirm"><Btn disabled={blocked} onClick={() => void openFiles(pendingFiles, "replace")}>Replace session</Btn><Btn onClick={() => setPendingFiles([])}>Keep current</Btn></ButtonRow></Notice>}
    {error && <Notice tone="error" onDismiss={() => setError("")}>{error}</Notice>}
    {!audio ? <ScrollDropZone icon={SK.audio} title="Edit audio" line="Arrange clips, shape the sound and export." formats={["MP3", "M4A", "WAV", "OGG", "FLAC", "Video audio"]} action={{ label: busy ? "Opening audio…" : "Choose files", disabled: blocked, onClick: () => pick("replace") }}>
      {!canEdit && <p className="stu-note">This app is read-only.</p>}
      {busy && <><Progress label={status} value={progress}/><Btn onClick={() => job.current?.abort()}>Cancel</Btn></>}
      {!busy && status && <p className="stu-note" role="status">{status}</p>}
    </ScrollDropZone> : <>
      {!mobileHeader && <div className="stu-toolbar ae-toolbar" data-bar-glass="">
        <div className="ae-tool-group"><IconBtn icon={SK.undo} label="Undo" disabled={blocked || !cursor} onClick={() => undo(cursor - 1)}/><IconBtn icon={SK.redo} label="Redo" disabled={blocked || cursor >= history.length - 1} onClick={() => undo(cursor + 1)}/></div>
        <div className="ae-tool-group"><IconBtn icon={SK.zoomOut} label="Zoom out" disabled={busy || view.duration >= duration} onClick={() => zoom(2)}/><IconBtn icon={SK.zoomIn} label="Zoom in" disabled={busy || !duration || view.duration <= .01} onClick={() => zoom(.5)}/><IconBtn icon={SK.fit} label="Fit timeline" disabled={busy || !duration} onClick={() => setView({ start: 0, duration })}/></div>
        <Btn tone="primary" icon={ready ? SK.download : SK.export} disabled={busy || checking || !duration || (exportScope === "selection" && !valid)} onClick={() => void exportAudio()}>{ready ? "Download" : "Export"}</Btn>
        <span className="stu-meta"><b title={audio.name}>{clips.length > 1 ? `${clips.length} clips · ${audio.name}` : audio.name}</b><span>{audio.rate / 1000} kHz · {clock(duration)}</span></span>
      </div>}
      {busy && <div className="ae-busy"><span role="status">{status}</span><Progress label={status} value={progress}/><Btn onClick={() => job.current?.abort()}>Cancel</Btn></div>}
      {!canEdit && <p className="stu-note ae-readonly">Read-only · Preview and download are available.</p>}
      <div className="stu-work" data-bar-scroll={barPage()}>
        <div className="stu-stage top ae-stage">{mobileHeader && <p className="stu-note">{clips.length > 1 ? `${clips.length} clips · ${audio.name}` : audio.name} · {audio.rate / 1000} kHz · {clock(duration)}</p>}
          <div className="ae-wave-card stu-media"><Waveform audio={audio} spans={spans} selection={selection} view={view} playhead={head} disabled={busy} onSelect={select} onSeek={seek}/></div>
          <div className="stu-transport ae-transport">
            <IconBtn icon={SK.skipBack} label="Return to start" disabled={busy || !duration} onClick={() => seek(0)}/>
            <IconBtn className="stu-play" round icon={playing ? SK.pause : SK.play} label={playing ? "Pause" : "Play"} disabled={busy || !duration} onClick={() => {
                if (playing)
                    stop();
                else
                    void play();
            }}/>
            <span className="stu-time"><b>{clock(head)}</b> / {clock(duration)}</span>
            
            <span className="ae-selection-play">
              <Btn icon={SK.play} disabled={busy || !valid} onClick={() => void play(selection.start, true)}>Play selection</Btn>
              <IconBtn icon={ICON.loop} label="Loop selection" pressed={loop} disabled={busy || !valid} onClick={() => { stop(); setLoop(!loop); }}/>
            </span>
          </div>
          <div className="ae-editbar" role="toolbar" aria-label="Audio edits">
            <IconBtn icon={ICON.cut} label="Cut selection" disabled={blocked || !valid} onClick={() => copy(true)}/><IconBtn icon={ICON.copy} label="Copy selection" disabled={busy || !valid} onClick={() => copy()}/><IconBtn icon={ICON.paste} label={valid ? "Replace selection with copied audio" : "Paste at playhead"} disabled={blocked || !clipboard.length} onClick={paste}/><IconBtn icon={ICON.split} label="Split clip at playhead" disabled={blocked || head < sample || head > duration - sample} onClick={split}/>
            <Btn icon={SK.zoomIn} disabled={busy || !valid} onClick={() => setView({ start: clamp(selection.start, 0, Math.max(0, duration - Math.max(.01, selection.end - selection.start))), duration: Math.min(duration, Math.max(.01, selection.end - selection.start)) })}>Zoom selection</Btn>
          </div>
          {view.duration < duration && <div className="ae-pan"><Slider label="View start" min={0} max={duration - view.duration} step={Math.max(.001, view.duration / 500)} value={view.start} disabled={busy} format={clock} onChange={start => setView(current => ({ ...current, start }))}/></div>}
          <p className="ae-selection-readout">{valid ? `${clock(selection.start)} – ${clock(selection.end)} · ${clock(selection.end - selection.start)} selected` : `Cursor ${clock(selection.start)}`}{clipboard.length > 0 && <span>{clock(durationOf(clipboard))} copied</span>}</p>
          {status && !busy && <Notice onDismiss={() => setStatus("")}>{status}</Notice>}
          <div className="ae-clips"><Section title={`Clips · ${clips.length}`} action={{ label: "Add files", disabled: blocked, onClick: () => pick("append") }}>
            {clips.length ? <ol className="ae-clip-list">{clips.map((clip, index) => <li key={`${clip.id}-${index}`} data-selected={selection.start === clip.start && selection.end === clip.end || undefined}>
              <button type="button" className="ae-clip-info" disabled={busy} onClick={() => { select({ start: clip.start, end: clip.end }); setHead(clip.start); }}><b>{index + 1}. {clip.name}</b><span>{clock(clip.start)} · {clock(clip.end - clip.start)}</span></button>
              <div className="ae-clip-actions"><IconBtn icon={SK.up} label={`Move clip ${index + 1} earlier`} disabled={blocked || index === 0} onClick={() => moveClip(index, -1)}/><IconBtn icon={SK.down} label={`Move clip ${index + 1} later`} disabled={blocked || index === clips.length - 1} onClick={() => moveClip(index, 1)}/><IconBtn icon={SK.trash} label={`Remove clip ${index + 1}`} disabled={blocked} onClick={() => record("Remove clip", [...section(spans, 0, clip.start), ...section(spans, clip.end, duration)])}/></div>
            </li>)}</ol> : <p className="stu-note">Timeline empty. Paste audio, add a file or undo.</p>}
          </Section></div>
          <p className="stu-note">Tap to place the cursor; drag to select. Files and edits stay here until you close or reload this app.</p>
        </div>
        <aside className="stu-inspector"><div className="stu-scroll"><fieldset disabled={blocked}>
          <Section title="Selection" action={{ label: "Select all", disabled: busy || !duration, onClick: () => select({ start: 0, end: duration }) }}><Card><div className="stu-fields">
            <NumberField label="Start in seconds" min={0} max={selection.end} step={.001} value={selection.start} onChange={start => select({ ...selection, start: clamp(start, 0, selection.end) })}/>
            <NumberField label="End in seconds" min={selection.start} max={duration} step={.001} value={selection.end} onChange={end => select({ ...selection, end: clamp(end, selection.start, duration) })}/>
          </div></Card></Section>
          <Section title="Edit"><Card><Rows label="Selection edits">
            <Row label={<span className="ae-edit-label"><SkIcon d={SK.trim}/>Trim to selection</span>} disabled={!valid} onClick={() => apply("trim")}/>
            <Row label={<span className="ae-edit-label"><SkIcon d={SK.trash}/>Delete selection</span>} disabled={!valid} onClick={() => apply("delete")}/>
            <Row label={<span className="ae-edit-label"><SkIcon d={SK.sound}/>Silence selection</span>} disabled={!valid} onClick={() => apply("silence")}/>
            <Row label={<span className="ae-edit-label"><SkIcon d={SK.adjust}/>Normalize selection</span>} value="−1 dBFS" disabled={!valid} onClick={() => void process("normalize")}/>
          </Rows></Card></Section>
          <Section title="Fades"><Card>
            <Choice<"selection" | "edges"> label="Fade area" value={fadeScope} disabled={blocked} options={[{ value: "selection", label: "Selection" }, { value: "edges", label: "Start and end" }]} onChange={setFadeScope}/>
            <Choice label="Fade length" value={fade} disabled={blocked} options={[.01, .05, .1, .25, .5, 1, 2, 5, 10].map(value => ({ value, label: `${value} ${value === 1 ? "second" : "seconds"}` }))} onChange={setFade}/>
            <ButtonRow grouped className="ae-actions"><Btn disabled={fadeScope === "selection" ? !valid : !duration} onClick={() => apply("fadeIn", fade)}>Fade in</Btn><Btn disabled={fadeScope === "selection" ? !valid : !duration} onClick={() => apply("fadeOut", fade)}>Fade out</Btn></ButtonRow>
          </Card></Section>
          <Section title="Noise gate"><Card>
            <Slider label="Threshold" min={-72} max={-12} step={1} reset={-40} value={threshold} disabled={blocked} format={v => `${signed(v)} dBFS`} onChange={setThreshold}/>
            <ButtonRow grouped className="ae-actions"><Btn wide disabled={!valid} onClick={() => void process("gate")}>Apply to selection</Btn></ButtonRow>
          </Card><p className="stu-note">Attenuates quiet passages; noise under speech remains.</p></Section>
          <Section title="Volume"><Card>
            <Slider label="Gain" min={-24} max={24} step={.5} reset={0} value={volume} disabled={blocked} format={v => `${signed(v, v % 1 ? 1 : 0)} dB`} onChange={setVolume}/>
            <ButtonRow grouped className="ae-actions"><Btn wide disabled={!valid || volume === 0} onClick={() => apply("volume", 10 ** (volume / 20))}>Apply to selection</Btn></ButtonRow>
          </Card><p className="stu-note">Positive gain may clip; normalize to set the peak.</p></Section>
          <Section title="Speed"><Card>
            <Slider label="Speed" min={0} max={SPEEDS.length - 1} step={1} origin={2} reset={2} value={SPEEDS.indexOf(speed)} disabled={blocked} format={v => `${SPEEDS[v]}×`} inputProps={{ "aria-valuetext": `${speed}×` }} onChange={index => setSpeed(SPEEDS[index])}/>
            <ButtonRow grouped className="ae-actions"><Btn wide disabled={!valid || speed === 1} onClick={() => apply("speed", speed)}>Apply to selection</Btn></ButtonRow>
          </Card><p className="stu-note">Speed also changes pitch.</p></Section>
          <Section title="History"><Card><details className="ae-history-group"><summary>Edit history<SkIcon d={SK.down}/></summary><ol className="ae-history">{history.map((step, index) => <li key={index}><button type="button" disabled={index === cursor} aria-current={index === cursor ? "step" : undefined} onClick={() => undo(index)}>{step.label}{index > cursor ? " · undone" : ""}</button></li>)}</ol></details></Card></Section>
        </fieldset>
          <Section title="Export range"><Card><Choice<"all" | "selection"> label="Include" value={exportScope} disabled={busy} options={[{ value: "all", label: "Full timeline" }, { value: "selection", label: "Selection only" }]} onChange={setExportScope}/></Card></Section>
          <AudioOptions value={settings} disabled={busy} onChange={next => {
                if (!job.current)
                    setSettings(next);
            }} onError={setError} onChecking={setChecking} rate={audio.rate} channels={2}/>
        </div></aside>
      </div>
    </>}
  </div>;
}
