import { isPhotoFocusScene, type FocusSceneId } from "../audio/focus-music/genres.ts";
import type { FocusLevels } from "../audio/focus-music/contract.ts";
import { makeStationPainter, paletteOf, ZERO, type Ctx } from "./station-art.ts";
import { fitCanvasBacking, sceneCanvas, sceneContext, type LiveScene, type SceneContext } from "./runtime.ts";
import { releaseCanvases } from "./preparation.ts";
export function buildStationScene(output: SceneContext, id: FocusSceneId): LiveScene {
    const transparent = isPhotoFocusScene(id);
    const crisp = transparent ? output.canvas : sceneCanvas();
    const soft = transparent ? crisp : sceneCanvas();
    const x = transparent ? output : sceneContext(crisp);
    const g = transparent ? output : sceneContext(soft, { alpha: false });
    if (!x || !g) {
        if (!transparent)
            releaseCanvases(crisp, soft);
        throw new Error("Station wallpaper backing unavailable");
    }
    const painter = makeStationPainter(id);
    let dark = false, time = 40, energy = 0, levels: FocusLevels = ZERO;
    const c: Ctx = { x, g, w: 0, h: 0, m: 0, u: 1, px: 1, py: 1, gx: 1, gy: 1,
        p: paletteOf(id, dark), dark, L: ZERO, dt: 0, t: time, o: 1, e: 0, rev: 0 };
    return {
        rate: () => transparent ? 15 : 20,
        mode(next) { dark = next; c.dark = next; c.p = paletteOf(id, next); c.rev++; },
        resize(w, h, ratio) {
            const pw = output.canvas.width, ph = output.canvas.height;
            const softRatio = Math.min(.5, Math.sqrt(1280 * 720 / (w * h)), ratio);
            const sw = transparent ? pw : Math.max(1, Math.round(w * softRatio));
            const sh = transparent ? ph : Math.max(1, Math.round(h * softRatio));
            if (!transparent) {
                fitCanvasBacking(crisp, pw, ph);
                fitCanvasBacking(soft, sw, sh);
            }
            c.w = w;
            c.h = h;
            c.m = Math.min(w, h);
            c.u = c.m / 1080;
            c.px = pw / w;
            c.py = ph / h;
            c.gx = sw / w;
            c.gy = sh / h;
            c.rev++;
        },
        levels(next) { levels = next; },
        settle() { levels = ZERO; },
        frame(dt) {
            if (!c.w || !c.h)
                return;
            energy += ((levels.level > .003 ? 1 : 0) - energy) * Math.min(1, dt * 1.5);
            time += dt * (.35 + .65 * energy);
            c.L = levels;
            c.dt = dt;
            c.t = time;
            c.e = energy;
            x.globalCompositeOperation = "source-over";
            g.globalCompositeOperation = "source-over";
            x.setTransform(1, 0, 0, 1, 0, 0);
            x.clearRect(0, 0, crisp.width, crisp.height);
            x.setTransform(c.px, 0, 0, c.py, 0, 0);
            if (!transparent)
                g.setTransform(c.gx, 0, 0, c.gy, 0, 0);
            painter.draw(c);
            x.globalCompositeOperation = "source-over";
            g.globalCompositeOperation = "source-over";
            g.globalAlpha = 1;
            x.globalAlpha = 1;
            if (!transparent) {
                const w = output.canvas.width, h = output.canvas.height;
                output.setTransform(1, 0, 0, 1, 0, 0);
                output.drawImage(soft, 0, 0, w, h);
                output.drawImage(crisp, 0, 0);
            }
        },
        dispose() {
            painter.dispose();
            if (!transparent)
                releaseCanvases(crisp, soft);
        },
    };
}
