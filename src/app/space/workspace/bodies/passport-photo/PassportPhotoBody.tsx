"use client";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { useWidget } from "../../widget-context.tsx";
import { panelInputFingerprint, settlePanelRender, usePanelCommand } from "../../../../../local/adapters/unit_5faf58fc95d2bd86.ts";
import { barPage, ScrollDropZone, Bar, SwitchRow, Tool, useCoarse, useMobileAppHeader } from "../others/ui.tsx";
import { ACCEPT, CENTER, Choice, Group, NumberRow, clamp, download, reason, surface, useLocalImages } from "../collage/local-images.tsx";
import { useHistory } from "../collage/history.ts";
import { useKeptState } from "../image-convert/queue-tools.tsx";
import { Btn, ColorRow, IconBtn, Notice, SK, Slider, signed } from "../studio/Studio.tsx";
import { PRESETS, SHEETS, drawPassport, drawSheet, photoPixels, printBlob, sheetPlan, type PhotoOptions } from "./engine.ts";
import "../collage/local-images.css";
import "./passport-photo.css";
import "../media-fields/media-fields.css";
export default function PassportPhotoBody() {
    const mobileHeader = useMobileAppHeader();
    const widget = useWidget(), canEdit = widget?.canEdit ?? true, coarse = useCoarse(), keep = widget?.id ?? "passport", local = useLocalImages(1, 3000, keep);
    const input = useRef<HTMLInputElement>(null), canvas = useRef<HTMLCanvasElement>(null), alive = useRef(true), pan = useRef<{
        id: number;
        x: number;
        y: number;
        px: number;
        py: number;
    } | null>(null);
    const [preset, setPreset] = useKeptState<keyof typeof PRESETS>(keep, "preset", "US · 2 × 2 in"), history = useHistory<PhotoOptions>({ ...CENTER, ...PRESETS["US · 2 × 2 in"], dpi: 300, brightness: 0, contrast: 0, background: "#ffffff" }, keep);
    const options = history.value;
    const [chin, setChin] = useKeptState(keep, "chin", 67.4), [aligned, setAligned] = useKeptState(keep, "aligned", false);
    const [headMin, setHeadMin] = useKeptState(keep, "headMin", 25.4), [headMax, setHeadMax] = useKeptState(keep, "headMax", 34.9), [top, setTop] = useKeptState(keep, "top", 8), [guides, setGuides] = useKeptState(keep, "guides", true);
    const [format, setFormat] = useKeptState<"JPG" | "PNG" | "PDF">(keep, "format", "JPG"), [output, setOutput] = useKeptState(keep, "output", "One photo"), [sheet, setSheet] = useKeptState<keyof typeof SHEETS>(keep, "sheet", "4 × 6 in"), [busy, setBusy] = useState(false), [notice, setNotice] = useState("");
    const rule = PRESETS[preset], official = preset !== "Custom", hasHeadRule = rule.max > 0, measuredHead = (chin - top) / 100 * options.height;
    const inRange = !hasHeadRule || measuredHead >= rule.min && measuredHead <= rule.max;
    const image = local.images[0], pixels = photoPixels(options), plan = sheetPlan(options, sheet), disabled = !canEdit || local.opening || busy;
    const sourceScale = image ? Math.max(pixels.width / image.canvas.width, pixels.height / image.canvas.height) * options.zoom : 1;
    const guideMax = Math.min(headMax, options.height * .92), guideMin = Math.min(headMin, guideMax), crown = top;
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    const [framed] = useKeptState<{
        id?: string;
    }>(keep, "framed", {});
    useEffect(() => {
        if (framed.id === image?.id)
            return;
        framed.id = image?.id;
        history.reset({ ...history.value, ...CENTER });
        setAligned(false);
    }, [image?.id]);
    useEffect(() => {
        if (image && canvas.current) {
            const frame = requestAnimationFrame(() => {
                if (canvas.current)
                    try {
                        drawPassport(canvas.current, image.canvas, options, 700);
                    }
                    catch (error) {
                        local.setError(reason(error));
                    }
            });
            return () => cancelAnimationFrame(frame);
        }
    }, [image, options]);
    function patch(next: Partial<PhotoOptions>) { history.set(previous => ({ ...previous, ...next }), Object.keys(next).join()); setAligned(false); setNotice(""); }
    function choosePreset(value: keyof typeof PRESETS) {
        const next = PRESETS[value];
        setPreset(value);
        history.reset({ ...options, width: next.width, height: next.height, brightness: 0, contrast: 0, background: "#ffffff", ...CENTER });
        setAligned(false);
        setNotice("");
        setHeadMin(next.min || 29);
        setHeadMax(next.max || 34);
        const crown = value.startsWith("Japan") ? 4 / 45 * 100 : 8;
        setTop(crown);
        setChin(Math.min(98, crown + ((next.min + next.max) / 2 || 31.5) / next.height * 100));
    }
    function move(event: PointerEvent<HTMLButtonElement>) {
        const start = pan.current;
        if (!start || start.id !== event.pointerId || !image)
            return;
        const box = event.currentTarget.getBoundingClientRect(), scale = Math.max(box.width / image.canvas.width, box.height / image.canvas.height) * options.zoom;
        patch({ x: clamp(start.px + (event.clientX - start.x) * 2 / Math.max(1, image.canvas.width * scale - box.width), -1, 1), y: clamp(start.py + (event.clientY - start.y) * 2 / Math.max(1, image.canvas.height * scale - box.height), -1, 1) });
    }
    async function save() {
        if (!image || disabled)
            return;
        if (official && (!aligned || !inRange)) {
            local.setError("Align the crown and chin guides, then confirm the framing before exporting.");
            return;
        }
        setBusy(true);
        local.setError("");
        let photo: HTMLCanvasElement | undefined, print: HTMLCanvasElement | undefined;
        try {
            photo = drawPassport(surface(1, 1), image.canvas, options);
            if (output === "Print sheet")
                print = drawSheet(photo, options, sheet);
            let blob: Blob;
            if (format === "PDF") {
                const { PDFDocument } = await import("pdf-lib"), pdf = await PDFDocument.create();
                const mm = output === "Print sheet" ? SHEETS[sheet] : options, page = pdf.addPage([mm.width / 25.4 * 72, mm.height / 25.4 * 72]);
                const picture = await pdf.embedJpg(await (await printBlob(print ?? photo, "JPG", options.dpi)).arrayBuffer());
                page.drawImage(picture, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
                blob = new Blob([new Uint8Array(await pdf.save()).buffer], { type: "application/pdf" });
            }
            else
                blob = await printBlob(print ?? photo, format, options.dpi);
            if (alive.current) {
                download(blob, `passport-${output === "Print sheet" ? "sheet" : "photo"}-${options.dpi}dpi.${format.toLowerCase()}`);
                setNotice("Ready. Print at actual size, with page scaling off.");
            }
        }
        catch (error) {
            if (alive.current)
                local.setError(reason(error));
        }
        finally {
            if (photo)
                photo.width = photo.height = 1;
            if (print)
                print.width = print.height = 1;
            if (alive.current)
                setBusy(false);
        }
    }
    usePanelCommand("passport", {
        describe: () => ({ fingerprint: panelInputFingerprint([image?.id, options, preset, aligned, format, output, sheet]), count: local.images.length, files: local.images.map(image => ({ name: image.name, type: "image/*", size: image.bytes })) }),
        preflight: (_command, files) => !canEdit ? "This app is read-only." : disabled ? "Wait for the current passport-photo operation." : files.length > 1 ? "Choose one passport photo." : !image && !files.length ? "Open the photo in this app first." : undefined,
        execute: async (command, ctx) => {
            const a = command.arguments;
            if (ctx.files.length) {
                const before = local.snapshot()[0]?.id;
                await local.add(ctx.files, true);
                await settlePanelRender(ctx.signal);
                if (!ctx.current())
                    throw Error("This app changed.");
                if (local.snapshot()[0]?.id === before)
                    throw Error("The approved photo could not be opened.");
            }
            const source = local.snapshot()[0];
            if (!source)
                throw Error("A source photo is required.");
            const custom = a.width_mm !== undefined || a.height_mm !== undefined;
            const nextOptions: PhotoOptions = { ...options, ...(a.width_mm !== undefined ? { width: a.width_mm } : {}), ...(a.height_mm !== undefined ? { height: a.height_mm } : {}), ...(a.dpi !== undefined ? { dpi: a.dpi } : {}), ...(a.background ? { background: a.background } : {}), ...(a.crop === "center" ? CENTER : {}) };
            const nextSheet = a.sheet ?? sheet, copies = a.copies ?? (output === "Print sheet" ? sheetPlan(nextOptions, nextSheet).count : 1), printSheet = copies > 1;
            const nextPlan = sheetPlan(nextOptions, nextSheet);
            if (printSheet && copies !== nextPlan.count)
                throw Error(`This photo size and sheet fit ${nextPlan.count} ${nextPlan.count === 1 ? "copy" : "copies"}; choose that count or another sheet.`);
            if (!custom && official && (!aligned || !inRange || ctx.files.length > 0) && a.action === "export")
                throw Error("Review the crown/chin framing in the existing app before exporting this official preset.");
            if (!ctx.current())
                throw Error("This app changed.");
            if (custom)
                setPreset("Custom");
            history.set(nextOptions, "Itsha passport settings");
            setSheet(nextSheet);
            setOutput(printSheet ? "Print sheet" : "One photo");
            if (a.format)
                setFormat(a.format);
            if (custom || a.crop || ctx.files.length)
                setAligned(false);
            if (a.action === "configure")
                return { applied: true, text: `Updated this photo to ${nextOptions.width} × ${nextOptions.height} mm.` };
            setBusy(true);
            let photo: HTMLCanvasElement | undefined, print: HTMLCanvasElement | undefined;
            try {
                photo = drawPassport(surface(1, 1), source.canvas, nextOptions);
                if (printSheet)
                    print = drawSheet(photo, nextOptions, nextSheet);
                const nextFormat = a.format ?? format;
                let blob: Blob;
                if (nextFormat === "PDF") {
                    const { PDFDocument } = await import("pdf-lib"), pdf = await PDFDocument.create(), mm = printSheet ? SHEETS[nextSheet] : nextOptions, page = pdf.addPage([mm.width / 25.4 * 72, mm.height / 25.4 * 72]), picture = await pdf.embedJpg(await (await printBlob(print ?? photo, "JPG", nextOptions.dpi)).arrayBuffer());
                    page.drawImage(picture, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
                    blob = new Blob([new Uint8Array(await pdf.save()).buffer], { type: "application/pdf" });
                }
                else
                    blob = await printBlob(print ?? photo, nextFormat, nextOptions.dpi);
                if (!ctx.current())
                    throw Error("This app changed before export finished.");
                const artifact = ctx.artifact(blob, `passport-${printSheet ? "sheet" : "photo"}-${nextOptions.dpi}dpi.${nextFormat.toLowerCase()}`);
                setNotice("Ready. Print at actual size, with page scaling off.");
                return { applied: true, text: `Created ${copies} passport photo ${copies === 1 ? "copy" : "copies"} at the requested print size.`, artifacts: [artifact] };
            }
            finally {
                if (photo)
                    photo.width = photo.height = 1;
                if (print)
                    print.width = print.height = 1;
                if (alive.current)
                    setBusy(false);
            }
        },
    });
    return <div className="ot li pp stu" data-coarse={coarse || undefined} onDragOver={event => {
            if (canEdit)
                event.preventDefault();
        }} onDrop={event => {
            event.preventDefault();
            if (!disabled)
                void local.add(Array.from(event.dataTransfer.files), true);
        }}>
    <Bar name="Passport photo" mobilePrimary={<Tool icon="replace" label="Choose photo" disabled={disabled} onClick={() => input.current?.click()}/>} mobileItems={[
            { label: "Use previous photo", icon: SK.undo, disabled: disabled || !local.removed, onSelect: local.restore },
            { label: "Undo crop", icon: SK.undo, disabled: disabled || !history.canUndo, onSelect: () => { history.undo(); setAligned(false); } },
            { label: "Redo crop", icon: SK.redo, disabled: disabled || !history.canRedo, onSelect: () => { history.redo(); setAligned(false); } }
        ]}><Tool icon="replace" label="Choose photo" disabled={disabled} onClick={() => input.current?.click()}/></Bar>
    <input ref={input} type="file" hidden accept={ACCEPT} onChange={event => { void local.add(Array.from(event.target.files ?? []), true); event.target.value = ""; }}/>
    {!mobileHeader && local.removed && <div className="stu-toolbar" data-bar-glass=""><Btn disabled={disabled} icon={SK.undo} onClick={local.restore}>Use previous photo</Btn></div>}
    {local.error && <Notice tone="error" onDismiss={() => local.setError("")}>{local.error}</Notice>}
    {!image ? <ScrollDropZone icon={SK.person} title="Prepare a photo for printing" line={canEdit ? "Start with a clear photo on a plain background." : "This app is read-only."} action={canEdit ? { label: local.opening ? "Opening…" : "Choose photo", disabled: local.opening, onClick: () => input.current?.click() } : undefined} formats={["JPG", "PNG", "WebP", "HEIC"]} hint="Check your country's current rules before printing."/> : <>
      {!mobileHeader && <div className="stu-toolbar" data-bar-glass=""><IconBtn icon={SK.undo} label="Undo crop" disabled={disabled || !history.canUndo} onClick={() => { history.undo(); setAligned(false); }}/><IconBtn icon={SK.redo} label="Redo crop" disabled={disabled || !history.canRedo} onClick={() => { history.redo(); setAligned(false); }}/><span className="stu-meta">{options.width} × {options.height} mm · {pixels.width} × {pixels.height} px · {options.dpi} DPI</span></div>}
      <div className="stu-work" data-bar-scroll={barPage()}><div className="stu-stage top pp-stage">{mobileHeader && <p className="stu-note">{options.width} × {options.height} mm · {pixels.width} × {pixels.height} px · {options.dpi} DPI</p>}
        <div className="li-preview pp-preview" style={{ aspectRatio: options.width / options.height, maxWidth: Math.min(360, 480 * options.width / options.height), "--pp-aspect": options.width / options.height } as CSSProperties}><canvas className="stu-media" ref={canvas} aria-label="Passport photo crop preview"/>
          <button type="button" className="pp-pan" aria-label="Move photo in crop frame" disabled={disabled} onPointerDown={event => {
                if (event.button !== 0 || !event.isPrimary)
                    return;
                event.preventDefault();
                event.stopPropagation();
                event.currentTarget.setPointerCapture(event.pointerId);
                pan.current = { id: event.pointerId, x: event.clientX, y: event.clientY, px: options.x, py: options.y };
            }} onPointerMove={move} onPointerUp={() => { pan.current = null; }} onPointerCancel={() => { pan.current = null; }} onLostPointerCapture={() => { pan.current = null; }}/>
          {guides && hasHeadRule && <div className="pp-guides" aria-hidden="true"><i className="pp-center"/><div className="pp-guide pp-measured" style={{ top: `${chin}%` }}><span>Chin</span></div><div className="pp-guide" style={{ top: `${crown}%` }}><span>Crown</span></div><div className="pp-chin" style={{ top: `${crown + guideMin / options.height * 100}%`, height: `${(guideMax - guideMin) / options.height * 100}%` }}/><div className="pp-guide" style={{ top: `${crown + guideMax / options.height * 100}%` }}><span>Chin range</span></div></div>}
        </div>
        {sourceScale > 1 && <p className="stu-note">The crop will be enlarged for export. Use a higher-resolution original for sharper prints.</p>}
        <div className="pp-rule"><strong>{official ? "Printed photo specification" : "Custom print size"}</strong><p>{rule.note}</p>{rule.source && <a href={rule.source} target="_blank" rel="noopener noreferrer">Official requirements</a>}<p>Dimensions and guides do not check identity, lighting, expression or acceptance.</p></div>
        {output === "Print sheet" && <div className="pp-sheet"><div><strong>{sheet} print sheet</strong><p>{plan.count ? `${plan.count} ${plan.count === 1 ? "copy" : "copies"} · ${plan.columns} columns × ${plan.rows} rows${!plan.gap ? " · Borderless printing required" : ""}` : "This photo does not fit on the sheet."}</p></div><div className="pp-sheet-map" style={{ aspectRatio: plan.mm.width / plan.mm.height }}>{Array.from({ length: plan.count }, (_, i) => <div key={i} style={{ left: `${(plan.mm.width - plan.columns * options.width - (plan.columns - 1) * plan.gap) / 2 / plan.mm.width * 100 + i % plan.columns * (options.width + plan.gap) / plan.mm.width * 100}%`, top: `${(plan.mm.height - plan.rows * options.height - (plan.rows - 1) * plan.gap) / 2 / plan.mm.height * 100 + Math.floor(i / plan.columns) * (options.height + plan.gap) / plan.mm.height * 100}%`, width: `${options.width / plan.mm.width * 100}%`, height: `${options.height / plan.mm.height * 100}%` }}/>)}</div></div>}
      </div><aside className="stu-inspector"><div className="stu-scroll"><fieldset className="pp-options" disabled={disabled}>
        <Group title="Photo size"><Choice label="Preset" value={preset} options={Object.keys(PRESETS) as (keyof typeof PRESETS)[]} onChange={choosePreset}/>{preset === "Custom" && <><NumberRow label="Width in mm" value={options.width} min={10} max={100} step={.1} onChange={width => patch({ width })}/><NumberRow label="Height in mm" value={options.height} min={10} max={100} step={.1} onChange={height => { patch({ height }); setHeadMin(Math.min(headMin, height * .6)); setHeadMax(Math.min(headMax, height * .8)); }}/></>}<Choice label="DPI" value={String(options.dpi)} options={["300", "600"]} onChange={value => patch({ dpi: Number(value) })}/></Group>
        <Group title="Crop"><Slider label="Zoom" value={options.zoom} min={1} max={5} step={.01} reset={1} format={v => `${v.toFixed(2)}×`} onChange={zoom => patch({ zoom })}/><Slider label="Horizontal" value={options.x} min={-1} max={1} step={.01} origin={0} reset={0} format={v => signed(v, 2)} onChange={x => patch({ x })}/><Slider label="Vertical" value={options.y} min={-1} max={1} step={.01} origin={0} reset={0} format={v => signed(v, 2)} onChange={y => patch({ y })}/>{!official && <><Slider label="Brightness" value={options.brightness} min={-50} max={50} origin={0} reset={0} format={signed} onChange={brightness => patch({ brightness })}/><Slider label="Contrast" value={options.contrast} min={-50} max={50} origin={0} reset={0} format={signed} onChange={contrast => patch({ contrast })}/><ColorRow label="Behind transparency" value={options.background} onChange={background => patch({ background })}/></>}</Group>
        {hasHeadRule && <Group title="Measure framing"><SwitchRow label="Show guides" on={guides} onChange={setGuides}/>{!official && <><NumberRow label="Head minimum in mm" value={guideMin} min={1} max={guideMax} step={.1} onChange={setHeadMin}/><NumberRow label="Head maximum in mm" value={guideMax} min={guideMin} max={options.height * .92} step={.1} onChange={setHeadMax}/></>}<Slider label="Crown from top" value={top} min={preset.startsWith("Japan") ? 2 / 45 * 100 : 0} max={preset.startsWith("Japan") ? 6 / 45 * 100 : Math.max(0, Math.min(20, 98 - guideMax / options.height * 100))} step={.1} format={v => `${(v / 100 * options.height).toFixed(1)} mm`} onChange={v => { setTop(v); setAligned(false); }}/><Slider label="Chin from top" value={chin} min={top + 1} max={98} step={.1} format={v => `${(v / 100 * options.height).toFixed(1)} mm`} onChange={v => { setChin(v); setAligned(false); }}/><div className="pp-measure" role="status"><strong>{measuredHead.toFixed(1)} mm crown to chin</strong><span>{official ? `${rule.min.toFixed(1)}–${rule.max.toFixed(1)} mm required` : "Custom reference"}{!inRange ? " · Adjust crop or guides" : ""}</span></div></Group>}
        {official && <Group title="Review"><SwitchRow label={hasHeadRule ? "Crown and chin match the guides" : "I checked the official framing rules"} on={aligned} disabled={!inRange} onChange={setAligned}/></Group>}

        <Group title="Export"><Choice label="Output" value={output} options={["One photo", "Print sheet"]} onChange={setOutput}/>{output === "Print sheet" && <Choice label="Sheet size" value={sheet} options={Object.keys(SHEETS) as (keyof typeof SHEETS)[]} onChange={setSheet}/>}<Choice label="Format" value={format} options={["JPG", "PNG", "PDF"]} onChange={setFormat}/></Group>
      <p className="stu-note">PDF preserves the paper size. Print at 100% on photo paper with scaling off.</p></fieldset></div><div className="stu-inspector-foot">{(local.opening || notice) && <span className="stu-note" role="status">{local.opening ? "Opening photo…" : notice}</span>}<Btn tone="primary" icon={SK.download} disabled={disabled || official && (!aligned || !inRange) || (output === "Print sheet" && !plan.count)} onClick={() => void save()}>{busy ? "Exporting…" : output === "Print sheet" ? "Export print sheet" : "Export photo"}</Btn></div></aside></div>
    </>}
  </div>;
}
