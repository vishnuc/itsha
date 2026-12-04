"use client";
import { useEffect, useRef, useState } from "react";
import { useWidget } from "../../widget-context.tsx";
import { panelInputFingerprint, settlePanelRender, usePanelCommand } from "../../../../../local/adapters/unit_5faf58fc95d2bd86.ts";
import { barPage, ScrollDropZone, Bar, Tool, useCoarse, useMobileAppHeader } from "../others/ui.tsx";
import { ACCEPT, Choice, Group, check, context, download, imageBlob, reason, surface, useLocalImages } from "../collage/local-images.tsx";
import { ButtonRow, Btn, FormatTiles, IconBtn, Notice, Progress, Section, SK, SkIcon } from "../studio/Studio.tsx";
import { useHistory } from "../collage/history.ts";
import { useKeptState } from "../image-convert/queue-tools.tsx";
import { detectPage } from "./detect.ts";
import CornerEditor from "./CornerEditor.tsx";
import { freshPage, warpPage, type PageEdit } from "./engine.ts";
import { pdfBlob, pdfFile, zipBlob, zipFile, type Paper } from "./export.ts";
import "../collage/local-images.css";
import "./doc-scanner.css";
export default function DocScannerBody() {
    const mobileHeader = useMobileAppHeader();
    const widget = useWidget(), canEdit = widget?.canEdit ?? true, coarse = useCoarse(), keep = widget?.id ?? "scanner", local = useLocalImages(12, 2400, keep);
    const input = useRef<HTMLInputElement>(null), video = useRef<HTMLVideoElement>(null), corrected = useRef<HTMLCanvasElement>(null);
    const history = useHistory<{
        order: string[];
        edits: Record<string, PageEdit>;
    }>({ order: [], edits: {} }, keep);
    const { order, edits } = history.value;
    const [selected, setSelected] = useKeptState<string | null>(keep, "selected", null), [detecting, setDetecting] = useState(false), [edgeNotice, setEdgeNotice] = useState("");
    const detection = useRef<AbortController | null>(null), [autoDetectedSet] = useKeptState(keep, "autoDetected", new Set<string>()), autoDetected = { current: autoDetectedSet };
    const [output, setOutput] = useKeptState(keep, "output", "PDF"), [paper, setPaper] = useKeptState<Paper>(keep, "paper", "A4"), [resolution, setResolution] = useKeptState(keep, "resolution", "1600");
    const [camera, setCamera] = useState(false), [stream, setStream] = useState<MediaStream | null>(null), [starting, setStarting] = useState(false), [capturing, setCapturing] = useState(false), [ready, setReady] = useState(false);
    const [busy, setBusy] = useState(false), [progress, setProgress] = useState(""), [previewBusy, setPreviewBusy] = useState(false), [previewError, setPreviewError] = useState("");
    const job = useRef<AbortController | null>(null), alive = useRef(true), cameraSequence = useRef(0), ownedStream = useRef<MediaStream | null>(null), captureLock = useRef(false);
    const pageIds = [...order.filter(id => local.images.some(image => image.id === id)), ...local.images.filter(image => !order.includes(image.id)).map(image => image.id)];
    const currentId = selected && pageIds.includes(selected) ? selected : pageIds[0], image = local.images.find(image => image.id === currentId), edit = currentId ? edits[currentId] : undefined;
    const pageEdit = edit ?? freshPage(), disabled = busy || local.opening || starting || capturing || !canEdit;
    useEffect(() => {
        const known = new Set([...local.images.map(image => image.id), ...(local.removed ? [local.removed.id] : [])]);
        const previous = history.value, missing = local.images.filter(image => !previous.edits[image.id]);
        if (missing.length || previous.order.some(id => !known.has(id)))
            history.reset({
                order: [...previous.order.filter(id => known.has(id)), ...local.images.filter(image => !previous.order.includes(image.id)).map(image => image.id)],
                edits: Object.fromEntries([...known].map(id => [id, previous.edits[id] ?? freshPage()])),
            });
    }, [local.images]);
    useEffect(() => {
        alive.current = true;
        return () => { alive.current = false; job.current?.abort(); detection.current?.abort(); cameraSequence.current++; ownedStream.current?.getTracks().forEach(track => track.stop()); ownedStream.current = null; };
    }, []);
    useEffect(() => {
        if (widget?.active === false || widget?.visible === false || !canEdit)
            stopCamera();
    }, [widget?.active, widget?.visible, canEdit]);
    useEffect(() => {
        if (!stream || !video.current)
            return;
        const element = video.current;
        element.srcObject = stream;
        void element.play().catch(() => {
            if (alive.current && ownedStream.current === stream) {
                local.setError("This browser could not start the camera preview. Choose photos instead.");
                stopCamera();
            }
        });
        return () => { element.pause(); element.srcObject = null; };
    }, [stream]);
    useEffect(() => {
        const controller = new AbortController();
        if (!image || !edit || camera)
            return () => controller.abort();
        setPreviewBusy(true);
        setPreviewError("");
        const frame = requestAnimationFrame(() => {
            void warpPage(image.canvas, edit, 700, controller.signal).then(result => {
                try {
                    if (!controller.signal.aborted && corrected.current) {
                        const target = corrected.current;
                        target.width = result.width;
                        target.height = result.height;
                        context(target).drawImage(result, 0, 0);
                    }
                }
                finally {
                    result.width = result.height = 1;
                }
            }).catch(error => {
                if (!controller.signal.aborted)
                    setPreviewError(reason(error));
            }).finally(() => {
                if (!controller.signal.aborted)
                    setPreviewBusy(false);
            });
        });
        return () => { controller.abort(); cancelAnimationFrame(frame); };
    }, [image, edit, camera]);
    useEffect(() => {
        setEdgeNotice("");
        if (image && edit && canEdit && !local.opening && !camera && !autoDetected.current.has(image.id)) {
            autoDetected.current.add(image.id);
            void findEdges();
        }
        return () => { detection.current?.abort(); setDetecting(false); };
    }, [image?.id, !!edit, local.opening, camera, canEdit]);
    useEffect(() => {
        if (!canEdit) {
            detection.current?.abort();
            job.current?.abort();
        }
    }, [canEdit]);
    async function findEdges() {
        if (!image || !canEdit || busy || camera || detection.current && !detection.current.signal.aborted)
            return;
        const controller = new AbortController();
        detection.current = controller;
        setDetecting(true);
        setEdgeNotice("");
        try {
            const corners = await detectPage(image.canvas, controller.signal);
            check(controller.signal);
            if (corners) {
                history.set(previous => ({ ...previous, edits: { ...previous.edits, [image.id]: { ...(previous.edits[image.id] ?? freshPage()), corners } } }), "edges");
                setEdgeNotice("Edges suggested. Check all four corners before exporting.");
            }
            else
                setEdgeNotice("No clear page boundary found. Place the four corners manually.");
        }
        catch (error) {
            if (!controller.signal.aborted)
                local.setError(reason(error));
        }
        finally {
            if (detection.current === controller) {
                detection.current = null;
                if (alive.current)
                    setDetecting(false);
            }
        }
    }
    function change(patch: Partial<PageEdit>) {
        detection.current?.abort();
        setDetecting(false);
        setEdgeNotice("");
        if (currentId)
            history.set(previous => ({ ...previous, edits: { ...previous.edits, [currentId]: { ...(previous.edits[currentId] ?? freshPage()), ...patch } } }), `page:${currentId}:${Object.keys(patch).join()}`);
        setProgress("");
    }
    function reorder(direction: number) {
        const at = pageIds.indexOf(currentId), to = at + direction;
        if (to < 0 || to >= pageIds.length)
            return;
        const next = [...pageIds];
        [next[at], next[to]] = [next[to], next[at]];
        history.set(previous => ({ ...previous, order: local.removed && order.includes(local.removed.id) ? [...next.slice(0, order.indexOf(local.removed.id)), local.removed.id, ...next.slice(order.indexOf(local.removed.id))] : next }), "reorder");
    }
    function stopCamera() {
        cameraSequence.current++;
        ownedStream.current?.getTracks().forEach(track => track.stop());
        ownedStream.current = null;
        setStream(null);
        setStarting(false);
        setReady(false);
        setCamera(false);
    }
    async function startCamera() {
        if (!canEdit || starting || ownedStream.current)
            return;
        if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
            local.setError("Camera capture is unavailable in this browser. Use a secure browser window or choose photos.");
            return;
        }
        const sequence = ++cameraSequence.current;
        setStarting(true);
        local.setError("");
        try {
            const next = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
            if (!alive.current || sequence !== cameraSequence.current) {
                next.getTracks().forEach(track => track.stop());
                return;
            }
            ownedStream.current = next;
            setStream(next);
            next.getVideoTracks().forEach(track => {
                track.onended = () => {
                    if (ownedStream.current === next && alive.current) {
                        local.setError("The camera stopped. Open it again or choose photos.");
                        stopCamera();
                    }
                };
            });
        }
        catch (error) {
            if (alive.current && sequence === cameraSequence.current) {
                local.setError(error instanceof DOMException && error.name === "NotAllowedError" ? "Camera access was declined. You can allow it in browser settings or choose photos." : "No camera could be opened. Check that it is available, or choose photos.");
            }
        }
        finally {
            if (alive.current && sequence === cameraSequence.current)
                setStarting(false);
        }
    }
    async function capture() {
        const element = video.current;
        if (!element || !ready || captureLock.current || disabled)
            return;
        const sequence = cameraSequence.current;
        captureLock.current = true;
        setCapturing(true);
        let canvas: HTMLCanvasElement | undefined;
        try {
            if (!element.videoWidth || !element.videoHeight)
                throw new Error("The camera is not ready. Wait for the preview and try again.");
            const scale = Math.min(1, 2400 / Math.max(element.videoWidth, element.videoHeight));
            canvas = surface(Math.round(element.videoWidth * scale), Math.round(element.videoHeight * scale));
            context(canvas).drawImage(element, 0, 0, canvas.width, canvas.height);
            const blob = await imageBlob(canvas, "JPG");
            if (!alive.current || sequence !== cameraSequence.current)
                return;
            stopCamera();
            await local.add([new File([blob], `camera-${Date.now()}.jpg`, { type: "image/jpeg" })]);
        }
        catch (error) {
            if (alive.current)
                local.setError(reason(error));
        }
        finally {
            if (canvas)
                canvas.width = canvas.height = 1;
            captureLock.current = false;
            if (alive.current)
                setCapturing(false);
        }
    }
    async function save() {
        if (disabled || detecting || !image || job.current)
            return;
        const controller = new AbortController();
        job.current = controller;
        setBusy(true);
        local.setError("");
        const ids = output === "JPG" ? [currentId] : pageIds, files: {
            name: string;
            blob: Blob;
            width: number;
            height: number;
        }[] = [];
        try {
            for (let i = 0; i < ids.length; i++) {
                check(controller.signal);
                setProgress(`Preparing page ${i + 1} of ${ids.length}…`);
                const source = local.images.find(image => image.id === ids[i]);
                if (!source)
                    throw new Error("A page is no longer available. Choose it again.");
                const result = await warpPage(source.canvas, edits[source.id] ?? freshPage(), Number(resolution), controller.signal);
                try {
                    const blob = await imageBlob(result, "JPG");
                    check(controller.signal);
                    files.push({ name: `page-${String(pageIds.indexOf(source.id) + 1).padStart(2, "0")}.jpg`, blob, width: result.width, height: result.height });
                }
                finally {
                    result.width = result.height = 1;
                }
            }
            check(controller.signal);
            setProgress("Preparing download…");
            if (output === "PDF")
                await pdfFile(files, paper, controller.signal);
            else if (output === "JPG ZIP")
                await zipFile(files, controller.signal);
            else
                download(files[0].blob, files[0].name);
            if (alive.current)
                setProgress("Your download is ready.");
        }
        catch (error) {
            if (alive.current) {
                if (!controller.signal.aborted)
                    local.setError(reason(error));
                setProgress(controller.signal.aborted ? "Export stopped." : "");
            }
        }
        finally {
            job.current = null;
            if (alive.current)
                setBusy(false);
        }
    }
    usePanelCommand("scanner", {
        describe: () => ({ fingerprint: panelInputFingerprint([local.images.map(image => [image.id, image.bytes]), order, edits, output, paper, resolution]), count: local.images.length, files: local.images.map(image => ({ name: image.name, type: "image/*", size: image.bytes })) }),
        preflight: (_command, files) => !canEdit ? "This app is read-only." : disabled || detecting || camera ? "Finish the current scan or close the camera first." : !local.images.length && !files.length ? "Open the page photos in this app first." : local.images.length + files.length > 12 ? "A scan holds up to twelve pages." : undefined,
        execute: async (command, ctx) => {
            const a = command.arguments;
            detection.current?.abort();
            setDetecting(false);
            if (ctx.files.length) {
                const count = local.snapshot().length;
                await local.add(ctx.files);
                await settlePanelRender(ctx.signal);
                if (!ctx.current())
                    throw Error("This app changed.");
                if (local.snapshot().length !== count + ctx.files.length)
                    throw Error("Some approved page photos could not be opened; review the existing app.");
            }
            const images = local.snapshot(), ids = [...order.filter(id => images.some(image => image.id === id)), ...images.filter(image => !order.includes(image.id)).map(image => image.id)], nextEdits = { ...edits };
            for (const source of images) {
                autoDetected.current.add(source.id);
                let next = { ...(nextEdits[source.id] ?? freshPage()), ...(a.filter ? { filter: a.filter } : {}), ...(a.rotation !== undefined ? { rotation: a.rotation } : {}) };
                if (a.detect_edges) {
                    const corners = await detectPage(source.canvas, ctx.signal);
                    if (!ctx.current())
                        throw Error("This app changed.");
                    if (!corners)
                        throw Error(`No clear page boundary was found for ${source.name}; set its four corners in the scanner.`);
                    next = { ...next, corners };
                }
                nextEdits[source.id] = next;
            }
            const nextOutput = a.format === "pdf" ? "PDF" : a.format === "images" ? "JPG ZIP" : output, nextPaper = a.paper ?? paper;
            if (!ctx.current())
                throw Error("This app changed.");
            history.set({ order: ids, edits: nextEdits }, "Itsha scan settings");
            setOutput(nextOutput);
            setPaper(nextPaper);
            if (a.action === "configure")
                return { applied: true, text: "Updated the existing scan's page crops and export settings." };
            setBusy(true);
            const files: {
                name: string;
                blob: Blob;
                width: number;
                height: number;
            }[] = [];
            try {
                const exportIds = nextOutput === "JPG" ? [currentId || ids[0]] : ids;
                for (const [index, id] of exportIds.entries()) {
                    const source = images.find(image => image.id === id);
                    if (!source)
                        throw Error("A scan page is no longer available.");
                    const canvas = await warpPage(source.canvas, nextEdits[id] ?? freshPage(), Number(resolution), ctx.signal);
                    try {
                        const blob = await imageBlob(canvas, "JPG");
                        if (!ctx.current())
                            throw Error("This app changed.");
                        files.push({ name: `page-${String(index + 1).padStart(2, "0")}.jpg`, blob, width: canvas.width, height: canvas.height });
                    }
                    finally {
                        canvas.width = canvas.height = 1;
                    }
                }
                const blob = nextOutput === "PDF" ? await pdfBlob(files, nextPaper, ctx.signal) : nextOutput === "JPG ZIP" ? await zipBlob(files, ctx.signal) : files[0].blob;
                if (!ctx.current())
                    throw Error("This app changed before export finished.");
                const artifact = ctx.artifact(blob, nextOutput === "PDF" ? "scanned-document.pdf" : nextOutput === "JPG ZIP" ? "scanned-pages.zip" : files[0].name);
                setProgress("Your scan export is ready.");
                return { applied: true, text: `Created the ${files.length}-page scan export.`, artifacts: [artifact] };
            }
            finally {
                if (alive.current)
                    setBusy(false);
            }
        },
    });
    const pageStrip = <div className="ds-pages" data-bar-glass={mobileHeader ? undefined : ""} aria-label="Document pages">{pageIds.map((id, index) => { const source = local.images.find(image => image.id === id)!; return <button type="button" key={id} aria-pressed={currentId === id} disabled={disabled} onClick={() => setSelected(id)}><img src={source.url} alt="" draggable={false}/><span>Page {index + 1}</span></button>; })}<button type="button" className="ds-add-page" aria-label="Add page" disabled={disabled || local.images.length >= 12} onClick={() => input.current?.click()}><SkIcon d={SK.plus}/><span>Add page</span></button></div>;
    return <div className="ot li ds stu" data-coarse={coarse || undefined} onDragOver={event => {
            if (canEdit)
                event.preventDefault();
        }} onDrop={event => {
            event.preventDefault();
            if (!disabled && !camera)
                void local.add(Array.from(event.dataTransfer.files));
        }}>
    <Bar name="Document scanner" mobilePrimary={<Tool icon="plus" label="Add photos" disabled={disabled || camera || local.images.length >= 12} onClick={() => input.current?.click()}/>} mobileItems={[
            { label: "Use camera", icon: SK.scan, disabled: disabled || camera || local.images.length >= 12, onSelect: () => { setCamera(true); local.setError(""); } },
            { label: "Restore page", icon: SK.undo, disabled: disabled || !local.removed, onSelect: local.restore },
            ...(image && !camera ? [
                { label: "Undo edit", icon: SK.undo, disabled: disabled || !history.canUndo, onSelect: () => { detection.current?.abort(); setDetecting(false); history.undo(); } },
                { label: "Redo edit", icon: SK.redo, disabled: disabled || !history.canRedo, onSelect: () => { detection.current?.abort(); setDetecting(false); history.redo(); } },
                { label: "Move earlier", icon: SK.left, disabled: disabled || pageIds.indexOf(currentId) === 0, onSelect: () => reorder(-1) },
                { label: "Move later", icon: SK.right, disabled: disabled || pageIds.indexOf(currentId) === pageIds.length - 1, onSelect: () => reorder(1) },
                { label: "Rotate", icon: SK.rotate, disabled, onSelect: () => change({ rotation: (pageEdit.rotation + 90) % 360 }) },
                { label: "Delete page", icon: SK.trash, disabled, onSelect: () => { detection.current?.abort(); local.remove(currentId); } }
            ] : [])
        ]}><Tool icon="plus" label="Add photos" disabled={disabled || camera || local.images.length >= 12} onClick={() => input.current?.click()}/><Tool icon="image" label="Use camera" disabled={disabled || camera || local.images.length >= 12} onClick={() => { setCamera(true); local.setError(""); }}/></Bar>
    <input ref={input} type="file" hidden accept={ACCEPT} multiple onChange={event => { void local.add(Array.from(event.target.files ?? [])); event.target.value = ""; }}/>
    {!mobileHeader && local.removed && !image && <div className="stu-toolbar" data-bar-glass=""><Btn disabled={disabled} icon={SK.undo} onClick={local.restore}>Restore page</Btn></div>}
    {local.error && <Notice tone="error" onDismiss={() => local.setError("")}>{local.error}</Notice>}
    {camera ? <div className="stu-stage top ds-camera-stage" data-bar-scroll={barPage()}><div className="ds-camera"><span className="stu-drop-icon"><SkIcon d={SK.scan}/></span><h3>Capture a page</h3><p className="stu-note">Camera frames stay on this device.</p>{stream ? <><video className="stu-media" ref={video} autoPlay playsInline muted onLoadedData={() => setReady(true)}/><Btn tone="primary" icon={SK.scan} disabled={disabled || !ready} onClick={() => void capture()}>{capturing ? "Capturing…" : "Capture page"}</Btn></> : <Btn tone="primary" icon={SK.scan} disabled={starting} onClick={() => void startCamera()}>{starting ? "Opening camera…" : "Start camera"}</Btn>}<Btn tone="ghost" onClick={stopCamera}>Cancel</Btn></div></div> : !image ? <ScrollDropZone icon={SK.scan} title="Turn photos into clean pages" line={canEdit ? "Choose a photo, then align the page corners." : "This app is read-only."} action={canEdit ? { label: local.opening ? "Opening…" : "Choose photos", disabled: local.opening, onClick: () => input.current?.click() } : undefined} formats={["JPG", "PNG", "WebP", "HEIC"]}>{canEdit && <Btn icon={SK.scan} disabled={local.opening} onClick={() => setCamera(true)}>Use camera</Btn>}</ScrollDropZone> : <>
      {!mobileHeader && pageStrip}
      {!mobileHeader && <div className="stu-toolbar" data-bar-glass=""><IconBtn icon={SK.undo} label="Undo edit" disabled={disabled || !history.canUndo} onClick={() => { detection.current?.abort(); setDetecting(false); history.undo(); }}/><IconBtn icon={SK.redo} label="Redo edit" disabled={disabled || !history.canRedo} onClick={() => { detection.current?.abort(); setDetecting(false); history.redo(); }}/><Btn tone="ghost" disabled={disabled || !local.removed} onClick={local.restore}>Restore page</Btn><span className="stu-sep"/><IconBtn icon={SK.left} label="Move earlier" disabled={disabled || pageIds.indexOf(currentId) === 0} onClick={() => reorder(-1)}/><IconBtn icon={SK.right} label="Move later" disabled={disabled || pageIds.indexOf(currentId) === pageIds.length - 1} onClick={() => reorder(1)}/><span className="stu-sep"/><IconBtn icon={SK.rotate} label="Rotate" disabled={disabled} onClick={() => change({ rotation: (pageEdit.rotation + 90) % 360 })}/><IconBtn icon={SK.trash} label="Delete page" disabled={disabled} onClick={() => { detection.current?.abort(); local.remove(currentId); }}/><span className="stu-meta">Page {pageIds.indexOf(currentId) + 1} of {pageIds.length}</span></div>}
      <div className="stu-work" data-bar-scroll={barPage()}><div className="stu-stage top ds-stage">{mobileHeader && <>{pageStrip}<p className="stu-note">Page {pageIds.indexOf(currentId) + 1} of {pageIds.length}</p></>}<div className="ds-previews"><div className="ds-editor"><span className="ds-caption">Page corners</span><div className="ds-corner-stage"><CornerEditor url={image.url} corners={pageEdit.corners} disabled={disabled} onChange={corners => change({ corners })}/></div><p className="stu-note" role="status">{detecting ? "Finding page edges…" : edgeNotice || "Drag each corner to the page edge."}</p></div>
        <div className="ds-result"><span className="ds-caption" role="status">Corrected preview{previewBusy ? " · Updating…" : ""}</span>{previewError && <Notice tone="error">{previewError}</Notice>}<canvas className="stu-media" ref={corrected} aria-label="Perspective-corrected page preview"/></div></div>
      </div><aside className="stu-inspector"><div className="stu-scroll"><fieldset className="ds-options" disabled={disabled}>
        <Section title="Filter"><FormatTiles<PageEdit["filter"]> label="Filter" value={pageEdit.filter} options={[{ value: "Original", label: "Original" }, { value: "Grey", label: "Gray" }, { value: "Black & white", label: "Black & white" }, { value: "Enhance", label: "Enhance" }]} onChange={filter => change({ filter })} disabled={disabled}/></Section>
        <ButtonRow className="li-actions"><Btn tone="ghost" icon={SK.scan} disabled={disabled || detecting} onClick={() => void findEdges()}>Detect edges</Btn><Btn tone="ghost" icon={SK.reset} onClick={() => change({ corners: freshPage().corners })}>Reset corners</Btn></ButtonRow>
        <Group title="Export"><Choice label="Format" value={output} options={["PDF", "JPG", "JPG ZIP"]} onChange={setOutput}/>{output === "PDF" && <Choice label="Paper" value={paper} options={["A4", "Letter", "Fit"]} onChange={setPaper}/>}<Choice label="Maximum long edge in pixels" value={resolution} options={["1000", "1600", "2400"]} onChange={setResolution}/></Group>
        <p className="stu-note">{output === "JPG" ? "Selected page" : "All pages in order"} · Image-only export, without searchable text.</p>
      </fieldset></div><div className="stu-inspector-foot">{busy && <Progress label="Preparing document"/>}{(local.opening || progress) && <span className="stu-note" role="status">{local.opening ? "Opening photos…" : progress}</span>}{busy && <Btn onClick={() => job.current?.abort()}>Stop</Btn>}<Btn tone="primary" icon={SK.download} disabled={disabled || detecting} onClick={() => void save()}>{busy ? "Exporting…" : output === "JPG" ? "Export page" : "Export document"}</Btn></div></aside></div>
    </>}
  </div>;
}
