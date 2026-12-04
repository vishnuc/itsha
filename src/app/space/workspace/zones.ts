import type { Drag, Side, Zone } from "./tree.ts";
export type Region = {
    kind: "group" | "edge" | "tab" | "root";
    side: Side;
    x: number;
    y: number;
    w: number;
    h: number;
};
type Box = {
    left: number;
    right: number;
    top: number;
    bottom: number;
    width: number;
    height: number;
};
export function panelZones(r: DOMRect, gr: DOMRect | undefined, isRow: boolean, headH: number): Region[] {
    const b: Box = {
        left: r.left, right: r.right, top: r.top + headH, bottom: r.bottom,
        width: r.width, height: Math.max(1, r.height - headH),
    };
    const SEAM = 52;
    const LONG = Math.min((isRow ? b.width : b.height) * 0.3, 110);
    const bx = b.width * 0.25, by = b.height * 0.25;
    const z: Region[] = [];
    if (gr) {
        const seamL = r.left - gr.left > 2, seamR = gr.right - r.right > 2;
        const seamT = r.top - gr.top > 2, seamB = gr.bottom - r.bottom > 2;
        if (isRow) {
            const xs = [seamL ? b.left : false, seamR ? b.right - LONG : false].filter((v): v is number => v !== false);
            for (const gx of xs) {
                z.push({ kind: "group", side: "top", x: gx, y: b.top, w: LONG, h: SEAM });
                z.push({ kind: "group", side: "bottom", x: gx, y: b.bottom - SEAM, w: LONG, h: SEAM });
            }
        }
        else {
            const ys = [seamT ? b.top : false, seamB ? b.bottom - LONG : false].filter((v): v is number => v !== false);
            for (const gy of ys) {
                z.push({ kind: "group", side: "left", x: b.left, y: gy, w: SEAM, h: LONG });
                z.push({ kind: "group", side: "right", x: b.right - SEAM, y: gy, w: SEAM, h: LONG });
            }
        }
    }
    z.push({ kind: "edge", side: "left", x: b.left, y: b.top, w: bx, h: b.height });
    z.push({ kind: "edge", side: "right", x: b.right - bx, y: b.top, w: bx, h: b.height });
    z.push({ kind: "edge", side: "top", x: b.left + bx, y: b.top, w: b.width - 2 * bx, h: by });
    z.push({ kind: "edge", side: "bottom", x: b.left + bx, y: b.bottom - by, w: b.width - 2 * bx, h: by });
    z.push({ kind: "tab", side: "tab", x: b.left + bx, y: b.top + by, w: b.width - 2 * bx, h: b.height - 2 * by });
    return z;
}
export const hitZone = (zs: Region[], x: number, y: number) => zs.find((q) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h);
export const ROOT_EDGE = 26;
export const HOME_REACH = 32;
export const homeLabel = (drag: Drag) => (drag.moveUid || drag.movePanel ? "Already here" : "Put back");
export const rootZones = (ar: DOMRect): Region[] => {
    const W = ar.width, H = ar.height, M = ROOT_EDGE;
    return [
        { kind: "root", side: "left", x: 0, y: 0, w: M, h: H },
        { kind: "root", side: "right", x: W - M, y: 0, w: M, h: H },
        { kind: "root", side: "top", x: M, y: 0, w: W - 2 * M, h: M },
        { kind: "root", side: "bottom", x: M, y: H - M, w: W - 2 * M, h: M }
    ];
};
export function dropLabel(drag: Drag, zone: Zone): string {
    const moving = !!drag.moveUid;
    const panelMove = !!drag.movePanel;
    const many = panelMove && (drag.count ?? 0) > 1;
    if (zone.targetUid === "home")
        return homeLabel(drag);
    if (zone.self || zone.noop)
        return "Already here";
    if (zone.caret && !zone.slot) {
        if (panelMove)
            return many ? "Merge tabs here" : "Move to new tab here";
        if (moving && zone.targetUid === drag.moveUid)
            return "Move tab";
        return moving ? "Move to new tab here" : "Add tab here";
    }
    if (zone.targetUid === "empty")
        return panelMove || moving ? "Move here" : "Add app here";
    if (zone.side === "tab") {
        if (panelMove)
            return many ? "Merge into this panel" : "Move to this panel";
        if (zone.slot) {
            return zone.slot === "end" ? "Move to the end"
                : zone.slot === "front" ? "Move to the front" : "Move here";
        }
        return moving ? "Move to this panel" : "Add as tab";
    }
    if (zone.targetUid === "root")
        return `Span the ${zone.side}`;
    if (zone.group)
        return `Span this ${zone.group}`;
    return "Split this panel";
}
