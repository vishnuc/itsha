"use client";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { COLORS, SIZES, HEADS, FILLS, FONTS, canRotate, isSection, local_2ad1ab77a494, isGeo, isInk, style, type El, type GeoKind, type Head, type Size } from "./doc.ts";
import { union, type Box } from "./geom.ts";
import { boxOf, routeOf, useEditor, type Editor, type State, type Tool, type Camera } from "./editor.ts";
import { Glyph } from "./icons.tsx";
import { swatch } from "./paint.ts";
import { Slider } from "../bodies/studio/Studio.tsx";
import { holdActions } from "../bodies/hold-actions.ts";
import { STARTERS, starter } from "./templates.ts";
import { hasNestedOverlay, positionPanelPopover } from "../panel-popover.ts";
export const GEO_LABEL: Record<GeoKind, string> = { rounded: "Process", rectangle: "Rectangle", pill: "Start / end", diamond: "Decision", ellipse: "Ellipse", parallelogram: "Input / output", database: "Database", hexagon: "Preparation", triangle: "Triangle", document: "Document", subprocess: "Predefined process", manual: "Manual input", trapezoid: "Manual operation", delay: "Delay", display: "Display", offpage: "Off-page link", merge: "Merge", storage: "Internal storage", docs: "Multiple documents", tape: "Punched tape", card: "Card", junction: "Junction", star: "Star", cloud: "Cloud", bubble: "Speech bubble", octagon: "Octagon", cross: "Plus", chevron: "Chevron", blockarrow: "Block arrow" };
const FLOW_SHAPES: GeoKind[] = ["rounded", "pill", "diamond", "parallelogram", "database", "document", "hexagon", "subprocess", "manual", "trapezoid", "delay", "display", "offpage", "merge", "storage", "docs", "tape", "card", "junction"];
const BASIC_SHAPES: GeoKind[] = ["rectangle", "ellipse", "triangle", "star", "cloud", "bubble", "octagon", "cross", "chevron", "blockarrow"];
const CLEAN_FILLS = FILLS.filter(f => f !== "hachure" && f !== "cross") as ("none" | "soft" | "solid")[];
const CLEAN_FONTS = FONTS.filter(f => f !== "hand") as ("sans" | "mono")[];
const cleanFill = (f: string) => f === "hachure" || f === "cross" ? "soft" : f;
const COLOR_LABEL: Record<string, string> = { ink: "Black", gray: "Gray", red: "Red", orange: "Orange", yellow: "Yellow", green: "Green", teal: "Teal", blue: "Blue", violet: "Violet", pink: "Pink" };
const SIZE_LABEL: Record<Size, string> = { s: "Small", m: "Medium", l: "Large", xl: "Extra large" };
const HEAD_ICON: Record<Head, string> = { none: "headNone", arrow: "headArrow", triangle: "headTriangle", dot: "headDot", diamond: "headDiamond", bar: "headBar", circle: "headCircle", crowfoot: "headCrowfoot" };
const HEAD_LABEL: Record<Head, string> = { none: "None", arrow: "Arrow", triangle: "Triangle", dot: "Dot", diamond: "Diamond", bar: "Bar", circle: "Circle", crowfoot: "Crow’s foot" };
function Btn({ icon, label, on, onClick, disabled, children, className = "", menu }: {
    icon?: string;
    label: string;
    on?: boolean;
    onClick: () => void;
    disabled?: boolean;
    children?: ReactNode;
    className?: string;
    menu?: boolean;
}) {
    return <button type="button" className={`cv-btn ${className}`} aria-label={label} title={label} aria-pressed={menu ? undefined : on} aria-expanded={menu ? !!on : undefined} disabled={disabled} onClick={onClick}>
    {icon && <Glyph name={icon}/>}{children}
  </button>;
}
export const PopHost = createContext<HTMLElement | null>(null);
export function Pop({ anchor, onClose, children, label, place = "above" }: {
    anchor: DOMRect | (() => DOMRect | null) | null;
    onClose: () => void;
    children: ReactNode;
    label: string;
    place?: "above" | "below";
}) {
    const ref = useRef<HTMLDivElement>(null), host = useContext(PopHost);
    useLayoutEffect(() => {
        const el = ref.current, a = typeof anchor === "function" ? anchor() : anchor, owner = host ?? el?.parentElement;
        if (!el || !a || !owner)
            return;
        if (!el.matches(":popover-open"))
            el.showPopover();
        const position = () => positionPanelPopover(el, owner, { anchor: a, align: "center", place, gap: 8 });
        position();
        const observer = new ResizeObserver(position);
        observer.observe(el);
        return () => observer.disconnect();
    }, [anchor, place, host]);
    useEffect(() => {
        const dismiss = (e: Event) => {
            if (e.target instanceof Node && ref.current?.contains(e.target))
                return;
            onClose();
        };
        const key = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !e.defaultPrevented && !hasNestedOverlay(ref.current)) {
                e.preventDefault();
                e.stopPropagation();
                ref.current?.hidePopover();
                onClose();
            }
        };
        window.addEventListener("scroll", dismiss, true);
        window.addEventListener("resize", onClose);
        document.addEventListener("keydown", key, true);
        return () => { window.removeEventListener("scroll", dismiss, true); window.removeEventListener("resize", onClose); document.removeEventListener("keydown", key, true); };
    }, [onClose, host]);
    const pop = <div ref={ref} popover="auto" className="cv-pop" data-cv-ui="" role="dialog" aria-label={label} onToggle={event => {
            if (event.newState === "closed" && !ref.current?.matches(":popover-open"))
                onClose();
        }}>{children}</div>;
    return host ? createPortal(pop, host) : pop;
}
function ShapeMenu({ selected, choose, section }: {
    selected?: string;
    choose: (kind: GeoKind) => void;
    section?: () => void;
}) {
    return <div className="cv-grid-menu cv-shape-library">{([["Flowchart", FLOW_SHAPES], ["Basic", BASIC_SHAPES]] as const).map(([label, kinds]) => <div key={label} className="cv-shape-category">
    <small className="cv-menu-h">{label}</small>{kinds.map(k => <button key={k} type="button" className={`cv-menu-tile${selected === k ? " on" : ""}`} onClick={() => choose(k)}><Glyph name={k}/><span>{GEO_LABEL[k]}</span></button>)}
  </div>)}{section && <button type="button" className="cv-menu-tile cv-section-tile" onClick={section}><Glyph name="section"/><span>Section</span></button>}</div>;
}
function ToolButton({ editor, tool, icon, label, on, pick }: {
    editor: Editor;
    tool: Tool;
    icon: string;
    label: string;
    on: boolean;
    pick: () => void;
}) {
    const locked = useEditor(editor, s => s.toolLocked && s.tool === tool), delay = useRef(0), press = useRef<{
        x: number;
        y: number;
        type: string;
    } | null>(null);
    const actions = holdActions(undefined, () => { delay.current = window.setTimeout(() => editor.lockTool(tool), 80); });
    useEffect(() => () => clearTimeout(delay.current), []);
    return <span className="cv-tool" onDoubleClick={e => {
            if (e.detail && press.current?.type === "mouse") {
                e.preventDefault();
                editor.lockTool(tool);
            }
        }} {...actions} onPointerDown={e => { press.current = { x: e.clientX, y: e.clientY, type: e.pointerType }; clearTimeout(delay.current); actions.onPointerDown({ ...e, target: e.currentTarget } as React.PointerEvent<HTMLElement>); }} onPointerUp={e => { clearTimeout(delay.current); actions.onPointerUp(e); }} onPointerCancel={() => { clearTimeout(delay.current); actions.onPointerCancel(); }} onPointerMove={e => {
            actions.onPointerMove(e);
            if (press.current && Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) > 10 && delay.current) {
                clearTimeout(delay.current);
                delay.current = 0;
            }
        }}>
    <Btn icon={icon} label={label} on={on} onClick={pick}/>{locked && <span className="cv-tool-lock"><Glyph name="lock"/></span>}
  </span>;
}
export function Toolbar({ editor, coarse, narrow }: {
    editor: Editor;
    coarse: boolean;
    narrow: boolean;
}) {
    const s = useEditor(editor, x => x), { tool, geo, defaults: d, menu } = s;
    const [anchor, setAnchor] = useState<DOMRect | null>(null);
    const flow = editor.mode === "flow", readonly = !s.canEdit && s.ready;
    if (s.editing && coarse)
        return null;
    const pick = (t: Tool, kind?: GeoKind) => {
        if (!s.ready)
            return;
        if (editor.state.editing)
            editor.finishEditing();
        editor.chooseTool(t, kind);
    };
    const open = (m: State["menu"], e: React.MouseEvent) => { setAnchor(e.currentTarget.getBoundingClientRect()); editor.openMenu(m); };
    const close = () => editor.set({ menu: null });
    const button = (t: Tool, icon: string, label: string, on = tool === t) => <ToolButton key={t} editor={editor} tool={t} icon={icon} label={label} on={on} pick={() => pick(t)}/>;
    const caret = (m: "pan" | "shape", label: string) => <button type="button" className={`cv-caret${menu === m ? " on" : ""}`} data-pop-anchor="" aria-label={label} title={label} aria-expanded={menu === m} onClick={e => open(m, e)}><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3"/></svg></button>;
    const drawingKinds: GeoKind[] = ["rectangle", "ellipse", "diamond", "triangle", "star", "cloud", "bubble", "blockarrow"];
    const shapeTool = tool === "line" || tool === "arrow" || tool === "section" ? tool : "geo", shapeIcon = shapeTool === "geo" ? geo : shapeTool;
    const panTool = tool === "laser" ? "laser" : "hand";
    const inkColor = tool === "highlighter" ? d.highlightColor : d.inkColor;
    return <div className="cv-toolbar" data-cv-ui="" data-alert-above="" role="toolbar" aria-label={flow ? "Flowchart tools" : "Drawing tools"} aria-disabled={!s.ready} inert={!s.ready}>
    {!readonly && button("select", "select", "Select")}
    <span className="cv-split">{button(panTool, panTool, panTool === "laser" ? "Laser pointer" : "Pan")}{caret("pan", "Pan tools")}</span>
    {!readonly && <><span className="cv-sep"/>
      {!flow && <>{button("pen", "pen", "Pen")}{button("highlighter", "highlighter", "Highlighter")}{button("eraser", "eraser", "Eraser")}</>}
      <span className="cv-split">{button(shapeTool, shapeIcon, shapeTool === "geo" ? GEO_LABEL[geo] : shapeTool === "section" ? "Section" : shapeTool === "line" ? "Line" : "Arrow")}{caret("shape", "More shapes")}</span>
      {flow && button("local_c08c6acfff81", "local_c08c6acfff81", "Local_8f0d706fff25")}
      {(flow || !narrow) && <>{button("text", "text", "Text")}{button("sticky", "sticky", "Sticky note")}</>}
      {!flow && <><span className="cv-sep"/><button type="button" className="cv-btn cv-inkdot" data-pop-anchor="" aria-label="Color and size" title="Color and size" aria-expanded={menu === "ink"} onClick={e => open("ink", e)}><span style={{ background: swatch(inkColor, tool === "highlighter" ? "highlight" : "ink"), width: 12, height: 12 }}/></button></>}
    </>}
    {menu === "pan" && <Pop anchor={anchor} label="Pan tools" onClose={close}><div className="cv-menu cv-list">{(["hand", "laser"] as const).map(t => <button key={t} type="button" onClick={() => pick(t)}><Glyph name={t}/><span>{t === "hand" ? "Pan" : "Laser pointer"}</span>{tool === t && <Glyph name="check"/>}</button>)}</div></Pop>}
    {menu === "shape" && !readonly && <Pop anchor={anchor} label="Shapes" onClose={close}>{flow
                ? <ShapeMenu selected={tool === "geo" ? geo : undefined} choose={k => pick("geo", k)} section={() => pick("section")}/>
                : <div className="cv-grid-menu">{drawingKinds.map(k => <button key={k} type="button" className={`cv-menu-tile${tool === "geo" && geo === k ? " on" : ""}`} onClick={() => pick("geo", k)}><Glyph name={k}/><span>{GEO_LABEL[k]}</span></button>)}
        {(["line", "arrow", "section", ...(narrow ? ["text", "sticky"] : [])] as Tool[]).map(t => <button key={t} type="button" className="cv-menu-tile" onClick={() => pick(t)}><Glyph name={t}/><span>{t === "sticky" ? "Sticky note" : t[0].toUpperCase() + t.slice(1)}</span></button>)}</div>}</Pop>}
    {menu === "ink" && <Pop anchor={anchor} label="Color and size" onClose={close}><InkMenu editor={editor} tool={tool === "highlighter" ? "highlighter" : "pen"}/></Pop>}
  </div>;
}
function InkMenu({ editor, tool }: {
    editor: Editor;
    tool: "pen" | "highlighter";
}) {
    const d = useEditor(editor, s => s.defaults);
    const hl = tool === "highlighter", color = hl ? d.highlightColor : d.inkColor, size = hl ? d.highlightSize : d.inkSize;
    const set = (patch: Partial<typeof d>) => editor.set({ defaults: { ...editor.state.defaults, ...patch } });
    return <div className="cv-menu">
    <Swatches value={color} kind={hl ? "highlight" : "ink"} onPick={c => set(hl ? { highlightColor: c } : { inkColor: c })}/>
    <div className="cv-seg" role="group" aria-label="Size">
      {SIZES.map(s => <button key={s} type="button" className={size === s ? "on" : ""} aria-label={SIZE_LABEL[s]} title={SIZE_LABEL[s]} onClick={() => set(hl ? { highlightSize: s } : { inkSize: s })}>
        <span className="cv-size-dot" style={{ width: { s: 5, m: 8, l: 11, xl: 15 }[s], height: { s: 5, m: 8, l: 11, xl: 15 }[s] }}/></button>)}
    </div>
  </div>;
}
function Swatches({ value, onPick, kind = "shape" }: {
    value: string;
    onPick: (c: string) => void;
    kind?: "shape" | "sticky" | "ink" | "highlight";
}) {
    return <div className="cv-swatches" role="group" aria-label="Color">
    {COLORS.map(c => <button key={c} type="button" className={`cv-swatch${value === c ? " on" : ""}`} aria-label={COLOR_LABEL[c]} title={COLOR_LABEL[c]} aria-pressed={value === c} onClick={() => onPick(c)}>
      <span style={{ background: swatch(c, kind) }}/></button>)}
  </div>;
}
export function ContextBar({ editor, coarse }: {
    editor: Editor;
    coarse: boolean;
}) {
    const s = useEditor(editor, (x: State) => x);
    const [anchor, setAnchor] = useState<DOMRect | null>(null);
    const bar = useRef<HTMLDivElement>(null), more = useRef<HTMLButtonElement>(null);
    const [pos, setPos] = useState<{
        left: number;
        top: number;
    } | null>(null);
    const sel = s.selection.map(id => s.doc.elements.find(e => e.id === id)).filter((e): e is El => !!e);
    const box = union(sel.map(e => boxOf(s.doc, e)));
    const c = s.camera;
    const visible = s.canEdit && s.ready && sel.length > 0 && !s.gesture && !s.editing && s.tool === "select" && !!box;
    useLayoutEffect(() => {
        if (!visible || !box || !bar.current) {
            setPos(null);
            return;
        }
        const host = bar.current.offsetParent as HTMLElement | null;
        if (!host)
            return;
        const W = host.clientWidth, w = bar.current.offsetWidth, h = bar.current.offsetHeight;
        const route = sel.length === 1 && local_2ad1ab77a494(sel[0]) ? routeOf(s.doc, sel[0]) : null, mid = route?.label;
        const ys = route && sel[0].via?.length ? route.pts.map(p => p.y) : null, dips = !!(ys && mid && 2 * mid.y > Math.min(...ys) + Math.max(...ys));
        const x = ((mid?.x ?? box.x + box.w / 2) + c.x) * c.z, top = ((mid ? mid.y - 14 : box.y - (sel.length === 1 && isSection(sel[0]) ? 36 : 0)) + c.y) * c.z, bottom = ((mid ? mid.y + 14 : box.y + box.h) + c.y) * c.z;
        const gap = coarse ? 18 : 12, quickRoom = editor.mode === "draw" && sel.every(e => canRotate(e) && !e.locked) ? (coarse ? 40 : 32) : editor.mode === "flow" && sel.length === 1 && !sel[0].rotation && (isGeo(sel[0]) || sel[0].kind === "sticky") ? (coarse ? 36 : 28) : 0;
        const room = host.clientHeight - h - (editor.size.w < 520 ? 120 : 70), below = bottom + gap + quickRoom;
        let y = dips && below <= room ? below : top - h - gap - quickRoom;
        if (y < 8)
            y = Math.min(room, below);
        const left = Math.max(8, Math.min(W - w - 8, x - w / 2));
        if (route) {
            const ends = [sel[0].from, sel[0].to].flatMap(id => { const e = id ? s.doc.elements.find(x => x.id === id) : undefined; return e ? [boxOf(s.doc, e)] : []; });
            const on = (b: Box) => ({ l: (b.x + c.x) * c.z, t: (b.y + c.y) * c.z, r: (b.x + b.w + c.x) * c.z, b: (b.y + b.h + c.y) * c.z });
            const both = union(ends);
            if (both && ends.some(b => { const q = on(b); return left < q.r && left + w > q.l && y < q.b && y + h > q.t; })) {
                const q = on(both), above = q.t - h - gap, under = q.b + gap;
                if (above >= 8)
                    y = above;
                else if (under <= room)
                    y = under;
            }
        }
        setPos({ left, top: Math.max(8, y) });
    }, [visible, box?.x, box?.y, box?.w, box?.h, c.x, c.y, c.z, coarse, sel.length, sel.map(e => `${e.kind}:${!!e.locked}`).join(",")]);
    if (!visible || !box)
        return null;
    const first = sel[0], st = style(first);
    const all = (f: (e: El) => boolean) => sel.every(f);
    const geo = all(isGeo), edge = all(local_2ad1ab77a494), ink = all(isInk), text = all(e => e.kind === "text"), stickies = all(e => e.kind === "sticky");
    const section = sel.length === 1 && isSection(first);
    const labelled = all(e => isGeo(e) || e.kind === "sticky" || e.kind === "text" || local_2ad1ab77a494(e));
    const locked = sel.some(e => e.locked);
    const open = (m: State["menu"], e: React.MouseEvent) => { setAnchor((e.currentTarget as HTMLElement).getBoundingClientRect()); editor.openMenu(m); };
    const close = () => editor.set({ menu: null });
    return <div ref={bar} className="cv-context" data-cv-ui="" role="toolbar" aria-label="Selection" style={pos ?? { visibility: "hidden" }}>
    {locked ? <Btn icon="lock" label="Unlock" onClick={() => editor.lock(false)}/> : <>
      {geo && <button type="button" className="cv-btn" data-pop-anchor="" aria-label="Shape" title="Shape" aria-expanded={s.menu === "kind"} onClick={e => open("kind", e)}><Glyph name={isGeo(first) ? first.kind : "rounded"}/></button>}
      {edge && <button type="button" className="cv-btn" data-pop-anchor="" aria-label="Line type" title="Line type" aria-expanded={s.menu === "route"} onClick={e => open("route", e)}><Glyph name={st.route}/></button>}
      {edge && <button type="button" className="cv-btn" data-pop-anchor="" aria-label="Arrowheads" title="Arrowheads" aria-expanded={s.menu === "heads"} onClick={e => open("heads", e)}><Glyph name={HEAD_ICON[st.end]}/></button>}
      {(geo || edge) && <button type="button" className="cv-btn" data-pop-anchor="" aria-label="Border style" title="Border style" aria-expanded={s.menu === "line"} onClick={e => open("line", e)}><Glyph name={first.dash ?? "solid"}/></button>}
      {edge && sel.length === 1 && <Btn icon="edit" label={first.text ? "Local_e5166a3d7681" : "Local_166d122e8b27"} onClick={() => editor.set({ editing: first.id })}/>}
      {first.kind !== "image" && <button type="button" className="cv-btn cv-colorbtn" data-pop-anchor="" aria-label="Color" title="Color" aria-expanded={s.menu === "color"} onClick={e => open("color", e)}>
        <span style={{ background: swatch(st.color, stickies ? "sticky" : ink && first.kind === "highlighter" ? "highlight" : "shape") }}/></button>}
      {section && <Btn icon="edit" label="Rename" onClick={() => editor.set({ editing: first.id })}/>}
      {!section && <button type="button" className="cv-btn" data-pop-anchor="" aria-label="Style" title="Style" aria-expanded={s.menu === "style"} onClick={e => open("style", e)}><Glyph name="style"/></button>}
      {(labelled || ink) && <button type="button" className="cv-btn cv-sizebtn" data-pop-anchor="" aria-label={ink ? "Stroke size" : "Text size"} title={ink ? "Stroke size" : "Text size"} aria-expanded={s.menu === "size"} onClick={e => open("size", e)}>
        <span>{ink ? SIZES.indexOf(st.weight) + 1 : st.size.toUpperCase()}</span></button>}
      {text && <Btn icon={st.align === "l" ? "alignL" : st.align === "r" ? "alignR" : "alignC"} label="Alignment" onClick={() => editor.restyle({ align: st.align === "l" ? "c" : st.align === "c" ? "r" : "l" })}/>}
      {sel.length > 1 && !edge && <button type="button" className="cv-btn" data-pop-anchor="" aria-label="Arrange" title="Arrange" aria-expanded={s.menu === "arrange"} onClick={e => open("arrange", e)}><Glyph name="arrange"/></button>}
      {!section && <Btn icon="trash" label="Delete" onClick={() => editor.deleteSelection()}/>}
    </>}
    <button ref={more} type="button" className="cv-btn cv-context-more" data-pop-anchor="" aria-label="More actions" title="More actions" aria-expanded={s.menu === "more"} onClick={e => open("more", e)}><Glyph name="more"/></button>
    
    {s.menu === "kind" && <Pop anchor={anchor} label="Shape" onClose={close}><ShapeMenu selected={first.kind} choose={k => { editor.swapKind(k); close(); }} section={() => { close(); editor.addSection(); }}/></Pop>}
    {s.menu === "style" && <Pop anchor={anchor} label="Style" onClose={close}><StyleMenu editor={editor} selection={sel}/></Pop>}
    {s.menu === "color" && <Pop anchor={anchor} label="Color" onClose={close}><div className="cv-menu">
      <Swatches value={st.color} kind={stickies ? "sticky" : ink && first.kind === "highlighter" ? "highlight" : "shape"} onPick={c => editor.restyle({ color: c })}/>
      {geo && <div className="cv-seg cv-fill-options" role="group" aria-label="Fill">{CLEAN_FILLS.map(f => <button key={f} type="button" className={cleanFill(st.fill) === f ? "on" : ""} onClick={() => editor.restyle({ fill: f })}><Glyph name={{ none: "fillNone", soft: "fillSoft", solid: "fillSolid" }[f]}/><span>{{ none: "Outline", soft: "Soft", solid: "Solid" }[f]}</span></button>)}</div>}
    </div></Pop>}
    {s.menu === "size" && <Pop anchor={anchor} label="Size" onClose={close}><div className="cv-menu"><div className="cv-seg" role="group" aria-label="Size">
      {SIZES.map(z => <button key={z} type="button" className={(ink ? st.weight : st.size) === z ? "on" : ""} aria-label={SIZE_LABEL[z]} title={SIZE_LABEL[z]} onClick={() => editor.restyle(ink ? { weight: z } : { size: z })}>{z.toUpperCase()}</button>)}
    </div>{labelled && <div className="cv-seg" role="group" aria-label="Style"><button type="button" className={first.bold ? "on" : ""} onClick={() => editor.restyle({ bold: first.bold ? undefined : true })}><Glyph name="bold"/> Bold</button></div>}{labelled && <><small className="cv-menu-h">Font</small><div className="cv-seg cv-font-options" role="group" aria-label="Font">{CLEAN_FONTS.map(f => <button key={f} type="button" className={(st.font === "mono" ? "mono" : "sans") === f ? "on" : ""} onClick={() => editor.restyle({ font: f === "sans" ? undefined : f })}><Glyph name={f === "sans" ? "fontSans" : "fontMono"}/><span>{f === "sans" ? "Sans" : "Code"}</span></button>)}</div></>}</div></Pop>}
    {s.menu === "route" && <Pop anchor={anchor} label="Line type" onClose={close}><div className="cv-menu"><div className="cv-list">
      {(["elbow", "straight", "curve"] as const).map(r => <button key={r} type="button" className={st.route === r ? "on" : ""} onClick={() => { editor.restyle({ route: r }); close(); }}><Glyph name={r} className="menu-ic"/><span>{r === "elbow" ? "Elbow" : r === "straight" ? "Straight" : "Curved"}</span>{st.route === r && <Glyph name="check"/>}</button>)}
    </div></div></Pop>}
    {s.menu === "heads" && <Pop anchor={anchor} label="Arrowheads" onClose={close}><div className="cv-menu">
      <small className="cv-menu-h">Start</small>
      <div className="cv-seg cv-head-options" role="group" aria-label="Start">{HEADS.map(h => <button key={h} type="button" className={st.start === h ? "on" : ""} aria-label={`Start: ${HEAD_LABEL[h]}`} title={HEAD_LABEL[h]} onClick={() => editor.restyle({ start: h })}><span className="flip"><Glyph name={HEAD_ICON[h]}/></span></button>)}</div>
      <small className="cv-menu-h">End</small>
      <div className="cv-seg cv-head-options" role="group" aria-label="End">{HEADS.map(h => <button key={h} type="button" className={st.end === h ? "on" : ""} aria-label={`End: ${HEAD_LABEL[h]}`} title={HEAD_LABEL[h]} onClick={() => editor.restyle({ end: h })}><Glyph name={HEAD_ICON[h]}/></button>)}</div>
    </div></Pop>}
    {s.menu === "line" && <Pop anchor={anchor} label="Line style" onClose={close}><div className="cv-menu">
      <div className="cv-seg" role="group" aria-label="Pattern">{([undefined, "dashed", "dotted"] as const).map(d => <button key={d ?? "solid"} type="button" className={first.dash === d ? "on" : ""} aria-label={d ?? "Solid"} title={d ? d[0].toUpperCase() + d.slice(1) : "Solid"} onClick={() => editor.restyle({ dash: d })}><Glyph name={d ?? "solid"}/></button>)}</div>
      <div className="cv-seg" role="group" aria-label="Thickness">{SIZES.map(z => <button key={z} type="button" className={st.weight === z ? "on" : ""} aria-label={SIZE_LABEL[z]} title={SIZE_LABEL[z]} onClick={() => editor.restyle({ weight: z })}><span className="cv-line-w" style={{ height: { s: 1.5, m: 2, l: 3, xl: 4.5 }[z] }}/></button>)}</div>
    </div></Pop>}
    {s.menu === "arrange" && <Pop anchor={anchor} label="Arrange" onClose={close}><div className="cv-menu"><div className="cv-list">
      {editor.mode === "flow" && <><button type="button" onClick={() => { close(); editor.tidy("down"); }}><Glyph name="tidyDown" className="menu-ic"/><span>Tidy up, top to bottom</span></button>
        <button type="button" onClick={() => { close(); editor.tidy("right"); }}><Glyph name="tidyRight" className="menu-ic"/><span>Tidy up, left to right</span></button><hr /></>}
      {([["left", "Align left", "objLeft"], ["center", "Align centers", "objCentre"], ["right", "Align right", "objRight"], ["top", "Align top", "objTop"], ["middle", "Align middles", "objMiddle"], ["bottom", "Align bottom", "objBottom"], ["h", "Distribute across", "spreadAcross"], ["v", "Distribute down", "spreadDown"]] as const).map(([m, label, icon]) => <button key={m} type="button" onClick={() => { editor.align(m); }}><Glyph name={icon} className="menu-ic"/><span>{label}</span></button>)}
    </div></div></Pop>}
    {s.menu === "more" && <Pop anchor={anchor ?? (() => more.current?.getBoundingClientRect() ?? null)} label="More actions" onClose={close}><div className="cv-menu"><div className="cv-list">
      {labelled && sel.length === 1 && !locked && <button type="button" onClick={() => { close(); editor.set({ editing: first.id }); }}><Glyph name="edit" className="menu-ic"/><span>{section ? "Rename" : first.text ? "Edit text" : "Add text"}</span></button>}
      <button type="button" onClick={() => { close(); editor.duplicateSelection(); }}><Glyph name="duplicate" className="menu-ic"/><span>Duplicate</span></button>
      {!section && <><button type="button" onClick={() => { close(); editor.copy(); editor.notice("Copied"); }}><Glyph name="copy" className="menu-ic"/><span>Copy</span></button>
      <button type="button" onClick={() => { close(); editor.copyStyle(); }}><Glyph name="copyStyle" className="menu-ic"/><span>Copy style</span></button>
      <button type="button" onClick={() => { close(); editor.pasteStyle(); }}><Glyph name="pasteStyle" className="menu-ic"/><span>Paste style</span></button>
      <button type="button" onClick={() => { close(); editor.order(true); }}><Glyph name="front" className="menu-ic"/><span>Bring to front</span></button>
      <button type="button" onClick={() => { close(); editor.orderStep(true); }}><Glyph name="forward" className="menu-ic"/><span>Bring forward</span></button>
      <button type="button" onClick={() => { close(); editor.orderStep(false); }}><Glyph name="backward" className="menu-ic"/><span>Send backward</span></button>
      <button type="button" onClick={() => { close(); editor.order(false); }}><Glyph name="back" className="menu-ic"/><span>Send to back</span></button>
      {sel.length > 1 && <button type="button" onClick={() => { close(); editor.group(!sel.every(e => e.group && e.group === first.group)); }}><Glyph name="grid" className="menu-ic"/><span>{sel.every(e => e.group && e.group === first.group) ? "Ungroup" : "Group"}</span></button>}
      <button type="button" onClick={() => { close(); editor.addSection(); }}><Glyph name="section" className="menu-ic"/><span>Add section</span></button>
      {edge && sel.some(e => e.via?.length) && <button type="button" onClick={() => { close(); editor.straighten(); }}><Glyph name="straighten" className="menu-ic"/><span>Straighten</span></button>}</>}
      <button type="button" onClick={() => { close(); editor.lock(!locked); }}><Glyph name={locked ? "unlock" : "lock"} className="menu-ic"/><span>{locked ? "Unlock" : "Lock"}</span></button>
      <button type="button" className="danger" disabled={locked} onClick={() => { close(); editor.deleteSelection(); }}><Glyph name="trash" className="menu-ic"/><span>Delete</span></button>
    </div></div></Pop>}
  </div>;
}
function StyleMenu({ editor, selection }: {
    editor: Editor;
    selection: El[];
}) {
    const sliding = useRef(false), first = selection[0];
    useEffect(() => {
        const up = () => {
            if (sliding.current) {
                sliding.current = false;
                editor.commit();
            }
        };
        const cancel = () => {
            if (sliding.current) {
                sliding.current = false;
                editor.cancel();
            }
        };
        window.addEventListener("pointerup", up);
        window.addEventListener("pointercancel", cancel);
        return () => { window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", cancel); up(); };
    }, [editor]);
    const finish = () => {
        if (sliding.current) {
            sliding.current = false;
            editor.commit();
        }
    };
    return <div className="cv-menu stu cv-style-menu">
    <div onPointerDownCapture={() => { sliding.current = true; editor.begin(false); }} onPointerUpCapture={finish} onPointerCancelCapture={() => { sliding.current = false; editor.cancel(); }}>
      <Slider label="Opacity" min={10} max={100} value={Math.max(10, Math.min(100, Math.round((first.opacity ?? 1) * 100)))} format={v => `${v}%`} onChange={v => editor.restyle({ opacity: v === 100 ? undefined : v / 100 }, sliding.current)}/>
    </div>
  </div>;
}
export function ShapePicker({ editor }: {
    editor: Editor;
}) {
    const picker = useEditor(editor, s => s.picker), camera = useEditor(editor, s => s.camera);
    if (!picker)
        return null;
    const x = (picker.at.x + camera.x) * camera.z, y = (picker.at.y + camera.y) * camera.z;
    const choose = (k: GeoKind | "sticky") => { const p = picker; editor.set({ picker: null, preview: null }); editor.quickCreate(p.from.id, p.from.side, k, p.at); };
    const r = editor.viewport?.getBoundingClientRect();
    return <Pop anchor={new DOMRect(x + (r?.left ?? 0), y + (r?.top ?? 0), 0, 0)} label="Add a shape here" place="below" onClose={() => editor.set({ picker: null, preview: null })}>
    <div className="cv-grid-menu compact">
      {(["rounded", "rectangle", "diamond", "ellipse", "parallelogram", "database"] as GeoKind[]).map(k => <button key={k} type="button" className="cv-menu-tile" aria-label={GEO_LABEL[k]} title={GEO_LABEL[k]} onClick={() => choose(k)}><Glyph name={k}/></button>)}
      <button type="button" className="cv-menu-tile" aria-label="Sticky note" title="Sticky note" onClick={() => choose("sticky")}><Glyph name="sticky"/></button>
    </div>
  </Pop>;
}
export function Zoom({ editor, compact, coarse }: {
    editor: Editor;
    compact: boolean;
    coarse?: boolean;
}) {
    const z = useEditor(editor, s => s.camera.z), menu = useEditor(editor, s => s.menu), sel = useEditor(editor, s => s.selection.length);
    const typing = useEditor(editor, s => !!s.editing);
    const [anchor, setAnchor] = useState<DOMRect | null>(null);
    if (typing && coarse)
        return null;
    return <div className="cv-zoom" data-cv-ui="">
    {!compact && <Btn icon="minus" label="Zoom out" onClick={() => editor.zoomStep(-1)}/>}
    <button type="button" className="cv-zoom-pct" data-pop-anchor="" aria-label="Zoom options" title="Zoom options" aria-expanded={menu === "zoom"} onClick={e => { setAnchor(e.currentTarget.getBoundingClientRect()); editor.openMenu("zoom"); }}>{Math.round(z * 100)}%</button>
    {!compact && <Btn icon="plus" label="Zoom in" onClick={() => editor.zoomStep(1)}/>}
    {menu === "zoom" && <Pop anchor={anchor} label="Zoom" onClose={() => editor.set({ menu: null })}><div className="cv-menu"><div className="cv-list">
      <button type="button" onClick={() => { editor.set({ menu: null }); editor.fit(null, 2); }}><Glyph name="fit" className="menu-ic"/><span>Zoom to fit</span></button>
      <button type="button" onClick={() => { editor.set({ menu: null }); editor.zoomAt(1, editor.size.w / 2, editor.size.h / 2); }}><Glyph name="zoomIn" className="menu-ic"/><span>Zoom to 100%</span></button>
      <button type="button" disabled={!sel} onClick={() => { editor.set({ menu: null }); editor.fit(union(editor.selected().map(e => boxOf(editor.doc, e))), 2); }}><Glyph name="select" className="menu-ic"/><span>Zoom to selection</span></button>
    </div></div></Pop>}
  </div>;
}
export function Empty({ editor }: {
    editor: Editor;
}) {
    const empty = useEditor(editor, s => s.doc.elements.length === 0), canEdit = useEditor(editor, s => s.canEdit), tool = useEditor(editor, s => s.tool), gesture = useEditor(editor, s => s.gesture);
    const ready = useEditor(editor, s => s.ready);
    if (!empty || gesture || !ready)
        return null;
    if (!canEdit)
        return <div className="cv-empty"><p>Nothing here yet.</p></div>;
    if (editor.mode === "draw")
        return <div className="cv-empty quiet"><strong>Start drawing</strong><p>{tool === "pen" ? "Draw, then hold to straighten a line or shape." : "Choose a tool below."}</p></div>;
    if (tool !== "select" && tool !== "hand" && tool !== "laser")
        return <div className="cv-empty quiet"><strong>Map out your idea</strong><p>Click or drag on the canvas to place it.</p></div>;
    const addFirst = () => { const c = editor.toWorld(editor.size.w / 2, editor.size.h / 2); const n = editor.newShape("rounded", c); editor.add([n], { edit: n.id }); };
    return <div className="cv-empty cv-has-starters">
    <strong>Map out your idea</strong>
    <p>Add a shape, then use its blue dots to grow the flow.</p>
    <div className="cv-empty-actions" data-cv-ui="">
      <button type="button" className="cv-primary" onClick={addFirst}><Glyph name="plus"/>Add a shape</button>
    </div>
    <div className="cv-starters" data-cv-ui="" role="group" aria-label="Starters">
      {STARTERS.map(t => <button key={t.id} type="button" onClick={() => { editor.add(starter(t.id, editor.toWorld(editor.size.w / 2, editor.size.h / 2)), { select: false }); requestAnimationFrame(() => editor.fit(null, 1)); }}>
        <Glyph name={t.icon}/><span>{t.name}</span></button>)}
    </div>
  </div>;
}
export function BackToContent({ editor }: {
    editor: Editor;
}) {
    const lost = useEditor(editor, s => {
        if (!s.doc.elements.length || s.gesture)
            return false;
        const c = s.camera, view = { x: -c.x, y: -c.y, w: editor.size.w / c.z, h: editor.size.h / c.z };
        const b = union(s.doc.elements.filter(e => !e.hidden).map(e => boxOf(s.doc, e)));
        return !!b && (b.x > view.x + view.w || b.x + b.w < view.x || b.y > view.y + view.h || b.y + b.h < view.y);
    });
    if (!lost)
        return null;
    return <button type="button" className="cv-back" data-cv-ui="" onClick={() => editor.fit(null, 1)}><Glyph name="fit"/>Back to content</button>;
}
export function Toast({ editor }: {
    editor: Editor;
}) {
    const toast = useEditor(editor, s => s.toast);
    useEffect(() => {
        if (!toast)
            return;
        const t = setTimeout(() => editor.set({ toast: null }), 3600);
        return () => clearTimeout(t);
    }, [toast, editor]);
    return toast ? <div className="cv-toast" role="status" data-cv-ui="">{toast}</div> : null;
}
export type { Camera, Box };
