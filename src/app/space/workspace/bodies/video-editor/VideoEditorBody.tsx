"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useWidget } from "../../widget-context.tsx";
import { panelInputFingerprint, usePanelCommand } from "../../../../../local/adapters/unit_5faf58fc95d2bd86.ts";
import { barPage, ScrollDropZone, Bar, Rows, SwitchRow, Tool, useCoarse, useMobileAppHeader } from "../others/ui.tsx";
import { ButtonRow, Btn, Card, IconBtn, SkIcon, Notice, Progress, Section, SK, Slider, bytes } from "../studio/Studio.tsx";
import { baseName, download, errorText, type Result } from "../video-convert/engine.ts";
import { Action, Choice, TimeField, timeText } from "./controls.tsx";
import { ACCEPT, exportTimeline, fileBytes, fileCount, manifest, MAX_FILES, MAX_PCM, missingMedia, openMedia, pcmBytes, type Assets, type ExportSettings } from "./engine.ts";
import { clamp, durationOf, empty, FULL, frame, length, MAX_DURATION, MAX_SEGMENTS, MAX_SOURCES, MAX_TRACKS, move, ordered, outputSize, parseProject, patch, removeRange, reorder, segment, serialize, split, trim, trimStart, uid, type Placement, type Project, type Ratio, type Segment } from "./model.ts";
import { Playback } from "./playback.ts";
import Timeline from "./Timeline.tsx";
import Preview from "./Preview.tsx";
import VideoFormats from "./Formats.tsx";
import { useKeptState } from "../image-convert/queue-tools.tsx";
import "./video-editor.css";
import "../media-fields/media-fields.css";
type Mode = "Clip" | "Crop" | "Rotate" | "Resize" | "Sound" | "Export";
type History = {
    past: Project[];
    present: Project;
    future: Project[];
};
const FPS = { "24": 24, "25": 25, "29.97": 30000 / 1001, "30": 30, "50": 50, "59.94": 60000 / 1001, "60": 60 };
const MODES: {
    value: Mode;
    label: string;
    icon: string;
}[] = [
    { value: "Clip", label: "Clip", icon: SK.trim }, { value: "Crop", label: "Crop", icon: SK.crop }, { value: "Rotate", label: "Rotate", icon: SK.rotate },
    { value: "Resize", label: "Resize", icon: SK.resize }, { value: "Sound", label: "Sound", icon: SK.sound }, { value: "Export", label: "Export", icon: SK.export }
];
const SPLIT = "M12 3v18M4 8h5v8H4zM15 8h5v8h-5z", MARK_IN = "M16 4H8v16h8M8 12h12", MARK_OUT = "M8 4h8v16H8M4 12h12";
const SAVE = "M4 4h14l2 2v14H4zM8 4v6h8V4M8 20v-7h8v7";
const same = (a: Project, b: Project) => JSON.stringify(a) === JSON.stringify(b);
export default function VideoEditorBody({ wkey }: {
    wkey: string;
}) {
    const inspectorId = useId();
    const mobileHeader = useMobileAppHeader();
    const widget = useWidget(), canEdit = widget?.canEdit ?? true, coarse = useCoarse();
    const keep = widget?.id ?? wkey;
    const [history, setHistory] = useKeptState<History>(keep, "history", { past: [], present: empty(), future: [] }), [assets, setAssets] = useKeptState<Assets>(keep, "assets", new Map());
    const [selected, setSelected] = useKeptState<string | null>(keep, "selected", null), [mode, setMode] = useKeptState<Mode>(keep, "mode", "Clip"), [current, setCurrent] = useKeptState(keep, "current", 0), [playing, setPlaying] = useState(false);
    const [range, setRange] = useKeptState<[
        number,
        number
    ] | null>(keep, "range", null), [ripple, setRipple] = useKeptState(keep, "ripple", true), [settings, setSettings] = useKeptState<ExportSettings>(keep, "settings", { format: "mp4", quality: "High" });
    const [opening, setOpening] = useState<string | null>(null), [progress, setProgress] = useState<number | null>(null), [openProgress, setOpenProgress] = useState(0), [ready, setReady] = useKeptState<Result | null>(keep, "ready", null), [downloaded, setDownloaded] = useKeptState(keep, "downloaded", false);
    const [fitRequest, setFitRequest] = useState(0);
    const importPlacement = useRef<Placement | undefined>(undefined);
    const [error, setError] = useState(""), [note, setNote] = useState(""), [dropping, setDropping] = useState(false);
    const picker = useRef<HTMLInputElement>(null), projectPicker = useRef<HTMLInputElement>(null), relinkId = useRef<string | null>(null), job = useRef<AbortController | null>(null);
    const alive = useRef(true), playback = useRef<Playback | null>(null), draft = useRef<Project | null>(null), projectRef = useRef(history.present), assetsRef = useRef(assets), permission = useRef(canEdit);
    projectRef.current = history.present;
    assetsRef.current = assets;
    permission.current = canEdit;
    const p = history.present, clip = p.segments.find(s => s.id === selected), media = p.sources.find(s => s.id === clip?.sourceId), total = durationOf(p);
    const busy = opening !== null || progress !== null, disabled = busy || !canEdit, size = outputSize(p), missing = missingMedia(p, assets);
    const audio = p.segments.some(s => !s.mute && s.volume > 0 && assets.get(s.sourceId)?.audio);
    const track = clip?.track ?? 0, row = ordered(p, track), index = row.findIndex(s => s.id === clip?.id), next = row[index + 1], prev = row[index - 1];
    const splitTarget = clip, editTime = frame(current, p.frameRate);
    const canSplit = !!splitTarget && editTime - splitTarget.at >= 1 / p.frameRate - 1e-6 && splitTarget.at + length(splitTarget) - editTime >= 1 / p.frameRate - 1e-6 && p.segments.length < MAX_SEGMENTS;
    function stop() { playback.current?.stop(); setPlaying(false); }
    useEffect(() => { alive.current = true; playback.current = new Playback(); return () => { alive.current = false; job.current?.abort(); playback.current?.dispose(); }; }, []);
    useEffect(() => {
        if (!canEdit) {
            job.current?.abort();
            stop();
            cancelDraft();
        }
    }, [canEdit]);
    useEffect(() => {
        if (widget && !widget.active) {
            stop();
            cancelDraft();
        }
    }, [widget?.active]);
    useEffect(() => {
        const hide = () => {
            if (document.hidden)
                stop();
        };
        document.addEventListener("visibilitychange", hide);
        return () => document.removeEventListener("visibilitychange", hide);
    }, []);
    const [shown] = useKeptState<{
        p?: Project;
        assets?: Assets;
        settings?: ExportSettings;
    }>(keep, "shown", {});
    useEffect(() => {
        if (shown.p === p && shown.assets === assets && shown.settings === settings)
            return;
        const first = !shown.p;
        Object.assign(shown, { p, assets, settings });
        if (first)
            return;
        stop();
        setReady(null);
        setCurrent(time => clamp(time, 0, durationOf(p)));
    }, [p, assets, settings]);
    useEffect(() => {
        if (selected && !p.segments.some(s => s.id === selected)) {
            setSelected(p.segments[0]?.id ?? null);
            setRange(null);
        }
    }, [p, selected]);
    function change(value: Project) {
        if (disabled || !permission.current)
            return;
        stop();
        draft.current = null;
        projectRef.current = value;
        setHistory(old => same(old.present, value) ? old : { past: [...old.past.slice(-79), old.present], present: value, future: [] });
    }
    function begin() {
        if (disabled)
            return;
        stop();
        draft.current ??= projectRef.current;
    }
    function preview(value: Project) {
        if (disabled || !permission.current)
            return;
        projectRef.current = value;
        setHistory(old => ({ ...old, present: value }));
    }
    function finish() {
        const before = draft.current;
        draft.current = null;
        if (!before)
            return;
        setHistory(old => same(before, old.present) ? old : { past: [...old.past.slice(-79), before], present: old.present, future: [] });
    }
    function cancelDraft() {
        const before = draft.current;
        draft.current = null;
        if (before) {
            projectRef.current = before;
            setHistory(old => ({ ...old, present: before }));
        }
    }
    function editClip(values: Partial<Segment>) {
        if (!clip)
            return;
        const value = patch(projectRef.current, clip.id, values);
        if (draft.current)
            preview(value);
        else
            change(value);
    }
    function undo(redo = false) {
        if (disabled)
            return;
        stop();
        cancelDraft();
        setRange(null);
        setHistory(old => redo ? old.future.length ? { past: [...old.past, old.present], present: old.future[0], future: old.future.slice(1) } : old : old.past.length ? { past: old.past.slice(0, -1), present: old.past[old.past.length - 1], future: [old.present, ...old.future] } : old);
    }
    function seek(time: number) { stop(); setCurrent(clamp(frame(time, p.frameRate), 0, total)); }
    function select(id: string) {
        setSelected(id);
        if (id !== selected)
            setRange(null);
    }
    async function play() {
        if (playing) {
            stop();
            return;
        }
        if (busy || !total)
            return;
        if (missing.length) {
            setError("Relink the missing source files before playing this edit.");
            return;
        }
        setMode(m => m === "Crop" ? "Clip" : m);
        setError("");
        const offset = current >= total - .00001 ? 0 : current;
        setCurrent(offset);
        setPlaying(true);
        try {
            await playback.current?.start(p, assets, offset, time => {
                if (alive.current)
                    setCurrent(time);
            }, () => {
                if (alive.current) {
                    setPlaying(false);
                    setCurrent(total);
                }
            }, reason => {
                if (alive.current) {
                    stop();
                    setError(errorText(reason));
                }
            }, () => {
                if (alive.current)
                    setNote("The mix reaches full scale. Lower clip volumes for more headroom. Preview and export limit peaks.");
            });
        }
        catch (reason) {
            if (alive.current) {
                stop();
                setError(errorText(reason));
            }
        }
    }
    function openPicker(target?: string, placement?: Placement) {
        relinkId.current = target ?? null;
        importPlacement.current = placement;
        if (picker.current) {
            picker.current.multiple = !target;
            picker.current.accept = placement?.track ? ".mp3,.m4a,.aac,.wav,.ogg,.opus,.flac" : ACCEPT;
            picker.current.click();
        }
    }
    async function choose(files: File[], placement?: Placement) {
        if (disabled || job.current || !files.length)
            return;
        stop();
        setReady(null);
        setError("");
        setNote("");
        const controller = new AbortController();
        job.current = controller;
        setOpening("Opening media…");
        setOpenProgress(0);
        const targetId = relinkId.current;
        relinkId.current = null;
        let value = { ...projectRef.current, sources: projectRef.current.sources.filter(m => projectRef.current.segments.some(s => s.sourceId === m.id)) }, nextAssets = new Map(assetsRef.current), added = 0, linked = 0, lastId: string | null = null;
        let cursor = placement?.at ?? 0;
        const errors: string[] = [];
        try {
            if (files.length > MAX_SOURCES)
                throw new Error("Import up to 32 source files per project.");
            for (const [i, file] of files.entries()) {
                if (controller.signal.aborted)
                    break;
                const relink = value.sources.find(m => !nextAssets.has(m.id) && (targetId ? m.id === targetId : m.name === file.name && m.size === file.size && m.modified === file.lastModified));
                const replace = targetId ? value.sources.find(m => m.id === targetId) : relink;
                const retained = new Map([...nextAssets].filter(([id]) => id !== replace?.id));
                const heldBytes = fileBytes(retained);
                try {
                    if (!replace && (value.sources.length >= MAX_SOURCES || fileCount(nextAssets) >= MAX_SOURCES))
                        throw new Error("This session has 32 sources. Save the edit and reopen the app to release unused media.");
                    if (heldBytes + file.size > MAX_FILES)
                        throw new Error("This session would exceed 2 GB of source files. Save the edit and reopen the app to release unused media.");
                    if (!replace && value.segments.length >= MAX_SEGMENTS)
                        throw new Error("This edit has 300 clips. Remove a section before importing more.");
                    setOpening(`Opening ${i + 1} of ${files.length} · ${file.name}`);
                    const asset = await openMedia(file, controller.signal, MAX_PCM - pcmBytes(retained), n => {
                        if (alive.current)
                            setOpenProgress((i + n) / files.length);
                    });
                    if (controller.signal.aborted || !alive.current || !permission.current)
                        return;
                    if (replace) {
                        const end = Math.max(...value.segments.filter(s => s.sourceId === replace.id).map(s => s.end), 0);
                        if (asset.kind !== replace.kind || asset.duration + .001 < end)
                            throw new Error("The replacement must be the same media type and long enough for every saved clip.");
                        asset.id = replace.id;
                        nextAssets.set(asset.id, asset);
                        value = { ...value, sources: value.sources.map(m => m.id === asset.id ? manifest(asset) : m) };
                        linked++;
                    }
                    else {
                        let fps = value.frameRate;
                        if (!value.sources.length && asset.kind === "video") {
                            const standards = [24, 25, 30000 / 1001, 30, 50, 60000 / 1001, 60];
                            fps = standards.reduce((a, b) => Math.abs(b - asset.fps) < Math.abs(a - asset.fps) ? b : a);
                        }
                        const track = placement?.track ?? (asset.kind === "video" ? 0 : Math.min(MAX_TRACKS, Math.max(1, ...value.segments.filter(s => s.kind === "audio").map(s => s.track + 1))));
                        if (!track && asset.kind !== "video")
                            throw new Error("Drop sound onto an audio lane.");
                        if (track && !asset.audio)
                            throw new Error("This file has no sound for an audio lane.");
                        const end = placement ? cursor : ordered(value, track).reduce((n, s) => Math.max(n, s.at + length(s)), 0), at = Math.max(0, Math.ceil((end - 1e-7) * fps) / fps);
                        const s = segment(manifest(asset), at, track);
                        if (track)
                            s.kind = "audio";
                        s.end = Math.floor((s.end + 1e-7) * fps) / fps;
                        if (value.segments.some(other => other.track === track && at < other.at + length(other) - 1e-6 && at + length(s) > other.at + 1e-6))
                            throw new Error("That position overlaps a clip. Drop into an open part of the lane.");
                        if (s.end < 1 / fps - 1e-6 || at + length(s) > MAX_DURATION)
                            throw new Error("Clips need at least one frame and the timeline must stay within two hours.");
                        nextAssets.set(asset.id, asset);
                        value = { ...value, frameRate: fps, sources: [...value.sources, manifest(asset)], segments: [...value.segments, s] };
                        added++;
                        lastId = s.id;
                        cursor = s.at + length(s);
                    }
                }
                catch (reason) {
                    if (controller.signal.aborted)
                        break;
                    errors.push(`${file.name}: ${errorText(reason)}`);
                }
            }
            if (!alive.current || !permission.current)
                return;
            if (!controller.signal.aborted && (added || linked)) {
                setAssets(nextAssets);
                change(value);
                setFitRequest(n => n + 1);
                setRange(null);
                if (lastId) {
                    setSelected(lastId);
                    const s = value.segments.find(s => s.id === lastId)!;
                    setCurrent(s.at);
                    setMode(s.kind === "audio" ? "Sound" : "Clip");
                }
            }
            if (controller.signal.aborted)
                setNote("Import canceled. The project is unchanged.");
            else if (errors.length)
                setError(errors.slice(0, 8).join("\n") + (errors.length > 8 ? `\n${errors.length - 8} more files could not be opened.` : ""));
        }
        catch (reason) {
            if (alive.current && !controller.signal.aborted)
                setError(errorText(reason));
        }
        finally {
            if (job.current === controller)
                job.current = null;
            if (alive.current)
                setOpening(null);
        }
    }
    async function loadProject(file?: File) {
        if (!file || disabled || job.current)
            return;
        if (file.size > 1024 * 1024) {
            setError("Edit files must be under 1 MB. Select an .itsha-video.json project.");
            return;
        }
        const controller = new AbortController();
        job.current = controller;
        setOpening("Opening edit…");
        setError("");
        stop();
        try {
            const value = parseProject(await file.text());
            if (!alive.current || controller.signal.aborted || !permission.current)
                return;
            const nextAssets = new Map(assetsRef.current);
            for (const source of value.sources) {
                const match = [...nextAssets.values()].find(a => a.kind === source.kind && a.name === source.name && a.size === source.size && a.modified === source.modified && a.duration >= source.duration - .001);
                if (match && !nextAssets.has(source.id))
                    nextAssets.set(source.id, { ...match, id: source.id });
            }
            setAssets(nextAssets);
            change(value);
            setFitRequest(n => n + 1);
            setSelected(value.segments[0]?.id ?? null);
            setCurrent(0);
            setRange(null);
            setNote("Edit opened. Relink any missing sources to play or export. Media is never stored in the edit file.");
        }
        catch (reason) {
            if (alive.current)
                setError(errorText(reason));
        }
        finally {
            if (job.current === controller)
                job.current = null;
            if (alive.current)
                setOpening(null);
        }
    }
    async function exportVideo() {
        if (disabled || job.current)
            return;
        stop();
        setError("");
        setReady(null);
        setMode("Export");
        const controller = new AbortController();
        job.current = controller;
        setProgress(0);
        try {
            const result = await exportTimeline(p, assets, settings, controller.signal, value => {
                if (alive.current)
                    setProgress(value);
            });
            if (!alive.current || controller.signal.aborted || !permission.current)
                return;
            setReady(result);
            download(result.blob, result.name);
            setDownloaded(true);
        }
        catch (reason) {
            if (alive.current)
                setError(controller.signal.aborted ? "Export canceled. Your edits are kept." : errorText(reason));
        }
        finally {
            if (job.current === controller)
                job.current = null;
            if (alive.current)
                setProgress(null);
        }
    }
    function deleteSelection(useRange: boolean) {
        if (disabled)
            return;
        const a = useRange && range ? Math.min(...range) : clip?.at, b = useRange && range ? Math.max(...range) : clip ? clip.at + length(clip) : undefined;
        if (a === undefined || b === undefined || b <= a)
            return;
        const value = removeRange(p, track, a, b, ripple);
        if (value.segments.length > MAX_SEGMENTS) {
            setError("This cut would exceed 300 clips. Remove another clip first.");
            return;
        }
        change(value);
        setRange(null);
        setCurrent(clamp(a, 0, durationOf(value)));
    }
    function separateSound() {
        if (!clip || clip.kind !== "video" || disabled || !assets.get(clip.sourceId)?.audio)
            return;
        if (p.segments.length >= MAX_SEGMENTS) {
            setError("This edit has 300 clips. Remove a clip first.");
            return;
        }
        const track = Array.from({ length: MAX_TRACKS }, (_, i) => i + 1).find(track => !p.segments.some(s => s.track === track && clip.at < s.at + length(s) && clip.at + length(clip) > s.at));
        if (!track) {
            setError("All eight audio tracks are occupied at this time. Move or remove an audio clip first.");
            return;
        }
        const detached: Segment = { ...clip, id: uid(), kind: "audio", track, mute: false };
        change({ ...patch(p, clip.id, { mute: true }), segments: [...patch(p, clip.id, { mute: true }).segments, detached] });
        setSelected(detached.id);
        setRange(null);
    }
    function cropRatio(value: Ratio) {
        if (!clip || !media)
            return;
        const turned = clip.rotate === 90 || clip.rotate === 270, w = turned ? media.height : media.width, h = turned ? media.width : media.height;
        const r = value === "Free" ? null : Number(value.split(":")[0]) / Number(value.split(":")[1]) / (w / h);
        const width = r === null ? clip.crop.width : Math.min(1, r), height = r === null ? clip.crop.height : Math.min(1, 1 / r);
        editClip({ ratio: value, crop: r === null ? clip.crop : { x: (1 - width) / 2, y: (1 - height) / 2, width, height } });
    }
    usePanelCommand("videoedit", {
        describe: () => ({ fingerprint: panelInputFingerprint([p, selected, settings, [...assets.values()].map(asset => [asset.id, asset.size, asset.modified])]), count: assets.size, files: [...assets.values()].map(asset => ({ name: asset.name, type: asset.file.type || "video/*", size: asset.size })) }),
        preflight: (_command, files) => !canEdit ? "This app is read-only." : disabled || job.current ? "Wait for the current video operation." : files.length > 1 ? "Use one approved source video for this edit." : !p.segments.some(segment => segment.kind === "video") && !files.length ? "Open a video in this app first." : missing.length && !files.length ? "Relink the missing video sources first." : undefined,
        execute: async (command, ctx) => {
            const a = command.arguments, controller = new AbortController();
            const abort = () => controller.abort();
            ctx.signal.addEventListener("abort", abort, { once: true });
            job.current = controller;
            stop();
            setOpening("Preparing reviewed video edit…");
            setError("");
            try {
                let value = projectRef.current, mediaAssets = new Map(assetsRef.current), selectedId = selected;
                if (ctx.files.length) {
                    if (mediaAssets.size >= MAX_SOURCES || fileBytes(mediaAssets) + ctx.files[0].size > MAX_FILES)
                        throw Error("The current video project cannot hold another source.");
                    const asset = await openMedia(ctx.files[0], controller.signal, MAX_PCM - pcmBytes(mediaAssets), setOpenProgress);
                    if (!ctx.current())
                        throw Error("This app changed.");
                    if (asset.kind !== "video")
                        throw Error("This command requires a video source.");
                    const at = ordered(value, 0).reduce((end, clip) => Math.max(end, clip.at + length(clip)), 0), added = segment(manifest(asset), at, 0);
                    mediaAssets.set(asset.id, asset);
                    value = { ...value, sources: [...value.sources, manifest(asset)], segments: [...value.segments, added] };
                    selectedId = added.id;
                }
                const target = value.segments.find(segment => segment.id === selectedId && segment.kind === "video") ?? ordered(value, 0).find(segment => segment.kind === "video") ?? value.segments.find(segment => segment.kind === "video"), source = value.sources.find(source => source.id === target?.sourceId);
                if (!target || !source || target.kind !== "video")
                    throw Error("Select the video clip to edit in this app.");
                const start = a.start ?? target.start, end = a.end ?? target.end;
                if (start >= end || end > source.duration || end - start < 1 / value.frameRate)
                    throw Error("The requested trim falls outside the selected source video.");
                const rotation = a.rotation ?? target.rotate, ratio = a.ratio ?? target.ratio, turned = rotation === 90 || rotation === 270, width = turned ? source.height : source.width, height = turned ? source.width : source.height;
                const factor = ratio === "Free" ? null : Number(ratio.split(":")[0]) / Number(ratio.split(":")[1]) / (width / height), crop = factor === null ? target.crop : { x: (1 - Math.min(1, factor)) / 2, y: (1 - Math.min(1, 1 / factor)) / 2, width: Math.min(1, factor), height: Math.min(1, 1 / factor) };
                value = patch(value, target.id, { start, end, ratio, crop, rotate: rotation, ...(a.mute !== undefined ? { mute: a.mute } : {}), ...(a.volume !== undefined ? { volume: a.volume } : {}) });
                if (a.resolution)
                    value = { ...value, resolution: a.resolution };
                if (durationOf(value) > MAX_DURATION || value.segments.length > MAX_SEGMENTS || missingMedia(value, mediaAssets).length)
                    throw Error("The edited project exceeds its limits or has missing source media.");
                const nextSettings: ExportSettings = { ...settings, ...(a.format ? { format: a.format } : {}) };
                if (!ctx.current())
                    throw Error("This app changed.");
                projectRef.current = value;
                assetsRef.current = mediaAssets;
                setAssets(mediaAssets);
                setHistory(old => ({ past: [...old.past.slice(-79), old.present], present: value, future: [] }));
                setSelected(target.id);
                setSettings(nextSettings);
                setCurrent(target.at);
                setReady(null);
                setFitRequest(n => n + 1);
                if (a.action === "configure")
                    return { applied: true, text: "Updated the selected video's trim, crop and export settings in this app." };
                setProgress(0);
                const result = await exportTimeline(value, mediaAssets, nextSettings, controller.signal, progress => {
                    if (ctx.current())
                        setProgress(progress);
                });
                if (!ctx.current())
                    throw Error("This app changed before export finished.");
                const artifact = ctx.artifact(result.blob, result.name);
                setReady(result);
                setDownloaded(false);
                setNote("Video export is ready.");
                return { applied: true, text: "Created the edited video export.", artifacts: [artifact] };
            }
            finally {
                ctx.signal.removeEventListener("abort", abort);
                if (job.current === controller)
                    job.current = null;
                if (alive.current) {
                    setOpening(null);
                    setProgress(null);
                }
            }
        },
    });
    const lockedReason = !canEdit ? "This app is read-only." : busy ? "Wait for the current operation to finish." : undefined;
    const trimReason = lockedReason || (!clip ? "Select a clip first." : editTime - clip.at < 1 / p.frameRate - 1e-6 || clip.at + length(clip) - editTime < 1 / p.frameRate - 1e-6 ? "Place the playhead inside the selected clip, at least one frame from either edge." : undefined);
    const sliderEvents = { onPointerDown: begin, onPointerUp: finish, onPointerCancel: cancelDraft, onLostPointerCapture: finish, onKeyDown: () => begin(), onKeyUp: finish, onBlur: finish };
    return <div className="tf ot stu ve" data-bar-scroll={barPage("safe") ?? ""} data-tool={wkey} data-coarse={coarse || undefined} data-drop-files={dropping || undefined} onDragOver={event => {
            if (event.dataTransfer.types.includes("Files")) {
                event.preventDefault();
                event.stopPropagation();
                setDropping(true);
                event.dataTransfer.dropEffect = disabled ? "none" : "copy";
            }
        }} onDragLeave={event => {
            if (!event.currentTarget.contains(event.relatedTarget as Node))
                setDropping(false);
        }} onDrop={event => {
            event.preventDefault();
            event.stopPropagation();
            setDropping(false);
            relinkId.current = null;
            const files = Array.from(event.dataTransfer.files);
            if (files.length === 1 && /\.json$/i.test(files[0].name))
                void loadProject(files[0]);
            else
                void choose(files);
        }}>
    <Bar name="Video editor" mobilePrimary={p.sources.length ? <IconBtn icon={SK.export} label={progress === null ? "Export" : "Exporting…"} disabled={!!lockedReason || !total || !!missing.length} onClick={() => void exportVideo()}/> : <Tool icon="plus" label="Import video or audio" disabled={disabled} onClick={() => openPicker()}/>} mobileItems={[
            ...(p.sources.length ? [{ label: "Add media", icon: SK.plus, disabled: !!lockedReason, onSelect: () => openPicker() },
                { label: "Save edit file", icon: SAVE, disabled: !!busy, onSelect: () => download(new Blob([serialize(p)], { type: "application/json" }), `${baseName(p.sources[0]?.name ?? "Timeline")}.itsha-video.json`) }] : []),
            { label: "Undo", icon: SK.undo, disabled: !!lockedReason || !history.past.length, onSelect: () => undo() },
            { label: "Redo", icon: SK.redo, disabled: !!lockedReason || !history.future.length, onSelect: () => undo(true) },
            { label: "Open edit file", icon: SK.doc, disabled: !!lockedReason, onSelect: () => projectPicker.current?.click() }
        ]}><Tool icon="plus" label="Import video or audio" disabled={disabled} onClick={() => openPicker()}/></Bar>
    <input className="ve-file" ref={picker} type="file" accept={ACCEPT} multiple disabled={disabled} onChange={event => { const placement = importPlacement.current; importPlacement.current = undefined; void choose(Array.from(event.currentTarget.files ?? []), placement); event.currentTarget.value = ""; }}/>
    <input className="ve-file" ref={projectPicker} type="file" accept=".json,application/json" disabled={disabled} onChange={event => { void loadProject(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }}/>
    {error && <Notice tone="error" onDismiss={() => setError("")}>{error}</Notice>}
    {note && <Notice onDismiss={() => setNote("")}>{note}</Notice>}
    {!p.sources.length ? <><ScrollDropZone icon={SK.video} title="Build your edit" line="Cut video, layer music and shape the sound." formats={["MP4", "MOV", "WebM", "MP3", "WAV", "M4A"]} action={{ label: "Import video or audio", disabled, onClick: () => openPicker() }}>
      <Btn disabled={disabled} onClick={() => projectPicker.current?.click()}>Open edit</Btn>{history.past.length > 0 && <Btn icon={SK.undo} disabled={disabled} onClick={() => undo()}>Undo</Btn>}{history.future.length > 0 && <Btn icon={SK.redo} disabled={disabled} onClick={() => undo(true)}>Redo</Btn>}
      {!canEdit && <p className="stu-note">This app is read-only.</p>}
    </ScrollDropZone>{opening && <div className="ve-opening" data-bar-glass=""><p role="status">{opening}</p><Progress value={openProgress} label="Opening media"/><Btn onClick={() => job.current?.abort()}>Cancel</Btn></div>}</> : <>
      {!mobileHeader && <div className="stu-toolbar" data-bar-glass="">
        <Action icon={SK.plus} label="Add media" reason={lockedReason} onClick={() => openPicker()}/>
        <Action iconOnly icon={SK.undo} label="Undo" reason={lockedReason || (!history.past.length ? "There are no edits to undo." : undefined)} onClick={() => undo()}/><Action iconOnly icon={SK.redo} label="Redo" reason={lockedReason || (!history.future.length ? "There are no edits to redo." : undefined)} onClick={() => undo(true)}/>
        <Action iconOnly icon={SAVE} label="Save edit file" reason={busy ? "Wait for the current operation to finish." : undefined} onClick={() => download(new Blob([serialize(p)], { type: "application/json" }), `${baseName(p.sources[0]?.name ?? "Timeline")}.itsha-video.json`)}/>
        <Action iconOnly icon={SK.doc} label="Open edit file" reason={lockedReason} onClick={() => projectPicker.current?.click()}/>
        <span className="stu-meta"><b>{p.segments.length} {p.segments.length === 1 ? "clip" : "clips"}</b><span>{timeText(total)}</span></span>
        <Action primary icon={SK.export} short="Export" label={progress === null ? "Export" : "Exporting…"} reason={lockedReason || (!total ? "Add a clip to export." : missing.length ? "Relink missing sources first." : undefined)} onClick={() => void exportVideo()}/>
      </div>}
      {missing.length > 0 && <div className="ve-missing"><p>Relink {missing.length} {missing.length === 1 ? "source" : "sources"} to play or export.</p>{missing.map(m => <div key={m.id}><span title={m.name}>{m.name}</span><Btn disabled={disabled} onClick={() => openPicker(m.id)}>Relink</Btn></div>)}</div>}
      <div className="stu-work" data-bar-scroll={barPage()}>
        <div className="stu-stage ve-view">{mobileHeader && <p className="stu-note">{p.segments.length} {p.segments.length === 1 ? "clip" : "clips"} · {timeText(total)}</p>}
          <Preview project={p} assets={assets} current={current} playing={playing} suspended={progress !== null || widget?.active === false} cropClip={mode === "Crop" && clip?.kind === "video" ? clip : undefined} disabled={disabled} onBegin={begin} onDraft={crop => {
                if (clip)
                    preview(patch(projectRef.current, clip.id, { crop }));
            }} onFinish={finish} onCancel={cancelDraft} onChange={crop => editClip({ crop })} onError={reason => { stop(); setError(errorText(reason)); }}/>
          <div className="stu-transport ve-transport">
            <IconBtn icon={SK.left} label="Previous frame" disabled={busy || !total} onClick={() => seek((Math.ceil(current * p.frameRate - 1e-6) - 1) / p.frameRate)}/>
            <IconBtn className="stu-play" round icon={playing ? SK.pause : SK.play} label={playing ? "Pause" : "Play edit"} disabled={busy || !total || !!missing.length} onClick={() => void play()}/>
            <IconBtn icon={SK.right} label="Next frame" disabled={busy || !total} onClick={() => seek((Math.floor(current * p.frameRate + 1e-6) + 1) / p.frameRate)}/>
            <span className="stu-time"><b>{timeText(current)}</b> / {timeText(total)}<small>Frame {Math.floor(current * p.frameRate + 1e-6)}</small></span>
            <Slider bare label="Playhead position" min={0} max={Math.max(1 / p.frameRate, total)} step={1 / p.frameRate} value={current} disabled={busy || !total} onChange={seek}/>
          </div>
          <div className="ve-editbar" aria-label="Clip actions">
            <Action icon={SPLIT} label="Split" reason={lockedReason || (!clip ? "Select a clip first." : !canSplit ? p.segments.length >= MAX_SEGMENTS ? "The edit already has 300 clips." : "Place the playhead inside the selected clip, at least one frame from either edge." : undefined)} onClick={() => {
                if (splitTarget)
                    change(split(p, splitTarget.id, editTime));
            }}/>
            <Action compact icon={MARK_IN} label="Trim start to playhead" short="Trim start" reason={trimReason} onClick={() => {
                if (clip)
                    change(trimStart(p, clip.id, editTime, ripple));
            }}/>
            <Action compact icon={MARK_OUT} label="Trim end to playhead" short="Trim end" reason={trimReason} onClick={() => {
                if (clip)
                    change(trim(p, clip.id, "end", editTime));
            }}/>
          </div>
          <Timeline project={p} assets={assets} selected={selected} current={current} range={range} disabled={disabled} playing={playing} active={widget?.active ?? true} fitRequest={fitRequest} onAddAudio={track => openPicker(undefined, { track, at: current })} onFiles={(files, placement) => { setDropping(false); relinkId.current = null; void choose(files, placement); }} onSelect={select} onSeek={seek} onBegin={begin} onDraft={preview} onFinish={finish} onCancel={cancelDraft} onChange={change}/>
        </div>
        <aside className="stu-inspector" aria-label="Inspector"><div className="ve-inspector-heading">Inspector<span>{clip ? `${clip.kind === "video" ? "Video" : "Audio"} · ${timeText(length(clip))}` : "Select a clip"}</span></div>
          <div className="stu-modes" role="tablist" aria-label="Editing tool">{MODES.map(item => <button type="button" className="stu-mode" role="tab" key={item.value} id={`${inspectorId}-${item.value}`} aria-selected={mode === item.value} aria-controls={`${inspectorId}-panel`} tabIndex={mode === item.value ? 0 : -1} disabled={busy} onClick={() => { stop(); setMode(item.value); }} onKeyDown={event => {
                    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End"].includes(event.key))
                        return;
                    event.preventDefault();
                    event.stopPropagation();
                    const index = MODES.findIndex(m => m.value === mode), next = event.key === "Home" ? 0 : event.key === "End" ? MODES.length - 1 : (index + (["ArrowLeft", "ArrowUp"].includes(event.key) ? -1 : 1) + MODES.length) % MODES.length;
                    stop();
                    setMode(MODES[next].value);
                    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("button")[next]?.focus({ preventScroll: true });
                }}><SkIcon d={item.icon}/>{item.label}</button>)}</div>
          <div className="stu-scroll" role="tabpanel" id={`${inspectorId}-panel`} aria-labelledby={`${inspectorId}-${mode}`}><fieldset>
            {mode === "Clip" && <>
              <Section title={clip ? "Selected clip" : "Clip"}>{clip && media ? <><p className="ve-source-name" title={media.name}>{media.name}</p><Card><div className="ve-time-list" key={clip.id}>
                <TimeField fps={p.frameRate} label="Start" value={clip.start} min={Math.max(0, clip.start - clip.at + (prev ? prev.at + length(prev) : 0))} max={clip.end - 1 / p.frameRate} disabled={disabled} onChange={value => change(trim(p, clip.id, "start", clip.at + value - clip.start))}/>
                <TimeField fps={p.frameRate} label="End" value={clip.end} min={clip.start + 1 / p.frameRate} max={Math.min(media.duration, next ? clip.start + next.at - clip.at : media.duration)} disabled={disabled} onChange={value => change(trim(p, clip.id, "end", clip.at + value - clip.start))}/>
                <TimeField fps={p.frameRate} label="Position" value={clip.at} min={0} max={MAX_DURATION - length(clip)} disabled={disabled} onChange={value => {
                        const updated = move(p, clip.id, frame(value, p.frameRate));
                        if (same(updated, p) && Math.abs(value - clip.at) > 1e-6)
                            setError("That position overlaps another clip on this track. Move to an open space, or use Move earlier or Move later.");
                        else
                            change(updated);
                    }}/>
              <div className="ve-time-duration"><span>Duration</span><output>{timeText(length(clip))}</output></div>
              </div></Card><p className="stu-note">Seconds (m:ss.cc) · {p.frameRate.toFixed(2).replace(/\.00$/, "")} fps. Also accepts frames as 1:02:15 or 90f.</p><ButtonRow className="ve-row-buttons"><Action icon={SK.left} label="Move earlier" reason={lockedReason || (index <= 0 ? "This is the first clip on its track." : undefined)} onClick={() => change(reorder(p, clip.id, -1))}/><Action icon={SK.right} label="Move later" reason={lockedReason || (index >= row.length - 1 ? "This is the last clip on its track." : undefined)} onClick={() => change(reorder(p, clip.id, 1))}/></ButtonRow>
              {clip.kind === "audio" && <Card><Choice label="Audio track" value={String(clip.track)} options={Array.from({ length: MAX_TRACKS }, (_, i) => String(i + 1))} disabled={disabled} onChange={value => {
                            const updated = move(p, clip.id, clip.at, Number(value));
                            if (same(updated, p) && Number(value) !== clip.track)
                                setError("That track has a clip at this time. Choose an open track or move the clip first.");
                            else
                                change(updated);
                        }}/></Card>}
              <Btn icon={SK.trash} tone="danger" wide disabled={disabled} onClick={() => deleteSelection(false)}>{ripple ? "Ripple delete clip" : "Delete clip, leave gap"}</Btn></> : <p className="stu-note">Select a video or audio clip in the timeline.</p>}</Section>
              <Section title="Cut range"><Card><ButtonRow grouped className="ve-range-actions">
                <Action icon={MARK_IN} label="Mark range start" short="Mark start" reason={lockedReason || (!clip ? "Select a clip to choose its track." : undefined)} onClick={() => setRange([frame(current, p.frameRate), range?.[1] ?? frame(current, p.frameRate)])}/>
                <Action icon={MARK_OUT} label="Mark range end" short="Mark end" reason={lockedReason || (!clip ? "Select a clip to choose its track." : undefined)} onClick={() => setRange([range?.[0] ?? frame(current, p.frameRate), frame(current, p.frameRate)])}/>
                <Action icon={SK.trash} label="Cut range" reason={lockedReason || (!range || Math.abs(range[1] - range[0]) < 1 / p.frameRate - 1e-6 ? "Mark a start and end at least one frame apart." : undefined)} onClick={() => deleteSelection(true)}/>
              </ButtonRow>{range && <div className="ve-range-info"><span>{timeText(Math.min(...range))} — {timeText(Math.max(...range))} · {track ? `Audio ${track}` : "Video"}</span><Action iconOnly icon={SK.close} label="Clear range" onClick={() => setRange(null)}/></div>}</Card></Section>
              <Section title="When cutting"><Card><SwitchRow label="Ripple on selected track" on={ripple} disabled={disabled} onChange={setRipple}/></Card><p className="stu-note">Turn off to leave a gap. Other tracks stay in place. Undo restores every edit.</p></Section>
            </>}
            {(mode === "Crop" || mode === "Rotate") && clip?.kind !== "video" && <p className="stu-note">Select a video clip to {mode.toLowerCase()} it.</p>}
            {mode === "Crop" && clip?.kind === "video" && <Section title="Crop" action={{ label: "Reset", disabled, onClick: () => editClip({ crop: FULL, ratio: "Free" }) }}><Card><Rows><Choice label="Aspect ratio" value={clip.ratio} options={["Free", "1:1", "4:5", "9:16", "16:9", "4:3"]} disabled={disabled} onChange={cropRatio}/></Rows></Card><p className="stu-note">Drag the crop or a corner. Other clips fit inside the first video clip’s frame.</p></Section>}
            {mode === "Rotate" && clip?.kind === "video" && <Section title="Rotate and flip"><Card><Rows><Choice label="Rotation" value={`${clip.rotate}°`} options={["0°", "90°", "180°", "270°"]} disabled={disabled} onChange={value => editClip({ rotate: parseInt(value) as Segment["rotate"], crop: FULL, ratio: "Free" })}/><SwitchRow label="Flip horizontally" on={clip.flip} disabled={disabled} onChange={flip => editClip({ flip })}/></Rows></Card><p className="stu-note">Changing rotation resets this clip’s crop.</p></Section>}
            {mode === "Resize" && <Section title="Output size"><Card><Rows><Choice label="Resolution" value={p.resolution} options={["Original", "1080p", "720p", "480p"]} disabled={disabled} onChange={resolution => change({ ...p, resolution })}/></Rows></Card><p className="stu-note">{size.width} × {size.height}. The first video clip sets the frame; other clips keep their proportions. Original is capped at 4K.</p></Section>}
            {mode === "Sound" && <Section title="Clip sound">{clip ? <><p className="ve-source-name">{media?.name}</p><Card><SwitchRow label={clip.kind === "video" ? "Mute original sound" : "Mute clip"} on={clip.mute} disabled={disabled} onChange={mute => editClip({ mute })}/>
              <Slider label="Volume" min={0} max={200} value={clip.volume * 100} reset={100} format={v => `${Math.round(v)}%`} disabled={disabled || clip.mute} inputProps={sliderEvents} onChange={volume => editClip({ volume: volume / 100 })}/>
              <Slider label="Fade in" min={0} max={Math.max(clip.fadeIn, Math.min(30, length(clip)))} step={.01} value={clip.fadeIn} reset={0} format={v => `${v.toFixed(2)} s`} disabled={disabled} inputProps={sliderEvents} onChange={fadeIn => editClip({ fadeIn, fadeOffset: undefined, fadeDuration: undefined })}/>
              <Slider label="Fade out" min={0} max={Math.max(clip.fadeOut, Math.min(30, length(clip)))} step={.01} value={clip.fadeOut} reset={0} format={v => `${v.toFixed(2)} s`} disabled={disabled} inputProps={sliderEvents} onChange={fadeOut => editClip({ fadeOut, fadeOffset: undefined, fadeDuration: undefined })}/>
            </Card>{clip.kind === "video" && assets.get(clip.sourceId)?.audio && <Btn wide disabled={disabled || p.segments.length >= MAX_SEGMENTS} icon={SK.audio} onClick={separateSound}>Separate original sound</Btn>}{!assets.get(clip.sourceId)?.audio && <p className="stu-note">{missing.some(m => m.id === clip.sourceId) ? "Relink this source to preview its sound." : "This clip has no sound track. Import an audio file to add music or voice-over."}</p>}</> : <p className="stu-note">Select a clip to adjust its sound.</p>}</Section>}
            {mode === "Export" && <><Section title="Format"><VideoFormats value={settings.format} onChange={format => setSettings({ ...settings, format })} disabled={disabled} width={size.width} height={size.height} bitrate={{ Low: 1500000, Medium: 4000000, High: 8000000 }[settings.quality]} frameRate={p.frameRate} audio={audio ? { channels: 2, rate: 48000, bitrate: 192000 } : undefined} fixedCodecs/></Section><Section title="Output"><Card><Rows>
              <Choice label="Quality" value={settings.quality} options={["Low", "Medium", "High"]} disabled={disabled} onChange={quality => setSettings({ ...settings, quality })}/>
              <Choice label="Frames per second" value={p.frameRate.toFixed(2).replace(/\.00$/, "")} options={[...new Set([...Object.keys(FPS), p.frameRate.toFixed(2).replace(/\.00$/, "")])]} disabled={disabled} onChange={value => change({ ...p, frameRate: FPS[value as keyof typeof FPS] ?? Number(value) })}/>
              <Choice label="Resolution" value={p.resolution} options={["Original", "1080p", "720p", "480p"]} disabled={disabled} onChange={resolution => change({ ...p, resolution })}/>
            </Rows></Card><p className="stu-note">{size.width} × {size.height} · {p.frameRate.toFixed(2).replace(/\.00$/, "")} fps · {audio ? "48 kHz stereo mix" : "Silent"}. Gaps render as black or silence.</p></Section></>}
          </fieldset><p className="ve-persistence">Media stays in memory on this device. Save an edit file to keep cuts and settings; reopen it and relink sources after closing this panel. Nothing uploads. {bytes(pcmBytes(assets))} decoded sound.</p></div>
          {(busy || ready) && <div className="stu-inspector-foot">{opening && <><span className="stu-note" role="status">{opening}</span><Progress value={openProgress} label="Opening media"/></>}{progress !== null && <><span className="stu-note" role="status">Exporting · {Math.round(progress * 100)}%</span><Progress value={progress} label="Exporting video"/></>}{ready && <><p className="stu-note" role="status">{ready.description}</p><Btn icon={SK.download} onClick={() => { download(ready.blob, ready.name); setDownloaded(true); }}>{downloaded ? "Download again" : "Download"}</Btn></>}{busy && <Btn onClick={() => job.current?.abort()}>Cancel</Btn>}</div>}
        </aside>
      </div>
    </>}
  </div>;
}
