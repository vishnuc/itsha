import { releaseCanvases } from "./preparation.ts";
import { fitCanvasBacking, clamp01, seededRandom, smoothstep, sceneCanvas, sceneContext, loadSceneImage, closeSceneImage, imageWidth, imageHeight, type SceneImage, type LiveScene, type SceneCanvas, type SceneContext } from "./runtime.ts";
type Bead = {
    x: number;
    y: number;
    r: number;
    target: number;
    grow: number;
    sag: number;
};
type Runner = {
    x: number;
    y: number;
    r: number;
    vy: number;
    stuck: number;
    untilStick: number;
    sinceTrail: number;
    trailSpacing: number;
    lastX: number;
    lastY: number;
    wobbleAmp: number;
    wobblePhase: number;
    wobbleFreq: number;
    ripple: number;
};
type Residue = {
    x: number;
    y: number;
    r: number;
    born: number;
    life: number;
};
type Streak = {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    w: number;
    born: number;
    life: number;
};
const PIXELS_PER_BEAD = 6000;
const MIN_BEADS = 90;
const MAX_BEADS = 800;
const MAX_RUNNERS = 4;
const MAX_RESIDUE = 320;
const MAX_STREAKS = 480;
const PHOTO_SRC = "/placeholder.svg";
const PHOTO_SRC_DAY = "/placeholder.svg";
const DAY_SHADE = 0.45;
const LENS_FIELD = 3.4;
const LENS_MIN_RADIUS = 2.2;
const SPRITE_STEP = 0.25;
const SPRITE_MAX_R = 14;
const RELEASE_RADIUS = 5.2;
const REST_RADIUS = 2.8;
const FPS = 24;
const DRYING_FPS = 12;
const IDLE_FPS = 6;
const SLOW_STEP = 0.125;
const MAX_PATCHES = 48;
const DAMAGE_TILE = 96;
const MAX_DAMAGE_RUNS = 24;
const FILM_LEVELS = 12;
function makeBeadSprite(radius: number, dpr: number, dark: boolean): {
    canvas: SceneCanvas;
    pad: number;
} {
    const k = dark ? 1 : DAY_SHADE;
    const pad = radius * 0.7 + 1.5;
    const size = Math.ceil((radius + pad) * 2 * dpr);
    const canvas = sceneCanvas();
    canvas.width = size;
    canvas.height = size;
    const context = sceneContext(canvas);
    if (!context) {
        releaseCanvases(canvas);
        throw new Error("Droplet sprite context unavailable");
    }
    context.scale(dpr, dpr);
    const c = radius + pad;
    const r = radius;
    const shadow = context.createRadialGradient(c + r * 0.12, c + r * 0.3, r * 0.3, c, c, r * 1.2);
    shadow.addColorStop(0, `rgba(2,9,20,${0.24 * k})`);
    shadow.addColorStop(0.8, `rgba(2,9,20,${0.10 * k})`);
    shadow.addColorStop(1, "rgba(2,9,20,0)");
    context.fillStyle = shadow;
    context.fillRect(0, 0, c * 2, c * 2);
    context.save();
    context.beginPath();
    context.arc(c, c, r, 0, Math.PI * 2);
    context.clip();
    const body = context.createLinearGradient(c, c - r, c, c + r);
    body.addColorStop(0, `rgba(3,12,25,${0.72 * k})`);
    body.addColorStop(0.35, `rgba(6,20,38,${0.43 * k})`);
    body.addColorStop(0.65, "rgba(32,65,98,0.10)");
    body.addColorStop(0.9, "rgba(194,222,245,0.10)");
    body.addColorStop(1, "rgba(215,235,250,0.05)");
    context.fillStyle = body;
    context.fillRect(c - r, c - r, r * 2, r * 2);
    const rim = context.createRadialGradient(c, c, r * 0.65, c, c, r);
    rim.addColorStop(0, "rgba(4,15,29,0)");
    rim.addColorStop(0.72, `rgba(4,15,29,${0.08 * k})`);
    rim.addColorStop(0.93, `rgba(4,15,29,${0.38 * (dark ? 1 : 0.7)})`);
    rim.addColorStop(1, "rgba(4,15,29,0)");
    context.fillStyle = rim;
    context.fillRect(c - r, c - r, r * 2, r * 2);
    const lip = context.createLinearGradient(c - r, c, c + r, c);
    lip.addColorStop(0, "rgba(216,236,255,0)");
    lip.addColorStop(0.38, "rgba(221,240,255,0.66)");
    lip.addColorStop(0.7, "rgba(205,230,250,0.24)");
    lip.addColorStop(1, "rgba(216,236,255,0)");
    context.strokeStyle = lip;
    context.lineWidth = Math.max(0.5, r * 0.13);
    context.beginPath();
    context.arc(c, c + r * 0.02, r * 0.83, Math.PI * 0.13, Math.PI * 0.91);
    context.stroke();
    const hx = c - r * 0.3;
    const hy = c + r * 0.63;
    const hr = Math.max(0.4, r * 0.17);
    const spec = context.createRadialGradient(hx, hy, 0, hx, hy, hr);
    spec.addColorStop(0, "rgba(242,250,255,0.66)");
    spec.addColorStop(0.45, "rgba(225,242,255,0.25)");
    spec.addColorStop(1, "rgba(225,242,255,0)");
    context.fillStyle = spec;
    context.fillRect(hx - hr, hy - hr, hr * 2, hr * 2);
    context.restore();
    return { canvas, pad };
}
export function buildScene(context: SceneContext, photoSource: (src: string) => string | undefined = () => undefined): LiveScene {
    const random = seededRandom(0x47464153);
    let width = 0;
    let height = 0;
    let dpr = 1;
    let sprites = new Map<number, {
        canvas: SceneCanvas;
        pad: number;
    }>();
    const layer = sceneCanvas();
    const glass = sceneContext(layer);
    if (!glass) {
        releaseCanvases(layer);
        throw new Error("Droplet glass context unavailable");
    }
    let fullRedraw = true;
    const patches: number[] = [];
    let slowClock = 0;
    let dark = true;
    type Photo = SceneImage;
    let photo: Photo | null = null;
    let disposed = false;
    let photoRequest: AbortController | undefined;
    let photoReady: Promise<void> | undefined;
    const loadPhoto = (src: string) => {
        photoRequest?.abort();
        const request = new AbortController();
        photoRequest = request;
        const timer = setTimeout(() => request.abort(), 45000);
        const unavailable = () => {
            if (typeof document === "undefined" && !disposed && photoRequest === request) {
                context.canvas.dispatchEvent(new Event("live-scene-failed"));
            }
        };
        photoReady = loadSceneImage(photoSource(src) || src, request.signal).then(next => {
            if (disposed || photoRequest !== request) {
                closeSceneImage(next);
                return;
            }
            if (!next) {
                unavailable();
                return;
            }
            closeSceneImage(photo);
            photo = next;
            fullRedraw = true;
        }).catch(unavailable).finally(() => clearTimeout(timer));
    };
    let requested = false;
    const beads: Bead[] = [];
    let hadMotion = false;
    let runners: Runner[] = [];
    let residue: Residue[] = [];
    let streaks: Streak[] = [];
    let nextRunnerAt = 0.4;
    let spawnAccumulator = 0;
    let seeded = false;
    const targetBeads = () => Math.min(MAX_BEADS, Math.max(MIN_BEADS, Math.round((width * height) / PIXELS_PER_BEAD)));
    const beadRadius = () => 1.6 + 6.6 * Math.pow(random(), 2.1);
    const makeBead = (full: boolean): Bead => {
        const target = beadRadius();
        return {
            x: random() * width,
            y: random() * height,
            r: full ? target : 0.25,
            target,
            grow: 0.25 + random() * 0.6,
            sag: random() < 0.25 ? 0.02 + random() * 0.05 : 0.08 + random() * 0.22 * Math.min(1, target / 5),
        };
    };
    const touch = (x: number, y: number, r: number) => {
        const half = (1.7 * r + 2.5) * 1.2;
        patches.push(x - half, y - half, x + half, y + half);
    };
    const spriteFor = (radius: number) => {
        const key = Math.min(SPRITE_MAX_R, Math.max(SPRITE_STEP, Math.round(radius / SPRITE_STEP) * SPRITE_STEP));
        let sprite = sprites.get(key);
        if (!sprite) {
            sprite = makeBeadSprite(key, dpr, dark);
            sprites.set(key, sprite);
        }
        return { sprite, scale: radius / key };
    };
    const lensZones = [[0.96, LENS_FIELD, 1], [0.74, 2.6, 0.5], [0.46, 2.0, 0.28]] as const;
    let lensW = 0, lensH = 0, lensPhoto: Photo | null = null;
    let cover = 1, offsetX = 0, offsetY = 0;
    const drawLens = (target: SceneContext, x: number, y: number, radius: number, alpha: number) => {
        if (!photo)
            return;
        const iw = imageWidth(photo);
        const ih = imageHeight(photo);
        if (lensPhoto !== photo || lensW !== width || lensH !== height) {
            lensPhoto = photo;
            lensW = width;
            lensH = height;
            cover = Math.max(width / iw, height / ih);
            offsetX = (width - iw * cover) / 2;
            offsetY = (height - ih * cover) / 2;
        }
        for (const [zone, magnification, opacity] of lensZones) {
            const field = radius * magnification;
            const sw = Math.min(iw, field * 2 / cover);
            const sh = Math.min(ih, field * 2 / cover);
            const sx = Math.max(0, Math.min(iw - sw, (x - offsetX) / cover - sw / 2));
            const sy = Math.max(0, Math.min(ih - sh, (y - offsetY) / cover - sh / 2));
            target.save();
            target.globalAlpha = alpha * opacity;
            target.beginPath();
            target.arc(0, 0, radius * zone, 0, Math.PI * 2);
            target.clip();
            target.scale(-1, -1);
            target.drawImage(photo, sx, sy, sw, sh, -radius, -radius, radius * 2, radius * 2);
            target.restore();
        }
    };
    const drawBead = (target: SceneContext, x: number, y: number, radius: number, alpha: number, stretch = 0, tilt = 0) => {
        if (radius <= 0.15 || alpha <= 0.004)
            return;
        const { sprite, scale } = spriteFor(radius);
        const box = (sprite.canvas.width / dpr) * scale;
        const elongation = Math.sqrt(1 + stretch);
        const hasLens = !!photo && radius >= LENS_MIN_RADIUS;
        if (!hasLens && tilt === 0) {
            const bw = box / elongation, bh = box * elongation;
            target.globalAlpha = alpha;
            target.drawImage(sprite.canvas, x - bw / 2, y - bh / 2, bw, bh);
            target.globalAlpha = 1;
            return;
        }
        target.save();
        const c = Math.cos(tilt), s = Math.sin(tilt);
        target.setTransform(dpr * c / elongation, dpr * s / elongation, -dpr * s * elongation, dpr * c * elongation, dpr * x, dpr * y);
        if (hasLens)
            drawLens(target, x, y, radius, alpha);
        target.globalAlpha = alpha;
        target.drawImage(sprite.canvas, -box / 2, -box / 2, box, box);
        target.restore();
    };
    const residueLook = (dot: Residue, seconds: number) => {
        const age = (seconds - dot.born) / dot.life;
        const dry = age < 0.7 ? 1 : Math.max(0, 1 - (age - 0.7) / 0.3);
        return { r: dot.r * (0.6 + 0.4 * dry), alpha: dry };
    };
    const drawResting = (target: SceneContext, seconds: number, x0: number, y0: number, x1: number, y1: number) => {
        for (const dot of residue) {
            const reach = (1.7 * dot.r + 2.5) * 1.2;
            if (dot.x + reach < x0 || dot.x - reach > x1 || dot.y + reach < y0 || dot.y - reach > y1)
                continue;
            const look = residueLook(dot, seconds);
            drawBead(target, dot.x, dot.y, look.r, look.alpha);
        }
        for (const bead of beads) {
            const reach = (1.7 * bead.r + 2.5) * 1.2;
            if (bead.x + reach < x0 || bead.x - reach > x1 || bead.y + reach < y0 || bead.y - reach > y1)
                continue;
            drawBead(target, bead.x, bead.y, bead.r, Math.min(1, bead.r / 0.9), bead.sag);
        }
    };
    const flushGlass = (seconds: number, mark: (x0: number, y0: number, x1: number, y1: number) => void) => {
        const w = layer.width;
        const h = layer.height;
        if (!fullRedraw && patches.length <= MAX_PATCHES * 4) {
            for (let i = 0; i < patches.length; i += 4) {
                for (let j = i + 4; j < patches.length;) {
                    if (patches[i] <= patches[j + 2] && patches[i + 2] >= patches[j] &&
                        patches[i + 1] <= patches[j + 3] && patches[i + 3] >= patches[j + 1]) {
                        patches[i] = Math.min(patches[i], patches[j]);
                        patches[i + 1] = Math.min(patches[i + 1], patches[j + 1]);
                        patches[i + 2] = Math.max(patches[i + 2], patches[j + 2]);
                        patches[i + 3] = Math.max(patches[i + 3], patches[j + 3]);
                        patches.splice(j, 4);
                        j = i + 4;
                    }
                    else
                        j += 4;
                }
            }
        }
        if (!fullRedraw && patches.length > MAX_PATCHES * 4)
            fullRedraw = true;
        if (fullRedraw) {
            glass.setTransform(1, 0, 0, 1, 0, 0);
            glass.clearRect(0, 0, w, h);
            glass.setTransform(dpr, 0, 0, dpr, 0, 0);
            drawResting(glass, seconds, -Infinity, -Infinity, Infinity, Infinity);
            glass.setTransform(1, 0, 0, 1, 0, 0);
            fullRedraw = false;
            patches.length = 0;
            return true;
        }
        for (let i = 0; i < patches.length; i += 4) {
            const dx0 = Math.max(0, Math.floor(patches[i] * dpr));
            const dy0 = Math.max(0, Math.floor(patches[i + 1] * dpr));
            const dx1 = Math.min(w, Math.ceil(patches[i + 2] * dpr));
            const dy1 = Math.min(h, Math.ceil(patches[i + 3] * dpr));
            if (dx1 <= dx0 || dy1 <= dy0)
                continue;
            mark(dx0, dy0, dx1, dy1);
            glass.save();
            glass.setTransform(1, 0, 0, 1, 0, 0);
            glass.beginPath();
            glass.rect(dx0, dy0, dx1 - dx0, dy1 - dy0);
            glass.clip();
            glass.clearRect(dx0, dy0, dx1 - dx0, dy1 - dy0);
            glass.setTransform(dpr, 0, 0, dpr, 0, 0);
            drawResting(glass, seconds, dx0 / dpr, dy0 / dpr, dx1 / dpr, dy1 / dpr);
            glass.restore();
        }
        patches.length = 0;
        return false;
    };
    const makeRunner = (x: number, y: number, r: number): Runner => ({
        x, y, r,
        vy: 0,
        stuck: 0,
        untilStick: 20 + random() * 80,
        sinceTrail: 0,
        trailSpacing: 10 + random() * 26,
        lastX: x,
        lastY: y,
        wobbleAmp: 4 + random() * 6,
        wobblePhase: random() * Math.PI * 2,
        wobbleFreq: 0.018 + random() * 0.022,
        ripple: 0,
    });
    const release = (index: number) => {
        const bead = beads[index];
        beads.splice(index, 1);
        touch(bead.x, bead.y, bead.r);
        runners.push(makeRunner(bead.x, bead.y, Math.max(5.5, bead.r * 1.15 + 1.2)));
    };
    const spawnRunner = () => {
        if (runners.length >= MAX_RUNNERS)
            return;
        if (random() < 0.4) {
            const heavy: number[] = [];
            for (let i = 0; i < beads.length; i++)
                if (beads[i].r >= RELEASE_RADIUS * 0.9)
                    heavy.push(i);
            if (heavy.length) {
                release(heavy[Math.floor(random() * heavy.length)]);
                return;
            }
        }
        const r = 5.5 + random() * 3.5;
        runners.push(makeRunner(random() * width, -r, r));
    };
    const deposit = (runner: Runner, seconds: number) => {
        streaks.push({ x0: runner.lastX, y0: runner.lastY, x1: runner.x, y1: runner.y, w: runner.r * 0.5, born: seconds, life: 4 + random() * 4 });
        runner.lastX = runner.x;
        runner.lastY = runner.y;
        runner.trailSpacing = 10 + random() * 26;
        if (random() < 0.42) {
            const count = random() < 0.15 ? 2 : 1;
            for (let i = 0; i < count; i++) {
                const r = runner.r * (0.07 + 0.30 * random() * random());
                const dot = {
                    x: runner.x + (random() - 0.5) * runner.r * 1.2,
                    y: runner.y - random() * 6,
                    r, born: seconds, life: 6 + random() * 12,
                };
                residue.push(dot);
                touch(dot.x, dot.y, dot.r);
            }
        }
        if (residue.length > MAX_RESIDUE) {
            for (const dot of residue.splice(0, residue.length - MAX_RESIDUE))
                touch(dot.x, dot.y, dot.r);
        }
        if (streaks.length > MAX_STREAKS)
            streaks.splice(0, streaks.length - MAX_STREAKS);
    };
    const simulate = (dt: number, seconds: number) => {
        slowClock += dt;
        const slow = slowClock >= SLOW_STEP;
        if (slow)
            slowClock %= SLOW_STEP;
        for (const bead of beads) {
            if (bead.r < bead.target) {
                bead.r = Math.min(bead.target, bead.r + bead.grow * dt);
                if (slow || bead.r >= bead.target)
                    touch(bead.x, bead.y, bead.r);
            }
        }
        const target = targetBeads();
        if (beads.length < target) {
            spawnAccumulator += dt;
            while (spawnAccumulator > 0.12 && beads.length < target) {
                spawnAccumulator -= 0.12;
                beads.push(makeBead(false));
            }
        }
        else
            spawnAccumulator = 0;
        if (runners.length < MAX_RUNNERS) {
            for (let i = beads.length - 1; i >= 0; i--) {
                const bead = beads[i];
                if (bead.r >= RELEASE_RADIUS && bead.r >= bead.target && random() < 0.012 * dt) {
                    release(i);
                    break;
                }
            }
        }
        if (seconds >= nextRunnerAt) {
            spawnRunner();
            nextRunnerAt = seconds + 2.2 + random() * 3;
        }
        for (let i = runners.length - 1; i >= 0; i--) {
            const runner = runners[i];
            runner.ripple *= Math.exp(-dt * 6);
            if (runner.stuck > 0) {
                runner.stuck -= dt;
                runner.vy *= Math.exp(-9 * dt);
            }
            else {
                const g = 240 * (runner.r / 7);
                runner.vy = g / 1.7 + (runner.vy - g / 1.7) * Math.exp(-1.7 * dt);
                if (runner.vy > 240)
                    runner.vy = 240;
            }
            const step = runner.vy * dt;
            if (step > 0) {
                runner.y += step;
                const drift = runner.wobbleAmp * runner.wobbleFreq * Math.cos(runner.y * runner.wobbleFreq + runner.wobblePhase);
                runner.x += drift * step;
                runner.untilStick -= step;
                runner.sinceTrail += step;
                runner.r -= 0.005 * step * (6.5 / runner.r);
                if (runner.sinceTrail >= runner.trailSpacing) {
                    runner.sinceTrail = 0;
                    deposit(runner, seconds);
                }
                if (runner.untilStick <= 0) {
                    runner.untilStick = 25 + random() * 90;
                    const hold = 0.62 - 0.05 * (runner.r - 6);
                    if (random() < hold)
                        runner.stuck = 0.25 + random() * 0.95;
                }
                const reach = runner.r * 1.05;
                for (let j = beads.length - 1; j >= 0; j--) {
                    const bead = beads[j];
                    const dx = bead.x - runner.x;
                    if (dx > reach + bead.r || dx < -reach - bead.r)
                        continue;
                    const dy = bead.y - runner.y;
                    if (dy > reach + bead.r || dy < -reach - bead.r)
                        continue;
                    if (dx * dx + dy * dy > (reach + bead.r * 0.6) ** 2)
                        continue;
                    beads.splice(j, 1);
                    touch(bead.x, bead.y, bead.r);
                    runner.r = Math.sqrt(runner.r * runner.r + 0.55 * bead.r * bead.r);
                    runner.vy += 12;
                    runner.stuck = 0;
                    runner.ripple = 0.3;
                }
            }
            let merged = false;
            for (let j = 0; j < i; j++) {
                const other = runners[j];
                if (Math.hypot(runner.x - other.x, runner.y - other.y) > (runner.r + other.r) * 0.82)
                    continue;
                const a = other.r * other.r;
                const b = runner.r * runner.r;
                other.x = (other.x * a + runner.x * b) / (a + b);
                other.y = Math.max(other.y, runner.y);
                other.r = Math.min(SPRITE_MAX_R, Math.sqrt(a + b));
                other.vy = Math.max(other.vy, runner.vy);
                other.stuck = 0;
                other.ripple = 0.45;
                runners.splice(i, 1);
                merged = true;
                break;
            }
            if (merged)
                continue;
            if (runner.y - runner.r > height) {
                runners.splice(i, 1);
            }
            else if (runner.r < REST_RADIUS) {
                runners.splice(i, 1);
                beads.push({ x: runner.x, y: runner.y, r: runner.r, target: runner.r, grow: 0.3, sag: 0.18 + random() * 0.12 });
                touch(runner.x, runner.y, runner.r);
            }
        }
        for (let i = residue.length - 1; i >= 0; i--) {
            const dot = residue[i];
            const age = (seconds - dot.born) / dot.life;
            if (age > 1) {
                residue.splice(i, 1);
                touch(dot.x, dot.y, dot.r);
            }
            else if (slow && age > 0.7)
                touch(dot.x, dot.y, dot.r);
        }
        for (let i = streaks.length - 1; i >= 0; i--) {
            if (seconds - streaks[i].born > streaks[i].life)
                streaks.splice(i, 1);
        }
    };
    const drawFilm = (seconds: number) => {
        if (!streaks.length)
            return;
        const groups = new Map<number, Path2D>();
        for (const streak of streaks) {
            const fade = 1 - smoothstep(0.15, 1, clamp01((seconds - streak.born) / streak.life));
            const level = Math.round(fade * fade * FILM_LEVELS);
            if (level <= 0)
                continue;
            const key = level * 64 + Math.round(streak.w * 2);
            let path = groups.get(key);
            if (!path) {
                path = new Path2D();
                groups.set(key, path);
            }
            path.moveTo(streak.x0, streak.y0);
            path.lineTo(streak.x1, streak.y1);
        }
        context.globalAlpha = 1;
        context.lineCap = "round";
        context.lineJoin = "round";
        for (const [key, path] of groups) {
            const alpha = Math.floor(key / 64) / FILM_LEVELS;
            const w = (key % 64) / 2;
            context.strokeStyle = `rgba(6,20,40,${(0.12 * alpha).toFixed(4)})`;
            context.lineWidth = w + 1.4;
            context.stroke(path);
            context.strokeStyle = `rgba(205,224,244,${(0.10 * alpha).toFixed(4)})`;
            context.lineWidth = w * 0.8;
            context.stroke(path);
        }
    };
    type Run = {
        x: number;
        y: number;
        w: number;
        h: number;
    };
    let cols = 0, rows = 0, damage = new Uint8Array(0);
    const markTiles = (x0: number, y0: number, x1: number, y1: number) => {
        const left = Math.max(0, Math.floor(x0 / DAMAGE_TILE)), right = Math.min(cols, Math.ceil(x1 / DAMAGE_TILE));
        const top = Math.max(0, Math.floor(y0 / DAMAGE_TILE)), bottom = Math.min(rows, Math.ceil(y1 / DAMAGE_TILE));
        if (right <= left || bottom <= top)
            return;
        for (let y = top; y < bottom; y++)
            damage.fill(1, y * cols + left, y * cols + right);
    };
    const draw = (seconds: number) => {
        const w = context.canvas.width, h = context.canvas.height;
        const wet = runners.length > 0 || streaks.length > 0 || hadMotion;
        if (!wet)
            damage.fill(0);
        let all = flushGlass(seconds, wet ? () => { } : markTiles) || wet;
        const runs: Run[] = [];
        if (!all) {
            let previous: Run[] = [], next: Run[] = [], pixels = 0;
            for (let row = 0; row < rows; row++) {
                next.length = 0;
                const y = row * DAMAGE_TILE, rh = Math.min(DAMAGE_TILE, h - y);
                for (let col = 0; col < cols;) {
                    if (!damage[row * cols + col]) {
                        col++;
                        continue;
                    }
                    const start = col++;
                    while (col < cols && damage[row * cols + col])
                        col++;
                    const x = start * DAMAGE_TILE, rw = Math.min(w, col * DAMAGE_TILE) - x;
                    const above = previous.find(run => run.x === x && run.w === rw);
                    pixels += rw * rh;
                    if (above) {
                        above.h += rh;
                        next.push(above);
                    }
                    else {
                        const run = { x, y, w: rw, h: rh };
                        runs.push(run);
                        next.push(run);
                    }
                }
                const reuse = previous;
                previous = next;
                next = reuse;
            }
            all = runs.length > MAX_DAMAGE_RUNS || pixels >= w * h * .8;
            if (!all && !runs.length)
                return;
        }
        context.setTransform(1, 0, 0, 1, 0, 0);
        if (all)
            context.clearRect(0, 0, w, h);
        else {
            context.save();
            context.beginPath();
            for (const run of runs)
                context.rect(run.x, run.y, run.w, run.h);
            context.clip();
            for (const run of runs)
                context.clearRect(run.x, run.y, run.w, run.h);
        }
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.globalCompositeOperation = "source-over";
        drawFilm(seconds);
        context.globalAlpha = 1;
        context.setTransform(1, 0, 0, 1, 0, 0);
        if (all)
            context.drawImage(layer, 0, 0);
        else
            for (const { x, y, w: rw, h: rh } of runs)
                context.drawImage(layer, x, y, rw, rh, x, y, rw, rh);
        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        for (const runner of runners) {
            const wobble = runner.ripple * Math.sin(seconds * 22 + runner.wobblePhase);
            const stretch = Math.max(0, Math.min(0.9, runner.vy / 300) + wobble);
            const tilt = Math.cos(runner.y * runner.wobbleFreq + runner.wobblePhase) * 0.08;
            drawBead(context, runner.x, runner.y, runner.r, 1, stretch, tilt);
        }
        context.globalAlpha = 1;
        if (!all)
            context.restore();
    };
    return {
        get ready() { return photoReady; },
        resize(w, h, ratio, first) {
            const oldWidth = width;
            const oldHeight = height;
            width = w;
            height = h;
            if (ratio !== dpr) {
                dpr = ratio;
                releaseCanvases([...sprites.values()].map(s => s.canvas));
                sprites = new Map();
            }
            if (!requested) {
                requested = true;
                loadPhoto(dark ? PHOTO_SRC : PHOTO_SRC_DAY);
            }
            fitCanvasBacking(layer, context.canvas.width, context.canvas.height);
            cols = Math.ceil(layer.width / DAMAGE_TILE);
            rows = Math.ceil(layer.height / DAMAGE_TILE);
            damage = new Uint8Array(cols * rows);
            fullRedraw = true;
            if (!first && oldWidth > 0 && oldHeight > 0) {
                const sx = width / oldWidth;
                const sy = height / oldHeight;
                for (const bead of beads) {
                    bead.x *= sx;
                    bead.y *= sy;
                }
                for (const runner of runners) {
                    runner.x *= sx;
                    runner.y *= sy;
                    runner.lastX *= sx;
                    runner.lastY *= sy;
                }
                for (const dot of residue) {
                    dot.x *= sx;
                    dot.y *= sy;
                }
                for (const streak of streaks) {
                    streak.x0 *= sx;
                    streak.y0 *= sy;
                    streak.x1 *= sx;
                    streak.y1 *= sy;
                }
            }
            const target = targetBeads();
            if (beads.length > target)
                beads.length = target;
            while (beads.length < target)
                beads.push(makeBead(!seeded));
            seeded = true;
        },
        rate() {
            if (runners.some((runner) => runner.stuck <= 0))
                return FPS;
            return runners.length || streaks.length ? DRYING_FPS : IDLE_FPS;
        },
        frame(dt, seconds) {
            if (dt > 0)
                simulate(dt, seconds);
            const motion = runners.length > 0 || streaks.length > 0;
            if (dt === 0 || fullRedraw || patches.length || motion || hadMotion)
                draw(seconds);
            hadMotion = motion;
        },
        mode(next) {
            if (next === dark)
                return;
            dark = next;
            releaseCanvases([...sprites.values()].map(s => s.canvas));
            sprites = new Map();
            fullRedraw = true;
            if (requested)
                loadPhoto(dark ? PHOTO_SRC : PHOTO_SRC_DAY);
        },
        dispose() {
            disposed = true;
            photoRequest?.abort();
            closeSceneImage(photo);
            photo = null;
            releaseCanvases([...sprites.values()].map(s => s.canvas));
            sprites.clear();
            layer.width = 0;
            layer.height = 0;
        },
        settle() {
            runners = [];
            residue = [];
            streaks = [];
            for (const bead of beads)
                bead.r = bead.target;
            fullRedraw = true;
        },
    };
}
