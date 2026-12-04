import { useRef, useSyncExternalStore } from "react";
import { CANVAS_MAX_BYTES, CANVAS_MAX_OBJECTS, COLORS, FILLS, HEADS, SIZES, canRotate, canSketch, isSection, bytes, defaults, duplicate, emptyDoc, hasLabel, local_2ad1ab77a494, isGeo, isInk, make, remove, sanitize, style, type FontFace, type Background, type Doc, type El, type Fill, type GeoKind, type Head, type Kind, type Point, type Route as RouteKind, type Side, type Size } from "./doc.ts";
import { LABEL_PX, TEXT_PX, boundsOf, center, ends, hit, route, union, overlaps, sectionContents, sectionHit, type Box, type Guide, type Route } from "./geom.ts";
import { flowNode, tidy, type Direction } from "./tidy.ts";
import { autoSized, baseSize, fitted, swapped, textWidth } from "./text.ts";
export type Mode = "flow" | "draw";
type Step = {
    doc: Doc;
    selection: string[];
};
export type Tool = "laser" | "section" | "select" | "hand" | "geo" | "local_c08c6acfff81" | "text" | "sticky" | "pen" | "highlighter" | "eraser" | "line" | "arrow";
export type Camera = {
    x: number;
    y: number;
    z: number;
};
export type Defaults = {
    sketch: 0 | 1 | 2;
    font: FontFace;
    color: string;
    fill: Fill;
    size: Size;
    weight: Size;
    route: RouteKind;
    end: Head;
    inkColor: string;
    inkSize: Size;
    highlightColor: string;
    highlightSize: Size;
};
export type Picker = {
    at: Point;
    from: {
        id: string;
        side: Side;
    };
};
export type State = {
    doc: Doc;
    selection: string[];
    tool: Tool;
    geo: GeoKind;
    camera: Camera;
    canEdit: boolean;
    ready: boolean;
    editing: string | null;
    hover: string | null;
    marquee: Box | null;
    lasso: Point[] | null;
    guides: Guide[];
    preview: {
        from?: {
            id: string;
            side?: Side;
        };
        a?: Point;
        b: Point;
        to?: {
            id: string;
            side?: Side;
        };
    } | null;
    picker: Picker | null;
    erasing: string[];
    menu: "more" | "shape" | "kind" | "color" | "size" | "route" | "heads" | "line" | "arrange" | "zoom" | "ink" | "bg" | "options" | "pan" | "style" | null;
    toolLocked: boolean;
    defaults: Defaults;
    penMode: boolean;
    toast: string | null;
    gesture: boolean;
};
const CLEAN_FILLS: readonly Fill[] = FILLS.filter(f => f !== "hachure" && f !== "cross");
export const ZOOM_MIN = 0.1, ZOOM_MAX = 8;
export const ZOOM_STEPS = [0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8];
export const NODE = { w: 120, h: 60 }, STICKY = 180, GAP = 80;
const IDS = new WeakMap<Doc, Map<string, El>>(), ROUTES = new WeakMap<El, {
    a?: El;
    b?: El;
    r: Route;
}>();
export function byId(doc: Doc) {
    let m = IDS.get(doc);
    if (!m) {
        m = new Map(doc.elements.map(e => [e.id, e]));
        IDS.set(doc, m);
    }
    return m;
}
export function routeOf(doc: Doc, e: El): Route {
    const m = byId(doc), a = e.from ? m.get(e.from) : undefined, b = e.to ? m.get(e.to) : undefined;
    const hit = ROUTES.get(e);
    if (hit && hit.a === a && hit.b === b)
        return hit.r;
    const r = route(e, m);
    ROUTES.set(e, { a, b, r });
    return r;
}
export const boxOf = (doc: Doc, e: El): Box => boundsOf(e, byId(doc));
export class Editor {
    state: State;
    readonly mode: Mode;
    private listeners = new Set<() => void>();
    private past: Step[] = [];
    private future: Step[] = [];
    private frame = 0;
    private pending: Partial<State> | null = null;
    private before: {
        doc: Doc;
        selection: string[];
    } | null = null;
    clipboard: El[] = [];
    styleClipboard: Partial<El> | null = null;
    laserPoints: (Point & {
        t: number;
        move?: boolean;
    })[] = [];
    laserReleasedAt = 0;
    laserActive = false;
    private laserListeners = new Set<() => void>();
    private flowCreation: {
        source: string;
        side: Side;
        last: string;
    } | null = null;
    subscribeLaser = (fn: () => void) => { this.laserListeners.add(fn); return () => { this.laserListeners.delete(fn); }; };
    laserPoint(p: Point) {
        const start = !this.laserActive;
        this.laserActive = true;
        this.laserPoints.push({ ...p, t: performance.now(), ...(start ? { move: true } : {}) });
        this.laserPoints = this.laserPoints.filter(q => performance.now() - q.t < 1100).slice(-256);
        for (const fn of this.laserListeners)
            fn();
    }
    endLaser() {
        this.laserActive = false;
        this.laserReleasedAt = performance.now();
        for (const fn of this.laserListeners)
            fn();
    }
    chooseTool(tool: Tool, geo?: GeoKind) { this.flowCreation = null; this.set({ tool, ...(geo ? { geo } : {}), toolLocked: tool === this.state.tool && (!geo || geo === this.state.geo) ? this.state.toolLocked : false, selection: tool === "select" ? this.state.selection : [], menu: null, hover: null }); }
    lockTool(tool: Tool) { this.chooseTool(tool); this.set({ toolLocked: true }); }
    afterUse(): Tool { return this.state.toolLocked || this.keepsTool() ? this.state.tool : "select"; }
    keepsTool(tool: Tool = this.state.tool): boolean { return tool === "pen" || tool === "highlighter" || tool === "eraser"; }
    doneWithTool() { this.chooseTool("select"); this.set({ toolLocked: false }); }
    private endEdit: (() => void) | undefined;
    registerEdit(fn: (() => void) | undefined) { this.endEdit = fn; }
    finishEditing() {
        if (this.endEdit)
            this.endEdit();
        else if (this.state.editing)
            this.set({ editing: null });
    }
    seed: string | undefined;
    caretEnd = false;
    focusRoot: (() => void) | undefined;
    onCommit: (doc: Doc) => void = () => { };
    onCamera: (c: Camera) => void = () => { };
    size = { w: 800, h: 600 };
    viewport: HTMLElement | undefined;
    framed = false;
    centred = false;
    touched = false;
    constructor(mode: Mode, doc: Doc | undefined, defaults: Partial<Defaults> = {}) {
        this.mode = mode;
        const colour = (value: unknown, fallback: string) => typeof value === "string" && ((COLORS as readonly string[]).includes(value) || /^#[0-9a-f]{6}$/i.test(value)) ? value : fallback;
        const size = (value: unknown): Size => (SIZES as readonly unknown[]).includes(value) ? value as Size : "m";
        this.state = {
            doc: doc ?? emptyDoc(mode === "flow" ? "Untitled flowchart" : "Untitled drawing", mode === "flow" ? "dots" : "none"),
            selection: [], tool: mode === "flow" ? "select" : "pen", geo: "rounded", camera: { x: 0, y: 0, z: 1 }, canEdit: true, ready: true,
            editing: null, hover: null, marquee: null, lasso: null, guides: [], preview: null, picker: null, erasing: [], menu: null,
            defaults: { sketch: 0, font: defaults.font === "mono" ? "mono" : "sans", color: colour(defaults.color, "blue"), fill: CLEAN_FILLS.includes(defaults.fill!) ? defaults.fill! : "soft", size: size(defaults.size), weight: size(defaults.weight),
                route: defaults.route === "straight" || defaults.route === "curve" ? defaults.route : "elbow", end: (HEADS as readonly unknown[]).includes(defaults.end) ? defaults.end! : "arrow",
                inkColor: colour(defaults.inkColor, "ink"), inkSize: size(defaults.inkSize), highlightColor: colour(defaults.highlightColor, "yellow"), highlightSize: size(defaults.highlightSize) },
            toolLocked: false, penMode: false, toast: null, gesture: false,
        };
    }
    subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
    getState = () => this.state;
    private emit() {
        for (const fn of this.listeners)
            fn();
    }
    set(patch: Partial<State>) {
        if (this.pending) {
            patch = { ...this.pending, ...patch };
            this.pending = null;
            if (this.frame) {
                cancelAnimationFrame(this.frame);
                this.frame = 0;
            }
        }
        if (patch.tool && patch.tool !== this.state.tool && !("toolLocked" in patch))
            patch.toolLocked = false;
        this.state = { ...this.state, ...patch };
        if ("camera" in patch)
            this.onCamera(this.state.camera);
        this.emit();
    }
    queue(patch: Partial<State>) {
        this.pending = { ...this.pending, ...patch };
        if (!this.frame)
            this.frame = requestAnimationFrame(() => {
                this.frame = 0;
                const p = this.pending;
                this.pending = null;
                if (p)
                    this.set(p);
            });
    }
    flush() {
        if (this.pending)
            this.set({});
    }
    dispose() {
        if (this.frame)
            cancelAnimationFrame(this.frame);
        this.listeners.clear();
        this.laserListeners.clear();
        this.laserPoints = [];
    }
    bind(parts: {
        onCamera?: (c: Camera) => void;
        focusRoot?: () => void;
        viewport?: HTMLElement;
    }) {
        if (parts.onCamera) {
            this.onCamera = parts.onCamera;
            this.onCamera(this.state.camera);
        }
        if (parts.focusRoot)
            this.focusRoot = parts.focusRoot;
        if (parts.viewport)
            this.viewport = parts.viewport;
    }
    unbind() { this.onCamera = () => { }; }
    setCommitHandler(fn: (doc: Doc) => void) { this.onCommit = fn; }
    editWith(id: string, first: string) { this.seed = first; this.set({ editing: id }); }
    measured(w: number, h: number) {
        const before = this.size, seen = this.framed && this.inView();
        this.size = { w, h };
        if (this.framed) {
            if (w === before.w || before.w <= 1 || this.state.editing || this.state.gesture)
                return;
            const c = this.state.camera;
            this.camera({ ...c, x: c.x + (w - before.w) / 2 / c.z });
            if (seen && !this.inView())
                this.fit(null, 1);
            return;
        }
        if (this.state.doc.elements.length) {
            this.fit(null, 1);
            this.framed = true;
        }
        else if (!this.centred) {
            this.camera({ x: w / 2, y: h / 2, z: 1 });
            this.centred = true;
        }
    }
    reframe() {
        const v = this.viewport, w = v?.clientWidth ?? 0, h = v?.clientHeight ?? 0;
        if (w && h)
            this.size = { w, h };
        if (!this.state.doc.elements.length || this.size.w <= 1)
            return;
        this.fit(null, 1);
        this.framed = true;
    }
    toWorld(sx: number, sy: number): Point { const c = this.state.camera; return { x: sx / c.z - c.x, y: sy / c.z - c.y }; }
    toScreen(p: Point): Point { const c = this.state.camera; return { x: (p.x + c.x) * c.z, y: (p.y + c.y) * c.z }; }
    camera(c: Camera, queued = false) {
        const next = { ...c, z: Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, c.z)) };
        if (queued)
            this.queue({ camera: next });
        else
            this.set({ camera: next });
    }
    zoomAt(z: number, sx: number, sy: number, queued = false) {
        const c = this.pending?.camera ?? this.state.camera, z2 = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
        this.camera({ x: c.x + sx / z2 - sx / c.z, y: c.y + sy / z2 - sy / c.z, z: z2 }, queued);
    }
    pan(dx: number, dy: number, queued = true) { const c = this.pending?.camera ?? this.state.camera; this.camera({ ...c, x: c.x + dx / c.z, y: c.y + dy / c.z }, queued); }
    zoomStep(dir: 1 | -1) {
        const z = this.state.camera.z, next = dir > 0 ? ZOOM_STEPS.find(s => s > z + 0.001) ?? ZOOM_MAX : [...ZOOM_STEPS].reverse().find(s => s < z - 0.001) ?? ZOOM_MIN;
        this.zoomAt(next, this.size.w / 2, this.size.h / 2);
    }
    fit(box?: Box | null, max = 1) {
        const b = box ?? this.contentBox();
        if (!b) {
            this.camera({ x: this.size.w / 2, y: this.size.h / 2, z: 1 });
            return;
        }
        const pad = this.size.w < 480 ? 28 : 56, below = this.size.w < 520 ? 112 : 60, h = this.size.h - below;
        const zw = (this.size.w - pad * 2) / Math.max(b.w, 1), zh = (h - pad * 2) / Math.max(b.h, 1);
        const z = Math.min(max, Math.max(ZOOM_MIN, Math.min(zw, zh)));
        if (this.size.w < 520 && z < 0.6 && Math.max(zw, zh) > z) {
            const z2 = Math.min(max, 1, Math.max(0.6, Math.min(Math.max(zw, zh), 1))), tall = zh < zw;
            this.camera(tall ? { x: this.size.w / 2 / z2 - (b.x + b.w / 2), y: pad / z2 - b.y, z: z2 } : { x: pad / z2 - b.x, y: h / 2 / z2 - (b.y + b.h / 2), z: z2 });
            return;
        }
        this.camera({ x: this.size.w / 2 / z - (b.x + b.w / 2), y: h / 2 / z - (b.y + b.h / 2), z });
    }
    inView(): boolean {
        const b = this.contentBox(), c = this.state.camera;
        if (!b)
            return false;
        const view = { x: -c.x, y: -c.y, w: this.size.w / c.z, h: this.size.h / c.z };
        return !(b.x > view.x + view.w || b.x + b.w < view.x || b.y > view.y + view.h || b.y + b.h < view.y);
    }
    contentBox(): Box | null { const d = this.state.doc; return union(d.elements.filter(e => !e.hidden).map(e => boxOf(d, e))); }
    get doc() { return this.state.doc; }
    el(id: string | null | undefined) { return id ? byId(this.state.doc).get(id) : undefined; }
    selected(): El[] { const m = byId(this.state.doc); return this.state.selection.map(id => m.get(id)).filter((e): e is El => !!e); }
    topAt(p: Point, tolPx = 4, filter?: (e: El) => boolean): El | undefined {
        const doc = this.state.doc, m = byId(doc), tol = tolPx / this.state.camera.z;
        const ordered = [...doc.elements.filter(isSection), ...doc.elements.filter(e => !isSection(e))];
        for (let i = ordered.length - 1; i >= 0; i--) {
            const e = ordered[i];
            if (e.hidden || (filter && !filter(e)))
                continue;
            if (isSection(e) ? sectionHit(e, p, 6 / this.state.camera.z, textWidth(e.text || "Section", 14, true, e.font)) : local_2ad1ab77a494(e) ? hitRoute(doc, e, p, tol) : hit(e, p, tol, m))
                return e;
        }
    }
    withGroup(e: El): string[] { return e.group ? this.state.doc.elements.filter(x => x.group === e.group && !x.hidden).map(x => x.id) : [e.id]; }
    baseDoc(): Doc { return this.before?.doc ?? this.state.doc; }
    pendingCamera(): Camera | undefined { return this.pending?.camera; }
    begin(flag = true) {
        if (!this.before)
            this.before = { doc: this.state.doc, selection: this.state.selection };
        if (flag && !this.state.gesture)
            this.set({ gesture: true });
    }
    preview(doc: Doc, extra: Partial<State> = {}) { this.queue({ doc, ...extra }); }
    cancel() {
        this.flush();
        if (this.state.editing) {
            this.set({ gesture: false, marquee: null, lasso: null, guides: [], preview: null, erasing: [] });
            return;
        }
        const b = this.before;
        this.before = null;
        this.set({ ...(b ? { doc: b.doc, selection: b.selection } : {}), gesture: false, marquee: null, lasso: null, guides: [], preview: null, erasing: [] });
    }
    commit(doc?: Doc, extra: Partial<State> = {}): boolean {
        this.flush();
        doc ??= this.state.doc;
        const start = this.before?.doc ?? this.state.doc, startSelection = this.before?.selection ?? this.state.selection;
        this.before = null;
        const base = { gesture: false, marquee: null, lasso: null, guides: [], preview: null, erasing: [], ...extra };
        if (!this.state.canEdit || !this.state.ready) {
            this.set({ doc: start, ...base });
            return false;
        }
        let clean = doc === start ? start : sanitize(doc);
        if (!clean) {
            const full = doc.elements.length > CANVAS_MAX_OBJECTS || bytes(doc) > CANVAS_MAX_BYTES;
            this.set({ doc: start, ...base, toast: full ? `This canvas is full (up to ${CANVAS_MAX_OBJECTS} objects). Remove something or export a copy first.` : "That change could not be applied." });
            return false;
        }
        if (JSON.stringify(clean) === JSON.stringify(start)) {
            this.set({ doc: start, ...base });
            return false;
        }
        const original = byId(doc), previous = byId(start);
        clean = { ...clean, elements: clean.elements.map(e => {
                const old = previous.get(e.id);
                return old && original.get(e.id) === old ? old : e;
            }) };
        this.past.push({ doc: start, selection: startSelection });
        if (this.past.length > 200)
            this.past.shift();
        this.future = [];
        this.framed = true;
        const committed = clean;
        this.set({ doc: committed, ...base, selection: (extra.selection ?? this.state.selection).filter(id => byId(committed).has(id)) });
        this.onCommit(committed);
        return true;
    }
    openMenu(menu: State["menu"]) { this.set({ menu: this.state.menu === menu ? null : menu, picker: null, preview: null }); }
    canUndo() { return this.past.length > 0; }
    canRedo() { return this.future.length > 0; }
    undo(redo = false) {
        if (!this.state.canEdit || !this.state.ready || this.state.editing)
            return;
        if (this.state.gesture)
            this.cancel();
        const from = redo ? this.future : this.past, to = redo ? this.past : this.future;
        const target = from.pop();
        if (!target)
            return;
        to.push({ doc: this.state.doc, selection: this.state.selection });
        const m = byId(target.doc);
        this.set({ doc: target.doc, selection: target.selection.filter(id => m.has(id)), editing: null, picker: null, menu: null });
        this.onCommit(target.doc);
    }
    replace(doc: Doc) {
        this.before = null;
        this.past = [];
        this.future = [];
        const m = byId(doc);
        if (!this.framed && !this.touched && doc.elements.length && this.size.w > 1) {
            this.state = { ...this.state, doc };
            this.fit(null, 1);
            this.framed = true;
        }
        this.set({ doc, selection: this.state.selection.filter(id => m.has(id)), editing: this.state.editing && m.has(this.state.editing) ? this.state.editing : null, gesture: false, preview: null, marquee: null, lasso: null, guides: [], erasing: [] });
    }
    private put(elements: El[], select = true, edit?: string): boolean {
        const doc = { ...this.state.doc, elements: [...this.state.doc.elements, ...elements] };
        return this.commit(doc, { ...(select ? { selection: elements.filter(e => !local_2ad1ab77a494(e) || elements.length === 1).map(e => e.id) } : {}), ...(edit ? { editing: edit } : {}), tool: this.afterUse() });
    }
    add(elements: El[], opts: {
        select?: boolean;
        edit?: string;
    } = {}) { return this.put(elements, opts.select ?? true, opts.edit); }
    newShape(kind: Kind, at: Point, box?: Box): El {
        const d = this.state.defaults, sticky = kind === "sticky", text = kind === "text";
        const w = box?.w ?? (kind === "section" ? 480 : sticky ? STICKY : text ? 240 : kind === "diamond" ? 140 : NODE.w), h = box?.h ?? (kind === "section" ? 320 : sticky ? STICKY : text ? Math.ceil((text ? TEXT_PX : LABEL_PX)[d.size] * 1.5) : kind === "diamond" ? 90 : NODE.h);
        const base: Partial<El> = { x: box?.x ?? at.x - w / 2, y: box?.y ?? at.y - h / 2, w, h };
        if (isGeo({ kind }))
            Object.assign(base, this.mode === "draw" ? { color: d.inkColor, fill: "none", weight: d.inkSize === "xl" ? "l" : d.inkSize, size: d.size } : { color: d.color, fill: d.fill, size: d.size });
        if (sticky)
            Object.assign(base, { color: d.color === "blue" ? "yellow" : d.color, size: d.size });
        if (text)
            Object.assign(base, { color: "ink", size: d.size });
        if (hasLabel({ kind }))
            base.font = d.font === "mono" ? "mono" : undefined;
        if (kind === "section")
            Object.assign(base, { color: "gray", text: "Section" });
        return make(kind, base);
    }
    patch(ids: string[], change: Partial<El> | ((e: El) => Partial<El>), force = false) {
        const set = new Set(ids);
        const doc = { ...this.state.doc, elements: this.state.doc.elements.map(e => set.has(e.id) && (!e.locked || force) ? { ...e, ...(typeof change === "function" ? change(e) : change) } : e) };
        return this.commit(doc);
    }
    restyle(change: Partial<Pick<El, "color" | "fill" | "size" | "weight" | "dash" | "route" | "start" | "end" | "align" | "bold" | "sketch" | "font" | "opacity">>, transient = false) {
        const d = this.state.defaults, next: Partial<Defaults> = {};
        change = { ...change };
        delete change.sketch;
        if ("font" in change && change.font === "hand")
            change.font = undefined;
        if (change.fill === "hachure" || change.fill === "cross")
            change.fill = "soft";
        const sel = this.selected();
        const inky = sel.length ? sel.every(isInk) : this.state.tool === "pen" || this.state.tool === "highlighter";
        const highlighter = sel.length ? sel.every(e => e.kind === "highlighter") : this.state.tool === "highlighter";
        if (change.color)
            Object.assign(next, inky ? (highlighter ? { highlightColor: change.color } : { inkColor: change.color }) : { color: change.color });
        if (change.weight && inky)
            Object.assign(next, highlighter ? { highlightSize: change.weight } : { inkSize: change.weight });
        if (change.fill)
            next.fill = change.fill;
        if (change.size)
            next.size = change.size;
        if (change.weight && !inky)
            next.weight = change.weight;
        if (change.route)
            next.route = change.route;
        if (change.end)
            next.end = change.end;
        if ("font" in change)
            next.font = change.font ?? "sans";
        if (Object.keys(next).length)
            this.set({ defaults: { ...d, ...next } });
        const restyle = (e: El): Partial<El> => {
            const out: Partial<El> = {};
            for (const [k, v] of Object.entries(change) as [
                keyof El,
                never
            ][]) {
                if ((k === "route" || k === "start" || k === "end") && !local_2ad1ab77a494(e))
                    continue;
                if (k === "fill" && !isGeo(e))
                    continue;
                if (k === "font" && !hasLabel(e))
                    continue;
                if ((k === "weight" || k === "dash") && !canSketch(e) && !isInk(e))
                    continue;
                if (isSection(e) && !["color", "font", "opacity"].includes(k))
                    continue;
                if ((k === "size" || k === "align" || k === "bold") && !hasLabel(e))
                    continue;
                (out as Record<string, unknown>)[k] = v;
            }
            if (out.route === "elbow")
                out.via = undefined;
            if (out.opacity === 1)
                out.opacity = undefined;
            return fitted({ ...e, ...out });
        };
        if (sel.length) {
            if (transient) {
                this.begin(false);
                const ids = new Set(sel.filter(e => !e.locked).map(e => e.id));
                this.preview({ ...this.doc, elements: this.doc.elements.map(e => ids.has(e.id) ? { ...e, ...restyle(e) } : e) });
            }
            else
                this.patch(sel.map(e => e.id), restyle);
        }
    }
    copyStyle() {
        const e = this.selected()[0];
        if (!e)
            return;
        const st = style(e);
        this.styleClipboard = { color: st.color, fill: st.fill, size: st.size, weight: st.weight, align: st.align, dash: e.dash, font: st.font === "mono" ? "mono" : undefined, bold: e.bold, opacity: e.opacity ?? 1, route: st.route, start: st.start, end: st.end };
        try {
            localStorage.setItem("itsha-canvas-style", JSON.stringify(this.styleClipboard));
        }
        catch { }
        this.notice("Style copied");
    }
    pasteStyle() {
        let saved = this.styleClipboard;
        if (!saved)
            try {
                saved = JSON.parse(localStorage.getItem("itsha-canvas-style") || "null");
            }
            catch { }
        if (!saved || typeof saved !== "object")
            return;
        const out: Partial<El> = {};
        for (const k of ["color", "fill", "size", "weight", "dash", "font", "bold", "align", "opacity", "route", "start", "end"] as const)
            (out as Record<string, unknown>)[k] = saved[k];
        this.restyle(out);
    }
    movingElements(sel: El[], doc = this.doc): El[] {
        const ids = new Set(sel.map(e => e.id));
        for (const e of sel)
            if (isSection(e))
                for (const id of sectionContents(doc, e))
                    ids.add(id);
        const visited = new Set<string>();
        let nested: El | undefined;
        while ((nested = doc.elements.find(e => ids.has(e.id) && isSection(e) && !visited.has(e.id)))) {
            visited.add(nested.id);
            for (const id of sectionContents(doc, nested))
                ids.add(id);
        }
        for (const e of doc.elements)
            if (local_2ad1ab77a494(e) && e.from && e.to && ids.has(e.from) && ids.has(e.to))
                ids.add(e.id);
        return doc.elements.filter(e => ids.has(e.id));
    }
    addSection() {
        const sel = this.selected().filter(e => !e.hidden), b = union(sel.map(e => boxOf(this.doc, e)));
        if (!b)
            return;
        const section = this.newShape("section", center(b), { x: b.x - 40, y: b.y - 40, w: b.w + 80, h: b.h + 80 });
        this.add([section], { edit: section.id });
    }
    straighten() { this.patch(this.selected().filter(local_2ad1ab77a494).map(e => e.id), { via: undefined }); }
    rotateSelection(degrees: number, pivot: Point, shift = false) {
        const start = this.baseDoc(), ids = new Set(this.state.selection), single = ids.size === 1;
        const rad = degrees * Math.PI / 180;
        this.preview({ ...start, elements: start.elements.map(e => {
                if (!ids.has(e.id) || e.locked || !canRotate(e))
                    return e;
                let angle = (e.rotation ?? 0) + degrees;
                if (shift)
                    angle = Math.round(angle / 15) * 15;
                else if (Math.abs(angle - Math.round(angle / 90) * 90) <= 2)
                    angle = Math.round(angle / 90) * 90;
                const delta = single ? rad : (shift ? Math.round(degrees / 15) * 15 : Math.abs(degrees - Math.round(degrees / 90) * 90) <= 2 ? Math.round(degrees / 90) * 90 : degrees) * Math.PI / 180;
                if (!single)
                    angle = (e.rotation ?? 0) + delta * 180 / Math.PI;
                const c = center(e), x = c.x - pivot.x, y = c.y - pivot.y;
                return { ...e, x: single ? e.x : pivot.x + x * Math.cos(delta) - y * Math.sin(delta) - e.w / 2, y: single ? e.y : pivot.y + x * Math.sin(delta) + y * Math.cos(delta) - e.h / 2, rotation: normalAngle(angle) || undefined };
            }) });
    }
    waypoint(id: string, index: number, p: Point, insert = false) {
        const start = this.baseDoc(), el = byId(start).get(id);
        if (!el || el.locked || !local_2ad1ab77a494(el) || style(el).route === "elbow")
            return;
        const via = [...(el.via ?? [])];
        if (insert && via.length >= 32)
            return;
        via.splice(index * 2, insert ? 0 : 2, p.x, p.y);
        this.preview({ ...start, elements: start.elements.map(e => e.id === id ? { ...e, via } : e) });
    }
    removeWaypoint(id: string, index: number) {
        const el = this.el(id);
        if (!el)
            return;
        const via = [...(el.via ?? [])];
        via.splice(index * 2, 2);
        this.preview({ ...this.doc, elements: this.doc.elements.map(e => e.id === id ? { ...e, via: via.length ? via : undefined } : e) });
    }
    orderStep(forward: boolean, only?: string[]) {
        const ids = new Set((only ? this.doc.elements.filter(e => only.includes(e.id)) : this.selected()).filter(e => !e.locked).map(e => e.id));
        if (!ids.size)
            return;
        const elements = [...this.doc.elements], moving = elements.filter(e => ids.has(e.id));
        const indices = elements.flatMap((e, i) => ids.has(e.id) ? [i] : []), edge = forward ? Math.max(...indices) : Math.min(...indices);
        let target = edge + (forward ? 1 : -1);
        if (target < 0 || target >= elements.length)
            return;
        for (let i = target; i >= 0 && i < elements.length; i += forward ? 1 : -1) {
            if (!ids.has(elements[i].id) && moving.some(e => overlaps(boxOf(this.doc, e), boxOf(this.doc, elements[i])))) {
                target = i;
                break;
            }
        }
        const anchor = elements[target], rest = elements.filter(e => !ids.has(e.id)), at = rest.indexOf(anchor);
        if (at < 0)
            return;
        rest.splice(at + (forward ? 1 : 0), 0, ...moving);
        this.commit({ ...this.doc, elements: rest });
    }
    keyboardCreate(side: Side) {
        const sel = this.selected();
        if (sel.length !== 1 || sel[0].locked || !(isGeo(sel[0]) || sel[0].kind === "sticky"))
            return;
        const prev = this.flowCreation, selected = sel[0];
        const source = prev && prev.side === side && (prev.last === selected.id || prev.source === selected.id) ? prev.source : selected.id;
        this.quickCreate(source, side);
        const last = this.state.selection[0];
        if (last)
            this.flowCreation = { source, side, last };
    }
    selectLinked(side: Side) {
        const sel = this.selected();
        if (sel.length !== 1)
            return;
        const src = sel[0], c = center(src), candidates = new Set<string>();
        for (const e of this.doc.elements)
            if (local_2ad1ab77a494(e)) {
                if (e.from === src.id && e.to)
                    candidates.add(e.to);
                if (e.to === src.id && e.from)
                    candidates.add(e.from);
            }
        const horizontal = side === "l" || side === "r", dir = side === "l" || side === "t" ? -1 : 1;
        const nodes = this.doc.elements.filter(e => candidates.has(e.id) && !e.hidden && !isSection(e)).map(e => { const p = center(e), main = (horizontal ? p.x - c.x : p.y - c.y) * dir, cross = Math.abs(horizontal ? p.y - c.y : p.x - c.x); return { e, main, cross }; }).filter(n => n.main > 0 && n.main >= n.cross).sort((a, b) => a.cross / a.main - b.cross / b.main || a.main - b.main);
        if (nodes[0]) {
            this.set({ selection: [nodes[0].e.id] });
            this.reveal(boxOf(this.doc, nodes[0].e));
        }
        this.flowCreation = null;
    }
    swapKind(kind: GeoKind) {
        const ids = this.selected().filter(isGeo).map(e => e.id);
        if (ids.length)
            this.patch(ids, e => swapped(e, kind, this.roomBeside(e, swapped(e, kind).h)));
    }
    private roomBeside(e: El, h: number): number {
        const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
        let half = Infinity;
        for (const o of this.doc.elements) {
            if (o.id === e.id || local_2ad1ab77a494(o) || isSection(o) || o.hidden)
                continue;
            const b = boxOf(this.doc, o);
            if (b.y >= cy + h / 2 || b.y + b.h <= cy - h / 2 || (b.x < cx && b.x + b.w > cx))
                continue;
            half = Math.min(half, b.x >= cx ? b.x - cx - 16 : cx - (b.x + b.w) - 16);
        }
        return half * 2;
    }
    deleteSelection() {
        const ids = this.selected().filter(e => !e.locked).map(e => e.id);
        if (!ids.length)
            return;
        this.commit(remove(this.state.doc, ids), { selection: [], editing: null });
    }
    endPoint = (e: El, which: "a" | "b"): [
        number,
        number
    ] => { const r = routeOf(this.state.doc, e); const p = which === "a" ? r.start : r.end; return [p.x, p.y]; };
    duplicateSelection(offset = 24) {
        const sel = this.movingElements(this.selected());
        if (!sel.length)
            return;
        const copies = duplicate(sel, offset, offset, this.endPoint), roots = new Set(this.state.selection);
        this.commit({ ...this.doc, elements: [...this.doc.elements, ...copies] }, { selection: copies.filter((e, i) => roots.has(sel[i].id) && (!local_2ad1ab77a494(e) || roots.size === 1)).map(e => e.id), tool: this.afterUse() });
    }
    local_f7aec28ffb0e(sel: El[]): El[] {
        const ids = new Set(sel.map(e => e.id));
        const extra = this.state.doc.elements.filter(e => local_2ad1ab77a494(e) && !ids.has(e.id) && e.from && e.to && ids.has(e.from) && ids.has(e.to));
        return [...sel, ...extra];
    }
    copy(cut = false) {
        const sel = this.movingElements(this.selected());
        if (!sel.length)
            return false;
        this.clipboard = duplicate(sel, 0, 0, this.endPoint);
        const text = JSON.stringify({ itshaCanvas: 2, elements: this.clipboard });
        try {
            localStorage.setItem("itsha-canvas-clipboard", text);
        }
        catch { }
        void navigator.clipboard?.writeText(text).catch(() => { });
        if (cut)
            this.deleteSelection();
        return true;
    }
    paste(elements: El[] = this.clipboard, at?: Point) {
        if (!elements.length)
            return;
        const b = union(elements.map(e => boxOf({ ...this.state.doc, elements }, e)));
        const dx = at && b ? at.x - (b.x + b.w / 2) : 24, dy = at && b ? at.y - (b.y + b.h / 2) : 24;
        const copies = duplicate(elements, dx, dy, (e, w) => { const r = route(e, new Map(elements.map(x => [x.id, x]))); const p = w === "a" ? r.start : r.end; return [p.x, p.y]; });
        this.add(copies);
    }
    selectAll() { this.set({ selection: this.state.doc.elements.filter(e => !e.hidden && !e.locked).map(e => e.id), tool: "select" }); }
    order(front: boolean) {
        const ids = new Set(this.selected().filter(e => !e.locked).map(e => e.id));
        if (!ids.size)
            return;
        const rest = this.state.doc.elements.filter(e => !ids.has(e.id)), moved = this.state.doc.elements.filter(e => ids.has(e.id));
        this.commit({ ...this.state.doc, elements: front ? [...rest, ...moved] : [...moved, ...rest] });
    }
    lock(on: boolean) { this.patch(this.state.selection, { locked: on ? true : undefined }, true); }
    group(on: boolean) {
        const ids = this.selected().filter(e => !isSection(e)).map(e => e.id);
        if (on && ids.length < 2)
            return;
        const g = on ? crypto.randomUUID().replace(/-/g, "").slice(0, 16) : undefined;
        this.patch(ids, { group: g });
    }
    nudge(dx: number, dy: number) {
        const ids = new Set(this.movingElements(this.selected().filter(e => !e.locked)).map(e => e.id));
        if (!ids.size)
            return;
        this.commit(translated(this.doc, ids, dx, dy));
    }
    stepOrder(id: string, forward: boolean) { this.orderStep(forward, [id]); }
    align(mode: "left" | "center" | "right" | "top" | "middle" | "bottom" | "h" | "v") {
        const sel = this.selected().filter(e => !e.locked && !local_2ad1ab77a494(e));
        if (sel.length < 2)
            return;
        const b = union(sel.map(e => ({ x: e.x, y: e.y, w: e.w, h: e.h })))!, pos = new Map<string, Point>();
        if (mode === "h" || mode === "v") {
            const h = mode === "h", sorted = [...sel].sort((a, c) => h ? a.x - c.x : a.y - c.y);
            const total = sorted.reduce((n, e) => n + (h ? e.w : e.h), 0), gap = ((h ? b.w : b.h) - total) / (sorted.length - 1);
            let cursor = h ? b.x : b.y;
            for (const e of sorted) {
                pos.set(e.id, h ? { x: cursor, y: e.y } : { x: e.x, y: cursor });
                cursor += (h ? e.w : e.h) + gap;
            }
        }
        else
            for (const e of sel)
                pos.set(e.id, {
                    x: mode === "left" ? b.x : mode === "center" ? b.x + (b.w - e.w) / 2 : mode === "right" ? b.x + b.w - e.w : e.x,
                    y: mode === "top" ? b.y : mode === "middle" ? b.y + (b.h - e.h) / 2 : mode === "bottom" ? b.y + b.h - e.h : e.y
                });
        this.commit({ ...this.state.doc, elements: this.state.doc.elements.map(e => pos.has(e.id) ? { ...e, ...pos.get(e.id)! } : e) });
    }
    tidy(dir: Direction) {
        const sel = this.selected().filter(flowNode).map(e => e.id), whole = sel.length < 2;
        const next = tidy(this.state.doc, whole ? null : sel, dir);
        if (!next) {
            this.notice("Tidy up needs at least two shapes.");
            return;
        }
        if (this.commit(next) && whole)
            requestAnimationFrame(() => this.fit(null, 1));
    }
    setTitle(title: string) { this.commit({ ...this.state.doc, title: title.slice(0, 100) || this.state.doc.title }); }
    setBackground(bg: Background) { this.commit({ ...this.state.doc, bg }); }
    clear() {
        if (this.state.doc.elements.length)
            this.commit({ ...this.state.doc, elements: [] }, { selection: [], editing: null });
    }
    setText(id: string, text: string, h?: number) {
        const e = this.el(id);
        if (!e)
            return;
        this.commit({ ...this.state.doc, elements: this.state.doc.elements.map(x => x.id === id ? { ...x, text: text || undefined, ...(h && h > x.h ? { h } : {}) } : x) }, { editing: null });
    }
    slotFor(src: El, side: Side, w: number, h: number): Box {
        const c = center(src), horizontal = side === "l" || side === "r", dir = side === "r" || side === "b" ? 1 : -1;
        const base: Box = horizontal
            ? { x: dir > 0 ? src.x + src.w + GAP : src.x - GAP - w, y: c.y - h / 2, w, h }
            : { x: c.x - w / 2, y: dir > 0 ? src.y + src.h + GAP : src.y - GAP - h, w, h };
        const others = this.state.doc.elements.filter(e => !local_2ad1ab77a494(e) && !isSection(e) && !e.hidden && e.id !== src.id).map(e => boxOf(this.state.doc, e));
        const free = (b: Box) => !others.some(o => o.x < b.x + b.w + 16 && b.x < o.x + o.w + 16 && o.y < b.y + b.h + 16 && b.y < o.y + o.h + 16);
        const step = (horizontal ? h : w) + 40;
        for (let i = 0; i <= others.length * 2 + 2; i++) {
            const k = i === 0 ? 0 : Math.ceil(i / 2) * (i % 2 ? 1 : -1);
            const b = horizontal ? { ...base, y: base.y + k * step } : { ...base, x: base.x + k * step };
            if (free(b))
                return b;
        }
        return base;
    }
    quickCreate(srcId: string, side: Side, kind?: GeoKind | "sticky", at?: Point) {
        const src = this.el(srcId);
        if (!src || local_2ad1ab77a494(src) || isSection(src))
            return;
        const k: Kind = kind ?? (isGeo(src) || src.kind === "sticky" ? src.kind : "rounded");
        const fresh = isGeo(src) && autoSized(src) ? baseSize(src.kind) : null;
        const w = kind && kind !== src.kind ? (k === "sticky" ? STICKY : k === "diamond" ? 140 : NODE.w) : fresh?.w ?? src.w;
        const h = kind && kind !== src.kind ? (k === "sticky" ? STICKY : k === "diamond" ? 90 : NODE.h) : fresh?.h ?? Math.max(src.h, 40);
        const box = at ? { x: at.x - w / 2, y: at.y - h / 2, w, h } : this.slotFor(src, side, w, Math.min(h, 400));
        const node = make(k, { x: box.x, y: box.y, w: box.w, h: box.h, color: src.color, fill: src.fill === "hachure" || src.fill === "cross" ? "soft" : src.fill, size: src.size, align: src.align, font: src.font === "mono" ? "mono" : undefined, weight: src.weight, dash: src.dash, bold: src.bold, opacity: src.opacity });
        const opposite: Record<Side, Side> = { t: "b", b: "t", l: "r", r: "l" };
        const toSide = at ? undefined : opposite[side];
        const link = make("arrow", { from: src.id, fromSide: side, to: node.id, toSide, route: this.state.defaults.route, end: this.state.defaults.end, font: this.state.defaults.font === "mono" ? "mono" : undefined, color: "gray" });
        if (this.commit({ ...this.state.doc, elements: [...this.state.doc.elements, link, node] }, { selection: [node.id], editing: node.id, picker: null }))
            this.reveal(box);
    }
    reveal(b: Box) {
        const c = this.state.camera, m = 32, below = this.size.w < 520 ? 124 : 72;
        const a = this.toScreen({ x: b.x, y: b.y }), z = { x: a.x + b.w * c.z, y: a.y + b.h * c.z };
        const dx = a.x < m ? m - a.x : z.x > this.size.w - m ? Math.max(m - a.x, this.size.w - m - z.x) : 0;
        const dy = a.y < m ? m - a.y : z.y > this.size.h - below ? Math.max(m - a.y, this.size.h - below - z.y) : 0;
        if (dx || dy)
            this.pan(dx, dy, false);
    }
    connect(from: {
        id: string;
        side?: Side;
    } | Point, to: {
        id: string;
        side?: Side;
    } | Point, kind: "arrow" | "line" = "arrow") {
        if (("id" in from && this.el(from.id)?.kind === "section") || ("id" in to && this.el(to.id)?.kind === "section"))
            return null;
        const end = (x: {
            id: string;
            side?: Side;
        } | Point, key: "from" | "to") => "id" in x
            ? { [key]: x.id, ...(x.side ? { [key === "from" ? "fromSide" : "toSide"]: x.side } : {}) }
            : { [key === "from" ? "a" : "b"]: [x.x, x.y] as [
                    number,
                    number
                ] };
        const d = this.state.defaults;
        const link = make(kind, { font: d.font === "mono" ? "mono" : undefined, ...end(from, "from"), ...end(to, "to"), end: d.end, route: this.mode === "draw" ? "straight" : d.route, color: this.mode === "draw" ? d.inkColor : "gray", ...(this.mode === "draw" ? { weight: d.inkSize } : {}) } as Partial<El>);
        if (kind === "line")
            link.end = "none";
        const tool = this.afterUse();
        const ok = this.commit({ ...this.state.doc, elements: [...this.state.doc.elements, link] }, { selection: tool === "select" || tool === "local_c08c6acfff81" ? [link.id] : [], tool });
        return ok ? link : null;
    }
    notice(text: string | null) { this.set({ toast: text }); }
}
export const normalAngle = (angle: number) => { const n = ((Math.round(angle * 10) / 10 % 360) + 360) % 360; return Math.round((n > 180 ? n - 360 : n) * 10) / 10; };
function hitRoute(doc: Doc, e: El, p: Point, tol: number) {
    const r = routeOf(doc, e);
    const b = union((r.samples ?? r.pts).map(q => ({ x: q.x, y: q.y, w: 0, h: 0 })))!;
    if (p.x < b.x - tol - 6 || p.x > b.x + b.w + tol + 6 || p.y < b.y - tol - 6 || p.y > b.y + b.h + tol + 6)
        return false;
    return hit(e, p, tol, byId(doc));
}
export const moveFree = (e: El, dx: number, dy: number, moved?: ReadonlySet<string>): El => ({ ...e, ...(e.via && (!moved || (!e.from || moved.has(e.from)) && (!e.to || moved.has(e.to))) ? { via: e.via.map((v, i) => v + (i % 2 ? dy : dx)) } : {}), ...(e.a ? { a: [e.a[0] + dx, e.a[1] + dy] as [
            number,
            number
        ] } : {}), ...(e.b ? { b: [e.b[0] + dx, e.b[1] + dy] as [
            number,
            number
        ] } : {}) });
export function translated(doc: Doc, ids: ReadonlySet<string>, dx: number, dy: number, includeFree = true): Doc {
    const sections = includeFree ? doc.elements.filter(e => ids.has(e.id) && isSection(e)) : [];
    const inside = (p?: [
        number,
        number
    ]) => !!p && sections.some(s => p[0] >= s.x && p[0] <= s.x + s.w && p[1] >= s.y && p[1] <= s.y + s.h);
    return { ...doc, elements: doc.elements.map(e => {
            if (!local_2ad1ab77a494(e))
                return ids.has(e.id) ? { ...e, x: e.x + dx, y: e.y + dy } : e;
            const a = !e.from && !!e.a && (ids.has(e.id) || inside(e.a)), b = !e.to && !!e.b && (ids.has(e.id) || inside(e.b));
            const both = (e.from ? ids.has(e.from) : a) && (e.to ? ids.has(e.to) : b);
            if (!a && !b && !(both && e.via))
                return e;
            return { ...e, ...(a ? { a: [e.a![0] + dx, e.a![1] + dy] as [
                        number,
                        number
                    ] } : {}), ...(b ? { b: [e.b![0] + dx, e.b![1] + dy] as [
                        number,
                        number
                    ] } : {}), ...(both && e.via ? { via: e.via.map((v, i) => v + (i % 2 ? dy : dx)) } : {}) };
        }) };
}
export { ends, defaults, style };
export function useEditor<T>(editor: Editor, select: (s: State) => T, equal: (a: T, b: T) => boolean = Object.is): T {
    const last = useRef<{
        state: State;
        select: unknown;
        value: T;
    } | null>(null);
    const get = () => {
        const s = editor.getState(), prev = last.current;
        if (prev && prev.state === s && prev.select === select)
            return prev.value;
        const value = select(s), keep = prev && equal(prev.value, value) ? prev.value : value;
        last.current = { state: s, select, value: keep };
        return keep;
    };
    return useSyncExternalStore(editor.subscribe, get, get);
}
export const shallow = <T,>(a: T[], b: T[]) => a.length === b.length && a.every((x, i) => x === b[i]);
