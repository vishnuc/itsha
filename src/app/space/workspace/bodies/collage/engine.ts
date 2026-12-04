import { CENTER, context, cover, surface, type LocalImage, type Placement } from "./local-images.tsx";
export type Layout = "Grid" | "Mosaic" | "Strip" | "Rows" | "Feature top" | "Feature right";
export type Cell = {
    x: number;
    y: number;
    width: number;
    height: number;
};
export type CollageCell = Placement & {
    image: string | null;
};
export const RATIOS = { "1:1": 1, "4:5": 4 / 5, "16:9": 16 / 9, "9:16": 9 / 16, A4: 210 / 297 };
export const LAYOUTS: Layout[] = ["Grid", "Mosaic", "Feature top", "Feature right", "Strip", "Rows"];
export function cellsFor(count: number, layout: Layout, split = .55): Cell[] {
    count = Math.max(1, Math.min(9, Math.round(count)));
    if (count === 1)
        return [{ x: 0, y: 0, width: 1, height: 1 }];
    if (layout === "Rows")
        return cellsFor(count, "Strip").map(r => ({ x: r.y, y: r.x, width: r.height, height: r.width }));
    if (layout === "Feature right")
        return cellsFor(count, "Mosaic", split).map(r => ({ ...r, x: 1 - r.x - r.width }));
    if (layout === "Feature top")
        return cellsFor(count, "Mosaic", split).map(r => ({ x: r.y, y: r.x, width: r.height, height: r.width }));
    if (layout === "Strip")
        return Array.from({ length: count }, (_, i) => ({ x: i / count, y: 0, width: 1 / count, height: 1 }));
    if (layout === "Mosaic") {
        const tail = cellsFor(count - 1, count - 1 === 2 ? "Rows" : "Grid");
        return [{ x: 0, y: 0, width: split, height: 1 }, ...tail.map(cell => ({ ...cell, x: split + cell.x * (1 - split), width: cell.width * (1 - split) }))];
    }
    const rows = Math.ceil(count / Math.ceil(Math.sqrt(count))), perRow = Math.ceil(count / rows), result: Cell[] = [];
    for (let row = 0, left = count; row < rows; row++) {
        const columns = Math.min(perRow, left);
        for (let col = 0; col < columns; col++)
            result.push({ x: col / columns, y: row / rows, width: 1 / columns, height: 1 / rows });
        left -= columns;
    }
    return result;
}
export type CollageOptions = {
    count: number;
    layout: Layout;
    ratio: keyof typeof RATIOS;
    spacing: number;
    radius: number;
    background: string;
    split?: number;
    shape: "Rectangle" | "Circle";
};
export function drawCollage(canvas: HTMLCanvasElement, images: LocalImage[], cells: CollageCell[], options: CollageOptions, edge: number) {
    const ratio = RATIOS[options.ratio];
    canvas.width = Math.round(edge * Math.min(1, ratio));
    canvas.height = Math.round(edge / Math.max(1, ratio));
    const ctx = context(canvas);
    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const gap = options.spacing * Math.min(canvas.width, canvas.height) / 1000;
    const rects = cellsFor(options.count, options.layout, options.split);
    rects.forEach((rect, index) => {
        const x = rect.x * canvas.width + gap, y = rect.y * canvas.height + gap, w = Math.max(1, rect.width * canvas.width - gap * 2), h = Math.max(1, rect.height * canvas.height - gap * 2);
        const cell = cells[index], image = images.find(image => image.id === cell?.image);
        ctx.save();
        ctx.translate(x, y);
        ctx.beginPath();
        if (options.shape === "Circle") {
            const r = Math.min(w, h) / 2;
            ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
        }
        else {
            const r = Math.min(w / 2, h / 2, options.radius * Math.min(canvas.width, canvas.height) / 1000);
            ctx.roundRect(0, 0, w, h, r);
        }
        ctx.clip();
        if (image)
            cover(ctx, image.canvas, w, h, cell ?? CENTER);
        else {
            ctx.fillStyle = "rgba(127,127,127,.15)";
            ctx.fillRect(0, 0, w, h);
            ctx.fillStyle = "#767676";
            ctx.font = `${Math.max(12, edge / 45)}px system-ui`;
            ctx.textAlign = "center";
            ctx.fillText(String(index + 1), w / 2, h / 2);
        }
        ctx.restore();
    });
    return canvas;
}
export function exportCollage(images: LocalImage[], cells: CollageCell[], options: CollageOptions, edge: number) { return drawCollage(surface(1, 1), images, cells, options, edge); }
