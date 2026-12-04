import type { Point } from "./doc.ts";
export type QuickShape = {
    kind: "line";
    a: Point;
    b: Point;
} | {
    kind: "rectangle" | "ellipse" | "triangle";
    x: number;
    y: number;
    w: number;
    h: number;
};
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
function hull(points: Point[]): Point[] {
    const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
    if (pts.length < 3)
        return pts;
    const cross = (o: Point, a: Point, b: Point) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    const lower: Point[] = [], upper: Point[] = [];
    for (const p of pts) {
        while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0)
            lower.pop();
        lower.push(p);
    }
    for (let i = pts.length - 1; i >= 0; i--) {
        const p = pts[i];
        while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0)
            upper.pop();
        upper.push(p);
    }
    return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}
const area = (poly: Point[]) => Math.abs(poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p.x * q.y - q.x * p.y; }, 0)) / 2;
const perimeter = (poly: Point[]) => poly.reduce((s, p, i) => s + dist(p, poly[(i + 1) % poly.length]), 0);
function corners(poly: Point[], tolerance: number): number {
    let pts = [...poly], changed = true;
    while (changed && pts.length > 3) {
        changed = false;
        for (let i = 0; i < pts.length; i++) {
            const a = pts[(i + pts.length - 1) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length];
            const d = Math.abs((c.x - a.x) * (a.y - b.y) - (a.x - b.x) * (c.y - a.y)) / (dist(a, c) || 1);
            if (d < tolerance) {
                pts = pts.filter((_, j) => j !== i);
                changed = true;
                break;
            }
        }
    }
    return pts.length;
}
export function recognise(points: Point[]): QuickShape | null {
    if (points.length < 6)
        return null;
    let length = 0;
    for (let i = 1; i < points.length; i++)
        length += dist(points[i - 1], points[i]);
    const first = points[0], last = points[points.length - 1], chord = dist(first, last);
    if (length < 30)
        return null;
    const xs = points.map(p => p.x), ys = points.map(p => p.y);
    const box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    if (chord > length * 0.8) {
        const stray = Math.max(...points.map(p => Math.abs((last.x - first.x) * (first.y - p.y) - (first.x - p.x) * (last.y - first.y)) / (chord || 1)));
        return stray < chord * 0.07 ? { kind: "line", a: first, b: last } : null;
    }
    if (chord > length * 0.22 || box.w < 16 || box.h < 16)
        return null;
    const h = hull(points), fill = area(h) / (box.w * box.h), iq = (4 * Math.PI * area(h)) / (perimeter(h) ** 2);
    if (fill >= 0.86)
        return { kind: "rectangle", ...box };
    if (iq >= 0.8 && fill >= 0.68)
        return { kind: "ellipse", ...box };
    if (corners(h, Math.max(box.w, box.h) * 0.08) === 3 && fill > 0.35 && fill < 0.68)
        return { kind: "triangle", ...box };
    if (iq >= 0.72)
        return { kind: "ellipse", ...box };
    return null;
}
