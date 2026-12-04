import { check, clamp, context, pause, surface } from "../collage/local-images.tsx";
export type Point = {
    x: number;
    y: number;
};
export type Corners = [
    Point,
    Point,
    Point,
    Point
];
export type ScanFilter = "Original" | "Grey" | "Black & white" | "Enhance";
export type PageEdit = {
    corners: Corners;
    rotation: number;
    filter: ScanFilter;
};
export const FULL: Corners = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];
export const freshPage = (): PageEdit => ({ corners: FULL.map(point => ({ ...point })) as Corners, rotation: 0, filter: "Original" });
export function validCorners(points: Corners) {
    let area = 0;
    for (let i = 0; i < 4; i++) {
        const a = points[i], b = points[(i + 1) % 4], c = points[(i + 2) % 4];
        if (!Number.isFinite(a.x + a.y) || a.x < 0 || a.x > 1 || a.y < 0 || a.y > 1)
            return false;
        if ((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) <= .0001)
            return false;
        area += a.x * b.y - b.x * a.y;
    }
    return area > .005;
}
function homography(points: Corners) {
    const unit = FULL, matrix: number[][] = [];
    for (let i = 0; i < 4; i++) {
        const { x, y } = unit[i], u = points[i].x, v = points[i].y;
        matrix.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
    }
    for (let col = 0; col < 8; col++) {
        let pivot = col;
        for (let row = col + 1; row < 8; row++)
            if (Math.abs(matrix[row][col]) > Math.abs(matrix[pivot][col]))
                pivot = row;
        if (Math.abs(matrix[pivot][col]) < 1e-10)
            throw new Error("These corners are too close together. Reset them and try again.");
        [matrix[col], matrix[pivot]] = [matrix[pivot], matrix[col]];
        const divisor = matrix[col][col];
        for (let c = col; c <= 8; c++)
            matrix[col][c] /= divisor;
        for (let row = 0; row < 8; row++)
            if (row !== col) {
                const factor = matrix[row][col];
                for (let c = col; c <= 8; c++)
                    matrix[row][c] -= factor * matrix[col][c];
            }
    }
    return matrix.map(row => row[8]);
}
export async function warpPage(source: HTMLCanvasElement, edit: PageEdit, edge: number, signal?: AbortSignal): Promise<HTMLCanvasElement> {
    check(signal);
    if (!validCorners(edit.corners))
        throw new Error("Keep all four corners in order around the page without crossing edges.");
    if (edge <= 700 && Math.max(source.width, source.height) > 1050) {
        const scale = 1050 / Math.max(source.width, source.height), proxy = surface(Math.round(source.width * scale), Math.round(source.height * scale));
        try {
            context(proxy).drawImage(source, 0, 0, proxy.width, proxy.height);
            return await warpPage(proxy, edit, edge, signal);
        }
        finally {
            proxy.width = proxy.height = 1;
        }
    }
    const points = edit.corners.map(point => ({ x: point.x * (source.width - 1), y: point.y * (source.height - 1) })) as Corners;
    const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
    const width = Math.max(distance(points[0], points[1]), distance(points[3], points[2])) + 1, height = Math.max(distance(points[0], points[3]), distance(points[1], points[2])) + 1;
    const scale = Math.min(1, edge / Math.max(width, height)), w = Math.max(2, Math.round(width * scale)), h = Math.max(2, Math.round(height * scale));
    const input = context(source).getImageData(0, 0, source.width, source.height), output = surface(w, h), ctx = context(output), result = ctx.createImageData(w, h), a = homography(points), pixels = result.data;
    try {
        for (let y = 0; y < h; y++) {
            const v = y / (h - 1);
            for (let x = 0; x < w; x++) {
                const u = x / (w - 1), denominator = a[6] * u + a[7] * v + 1;
                if (Math.abs(denominator) < 1e-9)
                    throw new Error("This crop is too distorted. Reset the corners and try again.");
                const sx = clamp((a[0] * u + a[1] * v + a[2]) / denominator, 0, source.width - 1), sy = clamp((a[3] * u + a[4] * v + a[5]) / denominator, 0, source.height - 1);
                const x0 = Math.floor(sx), y0 = Math.floor(sy), x1 = Math.min(source.width - 1, x0 + 1), y1 = Math.min(source.height - 1, y0 + 1), fx = sx - x0, fy = sy - y0, out = (y * w + x) * 4;
                const p00 = (y0 * source.width + x0) * 4, p10 = (y0 * source.width + x1) * 4, p01 = (y1 * source.width + x0) * 4, p11 = (y1 * source.width + x1) * 4;
                const t00 = (1 - fx) * (1 - fy), t10 = fx * (1 - fy), t01 = (1 - fx) * fy, t11 = fx * fy;
                const a00 = input.data[p00 + 3] / 255, a10 = input.data[p10 + 3] / 255, a01 = input.data[p01 + 3] / 255, a11 = input.data[p11 + 3] / 255;
                for (let c = 0; c < 3; c++)
                    pixels[out + c] = (input.data[p00 + c] * a00 + 255 * (1 - a00)) * t00 + (input.data[p10 + c] * a10 + 255 * (1 - a10)) * t10 + (input.data[p01 + c] * a01 + 255 * (1 - a01)) * t01 + (input.data[p11 + c] * a11 + 255 * (1 - a11)) * t11;
                pixels[out + 3] = 255;
            }
            if (y % 24 === 0) {
                await pause();
                check(signal);
            }
        }
        await filterPage(result, edit.filter, signal);
        ctx.putImageData(result, 0, 0);
        check(signal);
        if (!edit.rotation)
            return output;
        const sideways = edit.rotation % 180 !== 0, rotated = surface(sideways ? h : w, sideways ? w : h), rotatedCtx = context(rotated);
        rotatedCtx.translate(rotated.width / 2, rotated.height / 2);
        rotatedCtx.rotate(edit.rotation * Math.PI / 180);
        rotatedCtx.drawImage(output, -w / 2, -h / 2);
        output.width = output.height = 1;
        return rotated;
    }
    catch (error) {
        output.width = output.height = 1;
        throw error;
    }
}
async function filterPage(image: ImageData, filter: ScanFilter, signal?: AbortSignal) {
    if (filter === "Original")
        return;
    const { width: w, height: h, data } = image, stride = w + 1;
    if (filter === "Grey") {
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const p = (y * w + x) * 4, value = data[p] * .2126 + data[p + 1] * .7152 + data[p + 2] * .0722;
                data[p] = data[p + 1] = data[p + 2] = value;
            }
            if (y % 48 === 0) {
                await pause();
                check(signal);
            }
        }
        return;
    }
    const grey = new Uint8Array(w * h), sums = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
        let row = 0;
        for (let x = 0; x < w; x++) {
            const i = y * w + x, p = i * 4;
            grey[i] = Math.round(data[p] * .2126 + data[p + 1] * .7152 + data[p + 2] * .0722);
            row += grey[i];
            sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1] + row;
        }
        if (y % 48 === 0) {
            await pause();
            check(signal);
        }
    }
    const radius = Math.max(8, Math.round(Math.min(w, h) * .035));
    for (let y = 0; y < h; y++) {
        const y0 = Math.max(0, y - radius), y1 = Math.min(h, y + radius + 1);
        for (let x = 0; x < w; x++) {
            const i = y * w + x, p = i * 4, x0 = Math.max(0, x - radius), x1 = Math.min(w, x + radius + 1);
            const mean = (sums[y1 * stride + x1] - sums[y0 * stride + x1] - sums[y1 * stride + x0] + sums[y0 * stride + x0]) / ((x1 - x0) * (y1 - y0));
            if (filter === "Black & white")
                data[p] = data[p + 1] = data[p + 2] = grey[i] < Math.max(12, mean * .9 - 5) ? 0 : 255;
            else {
                const lift = 245 / Math.max(70, mean);
                for (let c = 0; c < 3; c++)
                    data[p + c] = clamp((data[p + c] * lift - 128) * 1.12 + 128, 0, 255);
            }
        }
        if (y % 24 === 0) {
            await pause();
            check(signal);
        }
    }
}
