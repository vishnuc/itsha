import appConfig from "../../../../local/adapters/unit_cd9adae733bcf7e7.ts";
export const CANVAS_MAX_BYTES = appConfig.toolDataLimits.canvasBytes;
export const CANVAS_MAX_OBJECTS = appConfig.toolDataLimits.canvasObjects;
export const CANVAS_MAX_POINTS = appConfig.toolDataLimits.canvasPointsPerStroke;
export const CANVAS_TEXT_MAX = 4000;
export const SECTION_TEXT_MAX = 200;
export const SECTION_TITLE = "Section";
export const WORLD = 100000;
export type Point = {
    x: number;
    y: number;
};
export type Side = "t" | "r" | "b" | "l";
export type Size = "s" | "m" | "l" | "xl";
export type Fill = "none" | "soft" | "solid" | "hachure" | "cross";
export type Font = "hand" | "mono";
export type FontFace = "sans" | Font;
export type Sketch = 1 | 2;
export type Head = "none" | "arrow" | "triangle" | "dot" | "diamond" | "bar" | "circle" | "crowfoot";
export type Route = "elbow" | "straight" | "curve";
export type Dash = "dashed" | "dotted";
export type Align = "l" | "c" | "r";
export type Background = "dots" | "lines" | "grid" | "none";
export const GEO_KINDS = ["rectangle", "rounded", "pill", "ellipse", "diamond", "parallelogram", "database", "hexagon", "triangle", "document",
    "subprocess", "manual", "trapezoid", "delay", "display", "offpage", "merge", "storage", "docs", "tape", "card", "junction",
    "star", "cloud", "bubble", "octagon", "cross", "chevron", "blockarrow"] as const;
export type GeoKind = (typeof GEO_KINDS)[number];
export type Kind = GeoKind | "sticky" | "text" | "pen" | "highlighter" | "line" | "arrow" | "image" | "section";
export const KINDS: readonly Kind[] = [...GEO_KINDS, "sticky", "text", "pen", "highlighter", "line", "arrow", "image", "section"];
export const COLORS = ["ink", "gray", "red", "orange", "yellow", "green", "teal", "blue", "violet", "pink"] as const;
export type ColorToken = (typeof COLORS)[number];
export const SIZES: readonly Size[] = ["s", "m", "l", "xl"];
export const HEADS: readonly Head[] = ["none", "arrow", "triangle", "dot", "diamond", "bar", "circle", "crowfoot"];
export const FILLS: readonly Fill[] = ["none", "soft", "solid", "hachure", "cross"];
export const FONTS: readonly FontFace[] = ["sans", "hand", "mono"];
export type El = {
    id: string;
    kind: Kind;
    x: number;
    y: number;
    w: number;
    h: number;
    color?: string;
    fill?: Fill;
    text?: string;
    size?: Size;
    align?: Align;
    bold?: true;
    font?: Font;
    weight?: Size;
    dash?: Dash;
    sketch?: Sketch;
    rotation?: number;
    opacity?: number;
    locked?: true;
    hidden?: true;
    group?: string;
    from?: string;
    to?: string;
    fromSide?: Side;
    toSide?: Side;
    a?: [
        number,
        number
    ];
    b?: [
        number,
        number
    ];
    route?: Route;
    start?: Head;
    end?: Head;
    via?: number[];
    pts?: number[];
    pen?: true;
    src?: string;
};
export type Doc = {
    version: 2;
    id: string;
    title: string;
    bg: Background;
    elements: El[];
};
export type VectorDocument = Doc;
export type VectorElement = El;
export const local_2ad1ab77a494 = (e: {
    kind: Kind;
}) => e.kind === "arrow" || e.kind === "line";
export const isInk = (e: {
    kind: Kind;
}) => e.kind === "pen" || e.kind === "highlighter";
export const isGeo = (e: {
    kind: Kind;
}) => (GEO_KINDS as readonly string[]).includes(e.kind);
export const isSection = (e: {
    kind: Kind;
}) => e.kind === "section";
export const canRotate = (e: {
    kind: Kind;
}) => !local_2ad1ab77a494(e) && !isSection(e);
export const canSketch = (e: {
    kind: Kind;
}) => isGeo(e) || local_2ad1ab77a494(e);
export const hasLabel = (e: {
    kind: Kind;
}) => isGeo(e) || e.kind === "sticky" || e.kind === "text" || local_2ad1ab77a494(e) || isSection(e);
export type Style = {
    color: string;
    fill: Fill;
    size: Size;
    weight: Size;
    align: Align;
    font: FontFace;
    sketch: 0 | Sketch;
    route: Route;
    start: Head;
    end: Head;
};
export function defaults(kind: Kind): Style {
    return {
        color: kind === "sticky" ? "yellow" : kind === "text" || isInk({ kind }) ? "ink" : (local_2ad1ab77a494({ kind }) || kind === "section") ? "gray" : "blue",
        fill: (kind === "sticky" ? "solid" : isGeo({ kind }) ? "soft" : "none") as Fill,
        font: "sans" as FontFace, sketch: 0 as 0 | Sketch,
        size: "m" as Size, weight: "m" as Size, align: (kind === "text" ? "l" : "c") as Align,
        route: "elbow" as Route, start: "none" as Head, end: (kind === "arrow" ? "arrow" : "none") as Head,
    };
}
export function style(e: El): Style {
    const d = defaults(e.kind);
    return { color: e.color ?? d.color, fill: e.fill ?? d.fill, size: e.size ?? d.size, weight: e.weight ?? d.weight, align: e.align ?? d.align,
        font: e.font ?? d.font, sketch: e.sketch ?? d.sketch, route: e.route ?? d.route, start: e.start ?? d.start, end: e.end ?? d.end };
}
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const ident = (v: unknown): v is string => typeof v === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(v) && !["__proto__", "constructor", "prototype"].includes(v);
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export const r1 = (n: number) => Math.round(n * 10) / 10 || 0;
const hex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
const colour = (v: unknown) => typeof v === "string" && ((COLORS as readonly string[]).includes(v) || hex(v)) ? v.toLowerCase() : undefined;
const pick = <T extends string>(v: unknown, allowed: readonly T[]) => (allowed as readonly unknown[]).includes(v) ? v as T : undefined;
export const bytes = (v: unknown) => new TextEncoder().encode(JSON.stringify(v)).byteLength;
export function imageUrl(v: unknown): string | undefined {
    if (typeof v !== "string" || v.length > 2000)
        return;
    try {
        const u = new URL(v);
        if (u.protocol === "https:" && !u.username && !u.password)
            return u.href;
    }
    catch { }
}
function canonical(e: El): El {
    const d = defaults(e.kind), out: El = { id: e.id, kind: e.kind, x: r1(e.x), y: r1(e.y), w: r1(e.w), h: r1(e.h) };
    if (e.color && e.color !== d.color)
        out.color = e.color;
    if (e.fill && e.fill !== d.fill && e.kind !== "sticky")
        out.fill = e.fill;
    if (e.text)
        out.text = e.text;
    if (e.size && e.size !== d.size)
        out.size = e.size;
    if (e.align && e.align !== d.align)
        out.align = e.align;
    if (e.bold)
        out.bold = true;
    if (e.font && hasLabel(e))
        out.font = e.font;
    if (e.weight && e.weight !== d.weight)
        out.weight = e.weight;
    if (e.dash)
        out.dash = e.dash;
    if (e.sketch && canSketch(e))
        out.sketch = e.sketch;
    if (e.rotation)
        out.rotation = r1(e.rotation);
    if (e.opacity !== undefined && e.opacity < 1)
        out.opacity = Math.round(e.opacity * 100) / 100;
    if (e.locked)
        out.locked = true;
    if (e.hidden)
        out.hidden = true;
    if (e.group)
        out.group = e.group;
    if (local_2ad1ab77a494(e)) {
        if (e.from)
            out.from = e.from;
        if (e.to)
            out.to = e.to;
        if (e.from && e.fromSide)
            out.fromSide = e.fromSide;
        if (e.to && e.toSide)
            out.toSide = e.toSide;
        if (!e.from && e.a)
            out.a = [r1(e.a[0]), r1(e.a[1])];
        if (!e.to && e.b)
            out.b = [r1(e.b[0]), r1(e.b[1])];
        if (e.route && e.route !== d.route)
            out.route = e.route;
        if (e.start && e.start !== d.start)
            out.start = e.start;
        if (e.end && e.end !== d.end)
            out.end = e.end;
        if (e.via && (e.route ?? d.route) !== "elbow")
            out.via = e.via.map(r1);
    }
    if (isInk(e)) {
        out.pts = e.pts!.map(r1);
        if (e.pen)
            out.pen = true;
    }
    if (e.kind === "image")
        out.src = e.src;
    return out;
}
function readV2(raw: Record<string, unknown>): El | undefined {
    if (!ident(raw.id) || !(KINDS as readonly unknown[]).includes(raw.kind))
        return;
    const kind = raw.kind as Kind;
    const num = (v: unknown, lo: number, hi: number, fallback: number) => finite(v) ? clamp(v, lo, hi) : fallback;
    const e: El = { id: raw.id, kind, x: num(raw.x, -WORLD, WORLD, 0), y: num(raw.y, -WORLD, WORLD, 0), w: num(raw.w, 0, WORLD, 0), h: num(raw.h, 0, WORLD, 0) };
    e.color = colour(raw.color);
    e.fill = pick(raw.fill, isGeo(e) ? FILLS : ["none", "soft", "solid"] as const);
    if (typeof raw.text === "string" && hasLabel(e))
        e.text = raw.text.slice(0, isSection(e) ? SECTION_TEXT_MAX : CANVAS_TEXT_MAX);
    if (hasLabel(e))
        e.font = pick(raw.font, ["hand", "mono"] as const);
    if (canSketch(e) && (raw.sketch === 1 || raw.sketch === 2))
        e.sketch = raw.sketch;
    e.size = pick(raw.size, SIZES);
    e.align = pick(raw.align, ["l", "c", "r"] as const);
    if (raw.bold === true)
        e.bold = true;
    e.weight = pick(raw.weight, SIZES);
    e.dash = pick(raw.dash, ["dashed", "dotted"] as const);
    if (finite(raw.rotation))
        e.rotation = clamp(raw.rotation, -360, 360);
    if (finite(raw.opacity))
        e.opacity = clamp(raw.opacity, 0.05, 1);
    if (raw.locked === true)
        e.locked = true;
    if (raw.hidden === true)
        e.hidden = true;
    if (ident(raw.group))
        e.group = raw.group;
    if (local_2ad1ab77a494(e)) {
        if (ident(raw.from))
            e.from = raw.from;
        if (ident(raw.to))
            e.to = raw.to;
        e.fromSide = pick(raw.fromSide, ["t", "r", "b", "l"] as const);
        e.toSide = pick(raw.toSide, ["t", "r", "b", "l"] as const);
        const pair = (v: unknown): [
            number,
            number
        ] | undefined => Array.isArray(v) && v.length === 2 && finite(v[0]) && finite(v[1]) ? [clamp(v[0], -WORLD, WORLD), clamp(v[1], -WORLD, WORLD)] : undefined;
        e.a = pair(raw.a);
        e.b = pair(raw.b);
        e.route = pick(raw.route, ["elbow", "straight", "curve"] as const);
        e.start = pick(raw.start, HEADS);
        e.end = pick(raw.end, HEADS);
        if (raw.via !== undefined) {
            if (!Array.isArray(raw.via) || raw.via.length < 2 || raw.via.length > 32 || raw.via.length % 2 || !raw.via.every(finite))
                return;
            e.via = raw.via.map(n => clamp(n as number, -WORLD, WORLD));
        }
        if ((!e.from && !e.a) || (!e.to && !e.b))
            return;
    }
    if (isInk(e)) {
        if (raw.pen === true)
            e.pen = true;
        const stride = e.pen ? 3 : 2, pts = raw.pts;
        if (!Array.isArray(pts) || !pts.length || pts.length % stride || pts.length / stride > CANVAS_MAX_POINTS || !pts.every(finite))
            return;
        e.pts = pts.map((n, i) => e.pen && i % 3 === 2 ? clamp(Math.round(n as number), 0, 100) : clamp(n as number, -WORLD, WORLD));
    }
    if (kind === "image") {
        e.src = imageUrl(raw.src);
        if (!e.src)
            return;
    }
    if (isSection(e)) {
        if (e.w <= 0 || e.h <= 0 || r1(e.w) <= 0 || r1(e.h) <= 0)
            return;
        e.fill = undefined;
        e.size = undefined;
        e.align = undefined;
        e.bold = undefined;
        e.weight = undefined;
        e.dash = undefined;
        e.rotation = undefined;
        e.group = undefined;
    }
    return e;
}
export const LIGHT: Record<ColorToken, {
    stroke: string;
    soft: string;
    solid: string;
    text: string;
}> = {
    ink: { stroke: "#1f2328", soft: "#eceef0", solid: "#1f2328", text: "#1f2328" },
    gray: { stroke: "#8b95a1", soft: "#eef0f3", solid: "#9aa4b0", text: "#1f2328" },
    red: { stroke: "#e5484d", soft: "#fde8e8", solid: "#f2555a", text: "#1f2328" },
    orange: { stroke: "#ee7d32", soft: "#fdeedf", solid: "#f5a462", text: "#1f2328" },
    yellow: { stroke: "#e2a52b", soft: "#fdf3d6", solid: "#ffe28a", text: "#1f2328" },
    green: { stroke: "#2f9e62", soft: "#e2f5e9", solid: "#8fd9ac", text: "#1f2328" },
    teal: { stroke: "#1b9aa0", soft: "#dff4f4", solid: "#83d7d4", text: "#1f2328" },
    blue: { stroke: "#3b7cf4", soft: "#e3edfe", solid: "#9dc0fb", text: "#1f2328" },
    violet: { stroke: "#8b5cf6", soft: "#efe8fe", solid: "#c5b0fb", text: "#1f2328" },
    pink: { stroke: "#e0569a", soft: "#fce6f1", solid: "#f5a8cc", text: "#1f2328" },
};
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function nearest(h: string): ColorToken {
    const [r, g, b] = rgb(h);
    let best: ColorToken = "ink", score = Infinity;
    for (const t of COLORS)
        for (const sample of [LIGHT[t].stroke, LIGHT[t].solid]) {
            const [R, G, B] = rgb(sample), d = (r - R) ** 2 * 0.3 + (g - G) ** 2 * 0.59 + (b - B) ** 2 * 0.11;
            if (d < score) {
                score = d;
                best = t;
            }
        }
    return best;
}
const light = (h: string) => { const [r, g, b] = rgb(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 225; };
const nearestSize = (v: number, table: Record<Size, number>) => SIZES.reduce((best, s) => Math.abs(table[s] - v) < Math.abs(table[best] - v) ? s : best, "m" as Size);
const V1_FONT: Record<Size, number> = { s: 13, m: 16, l: 22, xl: 32 };
const V1_WIDTH: Record<Size, number> = { s: 1.5, m: 2.5, l: 4, xl: 7 };
function fromV1(v: Record<string, unknown>): Doc | undefined {
    if (!ident(v.id) || !Array.isArray(v.elements) || v.elements.length > 160 || bytes(v) > 48 * 1024)
        return;
    const out: El[] = [], ids = new Set<string>();
    const num = (x: unknown, fallback: number, lo: number, hi: number) => finite(x) ? clamp(x, lo, hi) : fallback;
    const v1Kinds = ["rectangle", "rounded", "ellipse", "diamond", "triangle", "hexagon", "database", "parallelogram", "sticky", "text", "pen", "highlighter", "line", "arrow", "image"];
    for (const raw of v.elements) {
        if (!record(raw) || !ident(raw.id) || ids.has(raw.id) || !v1Kinds.includes(raw.kind as string))
            return;
        ids.add(raw.id);
        const kind = raw.kind as Kind;
        const e: El = { id: raw.id, kind, x: num(raw.x, 0, -20000, 20000), y: num(raw.y, 0, -20000, 20000), w: num(raw.w, 160, 1, 10000), h: num(raw.h, 88, 1, 10000) };
        const stroke = hex(raw.stroke) ? raw.stroke : "#6366f1", fill = hex(raw.fill) ? raw.fill : "none", ink = hex(raw.ink) ? raw.ink : "#1e293b";
        if (kind === "sticky")
            e.color = nearest(fill === "none" ? "#fef3c7" : fill);
        else if (kind === "text")
            e.color = nearest(ink);
        else
            e.color = nearest(stroke);
        if (isGeo(e))
            e.fill = fill === "none" ? "none" : light(fill) ? "soft" : "solid";
        if (typeof raw.text === "string" && raw.text)
            e.text = raw.text.slice(0, 2000);
        e.size = nearestSize(num(raw.fontSize, 18, 8, 120), V1_FONT);
        e.align = raw.align === "left" ? "l" : raw.align === "right" ? "r" : "c";
        if (raw.bold === true)
            e.bold = true;
        e.weight = nearestSize(num(raw.width, 2, 0, 48), isInk(e) && kind === "highlighter" ? { s: 14, m: 20, l: 30, xl: 44 } : V1_WIDTH);
        if (raw.dashed === true)
            e.dash = "dashed";
        const rotation = num(raw.rotation, 0, -360, 360);
        if (rotation)
            e.rotation = rotation;
        const opacity = num(raw.opacity, 1, 0.05, 1);
        if (opacity < 1 && kind !== "highlighter")
            e.opacity = opacity;
        if (raw.locked === true)
            e.locked = true;
        if (raw.hidden === true)
            e.hidden = true;
        if (ident(raw.group))
            e.group = raw.group;
        const points = Array.isArray(raw.points) ? raw.points : null;
        if (isInk(e) || local_2ad1ab77a494(e)) {
            if (!points || !points.length || points.length > 800)
                return;
            for (const p of points)
                if (!record(p) || !finite(p.x) || !finite(p.y))
                    return;
        }
        if (isInk(e))
            e.pts = (points as Point[]).flatMap(p => [clamp(p.x, -20000, 20000), clamp(p.y, -20000, 20000)]);
        if (local_2ad1ab77a494(e)) {
            const pts = points as Point[], first = pts[0], last = pts[pts.length - 1];
            if (ident(raw.from))
                e.from = raw.from;
            else
                e.a = [e.x + first.x, e.y + first.y];
            if (ident(raw.to))
                e.to = raw.to;
            else
                e.b = [e.x + last.x, e.y + last.y];
            e.route = raw.routing === "elbow" ? "elbow" : raw.routing === "curve" ? "curve" : "straight";
            e.start = raw.startArrow === true ? "arrow" : "none";
            e.end = raw.endArrow === true ? "arrow" : "none";
            e.x = e.y = e.w = e.h = 0;
        }
        if (kind === "image") {
            e.src = imageUrl(raw.src);
            if (!e.src)
                return;
        }
        out.push(e);
    }
    return finish({ version: 2, id: v.id, title: typeof v.title === "string" ? v.title.slice(0, 100) : "Untitled canvas", bg: v.grid === true ? "dots" : "none", elements: out });
}
function finish(doc: Doc): Doc | undefined {
    const anchors = new Set(doc.elements.filter(e => !local_2ad1ab77a494(e) && !isSection(e)).map(e => e.id));
    const elements: El[] = [];
    for (const e of doc.elements) {
        if (local_2ad1ab77a494(e) && ((e.from && !anchors.has(e.from)) || (e.to && !anchors.has(e.to))))
            continue;
        elements.push(canonical(e));
    }
    const clean: Doc = { version: 2, id: doc.id, title: doc.title, bg: doc.bg, elements };
    return elements.length <= CANVAS_MAX_OBJECTS && bytes(clean) <= CANVAS_MAX_BYTES ? clean : undefined;
}
export function sanitize(v: unknown): Doc | undefined {
    if (!record(v))
        return;
    if (v.version === 1)
        return fromV1(v);
    if (v.version !== 2 || !ident(v.id) || !Array.isArray(v.elements) || v.elements.length > CANVAS_MAX_OBJECTS || bytes(v) > CANVAS_MAX_BYTES)
        return;
    const elements: El[] = [], ids = new Set<string>();
    for (const raw of v.elements) {
        if (!record(raw))
            return;
        const e = readV2(raw);
        if (!e || ids.has(e.id))
            return;
        ids.add(e.id);
        elements.push(e);
    }
    const bg = pick(v.bg, ["dots", "lines", "grid", "none"] as const) ?? "dots";
    return finish({ version: 2, id: v.id, title: typeof v.title === "string" ? v.title.slice(0, 100) : "Untitled canvas", bg, elements });
}
export const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 16);
export function emptyDoc(title = "Untitled canvas", bg: Background = "dots"): Doc {
    return { version: 2, id: crypto.randomUUID(), title, bg, elements: [] };
}
export function make(kind: Kind, at: Partial<El> = {}): El {
    return { id: newId(), kind, x: 0, y: 0, w: 0, h: 0, ...at } as El;
}
export function remove(doc: Doc, ids: Iterable<string>): Doc {
    const gone = new Set(ids);
    return { ...doc, elements: doc.elements.filter(e => !gone.has(e.id) && !gone.has(e.from ?? "") && !gone.has(e.to ?? "")) };
}
export function duplicate(elements: El[], dx: number, dy: number, endOf: (e: El, end: "a" | "b") => [
    number,
    number
]): El[] {
    const ids = new Map(elements.map(e => [e.id, newId()])), groups = new Map<string, string>();
    return elements.map(e => {
        const next: El = { ...e, id: ids.get(e.id)!, locked: undefined, group: undefined };
        if (e.group) {
            if (!groups.has(e.group))
                groups.set(e.group, newId());
            next.group = groups.get(e.group);
        }
        if (!local_2ad1ab77a494(e))
            return { ...next, x: e.x + dx, y: e.y + dy };
        if (e.via)
            next.via = e.via.map((n, i) => n + (i % 2 ? dy : dx));
        const moved = (p: [
            number,
            number
        ]): [
            number,
            number
        ] => [p[0] + dx, p[1] + dy];
        const keepFrom = !!e.from && ids.has(e.from), keepTo = !!e.to && ids.has(e.to);
        next.from = keepFrom ? ids.get(e.from!) : undefined;
        next.fromSide = keepFrom ? e.fromSide : undefined;
        next.a = keepFrom ? undefined : moved(endOf(e, "a"));
        next.to = keepTo ? ids.get(e.to!) : undefined;
        next.toSide = keepTo ? e.toSide : undefined;
        next.b = keepTo ? undefined : moved(endOf(e, "b"));
        return next;
    });
}
