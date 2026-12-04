"use client";
import { useMemo, useState } from "react";
import { MakerChoice, MakerField, MakerFrame, downloadBlob, printDocument, safeFileName, useMakerDoc } from "../kit.tsx";
import { isPublicView } from "../../../public/public-mode.ts";
import { ButtonRow, Btn, IconBtn, SK, SkIcon } from "../../studio/Studio.tsx";
import { SwitchRow, useToast } from "../../others/ui.tsx";
import { PlanNumber, PlanStage, decimal, snap, uid, usePlanHistory } from "../seating/stage.tsx";
import { ITEM_KINDS, ITEM_SIZES, openingGeometry, readFloorPlan, type FloorPlanDoc, type ItemKind } from "./model.ts";
import { dimensionArt, furnitureArt, planBounds, roomDimensionsArt } from "./drawing.ts";
import { floorPlanDocument, floorPlanOverview, floorPlanPng, floorPlanSvg, floorPrintLayout } from "./exports.ts";
import "../seating/planner.css";
import { InspectorGroup as MakerGroup } from "../layout-kit/controls.tsx";
import { movePlan } from "./manipulation.ts";
import "./plan.css";
const LABELS: Record<ItemKind, string> = { bed: "Bed", sofa: "Sofa", table: "Table", chair: "Chair", desk: "Desk", wardrobe: "Wardrobe", fridge: "Fridge", stove: "Stove", sink: "Sink", toilet: "Toilet", bath: "Bath", shower: "Shower", plant: "Plant", rug: "Rug", tv: "TV", custom: "Custom" };
const KEYS = ["rooms", "walls", "doors", "windows", "items"] as const;
type Collection = typeof KEYS[number];
export default function FloorPlanBody() {
    const maker = useMakerDoc(readFloorPlan), history = usePlanHistory(maker, readFloorPlan), { doc, change } = history, { canEdit } = maker, toast = useToast();
    const [selected, select] = useState(""), [snapping, setSnapping] = useState(true), [printScale, setPrintScale] = useState("50"), [exporting, setExporting] = useState(false), [dimensions, setDimensions] = useState(true), [query, setQuery] = useState("");
    const bounds = useMemo(() => planBounds(maker.doc), [maker.doc]);
    const room = doc.rooms.find(p => p.id === selected), wall = doc.walls.find(p => p.id === selected), item = doc.items.find(p => p.id === selected), opening = [...doc.doors, ...doc.windows].find(p => p.id === selected);
    const collection = KEYS.find(key => doc[key].some(p => p.id === selected)), count = KEYS.reduce((n, key) => n + doc[key].length, 0), s = doc.unit === "ft" ? 1 / .3048 : 1;
    const label = (key: Collection, id: string) => key === "rooms" ? doc.rooms.find(p => p.id === id)?.name || "Room" : key === "items" ? doc.items.find(p => p.id === id)?.label || LABELS[doc.items.find(p => p.id === id)?.kind || "custom"] : key === "walls" ? "Wall" : key === "doors" ? "Door" : "Window";
    function patchObject(patch: Record<string, string | number | undefined>) {
        if (collection)
            change(d => ({ ...d, [collection]: d[collection].map(p => p.id === selected ? { ...p, ...patch } : p) }));
    }
    function add(kind: "room" | "wall" | "door" | "window" | ItemKind) {
        if (!canEdit || count >= 300)
            return;
        const id = uid(), x = snap(bounds.x + bounds.w / 3, doc.grid), y = snap(bounds.y + bounds.h / 3, doc.grid);
        if (kind === "room")
            change(d => ({ ...d, rooms: [...d.rooms, { id, name: `Room ${d.rooms.length + 1}`, x, y, w: 5 * s, h: 4 * s }] }));
        else if (kind === "wall")
            change(d => ({ ...d, walls: [...d.walls, { id, x1: x, y1: y, x2: x + 3 * s, y2: y }] }));
        else if (kind === "door" || kind === "window") {
            const key = kind === "door" ? "doors" : "windows", w = (kind === "door" ? .9 : 1.2) * s;
            const entry = { id, kind, x: wall ? (wall.x1 + wall.x2) / 2 : x, y: wall ? (wall.y1 + wall.y2) / 2 : y, w, ...(wall ? { wall: wall.id } : {}) };
            change(d => ({ ...d, [key]: [...d[key], entry] }));
        }
        else {
            const [w, h] = ITEM_SIZES[kind];
            change(d => ({ ...d, items: [...d.items, { id, kind, x, y, w: w * s, h: h * s, rotation: 0 }] }));
        }
        select(id);
    }
    function unit(next: FloorPlanDoc["unit"]) {
        if (doc.unit === next)
            return;
        const factor = next === "ft" ? 1 / .3048 : .3048;
        const coordinates = [...doc.rooms.flatMap(p => [p.x, p.y]), ...doc.walls.flatMap(p => [p.x1, p.y1, p.x2, p.y2]), ...doc.items.flatMap(p => [p.x, p.y]), ...doc.doors.flatMap(p => [p.x, p.y]), ...doc.windows.flatMap(p => [p.x, p.y])];
        const sizesFit = (values: number[], max: number) => values.every(n => n * factor >= .1 && n * factor <= max);
        if (!coordinates.every(n => Math.abs(n * factor) <= 500) || !sizesFit(doc.rooms.flatMap(p => [p.w, p.h]), 200) || !sizesFit(doc.items.flatMap(p => [p.w, p.h]), 50) || !sizesFit([...doc.doors, ...doc.windows].map(p => p.w), 20)) {
            toast.show("The converted geometry exceeds the plan limits. Keep the current units to preserve its sizes.");
            return;
        }
        change(d => ({ ...d, unit: next, grid: Math.max(.1, Math.min(1, d.grid * factor)), rooms: d.rooms.map(p => ({ ...p, x: p.x * factor, y: p.y * factor, w: p.w * factor, h: p.h * factor })),
            walls: d.walls.map(p => ({ ...p, x1: p.x1 * factor, y1: p.y1 * factor, x2: p.x2 * factor, y2: p.y2 * factor })),
            doors: d.doors.map(p => ({ ...p, x: p.x * factor, y: p.y * factor, w: p.w * factor })), windows: d.windows.map(p => ({ ...p, x: p.x * factor, y: p.y * factor, w: p.w * factor })), items: d.items.map(p => ({ ...p, x: p.x * factor, y: p.y * factor, w: p.w * factor, h: p.h * factor })) }));
    }
    function remove() {
        if (!collection)
            return;
        change(d => ({ ...d, [collection]: d[collection].filter(p => p.id !== selected),
            ...(collection === "walls" ? { doors: d.doors.map(p => p.wall === selected ? { ...p, ...openingGeometry(p, d.walls), rotation: openingGeometry(p, d.walls).angle, wall: undefined } : p), windows: d.windows.map(p => p.wall === selected ? { ...p, ...openingGeometry(p, d.walls), rotation: openingGeometry(p, d.walls).angle, wall: undefined } : p) } : {}) }));
        select("");
    }
    function duplicate() {
        if (!collection || !canEdit || count >= 300)
            return;
        const source = doc[collection].find(p => p.id === selected);
        if (!source)
            return;
        const id = uid(), offset = doc.grid * 2;
        change(d => ({ ...d, [collection]: [...d[collection], { ...source, id, ...("x1" in source ? { x1: source.x1 + offset, x2: source.x2 + offset, y1: source.y1 + offset, y2: source.y2 + offset } : { x: source.x + offset, y: source.y + offset }) }] }));
        select(id);
    }
    const printLayout = floorPrintLayout(doc, Number(printScale));
    const openingWall = opening && doc.walls.find(w => w.id === opening.wall), openingPoint = opening && openingGeometry(opening, doc.walls);
    const openingLength = openingWall ? Math.hypot(openingWall.x2 - openingWall.x1, openingWall.y2 - openingWall.y1) : 0;
    async function png() {
        if (exporting)
            return;
        setExporting(true);
        try {
            downloadBlob(await floorPlanPng(doc), safeFileName(doc.title, "png"));
            toast.show("PNG downloaded.");
        }
        catch (error) {
            toast.show(error instanceof Error ? error.message : "PNG could not be exported. Try SVG.");
        }
        finally {
            setExporting(false);
        }
    }
    const field = (label: string, key: string, value: number, min = -500, max = 500) => <PlanNumber key={`${selected}-${key}`} label={key === "rotation" ? label : `${label} (${doc.unit})`} value={value} min={min} max={max} onChange={n => patchObject({ [key]: n })}/>;
    const totalArea = doc.rooms.reduce((n, p) => n + p.w * p.h, 0);
    if (isPublicView())
        return <MakerFrame name="Floor plan" {...maker}><article className="public-maker-reading">
    <h2>{doc.title}</h2><div className="public-vector-output" dangerouslySetInnerHTML={{ __html: floorPlanSvg(doc) }}/>
  </article></MakerFrame>;
    return <MakerFrame name="Floor plan" {...maker} toast={toast} actions={[
            { label: "Print overview or save PDF", icon: "page", disabled: maker.loading, onClick: () => printDocument(floorPlanOverview(doc)) },
            { label: "Export SVG", disabled: maker.loading, onClick: () => { downloadBlob(new Blob([floorPlanSvg(doc)], { type: "image/svg+xml" }), safeFileName(doc.title, "svg")); toast.show("SVG downloaded."); } },
            { label: exporting ? "Preparing PNG…" : "Export PNG", onClick: png, disabled: exporting || maker.loading },
            { label: `Print at 1:${printScale} · ${printLayout.count} ${printLayout.count === 1 ? "page" : "pages"}`, disabled: maker.loading || printLayout.count > 64, onClick: () => {
                    try {
                        return printDocument(floorPlanDocument(doc, Number(printScale)));
                    }
                    catch (error) {
                        toast.show(error instanceof Error ? error.message : "The plan could not be printed.");
                    }
                } }
        ]}><div className="sp-planner" data-bar-scroll="full">

    <p className="sp-summary" role="status"><span><strong>{count}</strong> objects</span><span><strong>{decimal(totalArea)}</strong> {doc.unit}² room total</span></p>
    <p className="sp-banner">Rough personal layouts, not construction drawings; areas may overlap.</p>
    <div className="sp-layout"><div className="sp-canvas stu-stage">
      <PlanStage toolbarStart={canEdit && <><IconBtn icon={SK.undo} label="Undo" disabled={!history.hasUndo} onClick={history.undo}/><IconBtn icon={SK.redo} label="Redo" disabled={!history.hasRedo} onClick={history.redo}/></>} toolbarEnd={canEdit && <Btn tone="primary" icon={SK.plus} disabled={count >= 300} onClick={() => add("room")}>Add room</Btn>} key={doc.unit} label="Floor plan stage" unit={doc.unit} bounds={bounds} grid={doc.grid} selected={selected} canEdit={canEdit} onSelect={id => select(id.includes(":") ? id.split(":")[1] : id)} onBegin={history.begin} onMove={(id, dx, dy, tolerance) => history.preview(d => movePlan(d, id, dx, dy, snapping, tolerance))} onEnd={history.finish} onNudge={(id, dx, dy) => change(d => movePlan(d, id, dx, dy, snapping))}>
        {(hit, pixel) => <>
          {doc.rooms.map(p => <g key={p.id} data-plan-id={p.id} data-selected={p.id === selected}>
            <rect className="fp-room" x={p.x} y={p.y} width={p.w} height={p.h} strokeWidth={pixel * (p.id === selected ? 2 : 1.5)}/>
            <title>{p.name}</title><svg x={p.x} y={p.y} width={p.w} height={p.h} viewBox={`${p.x} ${p.y} ${p.w} ${p.h}`} overflow="hidden" pointerEvents="none"><text x={p.x + p.w / 2} y={p.y + p.h / 2 - .16 * s} textAnchor="middle" fontSize={Math.min(.18 * s, p.w / Math.max(4, Math.min(24, p.name.length)) * 1.5)}>{p.name.length > 24 ? `${p.name.slice(0, 23)}…` : p.name}</text>
            <text x={p.x + p.w / 2} y={p.y + p.h / 2 + .12 * s} textAnchor="middle" fontSize={Math.min(.13 * s, p.w / 28)}>{decimal(p.w)} × {decimal(p.h)} {doc.unit} · {decimal(p.w * p.h)} {doc.unit}²</text></svg>
            <rect x={p.x + p.w / 2 - Math.max(p.w, hit) / 2} y={p.y + p.h / 2 - Math.max(p.h, hit) / 2} width={Math.max(p.w, hit)} height={Math.max(p.h, hit)} fill="transparent"/>
          </g>)}
          {doc.walls.map(p => <g key={p.id} data-plan-id={p.id}>
            <path d={`M${p.x1} ${p.y1}L${p.x2} ${p.y2}`} fill="none" stroke={selected === p.id ? "var(--ws-primary)" : "var(--ws-text)"} strokeWidth={Math.max(.1 * s, pixel * 3)}/>
            <path d={`M${p.x1} ${p.y1}L${p.x2} ${p.y2}`} fill="none" stroke="transparent" strokeWidth={hit}/>
          </g>)}
          {doc.items.map(p => <g key={p.id} data-plan-id={p.id} data-selected={p.id === selected} transform={`translate(${p.x + p.w / 2} ${p.y + p.h / 2}) rotate(${p.rotation}) translate(${-p.w / 2} ${-p.h / 2})`}>
            <rect className="fp-item" width={p.w} height={p.h} rx={.03 * s} strokeWidth={pixel * (selected === p.id ? 2 : 1)}/>
            <g className="fp-stage-item-art" fill="none" stroke="currentColor" strokeWidth={pixel} dangerouslySetInnerHTML={{ __html: furnitureArt(p.kind, p.w, p.h) }}/>
            <text x={p.w / 2} y={p.h / 2} textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(.13 * s, p.w / Math.max(4, (p.label || LABELS[p.kind]).length) * 1.5)}>{p.label || LABELS[p.kind]}</text>
            <rect x={p.w / 2 - Math.max(p.w, hit) / 2} y={p.h / 2 - Math.max(p.h, hit) / 2} width={Math.max(p.w, hit)} height={Math.max(p.h, hit)} fill="transparent"/>
          </g>)}
          {[...doc.doors, ...doc.windows].map(p => {
                const g = openingGeometry(p, doc.walls);
                return <g key={p.id} data-plan-id={p.id} transform={`translate(${g.x} ${g.y}) rotate(${g.angle})`} fill="none" stroke={selected === p.id ? "var(--ws-primary)" : "var(--ws-text)"} strokeWidth={pixel * 1.5}>
            <path d={`M${-p.w / 2} 0H${p.w / 2}`} stroke="var(--ws-card)" strokeWidth={.17 * s}/>
            {p.kind === "door" ? <path d={`M${-p.w / 2} 0v${-p.w}M${p.w / 2} 0A${p.w} ${p.w} 0 0 0 ${-p.w / 2} ${-p.w}`}/> : <path d={`M${-p.w / 2} ${-.04 * s}H${p.w / 2}M${-p.w / 2} ${.04 * s}H${p.w / 2}`}/>}
            <rect x={-Math.max(p.w, hit) / 2} y={-hit / 2} width={Math.max(p.w, hit)} height={hit} fill="transparent" stroke="none"/>
          </g>;
            })}
          {dimensions && <g className="fp-dimensions" pointerEvents="none" fill="var(--ws-muted)" stroke="var(--ws-muted)" strokeWidth={pixel} dangerouslySetInnerHTML={{ __html: roomDimensionsArt(doc.rooms, doc.unit, Math.max(.25 * s, 16 * pixel), Math.max(.13 * s, 10 * pixel)) + doc.walls.map(p => dimensionArt(p.x1, p.y1, p.x2, p.y2, doc.unit, -Math.max(.25 * s, 16 * pixel), Math.max(.13 * s, 10 * pixel))).join("") }}/>}
          {canEdit && room && <g data-plan-id={`resize:${room.id}`}><rect x={room.x + room.w - hit / 2} y={room.y + room.h - hit / 2} width={hit} height={hit} fill="transparent"/><circle cx={room.x + room.w} cy={room.y + room.h} r={pixel * 6} fill="var(--ws-card)" stroke="var(--ws-primary)" strokeWidth={pixel * 2}/></g>}
          {canEdit && item && <g transform={`translate(${item.x + item.w / 2} ${item.y + item.h / 2}) rotate(${item.rotation})`} data-plan-id={`resize:${item.id}`}><rect x={item.w / 2 - hit / 2} y={item.h / 2 - hit / 2} width={hit} height={hit} fill="transparent"/><circle cx={item.w / 2} cy={item.h / 2} r={pixel * 6} fill="var(--ws-card)" stroke="var(--ws-primary)" strokeWidth={pixel * 2}/></g>}
          {canEdit && wall && (["start", "end"] as const).map((end, i) => { const x = i ? wall.x2 : wall.x1, y = i ? wall.y2 : wall.y1; return <g key={end} data-plan-id={`${end}:${wall.id}`}><circle cx={x} cy={y} r={hit / 2} fill="transparent"/><circle cx={x} cy={y} r={pixel * 6} fill="var(--ws-card)" stroke="var(--ws-primary)" strokeWidth={pixel * 2}/></g>; })}
        </>}
      </PlanStage>
      {selected && <p className="sp-selection">{collection ? label(collection, selected) : ""}{!canEdit ? " · Read only" : " · Drag to move; use the inspector for exact sizes."}</p>}
      {!count && <p className="sp-empty">Add a room, then arrange furniture.</p>}
      {exporting && <p className="sp-empty" role="status">Preparing PNG…</p>}
    </div><aside className="sp-inspector" aria-label="Floor plan details">
      {canEdit && <>
        <MakerGroup title="Plan"><MakerField label="Title" value={doc.title} maxLength={80} onChange={title => change(d => ({ ...d, title }))}/>
          <MakerChoice label="Units" value={doc.unit} options={[{ value: "m", label: "Meters" }, { value: "ft", label: "Feet" }]} onChange={unit}/>
          <PlanNumber label={`Grid (${doc.unit})`} value={doc.grid} min={.1} max={1} onChange={grid => change(d => ({ ...d, grid }))}/>
          <SwitchRow label="Snap and align" on={snapping} onChange={setSnapping}/>
          <SwitchRow label="Show dimensions" on={dimensions} onChange={setDimensions}/>
        </MakerGroup>
        <MakerGroup title="Structure"><div className="fp-palette-choice"><button type="button" className="fp-tile" disabled={count >= 300} onClick={() => add("wall")}><SkIcon d="M3 5h18v14H3zM3 12h18M9 5v7M15 12v7"/>Wall</button><button type="button" className="fp-tile" disabled={count >= 300} onClick={() => add("door")}><SkIcon d="M5 21V3h14v18M8 21V6l8-2v17M13 13h.01"/>Door</button><button type="button" className="fp-tile" disabled={count >= 300} onClick={() => add("window")}><SkIcon d="M4 4h16v16H4zM12 4v16M4 12h16"/>Window</button></div><p className="mk-note">Select a wall to attach a door or window.</p></MakerGroup>
        <MakerGroup title="Furniture"><div className="sp-palette">{ITEM_KINDS.map(kind => <button type="button" key={kind} className="fp-tile" disabled={count >= 300} onClick={() => add(kind)}><svg className="fp-palette-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="2" fill="none" stroke="currentColor"/><g transform="translate(2 2)" fill="none" stroke="currentColor" strokeWidth="1" dangerouslySetInnerHTML={{ __html: furnitureArt(kind, 20, 20) }}/></svg>{LABELS[kind]}</button>)}</div></MakerGroup>
      </>}
      {!!count && <MakerGroup title="Objects"><MakerField label="Find object" value={query} maxLength={100} onChange={setQuery}/><div className="fp-object-list">{KEYS.flatMap(key => doc[key].map((p, i) => ({ p, i })).filter(({ p }) => label(key, p.id).toLowerCase().includes(query.toLowerCase())).map(({ p, i }) => <button type="button" key={p.id} aria-pressed={selected === p.id} onClick={() => select(p.id)}>{label(key, p.id)} · {i + 1}</button>))}{!KEYS.some(key => doc[key].some(p => label(key, p.id).toLowerCase().includes(query.toLowerCase()))) && <p className="sp-empty">No matching objects.</p>}</div></MakerGroup>}
      {canEdit && collection && <MakerGroup title="Selected object"><ButtonRow grouped className="sp-actions"><Btn icon={SK.plus} disabled={count >= 300} onClick={duplicate}>Duplicate</Btn>{item && <Btn icon={SK.rotate} onClick={() => patchObject({ rotation: (item.rotation + 15) % 360 })}>Rotate</Btn>}</ButtonRow>
        {room && <><MakerField label="Room name" value={room.name} maxLength={80} onChange={name => patchObject({ name })}/>{field("X", "x", room.x)}{field("Y", "y", room.y)}{field("Width", "w", room.w, .1, 200)}{field("Height", "h", room.h, .1, 200)}<p className="mk-note">{decimal(room.w)} × {decimal(room.h)} {doc.unit} · {decimal(room.w * room.h)} {doc.unit}²</p></>}
        {wall && <><PlanNumber key={`${wall.id}-length`} label={`Length (${doc.unit})`} value={Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)} min={.1} max={1000} onChange={length => {
                    const angle = Math.atan2(wall.y2 - wall.y1, wall.x2 - wall.x1), x2 = wall.x1 + Math.cos(angle) * length, y2 = wall.y1 + Math.sin(angle) * length;
                    if (Math.abs(x2) > 500 || Math.abs(y2) > 500) {
                        toast.show("The wall must stay within the plan limits.");
                        return;
                    }
                    patchObject({ x2, y2 });
                }}/>{field("Start X", "x1", wall.x1)}{field("Start Y", "y1", wall.y1)}{field("End X", "x2", wall.x2)}{field("End Y", "y2", wall.y2)}<p className="mk-note">Length {decimal(Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1))} {doc.unit}</p></>}
        {item && <><MakerField label="Label" value={item.label || ""} maxLength={80} placeholder={LABELS[item.kind]} onChange={label => patchObject({ label })}/>
          <MakerChoice label="Kind" value={item.kind} options={ITEM_KINDS.map(value => ({ value, label: LABELS[value] }))} onChange={kind => patchObject({ kind })}/>
          {field("X", "x", item.x)}{field("Y", "y", item.y)}{field("Width", "w", item.w, .1, 50)}{field("Height", "h", item.h, .1, 50)}{field("Rotation", "rotation", item.rotation, 0, 360)}</>}
        {opening && <><MakerChoice label="Wall" value={opening.wall || ""} options={[{ value: "", label: "Freestanding" }, ...doc.walls.map((p, i) => ({ value: p.id, label: `Wall ${i + 1}` }))]} onChange={id => { const w = doc.walls.find(p => p.id === id); patchObject(w ? { wall: id, x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 } : { wall: undefined, x: openingPoint!.x, y: openingPoint!.y, rotation: openingPoint!.angle }); }}/>{openingWall && openingPoint ? <PlanNumber key={`${opening.id}-offset`} label={`From wall start (${doc.unit})`} value={Math.hypot(openingPoint.x - openingWall.x1, openingPoint.y - openingWall.y1)} min={Math.min(opening.w / 2, openingLength / 2)} max={Math.max(openingLength / 2, openingLength - opening.w / 2)} onChange={distance => {
                        if (!openingLength)
                            return;
                        patchObject({ x: openingWall.x1 + distance / openingLength * (openingWall.x2 - openingWall.x1), y: openingWall.y1 + distance / openingLength * (openingWall.y2 - openingWall.y1) });
                    }}/> : <>{field("X", "x", opening.x)}{field("Y", "y", opening.y)}{field("Rotation", "rotation", opening.rotation || 0, 0, 360)}</>}{field("Width", "w", opening.w, .1, 20)}{openingWall && opening.w > openingLength && <p className="sp-warning" role="status">The opening is wider than its wall. Reduce its width or lengthen the wall.</p>}<p className="mk-note">Attached openings project onto their wall. Drag along it to position them.</p></>}
        <Btn icon={SK.trash} onClick={remove}>Remove object</Btn>
      </MakerGroup>}
      <MakerGroup title="Print"><MakerChoice label="Scale" value={printScale} options={[{ value: "25", label: "1:25" }, { value: "50", label: "1:50" }, { value: "100", label: "1:100" }, { value: "200", label: "1:200" }]} onChange={setPrintScale}/><p className="mk-note" role="status">{printLayout.columns} × {printLayout.rows} A4 sheets · {printLayout.count} {printLayout.count === 1 ? "page" : "pages"}{printLayout.count > 64 ? ". Choose a smaller scale; the limit is 64 pages." : ". Print at actual size."}</p></MakerGroup>
    </aside></div>
  </div></MakerFrame>;
}
