import { closeSceneImage, fitCanvasBacking, imageHeight, imageWidth, loadSceneImage, sceneCanvas, sceneContext, seededRandom, smoothstep, type LiveScene, type SceneCanvas, type SceneContext, type SceneImage } from "./runtime.ts";
import { releaseCanvases } from "./preparation.ts";
import { probeScenePhoto, type Rgba } from "./photo-probe.ts";
type Star = {
    x: number;
    y: number;
    radius: number;
    alpha: number;
    depth: number;
    color: number;
    w1: number;
    w2: number;
    p1: number;
    p2: number;
    blink: number;
    peak: number;
    driftX: number;
    driftY: number;
};
type Meteor = {
    born: number;
    duration: number;
    x: number;
    y: number;
    vx: number;
    vy: number;
    length: number;
    headRadius: number;
    fireball: boolean;
};
type Asteroid = {
    born: number;
    duration: number;
    x: number;
    y: number;
    travelX: number;
    travelY: number;
    radius: number;
    rotation: number;
    spin: number;
    shape: number[];
};
const TAU = Math.PI * 2;
const EDGE_FADE = 14;
const GLOW_SCALE = [2.4, 2.9, 3.4];
const STAR_COLORS = ["241,247,255", "197,222,255", "231,220,255", "255,239,211"];
const DAY_HALO = "228,236,252";
const LIGHT = { x: 0.80, y: 0.16 };
const SKY_FPS = 16;
const TRAVELLER_FPS = 24;
function makeGlowSprite(color: string, core: number, edge = color): SceneCanvas {
    const size = 64;
    const sprite = sceneCanvas();
    sprite.width = size;
    sprite.height = size;
    const context = sceneContext(sprite);
    if (!context) {
        releaseCanvases(sprite);
        throw new Error("Galaxy sprite context unavailable");
    }
    const half = size / 2;
    const gradient = context.createRadialGradient(half, half, 0, half, half, half);
    gradient.addColorStop(0, `rgba(${color},1)`);
    gradient.addColorStop(core * 0.55, `rgba(${color},0.92)`);
    gradient.addColorStop(core, `rgba(${edge},0.42)`);
    gradient.addColorStop(core + (1 - core) * 0.45, `rgba(${edge},0.10)`);
    gradient.addColorStop(1, `rgba(${edge},0)`);
    context.fillStyle = gradient;
    context.fillRect(0, 0, size, size);
    return sprite;
}
function makeSpikeSprite(): SceneCanvas {
    const size = 128;
    const sprite = sceneCanvas();
    sprite.width = size;
    sprite.height = size;
    const context = sceneContext(sprite);
    if (!context) {
        releaseCanvases(sprite);
        throw new Error("Galaxy sprite context unavailable");
    }
    const half = size / 2;
    const arm = (x0: number, y0: number, x1: number, y1: number) => {
        const gradient = context.createLinearGradient(x0, y0, x1, y1);
        gradient.addColorStop(0, "rgba(245,249,255,0)");
        gradient.addColorStop(0.5, "rgba(245,249,255,0.55)");
        gradient.addColorStop(1, "rgba(245,249,255,0)");
        context.strokeStyle = gradient;
        context.lineWidth = 1.6;
        context.beginPath();
        context.moveTo(x0, y0);
        context.lineTo(x1, y1);
        context.stroke();
    };
    arm(0, half, size, half);
    arm(half, 0, half, size);
    context.globalAlpha = 0.28;
    const inset = size * 0.24;
    arm(inset, inset, size - inset, size - inset);
    arm(size - inset, inset, inset, size - inset);
    return sprite;
}
function makeStars(width: number, height: number): Star[] {
    const random = seededRandom(0x49545348);
    const count = Math.min(1500, Math.max(200, Math.round((width * height) / 1900)));
    return Array.from({ length: count }, () => {
        const layerRoll = random();
        const depth = layerRoll < 0.56 ? 0 : layerRoll < 0.88 ? 1 : 2;
        const radiusRanges = [[0.30, 0.66], [0.55, 1.10], [0.95, 1.75]];
        const driftRanges = [[0.05, 0.14], [0.18, 0.42], [0.45, 0.95]];
        const [radiusMin, radiusMax] = radiusRanges[depth];
        const [driftMin, driftMax] = driftRanges[depth];
        const drift = driftMin + random() * (driftMax - driftMin);
        const colorRoll = random();
        const color = colorRoll < 0.80 ? 0 : colorRoll < 0.89 ? 1 : colorRoll < 0.96 ? 2 : 3;
        const brightness = random() ** 1.8;
        const blinker = random() < 0.36;
        return {
            x: random(),
            y: random(),
            radius: radiusMin + brightness * (radiusMax - radiusMin),
            alpha: 0.26 + brightness * (depth === 2 ? 0.72 : 0.56),
            depth,
            color,
            w1: TAU / (1.8 + random() * 3.6),
            w2: TAU / (1.1 + random() * 2.4),
            p1: random() * TAU,
            p2: random() * TAU,
            blink: blinker ? 0.45 + random() * 0.27 : 0.08 + random() * 0.10,
            peak: blinker ? 1.4 + random() * 1.0 : 1,
            driftX: drift,
            driftY: drift * (0.10 + random() * 0.14),
        };
    });
}
const PHOTO_STARS = [
    [0.096, 0.025, 1.8], [0.131, 0.105, 1.1], [0.515, 0.15, 1.8],
    [0.138, 0.429, 1.2], [0.407, 0.895, 1.7], [0.812, 0.727, 2.1],
    [0.241, 0.840, 0.9], [0.570, 0.992, 1.6]
];
export function buildScene(output: SceneContext): LiveScene {
    const starsCanvas = sceneCanvas(), base = sceneCanvas();
    const target = sceneContext(starsCanvas), photoContext = sceneContext(base);
    if (!target || !photoContext) {
        releaseCanvases(starsCanvas, base);
        throw new Error("Galaxy backing unavailable");
    }
    const context = target, plate = photoContext;
    let photo: SceneImage | null = null, photoUrl = "";
    let request: AbortController | undefined, ready: Promise<void> | undefined;
    let disposed = false;
    const rebuildPhoto = () => {
        if (!photo || !width || !height)
            return;
        const w = output.canvas.width, h = output.canvas.height;
        fitCanvasBacking(base, w, h);
        plate.setTransform(1, 0, 0, 1, 0, 0);
        plate.clearRect(0, 0, w, h);
        const iw = imageWidth(photo), ih = imageHeight(photo);
        const scale = Math.max(w / iw, h / ih);
        plate.drawImage(photo, (w - iw * scale) * .8, (h - ih * scale) / 2, iw * scale, ih * scale);
        const probe = probeScenePhoto(output.canvas);
        const rgba = (c: Rgba | null | undefined) => c
            ? `rgba(${c[0] * 255},${c[1] * 255},${c[2] * 255},${c[3]})` : "transparent";
        const wash = plate.createLinearGradient(0, 0, 0, h);
        wash.addColorStop(0, rgba(probe?.washTop));
        wash.addColorStop(1, rgba(probe?.washBottom));
        plate.fillStyle = wash;
        plate.fillRect(0, 0, w, h);
    };
    const preparePhoto = () => {
        const probe = probeScenePhoto(output.canvas);
        const url = probe?.url || (dark ? "/placeholder.svg" : "/placeholder.svg");
        if (url === photoUrl) {
            rebuildPhoto();
            return;
        }
        photoUrl = url;
        request?.abort();
        const owner = new AbortController();
        request = owner;
        ready = loadSceneImage(url, owner.signal).then(next => {
            if (disposed || owner !== request) {
                closeSceneImage(next);
                return;
            }
            if (!next) {
                if (typeof document === "undefined")
                    output.canvas.dispatchEvent(new Event("live-scene-failed"));
                return;
            }
            closeSceneImage(photo);
            photo = next;
            rebuildPhoto();
        });
    };
    const random = seededRandom(0x47414c58);
    const makeGlow = (day: boolean) => [0.34, 0.26, 0.20].map((core) => STAR_COLORS.map((c) => makeGlowSprite(c, core, day ? DAY_HALO : c)));
    let glow = makeGlow(false);
    let dark = true;
    const spike = makeSpikeSprite();
    let width = 0;
    let height = 0;
    let dpr = 1;
    let stars: Star[] = [];
    let meteor: Meteor | null = null;
    let asteroid: Asteroid | null = null;
    let nextMeteorAt = 2500 + random() * 2500;
    let nextAsteroidAt = 14000 + random() * 10000;
    const drawGlow = (x: number, y: number, radius: number, alpha: number, depth: number, color: number) => {
        const extent = radius * GLOW_SCALE[depth];
        context.globalAlpha = alpha;
        context.drawImage(glow[depth][color], x - extent, y - extent, extent * 2, extent * 2);
    };
    const drawStars = (seconds: number) => {
        for (const star of stars) {
            const mix = 0.5 + 0.5 * (0.7 * Math.sin(seconds * star.w1 + star.p1)
                + 0.3 * Math.sin(seconds * star.w2 + star.p2));
            const flash = mix ** star.peak;
            let alpha = star.alpha * (1 - star.blink + star.blink * flash);
            const x = (star.x * width + seconds * star.driftX * 0.45) % width;
            const y = (star.y * height + seconds * star.driftY * 0.45) % height;
            const edge = Math.min(x, width - x, y, height - y);
            if (edge < EDGE_FADE)
                alpha *= edge / EDGE_FADE;
            if (alpha < 0.012)
                continue;
            const radius = star.radius * (0.94 + 0.10 * flash);
            drawGlow(x, y, radius, alpha, star.depth, star.color);
            if (star.depth === 2 && star.radius > 1.25) {
                const spikeAlpha = alpha * 0.6 * smoothstep(0.3, 0.95, flash);
                if (spikeAlpha > 0.015) {
                    const extent = radius * 8.5;
                    context.globalAlpha = spikeAlpha;
                    context.drawImage(spike, x - extent, y - extent, extent * 2, extent * 2);
                }
            }
        }
        const cover = Math.max(width / 1774, height / 887);
        for (let i = 0; i < PHOTO_STARS.length; i++) {
            const [u, v, radius] = PHOTO_STARS[i];
            const x = (width - 1774 * cover) * 0.8 + u * 1774 * cover;
            const y = (height - 887 * cover) / 2 + v * 887 * cover;
            const pulse = (0.5 + 0.5 * Math.sin(seconds * (0.85 + i * 0.13) + i * 2.4)) ** 2;
            drawGlow(x, y, radius, 0.12 + pulse * 0.34, 2, i % 3);
            const extent = radius * 9;
            context.globalAlpha = pulse * 0.20;
            context.drawImage(spike, x - extent, y - extent, extent * 2, extent * 2);
        }
        context.globalAlpha = 1;
    };
    const spawnMeteor = (now: number) => {
        const direction = random() < 0.78 ? 1 : -1;
        const fireball = random() < 0.16;
        const travel = Math.min(width, height) * (0.30 + random() * 0.18) * (fireball ? 1.25 : 1);
        const slope = 0.32 + random() * 0.92;
        const duration = (720 + random() * 380) * (fireball ? 1.3 : 1);
        meteor = {
            born: now,
            duration,
            x: width * (direction > 0 ? 0.06 + random() * 0.34 : 0.60 + random() * 0.34),
            y: height * (0.05 + random() * 0.30),
            vx: (travel * direction) / duration,
            vy: (travel * slope) / duration,
            length: (80 + random() * 60) * (fireball ? 1.6 : 1),
            headRadius: fireball ? 2.2 : 1.35,
            fireball,
        };
    };
    const drawMeteor = (now: number) => {
        if (!meteor)
            return;
        const age = now - meteor.born;
        const progress = age / meteor.duration;
        if (progress >= 1) {
            meteor = null;
            nextMeteorAt = now + 14000 + random() * 16000;
            return;
        }
        const glowAmount = progress < 0.14
            ? smoothstep(0, 0.14, progress)
            : 1 - smoothstep(0.14, 1, progress) ** 0.8;
        const train = meteor.length * Math.min(1, progress / 0.32) * (0.55 + 0.45 * glowAmount);
        const headX = meteor.x + meteor.vx * age;
        const headY = meteor.y + meteor.vy * age;
        const speed = Math.hypot(meteor.vx, meteor.vy);
        const ux = meteor.vx / speed;
        const uy = meteor.vy / speed;
        const tailX = headX - ux * train;
        const tailY = headY - uy * train;
        context.globalAlpha = 1;
        context.lineCap = "round";
        const halo = context.createLinearGradient(tailX, tailY, headX, headY);
        halo.addColorStop(0, "rgba(170,205,255,0)");
        halo.addColorStop(0.85, `rgba(184,214,255,${0.10 * glowAmount})`);
        halo.addColorStop(1, `rgba(220,236,255,${0.18 * glowAmount})`);
        context.strokeStyle = halo;
        context.lineWidth = meteor.fireball ? 4.2 : 2.6;
        context.beginPath();
        context.moveTo(tailX, tailY);
        context.lineTo(headX, headY);
        context.stroke();
        const core = context.createLinearGradient(tailX, tailY, headX, headY);
        core.addColorStop(0, "rgba(185,218,255,0)");
        core.addColorStop(0.55, `rgba(198,225,255,${0.16 * glowAmount})`);
        core.addColorStop(0.88, `rgba(232,243,255,${0.62 * glowAmount})`);
        core.addColorStop(1, `rgba(252,253,255,${0.96 * glowAmount})`);
        context.strokeStyle = core;
        context.lineWidth = meteor.fireball ? 1.5 : 1.05;
        context.beginPath();
        context.moveTo(tailX, tailY);
        context.lineTo(headX, headY);
        context.stroke();
        context.lineCap = "butt";
        drawGlow(headX, headY, meteor.headRadius, 0.95 * glowAmount, 2, meteor.fireball ? 3 : 0);
        drawGlow(headX, headY, meteor.headRadius * 0.55, 0.9 * glowAmount, 0, 0);
    };
    const spawnAsteroid = (now: number) => {
        const fromLeft = random() < 0.5;
        const margin = 16;
        asteroid = {
            born: now,
            duration: 18000 + random() * 8000,
            x: fromLeft ? -margin : width + margin,
            y: height * (0.15 + random() * 0.65),
            travelX: (width + margin * 2) * (fromLeft ? 1 : -1),
            travelY: height * (-0.10 + random() * 0.20),
            radius: 2.2 + random() * 1.4,
            rotation: random() * TAU,
            spin: (random() < 0.5 ? -1 : 1) * (0.12 + random() * 0.18),
            shape: Array.from({ length: 10 }, () => 0.74 + random() * 0.36),
        };
    };
    const drawAsteroid = (now: number) => {
        if (!asteroid)
            return;
        const age = now - asteroid.born;
        const progress = age / asteroid.duration;
        if (progress >= 1) {
            asteroid = null;
            nextAsteroidAt = now + 40000 + random() * 50000;
            return;
        }
        const fade = smoothstep(0, 0.08, progress) * (1 - smoothstep(0.92, 1, progress));
        const x = asteroid.x + asteroid.travelX * progress;
        const y = asteroid.y + asteroid.travelY * progress;
        const r = asteroid.radius;
        const lightX = LIGHT.x * width - x;
        const lightY = LIGHT.y * height - y;
        const lightMagnitude = Math.hypot(lightX, lightY) || 1;
        const lx = lightX / lightMagnitude;
        const ly = lightY / lightMagnitude;
        context.save();
        context.translate(x, y);
        context.rotate(asteroid.rotation + (age / 1000) * asteroid.spin);
        context.beginPath();
        asteroid.shape.forEach((scale, index) => {
            const angle = (index / asteroid!.shape.length) * TAU;
            const px = Math.cos(angle) * r * scale;
            const py = Math.sin(angle) * r * scale * 0.86;
            if (index === 0)
                context.moveTo(px, py);
            else
                context.lineTo(px, py);
        });
        context.closePath();
        context.restore();
        context.globalCompositeOperation = "source-over";
        context.globalAlpha = fade;
        const shade = context.createRadialGradient(x + lx * r * 0.6, y + ly * r * 0.6, r * 0.1, x - lx * r * 0.3, y - ly * r * 0.3, r * 1.3);
        shade.addColorStop(0, "rgb(150,158,172)");
        shade.addColorStop(0.35, "rgb(96,104,118)");
        shade.addColorStop(0.7, "rgb(40,46,58)");
        shade.addColorStop(1, "rgb(14,18,26)");
        context.fillStyle = shade;
        context.fill();
        context.globalAlpha = 1;
        context.globalCompositeOperation = "screen";
    };
    const draw = (now: number, still = false) => {
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, context.canvas.width, context.canvas.height);
        const seconds = now / 1000;
        const zoom = 1 + 0.016 * (0.5 - 0.5 * Math.cos(seconds * TAU / 144));
        context.setTransform(dpr * zoom, 0, 0, dpr * zoom, width * (1 - zoom) * dpr / 2, height * (1 - zoom) * dpr / 2);
        context.globalCompositeOperation = "screen";
        drawStars(now / 1000);
        if (!still) {
            if (!meteor && !asteroid) {
                if (now >= nextMeteorAt)
                    spawnMeteor(now);
                else if (now >= nextAsteroidAt)
                    spawnAsteroid(now);
            }
        }
        drawMeteor(now);
        drawAsteroid(now);
        context.globalAlpha = 1;
        context.globalCompositeOperation = "source-over";
        const w = output.canvas.width, h = output.canvas.height;
        output.setTransform(1, 0, 0, 1, 0, 0);
        output.clearRect(0, 0, w, h);
        if (photo)
            output.drawImage(base, w * (1 - zoom) / 2, h * (1 - zoom) / 2, w * zoom, h * zoom);
        output.drawImage(starsCanvas, 0, 0);
    };
    return {
        get ready() { return ready; },
        dispose() { disposed = true; request?.abort(); closeSceneImage(photo); releaseCanvases(glow, spike, starsCanvas, base); },
        mode(next) {
            if (next === dark)
                return;
            dark = next;
            releaseCanvases(glow);
            glow = makeGlow(!dark);
            if (width && height)
                preparePhoto();
        },
        resize(w, h, ratio) {
            width = w;
            height = h;
            dpr = ratio;
            stars = makeStars(width, height);
            fitCanvasBacking(starsCanvas, output.canvas.width, output.canvas.height);
            preparePhoto();
        },
        rate: () => (meteor || asteroid ? TRAVELLER_FPS : SKY_FPS),
        frame(dt, seconds) { draw(seconds * 1000, dt === 0); },
        settle() { meteor = null; asteroid = null; },
    };
}
