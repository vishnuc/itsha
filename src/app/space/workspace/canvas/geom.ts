import { canRotate, local_2ad1ab77a494, isInk, isSection, SECTION_TITLE, style, type Doc, type El, type Head, type Point, type Side, type Size } from "./doc.ts";
export type Box = {
    x: number;
    y: number;
    w: number;
    h: number;
};
export const LABEL_PX: Record<Size, number> = { s: 12, m: 14, l: 18, xl: 24 };
export const TEXT_PX: Record<Size, number> = { s: 14, m: 20, l: 28, xl: 40 };
export const LINE_PX: Record<Size, number> = { s: 1.25, m: 2, l: 3, xl: 4.5 };
export const OUTLINE_PX: Record<Size, number> = { s: 1, m: 1.5, l: 2.5, xl: 4 };
export const INK_PX: Record<Size, number> = { s: 3, m: 4.5, l: 6, xl: 11 };
export const HIGHLIGHT_PX: Record<Size, number> = { s: 16, m: 24, l: 34, xl: 46 };
export const fontPx = (e: El) => e.kind === "section" ? 14 : (e.kind === "text" ? TEXT_PX : LABEL_PX)[style(e).size];
export const inkPx = (e: El) => (e.kind === "highlighter" ? HIGHLIGHT_PX : INK_PX)[style(e).weight];
export const center = (b: Box): Point => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export function union(boxes: Box[]): Box | null {
    if (!boxes.length)
        return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const b of boxes) {
        x0 = Math.min(x0, b.x);
        y0 = Math.min(y0, b.y);
        x1 = Math.max(x1, b.x + b.w);
        y1 = Math.max(y1, b.y + b.h);
    }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
export const contains = (outer: Box, inner: Box) => inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;
export const overlaps = (a: Box, b: Box) => a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.h && b.y <= a.y + a.h;
export const grow = (b: Box, n: number): Box => ({ x: b.x - n, y: b.y - n, w: b.w + n * 2, h: b.h + n * 2 });
export function rotate(p: Point, c: Point, degrees: number): Point {
    if (!degrees)
        return p;
    const a = degrees * Math.PI / 180, x = p.x - c.x, y = p.y - c.y;
    return { x: c.x + x * Math.cos(a) - y * Math.sin(a), y: c.y + x * Math.sin(a) + y * Math.cos(a) };
}
export function toWorld(e: El, p: Point): Point {
    return rotate({ x: e.x + p.x, y: e.y + p.y }, center(e), canRotate(e) ? e.rotation ?? 0 : 0);
}
export function toLocal(e: El, p: Point): Point {
    const q = rotate(p, center(e), canRotate(e) ? -(e.rotation ?? 0) : 0);
    return { x: q.x - e.x, y: q.y - e.y };
}
export function corners(e: El): Point[] {
    return [{ x: 0, y: 0 }, { x: e.w, y: 0 }, { x: e.w, y: e.h }, { x: 0, y: e.h }].map(p => toWorld(e, p));
}
export function outline(kind: El["kind"], w: number, h: number): string {
    const r = (n: number) => Math.round(n * 100) / 100;
    const rect = (rad: number) => { const q = Math.max(0, Math.min(rad, w / 2, h / 2)); return q ? `M${r(q)} 0H${r(w - q)}A${r(q)} ${r(q)} 0 0 1 ${r(w)} ${r(q)}V${r(h - q)}A${r(q)} ${r(q)} 0 0 1 ${r(w - q)} ${r(h)}H${r(q)}A${r(q)} ${r(q)} 0 0 1 0 ${r(h - q)}V${r(q)}A${r(q)} ${r(q)} 0 0 1 ${r(q)} 0Z` : `M0 0H${r(w)}V${r(h)}H0Z`; };
    switch (kind) {
        case "rounded": return rect(12);
        case "pill": return rect(h / 2);
        case "ellipse": return `M0 ${r(h / 2)}A${r(w / 2)} ${r(h / 2)} 0 1 1 ${r(w)} ${r(h / 2)}A${r(w / 2)} ${r(h / 2)} 0 1 1 0 ${r(h / 2)}Z`;
        case "diamond": return `M${r(w / 2)} 0L${r(w)} ${r(h / 2)}L${r(w / 2)} ${r(h)}L0 ${r(h / 2)}Z`;
        case "triangle": return `M${r(w / 2)} 0L${r(w)} ${r(h)}H0Z`;
        case "hexagon": {
            const i = Math.min(w * 0.2, h * 0.5);
            return `M${r(i)} 0H${r(w - i)}L${r(w)} ${r(h / 2)}L${r(w - i)} ${r(h)}H${r(i)}L0 ${r(h / 2)}Z`;
        }
        case "parallelogram": {
            const s = Math.min(w * 0.18, h * 0.6);
            return `M${r(s)} 0H${r(w)}L${r(w - s)} ${r(h)}H0Z`;
        }
        case "database": {
            const ry = Math.min(h * 0.14, w * 0.25);
            return `M0 ${r(ry)}A${r(w / 2)} ${r(ry)} 0 0 1 ${r(w)} ${r(ry)}V${r(h - ry)}A${r(w / 2)} ${r(ry)} 0 0 1 0 ${r(h - ry)}Z`;
        }
        case "document": {
            const wave = Math.min(h * 0.14, 14);
            return `M0 0H${r(w)}V${r(h - wave)}C${r(w * 0.75)} ${r(h - wave * 2.2)} ${r(w * 0.5)} ${r(h + wave * 0.6)} 0 ${r(h - wave * 0.4)}Z`;
        }
        case "subprocess":
        case "storage": return rect(0);
        case "manual": return `M0 ${r(h * .22)}L${r(w)} 0V${r(h)}H0Z`;
        case "trapezoid": return `M0 0H${r(w)}L${r(w * .82)} ${r(h)}H${r(w * .18)}Z`;
        case "delay": return `M0 0H${r(w * .55)}C${r(w * 1.15)} 0 ${r(w * 1.15)} ${r(h)} ${r(w * .55)} ${r(h)}H0Z`;
        case "display": return `M${r(w * .18)} 0H${r(w * .78)}C${r(w * 1.07)} 0 ${r(w * 1.07)} ${r(h)} ${r(w * .78)} ${r(h)}H${r(w * .18)}L0 ${r(h / 2)}Z`;
        case "offpage": return `M0 0H${r(w)}V${r(h * .65)}L${r(w / 2)} ${r(h)}L0 ${r(h * .65)}Z`;
        case "merge": return `M0 0H${r(w)}L${r(w / 2)} ${r(h)}Z`;
        case "docs": return `M${r(w * .12)} 0H${r(w)}V${r(h * .8)}L${r(w * .94)} ${r(h * .82)}V${r(h * .9)}L${r(w * .88)} ${r(h * .92)}V${r(h * .94)}C${r(w * .65)} ${r(h * .78)} ${r(w * .4)} ${r(h * 1.08)} 0 ${r(h * .94)}V${r(h * .16)}H${r(w * .06)}V${r(h * .08)}H${r(w * .12)}Z`;
        case "tape": return `M0 ${r(h * .1)}C${r(w * .35)} ${r(-h * .2)} ${r(w * .65)} ${r(h * .4)} ${r(w)} ${r(h * .1)}V${r(h * .9)}C${r(w * .65)} ${r(h * 1.2)} ${r(w * .35)} ${r(h * .6)} 0 ${r(h * .9)}Z`;
        case "card": return `M${r(w * .18)} 0H${r(w)}V${r(h)}H0V${r(h * .25)}Z`;
        case "junction": return outline("ellipse", w, h);
        case "star": {
            let d = "";
            for (let i = 0; i < 10; i++) {
                const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? .43 : 1;
                d += `${i ? "L" : "M"}${r(w / 2 + Math.cos(a) * w / 2 * k)} ${r(h / 2 + Math.sin(a) * h / 2 * k)}`;
            }
            return d + "Z";
        }
        case "cloud": return `M${r(w * .18)} ${r(h * .8)}C${r(0)} ${r(h * .8)} ${r(0)} ${r(h * .35)} ${r(w * .15)} ${r(h * .33)}C${r(w * .08)} ${r(0)} ${r(w * .4)} ${r(0)} ${r(w * .48)} ${r(h * .14)}C${r(w * .62)} ${r(0)} ${r(w * .89)} 0 ${r(w * .85)} ${r(h * .28)}C${r(w)} ${r(h * .25)} ${r(w)} ${r(h * .75)} ${r(w * .85)} ${r(h * .78)}C${r(w * .86)} ${r(h)} ${r(w * .55)} ${r(h)} ${r(w * .48)} ${r(h * .87)}C${r(w * .34)} ${r(h)} ${r(w * .14)} ${r(h)} ${r(w * .18)} ${r(h * .8)}Z`;
        case "bubble": return `M${r(w * .12)} 0H${r(w * .88)}C${r(w)} 0 ${r(w)} 0 ${r(w)} ${r(h * .16)}V${r(h * .64)}C${r(w)} ${r(h * .8)} ${r(w)} ${r(h * .8)} ${r(w * .88)} ${r(h * .8)}H${r(w * .38)}L${r(w * .18)} ${r(h)}V${r(h * .8)}H${r(w * .12)}C0 ${r(h * .8)} 0 ${r(h * .8)} 0 ${r(h * .64)}V${r(h * .16)}C0 0 0 0 ${r(w * .12)} 0Z`;
        case "octagon": return `M${r(w * .22)} 0H${r(w * .78)}L${r(w)} ${r(h * .22)}V${r(h * .78)}L${r(w * .78)} ${r(h)}H${r(w * .22)}L0 ${r(h * .78)}V${r(h * .22)}Z`;
        case "cross": return `M${r(w * .34)} 0H${r(w * .66)}V${r(h * .34)}H${r(w)}V${r(h * .66)}H${r(w * .66)}V${r(h)}H${r(w * .34)}V${r(h * .66)}H0V${r(h * .34)}H${r(w * .34)}Z`;
        case "chevron": return `M0 0H${r(w * .7)}L${r(w)} ${r(h / 2)}L${r(w * .7)} ${r(h)}H0L${r(w * .3)} ${r(h / 2)}Z`;
        case "blockarrow": return `M0 ${r(h * .25)}H${r(w * .62)}V0L${r(w)} ${r(h / 2)}L${r(w * .62)} ${r(h)}V${r(h * .75)}H0Z`;
        case "section": return rect(12);
        case "sticky": return rect(3);
        default: return rect(4);
    }
}
export const databaseRim = (w: number, h: number) => { const ry = Math.min(h * 0.14, w * 0.25); return `M0 ${ry}A${w / 2} ${ry} 0 0 0 ${w} ${ry}`; };
function reach(kind: El["kind"], w: number, h: number, dx: number, dy: number): number {
    const rx = w / 2, ry = h / 2, ax = Math.abs(dx), ay = Math.abs(dy);
    if (!ax && !ay)
        return 0;
    switch (kind) {
        case "ellipse": return 1 / Math.sqrt((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry));
        case "diamond": return 1 / (ax / rx + ay / ry);
        default: return Math.min(ax ? rx / ax : Infinity, ay ? ry / ay : Infinity);
    }
}
export function boundaryToward(e: El, toward: Point): Point {
    if (newOutline(e))
        return toWorld(e, polygonBoundary(shapePolygon(e), { x: e.w / 2, y: e.h / 2 }, toLocal(e, toward)));
    const c = center(e), local = rotate(toward, c, -(e.rotation ?? 0)), dx = local.x - c.x, dy = local.y - c.y;
    const k = reach(e.kind, e.w, e.h, dx, dy);
    return rotate({ x: c.x + dx * k, y: c.y + dy * k }, c, e.rotation ?? 0);
}
const NORMAL: Record<Side, Point> = { t: { x: 0, y: -1 }, r: { x: 1, y: 0 }, b: { x: 0, y: 1 }, l: { x: -1, y: 0 } };
export function sidePoint(e: El, side: Side): Point {
    const c = center(e), n = NORMAL[side];
    if (newOutline(e))
        return boundaryToward(e, toWorld(e, { x: e.w / 2 + n.x * e.w, y: e.h / 2 + n.y * e.h }));
    let x = c.x + n.x * e.w / 2, y = c.y + n.y * e.h / 2;
    if (e.kind === "triangle" && (side === "l" || side === "r"))
        x = c.x + n.x * e.w / 4;
    if (e.kind === "parallelogram" && (side === "l" || side === "r")) {
        const s = Math.min(e.w * 0.18, e.h * 0.6);
        x = c.x + n.x * (e.w / 2 - s / 2);
    }
    if (e.kind === "document" && side === "b")
        y = e.y + e.h - Math.min(e.h * 0.14, 14) * 0.7;
    return rotate({ x, y }, c, e.rotation ?? 0);
}
export const SIDES: Side[] = ["t", "r", "b", "l"];
export function facing(from: Box & {
    rotation?: number;
}, to: Point): Side {
    const c = center(from), q = rotate(to, c, -(from.rotation ?? 0)), dx = q.x - c.x, dy = q.y - c.y;
    return Math.abs(dx) / Math.max(1, from.w) + 0.001 >= Math.abs(dy) / Math.max(1, from.h) ? (dx >= 0 ? "r" : "l") : (dy >= 0 ? "b" : "t");
}
export function autoSides(a: Box & {
    rotation?: number;
}, b: Box & {
    rotation?: number;
}): [
    Side,
    Side
] {
    if (a.rotation || b.rotation) {
        const aa = rotatedBox(a), bb = rotatedBox(b), [sa, sb] = autoSides(aa, bb);
        return [localSide(sa, a.rotation ?? 0), localSide(sb, b.rotation ?? 0)];
    }
    const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w)), gapY = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
    const ca = center(a), cb = center(b);
    if (gapX > 0 && (gapY <= 0 || gapX + 1 > gapY))
        return cb.x >= ca.x ? ["r", "l"] : ["l", "r"];
    if (gapY > 0)
        return cb.y >= ca.y ? ["b", "t"] : ["t", "b"];
    return Math.abs(cb.x - ca.x) >= Math.abs(cb.y - ca.y) ? (cb.x >= ca.x ? ["r", "l"] : ["l", "r"]) : (cb.y >= ca.y ? ["b", "t"] : ["t", "b"]);
}
export type Route = {
    pts: Point[];
    d: string;
    curve?: [
        Point,
        Point,
        Point,
        Point
    ];
    curves?: [
        Point,
        Point,
        Point,
        Point
    ][];
    samples?: Point[];
    start: Point;
    end: Point;
    startDir: Point;
    endDir: Point;
    label: Point;
};
type Ends = {
    a: Point;
    b: Point;
    da: Point | null;
    db: Point | null;
};
export function ends(e: El, byId: Map<string, El>): Ends {
    const bound = (id: string | undefined) => { const s = id ? byId.get(id) : undefined; return s && !isSection(s) ? s : undefined; };
    const A = bound(e.from), B = bound(e.to);
    const route = style(e).route;
    const freeA: Point = e.a ? { x: e.a[0], y: e.a[1] } : { x: 0, y: 0 }, freeB: Point = e.b ? { x: e.b[0], y: e.b[1] } : { x: 0, y: 0 };
    let sa: Side | undefined = e.fromSide, sb: Side | undefined = e.toSide;
    if (A && B && (!sa || !sb)) {
        const [x, y] = autoSides(A, B);
        sa ??= x;
        sb ??= y;
    }
    if (A && !B && !sa)
        sa = route === "straight" ? undefined : facing(A, freeB);
    if (B && !A && !sb)
        sb = route === "straight" ? undefined : facing(B, freeA);
    const target = (other: El | undefined, free: Point) => other ? center(other) : free;
    const via = route !== "elbow" ? e.via : undefined;
    const ta = via?.length ? { x: via[0], y: via[1] } : target(B, freeB), tb = via?.length ? { x: via[via.length - 2], y: via[via.length - 1] } : target(A, freeA);
    const floating = route === "straight" || (route === "curve" && !!via?.length);
    const a = A ? (sa && !(floating && !e.fromSide) ? sidePoint(A, sa) : boundaryToward(A, ta)) : freeA;
    const b = B ? (sb && !(floating && !e.toSide) ? sidePoint(B, sb) : boundaryToward(B, tb)) : freeB;
    return { a, b, da: A && sa ? NORMAL[worldSide(A, sa)] : null, db: B && sb ? NORMAL[worldSide(B, sb)] : null };
}
const same = (p: Point, q: Point) => Math.abs(p.x - q.x) < 0.01 && Math.abs(p.y - q.y) < 0.01;
function simplify(pts: Point[]): Point[] {
    const out: Point[] = [];
    for (const p of pts) {
        if (out.length && same(out[out.length - 1], p))
            continue;
        if (out.length >= 2) {
            const a = out[out.length - 2], b = out[out.length - 1];
            if ((Math.abs(a.x - b.x) < 0.01 && Math.abs(b.x - p.x) < 0.01) || (Math.abs(a.y - b.y) < 0.01 && Math.abs(b.y - p.y) < 0.01)) {
                out[out.length - 1] = p;
                continue;
            }
        }
        out.push(p);
    }
    return out;
}
const segHitsBox = (p: Point, q: Point, b: Box) => {
    if (Math.abs(p.y - q.y) < 0.01)
        return p.y > b.y + 0.5 && p.y < b.y + b.h - 0.5 && Math.max(p.x, q.x) > b.x + 0.5 && Math.min(p.x, q.x) < b.x + b.w - 0.5;
    return p.x > b.x + 0.5 && p.x < b.x + b.w - 0.5 && Math.max(p.y, q.y) > b.y + 0.5 && Math.min(p.y, q.y) < b.y + b.h - 0.5;
};
const STUB = 24;
function elbow(n: Ends, boxes: Box[]): Point[] {
    const { a, b } = n;
    const da = n.da ?? (Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? { x: Math.sign(b.x - a.x) || 1, y: 0 } : { x: 0, y: Math.sign(b.y - a.y) || 1 });
    const db = n.db ?? (Math.abs(a.x - b.x) >= Math.abs(a.y - b.y) ? { x: Math.sign(a.x - b.x) || 1, y: 0 } : { x: 0, y: Math.sign(a.y - b.y) || 1 });
    const a1 = { x: a.x + da.x * STUB, y: a.y + da.y * STUB }, b1 = { x: b.x + db.x * STUB, y: b.y + db.y * STUB };
    const mx = (a1.x + b1.x) / 2, my = (a1.y + b1.y) / 2;
    const middles: Point[][] = [
        [{ x: b1.x, y: a1.y }], [{ x: a1.x, y: b1.y }],
        [{ x: mx, y: a1.y }, { x: mx, y: b1.y }], [{ x: a1.x, y: my }, { x: b1.x, y: my }]
    ];
    const direct: Point[][] = [];
    if (da.x && db.x && da.x === -db.x && (b.x - a.x) * da.x > 0)
        direct.push([a, { x: (a.x + b.x) / 2, y: a.y }, { x: (a.x + b.x) / 2, y: b.y }, b]);
    if (da.y && db.y && da.y === -db.y && (b.y - a.y) * da.y > 0)
        direct.push([a, { x: a.x, y: (a.y + b.y) / 2 }, { x: b.x, y: (a.y + b.y) / 2 }, b]);
    if (da.x && db.y && (b.x - a.x) * da.x > 0 && (a.y - b.y) * db.y > 0)
        direct.push([a, { x: b.x, y: a.y }, b]);
    if (da.y && db.x && (b.y - a.y) * da.y > 0 && (a.x - b.x) * db.x > 0)
        direct.push([a, { x: a.x, y: b.y }, b]);
    const candidates = [...direct, ...middles.map(m => [a, a1, ...m, b1, b])].map(simplify);
    let best = candidates[0], score = Infinity;
    for (const c of candidates) {
        let s = (c.length - 2) * 1000;
        for (let i = 0; i < c.length - 1; i++) {
            s += Math.abs(c[i + 1].x - c[i].x) + Math.abs(c[i + 1].y - c[i].y);
            if (i > 0 && i < c.length - 2)
                for (const box of boxes)
                    if (segHitsBox(c[i], c[i + 1], grow(box, 1)))
                        s += 5000;
            if (i === 0 && ((c[1].x - c[0].x) * da.x + (c[1].y - c[0].y) * da.y) < -0.01)
                s += 8000;
            if (i === c.length - 2 && ((c[i].x - c[i + 1].x) * db.x + (c[i].y - c[i + 1].y) * db.y) < -0.01)
                s += 8000;
        }
        if (s < score) {
            score = s;
            best = c;
        }
    }
    return best;
}
export function roundedPath(pts: Point[], radius = 10): string {
    if (pts.length < 2)
        return "";
    const f = (n: number) => Math.round(n * 10) / 10;
    let d = `M${f(pts[0].x)} ${f(pts[0].y)}`;
    for (let i = 1; i < pts.length - 1; i++) {
        const p = pts[i - 1], c = pts[i], q = pts[i + 1];
        const r = Math.min(radius, dist(p, c) / 2, dist(c, q) / 2);
        const u = { x: (c.x - p.x) / (dist(p, c) || 1), y: (c.y - p.y) / (dist(p, c) || 1) }, v = { x: (q.x - c.x) / (dist(c, q) || 1), y: (q.y - c.y) / (dist(c, q) || 1) };
        d += `L${f(c.x - u.x * r)} ${f(c.y - u.y * r)}Q${f(c.x)} ${f(c.y)} ${f(c.x + v.x * r)} ${f(c.y + v.y * r)}`;
    }
    const last = pts[pts.length - 1];
    return d + `L${f(last.x)} ${f(last.y)}`;
}
function midpoint(pts: Point[]): Point {
    let total = 0;
    for (let i = 1; i < pts.length; i++)
        total += dist(pts[i - 1], pts[i]);
    let half = total / 2;
    for (let i = 1; i < pts.length; i++) {
        const l = dist(pts[i - 1], pts[i]);
        if (half <= l) {
            const t = l ? half / l : 0;
            return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t };
        }
        half -= l;
    }
    return pts[pts.length - 1] ?? { x: 0, y: 0 };
}
const unit = (p: Point, q: Point) => { const l = dist(p, q) || 1; return { x: (q.x - p.x) / l, y: (q.y - p.y) / l }; };
const routeCache = new WeakMap<El, {
    a?: El;
    b?: El;
    value: Route;
}>();
export function route(e: El, byId: Map<string, El>): Route {
    const a = e.from ? byId.get(e.from) : undefined, b = e.to ? byId.get(e.to) : undefined, cached = routeCache.get(e);
    if (cached && cached.a === a && cached.b === b)
        return cached.value;
    const value = buildRoute(e, byId);
    routeCache.set(e, { a, b, value });
    return value;
}
function buildRoute(e: El, byId: Map<string, El>): Route {
    const n = ends(e, byId), kind = style(e).route;
    const boxes = ([e.from && byId.get(e.from), e.to && byId.get(e.to)].filter(Boolean) as El[]).map(e => e.rotation ? boundsOf(e, byId) : { x: e.x, y: e.y, w: e.w, h: e.h });
    if (kind !== "elbow" && e.via?.length) {
        const pts: Point[] = [n.a];
        for (let i = 0; i < e.via.length; i += 2)
            pts.push({ x: e.via[i], y: e.via[i + 1] });
        pts.push(n.b);
        if (kind === "curve")
            return curveRoute(pts);
        return { pts, d: polylinePath(pts), start: n.a, end: n.b, startDir: unit(pts[1], n.a), endDir: unit(pts[pts.length - 2], n.b), label: midpoint(pts) };
    }
    if (kind === "curve") {
        const k = Math.max(30, Math.min(220, dist(n.a, n.b) * 0.45));
        const da = n.da ?? unit(n.a, n.b), db = n.db ?? unit(n.b, n.a);
        const c1 = { x: n.a.x + da.x * k, y: n.a.y + da.y * k }, c2 = { x: n.b.x + db.x * k, y: n.b.y + db.y * k };
        const f = (v: number) => Math.round(v * 10) / 10;
        return { pts: [n.a, c1, c2, n.b], curve: [n.a, c1, c2, n.b], d: `M${f(n.a.x)} ${f(n.a.y)}C${f(c1.x)} ${f(c1.y)} ${f(c2.x)} ${f(c2.y)} ${f(n.b.x)} ${f(n.b.y)}`,
            start: n.a, end: n.b, startDir: unit(c1, n.a), endDir: unit(c2, n.b), label: midpoint(sampleCurve([n.a, c1, c2, n.b], 64)) };
    }
    const pts = kind === "straight" ? [n.a, n.b] : elbow(n, boxes);
    return { pts, d: roundedPath(pts, 10), start: pts[0], end: pts[pts.length - 1], startDir: unit(pts[1] ?? pts[0], pts[0]), endDir: unit(pts[pts.length - 2] ?? pts[0], pts[pts.length - 1]), label: midpoint(pts) };
}
export function headPath(head: Head, tip: Point, dir: Point, weight: number): {
    d: string;
    filled: boolean;
} | null {
    if (head === "none")
        return null;
    const len = 7 + weight * 2.4, wid = len * 0.62, back = { x: tip.x - dir.x * len, y: tip.y - dir.y * len }, n = { x: -dir.y, y: dir.x };
    const f = (v: number) => Math.round(v * 10) / 10;
    const P = (p: Point) => `${f(p.x)} ${f(p.y)}`;
    const L = { x: back.x + n.x * wid, y: back.y + n.y * wid }, R = { x: back.x - n.x * wid, y: back.y - n.y * wid };
    if (head === "arrow")
        return { d: `M${P(L)}L${P(tip)}L${P(R)}`, filled: false };
    if (head === "triangle")
        return { d: `M${P(L)}L${P(tip)}L${P(R)}Z`, filled: true };
    if (head === "bar")
        return { d: `M${P({ x: tip.x + n.x * wid, y: tip.y + n.y * wid })}L${P({ x: tip.x - n.x * wid, y: tip.y - n.y * wid })}`, filled: false };
    if (head === "crowfoot")
        return { d: `M${P({ x: tip.x + n.x * wid, y: tip.y + n.y * wid })}L${P(back)}L${P({ x: tip.x - n.x * wid, y: tip.y - n.y * wid })}M${P(back)}L${P(tip)}`, filled: false };
    if (head === "circle") {
        const r = Math.max(3, weight * 1.8), c = { x: tip.x - dir.x * r, y: tip.y - dir.y * r };
        return { d: `M${f(c.x - r)} ${f(c.y)}A${f(r)} ${f(r)} 0 1 0 ${f(c.x + r)} ${f(c.y)}A${f(r)} ${f(r)} 0 1 0 ${f(c.x - r)} ${f(c.y)}`, filled: false };
    }
    if (head === "dot") {
        const r = Math.max(3, weight * 1.8), c = { x: tip.x - dir.x * r, y: tip.y - dir.y * r };
        return { d: `M${f(c.x - r)} ${f(c.y)}a${f(r)} ${f(r)} 0 1 0 ${f(r * 2)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-r * 2)} 0`, filled: true };
    }
    const mid = { x: tip.x - dir.x * len * 0.6, y: tip.y - dir.y * len * 0.6 }, far = { x: tip.x - dir.x * len * 1.2, y: tip.y - dir.y * len * 1.2 };
    return { d: `M${P(tip)}L${P({ x: mid.x + n.x * wid * 0.8, y: mid.y + n.y * wid * 0.8 })}L${P(far)}L${P({ x: mid.x - n.x * wid * 0.8, y: mid.y - n.y * wid * 0.8 })}Z`, filled: true };
}
export const headInset = (head: Head, weight: number) => head === "triangle" ? (7 + weight * 2.4) * 0.8 : head === "diamond" ? (7 + weight * 2.4) * 1.1 : (head === "dot") ? Math.max(3, weight * 1.8) : head === "circle" ? Math.max(3, weight * 1.8) * 2 : 0;
export function boundsOf(e: El, byId: Map<string, El>): Box {
    if (local_2ad1ab77a494(e)) {
        const r = route(e, byId), pts = r.samples ?? (r.curve ? sampleCurve(r.curve, 64) : r.pts);
        return union(pts.map(p => ({ x: p.x, y: p.y, w: 0, h: 0 })))!;
    }
    if (isInk(e)) {
        const pad = e.pen ? 1 + 1.2 * inkPx(e) : inkPx(e) / 2;
        const b = union(inkPoints(e).map(p => ({ ...p, w: 0, h: 0 }))) ?? rotatedBox(e);
        return grow(b, pad);
    }
    if (canRotate(e) && e.rotation) {
        const poly = e.kind === "image" || e.kind === "text" ? corners(e) : shapePolygon(e).map(p => toWorld(e, p));
        return union(poly.map(p => ({ ...p, w: 0, h: 0 }))) ?? rotatedBox(e);
    }
    return { x: e.x, y: e.y, w: e.w, h: e.h };
}
export function segDist(p: Point, a: Point, b: Point): number {
    const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}
export function sampleCurve(c: [
    Point,
    Point,
    Point,
    Point
], n = 24): Point[] {
    const out: Point[] = [];
    for (let i = 0; i <= n; i++) {
        const t = i / n, u = 1 - t;
        out.push({ x: u * u * u * c[0].x + 3 * u * u * t * c[1].x + 3 * u * t * t * c[2].x + t * t * t * c[3].x, y: u * u * u * c[0].y + 3 * u * u * t * c[1].y + 3 * u * t * t * c[2].y + t * t * t * c[3].y });
    }
    return out;
}
export function polyDist(p: Point, pts: Point[]): number {
    let best = Infinity;
    for (let i = 1; i < pts.length; i++)
        best = Math.min(best, segDist(p, pts[i - 1], pts[i]));
    return pts.length === 1 ? dist(p, pts[0]) : best;
}
export function inkPoints(e: El): Point[] {
    const out: Point[] = [], s = e.pen ? 3 : 2, pts = e.pts ?? [];
    for (let i = 0; i + 1 < pts.length; i += s)
        out.push(toWorld(e, { x: pts[i], y: pts[i + 1] }));
    return out;
}
export function hit(e: El, p: Point, tol: number, byId: Map<string, El>): boolean {
    if (e.hidden)
        return false;
    if (isSection(e))
        return sectionHit(e, p, tol);
    if (local_2ad1ab77a494(e)) {
        const r = route(e, byId), pts = r.samples ?? (r.curve ? sampleCurve(r.curve) : r.pts);
        return polyDist(p, pts) <= LINE_PX[style(e).weight] / 2 + tol;
    }
    if (isInk(e)) {
        const b = boundsOf(e, byId);
        if (p.x < b.x - tol || p.y < b.y - tol || p.x > b.x + b.w + tol || p.y > b.y + b.h + tol)
            return false;
        return polyDist(p, inkPoints(e)) <= inkPx(e) / 2 + tol;
    }
    if (newOutline(e)) {
        const q = toLocal(e, p), poly = shapePolygon(e), edge = polyDist(q, poly) <= tol + OUTLINE_PX[style(e).weight] / 2;
        return edge || ((style(e).fill !== "none" || !!e.text) && inPolygon(q, poly));
    }
    const c = center(e), q = rotate(p, c, -(e.rotation ?? 0));
    const inBox = q.x >= e.x - tol && q.x <= e.x + e.w + tol && q.y >= e.y - tol && q.y <= e.y + e.h + tol;
    if (!inBox)
        return false;
    const solid = e.kind === "sticky" || e.kind === "text" || e.kind === "image" || style(e).fill !== "none" || !!e.text;
    const dx = q.x - c.x, dy = q.y - c.y, rx = e.w / 2 + tol, ry = e.h / 2 + tol;
    let inside = true;
    if (e.kind === "ellipse")
        inside = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1;
    else if (e.kind === "diamond")
        inside = Math.abs(dx) / rx + Math.abs(dy) / ry <= 1;
    if (!inside)
        return false;
    if (solid)
        return true;
    const ix = e.w / 2 - tol * 2, iy = e.h / 2 - tol * 2;
    if (ix <= 0 || iy <= 0)
        return true;
    if (e.kind === "ellipse")
        return (dx * dx) / (ix * ix) + (dy * dy) / (iy * iy) > 1;
    if (e.kind === "diamond")
        return Math.abs(dx) / ix + Math.abs(dy) / iy > 1;
    return Math.abs(dx) > ix || Math.abs(dy) > iy;
}
export function inPolygon(p: Point, poly: Point[]): boolean {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const a = poly[i], b = poly[j];
        if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y || 1e-9) + a.x)
            inside = !inside;
    }
    return inside;
}
export type Guide = {
    axis: "x" | "y";
    at: number;
    from: number;
    to: number;
};
export function snap(moving: Box & {
    rotation?: number;
}, others: (Box & {
    rotation?: number;
})[], threshold: number, axes: {
    x: boolean;
    y: boolean;
} = { x: true, y: true }): {
    dx: number;
    dy: number;
    guides: Guide[];
} {
    moving = rotatedBox(moving);
    others = others.map(rotatedBox);
    const xs = (b: Box) => [b.x, b.x + b.w / 2, b.x + b.w], ys = (b: Box) => [b.y, b.y + b.h / 2, b.y + b.h];
    let dx = 0, dy = 0, bx = threshold + 1, by = threshold + 1;
    for (const o of others) {
        if (axes.x)
            for (const m of xs(moving))
                for (const t of xs(o)) {
                    const d = t - m;
                    if (Math.abs(d) < bx) {
                        bx = Math.abs(d);
                        dx = d;
                    }
                }
        if (axes.y)
            for (const m of ys(moving))
                for (const t of ys(o)) {
                    const d = t - m;
                    if (Math.abs(d) < by) {
                        by = Math.abs(d);
                        dy = d;
                    }
                }
    }
    if (bx > threshold)
        dx = 0;
    if (by > threshold)
        dy = 0;
    const moved = { ...moving, x: moving.x + dx, y: moving.y + dy }, guides: Guide[] = [];
    const near = (a: number, b: number) => Math.abs(a - b) < 0.01;
    for (const o of others) {
        if (axes.x && bx <= threshold)
            for (const m of xs(moved))
                for (const t of xs(o))
                    if (near(m, t))
                        guides.push({ axis: "x", at: t, from: Math.min(moved.y, o.y), to: Math.max(moved.y + moved.h, o.y + o.h) });
        if (axes.y && by <= threshold)
            for (const m of ys(moved))
                for (const t of ys(o))
                    if (near(m, t))
                        guides.push({ axis: "y", at: t, from: Math.min(moved.x, o.x), to: Math.max(moved.x + moved.w, o.x + o.w) });
    }
    return { dx, dy, guides };
}
const NEW_OUTLINES = new Set<string>(["subprocess", "manual", "trapezoid", "delay", "display", "offpage", "merge", "storage", "docs", "tape", "card", "junction", "star", "cloud", "bubble", "octagon", "cross", "chevron", "blockarrow"]);
const newOutline = (e: El) => NEW_OUTLINES.has(e.kind);
export function outlineDetails(kind: El["kind"], w: number, h: number): string[] {
    const f = (n: number) => Math.round(n * 100) / 100;
    if (kind === "subprocess")
        return [`M${f(w * .12)} 0V${f(h)}M${f(w * .88)} 0V${f(h)}`];
    if (kind === "storage")
        return [`M${f(w * .15)} 0V${f(h)}M0 ${f(h * .2)}H${f(w)}`];
    if (kind === "junction")
        return [`M${f(w * .2)} ${f(h * .2)}L${f(w * .8)} ${f(h * .8)}M${f(w * .8)} ${f(h * .2)}L${f(w * .2)} ${f(h * .8)}`];
    if (kind === "docs")
        return [`M0 ${f(h * .16)}H${f(w * .88)}V${f(h * .94)}M${f(w * .06)} ${f(h * .08)}H${f(w * .94)}V${f(h * .9)}`];
    return [];
}
export function flattenPath(d: string, steps = 24): Point[][] {
    const tokens = d.match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?\d*)(?:e[-+]?\d+)?/g) ?? [];
    const paths: Point[][] = [];
    let path: Point[] = [], i = 0, cmd = "", p = { x: 0, y: 0 }, first = p;
    const num = () => Number(tokens[i++]);
    while (i < tokens.length) {
        if (/^[a-zA-Z]$/.test(tokens[i]))
            cmd = tokens[i++];
        const rel = cmd === cmd.toLowerCase(), op = cmd.toUpperCase(), base = { ...p };
        const point = () => ({ x: num() + (rel ? base.x : 0), y: num() + (rel ? base.y : 0) });
        if (op === "M") {
            p = point();
            first = p;
            path = [p];
            paths.push(path);
            cmd = rel ? "l" : "L";
        }
        else if (op === "L") {
            p = point();
            path.push(p);
        }
        else if (op === "H") {
            p = { x: num() + (rel ? p.x : 0), y: p.y };
            path.push(p);
        }
        else if (op === "V") {
            p = { x: p.x, y: num() + (rel ? p.y : 0) };
            path.push(p);
        }
        else if (op === "C") {
            const a = point(), b = point(), q = point();
            path.push(...sampleCurve([p, a, b, q], steps).slice(1));
            p = q;
        }
        else if (op === "Q") {
            const a = point(), q = point(), b = { x: p.x + (a.x - p.x) * 2 / 3, y: p.y + (a.y - p.y) * 2 / 3 }, c = { x: q.x + (a.x - q.x) * 2 / 3, y: q.y + (a.y - q.y) * 2 / 3 };
            path.push(...sampleCurve([p, b, c, q], steps).slice(1));
            p = q;
        }
        else if (op === "A") {
            let rx = Math.abs(num()), ry = Math.abs(num());
            const angle = num() * Math.PI / 180, large = num(), sweep = num(), q = point();
            if (!rx || !ry || same(p, q)) {
                path.push(q);
                p = q;
                continue;
            }
            const co = Math.cos(angle), si = Math.sin(angle), dx = (p.x - q.x) / 2, dy = (p.y - q.y) / 2, x = co * dx + si * dy, y = -si * dx + co * dy;
            const scale = x * x / (rx * rx) + y * y / (ry * ry);
            if (scale > 1) {
                rx *= Math.sqrt(scale);
                ry *= Math.sqrt(scale);
            }
            const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * y * y - ry * ry * x * x) / (rx * rx * y * y + ry * ry * x * x)));
            const cx = k * rx * y / ry, cy = -k * ry * x / rx, c = { x: co * cx - si * cy + (p.x + q.x) / 2, y: si * cx + co * cy + (p.y + q.y) / 2 };
            const start = Math.atan2((y - cy) / ry, (x - cx) / rx);
            let delta = Math.atan2((-y - cy) / ry, (-x - cx) / rx) - start;
            if (sweep && delta < 0)
                delta += Math.PI * 2;
            if (!sweep && delta > 0)
                delta -= Math.PI * 2;
            const count = Math.max(2, Math.ceil(Math.abs(delta) / (Math.PI * 2) * steps * 2));
            for (let j = 1; j <= count; j++) {
                const a = start + delta * j / count;
                path.push({ x: c.x + co * rx * Math.cos(a) - si * ry * Math.sin(a), y: c.y + si * rx * Math.cos(a) + co * ry * Math.sin(a) });
            }
            p = q;
        }
        else if (op === "Z") {
            if (!same(p, first))
                path.push(first);
            p = first;
            cmd = "";
        }
        else
            break;
    }
    return paths;
}
const polygonCache = new WeakMap<El, Point[]>();
export function shapePolygon(e: El): Point[] {
    const cached = polygonCache.get(e);
    if (cached)
        return cached;
    const poly = flattenPath(outline(e.kind, e.w, e.h))[0] ?? [];
    polygonCache.set(e, poly);
    return poly;
}
function polygonBoundary(poly: Point[], c: Point, toward: Point): Point {
    const dx = toward.x - c.x, dy = toward.y - c.y;
    let best = Infinity;
    for (let i = 1; i < poly.length; i++) {
        const a = poly[i - 1], b = poly[i], ex = b.x - a.x, ey = b.y - a.y, den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-10)
            continue;
        const ax = a.x - c.x, ay = a.y - c.y, t = (ax * ey - ay * ex) / den, u = (ax * dy - ay * dx) / den;
        if (t >= 0 && u >= 0 && u <= 1)
            best = Math.min(best, t);
    }
    return Number.isFinite(best) ? { x: c.x + dx * best, y: c.y + dy * best } : c;
}
export function worldSide(e: {
    rotation?: number;
}, side: Side): Side {
    const i = SIDES.indexOf(side), turn = Math.floor((e.rotation ?? 0) / 90 + .5);
    return SIDES[((i + turn) % 4 + 4) % 4];
}
function localSide(side: Side, degrees: number): Side { return worldSide({ rotation: -degrees }, side); }
export function rotatedBox(b: Box & {
    rotation?: number;
}): Box {
    if (!b.rotation)
        return { x: b.x, y: b.y, w: b.w, h: b.h };
    const a = b.rotation * Math.PI / 180, w = Math.abs(b.w * Math.cos(a)) + Math.abs(b.h * Math.sin(a)), h = Math.abs(b.w * Math.sin(a)) + Math.abs(b.h * Math.cos(a)), c = center(b);
    return { x: c.x - w / 2, y: c.y - h / 2, w, h };
}
export function polylinePath(pts: Point[]): string {
    let d = "";
    for (let i = 0; i < pts.length; i++)
        d += `${i ? "L" : "M"}${Math.round(pts[i].x * 100) / 100} ${Math.round(pts[i].y * 100) / 100}`;
    return d;
}
function curveRoute(pts: Point[]): Route {
    const curves: [
        Point,
        Point,
        Point,
        Point
    ][] = [], samples: Point[] = [pts[0]];
    let d = polylinePath([pts[0]]);
    const f = (p: Point) => `${Math.round(p.x * 100) / 100} ${Math.round(p.y * 100) / 100}`;
    for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], z = pts[Math.min(pts.length - 1, i + 2)];
        const c1 = { x: b.x + (c.x - a.x) / 6, y: b.y + (c.y - a.y) / 6 }, c2 = { x: c.x - (z.x - b.x) / 6, y: c.y - (z.y - b.y) / 6 };
        const curve: [
            Point,
            Point,
            Point,
            Point
        ] = [b, c1, c2, c];
        curves.push(curve);
        samples.push(...sampleCurve(curve, 32).slice(1));
        d += `C${f(c1)} ${f(c2)} ${f(c)}`;
    }
    return { pts, curves, samples, d, start: pts[0], end: pts[pts.length - 1], startDir: unit(curves[0][1], pts[0]), endDir: unit(curves[curves.length - 1][2], pts[pts.length - 1]), label: midpoint(samples) };
}
export function sectionTitleBox(e: El, titleWidth?: number): Box {
    const title = e.text || SECTION_TITLE;
    let width = 0;
    for (const ch of title)
        width += e.font === "mono" ? 8.4 : /[ilI.,'!| ]/.test(ch) ? 4.2 : /[MW@#%]/.test(ch) ? 12.6 : ch.charCodeAt(0) > 0x2ff ? 14 : 8.4;
    return { x: e.x, y: e.y - 36, w: Math.max(72, (titleWidth ?? width) + 24), h: 28 };
}
export function sectionHit(e: El, p: Point, tolWorld: number, titleWidth?: number): boolean {
    if (e.hidden)
        return false;
    const tab = grow(sectionTitleBox(e, titleWidth), tolWorld);
    if (contains(tab, { ...p, w: 0, h: 0 }))
        return true;
    const q = { x: p.x - e.x, y: p.y - e.y };
    return polyDist(q, shapePolygon(e)) <= tolWorld + .5;
}
export function sectionContents(doc: Doc, section: El): string[] {
    const byId = new Map(doc.elements.map(e => [e.id, e]));
    return doc.elements.filter(e => e.id !== section.id && contains(section, boundsOf(e, byId))).map(e => e.id);
}
export function marqueeHit(e: El, box: Box, byId: Map<string, El>, fully = false): boolean {
    const b = boundsOf(e, byId);
    return fully || isSection(e) ? contains(box, b) : overlaps(box, b);
}
export function lassoHit(e: El, poly: Point[], byId: Map<string, El>): boolean {
    if (isSection(e))
        return corners(e).every(p => inPolygon(p, poly));
    if (local_2ad1ab77a494(e)) {
        const r = route(e, byId);
        return (r.samples ?? (r.curve ? sampleCurve(r.curve) : r.pts)).some(p => inPolygon(p, poly));
    }
    if (isInk(e))
        return inkPoints(e).some(p => inPolygon(p, poly));
    const shape = shapePolygon(e).map(p => toWorld(e, p));
    return shape.some(p => inPolygon(p, poly)) || poly.some(p => inPolygon(toLocal(e, p), shapePolygon(e)));
}
