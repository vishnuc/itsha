"use client";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { useWidget } from "../../widget-context.tsx";
import { panelInputFingerprint, settlePanelRender, usePanelCommand } from "../../../../../local/adapters/unit_5faf58fc95d2bd86.ts";
import { barPage, ScrollDropZone, Bar, Tool, useCoarse, useMobileAppHeader } from "../others/ui.tsx";
import { ACCEPT, CENTER, Choice, Group, clamp, download, imageBlob, reason, useLocalImages } from "./local-images.tsx";
import { Btn, ColorRow, IconBtn, Notice, SK, Slider, signed } from "../studio/Studio.tsx";
import { useHistory } from "./history.ts";
import { useKeptState } from "../image-convert/queue-tools.tsx";
import { LAYOUTS, RATIOS, cellsFor, drawCollage, exportCollage, type CollageCell, type CollageOptions } from "./engine.ts";
import "./local-images.css";
import "./collage.css";
import "../media-fields/media-fields.css";
export default function CollageBody() {
    const mobileHeader = useMobileAppHeader();
    const widget = useWidget(), canEdit = widget?.canEdit ?? true, coarse = useCoarse();
    const keep = widget?.id ?? "collage", local = useLocalImages(9, 1600, keep), input = useRef<HTMLInputElement>(null), canvas = useRef<HTMLCanvasElement>(null), preview = useRef<HTMLDivElement>(null);
    const history = useHistory<{
        options: CollageOptions;
        cells: CollageCell[];
    }>({ options: { count: 4, layout: "Grid", ratio: "1:1", spacing: 8, radius: 12, background: "#ffffff", shape: "Rectangle", split: .55 }, cells: Array.from({ length: 9 }, () => ({ ...CENTER, image: null })) }, keep);
    const { options, cells } = history.value;
    const [selected, setSelected] = useState(0), [picked, setPicked] = useState<string | null>(null), [dragging, setDragging] = useState<string | null>(null);
    const [format, setFormat] = useKeptState<"JPG" | "PNG">(keep, "format", "JPG"), [size, setSize] = useKeptState(keep, "size", "2400"), [busy, setBusy] = useState(false), [notice, setNotice] = useState("");
    const [automaticCount] = useKeptState(keep, "automaticCount", { current: true });
    const alive = useRef(true), seen = useRef(new Set<string>(local.images.map(image => image.id))), drag = useRef<{
        id: number;
        x: number;
        y: number;
        cell: number;
        px: number;
        py: number;
    } | null>(null);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    useEffect(() => {
        const fresh = local.images.filter(image => !seen.current.has(image.id));
        seen.current = new Set([...seen.current].filter(id => local.images.some(image => image.id === id) || local.removed?.id === id));
        local.images.forEach(image => seen.current.add(image.id));
        if (!fresh.length)
            return;
        history.set(previous => {
            const next = [...previous.cells];
            for (const image of fresh) {
                const slot = next.findIndex(cell => !local.images.some(source => source.id === cell.image));
                if (slot >= 0)
                    next[slot] = { ...CENTER, image: image.id };
            }
            return { options: automaticCount.current ? { ...previous.options, count: Math.max(2, local.images.length) } : previous.options, cells: next };
        }, "import");
    }, [local.images]);
    useEffect(() => {
        if (!canvas.current)
            return;
        const frame = requestAnimationFrame(() => {
            if (canvas.current)
                try {
                    drawCollage(canvas.current, local.images, cells, options, 900);
                }
                catch (error) {
                    local.setError(reason(error));
                }
        });
        return () => cancelAnimationFrame(frame);
    }, [local.images, cells, options]);
    useEffect(() => { setSelected(index => Math.min(index, options.count - 1)); }, [options.count]);
    const rects = cellsFor(options.count, options.layout, options.split), current = cells[Math.min(selected, options.count - 1)];
    function patch(next: Partial<CollageOptions>) {
        if (next.count !== undefined)
            automaticCount.current = false;
        history.set(previous => ({ ...previous, options: { ...previous.options, ...next } }), `option:${Object.keys(next).join()}`);
        setNotice("");
    }
    function editCell(index: number, patch: Partial<CollageCell>) { history.set(previous => ({ ...previous, cells: previous.cells.map((cell, i) => i === index ? { ...cell, ...patch } : cell) }), `cell:${index}:${Object.keys(patch).join()}`); }
    function assign(index: number, image: string) { editCell(index, { ...CENTER, image }); setSelected(index); setPicked(null); }
    function photoUp(event: PointerEvent<HTMLButtonElement>, image: string) {
        if (!dragging)
            return;
        const box = preview.current?.getBoundingClientRect();
        if (box) {
            const x = (event.clientX - box.left) / box.width, y = (event.clientY - box.top) / box.height;
            const index = rects.findIndex(rect => x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height);
            if (index >= 0)
                assign(index, image);
        }
        setDragging(null);
    }
    function startPan(event: PointerEvent<HTMLButtonElement>, index: number) {
        if (!canEdit || busy || (event.pointerType === "mouse" && event.button !== 0) || !event.isPrimary)
            return;
        setSelected(index);
        if (picked && local.images.some(image => image.id === picked)) {
            assign(index, picked);
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, cell: index, px: cells[index].x, py: cells[index].y };
    }
    function pan(event: PointerEvent<HTMLButtonElement>) {
        const start = drag.current, box = preview.current?.getBoundingClientRect();
        if (!start || start.id !== event.pointerId || !box)
            return;
        const rect = rects[start.cell], image = local.images.find(image => image.id === cells[start.cell].image);
        if (!image)
            return;
        const gap = options.spacing * Math.min(box.width, box.height) / 1000, w = Math.max(1, rect.width * box.width - gap * 2), h = Math.max(1, rect.height * box.height - gap * 2), scale = Math.max(w / image.canvas.width, h / image.canvas.height) * cells[start.cell].zoom;
        editCell(start.cell, { x: clamp(start.px + (event.clientX - start.x) * 2 / Math.max(1, image.canvas.width * scale - w), -1, 1), y: clamp(start.py + (event.clientY - start.y) * 2 / Math.max(1, image.canvas.height * scale - h), -1, 1) });
    }
    async function save() {
        if (busy || !canEdit)
            return;
        if (cells.slice(0, options.count).some(cell => !local.images.some(image => image.id === cell.image))) {
            local.setError("Add a photo to each cell before exporting.");
            return;
        }
        setBusy(true);
        local.setError("");
        let output: HTMLCanvasElement | undefined;
        try {
            output = exportCollage(local.images, cells, options, Number(size));
            const blob = await imageBlob(output, format);
            if (alive.current) {
                download(blob, `collage.${format === "JPG" ? "jpg" : "png"}`);
                setNotice("Your collage is ready.");
            }
        }
        catch (error) {
            if (alive.current)
                local.setError(reason(error));
        }
        finally {
            if (output)
                output.width = output.height = 1;
            if (alive.current)
                setBusy(false);
        }
    }
    usePanelCommand("collage", {
        describe: () => ({ fingerprint: panelInputFingerprint([local.images.map(image => [image.id, image.bytes]), options, cells, format, size]), count: local.images.length, files: local.images.map(image => ({ name: image.name, type: "image/*", size: image.bytes })) }),
        preflight: (_command, files) => !canEdit ? "This app is read-only." : busy || local.opening ? "Wait for the collage operation to finish." : !local.images.length && !files.length ? "Add the photos to this app first." : local.images.length + files.length > 9 ? "A collage holds up to nine photos." : undefined,
        execute: async (command, ctx) => {
            const a = command.arguments;
            automaticCount.current = false;
            if (ctx.files.length) {
                const count = local.snapshot().length;
                await local.add(ctx.files);
                await settlePanelRender(ctx.signal);
                if (!ctx.current())
                    throw Error("This app changed.");
                if (local.snapshot().length !== count + ctx.files.length)
                    throw Error("Some approved photos could not be opened; check the app before retrying.");
            }
            const images = local.snapshot(), nextOptions: CollageOptions = { ...options, ...(a.count !== undefined ? { count: a.count } : {}), ...(a.layout ? { layout: a.layout } : {}), ...(a.ratio ? { ratio: a.ratio } : {}), ...(a.spacing !== undefined ? { spacing: a.spacing } : {}), ...(a.radius !== undefined ? { radius: a.radius } : {}), ...(a.background ? { background: a.background } : {}) };
            const nextCells = cells.map((cell, index) => a.assign_in_order || !images.some(image => image.id === cell.image) ? { ...CENTER, image: images[index]?.id ?? null } : cell);
            if (nextCells.slice(0, nextOptions.count).some(cell => !images.some(image => image.id === cell.image)))
                throw Error("Add a photo to every requested collage cell.");
            const nextFormat = a.format ?? format, nextSize = a.long_edge ?? Number(size);
            if (!ctx.current())
                throw Error("This app changed.");
            history.set({ options: nextOptions, cells: nextCells }, "Itsha collage settings");
            setFormat(nextFormat);
            setSize(String(nextSize));
            if (a.action === "configure")
                return { applied: true, text: "Updated the existing collage layout and photo assignments." };
            setBusy(true);
            local.setError("");
            let output: HTMLCanvasElement | undefined;
            try {
                output = exportCollage(images, nextCells, nextOptions, nextSize);
                const blob = await imageBlob(output, nextFormat);
                if (!ctx.current())
                    throw Error("This app changed before export finished.");
                const artifact = ctx.artifact(blob, `collage.${nextFormat === "JPG" ? "jpg" : "png"}`);
                setNotice("Your collage is ready.");
                return { applied: true, text: "Created the collage export.", artifacts: [artifact] };
            }
            finally {
                if (output)
                    output.width = output.height = 1;
                if (alive.current)
                    setBusy(false);
            }
        },
    });
    const disabled = busy || local.opening || !canEdit;
    return <div className="ot li co stu" data-coarse={coarse || undefined} onDragOver={event => {
            if (canEdit)
                event.preventDefault();
        }} onDrop={event => {
            event.preventDefault();
            if (!disabled)
                void local.add(Array.from(event.dataTransfer.files));
        }}>
    <Bar name="Photo collage" mobilePrimary={<Tool icon="plus" label="Add photos" disabled={disabled || local.images.length >= 9} onClick={() => input.current?.click()}/>} mobileItems={[
            { label: "Undo edit", icon: SK.undo, disabled: disabled || !history.canUndo, onSelect: history.undo },
            { label: "Redo edit", icon: SK.redo, disabled: disabled || !history.canRedo, onSelect: history.redo },
            { label: "Restore photo", icon: SK.undo, disabled: disabled || !local.removed, onSelect: local.restore }
        ]}><Tool icon="plus" label="Add photos" disabled={disabled || local.images.length >= 9} onClick={() => input.current?.click()}/></Bar>
    <input ref={input} type="file" hidden accept={ACCEPT} multiple onChange={event => { void local.add(Array.from(event.target.files ?? [])); event.target.value = ""; }}/>
    {!mobileHeader && local.removed && !local.images.length && <div className="stu-toolbar" data-bar-glass=""><Btn disabled={disabled} icon={SK.undo} onClick={local.restore}>Restore photo</Btn></div>}
    {!!local.error && <Notice tone="error" onDismiss={() => local.setError("")}>{local.error}</Notice>}
    {!local.images.length ? <ScrollDropZone icon={SK.grid} title="Bring your photos together" line={canEdit ? "Choose or drop photos to compose your collage." : "This app is read-only."} action={canEdit ? { label: local.opening ? "Opening…" : "Choose photos", disabled: local.opening, onClick: () => input.current?.click() } : undefined} formats={["JPG", "PNG", "WebP", "HEIC"]}/> : <>
      {!mobileHeader && <div className="stu-toolbar" data-bar-glass=""><IconBtn icon={SK.undo} label="Undo edit" disabled={disabled || !history.canUndo} onClick={history.undo}/><IconBtn icon={SK.redo} label="Redo edit" disabled={disabled || !history.canRedo} onClick={history.redo}/><Btn tone="ghost" disabled={disabled || !local.removed} onClick={local.restore}>Restore photo</Btn><span className="stu-meta">{local.images.length} {local.images.length === 1 ? "photo" : "photos"} · {options.ratio}</span></div>}
      <div className="stu-work" data-bar-scroll={barPage()}><div className="stu-stage top co-stage">{mobileHeader && <p className="stu-note">{local.images.length} {local.images.length === 1 ? "photo" : "photos"} · {options.ratio}</p>}
        <div className="li-preview co-preview" ref={preview} style={{ aspectRatio: RATIOS[options.ratio], "--co-ratio": RATIOS[options.ratio] } as CSSProperties}><canvas className="stu-media" ref={canvas} aria-label="Collage preview"/>
          {rects.map((rect, i) => <button key={i} type="button" className="co-cell" data-selected={selected === i || undefined} disabled={disabled} style={{ left: `${rect.x * 100}%`, top: `${rect.y * 100}%`, width: `${rect.width * 100}%`, height: `${rect.height * 100}%` }} aria-label={`Cell ${i + 1}`} aria-pressed={selected === i} onPointerDown={event => startPan(event, i)} onPointerMove={pan} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }} onClick={() => {
                    setSelected(i);
                    if (picked)
                        assign(i, picked);
                }}/>)}
        </div>
        <p className="stu-note">Select a photo, then a cell. Drag inside a cell to pan.</p>
        <div className="co-photos" aria-label="Photos">{local.images.map((image, i) => <div key={image.id}><button className="co-photo" data-picked={picked === image.id || dragging === image.id || undefined} disabled={disabled} aria-label={`Use photo ${i + 1}: ${image.name}`} aria-pressed={picked === image.id} onClick={event => {
                    if (event.detail === 0)
                        setPicked(image.id);
                }} onPointerDown={event => {
                    if ((event.pointerType === "mouse" && event.button !== 0) || !event.isPrimary)
                        return;
                    event.preventDefault();
                    event.stopPropagation();
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setPicked(image.id);
                    setDragging(image.id);
                }} onPointerUp={event => photoUp(event, image.id)} onPointerCancel={() => setDragging(null)} onLostPointerCapture={() => setDragging(null)}><img src={image.url} alt={image.name} draggable={false}/></button><IconBtn icon={SK.close} label={`Remove photo ${i + 1}`} disabled={disabled} onClick={() => { setPicked(null); local.remove(image.id); }}/></div>)}</div>
      </div><aside className="stu-inspector"><div className="stu-scroll"><fieldset className="co-options" disabled={disabled}>
        <Group title="Layout"><div className="co-layouts" role="radiogroup" aria-label="Layout">{LAYOUTS.map(layout => <button type="button" key={layout} role="radio" aria-checked={options.layout === layout} onClick={() => patch({ layout })}><span className="co-layout-map" aria-hidden="true">{cellsFor(options.count, layout, options.split).map((cell, i) => <i key={i} style={{ left: `${cell.x * 100}%`, top: `${cell.y * 100}%`, width: `${cell.width * 100}%`, height: `${cell.height * 100}%` }}/>)}</span>{layout}</button>)}</div><div className="co-stepper"><span>Cells</span><IconBtn icon={SK.minus} label="Fewer cells" disabled={disabled || options.count <= 2} onClick={() => { patch({ count: options.count - 1 }); setSelected(0); }}/><output aria-label="Cells" aria-live="polite">{options.count}</output><IconBtn icon={SK.plus} label="More cells" disabled={disabled || options.count >= 9} onClick={() => { patch({ count: options.count + 1 }); setSelected(0); }}/></div>{["Mosaic", "Feature top", "Feature right"].includes(options.layout) && <Slider label="Feature size" min={35} max={70} value={Math.round((options.split ?? .55) * 100)} format={v => `${v}%`} onChange={v => patch({ split: v / 100 })}/>}<Choice label="Canvas ratio" value={options.ratio} options={Object.keys(RATIOS) as (keyof typeof RATIOS)[]} onChange={ratio => patch({ ratio })}/><Choice label="Shape" value={options.shape} options={["Rectangle", "Circle"]} onChange={shape => patch({ shape })}/><Slider label="Spacing" min={0} max={40} reset={8} value={options.spacing} format={v => `${(v / 10).toFixed(1)}%`} onChange={spacing => patch({ spacing })}/><Slider label="Corner radius" min={0} max={100} reset={12} value={options.radius} format={v => `${(v / 10).toFixed(1)}%`} onChange={radius => patch({ radius })}/><ColorRow label="Background" value={options.background} onChange={background => patch({ background })}/></Group>
        <Group title={`Cell ${selected + 1}`}><Choice label="Selected cell" value={String(selected + 1)} options={Array.from({ length: options.count }, (_, index) => String(index + 1))} onChange={value => {
                const index = Number(value) - 1;
                setSelected(index);
                if (picked)
                    assign(index, picked);
            }}/><Choice label="Photo" value={current.image && local.images.some(image => image.id === current.image) ? `Photo ${local.images.findIndex(image => image.id === current.image) + 1}` : "Empty"} options={["Empty", ...local.images.map((_, i) => `Photo ${i + 1}`)]} onChange={name => editCell(selected, { ...CENTER, image: name === "Empty" ? null : local.images[Number(name.slice(6)) - 1]?.id ?? null })}/><Slider label="Zoom" min={1} max={4} step={.01} reset={1} value={current.zoom} format={v => `${v.toFixed(2)}×`} onChange={zoom => editCell(selected, { zoom })}/><Slider label="Horizontal" min={-1} max={1} step={.01} origin={0} reset={0} value={current.x} format={v => signed(v, 2)} onChange={x => editCell(selected, { x })}/><Slider label="Vertical" min={-1} max={1} step={.01} origin={0} reset={0} value={current.y} format={v => signed(v, 2)} onChange={y => editCell(selected, { y })}/><div className="li-actions"><Btn tone="ghost" icon={SK.reset} onClick={() => editCell(selected, CENTER)}>Reset crop</Btn><IconBtn icon={SK.trash} label="Empty cell" onClick={() => editCell(selected, { ...CENTER, image: null })}/></div></Group>
        <Group title="Export"><Choice label="Format" value={format} options={["JPG", "PNG"]} onChange={setFormat}/><Choice label="Long edge in pixels" value={size} options={["1200", "2400", "3600"]} onChange={setSize}/></Group>
      </fieldset></div><div className="stu-inspector-foot">{(local.opening || notice) && <span className="stu-note" role="status">{local.opening ? "Opening photos…" : notice}</span>}<Btn tone="primary" icon={SK.download} disabled={disabled} onClick={() => void save()}>{busy ? "Exporting…" : "Export collage"}</Btn></div></aside></div>
    </>}
  </div>;
}
