import type { El, Point } from "./doc.ts";
import { inkPx } from "./geom.ts";
type P3 = [
    number,
    number,
    number
];
type SP = {
    point: [
        number,
        number
    ];
    pressure: number;
    vector: [
        number,
        number
    ];
    distance: number;
    runningLength: number;
};
const sub = (a: number[], b: number[]): [
    number,
    number
] => [a[0] - b[0], a[1] - b[1]];
const add = (a: number[], b: number[]): [
    number,
    number
] => [a[0] + b[0], a[1] + b[1]];
const mul = (a: number[], n: number): [
    number,
    number
] => [a[0] * n, a[1] * n];
const per = (a: number[]): [
    number,
    number
] => [a[1], -a[0]];
const neg = (a: number[]): [
    number,
    number
] => [-a[0], -a[1]];
const len = (a: number[]) => Math.hypot(a[0], a[1]);
const uni = (a: number[]): [
    number,
    number
] => { const l = len(a); return l ? [a[0] / l, a[1] / l] : [0, 0]; };
const lrp = (a: number[], b: number[], t: number): [
    number,
    number
] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dpr = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1];
const d2 = (a: number[], b: number[]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
const PI = Math.PI + 0.0001;
function rotAround(a: number[], c: number[], r: number): [
    number,
    number
] {
    const s = Math.sin(r), co = Math.cos(r), px = a[0] - c[0], py = a[1] - c[1];
    return [px * co - py * s + c[0], px * s + py * co + c[1]];
}
function strokePoints(input: P3[], size: number, streamline: number, last: boolean): SP[] {
    if (!input.length)
        return [];
    const t = 0.15 + (1 - streamline) * 0.85;
    let pts = input.map(p => [...p] as P3);
    if (pts.length === 2) {
        const end = pts[1];
        pts = pts.slice(0, 1);
        for (let i = 1; i < 5; i++)
            pts.push([...lrp(pts[0], end, i / 4), end[2]] as P3);
    }
    if (pts.length === 1)
        pts = [...pts, [pts[0][0] + 1, pts[0][1] + 1, pts[0][2]]];
    const out: SP[] = [{ point: [pts[0][0], pts[0][1]], pressure: pts[0][2] >= 0 ? pts[0][2] : 0.25, vector: [1, 1], distance: 0, runningLength: 0 }];
    let reached = false, running = 0, prev = out[0];
    const max = pts.length - 1;
    for (let i = 1; i < pts.length; i++) {
        const point: [
            number,
            number
        ] = last && i === max ? [pts[i][0], pts[i][1]] : lrp(prev.point, pts[i], t);
        if (point[0] === prev.point[0] && point[1] === prev.point[1]) {
            prev.pressure = Math.max(prev.pressure, pts[i][2]);
            continue;
        }
        const distance = Math.hypot(point[0] - prev.point[0], point[1] - prev.point[1]);
        running += distance;
        if (i < max && !reached) {
            if (running < size)
                continue;
            reached = true;
        }
        prev = { point, pressure: pts[i][2] >= 0 ? pts[i][2] : 0.5, vector: uni(sub(prev.point, point)), distance, runningLength: running };
        out.push(prev);
    }
    out[0].vector = out[1]?.vector ?? [0, 0];
    return out;
}
function outlinePoints(points: SP[], size: number, thinning: number, smoothing: number, easing: (t: number) => number): [
    number,
    number
][] {
    if (!points.length || size <= 0)
        return [];
    const total = points[points.length - 1].runningLength, minDistance = (size * smoothing) ** 2;
    const left: [
        number,
        number
    ][] = [], right: [
        number,
        number
    ][] = [];
    const radiusOf = (p: number) => size * easing(0.5 - thinning * (0.5 - p));
    let radius = radiusOf(points[points.length - 1].pressure), firstRadius: number | undefined;
    let prevVector = points[0].vector, pl = points[0].point, pr = pl, tl = pl, tr = pr, prevSharp = false;
    for (let i = 0; i < points.length; i++) {
        const { point, vector, runningLength, pressure } = points[i];
        if (i < points.length - 1 && total - runningLength < 3)
            continue;
        radius = Math.max(0.01, thinning ? radiusOf(pressure) : size / 2);
        firstRadius ??= radius;
        const nextVector = (i < points.length - 1 ? points[i + 1] : points[i]).vector;
        const nextDpr = i < points.length - 1 ? dpr(vector, nextVector) : 1;
        const sharp = dpr(vector, prevVector) < 0 && !prevSharp, nextSharp = nextDpr < 0;
        if (sharp || nextSharp) {
            const offset = mul(per(prevVector), radius);
            for (let t = 0; t <= 1; t += 1 / 13) {
                tl = rotAround(sub(point, offset), point, PI * t);
                left.push(tl);
                tr = rotAround(add(point, offset), point, PI * -t);
                right.push(tr);
            }
            pl = tl;
            pr = tr;
            if (nextSharp)
                prevSharp = true;
            continue;
        }
        prevSharp = false;
        if (i === points.length - 1) {
            const offset = mul(per(vector), radius);
            left.push(sub(point, offset));
            right.push(add(point, offset));
            continue;
        }
        const offset = mul(per(lrp(nextVector, vector, nextDpr)), radius);
        tl = sub(point, offset);
        if (i <= 1 || d2(pl, tl) > minDistance) {
            left.push(tl);
            pl = tl;
        }
        tr = add(point, offset);
        if (i <= 1 || d2(pr, tr) > minDistance) {
            right.push(tr);
            pr = tr;
        }
        prevVector = vector;
    }
    const first = points[0].point, lastPoint = points.length > 1 ? points[points.length - 1].point : add(points[0].point, [1, 1]);
    if (points.length === 1) {
        const start = add(first, mul(uni(per(sub(first, lastPoint))), -(firstRadius ?? radius))), dot: [
            number,
            number
        ][] = [];
        for (let t = 1 / 13; t <= 1; t += 1 / 13)
            dot.push(rotAround(start, first, PI * 2 * t));
        return dot;
    }
    const startCap: [
        number,
        number
    ][] = [], endCap: [
        number,
        number
    ][] = [];
    if (right.length)
        for (let t = 1 / 13; t <= 1; t += 1 / 13)
            startCap.push(rotAround(right[0], first, PI * t));
    const direction = per(neg(points[points.length - 1].vector)), capStart = add(lastPoint, mul(direction, radius));
    for (let t = 1 / 29; t < 1; t += 1 / 29)
        endCap.push(rotAround(capStart, lastPoint, PI * 3 * t));
    return left.concat(endCap, right.reverse(), startCap);
}
const f = (n: number) => (Math.round(n * 100) / 100).toString();
function closedPath(pts: [
    number,
    number
][]): string {
    if (pts.length < 4)
        return "";
    let d = `M${f(pts[0][0])} ${f(pts[0][1])}Q${f(pts[1][0])} ${f(pts[1][1])} ${f((pts[1][0] + pts[2][0]) / 2)} ${f((pts[1][1] + pts[2][1]) / 2)}T`;
    for (let i = 2; i < pts.length - 1; i++)
        d += `${f((pts[i][0] + pts[i + 1][0]) / 2)} ${f((pts[i][1] + pts[i + 1][1]) / 2)} `;
    return d + "Z";
}
function openPath(pts: [
    number,
    number
][]): string {
    if (!pts.length)
        return "";
    if (pts.length === 1)
        return `M${f(pts[0][0])} ${f(pts[0][1])}l.01 .01`;
    if (pts.length === 2)
        return `M${f(pts[0][0])} ${f(pts[0][1])}L${f(pts[1][0])} ${f(pts[1][1])}`;
    let d = `M${f(pts[0][0])} ${f(pts[0][1])}Q${f(pts[1][0])} ${f(pts[1][1])} ${f((pts[1][0] + pts[2][0]) / 2)} ${f((pts[1][1] + pts[2][1]) / 2)}`;
    for (let i = 2; i < pts.length - 1; i++)
        d += `T${f((pts[i][0] + pts[i + 1][0]) / 2)} ${f((pts[i][1] + pts[i + 1][1]) / 2)}`;
    const last = pts[pts.length - 1];
    return d + `L${f(last[0])} ${f(last[1])}`;
}
const penEase = (t: number) => 0.65 * t + 0.35 * Math.sin((t * Math.PI) / 2);
export type InkShape = {
    d: string;
    filled: boolean;
    width: number;
};
export function inkPath(points: P3[], width: number, pen: boolean, highlighter: boolean, last: boolean): InkShape {
    if (pen && !highlighter) {
        const size = 1 + 1.2 * width;
        const sp = strokePoints(points.map(p => [p[0], p[1], Math.min(1, p[2] * 1.25)] as P3), size, 0.62, last);
        return { d: closedPath(outlinePoints(sp, size, 0.62, 0.62, penEase)), filled: true, width };
    }
    const sp = strokePoints(points, width, highlighter ? 0.5 : 0.64, last);
    return { d: openPath(sp.map(p => p.point)), filled: false, width };
}
const inkCache = new WeakMap<El, InkShape>();
export function elInk(e: El): InkShape {
    const cached = inkCache.get(e);
    if (cached)
        return cached;
    const s = e.pen ? 3 : 2, pts = e.pts ?? [], out: P3[] = [];
    for (let i = 0; i + 1 < pts.length; i += s)
        out.push([pts[i], pts[i + 1], e.pen ? (pts[i + 2] ?? 50) / 100 : 0.5]);
    const result = inkPath(out, inkPx(e), !!e.pen, e.kind === "highlighter", true);
    inkCache.set(e, result);
    return result;
}
export function simplify(points: P3[], tolerance: number, pressureTolerance = Infinity): P3[] {
    if (points.length < 3)
        return points;
    const keep = new Uint8Array(points.length);
    keep[0] = keep[points.length - 1] = 1;
    const stack: [
        number,
        number
    ][] = [[0, points.length - 1]];
    while (stack.length) {
        const [a, b] = stack.pop()!;
        let index = -1, best = 1;
        const A = points[a], B = points[b], dx = B[0] - A[0], dy = B[1] - A[1], l = dx * dx + dy * dy;
        for (let i = a + 1; i < b; i++) {
            const P = points[i], t = l ? Math.max(0, Math.min(1, ((P[0] - A[0]) * dx + (P[1] - A[1]) * dy) / l)) : 0;
            const distance = Math.hypot(P[0] - (A[0] + t * dx), P[1] - (A[1] + t * dy));
            const u = l ? t : (i - a) / (b - a);
            const pressure = Math.abs(P[2] - (A[2] + u * (B[2] - A[2])));
            const error = Math.max(distance / tolerance, pressure / pressureTolerance);
            if (error > best) {
                best = error;
                index = i;
            }
        }
        if (index > 0) {
            keep[index] = 1;
            stack.push([a, index], [index, b]);
        }
    }
    return points.filter((_, i) => keep[i]);
}
export function strokeElement(points: P3[], pen: boolean, zoom: number, maxPoints: number): Pick<El, "x" | "y" | "w" | "h" | "pts" | "pen"> {
    let pts = simplify(points, 0.3 / zoom, pen ? 0.035 : Infinity);
    for (let tol = 0.6 / zoom, pressure = 0.05; pts.length > maxPoints; tol *= 1.6, pressure *= 1.6)
        pts = simplify(points, tol, pen ? pressure : Infinity);
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x = Math.min(...xs), y = Math.min(...ys);
    const rel = (n: number) => Math.round(n * 10) / 10;
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y, pts: pts.flatMap(p => pen ? [rel(p[0] - x), rel(p[1] - y), Math.round(p[2] * 100)] : [rel(p[0] - x), rel(p[1] - y)]), ...(pen ? { pen: true as const } : {}) };
}
export type { P3 };
export const toP3 = (p: Point, pressure = 0.5): P3 => [p.x, p.y, pressure];
