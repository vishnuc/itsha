export type SeatingTable = {
    id: string;
    shape: "round" | "rect" | "long";
    x: number;
    y: number;
    rotation: number;
    seats: number;
    label: string;
};
export type SeatingGuest = {
    id: string;
    name: string;
    group?: string;
    note?: string;
    table?: string;
    seat?: number;
};
export type SeatingDoc = {
    v: 1;
    title: string;
    room: {
        width: number;
        height: number;
        unit: "m" | "ft";
    };
    tables: SeatingTable[];
    guests: SeatingGuest[];
};
const record = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const text = (v: unknown, cap: number, fallback = "") => typeof v === "string" ? v.slice(0, cap) : fallback;
const number = (v: unknown, fallback: number, min: number, max: number) => typeof v === "number" && Number.isFinite(v) ? Math.round(Math.max(min, Math.min(max, v)) * 1000) / 1000 : fallback;
export function readSeating(raw: unknown): SeatingDoc {
    const o = record(raw), r = record(o.room), used = new Set<string>();
    const id = (v: unknown, prefix: string, i: number) => {
        let key = text(v, 48);
        if (!/^[\w-]{1,48}$/.test(key))
            key = `${prefix}-${i}`;
        for (let n = i; used.has(key); n++)
            key = `${prefix}-${n}`;
        used.add(key);
        return key;
    };
    const room = { width: number(r.width, 12, 2, 200), height: number(r.height, 9, 2, 200), unit: r.unit === "ft" ? "ft" as const : "m" as const };
    const tables: SeatingTable[] = (Array.isArray(o.tables) ? o.tables : []).slice(0, 60).map((v, i) => {
        const t = record(v);
        return { id: id(t.id, "table", i), shape: t.shape === "rect" || t.shape === "long" ? t.shape : "round", x: number(t.x, room.width / 2, 0, room.width), y: number(t.y, room.height / 2, 0, room.height), rotation: ((number(t.rotation, 0, -36000, 36000) % 360) + 360) % 360, seats: Math.round(number(t.seats, 8, 2, 20)), label: text(t.label, 80, `Table ${i + 1}`) };
    });
    const occupied = new Set<string>();
    const guests: SeatingGuest[] = (Array.isArray(o.guests) ? o.guests : []).slice(0, 400).map((v, i) => {
        const g = record(v), table = tables.find(t => t.id === g.table);
        let seat = typeof g.seat === "number" && Number.isInteger(g.seat) && g.seat >= 1 && table && g.seat <= table.seats ? g.seat : undefined;
        if (table && (g.seat === undefined || g.seat === null))
            seat = Array.from({ length: table.seats }, (_, n) => n + 1).find(n => !occupied.has(`${table.id}:${n}`));
        if (table && seat && occupied.has(`${table.id}:${seat}`))
            seat = undefined;
        const assigned = !!table && seat !== undefined;
        if (assigned)
            occupied.add(`${table.id}:${seat}`);
        return { id: id(g.id, "guest", i), name: text(g.name, 100, `Guest ${i + 1}`), ...(text(g.group, 60) ? { group: text(g.group, 60) } : {}), ...(text(g.note, 240) ? { note: text(g.note, 240) } : {}), ...(assigned ? { table: table.id, seat } : {}) };
    });
    return { v: 1, title: text(o.title, 80, "Seating chart"), room, tables, guests };
}
export const NOTES = "Seating chart JSON: {v:1,title:string<=80,room:{width:number 2..200,height:number 2..200,unit:m|ft},tables:[{id?:string<=48,shape:round|rect|long,x:number,y:number,rotation:degrees,seats:integer 2..20,label:string<=80}]<=60,guests:[{id?:string<=48,name:string<=100,group?:string<=60,note?:string<=240,table?:table id,seat?:integer 1..table.seats}]<=400}. Coordinates are table centres in room units; y increases down. IDs are filled/deduplicated. Invalid/full/duplicate seat assignments become unseated; a table without a seat gets its first free seat. Removing a table unseats its guests. Table sizes and seat positions are computed. Whole saved JSON must fit 16,384 characters; large lists need short names/notes. No files or images.";
export function tableSize(table: SeatingTable, unit: SeatingDoc["room"]["unit"]) {
    const scale = unit === "ft" ? 1 / .3048 : 1;
    const width = table.shape === "round" ? Math.max(1.1, table.seats * .09) : table.shape === "long" ? Math.max(1.8, Math.ceil((table.seats - 2) / 2) * .55) : Math.max(1.6, Math.ceil((table.seats - 2) / 2) * .55);
    return { w: width * scale, h: (table.shape === "round" ? width : .85) * scale };
}
export function seatPositions(table: SeatingTable, unit: SeatingDoc["room"]["unit"]) {
    const { w, h } = tableSize(table, unit), gap = unit === "ft" ? .36 / .3048 : .36;
    return Array.from({ length: table.seats }, (_, i) => {
        let x: number, y: number;
        if (table.shape === "round") {
            const angle = i * Math.PI * 2 / table.seats - Math.PI / 2;
            x = Math.cos(angle) * (w / 2 + gap);
            y = Math.sin(angle) * (h / 2 + gap);
        }
        else if (i === 0) {
            x = -w / 2 - gap;
            y = 0;
        }
        else if (i === table.seats - 1) {
            x = w / 2 + gap;
            y = 0;
        }
        else {
            const n = i - 1, top = n < Math.ceil((table.seats - 2) / 2), count = top ? Math.ceil((table.seats - 2) / 2) : Math.floor((table.seats - 2) / 2), index = top ? n : n - Math.ceil((table.seats - 2) / 2);
            x = -w / 2 + w * (index + 1) / (count + 1);
            y = (top ? -1 : 1) * (h / 2 + gap);
        }
        const angle = table.rotation * Math.PI / 180;
        return { seat: i + 1, x: table.x + x * Math.cos(angle) - y * Math.sin(angle), y: table.y + x * Math.sin(angle) + y * Math.cos(angle) };
    });
}
export function tableExtent(t: SeatingTable, unit: SeatingDoc["room"]["unit"]) {
    const { w, h } = tableSize(t, unit), a = t.rotation * Math.PI / 180, r = unit === "ft" ? .6 : .18;
    const points = seatPositions(t, unit), halfW = Math.abs(w * Math.cos(a)) / 2 + Math.abs(h * Math.sin(a)) / 2, halfH = Math.abs(w * Math.sin(a)) / 2 + Math.abs(h * Math.cos(a)) / 2;
    return { x: Math.max(halfW, ...points.map(p => Math.abs(p.x - t.x) + r)), y: Math.max(halfH, ...points.map(p => Math.abs(p.y - t.y) + r)) };
}
export function keepTableInRoom(t: SeatingTable, room: SeatingDoc["room"]) {
    const extent = tableExtent(t, room.unit), clamp = (n: number, half: number, size: number) => size < 2 * half ? size / 2 : Math.max(half, Math.min(size - half, n));
    return { ...t, x: clamp(t.x, extent.x, room.width), y: clamp(t.y, extent.y, room.height) };
}
