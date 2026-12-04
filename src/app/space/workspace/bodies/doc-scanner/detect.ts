import { check, context, pause, surface } from "../collage/local-images.tsx";
import { validCorners, type Corners, type Point } from "./engine.ts";
type Line = {
    a: number;
    b: number;
    rho: number;
    score: number;
};
export async function detectPage(source: HTMLCanvasElement, signal: AbortSignal): Promise<Corners | null> {
    check(signal);
    const scale = Math.min(1, 420 / Math.max(source.width, source.height));
    const w = Math.max(3, Math.round(source.width * scale)), h = Math.max(3, Math.round(source.height * scale));
    const small = surface(w, h), ctx = context(small);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(source, 0, 0, w, h);
    const pixels = ctx.getImageData(0, 0, w, h).data;
    small.width = small.height = 1;
    const grey = new Float32Array(w * h), edges: {
        x: number;
        y: number;
        strength: number;
        angle: number;
    }[] = [];
    for (let i = 0; i < grey.length; i++)
        grey[i] = .2126 * pixels[i * 4] + .7152 * pixels[i * 4 + 1] + .0722 * pixels[i * 4 + 2];
    for (let y = 2; y < h - 2; y++) {
        for (let x = 2; x < w - 2; x++) {
            const i = y * w + x;
            const gx = -grey[i - w - 1] + grey[i - w + 1] - 2 * grey[i - 1] + 2 * grey[i + 1] - grey[i + w - 1] + grey[i + w + 1];
            const gy = -grey[i - w - 1] - 2 * grey[i - w] - grey[i - w + 1] + grey[i + w - 1] + 2 * grey[i + w] + grey[i + w + 1];
            const strength = Math.hypot(gx, gy);
            if (strength > 70)
                edges.push({ x, y, strength: Math.min(2, strength / 180), angle: (Math.atan2(gy, gx) * 180 / Math.PI + 180) % 180 });
        }
        if (y % 48 === 0) {
            await pause();
            check(signal);
        }
    }
    if (edges.length < 80)
        return null;
    const radius = Math.ceil(Math.hypot(w, h)), bins = radius * 2 + 1;
    const votes = new Float32Array(180 * bins), cos = Array.from({ length: 180 }, (_, n) => Math.cos(n * Math.PI / 180)), sin = cos.map((_, n) => Math.sin(n * Math.PI / 180));
    for (let i = 0; i < edges.length; i += Math.max(1, Math.ceil(edges.length / 24000))) {
        const e = edges[i], angle = Math.round(e.angle);
        for (let d = -5; d <= 5; d++) {
            const t = (angle + d + 180) % 180, r = Math.round(e.x * cos[t] + e.y * sin[t]) + radius;
            votes[t * bins + r] += e.strength;
        }
        if (i % 4096 === 0) {
            await pause();
            check(signal);
        }
    }
    function candidates(vertical: boolean, first: boolean): Line[] {
        const found: Line[] = [];
        for (let t = 0; t < 180; t += 2) {
            if (vertical ? t > 35 && t < 145 : t < 55 || t > 125)
                continue;
            for (let r = 1; r < bins - 1; r++) {
                const score = votes[t * bins + r], rho = r - radius;
                if (score < Math.min(w, h) * .12 || score < votes[t * bins + r - 1] || score < votes[t * bins + r + 1])
                    continue;
                const position = vertical ? (rho - h / 2 * sin[t]) / cos[t] / w : (rho - w / 2 * cos[t]) / sin[t] / h;
                if (first ? position < .015 || position > .44 : position < .56 || position > .985)
                    continue;
                found.push({ a: cos[t], b: sin[t], rho, score });
            }
        }
        found.sort((a, b) => b.score - a.score);
        const distinct: Line[] = [];
        for (const line of found) {
            if (!distinct.some(other => Math.abs(line.a * other.a + line.b * other.b) > .995 && Math.abs(Math.abs(line.rho) - Math.abs(other.rho)) < 8))
                distinct.push(line);
            if (distinct.length === 5)
                break;
        }
        return distinct;
    }
    const left = candidates(true, true), right = candidates(true, false), top = candidates(false, true), bottom = candidates(false, false);
    const intersect = (a: Line, b: Line): Point => { const d = a.a * b.b - b.a * a.b; return { x: (a.rho * b.b - b.rho * a.b) / d / (w - 1), y: (a.a * b.rho - b.a * a.rho) / d / (h - 1) }; };
    let best: Corners | null = null, bestScore = 0;
    for (const l of left)
        for (const r of right)
            for (const t of top)
                for (const b of bottom) {
                    const corners: Corners = [intersect(l, t), intersect(r, t), intersect(r, b), intersect(l, b)];
                    if (!validCorners(corners))
                        continue;
                    const area = corners.reduce((sum, p, i) => sum + p.x * corners[(i + 1) % 4].y - corners[(i + 1) % 4].x * p.y, 0) / 2;
                    if (area < .18 || area > .97)
                        continue;
                    let support = 0, weakest = 1;
                    for (let j = 0; j < 4; j++) {
                        const a = corners[j], z = corners[(j + 1) % 4];
                        let hits = 0;
                        for (let n = 0; n < 50; n++) {
                            const x = Math.round((a.x + (z.x - a.x) * (n + .5) / 50) * (w - 1)), y = Math.round((a.y + (z.y - a.y) * (n + .5) / 50) * (h - 1));
                            let strong = false;
                            for (let dy = -2; dy <= 2 && !strong; dy++)
                                for (let dx = -2; dx <= 2; dx++) {
                                    const px = x + dx, py = y + dy;
                                    if (px < 1 || py < 1 || px >= w - 1 || py >= h - 1)
                                        continue;
                                    const i = py * w + px;
                                    if (Math.abs(grey[i + 1] - grey[i - 1]) + Math.abs(grey[i + w] - grey[i - w]) > 35) {
                                        strong = true;
                                        break;
                                    }
                                }
                            if (strong)
                                hits++;
                        }
                        support += hits / 50;
                        weakest = Math.min(weakest, hits / 50);
                    }
                    const score = support + area * .4;
                    if (weakest >= .42 && score > bestScore) {
                        best = corners;
                        bestScore = score;
                    }
                }
    check(signal);
    return best;
}
