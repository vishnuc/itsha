import { layoutRects } from "./floats.ts";
import type { LayoutNode } from "./tree.ts";
import type { Region } from "./zones.ts";
export type Edge = "left" | "right" | "top" | "bottom";
export type Box = {
    x: number;
    y: number;
    w: number;
    h: number;
};
export type TabOrderCard = {
    id: string;
    card: Box;
    surface: Box;
    single: boolean;
    layout: LayoutNode | null;
    full: boolean;
};
export type TabOrderAct = {
    kind: "gap";
    index: number;
} | {
    kind: "split";
    group: string;
    target: string;
    edge: Edge;
} | {
    kind: "self";
} | {
    kind: "full";
};
export type TabOrderZone = Region & {
    act: TabOrderAct;
    card?: string;
    at: number;
    line?: number;
};
export type OpenRow = {
    rect: Box;
    surface: Box;
    zones: TabOrderZone[];
};
const REACH = 6;
const gapZone = (y: number, h: number, width: number, index: number, line: number): TabOrderZone => ({ kind: "tab", side: "tab", x: 0, y, w: width, h, act: { kind: "gap", index }, at: index, line });
function sides(r: Box, act: (edge: Edge) => TabOrderAct, kind: Region["kind"], card: string, at: number): TabOrderZone[] {
    const side = r.w * .25, half = r.h / 2;
    const boxes: [
        Edge,
        Box
    ][] = [
        ["left", { x: r.x, y: r.y, w: side, h: r.h }],
        ["right", { x: r.x + r.w - side, y: r.y, w: side, h: r.h }],
        ["top", { x: r.x + side, y: r.y, w: r.w - 2 * side, h: half }],
        ["bottom", { x: r.x + side, y: r.y + half, w: r.w - 2 * side, h: r.h - half }]
    ];
    return boxes.map(([edge, b]) => ({ kind, side: edge, ...b, act: act(edge), card, at }));
}
function cardZones(c: TabOrderCard, at: number, top: number, bottom: number, tileGap: number): TabOrderZone[] {
    const card = c.id, area: Box = { x: c.card.x, y: top, w: c.card.w, h: bottom - top };
    if (!c.layout || c.full)
        return [{ kind: "tab", side: "tab", ...area, act: c.layout ? { kind: "full" } : { kind: "self" }, card, at }];
    const tiles = [...layoutRects(c.layout, c.surface.w, c.surface.h, tileGap)];
    const whole = (edge: Edge): TabOrderAct => ({ kind: "split", group: card, target: "root", edge });
    if (tiles.length < 2)
        return sides(area, whole, "edge", card, at);
    const zones: TabOrderZone[] = [];
    const s = c.surface;
    const minW = Math.min(...tiles.map(([, b]) => b.w)), minH = Math.min(...tiles.map(([, b]) => b.h));
    const inX = Math.min(12, minW * .15), inY = Math.min(14, minH * .3);
    const xl = s.x + inX, xr = s.x + s.w - inX, yt = Math.max(area.y, s.y + inY), yb = s.y + s.h - inY;
    zones.push({ kind: "root", side: "left", x: area.x, y: area.y, w: xl - area.x, h: area.h, act: whole("left"), card, at }, { kind: "root", side: "right", x: xr, y: area.y, w: area.x + area.w - xr, h: area.h, act: whole("right"), card, at }, { kind: "root", side: "top", x: xl, y: area.y, w: xr - xl, h: yt - area.y, act: whole("top"), card, at }, { kind: "root", side: "bottom", x: xl, y: yb, w: xr - xl, h: area.y + area.h - yb, act: whole("bottom"), card, at });
    for (const [uid, b] of tiles) {
        const x0 = Math.max(xl, s.x + b.x - tileGap / 2), x1 = Math.min(xr, s.x + b.x + b.w + tileGap / 2);
        const y0 = Math.max(yt, s.y + b.y - tileGap / 2), y1 = Math.min(yb, s.y + b.y + b.h + tileGap / 2);
        if (x1 > x0 && y1 > y0) {
            zones.push(...sides({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, edge => ({ kind: "split", group: card, target: uid, edge }), "edge", card, at));
        }
    }
    return zones;
}
export function tabOrderZones(cards: TabOrderCard[], width: number, height: number, tileGap: number): TabOrderZone[] {
    const zones: TabOrderZone[] = [];
    for (let i = 0; i <= cards.length; i++) {
        const prev = cards[i - 1], next = cards[i];
        const y = prev ? prev.card.y + prev.card.h - REACH : 0, end = next ? next.card.y + REACH : height;
        const line = prev && next ? (prev.card.y + prev.card.h + next.card.y) / 2
            : next ? next.card.y - 4 : prev ? prev.card.y + prev.card.h + 4 : 0;
        if (end > y)
            zones.push(gapZone(y, end - y, width, i, line));
    }
    cards.forEach((c, i) => zones.push(...cardZones(c, i, c.card.y + REACH, c.card.y + c.card.h - REACH, tileGap)));
    return zones;
}
export function tabOrderMoveZones(cards: TabOrderCard[], width: number, height: number): TabOrderZone[] {
    const zones: TabOrderZone[] = [];
    for (let i = 0; i <= cards.length; i++) {
        const prev = cards[i - 1], next = cards[i];
        const y = prev ? prev.card.y + prev.card.h / 2 : 0, end = next ? next.card.y + next.card.h / 2 : height;
        const line = prev && next ? (prev.card.y + prev.card.h + next.card.y) / 2
            : next ? next.card.y - 4 : prev ? prev.card.y + prev.card.h + 4 : 0;
        if (end > y)
            zones.push(gapZone(y, end - y, width, i, line));
    }
    return zones;
}
export const OPEN_GROW = 40;
export function openRow(c: TabOrderCard, at: number, surfaceH: number, up: boolean, width: number, tileGap: number): OpenRow {
    const grow = Math.max(0, Math.min(OPEN_GROW, surfaceH - c.surface.h));
    const y = up ? c.card.y - grow : c.card.y, h = c.card.h + grow;
    const rect: Box = { x: c.card.x, y, w: c.card.w, h };
    const surface: Box = { ...c.surface, y: c.surface.y - c.card.y + y, h: c.surface.h + grow };
    const top = y + REACH, bottom = y + h - REACH;
    return { rect, surface, zones: [
            gapZone(y, top - y, width, at, y - 4),
            ...cardZones({ ...c, card: rect, surface }, at, top, bottom, tileGap),
            gapZone(bottom, y + h - bottom, width, at + 1, y + h + 4)
        ] };
}
export function tabOrderZoneAt(zones: TabOrderZone[], x: number, y: number, held: TabOrderZone | null, slack = 4): TabOrderZone | null {
    if (held && x >= held.x - slack && x <= held.x + held.w + slack && y >= held.y - slack && y <= held.y + held.h + slack)
        return held;
    return zones.find(z => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) ?? null;
}
