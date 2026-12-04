export const ITEM_KINDS = ["bed", "sofa", "table", "chair", "desk", "wardrobe", "fridge", "stove", "sink", "toilet", "bath", "shower", "plant", "rug", "tv", "custom"] as const;
export type ItemKind = typeof ITEM_KINDS[number];
export type Room = {
    id: string;
    name: string;
    x: number;
    y: number;
    w: number;
    h: number;
};
export type Wall = {
    id: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
};
export type Opening = {
    id: string;
    wall?: string;
    x: number;
    y: number;
    w: number;
    kind: "door" | "window";
    rotation?: number;
};
export type PlanItem = {
    id: string;
    kind: ItemKind;
    x: number;
    y: number;
    w: number;
    h: number;
    rotation: number;
    label?: string;
};
export type FloorPlanDoc = {
    v: 1;
    title: string;
    unit: "m" | "ft";
    grid: number;
    rooms: Room[];
    walls: Wall[];
    doors: Opening[];
    windows: Opening[];
    items: PlanItem[];
};
const record = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const text = (v: unknown, cap: number, fallback = "") => typeof v === "string" ? v.slice(0, cap) : fallback;
const number = (v: unknown, fallback: number, min = -500, max = 500) => typeof v === "number" && Number.isFinite(v) ? Math.round(Math.max(min, Math.min(max, v)) * 1000) / 1000 : fallback;
export function readFloorPlan(raw: unknown): FloorPlanDoc {
    const o = record(raw), used = new Set<string>();
    let remaining = 300;
    const take = (v: unknown) => { const a = (Array.isArray(v) ? v : []).slice(0, remaining); remaining -= a.length; return a; };
    const id = (v: unknown, prefix: string, i: number) => {
        let key = text(v, 48);
        if (!/^[\w-]{1,48}$/.test(key))
            key = `${prefix}-${i}`;
        for (let n = i; used.has(key); n++)
            key = `${prefix}-${n}`;
        used.add(key);
        return key;
    };
    const rooms = take(o.rooms).map((v, i) => { const r = record(v); return { id: id(r.id, "room", i), name: text(r.name, 80, `Room ${i + 1}`), x: number(r.x, 0), y: number(r.y, 0), w: number(r.w, 5, .1, 200), h: number(r.h, 4, .1, 200) }; });
    const walls = take(o.walls).map((v, i) => { const w = record(v); return { id: id(w.id, "wall", i), x1: number(w.x1, 0), y1: number(w.y1, 0), x2: number(w.x2, 3), y2: number(w.y2, 0) }; });
    const openings = (raw: unknown, kind: Opening["kind"]): Opening[] => take(raw).map((v, i) => { const p = record(v), wall = walls.find(w => w.id === p.wall); return { id: id(p.id, kind, i), ...(wall ? { wall: wall.id } : {}), x: number(p.x, 1), y: number(p.y, 0), w: number(p.w, kind === "door" ? .9 : 1.2, .1, 20), kind, ...(typeof p.rotation === "number" ? { rotation: ((number(p.rotation, 0, -36000, 36000) % 360) + 360) % 360 } : {}) }; });
    const doors = openings(o.doors, "door"), windows = openings(o.windows, "window");
    const items = take(o.items).map((v, i) => { const p = record(v); return { id: id(p.id, "item", i), kind: ITEM_KINDS.includes(p.kind as ItemKind) ? p.kind as ItemKind : "custom" as const, x: number(p.x, 0), y: number(p.y, 0), w: number(p.w, 1, .1, 50), h: number(p.h, 1, .1, 50), rotation: ((number(p.rotation, 0, -36000, 36000) % 360) + 360) % 360, ...(text(p.label, 80) ? { label: text(p.label, 80) } : {}) }; });
    return { v: 1, title: text(o.title, 80, "Floor plan"), unit: o.unit === "ft" ? "ft" : "m", grid: number(o.grid, .25, .1, 1), rooms, walls, doors, windows, items };
}
export const NOTES = "Floor plan JSON: {v:1,title:string<=80,unit:m|ft,grid:number .1..1,rooms:[{id?,name:string<=80,x,y,w,h}],walls:[{id?,x1,y1,x2,y2}],doors:[{id?,wall?:wall id,x,y,w,kind:door}],windows:[{id?,wall?:wall id,x,y,w,kind:window}],items:[{id?,kind:bed|sofa|table|chair|desk|wardrobe|fridge|stove|sink|toilet|bath|shower|plant|rug|tv|custom,x,y,w,h,rotation:degrees,label?:string<=80}]}. Maximum 300 objects TOTAL (rooms,walls,doors,windows,items in that order); IDs filled/deduplicated, <=48 letters/digits/underscore/hyphen. Coordinates -500..500 in selected units, y down; rooms/items use top-left, openings use centre. Room w/h .1..200, item w/h .1..50, opening w .1..20, rotation normalized 0..360. Attached opening projects onto its wall for display; wall reference must name a walls entry (not a room). Dimensions, room area, opening angle and print tiles computed; optional opening rotation:degrees sets freestanding direction (attached direction follows wall); scale is print-only. Whole JSON <=16,384 characters. Rough personal layouts only; not a construction drawing.";
export const ITEM_SIZES: Record<ItemKind, readonly [
    number,
    number
]> = { bed: [1.6, 2], sofa: [2.1, .9], table: [1.6, .9], chair: [.5, .5], desk: [1.2, .6], wardrobe: [1.8, .6], fridge: [.7, .7], stove: [.6, .6], sink: [.6, .5], toilet: [.4, .7], bath: [.75, 1.7], shower: [.9, .9], plant: [.4, .4], rug: [2, 3], tv: [1.2, .15], custom: [1, 1] };
export function openingGeometry(p: Opening, walls: Wall[]) {
    const wall = walls.find(w => w.id === p.wall);
    if (!wall)
        return { x: p.x, y: p.y, angle: p.rotation ?? 0 };
    const dx = wall.x2 - wall.x1, dy = wall.y2 - wall.y1, length = dx * dx + dy * dy;
    const margin = length ? Math.min(.5, p.w / (2 * Math.sqrt(length))) : 0;
    const t = length ? Math.max(margin, Math.min(1 - margin, ((p.x - wall.x1) * dx + (p.y - wall.y1) * dy) / length)) : 0;
    return { x: wall.x1 + t * dx, y: wall.y1 + t * dy, angle: Math.atan2(dy, dx) * 180 / Math.PI };
}
