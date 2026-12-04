import { canRotate, isSection, duplicate, local_2ad1ab77a494, isGeo, isInk, hasLabel, make, remove, type El, type Kind, type Point, type Side } from "./doc.ts";
import { toLocal, toWorld, marqueeHit, lassoHit, sectionTitleBox, center, contains, dist, inkPoints, overlaps, polyDist, segDist, sidePoint, snap, union, type Box, type Guide, SIDES, inkPx } from "./geom.ts";
import { boxOf, byId, translated, routeOf, type Editor, type Tool } from "./editor.ts";
import { CANVAS_MAX_POINTS } from "./doc.ts";
import { strokeElement, type P3 } from "./ink.ts";
import { recognise, type QuickShape } from "./quickshape.ts";
import { fitted, textWidth } from "./text.ts";
export type LiveInk = {
    draw(points: P3[], pen: boolean, highlighter: boolean): void;
    outline(d: string): void;
    clear(): void;
};
type Pt = {
    x: number;
    y: number;
};
type Target = {
    t: "canvas";
} | {
    t: "shape";
    id: string;
} | {
    t: "handle";
    h: string;
} | {
    t: "quick";
    id: string;
    side: Side;
} | {
    t: "rotate";
} | {
    t: "waypoint";
    id: string;
    index: number;
    insert: boolean;
} | {
    t: "end";
    id: string;
    which: "a" | "b";
};
type Gesture = {
    k: "press";
    target: Target;
    start: Pt;
    world: Point;
    type: string;
    shift: boolean;
    alt: boolean;
    time: number;
    armed: boolean;
    timer: number;
    was: boolean;
} | {
    k: "pan";
    last: Pt;
    tap?: Pt;
} | {
    k: "laser";
} | {
    k: "rotate";
    pivot: Point;
    angle: number;
} | {
    k: "waypoint";
    id: string;
    index: number;
    insert: boolean;
} | {
    k: "move";
    ids: string[];
    world: Point;
    base: import("./doc.ts").Doc;
    copied?: boolean;
} | {
    k: "resize";
    h: string;
    box: Box;
    ids: string[];
    ratio: boolean;
    local?: El;
} | {
    k: "marquee";
    world: Point;
    keep: string[];
} | {
    k: "lasso";
    pts: Point[];
    keep: string[];
} | {
    k: "create";
    kind: Kind;
    world: Point;
} | {
    k: "connect";
    from?: {
        id: string;
        side?: Side;
    };
    a?: Point;
    quick: boolean;
} | {
    k: "end";
    id: string;
    which: "a" | "b";
} | {
    k: "draw";
    points: P3[];
    pen: boolean;
    highlighter: boolean;
    time: number;
    start: Pt;
    hold: number;
    anchor: Pt;
    shape: QuickShape | null;
} | {
    k: "erase";
    last: Point;
    marked: Set<string>;
} | {
    k: "pinch";
    z0: number;
    d0: number;
    w0: Point;
};
const LONG_PRESS = 500, DOUBLE_MS = 450, DOUBLE_PX = 30, EDGE = 28;
const drawTools: Tool[] = ["pen", "highlighter"];
export const touchScreen = () => typeof navigator !== "undefined" && (navigator.maxTouchPoints > 0 || matchMedia("(any-pointer: coarse)").matches);
export function attachInput(root: HTMLElement, editor: Editor, live: LiveInk, hooks: {
    edit: (id: string, seed?: string) => void;
    menuAt: (p: Point) => void;
}): () => void {
    const pointers = new Map<number, {
        x: number;
        y: number;
        type: string;
        down: Pt;
        t: number;
    }>();
    const keys: HTMLElement = root.closest<HTMLElement>(".cv") ?? root;
    let g: Gesture | null = null, primary = -1, rect = root.getBoundingClientRect(), rectAt = 0, space = false;
    let taps: {
        n: number;
        t: number;
        moved: boolean;
    } | null = null;
    let lastTap: {
        t: number;
        p: Pt;
        id?: string;
    } | null = null;
    let edgeFrame = 0, lastScreen: Pt = { x: 0, y: 0 };
    let penActive = false, penLifted = -Infinity;
    const pressure = (e: PointerEvent) => Number.isFinite(e.pressure) ? Math.max(0, Math.min(1, e.pressure)) : 0.5;
    const box = () => {
        const now = performance.now();
        if (now - rectAt > 120) {
            rect = root.getBoundingClientRect();
            rectAt = now;
        }
        return rect;
    };
    const local = (e: {
        clientX: number;
        clientY: number;
    }): Pt => { const r = box(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const world = (p: Pt) => editor.toWorld(p.x, p.y);
    const slop = (type: string) => type === "touch" ? 8 : 4;
    const flow = editor.mode === "flow";
    const canEdit = () => editor.state.canEdit && editor.state.ready;
    function targetOf(e: PointerEvent, p: Pt): Target {
        const el = e.target as Element;
        if (el.closest?.("[data-rotate]"))
            return { t: "rotate" };
        const wp = el.closest?.("[data-waypoint],[data-midpoint]");
        if (wp)
            return { t: "waypoint", id: wp.getAttribute("data-for")!, index: Number(wp.getAttribute("data-waypoint") ?? wp.getAttribute("data-midpoint")), insert: wp.hasAttribute("data-midpoint") };
        const handle = el.closest?.("[data-handle]")?.getAttribute("data-handle");
        if (handle)
            return { t: "handle", h: handle };
        const quick = el.closest?.("[data-quick]");
        if (quick)
            return { t: "quick", id: quick.getAttribute("data-for")!, side: quick.getAttribute("data-quick") as Side };
        const end = el.closest?.("[data-end]");
        if (end)
            return { t: "end", id: end.getAttribute("data-for")!, which: end.getAttribute("data-end") as "a" | "b" };
        const hitEl = editor.topAt(world(p), e.pointerType === "touch" ? 10 : 4);
        return hitEl ? { t: "shape", id: hitEl.id } : { t: "canvas" };
    }
    function down(e: PointerEvent) {
        if ((e.target as Element).closest?.("[data-cv-ui],textarea,input,select,button:not([data-quick]):not([data-handle]):not([data-end]):not([data-rotate]):not([data-waypoint]):not([data-midpoint])"))
            return;
        if (e.button !== 0 && e.button !== 1 && !(e.pointerType === "pen" && e.button === 5))
            return;
        if (e.pointerType === "touch" && (penActive || performance.now() - penLifted < 600)) {
            e.preventDefault();
            return;
        }
        let typing = !!editor.state.editing;
        if (typing && e.pointerType !== "touch") {
            rectAt = 0;
            if (onOpenLabel(world(local(e)), 4)) {
                e.preventDefault();
                keys.querySelector<HTMLTextAreaElement>("textarea.cv-edit")?.focus({ preventScroll: true });
                return;
            }
            editor.finishEditing();
            typing = !!editor.state.editing;
        }
        if (e.pointerType === "pen") {
            penActive = true;
            if (g && primary !== e.pointerId)
                cancel();
            pointers.clear();
            taps = null;
        }
        if (e.pointerType !== "mouse" && editor.state.hover)
            editor.set({ hover: null });
        rectAt = 0;
        const p = local(e);
        pointers.set(e.pointerId, { x: p.x, y: p.y, type: e.pointerType, down: p, t: performance.now() });
        e.preventDefault();
        if (!typing)
            keys.focus({ preventScroll: true });
        if (editor.state.picker || editor.state.menu)
            editor.set({ picker: null, menu: null, ...(editor.state.preview ? { preview: null } : {}) });
        if (e.pointerType === "pen" && touchScreen() && !editor.state.penMode) {
            editor.set({ penMode: true, toast: "Pen mode: fingers pan and zoom, the pen draws." });
            if (g && primary !== e.pointerId) {
                cancel();
            }
        }
        const touches = [...pointers.values()].filter(q => q.type === "touch");
        if (e.pointerType === "touch" && touches.length >= 2) {
            if (touches.length === 2) {
                taps = { n: 2, t: performance.now(), moved: false };
                if (g && g.k === "draw" && performance.now() - g.time > 250 && dist(g.start, [...pointers.values()][0]) > 8)
                    finishDraw(g);
                else if (g && g.k !== "pinch")
                    cancel();
                const [a, b] = touches, mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
                g = { k: "pinch", z0: editor.state.camera.z, d0: Math.max(1, dist(a, b)), w0: world(mid) };
                editor.begin();
            }
            else if (taps)
                taps.n = Math.max(taps.n, touches.length);
            root.setPointerCapture?.(e.pointerId);
            return;
        }
        if (g)
            return;
        primary = e.pointerId;
        root.setPointerCapture?.(e.pointerId);
        lastScreen = p;
        const tool = editor.state.tool, w = world(p);
        const fingerInPenMode = e.pointerType === "touch" && editor.state.penMode;
        if (typing) {
            g = { k: "pan", last: p, tap: p };
            root.dataset.panning = "";
            return;
        }
        if (tool === "laser" && !space && e.button !== 1) {
            g = { k: "laser" };
            editor.laserPoint(w);
            return;
        }
        if (e.button === 1 || space || tool === "hand" || !canEdit() && tool !== "select") {
            g = { k: "pan", last: p };
            root.dataset.panning = "";
            return;
        }
        if (!canEdit()) {
            g = { k: "pan", last: p };
            return;
        }
        if ((tool === "eraser" && !fingerInPenMode) || (e.pointerType === "pen" && (e.button === 5 || (e.buttons & 32)) && !flow)) {
            g = { k: "erase", last: w, marked: new Set() };
            editor.begin();
            eraseAlong(w, w, g.marked);
            return;
        }
        if (drawTools.includes(tool) && !fingerInPenMode) {
            const force = e.pointerType === "pen" ? pressure(e) : 0.5;
            g = { k: "draw", points: [[w.x, w.y, force]], pen: e.pointerType === "pen", highlighter: tool === "highlighter", time: performance.now(), start: p, hold: 0, anchor: p, shape: null };
            editor.begin();
            live.draw(g.points, g.pen, g.highlighter);
            return;
        }
        if (fingerInPenMode) {
            g = { k: "pan", last: p };
            return;
        }
        const target: Target = tool === "select" ? targetOf(e, p) : { t: "canvas" };
        const was = target.t === "shape" && editor.state.selection.length === 1 && editor.state.selection[0] === target.id;
        g = { k: "press", target, start: p, world: w, type: e.pointerType, shift: e.shiftKey, alt: e.altKey, time: performance.now(), armed: false, timer: 0, was };
        if (target.t === "shape" && e.pointerType === "mouse") {
            const hitEl = editor.el(target.id)!, ids = editor.withGroup(hitEl), sel = editor.state.selection;
            if (e.shiftKey) { }
            else if (!sel.includes(target.id))
                editor.set({ selection: ids, editing: null });
        }
        if (e.pointerType === "touch") {
            const pressed = g;
            pressed.timer = window.setTimeout(() => {
                if (g !== pressed)
                    return;
                pressed.armed = true;
                if (pressed.target.t === "shape") {
                    editor.set({ selection: editor.state.selection.includes(pressed.target.id) ? editor.state.selection : editor.withGroup(editor.el(pressed.target.id)!) });
                    hooks.menuAt(pressed.world);
                    g = null;
                }
                else if (pressed.target.t === "canvas" && tool === "select")
                    root.dataset.armed = "";
            }, LONG_PRESS);
        }
    }
    function move(e: PointerEvent) {
        const known = pointers.get(e.pointerId);
        if (!known) {
            if (e.pointerType === "mouse" && !g)
                hover(e);
            return;
        }
        const p = local(e);
        known.x = p.x;
        known.y = p.y;
        if (taps && dist(known.down, p) > 10)
            taps.moved = true;
        if (!g)
            return;
        if (g.k === "pinch") {
            pinch();
            return;
        }
        if (e.pointerId !== primary)
            return;
        lastScreen = p;
        if (g.k === "laser") {
            editor.laserPoint(world(p));
            return;
        }
        if (g.k === "draw") {
            if (g.shape)
                return;
            holdStill(g, p);
            const events = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [];
            const z = editor.state.camera.z;
            for (const ev of events.length ? events : [e]) {
                const q = world(local(ev)), last = g.points[g.points.length - 1];
                const pt: P3 = [q.x, q.y, g.pen ? pressure(ev) : 0.5];
                if (Math.hypot(q.x - last[0], q.y - last[1]) < 0.35 / z && Math.abs(pt[2] - last[2]) < 0.015 && g.points.length > 1) {
                    g.points[g.points.length - 1] = pt;
                    continue;
                }
                g.points.push(pt);
            }
            if (g.points.length > CANVAS_MAX_POINTS * 3)
                g.points = g.points.filter((_, i, all) => i % 2 === 0 || i === all.length - 1);
            live.draw(g.points, g.pen, g.highlighter);
            return;
        }
        if (g.k === "press") {
            if (dist(g.start, p) < slop(g.type))
                return;
            clearTimeout(g.timer);
            delete root.dataset.armed;
            if (!promote(g))
                return;
        }
        update(p, e);
        autoscroll(p);
    }
    function promote(pr: Extract<Gesture, {
        k: "press";
    }>): boolean {
        const tool = editor.state.tool, w = pr.world;
        if (tool === "geo" || tool === "sticky" || tool === "text" || tool === "section") {
            g = { k: "create", kind: tool === "geo" ? editor.state.geo : tool, world: w };
            editor.begin();
            return true;
        }
        if (tool === "local_c08c6acfff81" || tool === "line" || tool === "arrow") {
            const on = flow ? editor.topAt(w, 6, x => !local_2ad1ab77a494(x) && !isSection(x) && !isInk(x)) : undefined;
            g = on ? { k: "connect", from: { id: on.id }, quick: false } : { k: "connect", a: w, quick: false };
            editor.begin();
            return true;
        }
        const t = pr.target;
        if (t.t === "rotate") {
            const sel = editor.selected();
            if (flow || !sel.length || !sel.every(x => canRotate(x) && !x.locked))
                return false;
            const b = union(sel.map(x => boxOf(editor.doc, x)))!, pivot = sel.length === 1 ? center(sel[0]) : center(b);
            g = { k: "rotate", pivot, angle: Math.atan2(w.y - pivot.y, w.x - pivot.x) };
            editor.begin();
            return true;
        }
        if (t.t === "waypoint") {
            const el = editor.el(t.id);
            if (!el || el.locked || t.insert && (el.via?.length ?? 0) >= 32)
                return false;
            g = { k: "waypoint", id: t.id, index: t.index, insert: t.insert };
            editor.begin();
            return true;
        }
        if (t.t === "handle") {
            const sel = editor.selected().filter(x => !x.locked && !local_2ad1ab77a494(x));
            const b = union(sel.map(x => boxOf(editor.doc, x)));
            if (!b || !sel.length)
                return false;
            g = { k: "resize", h: t.h, box: b, ids: sel.map(x => x.id), ratio: false, local: sel.length === 1 && sel[0].rotation ? sel[0] : undefined };
            editor.begin();
            return true;
        }
        if (t.t === "quick") {
            g = { k: "connect", from: { id: t.id, side: t.side }, quick: true };
            editor.begin();
            return true;
        }
        if (t.t === "end") {
            g = { k: "end", id: t.id, which: t.which };
            editor.begin();
            return true;
        }
        if (t.t === "shape") {
            const hitEl = editor.el(t.id);
            if (!hitEl || hitEl.locked) {
                g = pr.type === "touch" ? { k: "pan", last: pr.start } : { k: "marquee", world: w, keep: [] };
                return true;
            }
            let ids = editor.state.selection.includes(t.id) ? editor.state.selection : editor.withGroup(hitEl);
            if (!editor.state.selection.includes(t.id))
                editor.set({ selection: ids, editing: null });
            editor.begin();
            let copiedIds: string[] | undefined;
            if (pr.alt) {
                const copies = editor.movingElements(editor.selected().filter(x => ids.includes(x.id)));
                const dup = (copies.length ? copies : [hitEl]).map(x => ({ ...x }));
                const fresh = dupe(dup), roots = new Set(ids);
                copiedIds = fresh.map(x => x.id);
                editor.preview({ ...editor.doc, elements: [...editor.doc.elements, ...fresh] }, { selection: fresh.filter((x, i) => roots.has(dup[i].id) && (!local_2ad1ab77a494(x) || roots.size === 1)).map(x => x.id) });
                editor.flush();
                ids = editor.state.selection;
            }
            ids = copiedIds ?? editor.movingElements(editor.doc.elements.filter(x => ids.includes(x.id) && !x.locked)).map(x => x.id);
            g = { k: "move", ids, world: w, base: editor.doc, copied: !!copiedIds };
            root.dataset.moving = "";
            return true;
        }
        if (pr.type === "touch" && !pr.armed) {
            g = { k: "pan", last: pr.start };
            root.dataset.panning = "";
            return true;
        }
        const keep = pr.shift ? editor.state.selection : [];
        g = !flow ? { k: "lasso", pts: [w], keep } : { k: "marquee", world: w, keep };
        editor.begin();
        return true;
    }
    function dupe(elements: El[]): El[] {
        return duplicate(elements, 0, 0, editor.endPoint);
    }
    function update(p: Pt, e?: {
        shiftKey?: boolean;
        metaKey?: boolean;
        ctrlKey?: boolean;
        altKey?: boolean;
    }) {
        if (!g)
            return;
        const w = world(p), z = editor.state.camera.z, doc = editor.doc;
        switch (g.k) {
            case "rotate": {
                const angle = Math.atan2(w.y - g.pivot.y, w.x - g.pivot.x);
                editor.rotateSelection((angle - g.angle) * 180 / Math.PI, g.pivot, !!e?.shiftKey);
                return;
            }
            case "waypoint":
                editor.waypoint(g.id, g.index, w, g.insert);
                return;
            case "pan": {
                editor.touched = true;
                editor.pan(p.x - g.last.x, p.y - g.last.y);
                g.last = p;
                return;
            }
            case "move": {
                const start = g.base;
                const ids = new Set(g.ids), m = byId(start);
                let dx = w.x - g.world.x, dy = w.y - g.world.y;
                const moving = g.ids.map(id => m.get(id)).filter((x): x is El => !!x);
                const shapes = moving.filter(x => !local_2ad1ab77a494(x));
                const guides = [];
                if (!(e?.metaKey || e?.ctrlKey) && shapes.length && flow) {
                    const b = union(shapes.map(x => boxOf(start, x)))!;
                    const view = viewBox();
                    const others = start.elements.filter(x => !ids.has(x.id) && !local_2ad1ab77a494(x) && !isSection(x) && !x.hidden && !isInk(x)).map(x => boxOf(start, x)).filter(o => overlaps(o, view));
                    const s = snap({ ...b, x: b.x + dx, y: b.y + dy }, others, 8 / z);
                    dx += s.dx;
                    dy += s.dy;
                    guides.push(...s.guides);
                }
                if (e?.shiftKey) {
                    if (Math.abs(dx) > Math.abs(dy))
                        dy = 0;
                    else
                        dx = 0;
                }
                editor.preview(translated(start, ids, dx, dy, !g.copied), { guides });
                return;
            }
            case "resize": {
                const start = editor.baseDoc(), local = g.local, b = local ? { x: 0, y: 0, w: local.w, h: local.h } : g.box, h = g.h;
                const q = { ...(local ? toLocal(local, w) : w) }, ids = new Set(g.ids);
                const others = flow && !local && !(e?.metaKey || e?.ctrlKey) ? start.elements.filter(x => !ids.has(x.id) && !local_2ad1ab77a494(x) && !isSection(x) && !x.hidden && !isInk(x)).map(x => boxOf(start, x)).filter(o => overlaps(o, viewBox())) : [];
                const lines = (o: Box, axis: "x" | "y") => axis === "x" ? [o.x, o.x + o.w / 2, o.x + o.w] : [o.y, o.y + o.h / 2, o.y + o.h];
                const pull = (v: number, axis: "x" | "y") => {
                    let best = 8 / z, to = v;
                    for (const o of others)
                        for (const t of lines(o, axis)) {
                            const d = Math.abs(t - v);
                            if (d < best) {
                                best = d;
                                to = t;
                            }
                        }
                    return to;
                };
                if (h.includes("w") || h.includes("e"))
                    q.x = pull(q.x, "x");
                if (h.includes("n") || h.includes("s"))
                    q.y = pull(q.y, "y");
                const alt = !!e?.altKey, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
                const span = (lo: number, hi: number, low: boolean, high: boolean, v: number, c: number): [
                    number,
                    number
                ] => {
                    if (alt && (low || high)) {
                        const half = Math.max(4, low ? c - v : v - c);
                        return [c - half, c + half];
                    }
                    return [low ? Math.min(v, hi - 8) : lo, high ? Math.max(v, lo + 8) : hi];
                };
                let [x0, x1] = span(b.x, b.x + b.w, h.includes("w"), h.includes("e"), q.x, cx), [y0, y1] = span(b.y, b.y + b.h, h.includes("n"), h.includes("s"), q.y, cy);
                if (e?.shiftKey && h.length === 2) {
                    const s = Math.max((x1 - x0) / b.w, (y1 - y0) / b.h), W = b.w * s, H = b.h * s;
                    if (alt) {
                        x0 = cx - W / 2;
                        x1 = cx + W / 2;
                        y0 = cy - H / 2;
                        y1 = cy + H / 2;
                    }
                    else {
                        if (h.includes("w"))
                            x0 = x1 - W;
                        else
                            x1 = x0 + W;
                        if (h.includes("n"))
                            y0 = y1 - H;
                        else
                            y1 = y0 + H;
                    }
                }
                const guides: Guide[] = [], near = (a: number, t: number) => Math.abs(a - t) < 0.01;
                for (const o of others) {
                    for (const t of lines(o, "x"))
                        if ((h.includes("w") || alt && h.includes("e")) && near(x0, t) || (h.includes("e") || alt && h.includes("w")) && near(x1, t))
                            guides.push({ axis: "x", at: t, from: Math.min(y0, o.y), to: Math.max(y1, o.y + o.h) });
                    for (const t of lines(o, "y"))
                        if ((h.includes("n") || alt && h.includes("s")) && near(y0, t) || (h.includes("s") || alt && h.includes("n")) && near(y1, t))
                            guides.push({ axis: "y", at: t, from: Math.min(x0, o.x), to: Math.max(x1, o.x + o.w) });
                }
                const sx = (x1 - x0) / Math.max(1, b.w), sy = (y1 - y0) / Math.max(1, b.h);
                editor.preview({ ...start, elements: start.elements.map(x => {
                        if (!ids.has(x.id))
                            return x;
                        if (local_2ad1ab77a494(x))
                            return x.from || x.to ? x : { ...x, ...(x.a ? { a: [x0 + (x.a[0] - b.x) * sx, y0 + (x.a[1] - b.y) * sy] as [
                                        number,
                                        number
                                    ] } : {}), ...(x.b ? { b: [x0 + (x.b[0] - b.x) * sx, y0 + (x.b[1] - b.y) * sy] as [
                                        number,
                                        number
                                    ] } : {}) };
                        const newCenter = local ? toWorld(local, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }) : null;
                        const nw = Math.max(isInk(x) ? 1 : 16, x.w * sx), nh = Math.max(isInk(x) ? 1 : 16, x.h * sy);
                        const nx = newCenter ? newCenter.x - nw / 2 : x0 + (x.x - b.x) * sx, ny = newCenter ? newCenter.y - nh / 2 : y0 + (x.y - b.y) * sy;
                        if (isInk(x) && x.pts) {
                            const s = x.pen ? 3 : 2;
                            return { ...x, x: nx, y: ny, w: nw, h: nh, pts: x.pts.map((v, i) => i % s === 0 ? v * (x.w ? nw / x.w : 1) : i % s === 1 ? v * (x.h ? nh / x.h : 1) : v) };
                        }
                        return { ...x, x: nx, y: ny, w: nw, h: nh };
                    }) }, { guides });
                return;
            }
            case "marquee": {
                const m: Box = { x: Math.min(g.world.x, w.x), y: Math.min(g.world.y, w.y), w: Math.abs(w.x - g.world.x), h: Math.abs(w.y - g.world.y) };
                const inside = doc.elements.filter(x => !x.hidden && !x.locked && touches(x, m)).map(x => x.id);
                editor.preview(doc, { marquee: m, selection: [...new Set([...g.keep, ...inside])] });
                return;
            }
            case "lasso": {
                const last = g.pts[g.pts.length - 1];
                if (dist(last, w) * z > 3)
                    g.pts.push(w);
                const inside = doc.elements.filter(x => !x.hidden && !x.locked && lassoed(x, g!.k === "lasso" ? (g as {
                    pts: Point[];
                }).pts : [])).map(x => x.id);
                editor.preview(doc, { lasso: [...g.pts], selection: [...new Set([...g.keep, ...inside])] });
                return;
            }
            case "create": {
                const square = !!e?.shiftKey, x0 = g.world.x, y0 = g.world.y;
                let bw = Math.abs(w.x - x0), bh = Math.abs(w.y - y0);
                if (square)
                    bw = bh = Math.max(bw, bh);
                const b = { x: w.x < x0 ? x0 - bw : x0, y: w.y < y0 ? y0 - bh : y0, w: Math.max(bw, 2), h: Math.max(bh, 2) };
                const start = editor.baseDoc();
                const shape = editor.newShape(g.kind, g.world, g.kind === "text" ? { ...b, h: Math.max(b.h, 30) } : b);
                shape.id = "__creating";
                editor.preview({ ...start, elements: [...start.elements, shape] }, { selection: [shape.id] });
                return;
            }
            case "connect": {
                const to = connectTarget(w, g.from?.id);
                editor.preview(doc, { preview: { from: g.from, a: g.a, b: to?.point ?? w, to: to ? { id: to.id, side: to.side } : undefined } });
                return;
            }
            case "end": {
                const start = editor.baseDoc(), c = byId(start).get(g.id);
                if (!c)
                    return;
                const other = g.which === "a" ? c.to : c.from, to = connectTarget(w, other);
                const patch: Partial<El> = g.which === "a"
                    ? (to ? { from: to.id, fromSide: to.side, a: undefined } : { from: undefined, fromSide: undefined, a: [w.x, w.y] })
                    : (to ? { to: to.id, toSide: to.side, b: undefined } : { to: undefined, toSide: undefined, b: [w.x, w.y] });
                editor.preview({ ...start, elements: start.elements.map(x => x.id === c.id ? { ...x, ...patch } : x) }, { preview: to ? { b: to.point, to: { id: to.id, side: to.side } } : null });
                return;
            }
            case "erase": {
                eraseAlong(g.last, w, g.marked);
                g.last = w;
                return;
            }
        }
    }
    function touches(x: El, m: Box) {
        return marqueeHit(x, m, byId(editor.doc));
    }
    function lassoed(x: El, poly: Point[]) { return poly.length >= 3 && lassoHit(x, poly, byId(editor.doc)); }
    function connectTarget(w: Point, exclude?: string) {
        const z = editor.state.camera.z;
        const on = editor.topAt(w, 12, x => !local_2ad1ab77a494(x) && !isSection(x) && !isInk(x) && x.id !== exclude && x.kind !== "text");
        if (!on || isSection(on))
            return null;
        let side: Side | undefined, best = 24 / z;
        for (const s of SIDES) {
            const q = sidePoint(on, s), d = dist(q, w);
            if (d < best) {
                best = d;
                side = s;
            }
        }
        return { id: on.id, side, point: side ? sidePoint(on, side) : center(on) };
    }
    function eraseAlong(a: Point, b: Point, marked: Set<string>) {
        const tol = 6 / editor.state.camera.z, doc = editor.doc;
        let changed = false;
        for (const x of doc.elements) {
            if (marked.has(x.id) || x.locked || x.hidden)
                continue;
            const bx = boxOf(doc, x);
            if (Math.max(a.x, b.x) < bx.x - tol || Math.min(a.x, b.x) > bx.x + bx.w + tol || Math.max(a.y, b.y) < bx.y - tol || Math.min(a.y, b.y) > bx.y + bx.h + tol)
                continue;
            const pts = isInk(x) ? inkPoints(x) : local_2ad1ab77a494(x) ? routeOf(doc, x).pts : null;
            const reach = isInk(x) ? inkPx(x) / 2 + tol : tol;
            const hitIt = pts ? pts.some((q, i) => i > 0 && segToSeg(a, b, pts[i - 1], q) <= reach) || (pts.length === 1 && segDist(pts[0], a, b) <= reach)
                : editor.topAt(b, 6, y => y.id === x.id) !== undefined;
            if (hitIt) {
                marked.add(x.id);
                changed = true;
            }
        }
        if (changed)
            editor.queue({ erasing: [...marked] });
    }
    function viewBox(): Box { const c = editor.state.camera; return { x: -c.x, y: -c.y, w: editor.size.w / c.z, h: editor.size.h / c.z }; }
    function pinch() {
        if (!g || g.k !== "pinch")
            return;
        const touches = [...pointers.values()].filter(q => q.type === "touch");
        if (touches.length < 2)
            return;
        const [a, b] = touches, mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const z = Math.min(8, Math.max(0.1, g.z0 * dist(a, b) / g.d0));
        editor.touched = true;
        editor.camera({ x: mid.x / z - g.w0.x, y: mid.y / z - g.w0.y, z }, true);
    }
    function up(e: PointerEvent, cancelled = false) {
        if (e.pointerType === "pen") {
            penActive = false;
            penLifted = performance.now();
        }
        if (!cancelled && e.type === "pointerup" && pointers.has(e.pointerId))
            move(e);
        const known = pointers.get(e.pointerId);
        pointers.delete(e.pointerId);
        try {
            root.releasePointerCapture?.(e.pointerId);
        }
        catch { }
        if (taps && pointers.size === 0) {
            const quick = performance.now() - taps.t < 320 && !taps.moved;
            if (quick && !cancelled) {
                editor.cancel();
                g = null;
                editor.undo(taps.n >= 3);
            }
            else if (g?.k === "pinch") {
                g = null;
                editor.cancel();
            }
            taps = null;
            g = null;
            return;
        }
        if (g?.k === "pinch") {
            if (pointers.size < 2) {
                g = null;
                editor.flush();
                editor.cancel();
            }
            return;
        }
        if (e.pointerId !== primary || !g)
            return;
        primary = -1;
        stopAutoscroll();
        delete root.dataset.panning;
        delete root.dataset.moving;
        delete root.dataset.armed;
        const gesture = g;
        g = null;
        if (cancelled) {
            if (gesture.k === "laser") {
                editor.endLaser();
                return;
            }
            if (gesture.k === "press")
                clearTimeout(gesture.timer);
            if (gesture.k === "draw") {
                live.clear();
                clearTimeout(gesture.hold);
            }
            if (gesture.k !== "press" && gesture.k !== "pan")
                editor.cancel();
            return;
        }
        const p = known ? { x: known.x, y: known.y } : local(e), w = world(p);
        editor.flush();
        switch (gesture.k) {
            case "press":
                clearTimeout(gesture.timer);
                if (!gesture.armed)
                    click(gesture, e, p, w);
                return;
            case "pan":
                editor.flush();
                if (gesture.tap && dist(gesture.tap, p) < slop("touch"))
                    tapOutside(p);
                return;
            case "laser":
                editor.endLaser();
                return;
            case "rotate":
                editor.commit();
                return;
            case "waypoint": {
                const el = editor.el(gesture.id);
                if (el) {
                    const r = routeOf(editor.doc, el), pts = [r.start, ...waypoints(el), r.end], i = gesture.index + 1;
                    if (pts[i] && pts[i - 1] && pts[i + 1] && segDist(pts[i], pts[i - 1], pts[i + 1]) * editor.state.camera.z <= 8) {
                        editor.removeWaypoint(el.id, gesture.index);
                        editor.flush();
                    }
                }
                editor.commit();
                return;
            }
            case "draw":
                finishDraw(gesture);
                return;
            case "erase": {
                editor.flush();
                editor.commit(remove(editor.doc, gesture.marked));
                return;
            }
            case "move":
                editor.commit();
                return;
            case "resize": {
                editor.flush();
                const ids = new Set(gesture.ids);
                editor.commit({ ...editor.doc, elements: editor.doc.elements.map(x => ids.has(x.id) ? fitted(x) : x) });
                return;
            }
            case "marquee":
            case "lasso":
                editor.flush();
                editor.commit(editor.baseDoc(), { selection: editor.state.selection });
                return;
            case "create": {
                editor.flush();
                const made = editor.el("__creating");
                const start = editor.baseDoc();
                if (!made) {
                    editor.cancel();
                    return;
                }
                const tiny = made.w < 8 && made.h < 8;
                const shape = tiny ? editor.newShape(made.kind, gesture.world) : { ...made, id: make(made.kind).id };
                if (made.kind === "text" && !tiny)
                    shape.h = Math.max(shape.h, 30);
                const next = editor.afterUse(), label = opensLabel(shape.kind, next, flow);
                editor.commit({ ...start, elements: [...start.elements, shape] }, { selection: label || next === "select" ? [shape.id] : [], editing: label ? shape.id : null, tool: next });
                return;
            }
            case "connect": {
                editor.flush();
                const to = connectTarget(w, gesture.from?.id);
                editor.cancel();
                if (to) {
                    editor.connect(gesture.from ?? gesture.a!, { id: to.id, side: to.side }, editor.state.tool === "line" ? "line" : "arrow");
                    return;
                }
                if (gesture.quick && gesture.from) {
                    editor.set({ picker: { at: w, from: { id: gesture.from.id, side: gesture.from.side! } }, preview: { from: gesture.from, b: w }, menu: null });
                    return;
                }
                const a = gesture.a ?? (gesture.from ? routeStart(gesture.from) : w);
                if (dist(a, w) * editor.state.camera.z > 10)
                    editor.connect(gesture.from ?? a, w, editor.state.tool === "line" ? "line" : "arrow");
                return;
            }
            case "end":
                editor.commit(editor.doc, { preview: null });
                return;
        }
    }
    function holdStill(d: Extract<Gesture, {
        k: "draw";
    }>, p: Pt) {
        if (d.highlighter || dist(d.anchor, p) < 5 && d.hold)
            return;
        clearTimeout(d.hold);
        d.anchor = p;
        d.hold = window.setTimeout(() => {
            if (g !== d || d.shape)
                return;
            const q = recognise(d.points.map(([x, y]) => ({ x, y })));
            if (!q)
                return;
            d.shape = q;
            live.outline(q.kind === "line" ? `M${q.a.x} ${q.a.y}L${q.b.x} ${q.b.y}` : q.kind === "rectangle" ? `M${q.x} ${q.y}H${q.x + q.w}V${q.y + q.h}H${q.x}Z`
                : q.kind === "triangle" ? `M${q.x + q.w / 2} ${q.y}L${q.x + q.w} ${q.y + q.h}H${q.x}Z`
                    : `M${q.x} ${q.y + q.h / 2}A${q.w / 2} ${q.h / 2} 0 1 1 ${q.x + q.w} ${q.y + q.h / 2}A${q.w / 2} ${q.h / 2} 0 1 1 ${q.x} ${q.y + q.h / 2}Z`);
        }, 500);
    }
    function routeStart(from: {
        id: string;
        side?: Side;
    }): Point { const s = editor.el(from.id)!; return from.side ? sidePoint(s, from.side) : center(s); }
    function finishDraw(d: Extract<Gesture, {
        k: "draw";
    }>) {
        live.clear();
        clearTimeout(d.hold);
        if (g === d)
            g = null;
        const st = editor.state.defaults;
        if (d.shape) {
            const q = d.shape, weight = st.inkSize === "s" ? "l" : "xl", base = editor.baseDoc();
            const made = q.kind === "line" ? make("line", { sketch: st.sketch || undefined, a: [q.a.x, q.a.y], b: [q.b.x, q.b.y], route: "straight", end: "none", color: st.inkColor, weight })
                : make(q.kind, { sketch: st.sketch || undefined, font: st.font === "sans" ? undefined : st.font, x: q.x, y: q.y, w: q.w, h: q.h, color: st.inkColor, fill: "none", weight });
            editor.commit({ ...base, elements: [...base.elements, made] });
            return;
        }
        const shape = strokeElement(d.points, d.pen && !d.highlighter, editor.state.camera.z, CANVAS_MAX_POINTS);
        const stroke = make(d.highlighter ? "highlighter" : "pen", { ...shape, color: d.highlighter ? st.highlightColor : st.inkColor, weight: d.highlighter ? st.highlightSize : st.inkSize });
        editor.commit({ ...(editor.baseDoc()), elements: [...(editor.baseDoc()).elements, stroke] });
    }
    function onOpenLabel(w: Point, tol: number): boolean {
        const on = editor.topAt(w, tol);
        if (!on || on.id !== editor.state.editing)
            return false;
        return !isSection(on) || contains(sectionTitleBox(on, textWidth(on.text || "Section", 14, true, on.font)), { ...w, w: 0, h: 0 });
    }
    function tapOutside(p: Pt) {
        if (!editor.state.editing || keyboardUp(root) || onOpenLabel(world(p), 10))
            return;
        const on = editor.topAt(world(p), 10);
        editor.finishEditing();
        editor.focusRoot?.();
        if (!editor.state.editing)
            editor.set({ selection: on && !on.locked ? editor.withGroup(on) : [] });
    }
    function click(pr: Extract<Gesture, {
        k: "press";
    }>, e: PointerEvent, p: Pt, w: Point) {
        const now = performance.now();
        const double = lastTap && now - lastTap.t < DOUBLE_MS && dist(lastTap.p, p) < DOUBLE_PX && lastTap.id === (pr.target.t === "shape" ? pr.target.id : undefined);
        const t = pr.target, tool = editor.state.tool;
        lastTap = { t: now, p, id: t.t === "shape" ? t.id : undefined };
        if (tool === "geo" || tool === "sticky" || tool === "text" || tool === "section") {
            const kind = tool === "geo" ? editor.state.geo : tool;
            const shape = editor.newShape(kind, w);
            const next = editor.afterUse();
            if (opensLabel(shape.kind, next, flow))
                editor.add([shape], { edit: shape.id });
            else
                editor.add([shape], { select: next === "select" });
            lastTap = null;
            return;
        }
        if (t.t === "quick") {
            editor.quickCreate(t.id, t.side);
            lastTap = null;
            return;
        }
        if (t.t === "shape") {
            const el = editor.el(t.id);
            if (!el)
                return;
            const titleTap = !isSection(el) || contains(sectionTitleBox(el, textWidth(el.text || "Section", 14, true, el.font)), { ...w, w: 0, h: 0 });
            const again = pr.was && titleTap && !pr.shift && (pr.type !== "mouse" || !local_2ad1ab77a494(el));
            if ((double || again) && hasLabel(el) && !el.locked) {
                editor.caretEnd = !double && pr.type === "mouse";
                editor.set({ selection: [el.id] });
                hooks.edit(el.id);
                lastTap = null;
                return;
            }
            if (pr.shift) {
                const s = editor.state.selection, ids = editor.withGroup(el);
                editor.set({ selection: s.includes(el.id) ? s.filter(id => !ids.includes(id)) : [...new Set([...s, ...ids])] });
                return;
            }
            editor.set({ selection: editor.withGroup(el), editing: null });
            return;
        }
        if (t.t === "canvas") {
            if (!pr.shift)
                editor.set({ selection: [], editing: null, hover: null });
            if (double && flow && pr.type !== "touch" && canEdit()) {
                const shape = editor.newShape(editor.state.geo, w);
                editor.add([shape], { edit: shape.id });
                lastTap = null;
            }
        }
    }
    let hoverFrame = 0, hoverEvent: PointerEvent | null = null;
    function hover(e: PointerEvent) {
        hoverEvent = e;
        if (hoverFrame)
            return;
        hoverFrame = requestAnimationFrame(() => {
            hoverFrame = 0;
            const ev = hoverEvent;
            if (!ev || g)
                return;
            if ((ev.target as Element).closest?.("[data-cv-ui]")) {
                if (editor.state.hover)
                    editor.set({ hover: null });
                return;
            }
            const p = local(ev), tool = editor.state.tool;
            const on = tool === "select" && !(ev.target as Element).closest?.("[data-handle],[data-quick],[data-end],[data-rotate],[data-waypoint],[data-midpoint]") ? editor.topAt(world(p), 4) : undefined;
            const id = on?.id ?? null;
            if (id !== editor.state.hover)
                editor.set({ hover: id });
        });
    }
    function autoscroll(p: Pt) {
        if (!g || !["move", "marquee", "lasso", "connect", "resize", "create", "end", "waypoint"].includes(g.k)) {
            stopAutoscroll();
            return;
        }
        const r = box(), vx = p.x < EDGE ? -1 : p.x > r.width - EDGE ? 1 : 0, vy = p.y < EDGE ? -1 : p.y > r.height - EDGE ? 1 : 0;
        if (!vx && !vy) {
            stopAutoscroll();
            return;
        }
        if (edgeFrame)
            return;
        const started = performance.now();
        const tick = () => {
            if (!g || performance.now() - started < 200) {
                edgeFrame = g ? requestAnimationFrame(tick) : 0;
                return;
            }
            const r2 = box(), q = lastScreen, sx = q.x < EDGE ? -1 : q.x > r2.width - EDGE ? 1 : 0, sy = q.y < EDGE ? -1 : q.y > r2.height - EDGE ? 1 : 0;
            if (!sx && !sy) {
                edgeFrame = 0;
                return;
            }
            editor.pan(-sx * 12, -sy * 12, false);
            update(q);
            edgeFrame = requestAnimationFrame(tick);
        };
        edgeFrame = requestAnimationFrame(tick);
    }
    function stopAutoscroll() {
        if (edgeFrame)
            cancelAnimationFrame(edgeFrame);
        edgeFrame = 0;
    }
    function cancel() {
        if (g?.k === "laser")
            editor.endLaser();
        if (g?.k === "press")
            clearTimeout(g.timer);
        if (g?.k === "draw") {
            live.clear();
            clearTimeout(g.hold);
        }
        g = null;
        stopAutoscroll();
        editor.cancel();
        delete root.dataset.panning;
        delete root.dataset.moving;
        delete root.dataset.armed;
    }
    function wheel(e: WheelEvent) {
        if ((e.target as Element).closest?.("[data-cv-ui],textarea"))
            return;
        e.preventDefault();
        editor.touched = true;
        const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? box().height : 1;
        let dx = e.deltaX * scale, dy = e.deltaY * scale;
        const p = local(e);
        if (e.ctrlKey || e.metaKey) {
            dy = Math.max(-25, Math.min(25, dy));
            const z = (editor.pendingCamera() ?? editor.state.camera).z;
            editor.zoomAt(z * Math.exp(-dy * 0.01), p.x, p.y, true);
            return;
        }
        if (e.shiftKey && !dx && !/Mac/.test(navigator.platform)) {
            dx = dy;
            dy = 0;
        }
        editor.pan(-dx, -dy);
    }
    let gestureZ = 1;
    const gestureStart = (e: Event) => {
        if (pointers.size)
            return;
        e.preventDefault();
        gestureZ = editor.state.camera.z;
    };
    const gestureChange = (e: Event) => {
        if (pointers.size)
            return;
        e.preventDefault();
        const ge = e as Event & {
            scale: number;
            clientX: number;
            clientY: number;
        };
        const p = local(ge);
        editor.zoomAt(gestureZ * ge.scale, p.x, p.y, true);
    };
    const touchStart = (e: TouchEvent) => {
        if (!(e.target as Element).closest?.("[data-cv-ui],textarea,input,button,select"))
            e.preventDefault();
    };
    const lost = (e: PointerEvent) => {
        if (pointers.has(e.pointerId) && e.pointerId === primary && g)
            up(e, g.k !== "draw");
    };
    const onUp = (e: PointerEvent) => up(e);
    const onCancel = (e: PointerEvent) => up(e, true);
    const leave = () => {
        if (editor.state.hover)
            editor.set({ hover: null });
    };
    root.addEventListener("pointerleave", leave);
    root.addEventListener("pointerdown", down);
    root.addEventListener("pointermove", move);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onCancel);
    root.addEventListener("lostpointercapture", lost);
    root.addEventListener("wheel", wheel, { passive: false });
    root.addEventListener("gesturestart", gestureStart, { passive: false } as AddEventListenerOptions);
    root.addEventListener("gesturechange", gestureChange, { passive: false } as AddEventListenerOptions);
    root.addEventListener("gestureend", gestureStart as EventListener, { passive: false } as AddEventListenerOptions);
    root.addEventListener("touchstart", touchStart, { passive: false });
    root.addEventListener("touchmove", touchStart, { passive: false });
    const onKey = (e: KeyboardEvent) => {
        if (e.type === "keydown" && !isField(e.target) && !editor.state.editing) {
            if (e.key === "Escape" && g) {
                cancel();
                editor.chooseTool("select");
                editor.set({ toolLocked: false });
                e.preventDefault();
                e.stopPropagation();
                return;
            }
            if (g && (e.metaKey || e.ctrlKey) && ["z", "y"].includes(e.key.toLowerCase()))
                cancel();
        }
        if (e.key === " " && !editor.state.editing && !isField(e.target) && !(e.target as Element).closest?.("button")) {
            space = e.type === "keydown";
            root.dataset.space = space ? "" : undefined as never;
            if (!space)
                delete root.dataset.space;
        }
    };
    const released = () => { space = false; delete root.dataset.space; };
    keys.addEventListener("keydown", onKey);
    keys.addEventListener("keyup", onKey);
    keys.addEventListener("focusout", released);
    return () => {
        root.removeEventListener("pointerleave", leave);
        cancel();
        penActive = false;
        pointers.clear();
        stopAutoscroll();
        if (hoverFrame)
            cancelAnimationFrame(hoverFrame);
        root.removeEventListener("pointerdown", down);
        root.removeEventListener("pointermove", move);
        root.removeEventListener("pointerup", onUp);
        root.removeEventListener("pointercancel", onCancel);
        root.removeEventListener("lostpointercapture", lost);
        root.removeEventListener("wheel", wheel);
        root.removeEventListener("gesturestart", gestureStart);
        root.removeEventListener("gesturechange", gestureChange);
        root.removeEventListener("gestureend", gestureStart as EventListener);
        root.removeEventListener("touchstart", touchStart);
        root.removeEventListener("touchmove", touchStart);
        keys.removeEventListener("keydown", onKey);
        keys.removeEventListener("keyup", onKey);
        keys.removeEventListener("focusout", released);
    };
}
const opensLabel = (kind: Kind, next: Tool, flow: boolean) => hasLabel({ kind }) && (kind === "text" || kind === "sticky" || (next === "select" && (flow || kind === "section")));
export const keyboardUp = (el: Element | null) => !!el?.closest(".tw")?.hasAttribute("data-keyboard");
export const isField = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest("input,textarea,select,[contenteditable=true]");
function segToSeg(a: Point, b: Point, c: Point, d: Point): number {
    const cross = (p: Point, q: Point, r: Point) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    const d1 = cross(a, b, c), d2 = cross(a, b, d), d3 = cross(c, d, a), d4 = cross(c, d, b);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0)))
        return 0;
    return Math.min(segDist(a, c, d), segDist(b, c, d), segDist(c, a, b), segDist(d, a, b));
}
export { polyDist, isGeo };
export function waypoints(e: El): Point[] {
    const p: Point[] = [];
    for (let i = 0; i + 1 < (e.via?.length ?? 0); i += 2)
        p.push({ x: e.via![i], y: e.via![i + 1] });
    return p;
}
