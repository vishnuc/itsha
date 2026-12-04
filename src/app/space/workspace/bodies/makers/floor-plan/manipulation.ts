import { openingGeometry, type FloorPlanDoc, type Opening } from "./model.ts";
const snap = (n: number, grid: number) => Math.round(n / grid) * grid;
export function movePlan(d: FloorPlanDoc, token: string, dx: number, dy: number, snapping: boolean, tolerance = d.grid * .35): FloorPlanDoc {
    const [mode, id] = token.includes(":") ? token.split(":") : ["move", token], round = (n: number) => snapping ? snap(n, d.grid) : n;
    const magnet = (value: number, targets: number[]) => {
        if (!snapping)
            return value;
        let result = round(value), distance = tolerance;
        for (const target of targets)
            if (Math.abs(value - target) < distance) {
                distance = Math.abs(value - target);
                result = target;
            }
        return result;
    };
    const rectangles = [...d.rooms, ...d.items.filter(p => p.rotation % 180 === 0)].filter(p => p.id !== id);
    const xs = rectangles.flatMap(p => [p.x, p.x + p.w / 2, p.x + p.w]), ys = rectangles.flatMap(p => [p.y, p.y + p.h / 2, p.y + p.h]);
    const moveRect = (p: {
        x: number;
        y: number;
        w: number;
        h: number;
    }) => ({ x: magnet(p.x + dx, xs.flatMap(x => [x, x - p.w / 2, x - p.w])), y: magnet(p.y + dy, ys.flatMap(y => [y, y - p.h / 2, y - p.h])) });
    if (mode === "resize")
        return { ...d,
            rooms: d.rooms.map(p => p.id === id ? { ...p, w: Math.min(200, Math.max(.1, magnet(p.x + p.w + dx, xs) - p.x)), h: Math.min(200, Math.max(.1, magnet(p.y + p.h + dy, ys) - p.y)) } : p),
            items: d.items.map(p => {
                if (p.id !== id)
                    return p;
                const a = p.rotation * Math.PI / 180;
                const w = Math.min(50, Math.max(.1, round(p.w + dx * Math.cos(a) + dy * Math.sin(a)))), h = Math.min(50, Math.max(.1, round(p.h - dx * Math.sin(a) + dy * Math.cos(a))));
                const dw = (w - p.w) / 2, dh = (h - p.h) / 2;
                return { ...p, x: p.x + dw * Math.cos(a) - dh * Math.sin(a) - dw, y: p.y + dw * Math.sin(a) + dh * Math.cos(a) - dh, w, h };
            }) };
    const movingWall = d.walls.find(p => p.id === id);
    const wx = movingWall ? Math.max(-500 - Math.min(movingWall.x1, movingWall.x2), Math.min(500 - Math.max(movingWall.x1, movingWall.x2), round(movingWall.x1 + dx) - movingWall.x1)) : dx;
    const wy = movingWall ? Math.max(-500 - Math.min(movingWall.y1, movingWall.y2), Math.min(500 - Math.max(movingWall.y1, movingWall.y2), round(movingWall.y1 + dy) - movingWall.y1)) : dy;
    const walls = d.walls.map(p => {
        if (p.id !== id)
            return p;
        if (mode !== "start" && mode !== "end")
            return { ...p, x1: p.x1 + wx, y1: p.y1 + wy, x2: p.x2 + wx, y2: p.y2 + wy };
        const start = mode === "start", x = (start ? p.x1 : p.x2) + dx, y = (start ? p.y1 : p.y2) + dy;
        const other = { x: start ? p.x2 : p.x1, y: start ? p.y2 : p.y1 };
        const ends = d.walls.filter(w => w.id !== id).flatMap(w => [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }]);
        const endpoint = snapping ? ends.filter(q => Math.hypot(q.x - x, q.y - y) < tolerance).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0] : undefined;
        const point = endpoint ?? { x: magnet(x, [other.x]), y: magnet(y, [other.y]) };
        return start ? { ...p, x1: point.x, y1: point.y } : { ...p, x2: point.x, y2: point.y };
    });
    const openings = (list: Opening[]) => list.map(p => {
        if (p.id === id) {
            const g = openingGeometry(p, d.walls);
            return { ...p, x: round(g.x + dx), y: round(g.y + dy) };
        }
        if (p.wall !== id || !movingWall)
            return p;
        const g = openingGeometry(p, d.walls), old = movingWall, next = walls.find(w => w.id === id)!;
        const length = (old.x2 - old.x1) ** 2 + (old.y2 - old.y1) ** 2;
        const t = length ? ((g.x - old.x1) * (old.x2 - old.x1) + (g.y - old.y1) * (old.y2 - old.y1)) / length : .5;
        return { ...p, x: next.x1 + t * (next.x2 - next.x1), y: next.y1 + t * (next.y2 - next.y1) };
    });
    return { ...d, rooms: d.rooms.map(p => p.id === id ? { ...p, ...moveRect(p) } : p), items: d.items.map(p => p.id === id ? { ...p, ...moveRect(p) } : p), walls, doors: openings(d.doors), windows: openings(d.windows) };
}
