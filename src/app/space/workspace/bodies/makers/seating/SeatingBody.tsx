"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { MakerChoice, MakerField, MakerFrame, PaperPreview, downloadBlob, printDocument, safeFileName, useMakerDoc } from "../kit.tsx";
import { isPublicView } from "../../../public/public-mode.ts";
import { ButtonRow, Btn, IconBtn, SK } from "../../studio/Studio.tsx";
import { SwitchRow, useToast } from "../../others/ui.tsx";
import { keepTableInRoom, readSeating, seatPositions, tableExtent, tableSize, type SeatingDoc, type SeatingGuest, type SeatingTable } from "./model.ts";
import { PlanNumber, PlanStage, snap, uid, usePlanHistory } from "./stage.tsx";
import { seatingCsv, seatingDocument, seatingSvg } from "./document.ts";
import { InspectorGroup as MakerGroup } from "../layout-kit/controls.tsx";
import { useDragIntent } from "../../../useDragIntent.ts";
import "./planner.css";
export default function SeatingBody() {
    const maker = useMakerDoc(readSeating), history = usePlanHistory(maker, readSeating), { doc, change } = history, { canEdit } = maker, toast = useToast();
    const [selected, select] = useState(""), [guestId, selectGuest] = useState(""), [shape, setShape] = useState<SeatingTable["shape"]>("round"), [snapping, setSnapping] = useState(true);
    const [name, setName] = useState(""), [group, setGroup] = useState(""), [paste, setPaste] = useState(""), [query, setQuery] = useState(""), [unseatedOnly, setUnseatedOnly] = useState(false);
    const [dragLabel, setDragLabel] = useState<{
        name: string;
        x: number;
        y: number;
    } | null>(null);
    const guestDrag = useRef<{
        id: string;
        x: number;
        y: number;
        moved: boolean;
        touch: boolean;
        pointer: number;
    } | null>(null);
    const dragIntent = useDragIntent();
    useEffect(() => {
        const clear = () => { guestDrag.current = null; setDragLabel(null); };
        const key = (e: KeyboardEvent) => {
            if (e.key === "Escape")
                clear();
        };
        const hidden = () => {
            if (document.hidden)
                clear();
        };
        const another = (e: PointerEvent) => {
            if (guestDrag.current && guestDrag.current.pointer !== e.pointerId)
                clear();
        };
        window.addEventListener("keydown", key);
        window.addEventListener("blur", clear);
        document.addEventListener("visibilitychange", hidden);
        window.addEventListener("pointerdown", another, true);
        return () => { window.removeEventListener("keydown", key); window.removeEventListener("blur", clear); document.removeEventListener("visibilitychange", hidden); window.removeEventListener("pointerdown", another, true); };
    }, []);
    const table = doc.tables.find(t => t.id === selected), guest = doc.guests.find(g => g.id === guestId), grid = doc.room.unit === "m" ? .25 : .5;
    const occupied = useMemo(() => new Map(doc.guests.filter(g => g.table && g.seat).map(g => [`${g.table}:${g.seat}`, g])), [doc.guests]);
    const seats = useMemo(() => doc.tables.flatMap(t => seatPositions(t, doc.room.unit).map(p => ({ ...p, table: t.id }))), [doc.tables, doc.room.unit]);
    const capacity = doc.tables.reduce((n, t) => n + t.seats, 0), unseated = doc.guests.length - occupied.size;
    const outside = doc.tables.filter(t => { const e = tableExtent(t, doc.room.unit); return t.x < e.x || t.y < e.y || t.x + e.x > doc.room.width || t.y + e.y > doc.room.height; }).length;
    function nearestSeat(x: number, y: number, reach: number) {
        if (doc.tables.some(t => { const a = -t.rotation * Math.PI / 180, dx = x - t.x, dy = y - t.y, { w, h } = tableSize(t, doc.room.unit); return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) < w / 2 && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) < h / 2; }))
            return;
        let best: typeof seats[number] | undefined, distance = reach;
        for (const seat of seats) {
            const d = Math.hypot(x - seat.x, y - seat.y);
            if (d < distance) {
                best = seat;
                distance = d;
            }
        }
        return best ? { table: best.table, seat: best.seat } : undefined;
    }
    const patch = (p: Partial<SeatingDoc>) => change(d => ({ ...d, ...p, ...(p.room ? { tables: d.tables.map(t => keepTableInRoom(t, p.room!)) } : {}) }));
    function updateTable(p: Partial<SeatingTable>) {
        if (table)
            change(d => ({ ...d, tables: d.tables.map(t => t.id === table.id ? keepTableInRoom({ ...t, ...p }, d.room) : t) }));
    }
    function updateGuest(p: Partial<SeatingGuest>) {
        if (guest)
            change(d => ({ ...d, guests: d.guests.map(g => g.id === guest.id ? { ...g, ...p } : g) }));
    }
    function moved(d: SeatingDoc, id: string, dx: number, dy: number): SeatingDoc {
        return { ...d, tables: d.tables.map(t => t.id !== id ? t : keepTableInRoom({ ...t, x: snapping ? snap(t.x + dx, grid) : t.x + dx, y: snapping ? snap(t.y + dy, grid) : t.y + dy }, d.room)) };
    }
    function addTable() {
        if (!canEdit || doc.tables.length >= 60)
            return;
        const id = uid(), i = doc.tables.length;
        change(d => ({ ...d, tables: [...d.tables, keepTableInRoom({ id, shape, x: Math.min(d.room.width - 1, 2 + i % 4 * 2.5), y: Math.min(d.room.height - 1, 2 + Math.floor(i / 4) * 2.5), rotation: 0, seats: 8, label: `Table ${i + 1}` }, d.room)] }));
        select(id);
    }
    function addGuests(names: string[]) {
        if (!canEdit)
            return;
        const clean = names.map(n => n.trim().slice(0, 100)).filter(Boolean), available = 400 - doc.guests.length;
        if (!clean.length) {
            toast.show("Enter a guest name or paste one name per line.");
            return;
        }
        if (clean.length > available) {
            toast.show(`Only ${available} more guests fit. Shorten the list before adding it.`);
            return;
        }
        const additions = clean.map(name => ({ id: uid(), name, ...(group.trim() ? { group: group.trim() } : {}) }));
        change(d => ({ ...d, guests: [...d.guests, ...additions] }));
        selectGuest(additions[0].id);
        setName("");
        setPaste("");
    }
    function seatGuest(id: string, tableId: string, seat: number) {
        if (!canEdit)
            return;
        const t = doc.tables.find(t => t.id === tableId);
        if (!t || seat < 1 || seat > t.seats)
            return;
        const previous = doc.guests.find(g => g.id === id), occupant = occupied.get(`${tableId}:${seat}`);
        if (!previous)
            return;
        change(d => ({ ...d, guests: d.guests.map(g => g.id === id ? { ...g, table: tableId, seat } : g.id === occupant?.id ? { ...g, table: previous.table, seat: previous.seat } : g) }));
        if (occupant && occupant.id !== id)
            toast.show(previous.table ? "Guests swapped." : `${occupant.name || "Guest"} is now unseated.`);
    }
    function seatAt(id: string) {
        if (!guest)
            return;
        if (!id) {
            updateGuest({ table: undefined, seat: undefined });
            return;
        }
        const t = doc.tables.find(t => t.id === id);
        if (!t)
            return;
        const seat = Array.from({ length: t.seats }, (_, i) => i + 1).find(n => !doc.guests.some(g => g.id !== guest.id && g.table === id && g.seat === n));
        if (seat === undefined)
            toast.show("That table is full.");
        else
            seatGuest(guest.id, id, seat);
    }
    function unit(next: "m" | "ft") {
        if (next === doc.room.unit)
            return;
        const factor = next === "ft" ? 1 / .3048 : .3048;
        if ([doc.room.width * factor, doc.room.height * factor].some(n => n < 2 || n > 200)) {
            toast.show("The converted room must stay between 2 and 200 units on each side. Keep these units for this room.");
            return;
        }
        change(d => ({ ...d, room: { unit: next, width: d.room.width * factor, height: d.room.height * factor }, tables: d.tables.map(t => ({ ...t, x: t.x * factor, y: t.y * factor })) }));
    }
    const filtered = doc.guests.filter(g => (!unseatedOnly || !g.table) && `${g.name} ${g.group || ""}`.toLowerCase().includes(query.toLowerCase()));
    if (isPublicView())
        return <MakerFrame name="Seating chart" {...maker} preview={<PaperPreview {...seatingDocument(doc, "both")}/>}/>;
    return <MakerFrame name="Seating chart" {...maker} toast={toast} actions={[
            { label: "Export SVG", icon: "download", disabled: maker.loading, onClick: () => downloadBlob(new Blob([seatingSvg(doc)], { type: "image/svg+xml;charset=utf-8" }), safeFileName(doc.title, "svg")) },
            { label: "Export guest CSV", icon: "download", disabled: maker.loading || !doc.guests.length, onClick: () => downloadBlob(new Blob(["\ufeff", seatingCsv(doc)], { type: "text/csv;charset=utf-8" }), safeFileName(doc.title, "csv")) },
            { label: "Print table rosters", icon: "page", disabled: maker.loading, onClick: () => printDocument(seatingDocument(doc, "roster")) },
            { label: "Print plan and guest list", disabled: maker.loading, onClick: () => printDocument(seatingDocument(doc, "both")) },
            { label: "Print plan", disabled: maker.loading, onClick: () => printDocument(seatingDocument(doc, "plan")) },
            { label: "Print alphabetical guest list", disabled: maker.loading, onClick: () => printDocument(seatingDocument(doc, "list")) }
        ]}><div className="sp-planner" data-bar-scroll="full">
    <p className="sp-summary" role="status"><span><strong>{doc.guests.length}</strong> guests</span><span><strong>{unseated}</strong> unseated</span><span><strong>{Math.max(0, capacity - occupied.size)}</strong> free seats</span></p>

    <div className="sp-layout"><div className="sp-canvas stu-stage">
      <PlanStage toolbarStart={canEdit && <><IconBtn icon={SK.undo} label="Undo" disabled={!history.hasUndo} onClick={history.undo}/><IconBtn icon={SK.redo} label="Redo" disabled={!history.hasRedo} onClick={history.redo}/></>} toolbarEnd={canEdit && <Btn tone="primary" icon={SK.plus} disabled={doc.tables.length >= 60} onClick={addTable}>Add table</Btn>} key={doc.room.unit} label="Seating chart stage" unit={doc.room.unit} seatAt={nearestSeat} bounds={{ x: 0, y: 0, w: doc.room.width, h: doc.room.height }} grid={grid} selected={selected} canEdit={canEdit} onSelect={select} onBegin={history.begin} onMove={(id, dx, dy) => history.preview(d => moved(d, id, dx, dy))} onEnd={history.finish} onNudge={(id, dx, dy) => change(d => moved(d, id, dx, dy))} onSeat={(table, seat) => {
            if (guest && canEdit)
                seatGuest(guest.id, table, seat);
            else {
                const occupant = occupied.get(`${table}:${seat}`);
                if (occupant)
                    selectGuest(occupant.id);
                else
                    toast.show(canEdit ? "Select a guest, then choose a seat." : "This seat is empty.");
            }
        }}>
        {(hit, pixel) => <>
          <rect x={0} y={0} width={doc.room.width} height={doc.room.height} fill="none" stroke="var(--ws-muted)" strokeWidth={pixel}/>
          {doc.tables.map(t => { const { w, h } = tableSize(t, doc.room.unit); return <rect key={`hit-${t.id}`} data-plan-id={t.id} transform={`translate(${t.x} ${t.y}) rotate(${t.rotation})`} x={-Math.max(hit, w) / 2} y={-Math.max(hit, h) / 2} width={Math.max(hit, w)} height={Math.max(hit, h)} fill="transparent"/>; })}
          {doc.tables.map(t => {
                const { w, h } = tableSize(t, doc.room.unit);
                return <g key={t.id} data-plan-id={t.id} data-selected={selected === t.id} transform={`translate(${t.x} ${t.y}) rotate(${t.rotation})`}>
            {t.shape === "round" ? <ellipse className="sp-table" rx={w / 2} ry={h / 2} strokeWidth={pixel * (selected === t.id ? 2 : 1)}/> : <rect className="sp-table" x={-w / 2} y={-h / 2} width={w} height={h} rx={.08} strokeWidth={pixel * (selected === t.id ? 2 : 1)}/>}
            <text textAnchor="middle" dominantBaseline="middle" fontSize={Math.min(.2 * (doc.room.unit === "ft" ? 1 / .3048 : 1), w / Math.max(4, Math.min(22, t.label.length)) * 1.5)}>{t.label.length > 22 ? `${t.label.slice(0, 21)}…` : t.label || "Table"}</text><title>{t.label || "Table"}</title>
          </g>;
            })}
          {doc.tables.flatMap(t => seatPositions(t, doc.room.unit).map(p => {
                const g = occupied.get(`${t.id}:${p.seat}`), r = doc.room.unit === "ft" ? .6 : .18;
                return <g key={`${t.id}-${p.seat}`} data-seat-table={t.id} data-seat={p.seat}>
            <title>{g ? `${g.name} · ` : "Empty · "}{t.label} · Seat {p.seat}</title>
            <circle className="sp-seat" data-occupied={!!g} cx={p.x} cy={p.y} r={r} strokeWidth={pixel}/>
            <text className="sp-seat-label" data-occupied={!!g} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" fontSize={r}>{p.seat}</text>
          </g>;
            }))}
        </>}
      </PlanStage>
      {guest && <p className="sp-selection"><strong>{guest.name || "Unnamed guest"}</strong> · {canEdit ? "Choose a seat; an occupied seat swaps guests." : `${doc.tables.find(t => t.id === guest.table)?.label || "Unseated"}${guest.seat ? ` · Seat ${guest.seat}` : ""}`}</p>}
      {outside > 0 && <p className="sp-warning" role="status">{outside} {outside === 1 ? "table extends" : "tables extend"} beyond the room. Enlarge the room or reduce table sizes.</p>}
      {!doc.tables.length && <p className="sp-empty">Add a table to start arranging the room.</p>}
    </div><aside className="sp-inspector" aria-label="Seating chart details">
      {canEdit && <>
        <MakerGroup title="Room"><MakerField label="Title" value={doc.title} maxLength={80} onChange={title => patch({ title })}/>
          <MakerChoice label="Units" value={doc.room.unit} options={[{ value: "m", label: "Meters" }, { value: "ft", label: "Feet" }]} onChange={unit}/>
          <PlanNumber label="Width" value={doc.room.width} min={2} max={200} onChange={width => patch({ room: { ...doc.room, width } })}/>
          <PlanNumber label="Height" value={doc.room.height} min={2} max={200} onChange={height => patch({ room: { ...doc.room, height } })}/>
          <SwitchRow label="Snap to grid" on={snapping} onChange={setSnapping}/>
          <MakerChoice label="New table" value={shape} options={[{ value: "round", label: "Round" }, { value: "rect", label: "Rectangle" }, { value: "long", label: "Long" }]} onChange={setShape}/>
          {!!doc.tables.length && <MakerChoice label="Select table" value={selected} options={[{ value: "", label: "None" }, ...doc.tables.map(t => ({ value: t.id, label: t.label || "Table" }))]} onChange={select}/>}
        </MakerGroup>
        {table && <MakerGroup title="Selected table"><MakerField label="Label" value={table.label} maxLength={80} onChange={label => updateTable({ label })}/>
          <MakerChoice label="Shape" value={table.shape} options={[{ value: "round", label: "Round" }, { value: "rect", label: "Rectangle" }, { value: "long", label: "Long" }]} onChange={shape => updateTable({ shape })}/>
          <PlanNumber label="Seats" value={table.seats} min={2} max={20} onChange={seats => updateTable({ seats: Math.round(seats) })}/>
          <PlanNumber label="Rotation" value={table.rotation} min={0} max={360} onChange={rotation => updateTable({ rotation })}/>
          <PlanNumber label="X" value={table.x} min={0} max={doc.room.width} onChange={x => updateTable({ x })}/><PlanNumber label="Y" value={table.y} min={0} max={doc.room.height} onChange={y => updateTable({ y })}/>
          <ButtonRow grouped className="sp-actions"><Btn icon={SK.plus} disabled={doc.tables.length >= 60} onClick={() => { const id = uid(); change(d => ({ ...d, tables: [...d.tables, keepTableInRoom({ ...table, id, label: `${table.label} copy`.slice(0, 80), x: table.x + grid * 2, y: table.y + grid * 2 }, d.room)] })); select(id); }}>Duplicate</Btn><Btn icon={SK.rotate} onClick={() => updateTable({ rotation: (table.rotation + 15) % 360 })}>Rotate</Btn></ButtonRow>
          <Btn icon={SK.trash} onClick={() => { change(d => ({ ...d, tables: d.tables.filter(t => t.id !== table.id) })); select(""); }}>Remove table</Btn>
          <p className="mk-note">Removing a table or reducing seats leaves affected guests unseated.</p>
        </MakerGroup>}
        <MakerGroup title="Add guests"><MakerField label="Name" value={name} maxLength={100} onChange={setName}/><MakerField label="Group" value={group} maxLength={60} placeholder="Local_22061e5a4297" onChange={setGroup}/>
          <Btn disabled={doc.guests.length >= 400} onClick={() => addGuests([name])}>Add guest</Btn>
          <MakerField label="Paste guest list" value={paste} maxLength={16000} multiline placeholder="One name per line" onChange={setPaste}/>
          <Btn disabled={doc.guests.length >= 400} onClick={() => addGuests(paste.split(/\r?\n/))}>Add pasted names</Btn>
          <p className="mk-note">The group applies to new names.</p>
        </MakerGroup>
      </>}
      <MakerGroup title="Table rosters">{doc.tables.map(t => <details key={t.id} className="sp-roster"><summary>{t.label || "Table"} · {doc.guests.filter(g => g.table === t.id).length}/{t.seats}</summary>{Array.from({ length: t.seats }, (_, i) => <p key={i}>{i + 1} · {occupied.get(`${t.id}:${i + 1}`)?.name || "Empty"}</p>)}</details>)}{!doc.tables.length && <p className="sp-empty">No tables yet.</p>}</MakerGroup><MakerGroup title={`Guests · ${doc.guests.length}`}><MakerField label="Find guest" value={query} maxLength={100} onChange={setQuery}/>
        <SwitchRow label="Unseated only" on={unseatedOnly} onChange={setUnseatedOnly}/><div className="sp-guests">{filtered.map(g => <div key={g.id} className="sp-guest" data-selected={g.id === guestId || undefined}>
          <button type="button" aria-pressed={g.id === guestId} onClick={e => {
                if (dragIntent.consumeClick()) {
                    e.preventDefault();
                    e.stopPropagation();
                }
                else
                    selectGuest(g.id);
            }} onPointerDown={e => {
                if (!canEdit)
                    return;
                const target = e.currentTarget, pointer = e.pointerId, x = e.clientX, y = e.clientY;
                dragIntent.press(e, () => { selectGuest(g.id); guestDrag.current = { id: g.id, x, y, moved: false, touch: e.pointerType !== "mouse", pointer }; target.setPointerCapture(pointer); setDragLabel({ name: g.name, x: x + 12, y: y + 12 }); });
            }} onPointerMove={e => {
                const d = guestDrag.current;
                if (!d || d.pointer !== e.pointerId)
                    return;
                d.moved = true;
                setDragLabel({ name: g.name, x: e.clientX + 12, y: e.clientY + 12 });
            }} onPointerUp={e => {
                const d = guestDrag.current;
                guestDrag.current = null;
                setDragLabel(null);
                if (!d?.moved)
                    return;
                const stage = e.currentTarget.closest(".sp-planner")?.querySelector<SVGSVGElement>(".sp-stage"), matrix = stage?.getScreenCTM(), rect = stage?.getBoundingClientRect();
                if (stage && matrix && rect && e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
                    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(matrix.inverse()), seat = nearestSeat(p.x, p.y, 22 / Math.abs(matrix.a));
                    if (seat) {
                        seatGuest(d.id, seat.table, seat.seat);
                        return;
                    }
                }
                toast.show("Drop on a seat, or use Seat at in guest details.");
            }} onPointerCancel={() => { guestDrag.current = null; setDragLabel(null); }} onLostPointerCapture={() => { guestDrag.current = null; setDragLabel(null); }}>{g.name || "Unnamed guest"}<small>{g.group ? `${g.group} · ` : ""}{doc.tables.find(t => t.id === g.table)?.label || "Unseated"}{g.seat ? ` · Seat ${g.seat}` : ""}</small></button>
        </div>)}{!filtered.length && <p className="sp-empty">{query ? "No matching guests." : unseatedOnly ? "All guests are seated." : "Add guests by name or paste a list."}</p>}</div>
      </MakerGroup>
      {guest && <MakerGroup title="Selected guest">{canEdit ? <>
        <MakerField label="Name" value={guest.name} maxLength={100} onChange={name => updateGuest({ name })}/><MakerField label="Group" value={guest.group || ""} maxLength={60} onChange={group => updateGuest({ group })}/>
        <MakerField label="Note" value={guest.note || ""} maxLength={240} multiline onChange={note => updateGuest({ note })}/>
        <MakerChoice label="Seat at…" value={guest.table || ""} options={[{ value: "", label: "Unseated" }, ...doc.tables.map(t => ({ value: t.id, label: t.label || "Table" }))]} onChange={seatAt}/>
        {guest.table && <MakerChoice label="Seat" value={String(guest.seat)} options={Array.from({ length: doc.tables.find(t => t.id === guest.table)?.seats || 0 }, (_, i) => ({ value: String(i + 1), label: `Seat ${i + 1}${doc.guests.some(g => g.id !== guest.id && g.table === guest.table && g.seat === i + 1) ? " · Swap" : ""}` }))} onChange={seat => seatGuest(guest.id, guest.table!, Number(seat))}/>}
        <Btn onClick={() => { change(d => ({ ...d, guests: d.guests.filter(g => g.id !== guest.id) })); selectGuest(""); }}>Remove guest</Btn>
      </> : <p className="sp-empty">{guest.name}{guest.group ? ` · ${guest.group}` : ""}{guest.note ? ` · ${guest.note}` : ""}</p>}</MakerGroup>}
    </aside></div>
    {dragLabel && <div className="sp-drag-label" style={{ left: dragLabel.x, top: dragLabel.y }}>{dragLabel.name}</div>}
  </div></MakerFrame>;
}
