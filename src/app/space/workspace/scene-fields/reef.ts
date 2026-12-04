import { fitCanvasBacking, sceneCanvas, type SceneCanvas, type SceneContext } from "./runtime.ts";
import { releaseCanvases } from "./preparation.ts";
import { clamp01, drawBlurred, edgeFade, lerp, makeNoise, photoFrame, seededRandom, smoothstep, spriteCanvas, type LiveScene, type PhotoFrame } from "./kit.ts";
import { makeSeaLife } from "./sea-life.ts";
export const dprCap = 2;
const FPS = 24;
const BUSY_FPS = 30;
const BUBBLES = false;
type Rgb = readonly [
    number,
    number,
    number
];
const VENTS: readonly (readonly [
    number,
    number,
    number
])[] = [
    [0.03, 0.74, 8], [0.1, 0.58, 6], [0.19, 0.84, 7], [0.31, 0.9, 4], [0.43, 0.95, 3], [0.56, 0.94, 3], [0.66, 0.9, 4],
    [0.77, 0.86, 6], [0.85, 0.76, 6], [0.93, 0.52, 7], [0.98, 0.74, 7]
];
const SAND: Rgb = [238, 232, 200];
const MOON_SAND: Rgb = [176, 204, 226];
const SHAFTS = { day: { u: 0.44, v: -0.22, from: 0.14, to: 0.78, alpha: 0.1 }, night: { u: 0.44, v: -0.22, from: 0.14, to: 0.78, alpha: 0.06 } };
const SPARK_CYAN = "rgb(140,240,228)", SPARK_BLUE = "rgb(150,196,255)";
type Bubble = {
    vent: number;
    y: number;
    y0: number;
    x0: number;
    px: number;
    r: number;
    speed: number;
    off: number;
    wob: number;
    hz: number;
    wait: number;
    top: number;
    live: boolean;
};
type Speck = {
    x: number;
    y: number;
    depth: number;
    r: number;
    a: number;
    off: number;
    fall: number;
    flare: number;
    blue: boolean;
    fired: number;
};
function bubbleSprite(rgb: Rgb, dpr: number) {
    const S = 24, R = S / 2, { canvas, context: c } = spriteCanvas(S, S, dpr);
    if (!c)
        return canvas;
    const [r, g, b] = rgb;
    const body = c.createRadialGradient(R, R, 0, R, R, R);
    body.addColorStop(0, `rgba(${r * 0.72 | 0},${g * 0.76 | 0},${b * 0.8 | 0},0.78)`);
    body.addColorStop(0.6, `rgba(${r * 0.86 | 0},${g * 0.9 | 0},${b * 0.92 | 0},0.86)`);
    body.addColorStop(0.84, `rgba(${r},${g},${b},1)`);
    body.addColorStop(0.94, `rgba(${r},${g},${b},0.55)`);
    body.addColorStop(1, `rgba(${r},${g},${b},0)`);
    c.fillStyle = body;
    c.fillRect(0, 0, S, S);
    const hi = c.createRadialGradient(R * 0.72, R * 0.62, 0, R * 0.72, R * 0.62, R * 0.38);
    hi.addColorStop(0, "rgba(255,255,255,1)");
    hi.addColorStop(0.45, "rgba(255,255,250,0.85)");
    hi.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = hi;
    c.fillRect(0, 0, S, S);
    return canvas;
}
function rayBytes(dark: boolean): Uint8Array {
    const W = 64, H = 256, d = new Uint8Array(W * H * 4);
    const top: Rgb = dark ? [168, 196, 222] : [255, 198, 150], bottom: Rgb = dark ? [120, 160, 190] : [170, 222, 208];
    for (let y = 0; y < H; y++) {
        const k = y / H, half = 0.3 + 0.7 * k;
        const r = Math.round(top[0] + (bottom[0] - top[0]) * k);
        const g = Math.round(top[1] + (bottom[1] - top[1]) * k);
        const b = Math.round(top[2] + (bottom[2] - top[2]) * k);
        const vy = (1 - smoothstep(0.15, 1, k)) * smoothstep(0, 0.05, k);
        for (let x = 0; x < W; x++) {
            const across = (x - W / 2) / (W / 2) / half, i = (y * W + x) * 4;
            const a = Math.round(Math.exp(-across * across * 3.5) * vy * 255);
            d[i] = Math.round((r * a) / 255);
            d[i + 1] = Math.round((g * a) / 255);
            d[i + 2] = Math.round((b * a) / 255);
            d[i + 3] = a;
        }
    }
    return d;
}
function raySprite(dark: boolean) {
    const W = 64, H = 256, { canvas, context: c } = spriteCanvas(W, H, 1);
    if (!c)
        return canvas;
    const top: Rgb = dark ? [168, 196, 222] : [255, 198, 150], bottom: Rgb = dark ? [120, 160, 190] : [170, 222, 208];
    const img = c.createImageData(W, H), d = img.data;
    for (let y = 0; y < H; y++) {
        const k = y / H, half = 0.3 + 0.7 * k;
        for (let x = 0; x < W; x++) {
            const across = (x - W / 2) / (W / 2) / half, i = (y * W + x) * 4;
            d[i] = top[0] + (bottom[0] - top[0]) * k;
            d[i + 1] = top[1] + (bottom[1] - top[1]) * k;
            d[i + 2] = top[2] + (bottom[2] - top[2]) * k;
            d[i + 3] = Math.round(Math.exp(-across * across * 3.5) * (1 - smoothstep(0.15, 1, k)) * smoothstep(0, 0.05, k) * 255);
        }
    }
    c.putImageData(img, 0, 0);
    return canvas;
}
function speckSprite(rgb: Rgb, dpr: number) {
    const S = 4, { canvas, context: c } = spriteCanvas(S, S, dpr);
    if (!c)
        return canvas;
    const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},1)`);
    g.addColorStop(0.35, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.7)`);
    g.addColorStop(0.7, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.15)`);
    g.addColorStop(1, `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0)`);
    c.fillStyle = g;
    c.fillRect(0, 0, S, S);
    return canvas;
}
function fillCausticChannel(seed: number, out: Uint8Array, channel: number) {
    const random = seededRandom(seed);
    const S = 256, N = 4, pts = new Float32Array(N * N * 2);
    for (let i = 0; i < N * N; i++) {
        pts[i * 2] = random();
        pts[i * 2 + 1] = random();
    }
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const gx = (x / S) * N, gy = (y / S) * N, cx = Math.floor(gx), cy = Math.floor(gy);
            let f1 = 9, f2 = 9;
            for (let oy = -1; oy <= 1; oy++)
                for (let ox = -1; ox <= 1; ox++) {
                    const nx = cx + ox, ny = cy + oy, k = (((ny % N) + N) % N) * N + (((nx % N) + N) % N);
                    const dx = nx + pts[k * 2] - gx, dy = ny + pts[k * 2 + 1] - gy, dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < f1) {
                        f2 = f1;
                        f1 = dist;
                    }
                    else if (dist < f2)
                        f2 = dist;
                }
            const seam = 1 - smoothstep(0, 0.3, f2 - f1);
            const i = (y * S + x) * 4;
            out[i + channel] = Math.round(seam * seam * 255);
            out[i + 3] = 255;
        }
}
let cachedCausticPack: Uint8Array | null = null;
function causticPackBytes(): Uint8Array {
    if (!cachedCausticPack) {
        const pack = new Uint8Array(256 * 256 * 4);
        fillCausticChannel(71, pack, 0);
        fillCausticChannel(133, pack, 1);
        cachedCausticPack = pack;
    }
    return cachedCausticPack;
}
function causticSprite(channel: 0 | 1, tint: Rgb) {
    const S = 256, { canvas, context: c } = spriteCanvas(S, S, 1);
    if (!c)
        return canvas;
    const pack = causticPackBytes(), img = c.createImageData(S, S), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
        d[i] = tint[0];
        d[i + 1] = tint[1];
        d[i + 2] = tint[2];
        d[i + 3] = pack[i + channel];
    }
    c.putImageData(img, 0, 0);
    return canvas;
}
const REEF_RAY_VS = `precision highp float;
attribute vec2 aPos;
uniform vec4 uRay;
uniform vec2 uRot;
uniform vec2 uCss;
varying vec2 vUv;
void main() {
  vUv = aPos;
  float lx = (aPos.x - 0.5) * uRay.z;
  float ly = aPos.y * uRay.w;
  float px = uRot.x * lx - uRot.y * ly + uRay.x;
  float py = uRot.y * lx + uRot.x * ly + uRay.y;
  gl_Position = vec4((px / uCss.x) * 2.0 - 1.0, 1.0 - (py / uCss.y) * 2.0, 0.0, 1.0);
}`;
const REEF_RAY_FS = `precision highp float;
uniform sampler2D uRayTex;
uniform float uAlpha;
varying vec2 vUv;
void main() {
  gl_FragColor = texture2D(uRayTex, vUv) * uAlpha;
}`;
const REEF_CAUSTIC_VS = `precision highp float;
attribute vec2 aPos;
uniform vec2 uBand;
uniform vec2 uCss;
void main() {
  float px = aPos.x * uCss.x;
  float py = uBand.x + aPos.y * uBand.y;
  gl_Position = vec4((px / uCss.x) * 2.0 - 1.0, 1.0 - (py / uCss.y) * 2.0, 0.0, 1.0);
}`;
const REEF_CAUSTIC_FS = `precision highp float;
uniform sampler2D uCaustic;
uniform vec2 uCss;
uniform vec2 uBack;
uniform vec2 uBand;
uniform vec2 uFrameX;
uniform vec4 uTileA;
uniform vec4 uTileB;
uniform vec3 uSand;
uniform float uGain;
void main() {
  float px = gl_FragCoord.x * (uCss.x / uBack.x);
  float py = (uBack.y - gl_FragCoord.y) * (uCss.y / uBack.y) - uBand.x;
  float vy = clamp(py / uBand.y, 0.0, 1.0);
  float mv = vy < 0.35 ? (vy / 0.35) * 0.75 : 0.75 + ((vy - 0.35) / 0.65) * 0.25;
  float u = clamp((px - uFrameX.x) / uFrameX.y, 0.0, 1.0);
  float mh;
  if (u < 0.22) mh = mix(0.12, 0.60, u / 0.22);
  else if (u < 0.42) mh = mix(0.60, 1.00, (u - 0.22) / 0.20);
  else if (u < 0.66) mh = mix(1.00, 0.85, (u - 0.42) / 0.24);
  else if (u < 0.80) mh = mix(0.85, 0.30, (u - 0.66) / 0.14);
  else mh = mix(0.30, 0.10, (u - 0.80) / 0.20);
  vec2 uvA = vec2((px - uTileA.x) / uTileA.z, (py - uTileA.y) / uTileA.w);
  vec2 uvB = vec2((px - uTileB.x) / uTileB.z, (py - uTileB.y) / uTileB.w);
  float a1 = texture2D(uCaustic, uvA).r * 0.7;
  float a2 = texture2D(uCaustic, uvB).g * 0.6;
  float outA = (a2 + a1 * (1.0 - a2)) * (mv * mh * uGain);
  gl_FragColor = vec4(uSand * outA, outA);
}`;
type ReefGl = {
    readonly canvas: SceneCanvas;
    readonly lost: boolean;
    setRayTheme(dark: boolean): void;
    begin(cssW: number, cssH: number): boolean;
    drawRay(x: number, surf: number, w: number, len: number, cosA: number, sinA: number, alpha: number): void;
    drawCaustics(bandTop: number, bandH: number, fx0: number, fxSpan: number, oxA: number, oyA: number, twA: number, thA: number, oxB: number, oyB: number, twB: number, thB: number, sand: Rgb, gain: number): void;
    dispose(): void;
};
function compileReefProgram(gl: WebGLRenderingContext | WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram | null {
    const vs = gl.createShader(gl.VERTEX_SHADER), fs = gl.createShader(gl.FRAGMENT_SHADER);
    if (!vs || !fs) {
        if (vs)
            gl.deleteShader(vs);
        if (fs)
            gl.deleteShader(fs);
        return null;
    }
    gl.shaderSource(vs, vsSrc);
    gl.compileShader(vs);
    gl.shaderSource(fs, fsSrc);
    gl.compileShader(fs);
    if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS) || !gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        return null;
    }
    const prog = gl.createProgram();
    if (!prog) {
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        return null;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, "aPos");
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        gl.deleteProgram(prog);
        return null;
    }
    return prog;
}
function createReefGl(target: SceneCanvas): ReefGl | null {
    if (process.env.NODE_ENV !== "production" && (globalThis as {
        __itshaSceneForce2d?: boolean;
    }).__itshaSceneForce2d)
        return null;
    const canvas = sceneCanvas();
    const attrs: WebGLContextAttributes = {
        alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
        preserveDrawingBuffer: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true,
    };
    let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
    try {
        if ("transferToImageBitmap" in canvas) {
            gl = canvas.getContext("webgl2", attrs) ?? canvas.getContext("webgl", attrs);
        }
        else {
            gl = canvas.getContext("webgl2", attrs) ?? canvas.getContext("webgl", attrs);
        }
    }
    catch {
        gl = null;
    }
    if (!gl) {
        releaseCanvases(canvas);
        return null;
    }
    const rayProg = compileReefProgram(gl, REEF_RAY_VS, REEF_RAY_FS);
    const causticProg = compileReefProgram(gl, REEF_CAUSTIC_VS, REEF_CAUSTIC_FS);
    const buf = gl.createBuffer();
    const rayTex = gl.createTexture();
    const causticTex = gl.createTexture();
    if (!rayProg || !causticProg || !buf || !rayTex || !causticTex) {
        if (rayProg)
            gl.deleteProgram(rayProg);
        if (causticProg)
            gl.deleteProgram(causticProg);
        if (buf)
            gl.deleteBuffer(buf);
        if (rayTex)
            gl.deleteTexture(rayTex);
        if (causticTex)
            gl.deleteTexture(causticTex);
        releaseCanvases(canvas);
        return null;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, rayTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, causticTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, causticPackBytes());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const loc = (p: WebGLProgram, n: string) => gl!.getUniformLocation(p, n);
    gl.useProgram(rayProg);
    gl.uniform1i(loc(rayProg, "uRayTex"), 0);
    const rLoc = { ray: loc(rayProg, "uRay"), rot: loc(rayProg, "uRot"), css: loc(rayProg, "uCss"), alpha: loc(rayProg, "uAlpha") };
    gl.useProgram(causticProg);
    gl.uniform1i(loc(causticProg, "uCaustic"), 1);
    const cLoc = {
        band: loc(causticProg, "uBand"), css: loc(causticProg, "uCss"), back: loc(causticProg, "uBack"),
        frameX: loc(causticProg, "uFrameX"), tileA: loc(causticProg, "uTileA"), tileB: loc(causticProg, "uTileB"),
        sand: loc(causticProg, "uSand"), gain: loc(causticProg, "uGain"),
    };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    let lost = false, disposed = false, curW = 1, curH = 1, curCssW = 1, curCssH = 1;
    let rayTheme: boolean | null = null;
    let inRays = false;
    const onLost = (e: Event) => { e.preventDefault(); lost = true; target.dispatchEvent(new Event("live-scene-contextlost")); };
    canvas.addEventListener("webglcontextlost", onLost);
    return {
        canvas,
        get lost() { return lost || disposed; },
        setRayTheme(dark) {
            if (lost || disposed || rayTheme === dark)
                return;
            rayTheme = dark;
            gl!.activeTexture(gl!.TEXTURE0);
            gl!.bindTexture(gl!.TEXTURE_2D, rayTex);
            gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, 64, 256, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, rayBytes(dark));
        },
        begin(cssW, cssH) {
            if (lost || disposed)
                return false;
            const bw = Math.max(1, Math.round(cssW)), bh = Math.max(1, Math.round(cssH));
            fitCanvasBacking(canvas, bw, bh);
            if (curW !== canvas.width || curH !== canvas.height) {
                curW = canvas.width;
                curH = canvas.height;
                gl!.viewport(0, 0, curW, curH);
            }
            curCssW = Math.max(1, cssW);
            curCssH = Math.max(1, cssH);
            gl!.clearColor(0, 0, 0, 0);
            gl!.clear(gl!.COLOR_BUFFER_BIT);
            inRays = false;
            return true;
        },
        drawRay(x, surf, w, len, cosA, sinA, alpha) {
            if (!inRays) {
                inRays = true;
                gl!.useProgram(rayProg);
                gl!.uniform2f(rLoc.css, curCssW, curCssH);
            }
            gl!.uniform4f(rLoc.ray, x, surf, w, len);
            gl!.uniform2f(rLoc.rot, cosA, sinA);
            gl!.uniform1f(rLoc.alpha, alpha);
            gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
        },
        drawCaustics(bandTop, bandH, fx0, fxSpan, oxA, oyA, twA, thA, oxB, oyB, twB, thB, sand, gain) {
            inRays = false;
            gl!.useProgram(causticProg);
            gl!.uniform2f(cLoc.band, bandTop, bandH);
            gl!.uniform2f(cLoc.css, curCssW, curCssH);
            gl!.uniform2f(cLoc.back, curW, curH);
            gl!.uniform2f(cLoc.frameX, fx0, Math.max(1, fxSpan));
            gl!.uniform4f(cLoc.tileA, oxA, oyA, twA, thA);
            gl!.uniform4f(cLoc.tileB, oxB, oyB, twB, thB);
            gl!.uniform3f(cLoc.sand, sand[0] / 255, sand[1] / 255, sand[2] / 255);
            gl!.uniform1f(cLoc.gain, gain);
            gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
        },
        dispose() {
            if (disposed)
                return;
            disposed = true;
            canvas.removeEventListener("webglcontextlost", onLost);
            try {
                if (!lost) {
                    gl!.deleteProgram(rayProg);
                    gl!.deleteProgram(causticProg);
                    gl!.deleteBuffer(buf);
                    gl!.deleteTexture(rayTex);
                    gl!.deleteTexture(causticTex);
                    gl!.getExtension("WEBGL_lose_context")?.loseContext();
                }
            }
            catch { }
            releaseCanvases(canvas);
        },
    };
}
export function buildScene(context: SceneContext): LiveScene & {
    readonly ready: Promise<void>;
} {
    const random = seededRandom(0x52454546);
    const noise = makeNoise(random);
    let width = 0, height = 0, dpr = 1, dark = false, f: PhotoFrame = photoFrame(1, 1);
    const blank = sceneCanvas();
    let bubble = blank, ray = blank, causticA = blank, causticB = blank, moonA = blank, moonB = blank, speck = blank;
    let reefGl: ReefGl | null = createReefGl(context.canvas);
    let speckKey = "", fallbackKey = "", fallbackDark: boolean | null = null;
    const life = makeSeaLife(seededRandom(0x5ea11fe), context.canvas);
    let band = blank, bandContext: SceneContext | null = null, mask = blank, bandTop = 0, bandH = 1;
    const bubbles: Bubble[] = [];
    const specks: Speck[] = [];
    const glows: Speck[] = [];
    const burst = { next: 2 + random() * 4 };
    const rays = Array.from({ length: 8 }, (_, i) => ({ k: (i + 0.2 + random() * 0.6) / 8, w: 60 + random() * 110, off: random() * 60, a: 0.6 + random() * 0.4 }));
    const wave = { x: 0, y: 0, r: 0, next: 1.5, active: false, id: 0 };
    const coral = (out: {
        x: number;
        y: number;
    }) => {
        const k = random();
        const u = k < 0.42 ? random() * 0.26 : k < 0.8 ? 0.8 + random() * 0.2 : 0.24 + random() * 0.56;
        const v = k < 0.8 ? 0.42 + random() * 0.58 : 0.8 + random() * 0.2;
        out.x = f.x(u);
        out.y = f.y(v);
    };
    const startBurst = () => {
        const vent = Math.floor(random() * VENTS.length);
        const n = 4 + Math.floor(random() * 8);
        const x0 = f.x(VENTS[vent][0]) + (random() - 0.5) * 10, y0 = f.y(VENTS[vent][1]);
        let made = 0;
        for (const b of bubbles) {
            if (b.live)
                continue;
            b.vent = vent;
            b.live = true;
            b.x0 = x0 + (random() - 0.5) * 4;
            b.y0 = b.y = y0;
            b.px = b.x0;
            b.r = 0.55 + random() * 1.1;
            b.speed = 110 + random() * 110;
            b.off = random() * 90;
            b.wob = 0.8 + random() * 2;
            b.hz = 5 + random() * 5;
            b.wait = random() * 0.55;
            b.top = y0 - (y0 - f.y(0.02)) * lerp([0.35, 0.85], random());
            if (++made >= n)
                break;
        }
    };
    const ensureFallback = () => {
        if (fallbackDark !== dark) {
            if (ray !== blank)
                releaseCanvases(ray);
            ray = raySprite(dark);
            if (!dark && causticA === blank) {
                causticA = causticSprite(0, SAND);
                causticB = causticSprite(1, SAND);
            }
            if (dark && moonA === blank) {
                moonA = causticSprite(0, MOON_SAND);
                moonB = causticSprite(1, MOON_SAND);
            }
            fallbackDark = dark;
        }
        const key = `${width}:${height}:${Math.round(bandTop)}:${Math.round(bandH)}:${Math.round(f.x(0))}:${Math.round(f.x(1))}`;
        if (fallbackKey !== key) {
            if (band !== blank)
                releaseCanvases(band);
            if (mask !== blank)
                releaseCanvases(mask);
            const b = spriteCanvas(width, bandH, 1);
            band = b.canvas;
            bandContext = b.context;
            const m = spriteCanvas(width, bandH, 1);
            mask = m.canvas;
            if (m.context) {
                const g = m.context.createLinearGradient(0, 0, 0, bandH);
                g.addColorStop(0, "rgba(0,0,0,0)");
                g.addColorStop(0.35, "rgba(0,0,0,0.75)");
                g.addColorStop(1, "rgba(0,0,0,1)");
                m.context.fillStyle = g;
                m.context.fillRect(0, 0, width, bandH);
                const hz = m.context.createLinearGradient(f.x(0), 0, f.x(1), 0);
                hz.addColorStop(0, "rgba(0,0,0,0.12)");
                hz.addColorStop(0.22, "rgba(0,0,0,0.6)");
                hz.addColorStop(0.42, "rgba(0,0,0,1)");
                hz.addColorStop(0.66, "rgba(0,0,0,0.85)");
                hz.addColorStop(0.8, "rgba(0,0,0,0.3)");
                hz.addColorStop(1, "rgba(0,0,0,0.1)");
                m.context.globalCompositeOperation = "destination-in";
                m.context.fillStyle = hz;
                m.context.fillRect(0, 0, width, bandH);
            }
            fallbackKey = key;
        }
    };
    const sprites = () => {
        bandTop = Math.max(0, f.y(0.64));
        bandH = Math.max(1, height - bandTop);
        const nextSpeckKey = `${dark ? 1 : 0}:${dpr}`;
        if (speckKey !== nextSpeckKey) {
            if (speck !== blank)
                releaseCanvases(speck);
            speck = speckSprite(dark ? [176, 200, 220] : [244, 232, 208], dpr);
            if (BUBBLES) {
                if (bubble !== blank)
                    releaseCanvases(bubble);
                bubble = bubbleSprite(dark ? [120, 160, 190] : [232, 240, 238], dpr);
            }
            speckKey = nextSpeckKey;
        }
        if (reefGl && !reefGl.lost) {
            reefGl.setRayTheme(dark);
        }
        else {
            ensureFallback();
        }
    };
    const seed = (s: Speck) => {
        s.x = random() * width;
        s.y = random() * height;
        s.depth = random() < 0.65 ? 0 : 1;
        s.r = s.depth === 0 ? 0.7 + random() * 0.35 : 1 + random() * 0.5;
        s.a = s.depth === 0 ? 0.28 + random() * 0.22 : 0.38 + random() * 0.25;
        s.off = random() * 90;
        s.fall = s.depth === 0 ? 2.5 + random() * 2.5 : 4 + random() * 4;
        s.flare = 0;
        s.blue = false;
        s.fired = -1;
    };
    const point = { x: 0, y: 0 };
    const seedSpark = (s: Speck) => {
        coral(point);
        s.x = point.x + (random() - 0.5) * 30;
        s.y = point.y + (random() - 0.5) * 20;
        s.depth = 0;
        s.r = 0.5 + random() * 0.35;
        s.a = 0.55 + random() * 0.45;
        s.off = random() * 90;
        s.fall = 0;
        s.flare = 0;
        s.blue = random() < 0.3;
        s.fired = -1;
    };
    return {
        get ready() { return life.ready; },
        dispose() {
            reefGl?.dispose();
            reefGl = null;
            life.dispose();
            releaseCanvases(blank, bubble, ray, speck, band, mask, causticA, causticB, moonA, moonB);
        },
        mode(next) {
            dark = next;
            life.mode(next);
            if (width)
                sprites();
        },
        resize(w, h, ratio, first) {
            const ow = width, oh = height;
            width = w;
            height = h;
            dpr = ratio;
            f = photoFrame(w, h);
            sprites();
            life.resize(f, w, h, ratio, first);
            const area = w * h;
            if (first || !bubbles.length) {
                bubbles.length = 0;
                for (let k = 0; k < 24; k++)
                    bubbles.push({ vent: 0, live: false } as Bubble);
                specks.length = 0;
                glows.length = 0;
            }
            else if (ow && oh) {
                for (const b of bubbles)
                    b.live = false;
                for (const s of specks) {
                    s.x *= w / ow;
                    s.y *= h / oh;
                }
                for (const s of glows) {
                    s.x *= w / ow;
                    s.y *= h / oh;
                }
            }
            const snowTarget = Math.min(220, Math.max(40, Math.round(area / 9000)));
            specks.length = Math.min(specks.length, snowTarget);
            while (specks.length < snowTarget) {
                const s = {} as Speck;
                seed(s);
                specks.push(s);
            }
            const sparkTarget = Math.min(80, Math.max(24, Math.round(area / 16000)));
            glows.length = Math.min(glows.length, sparkTarget);
            while (glows.length < sparkTarget) {
                const s = {} as Speck;
                seedSpark(s);
                glows.push(s);
            }
        },
        rate: () => (life.busy() ? BUSY_FPS : FPS),
        frame(dt, t) {
            if (dt > 0)
                life.step(dt, t);
            const s = Math.max(0.55, f.scale);
            const sh = dark ? SHAFTS.night : SHAFTS.day;
            const ox = f.x(sh.u), oy = f.y(sh.v), surf = f.y(-0.02), land = f.y(0.7);
            const causticGain = (dark ? 0.2 : 0.38) * (0.8 + 0.2 * noise(t * 0.3 + 5));
            const twA = 430 * s, thA = twA * 0.42, oxA = (t * 11 * s) % twA, oyA = (t * 5 * s * 0.42) % thA;
            const twB = 340 * s, thB = twB * 0.42, oxB = (t * -8 * s) % twB, oyB = (t * 7 * s * 0.42) % thB;
            if (reefGl && !reefGl.lost && reefGl.begin(width, height)) {
                reefGl.setRayTheme(dark);
                for (let i = 0; i < rays.length; i++) {
                    const r = rays[i];
                    const a = sh.alpha * r.a * clamp01(0.5 + 0.65 * noise(t * 0.16 + r.off));
                    const dx0 = f.x(sh.from + (sh.to - sh.from) * r.k) - ox, dy0 = land - oy;
                    const ang = Math.atan2(-dx0, dy0) + 0.025 * noise(t * 0.08 + r.off + 7);
                    const c = Math.cos(ang), sn = Math.sin(ang);
                    const run = (surf - oy) / Math.max(0.01, c);
                    const x = ox - sn * run, len = ((height - surf) / Math.max(0.3, c)) * 0.95, w = r.w * s;
                    reefGl.drawRay(x, surf, w, len, c, sn, a);
                }
                reefGl.drawCaustics(bandTop, bandH, f.x(0), f.x(1) - f.x(0), oxA, oyA, twA, thA, oxB, oyB, twB, thB, dark ? MOON_SAND : SAND, causticGain);
                context.setTransform(1, 0, 0, 1, 0, 0);
                context.globalAlpha = 1;
                context.globalCompositeOperation = "copy";
                context.drawImage(reefGl.canvas, 0, 0, context.canvas.width, context.canvas.height);
                context.setTransform(dpr, 0, 0, dpr, 0, 0);
                context.globalCompositeOperation = "lighter";
            }
            else {
                ensureFallback();
                context.setTransform(1, 0, 0, 1, 0, 0);
                context.clearRect(0, 0, context.canvas.width, context.canvas.height);
                context.setTransform(dpr, 0, 0, dpr, 0, 0);
                context.globalCompositeOperation = "lighter";
                for (let i = 0; i < rays.length; i++) {
                    const r = rays[i];
                    const a = sh.alpha * r.a * clamp01(0.5 + 0.65 * noise(t * 0.16 + r.off));
                    const dx0 = f.x(sh.from + (sh.to - sh.from) * r.k) - ox, dy0 = land - oy;
                    const ang = Math.atan2(-dx0, dy0) + 0.025 * noise(t * 0.08 + r.off + 7);
                    const c = Math.cos(ang), sn = Math.sin(ang);
                    const run = (surf - oy) / Math.max(0.01, c);
                    const x = ox - sn * run, len = ((height - surf) / Math.max(0.3, c)) * 0.95, w = r.w * s;
                    context.globalAlpha = a;
                    context.setTransform(c * dpr, sn * dpr, -sn * dpr, c * dpr, x * dpr, surf * dpr);
                    context.drawImage(ray, -w / 2, 0, w, len);
                }
                context.setTransform(dpr, 0, 0, dpr, 0, 0);
                if (bandContext) {
                    const bc = bandContext;
                    bc.setTransform(1, 0, 0, 1, 0, 0);
                    bc.globalCompositeOperation = "source-over";
                    bc.clearRect(0, 0, band.width, band.height);
                    const texA = dark ? moonA : causticA, texB = dark ? moonB : causticB;
                    bc.globalAlpha = 0.7;
                    for (let y = -thA + ((oyA % thA) + thA) % thA; y < bandH; y += thA)
                        for (let x = -twA + ((oxA % twA) + twA) % twA; x < width; x += twA)
                            bc.drawImage(texA, x, y, twA + 1, thA + 1);
                    bc.globalAlpha = 0.6;
                    for (let y = -thB + ((oyB % thB) + thB) % thB; y < bandH; y += thB)
                        for (let x = -twB + ((oxB % twB) + twB) % twB; x < width; x += twB)
                            bc.drawImage(texB, x, y, twB + 1, thB + 1);
                    bc.globalAlpha = 1;
                    bc.globalCompositeOperation = "destination-in";
                    bc.drawImage(mask, 0, 0);
                    context.globalAlpha = causticGain;
                    context.drawImage(band, 0, bandTop, width, bandH);
                }
            }
            if (dark) {
                if (dt > 0) {
                    if (!wave.active && t >= wave.next) {
                        coral(point);
                        wave.x = point.x;
                        wave.y = point.y;
                        wave.r = 0;
                        wave.active = true;
                        wave.id++;
                    }
                    if (wave.active) {
                        wave.r += 80 * s * dt;
                        if (wave.r > 120 * s) {
                            wave.active = false;
                            wave.next = t + 4 + random() * 7;
                        }
                    }
                }
                context.globalCompositeOperation = "lighter";
                for (let i = 0; i < glows.length; i++) {
                    const g = glows[i];
                    if (dt > 0) {
                        g.x += 2 * noise(t * 0.1 + g.off) * dt;
                        g.y += 1.5 * noise(t * 0.1 + g.off + 40) * dt;
                        if (wave.active && g.fired !== wave.id && Math.abs(Math.hypot(g.x - wave.x, g.y - wave.y) - wave.r) < 7 * s) {
                            g.fired = wave.id;
                            if (noise(g.off + wave.id * 7.31) > 0.05)
                                g.flare = 1;
                        }
                        g.flare *= Math.exp(-dt * 7);
                        if (g.y < -20 || g.x < -20 || g.x > width + 20 || g.y > height + 20)
                            seedSpark(g);
                    }
                    if (g.flare < 0.03)
                        continue;
                    context.globalAlpha = Math.min(1, g.a * g.flare * edgeFade(g.x, g.y, width, height));
                    context.fillStyle = g.blue ? SPARK_BLUE : SPARK_CYAN;
                    context.fillRect(g.x - g.r, g.y - g.r, g.r * 2, g.r * 2);
                }
            }
            context.globalCompositeOperation = "source-over";
            context.globalAlpha = 1;
            life.drawBack(context);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
            context.globalAlpha = 1;
            context.globalCompositeOperation = "lighter";
            for (let i = 0; i < specks.length; i++) {
                const p = specks[i];
                if (dt > 0) {
                    const vx = 5 * noise(t * 0.15 + p.off), vy = p.fall + 3 * noise(t * 0.2 + p.off + 30);
                    p.x += vx * dt;
                    p.y += vy * dt;
                    if (p.y > height + 12) {
                        p.y = -10;
                        p.x = random() * width;
                    }
                    if (p.x < -12)
                        p.x = width + 10;
                    else if (p.x > width + 12)
                        p.x = -10;
                }
                if (dark && i % 5 > 1)
                    continue;
                const v = f.v(p.y), cu = 0.44 + (v + 0.22) * 0.03, half = Math.max(0.05, (v + 0.22) * 0.36);
                const q = (f.u(p.x) - cu) / half, cone = Math.exp(-q * q * 1.4);
                const light = dark ? 0.3 + 0.6 * cone : 0.45 + 0.9 * cone;
                const a = p.a * light * edgeFade(p.x, p.y, width, height) * (0.75 + 0.25 * noise(t * 0.5 + p.off)) * (dark ? 0.75 : 1);
                const size = p.r * 2;
                context.globalAlpha = a;
                context.drawImage(speck, p.x - size / 2, p.y - size / 2, size, size);
            }
            context.globalCompositeOperation = "source-over";
            context.globalAlpha = 1;
            life.drawFront(context);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
            if (BUBBLES) {
                if (dt > 0 && t >= burst.next) {
                    startBurst();
                    burst.next = t + (dark ? 10 + random() * 15 : 5 + random() * 9);
                }
                context.globalCompositeOperation = "source-over";
                for (const b of bubbles) {
                    if (!b.live)
                        continue;
                    if (dt > 0) {
                        if (b.wait > 0) {
                            b.wait -= dt;
                            continue;
                        }
                        b.speed *= 1 + dt * 0.25;
                        b.y -= b.speed * s * dt;
                        if (b.y < b.top) {
                            b.live = false;
                            continue;
                        }
                    }
                    else if (b.wait > 0)
                        continue;
                    const p = clamp01((b.y0 - b.y) / Math.max(1, b.y0 - b.top));
                    const x = b.x0 + b.wob * s * (Math.sin(t * b.hz * Math.PI * 2 + b.off) + 0.4 * noise(t * 3 + b.off));
                    const vx = dt > 0 ? (x - b.px) / dt : 0;
                    b.px = x;
                    const r = b.r * s * (1 + 0.6 * p) * 1.5;
                    const fade = Math.min(1, p * 25, (1 - p) * 3) * edgeFade(x, b.y, width, height, 12);
                    const smear = Math.min(1, (0.4 * r * 2 * FPS * 2) / Math.max(1, b.speed * s));
                    drawBlurred(context, bubble, x, b.y, r * 2, r * 2, 0, vx * smear, -b.speed * s * smear, FPS, fade * (dark ? 0.45 : 1), dpr);
                }
            }
            context.globalCompositeOperation = "source-over";
            context.globalAlpha = 1;
        },
    };
}
