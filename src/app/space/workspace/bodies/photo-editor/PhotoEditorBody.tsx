"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from "react";
import { useWidget } from "../../widget-context.tsx";
import { usePanelCommand, describePanelFiles, settlePanelRender } from "../../../../../local/adapters/unit_5faf58fc95d2bd86.ts";
import { Bar, MenuHead, Pop, Row, Rows, Toast, Tool, isTyping, useCoarse, useToast, useMobileAppHeader } from "../others/ui.tsx";
import { Btn, Card, DropZone, FormatTiles, IconBtn, Modes, Notice, Progress, Section, SK, bytes } from "../studio/Studio.tsx";
import { CropOverlay, FilterThumbnail, Slider } from "./controls.tsx";
import { CropDetails, fittedCrop, ratioValue, ResizeDetails, type Ratio } from "./details.tsx";
import { renderPhoto } from "./engine.ts";
import { beforeEdit, Comparison, DelayedStatus } from "./comparison.tsx";
import { ColourDetails, CurveDetails } from "./panels.tsx";
import { downloadPhoto, prepareExport } from "./export.ts";
import { ACCEPT, encodableFormats, supportedFile } from "../image-convert/codecs.ts";
import { openImage } from "../image-convert/jobs.ts";
import { ADJUSTMENTS, extensionOf, FILTERS, freshEdit, FULL_RECT, outputSize, sizeProblem, withGeometry, type Adjustment, type Edit, type Format, type Geometry, type Rect } from "./model.ts";
import { commitEdit, draftEdit, editOf, finishDraft, openPhoto, serverSession, sessionOf, stepHistory, subscribe, previousPhotoOf, restorePhoto, selectHistory, markDownloaded, isDownloaded, type Photo } from "./session.ts";
import "./photo-editor.css";
import "../media-fields/media-fields.css";
type Mode = "crop" | "rotate" | "resize" | "adjust" | "filters" | "curves" | "colour" | "history" | "export";
type PreviewRequest = {
    bitmap: ImageBitmap;
    photo: Photo;
    edit: Edit;
    width: number;
    height: number;
};
const MODES: {
    value: Mode;
    label: string;
    icon: string;
}[] = [
    { value: "adjust", label: "Adjust", icon: SK.adjust }, { value: "curves", label: "Curves", icon: "M4 4v16h16M5 18c7 0 4-12 14-12" },
    { value: "colour", label: "Color", icon: SK.filters }, { value: "filters", label: "Presets", icon: SK.image },
    { value: "crop", label: "Crop", icon: SK.crop }, { value: "rotate", label: "Rotate", icon: SK.rotate }, { value: "resize", label: "Resize", icon: SK.resize }
];
const ADJUST_GROUPS = [
    { title: "Light", keys: ["exposure", "brightness", "contrast", "highlights", "shadows"] },
    { title: "Color", keys: ["saturation", "warmth", "tint"] }, { title: "Detail", keys: ["sharpen", "vignette"] }
] as const;
const errorText = (error: unknown) => error instanceof Error ? error.message : "The image could not be processed. Try another image.";
const isAbort = (error: unknown) => error instanceof Error && error.name === "AbortError";
const formatLabel = (format: Format) => ({ jpeg: "JPEG", png: "PNG", webp: "WebP" } as const)[format];
const filenameOf = (photo: Photo, format: Format) => `${photo.name.replace(/\.[^.]+$/, "") || "image"}-edited.${extensionOf(format)}`;
export default function PhotoEditorBody({ wkey }: {
    wkey: string;
}) {
    const mobileHeader = useMobileAppHeader();
    const widget = useWidget()!, id = widget.id, coarse = useCoarse();
    const session = useSyncExternalStore(useCallback((listener: () => void) => subscribe(id, listener), [id]), useCallback(() => sessionOf(id), [id]), serverSession);
    const edit = editOf(session), photo = session.photo;
    const { toast, show, hide } = useToast();
    const [mode, setMode] = useState<Mode>("adjust"), [menu, setMenu] = useState<DOMRect | null>(null);
    const [opening, setOpening] = useState(false), [error, setError] = useState(""), [dropping, setDropping] = useState(false);
    const [view, setView] = useState<"Edited" | "Before" | "Split">("Edited");
    const [comparing, setComparing] = useState(false), [crop, setCrop] = useState<Rect>(FULL_RECT), [ratio, setRatio] = useState<Ratio>("Free");
    const [bounds, setBounds] = useState({ width: 500, height: 350 }), [preview, setPreview] = useState<{
        bitmap: ImageBitmap;
        photo: Photo;
    } | null>(null);
    const [previewBusy, setPreviewBusy] = useState(false), [previewError, setPreviewError] = useState("");
    const [paintedPhoto, setPaintedPhoto] = useState<Photo | null>(null);
    const [format, setFormat] = useState<Format>("jpeg"), [quality, setQuality] = useState(90), [progress, setProgress] = useState<number | null>(null);
    const [previewRetry, setPreviewRetry] = useState(0);
    const [formats, setFormats] = useState<Format[]>([]);
    const [exported, setExported] = useState<{
        blob: Blob;
        name: string;
        key: string;
    } | null>(null), [shareAvailable, setShareAvailable] = useState(false);
    const root = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), picker = useRef<HTMLInputElement>(null);
    const openingRef = useRef(false), exportJob = useRef<AbortController | null>(null), loadTicket = useRef(0), dragDepth = useRef(0);
    const openJob = useRef<AbortController | null>(null);
    const pendingPreview = useRef<PreviewRequest | null>(null), renderer = useRef<{
        controller: AbortController | null;
        frame: number | null;
        running: boolean;
    }>({ controller: null, frame: null, running: false });
    const busy = opening || progress !== null || !widget.canEdit;
    const size = photo ? outputSize(photo.width, photo.height, edit) : { width: 1, height: 1 };
    const normalizedRatio = photo ? ratioValue(ratio, photo.width / photo.height) : null;
    const cropRatio = normalizedRatio === null ? null : normalizedRatio / (size.width / size.height);
    const shownEdit = useMemo(() => comparing ? freshEdit() : view === "Before" && mode !== "crop" ? beforeEdit(edit) : edit, [comparing, edit, view, mode]);
    const shownSize = photo ? outputSize(photo.width, photo.height, shownEdit) : size;
    const fit = Math.min(bounds.width / shownSize.width, bounds.height / shownSize.height);
    const frameSize = { width: Math.max(1, shownSize.width * fit), height: Math.max(1, shownSize.height * fit) };
    const exportKey = `${photo?.name}:${JSON.stringify(edit)}:${format}:${quality}`;
    const ready = exported?.key === exportKey ? exported : null;
    const previous = previousPhotoOf(id);
    const pumpPreview = useCallback(function pump() {
        const state = renderer.current;
        if (state.running || state.frame !== null || !pendingPreview.current)
            return;
        state.frame = requestAnimationFrame(() => {
            state.frame = null;
            const request = pendingPreview.current;
            if (!request)
                return;
            pendingPreview.current = null;
            state.running = true;
            const controller = new AbortController();
            state.controller = controller;
            setPreviewBusy(true);
            setPreviewError("");
            void renderPhoto(request.bitmap, request.photo.width, request.photo.height, request.edit, { width: request.width, height: request.height, signal: controller.signal }).then(result => {
                if (!controller.signal.aborted && canvas.current) {
                    canvas.current.width = result.width;
                    canvas.current.height = result.height;
                    canvas.current.getContext("2d")?.drawImage(result, 0, 0);
                    setPaintedPhoto(request.photo);
                }
                result.width = 1;
                result.height = 1;
            }).catch(reason => {
                if (!controller.signal.aborted)
                    setPreviewError(errorText(reason));
            }).finally(() => {
                state.controller = null;
                state.running = false;
                if (!pendingPreview.current && !controller.signal.aborted)
                    setPreviewBusy(false);
                pump();
            });
        });
    }, []);
    useEffect(() => {
        openingRef.current = false;
        exportJob.current = null;
        setOpening(false);
        setProgress(null);
        return () => { loadTicket.current++; openJob.current?.abort(); exportJob.current?.abort(); };
    }, [id]);
    useEffect(() => {
        let alive = true;
        void encodableFormats().then(values => {
            if (alive) {
                setFormats(values);
                setFormat(current => values.includes(current) ? current : values[0] ?? "png");
                if (!values.length)
                    setError("This browser cannot encode JPG, PNG or WebP images. Try an up-to-date browser.");
            }
        })
            .catch(() => {
            if (alive)
                setError("This browser cannot encode images. Try an up-to-date browser.");
        });
        return () => { alive = false; };
    }, []);
    useEffect(() => {
        if (mode === "crop") {
            setCrop(FULL_RECT);
            setRatio("Free");
        }
    }, [photo, mode, size.width, size.height]);
    useEffect(() => {
        const element = stage.current;
        if (!element)
            return;
        const measure = () => { const css = getComputedStyle(element); setBounds({ width: Math.max(1, element.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)), height: Math.max(1, element.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom)) }); };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, [photo]);
    useEffect(() => {
        if (!photo)
            return;
        let alive = true, bitmap: ImageBitmap | null = null;
        setPreview(null);
        const longest = Math.min(3072, Math.max(bounds.width, bounds.height) * 2);
        const scale = Math.min(1, longest / Math.max(photo.width, photo.height), Math.sqrt(2000000 / (photo.width * photo.height)));
        void createImageBitmap(photo.bitmap, { resizeWidth: Math.max(1, Math.round(photo.width * scale)), resizeHeight: Math.max(1, Math.round(photo.height * scale)), resizeQuality: "high" }).then(result => {
            if (!alive) {
                result.close();
                return;
            }
            bitmap = result;
            setPreview({ bitmap: result, photo });
        }).catch(() => {
            if (alive)
                setPreviewError("This browser could not make a preview. Try a smaller image.");
        });
        return () => { alive = false; bitmap?.close(); };
    }, [photo, bounds.width, bounds.height, previewRetry]);
    useEffect(() => {
        setPreviewBusy(false);
        return () => {
            pendingPreview.current = null;
            renderer.current.controller?.abort();
            if (renderer.current.frame !== null) {
                cancelAnimationFrame(renderer.current.frame);
                renderer.current.frame = null;
            }
        };
    }, [photo, preview, widget.active, comparing]);
    useEffect(() => {
        if (!photo || preview?.photo !== photo || !widget.active)
            return;
        const scale = Math.min(2, Math.sqrt(2000000 / (frameSize.width * frameSize.height)));
        pendingPreview.current = { bitmap: preview.bitmap, photo, edit: shownEdit, width: frameSize.width * scale, height: frameSize.height * scale };
        pumpPreview();
    }, [photo, preview, shownEdit, frameSize.width, frameSize.height, widget.active, pumpPreview]);
    useEffect(() => { setExported(null); }, [photo, edit, format, quality]);
    const edited = !!photo && (!!session.draft || JSON.stringify(edit) !== JSON.stringify(freshEdit()));
    useEffect(() => {
        if (!edited)
            return;
        const guard = (event: BeforeUnloadEvent) => {
            if (isDownloaded(id))
                return;
            event.preventDefault();
            event.returnValue = "";
        };
        window.addEventListener("beforeunload", guard);
        return () => window.removeEventListener("beforeunload", guard);
    }, [edited, id]);
    useEffect(() => { setView(current => current === "Before" ? "Edited" : current); }, [edit]);
    useEffect(() => {
        if (!ready || typeof navigator.canShare !== "function" || typeof navigator.share !== "function") {
            setShareAvailable(false);
            return;
        }
        try {
            setShareAvailable(navigator.canShare({ files: [new File([ready.blob], ready.name, { type: ready.blob.type })] }));
        }
        catch {
            setShareAvailable(false);
        }
    }, [ready]);
    useEffect(() => {
        if (!widget.active)
            setComparing(false);
    }, [widget.active]);
    async function choose(file: File, restoring = false) {
        if (openingRef.current || exportJob.current || !widget.canEdit)
            return;
        setError("");
        if (!supportedFile(file)) {
            setError("Choose a JPG, PNG, WebP, GIF, BMP, ICO, AVIF, SVG, TIFF or browser-supported HEIC image.");
            return;
        }
        const ticket = ++loadTicket.current;
        openingRef.current = true;
        setOpening(true);
        const controller = new AbortController();
        openJob.current = controller;
        let bitmap: ImageBitmap | null = null;
        try {
            bitmap = await openImage(file, controller.signal);
            if (ticket !== loadTicket.current) {
                bitmap.close();
                return;
            }
            const name = file.name.replace(/[\\/\u0000-\u001f]/g, "").trim() || "image";
            const replacing = !!sessionOf(id).photo;
            if (restoring)
                restorePhoto(id, bitmap);
            else
                openPhoto(id, { bitmap, file, name, width: bitmap.width, height: bitmap.height });
            bitmap = null;
            setCrop(FULL_RECT);
            setRatio("Free");
            setComparing(false);
            setView("Edited");
            setMode("adjust");
            setExported(null);
            setPreviewError("");
            if (replacing)
                show(restoring ? "Previous image restored." : "Previous image kept in the menu.");
        }
        catch (reason) {
            bitmap?.close();
            if (ticket === loadTicket.current)
                setError(errorText(reason));
        }
        finally {
            if (ticket === loadTicket.current) {
                openJob.current = null;
                openingRef.current = false;
                setOpening(false);
            }
        }
    }
    function changeMode(next: Mode) {
        finishDraft(id, "Adjustment");
        setComparing(false);
        setMode(next);
        if (next === "crop") {
            setView("Edited");
            setCrop(FULL_RECT);
            setRatio("Free");
        }
    }
    function geometry(operation: Geometry) {
        const current = editOf(sessionOf(id));
        commitEdit(id, withGeometry(current, operation), operation.type === "rotate" ? "Rotate" : operation.type === "flip" ? "Flip" : operation.type === "crop" ? "Crop" : "Straighten");
    }
    function adjust(key: Adjustment, value: number, commit = false) {
        const current = editOf(sessionOf(id)), next = { ...current, adjustments: { ...current.adjustments, [key]: value } };
        if (commit)
            commitEdit(id, next, ADJUSTMENTS.find(item => item.key === key)!.label);
        else
            draftEdit(id, next);
    }
    function reset() { commitEdit(id, freshEdit(), "Reset all"); setCrop(FULL_RECT); setRatio("Free"); setComparing(false); setView("Edited"); setError(""); show("All edits reset. Undo brings them back."); }
    function beginCompare(event: PointerEvent<HTMLButtonElement>) {
        if (event.button !== 0 || !event.isPrimary)
            return;
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        setComparing(true);
    }
    function keyDown(event: KeyboardEvent<HTMLDivElement>) {
        if (isTyping(event.target))
            return;
        if (busy || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "z")
            return;
        event.stopPropagation();
        event.preventDefault();
        finishDraft(id, "Adjustment");
        stepHistory(id, event.shiftKey ? 1 : -1);
    }
    async function exportCopy() {
        if (!photo || exportJob.current || openingRef.current || !widget.canEdit || !formats.includes(format))
            return;
        if (ready) {
            downloadPhoto(ready.blob, ready.name);
            markDownloaded(id, editOf(sessionOf(id)));
            return;
        }
        const problem = sizeProblem(size.width, size.height);
        if (problem) {
            setError(problem);
            return;
        }
        finishDraft(id, "Adjustment");
        const controller = new AbortController();
        exportJob.current = controller;
        setProgress(0);
        setError("");
        try {
            const blob = await prepareExport(photo, edit, format, quality, controller.signal, value => {
                if (!controller.signal.aborted)
                    setProgress(Math.round(value));
            });
            if (controller.signal.aborted)
                return;
            const name = filenameOf(photo, format);
            setExported({ blob, name, key: exportKey });
            downloadPhoto(blob, name);
            markDownloaded(id, editOf(sessionOf(id)));
            show("Your edited image is ready.");
        }
        catch (reason) {
            if (!isAbort(reason) && !controller.signal.aborted)
                setError(errorText(reason));
        }
        finally {
            if (exportJob.current === controller) {
                exportJob.current = null;
                if (!controller.signal.aborted)
                    setProgress(null);
            }
        }
    }
    function cancelExport() { exportJob.current?.abort(); exportJob.current = null; setProgress(null); show("Export canceled."); }
    async function share() {
        if (!ready || !shareAvailable)
            return;
        try {
            await navigator.share({ files: [new File([ready.blob], ready.name, { type: ready.blob.type })] });
        }
        catch (reason) {
            if (!isAbort(reason))
                setError("This image could not be shared. Download a copy instead.");
        }
    }
    const local_c08c6acfff81 = useRef({ photo, edit, format, quality, formats, choose });
    local_c08c6acfff81.current = { photo, edit, format, quality, formats, choose };
    usePanelCommand("photoedit", {
        describe: () => describePanelFiles(sessionOf(id).photo ? [sessionOf(id).photo!.file] : [], { edit: editOf(sessionOf(id)), format, quality }),
        preflight: (command, incoming) => openingRef.current || exportJob.current ? "Finish the current photo operation first." : incoming.length > 1 ? "The image editor takes one photo at a time." : !sessionOf(id).photo && !incoming.length ? "Open a photo in this exact editor first." : command.arguments.format && !local_c08c6acfff81.current.formats.includes(command.arguments.format) ? "This browser cannot export that photo format." : undefined,
        execute: async (command, ctx) => {
            const args = command.arguments;
            if (ctx.files.length) {
                await local_c08c6acfff81.current.choose(ctx.files[0]);
                await settlePanelRender(ctx.signal);
                if (sessionOf(id).photo?.file !== ctx.files[0])
                    throw Error("The approved photo could not be opened.");
            }
            if (!ctx.current())
                throw Error("The selected image editor changed.");
            const source = sessionOf(id).photo!;
            let next = editOf(sessionOf(id));
            for (let turn = 0; turn < (args.rotation ?? 0) / 90; turn++)
                next = withGeometry(next, { type: "rotate", direction: 1 });
            if (args.flip)
                next = withGeometry(next, { type: "flip", axis: args.flip });
            if (args.crop) {
                const size = outputSize(source.width, source.height, next), ratio = size.width / size.height;
                const rect = ratio > 1 ? { x: (1 - 1 / ratio) / 2, y: 0, width: 1 / ratio, height: 1 } : { x: 0, y: (1 - ratio) / 2, width: 1, height: ratio };
                next = withGeometry(next, { type: "crop", rect });
            }
            if (args.width !== undefined && args.height !== undefined) {
                const base = outputSize(source.width, source.height, { ...next, scaleX: 1, scaleY: 1 });
                next = { ...next, scaleX: args.width / base.width, scaleY: args.height / base.height };
            }
            commitEdit(id, next, "Ask Itsha edit");
            const outputFormat = args.format ?? local_c08c6acfff81.current.format, outputQuality = args.quality ?? local_c08c6acfff81.current.quality;
            setFormat(outputFormat);
            setQuality(outputQuality);
            setView("Edited");
            setExported(null);
            if (args.action === "configure")
                return { applied: true, text: "Photo edits applied in this editor. Undo remains available." };
            const controller = new AbortController(), abort = () => controller.abort();
            ctx.signal.addEventListener("abort", abort, { once: true });
            exportJob.current = controller;
            setProgress(0);
            setError("");
            try {
                const blob = await prepareExport(source, next, outputFormat, outputQuality, controller.signal, value => {
                    if (ctx.current())
                        setProgress(Math.round(value));
                });
                if (!ctx.current())
                    throw Error("The selected image editor changed.");
                const name = filenameOf(source, outputFormat);
                setExported({ blob, name, key: `${source.name}:${JSON.stringify(next)}:${outputFormat}:${outputQuality}` });
                return { applied: true, text: "Edited photo ready to download in this editor.", artifacts: [ctx.artifact(blob, name)] };
            }
            finally {
                ctx.signal.removeEventListener("abort", abort);
                if (exportJob.current === controller) {
                    exportJob.current = null;
                    setProgress(null);
                }
            }
        },
    });
    const straighten = edit.geometry.at(-1)?.type === "straighten" ? (edit.geometry.at(-1) as Extract<Geometry, {
        type: "straighten";
    }>).angle : 0;
    const compareButton = <IconBtn icon={SK.compare} className="pe-compare" label="Hold to compare with original" pressed={comparing} disabled={busy} onPointerDown={beginCompare} onPointerUp={() => setComparing(false)} onPointerCancel={() => setComparing(false)} onLostPointerCapture={() => setComparing(false)} onBlur={() => setComparing(false)} onKeyDown={event => {
            if (event.key === " " || event.key === "Enter") {
                event.preventDefault();
                setComparing(true);
            }
        }} onKeyUp={event => {
            if (event.key === " " || event.key === "Enter") {
                event.preventDefault();
                setComparing(false);
            }
        }}/>;
    return <div ref={root} className="ot tf pe stu" data-wkey={wkey} data-coarse={coarse || undefined} data-drop={dropping || undefined} tabIndex={0} aria-label="Image editor" onKeyDown={keyDown} onPaste={event => {
            if (busy)
                return;
            const file = Array.from(event.clipboardData.items).find(item => item.kind === "file" && item.type.startsWith("image/"))?.getAsFile();
            if (file) {
                event.preventDefault();
                event.stopPropagation();
                void choose(file);
            }
        }} onDragEnter={event => {
            if (event.dataTransfer.types.includes("Files")) {
                event.preventDefault();
                event.stopPropagation();
                dragDepth.current++;
                setDropping(true);
            }
        }} onDragOver={event => {
            if (event.dataTransfer.types.includes("Files")) {
                event.preventDefault();
                event.stopPropagation();
                event.dataTransfer.dropEffect = busy ? "none" : "copy";
            }
        }} onDragLeave={event => {
            event.stopPropagation();
            dragDepth.current = Math.max(0, dragDepth.current - 1);
            if (!dragDepth.current)
                setDropping(false);
        }} onDrop={event => {
            if (!event.dataTransfer.types.includes("Files"))
                return;
            event.preventDefault();
            event.stopPropagation();
            dragDepth.current = 0;
            setDropping(false);
            const file = event.dataTransfer.files[0];
            if (file && !busy)
                void choose(file);
        }}>
    <Bar name="Image editor">
      {mobileHeader && photo && <IconBtn icon={SK.download} label={mode === "export" ? "Export image" : "Export"} disabled={busy || (mode === "export" && !formats.includes(format))} onClick={() => {
                if (mode === "export")
                    void exportCopy();
                else
                    changeMode("export");
            }}/>}
      {(!mobileHeader || !photo) && <Tool icon="replace" label={photo ? "Open another image" : "Choose an image"} disabled={busy} onClick={() => picker.current?.click()}/>}
      {!mobileHeader && <Tool icon="clear" label="Reset all" disabled={!photo || busy} onClick={reset}/>}
      <Tool icon="more" label="Image editor menu" menu on={!!menu} onClick={event => setMenu(menu ? null : event.currentTarget.getBoundingClientRect())}/>
    </Bar>
    <input ref={picker} className="pe-file" type="file" accept={ACCEPT} aria-label="Choose an image" disabled={busy} onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file)
                void choose(file);
        }}/>
    {error && <Notice tone="error" onDismiss={() => setError("")}>{error}</Notice>}
    {!photo ? <DropZone icon={SK.image} title="Edit an image" line="Crop, adjust and export your own images." action={{ label: opening ? "Opening image…" : "Choose an image", disabled: busy, onClick: () => picker.current?.click() }} hint={!widget.canEdit ? "An editor of this Space can use this app." : undefined} formats={["JPG", "PNG", "WebP", "GIF", "BMP", "ICO", "AVIF", "SVG", "TIFF", "HEIC"]}/>
            : <>
        {!mobileHeader && <><div className="stu-toolbar pe-toolbar"><IconBtn icon={SK.undo} label="Undo last edit" disabled={busy || (!session.cursor && !session.draft)} onClick={() => { finishDraft(id, "Adjustment"); stepHistory(id, -1); }}/>
          <IconBtn icon={SK.redo} label="Redo edit" disabled={busy || !!session.draft || session.cursor >= session.history.length - 1} onClick={() => stepHistory(id, 1)}/>
          <span className="stu-sep"/>
          {compareButton}
          <span className="stu-meta">{size.width.toLocaleString()} × {size.height.toLocaleString()}</span>
          <Btn tone="primary" icon={SK.download} disabled={busy || (mode === "export" && !formats.includes(format))} aria-label={mode === "export" ? "Export image" : "Export"} onClick={() => {
                        if (mode === "export")
                            void exportCopy();
                        else
                            changeMode("export");
                    }}>Export</Btn>
        </div>
        <div className="pe-viewbar">
          <div className="pe-views" role="group" aria-label="Preview comparison">{(["Edited", "Before", "Split"] as const).map(value => <button type="button" key={value} aria-pressed={view === value} disabled={opening || mode === "crop"} onClick={() => { finishDraft(id, "Adjustment"); setView(value); }}>{value}</button>)}</div>
          <button type="button" className="pe-history-link" onClick={() => changeMode(mode === "history" ? "adjust" : "history")} aria-pressed={mode === "history"} disabled={opening || progress !== null}>{session.draft ? "Adjusting…" : session.history[session.cursor].label}</button>
        </div></>}
        <div className="stu-work">
          <div ref={stage} className="stu-stage pe-stage" aria-busy={opening || previewBusy || preview?.photo !== photo}>
            <div className="pe-preview-frame" style={frameSize}><canvas ref={canvas} className="stu-media" style={{ visibility: paintedPhoto === photo ? "visible" : "hidden" }} aria-label={comparing ? "Original image" : view === "Before" ? "Before color adjustments, same crop" : "Edited image preview"} role="img"/>
              {view === "Split" && mode !== "crop" && !comparing && preview?.photo === photo && <Comparison source={preview.bitmap} photo={photo} edit={edit} width={frameSize.width} height={frameSize.height}/>}
              {mode === "rotate" && !comparing && <div className="pe-straighten-grid" aria-hidden="true"/>}
              {mode === "crop" && !comparing && !busy && <CropOverlay rect={crop} ratio={cropRatio} onChange={setCrop}/>}</div>
            {comparing ? <span className="pe-stage-status">Original · full image</span> : opening || previewBusy || preview?.photo !== photo ? <DelayedStatus text={opening ? "Opening image…" : preview?.photo !== photo ? "Preparing preview…" : "Updating preview…"}/> : view === "Before" ? <span className="pe-stage-status">Before · same crop</span> : null}
            {previewError && <div className="pe-preview-error" role="alert">{previewError}<Btn onClick={() => { setPreviewError(""); setPreviewRetry(value => value + 1); }}>Retry preview</Btn></div>}
          </div>
          <div className="stu-inspector">
            {mobileHeader && <div className="pe-mobile-preview-tools">{compareButton}<span>{size.width.toLocaleString()} × {size.height.toLocaleString()}</span></div>}
            <Modes label="Image tools" value={mode} options={MODES} disabled={busy} onChange={changeMode}/>
            <div className="stu-scroll"><fieldset disabled={busy} hidden={progress !== null} className="pe-controls" aria-label={mode === "export" ? "Export" : mode === "history" ? "Edit history" : MODES.find(item => item.value === mode)?.label}>
            {mode === "crop" && <CropDetails rect={crop} size={size} ratio={ratio} normalizedRatio={cropRatio} onChange={setCrop} onRatio={value => {
                        setRatio(value);
                        const selected = ratioValue(value, photo.width / photo.height);
                        if (selected !== null)
                            setCrop(fittedCrop(selected / (size.width / size.height)));
                    }} onApply={() => { geometry({ type: "crop", rect: crop }); setCrop(FULL_RECT); setRatio("Free"); setMode("adjust"); }} onCancel={() => { setCrop(FULL_RECT); setMode("adjust"); }}/>}
            {mode === "rotate" && <><Section title="Rotate and flip"><Card><div className="pe-geometry">
              <IconBtn icon={SK.rotate} className="pe-rotate-left" label="Rotate left" onClick={() => geometry({ type: "rotate", direction: -1 })}/><IconBtn icon={SK.rotate} label="Rotate right" onClick={() => geometry({ type: "rotate", direction: 1 })}/>
              <span className="stu-sep"/><IconBtn icon={SK.flipH} label="Flip horizontally" onClick={() => geometry({ type: "flip", axis: "horizontal" })}/><IconBtn icon={SK.flipV} label="Flip vertically" onClick={() => geometry({ type: "flip", axis: "vertical" })}/></div></Card></Section>
              <Section title="Straighten"><Card><Slider label="Straighten" value={straighten} min={-45} max={45} step={0.1} suffix="°" onChange={value => draftEdit(id, withGeometry(editOf(sessionOf(id)), { type: "straighten", angle: value }))} onCommit={() => finishDraft(id, "Straighten")} onReset={() => geometry({ type: "straighten", angle: 0 })}/></Card></Section>
              <p className="stu-note">Edges crop automatically as you straighten.</p></>}
            {mode === "resize" && <ResizeDetails sourceWidth={photo.width} sourceHeight={photo.height} edit={edit} onApply={next => { commitEdit(id, next, "Resize"); show("Image size updated."); }}/>}
            {mode === "adjust" && ADJUST_GROUPS.map(group => <Section key={group.title} title={group.title} action={{ label: "Reset", onClick: () => {
                            const current = editOf(sessionOf(id)), adjustments = { ...current.adjustments };
                            group.keys.forEach(key => { adjustments[key] = 0; });
                            commitEdit(id, { ...current, adjustments }, `Reset ${group.title.toLowerCase()}`);
                        } }}><Card>{group.keys.map(key => {
                        const item = ADJUSTMENTS.find(item => item.key === key)!;
                        return <Slider key={key} label={item.label} value={edit.adjustments[key]} min={item.min} max={item.max} step={item.step} onChange={value => adjust(key, value)} onCommit={() => finishDraft(id, item.label)} onReset={() => adjust(key, 0, true)}/>;
                    })}</Card></Section>)}
            {mode === "curves" && <CurveDetails edit={edit} onChange={(channel, points) => { const current = editOf(sessionOf(id)); draftEdit(id, { ...current, curves: { ...current.curves, [channel]: points } }); }} onCommit={label => finishDraft(id, label)}/>}
            {mode === "colour" && <ColourDetails edit={edit} onChange={(band, value) => { const current = editOf(sessionOf(id)); draftEdit(id, { ...current, hsl: { ...current.hsl, [band]: value } }); }} onCommit={label => finishDraft(id, label)} onReset={() => commitEdit(id, { ...editOf(sessionOf(id)), hsl: {} }, "Reset color mix")}/>}
            {mode === "history" && <Section title="Edit history"><div className="pe-history" role="group" aria-label="Edit history">{session.history.map((revision, i) => <button type="button" key={i} aria-pressed={session.cursor === i} onClick={() => selectHistory(id, i)}><span className="pe-revision-number">{i + 1}</span><span>{revision.label}</span>{session.cursor === i && <svg viewBox="0 0 24 24" aria-hidden="true"><path d={SK.check}/></svg>}</button>)}</div><p className="stu-note">Choose an earlier step to review it. A new edit replaces the steps after it.</p></Section>}
            {mode === "filters" && <><Section title="Presets"><div className="pe-filters" role="group" aria-label="Image presets">{preview?.photo === photo && FILTERS.map(filter => <FilterThumbnail key={filter} source={preview.bitmap} width={photo.width} height={photo.height} edit={edit} filter={filter} selected={edit.filter === filter} onClick={() => commitEdit(id, { ...editOf(sessionOf(id)), filter }, `${filter} filter`)}/>)}</div></Section>
              <Section title="Preset amount"><Card><Slider label="Intensity" disabled={edit.filter === "None"} value={edit.intensity} min={0} max={100} initial={100} suffix="%" onChange={value => draftEdit(id, { ...editOf(sessionOf(id)), intensity: value })} onCommit={() => finishDraft(id, "Filter intensity")} onReset={() => commitEdit(id, { ...editOf(sessionOf(id)), intensity: 100 }, "Filter intensity")}/></Card></Section></>}
            {mode === "export" && <><Section title="Export format"><FormatTiles label="Format" value={format} onChange={setFormat} options={(["jpeg", "png", "webp"] as const).map(value => ({ value, label: formatLabel(value), disabled: !formats.includes(value), hint: !formats.includes(value) ? "Browser cannot write" : ({ jpeg: "Compact", png: "Lossless", webp: "Transparency" })[value] }))}/></Section>
              <Section title="Output"><Card>
              {format !== "png" && <Slider label="Quality" value={quality} min={1} max={100} initial={90} suffix="%" onChange={setQuality} onCommit={() => { }} onReset={() => setQuality(90)}/>}
              <div className="pe-info-row"><span>Output size</span><span>{size.width.toLocaleString()} × {size.height.toLocaleString()} px</span></div></Card></Section>
              <p className="stu-note">Location and camera details are removed.{format === "jpeg" ? " Transparency becomes white." : ""}</p>
              <p className="pe-filename">{filenameOf(photo, format)}</p>
              {ready && <div className="pe-info-row"><span>File size</span><span>{bytes(ready.blob.size)}</span></div>}
              <Section title="Source"><Card><div className="pe-info-row"><span>Original size</span><span>{photo.width.toLocaleString()} × {photo.height.toLocaleString()} px</span></div><div className="pe-info-row"><span>Original file</span><span>{bytes(photo.file.size)}</span></div></Card><p className="pe-filename">{photo.name}</p></Section>
              {shareAvailable && <div className="pe-actions"><Btn onClick={() => void share()}>Share</Btn></div>}
              {ready && <p className="stu-note" role="status">Your copy is ready.</p>}</>}
          </fieldset>
          {progress !== null && <div className="pe-progress" role="status"><span>Preparing image · {Math.round(progress)}%</span><Progress value={progress / 100} label="Image export progress"/><Btn onClick={cancelExport}>Cancel export</Btn></div>}
          </div></div>
        </div>
      </>}
    {menu && <Pop anchor={menu} label="Image editor menu" headerOptions onClose={() => setMenu(null)}><MenuHead>Image editor</MenuHead>
      {mobileHeader && photo && <Rows label="Edit and preview">
        <Row icon="undo" label="Undo last edit" disabled={busy || (!session.cursor && !session.draft)} onClick={() => { setMenu(null); finishDraft(id, "Adjustment"); stepHistory(id, -1); }}/>
        <Row icon="redo" label="Redo edit" disabled={busy || !!session.draft || session.cursor >= session.history.length - 1} onClick={() => { setMenu(null); stepHistory(id, 1); }}/>
        {(["Edited", "Before", "Split"] as const).map(value => <Row key={value} label={value} check={view === value} disabled={opening || mode === "crop"} onClick={() => { setMenu(null); finishDraft(id, "Adjustment"); setView(value); }}/>)}
      </Rows>}<Rows>
      <Row icon="replace" label={photo ? "Open another image" : "Choose an image"} disabled={busy} onClick={() => { setMenu(null); picker.current?.click(); }}/>
      <Row icon="clear" label="Reset all" disabled={!photo || busy} onClick={() => { setMenu(null); reset(); }}/>
      {previous && <Row icon="undo" label="Restore previous image" disabled={busy} onClick={() => { setMenu(null); void choose(previous.file, true); }}/>}
      <Row icon="toc" label="Edit history" disabled={!photo || busy} onClick={() => { setMenu(null); changeMode("history"); }}/>
      <Row icon="download" label="Export" disabled={!photo || busy} onClick={() => { setMenu(null); changeMode("export"); }}/></Rows><p className="ot-info">Edits stay in this app until the page reloads.</p></Pop>}
    <Toast toast={toast} hide={hide}/>
  </div>;
}
