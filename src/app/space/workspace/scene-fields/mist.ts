import { closeSceneImage, sceneCanvas, type SceneCanvas, type SceneContext, type SceneImage } from "./runtime.ts";
import { releaseCanvases } from "./preparation.ts";
import { bokehSprite, clamp01, clearFrame, glowSprite, makeNoise, photoFrame, scenePhotoUrl, loadImage, seededRandom, smoothstep, spriteCanvas, type LiveScene, type PhotoFrame } from "./kit.ts";
const FPS = 24;
export const dprCap = 1;
const GW = 400;
const GH = 200;
const SUN = { u: 1665 / 1774, v: 60 / 887 };
const NW = 256;
const NH = 128;
type Layer = {
    spanA: number;
    spanB: number;
    speedA: number;
    speedB: number;
    alpha: number;
    thin: number;
    v0: number;
    v1: number;
    v2: number;
    v3: number;
    haze: number;
    trunk: number;
};
const LAYERS: readonly Layer[] = [
    { spanA: 0.55, spanB: 0.8, speedA: 2.5, speedB: -1.0, alpha: 0.14, thin: 0.05, v0: 0.18, v1: 0.42, v2: 0.68, v3: 0.82, haze: 1.0, trunk: 0.9 },
    { spanA: 0.7, spanB: 1.1, speedA: 6.5, speedB: 2.2, alpha: 0.28, thin: 0.08, v0: 0.12, v1: 0.4, v2: 0.74, v3: 0.92, haze: 0.8, trunk: 0.7 },
    { spanA: 1.2, spanB: 1.8, speedA: 12, speedB: 4.5, alpha: 0.26, thin: 0.08, v0: 0.5, v1: 0.68, v2: 0.95, v3: 1.2, haze: 0.45, trunk: 0.4 }
];
function fbmField(random: () => number, fx: number, fy: number, octaves = 5) {
    const tables: Float32Array[] = [];
    for (let o = 0; o < octaves; o++) {
        const t = new Float32Array((fx << o) * (fy << o));
        for (let i = 0; i < t.length; i++)
            t[i] = random();
        tables.push(t);
    }
    return (u: number, v: number) => {
        let amp = 1, total = 0, sum = 0;
        for (let o = 0; o < octaves; o++) {
            const px = fx << o, py = fy << o, t = tables[o];
            const gx = (((u % 1) + 1) % 1) * px, gy = (((v % 1) + 1) % 1) * py;
            const ix = Math.floor(gx), iy = Math.floor(gy), tx = gx - ix, ty = gy - iy;
            const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
            const x0 = ix % px, x1 = (ix + 1) % px, y0 = iy % py, y1 = (iy + 1) % py;
            const a = t[y0 * px + x0], b = t[y0 * px + x1], c = t[y1 * px + x0], d = t[y1 * px + x1];
            sum += amp * ((a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy);
            total += amp;
            amp *= 0.55;
        }
        return sum / total;
    };
}
function fbm(random: () => number, fx: number, fy: number) {
    const base = fbmField(random, fx, fy, 6);
    const warpX = fbmField(random, 2, 3, 4), warpY = fbmField(random, 2, 3, 4);
    const out = new Float32Array(NW * NH);
    for (let y = 0; y < NH; y++)
        for (let x = 0; x < NW; x++) {
            const u = x / NW, v = y / NH;
            out[y * NW + x] = base(u + 0.22 * (warpX(u, v) - 0.5), v + 0.3 * (warpY(u, v) - 0.5));
        }
    let lo = 1, hi = 0;
    for (let i = 0; i < out.length; i++) {
        lo = Math.min(lo, out[i]);
        hi = Math.max(hi, out[i]);
    }
    for (let i = 0; i < out.length; i++)
        out[i] = (out[i] - lo) / Math.max(1e-6, hi - lo);
    return out;
}
function shapeNoise(n: Float32Array, lo: number, hi: number, floor: number) {
    const out = new Float32Array(n.length);
    for (let i = 0; i < n.length; i++)
        out[i] = floor + (1 - floor) * smoothstep(lo, hi, n[i]);
    return out;
}
function alphaCanvasFromBytes(rgba: Uint8Array, ch: number, w: number, h: number) {
    const { canvas, context } = spriteCanvas(w, h, 1);
    if (!context)
        return canvas;
    const image = context.createImageData(w, h), d = image.data;
    for (let i = 0, n = w * h; i < n; i++) {
        const o = i * 4;
        d[o] = d[o + 1] = d[o + 2] = 255;
        d[o + 3] = rgba[o + ch];
    }
    context.putImageData(image, 0, 0);
    return canvas;
}
function rgbaCanvas(rgba: Uint8Array, w: number, h: number) {
    const { canvas, context } = spriteCanvas(w, h, 1);
    if (!context)
        return canvas;
    const image = context.createImageData(w, h);
    image.data.set(rgba);
    context.putImageData(image, 0, 0);
    return canvas;
}
function stripCanvas(values: Float32Array) {
    const { canvas: tile, context: tc } = spriteCanvas(NW, NH, 1);
    if (tc) {
        const image = tc.createImageData(NW, NH), d = image.data;
        for (let i = 0; i < values.length; i++) {
            const o = i * 4;
            d[o] = d[o + 1] = d[o + 2] = 255;
            d[o + 3] = Math.round(clamp01(values[i]) * 255);
        }
        tc.putImageData(image, 0, 0);
    }
    const { canvas, context } = spriteCanvas(NW * 3, NH, 1);
    if (context)
        for (let i = 0; i < 3; i++)
            context.drawImage(tile, i * NW, 0);
    releaseCanvases(tile);
    return canvas;
}
function blur(src: Float32Array, w: number, h: number, radius: number, passes = 3) {
    let a = Float32Array.from(src);
    const b = new Float32Array(src.length);
    const r = Math.max(1, Math.round(radius));
    for (let p = 0; p < passes; p++) {
        for (let y = 0; y < h; y++) {
            let sum = 0;
            for (let x = -r; x <= r; x++)
                sum += a[y * w + Math.min(w - 1, Math.max(0, x))];
            for (let x = 0; x < w; x++) {
                b[y * w + x] = sum / (2 * r + 1);
                sum += a[y * w + Math.min(w - 1, x + r + 1)] - a[y * w + Math.max(0, x - r)];
            }
        }
        for (let x = 0; x < w; x++) {
            let sum = 0;
            for (let y = -r; y <= r; y++)
                sum += b[Math.min(h - 1, Math.max(0, y)) * w + x];
            for (let y = 0; y < h; y++) {
                a[y * w + x] = sum / (2 * r + 1);
                sum += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x];
            }
        }
    }
    return a;
}
const sample = (f: Float32Array, w: number, h: number, x: number, y: number) => {
    const cx = Math.min(w - 1.001, Math.max(0, x)), cy = Math.min(h - 1.001, Math.max(0, y));
    const ix = Math.floor(cx), iy = Math.floor(cy), tx = cx - ix, ty = cy - iy, i = iy * w + ix;
    return (f[i] * (1 - tx) + f[i + 1] * tx) * (1 - ty) + (f[i + w] * (1 - tx) + f[i + w + 1] * tx) * ty;
};
const wrapSample = (f: Float32Array, x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y), tx = x - ix, ty = y - iy;
    const x0 = ix & (NW - 1), x1 = (x0 + 1) & (NW - 1), y0 = iy & (NH - 1), y1 = (y0 + 1) & (NH - 1);
    return (f[y0 * NW + x0] * (1 - tx) + f[y0 * NW + x1] * tx) * (1 - ty) + (f[y1 * NW + x0] * (1 - tx) + f[y1 * NW + x1] * tx) * ty;
};
type FallbackCanvases = {
    beam: SceneCanvas;
    tint: SceneCanvas;
    shade: SceneCanvas;
    layerMasks: SceneCanvas[];
};
type Masks = {
    masksRgba: Uint8Array;
    tintRgba: Uint8Array;
    shadeRgba: Uint8Array;
    volume: Float32Array;
    beamRgb: [
        number,
        number,
        number
    ];
    beamRgbNorm: [
        number,
        number,
        number
    ];
    beamFill: string;
    canvases?: FallbackCanvases;
};
function buildMasks(image: SceneImage, dark: boolean): Masks | null {
    const { canvas, context } = spriteCanvas(GW, GH, 1);
    if (!context)
        return null;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, GW, GH);
    const px = context.getImageData(0, 0, GW, GH).data;
    releaseCanvases(canvas);
    const n = GW * GH;
    const L = new Float32Array(n), R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        R[i] = px[i * 4] / 255;
        G[i] = px[i * 4 + 1] / 255;
        B[i] = px[i * 4 + 2] / 255;
        L[i] = 0.2126 * R[i] + 0.7152 * G[i] + 0.0722 * B[i];
    }
    const low = blur(L, GW, GH, 6);
    const soft = blur(L, GW, GH, 1, 2);
    const hp = new Float32Array(n);
    for (let i = 0; i < n; i++)
        hp[i] = L[i] - low[i];
    let mean = 0;
    for (let i = 0; i < n; i++)
        mean += L[i];
    mean /= n;
    const gain = 0.36 / Math.max(0.05, mean);
    const sx = SUN.u * GW, sy = SUN.v * GH;
    const coh = new Float32Array(n);
    const steps = 9, reach = 13;
    for (let y = 0; y < GH; y++)
        for (let x = 0; x < GW; x++) {
            const dx = x - sx, dy = y - sy, r = Math.hypot(dx, dy) + 1e-6, ux = dx / r, uy = dy / r;
            let sum = 0;
            for (let s = 0; s < steps; s++) {
                const t = -reach + (2 * reach * s) / (steps - 1);
                sum += sample(hp, GW, GH, x + ux * t, y + uy * t);
            }
            coh[y * GW + x] = sum / steps;
        }
    const cohSoft = blur(coh, GW, GH, 1, 2);
    const beamField = new Float32Array(n);
    let br = 0, bg = 0, bb = 0, bw = 0;
    for (let y = 0; y < GH; y++)
        for (let x = 0; x < GW; x++) {
            const i = y * GW + x;
            const dx = x - sx, dy = y - sy, r = Math.hypot(dx, dy);
            const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
            const sector = clamp01((angle - 100) / 6) * clamp01((176 - angle) / 10);
            const reachFade = smoothstep(4, 22, r) * (1 - smoothstep(GW * 0.55, GW * 0.85, r));
            const height = 1 - smoothstep(0.6, 0.8, y / GH);
            const lit = smoothstep(0.16, 0.34, soft[i] * gain);
            const v = clamp01(cohSoft[i] * gain * 9) * sector * reachFade * height * lit;
            beamField[i] = v;
            if (v > 0.35) {
                br += R[i] * v;
                bg += G[i] * v;
                bb += B[i] * v;
                bw += v;
            }
        }
    const peak = Math.max(br, bg, bb) / Math.max(1e-6, bw) || 1;
    const beamRgb: [
        number,
        number,
        number
    ] = bw > 0
        ? [255 * (0.35 + 0.65 * (br / bw) / peak), 255 * (0.35 + 0.65 * (bg / bw) / peak), 255 * (0.35 + 0.65 * (bb / bw) / peak)]
        : dark ? [200, 214, 232] : [255, 222, 170];
    const blurR = blur(R, GW, GH, 10), blurG = blur(G, GW, GH, 10), blurB = blur(B, GW, GH, 10);
    const tintClamped = new Uint8ClampedArray(n * 4);
    const lift = dark ? 0.24 : 0.2;
    for (let i = 0; i < n; i++) {
        const o = i * 4;
        const l = 0.2126 * blurR[i] + 0.7152 * blurG[i] + 0.0722 * blurB[i];
        const k = Math.min(2.2, Math.min(dark ? 0.5 : 0.9, l * 1.25 + 0.06) / Math.max(0.04, l));
        const cap = dark ? 1 : Math.min(1, (l * 1.25 + 0.08) / 0.92);
        tintClamped[o] = 255 * Math.min(1, blurR[i] * k * (1 - lift) + lift * cap * (dark ? 0.62 : 0.94));
        tintClamped[o + 1] = 255 * Math.min(1, blurG[i] * k * (1 - lift) + lift * cap * (dark ? 0.68 : 0.9));
        tintClamped[o + 2] = 255 * Math.min(1, blurB[i] * k * (1 - lift) + lift * cap * (dark ? 0.78 : 0.82));
        tintClamped[o + 3] = 255;
    }
    const tintRgba = new Uint8Array(tintClamped.buffer);
    const wideR = blur(R, GW, GH, 16), wideG = blur(G, GW, GH, 16), wideB = blur(B, GW, GH, 16);
    const shadeClamped = new Uint8ClampedArray(n * 4);
    for (let i = 0; i < n; i++) {
        const o = i * 4;
        shadeClamped[o] = 255 * wideR[i] * 0.6;
        shadeClamped[o + 1] = 255 * wideG[i] * 0.6;
        shadeClamped[o + 2] = 255 * wideB[i] * 0.63;
        shadeClamped[o + 3] = 255;
    }
    const shadeRgba = new Uint8Array(shadeClamped.buffer);
    const haze = blur(L, GW, GH, 12);
    const masksRgba = new Uint8Array(n * 4);
    const layerScratch = new Float32Array(n);
    for (let l = 0; l < LAYERS.length; l++) {
        const layer = LAYERS[l];
        for (let y = 0; y < GH; y++) {
            const v = y / GH;
            const h = smoothstep(layer.v0, layer.v1, v) * (1 - smoothstep(layer.v2, layer.v3, v));
            for (let x = 0; x < GW; x++) {
                const i = y * GW + x;
                const hz = smoothstep(0.06, 0.6, haze[i] * gain);
                const tr = smoothstep(0.12, 0.3, soft[i] * gain);
                layerScratch[i] = h * (1 - layer.haze + layer.haze * hz) * (1 - layer.trunk + layer.trunk * tr);
            }
        }
        const blurred = blur(layerScratch, GW, GH, 5, 3);
        for (let i = 0; i < n; i++)
            masksRgba[i * 4 + l] = Math.round(clamp01(blurred[i]) * 255);
    }
    for (let i = 0; i < n; i++)
        masksRgba[i * 4 + 3] = Math.round(clamp01(beamField[i]) * 255);
    const volume = blur(beamField, GW, GH, 5, 3);
    let vmax = 0;
    for (let i = 0; i < n; i++)
        vmax = Math.max(vmax, volume[i]);
    for (let i = 0; i < n; i++)
        volume[i] = smoothstep(0.08, 0.6, volume[i] / Math.max(1e-6, vmax));
    const br0 = beamRgb[0] | 0, bg0 = beamRgb[1] | 0, bb0 = beamRgb[2] | 0;
    return {
        masksRgba, tintRgba, shadeRgba, volume, beamRgb,
        beamRgbNorm: [br0 / 255, bg0 / 255, bb0 / 255],
        beamFill: `rgb(${br0},${bg0},${bb0})`,
    };
}
const MIST_VERT = `attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;
const MIST_FRAG = `precision highp float;
uniform sampler2D uDen;    // R = denA, G = denB (256x128, WRAP_S=REPEAT, WRAP_T=CLAMP, LINEAR)
uniform sampler2D uMasks;  // R = l0, G = l1, B = l2, A = beam (400x200, NEAREST)
uniform sampler2D uTint;   // RGB = haze tint (400x200, NEAREST)
uniform sampler2D uShade;  // RGB = shade (400x200, NEAREST)
uniform vec4 uOffA;        // sxA[0..2] / 256
uniform vec4 uOffB;        // sxB[0..2] / 256
uniform vec4 uThick;       // aThick[0..2], aBeamThick
uniform vec4 uThin;        // aThin[0..2], aBeamThin
uniform vec3 uBeamRgb;
void main() {
  vec2 uv = vec2(gl_FragCoord.x / ${GW}.0, 1.0 - gl_FragCoord.y / ${GH}.0);
  vec4 mk = texture2D(uMasks, uv);
  vec3 tint = texture2D(uTint, uv).rgb;
  vec3 shade = texture2D(uShade, uv).rgb;
  vec3 rgb = vec3(0.0);
  float dstA = 0.0;

  float p0 = texture2D(uDen, vec2(uOffA.x + uv.x / ${LAYERS[0].spanA.toFixed(4)}, uv.y)).r
           * texture2D(uDen, vec2(uOffB.x + uv.x / ${LAYERS[0].spanB.toFixed(4)}, uv.y)).g;
  float a = mk.r * p0 * uThick.x;
  rgb = tint * a + rgb * (1.0 - a);
  dstA = a + dstA * (1.0 - a);
  a = mk.r * (1.0 - p0) * uThin.x;
  rgb = shade * a + rgb * (1.0 - a);
  dstA = a + dstA * (1.0 - a);

  float p1 = texture2D(uDen, vec2(uOffA.y + uv.x / ${LAYERS[1].spanA.toFixed(4)}, uv.y)).r
           * texture2D(uDen, vec2(uOffB.y + uv.x / ${LAYERS[1].spanB.toFixed(4)}, uv.y)).g;
  a = mk.g * p1 * uThick.y;
  rgb = tint * a + rgb * (1.0 - a);
  dstA = a + dstA * (1.0 - a);
  a = mk.g * (1.0 - p1) * uThin.y;
  rgb = shade * a + rgb * (1.0 - a);
  dstA = a + dstA * (1.0 - a);

  float p2 = texture2D(uDen, vec2(uOffA.z + uv.x / ${LAYERS[2].spanA.toFixed(4)}, uv.y)).r
           * texture2D(uDen, vec2(uOffB.z + uv.x / ${LAYERS[2].spanB.toFixed(4)}, uv.y)).g;
  a = mk.b * p2 * uThick.z;
  rgb = tint * a + rgb * (1.0 - a);
  dstA = a + dstA * (1.0 - a);
  a = mk.b * (1.0 - p2) * uThin.z;
  rgb = shade * a + rgb * (1.0 - a);
  dstA = a + dstA * (1.0 - a);

  a = mk.a * (1.0 - p1) * uThin.w;
  rgb = shade * a + rgb * (1.0 - a);
  dstA = a + dstA * (1.0 - a);

  a = mk.a * p1 * uThick.w;
  rgb = min(vec3(1.0), rgb + uBeamRgb * a);
  dstA = min(1.0, dstA + a);
  gl_FragColor = vec4(rgb, dstA);
}`;
type MistGl = {
    uploadMasks(m: Masks): void;
    render(offA: Float32Array, offB: Float32Array, thick: Float32Array, thin: Float32Array): SceneCanvas | null;
    dispose(): void;
};
function createMistGl(denA: Float32Array, denB: Float32Array): MistGl | null {
    if (process.env.NODE_ENV !== "production" && (globalThis as {
        __itshaSceneForce2d?: boolean;
    }).__itshaSceneForce2d)
        return null;
    const canvas = sceneCanvas();
    canvas.width = GW;
    canvas.height = GH;
    let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
    try {
        const attrs: WebGLContextAttributes = {
            alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
            preserveDrawingBuffer: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true,
        };
        if ("transferToImageBitmap" in canvas) {
            gl = canvas.getContext("webgl2", attrs) || canvas.getContext("webgl", attrs);
        }
        else {
            gl = canvas.getContext("webgl2", attrs) || canvas.getContext("webgl", attrs);
        }
    }
    catch {
        gl = null;
    }
    if (!gl) {
        releaseCanvases(canvas);
        return null;
    }
    const compile = (type: number, source: string) => {
        const s = gl!.createShader(type);
        if (!s)
            return null;
        gl!.shaderSource(s, source);
        gl!.compileShader(s);
        if (!gl!.getShaderParameter(s, gl!.COMPILE_STATUS)) {
            gl!.deleteShader(s);
            return null;
        }
        return s;
    };
    const vs = compile(gl.VERTEX_SHADER, MIST_VERT);
    const fs = compile(gl.FRAGMENT_SHADER, MIST_FRAG);
    const program = vs && fs ? gl.createProgram() : null;
    if (!vs || !fs || !program) {
        if (vs)
            gl.deleteShader(vs);
        if (fs)
            gl.deleteShader(fs);
        releaseCanvases(canvas);
        return null;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.bindAttribLocation(program, 0, "aPos");
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        releaseCanvases(canvas);
        return null;
    }
    const buf = gl.createBuffer();
    const denTex = gl.createTexture(), masksTex = gl.createTexture(), tintTex = gl.createTexture(), shadeTex = gl.createTexture();
    if (!buf || !denTex || !masksTex || !tintTex || !shadeTex) {
        if (buf)
            gl.deleteBuffer(buf);
        if (denTex)
            gl.deleteTexture(denTex);
        if (masksTex)
            gl.deleteTexture(masksTex);
        if (tintTex)
            gl.deleteTexture(tintTex);
        if (shadeTex)
            gl.deleteTexture(shadeTex);
        gl.deleteProgram(program);
        releaseCanvases(canvas);
        return null;
    }
    gl.useProgram(program);
    gl.viewport(0, 0, GW, GH);
    gl.disable(gl.BLEND);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const denRgba = new Uint8Array(NW * NH * 4);
    for (let i = 0; i < NW * NH; i++) {
        denRgba[i * 4] = Math.round(clamp01(denA[i]) * 255);
        denRgba[i * 4 + 1] = Math.round(clamp01(denB[i]) * 255);
        denRgba[i * 4 + 3] = 255;
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, denTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, NW, NH, 0, gl.RGBA, gl.UNSIGNED_BYTE, denRgba);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const initGridTex = (unit: number, tex: WebGLTexture) => {
        gl!.activeTexture(gl!.TEXTURE0 + unit);
        gl!.bindTexture(gl!.TEXTURE_2D, tex);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.NEAREST);
        gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.NEAREST);
    };
    initGridTex(1, masksTex);
    initGridTex(2, tintTex);
    initGridTex(3, shadeTex);
    gl.uniform1i(gl.getUniformLocation(program, "uDen"), 0);
    gl.uniform1i(gl.getUniformLocation(program, "uMasks"), 1);
    gl.uniform1i(gl.getUniformLocation(program, "uTint"), 2);
    gl.uniform1i(gl.getUniformLocation(program, "uShade"), 3);
    const locOffA = gl.getUniformLocation(program, "uOffA");
    const locOffB = gl.getUniformLocation(program, "uOffB");
    const locThick = gl.getUniformLocation(program, "uThick");
    const locThin = gl.getUniformLocation(program, "uThin");
    const locBeamRgb = gl.getUniformLocation(program, "uBeamRgb");
    let lost = false, uploaded: Masks | null = null, allocated = false;
    const onLost = (e: Event) => { e.preventDefault(); lost = true; };
    canvas.addEventListener("webglcontextlost", onLost);
    return {
        uploadMasks(m: Masks) {
            if (lost || uploaded === m)
                return;
            uploaded = m;
            const upload = (unit: number, tex: WebGLTexture, data: Uint8Array) => {
                gl!.activeTexture(gl!.TEXTURE0 + unit);
                gl!.bindTexture(gl!.TEXTURE_2D, tex);
                if (!allocated)
                    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, GW, GH, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, data);
                else
                    gl!.texSubImage2D(gl!.TEXTURE_2D, 0, 0, 0, GW, GH, gl!.RGBA, gl!.UNSIGNED_BYTE, data);
            };
            upload(1, masksTex, m.masksRgba);
            upload(2, tintTex, m.tintRgba);
            upload(3, shadeTex, m.shadeRgba);
            allocated = true;
            gl!.uniform3f(locBeamRgb, m.beamRgbNorm[0], m.beamRgbNorm[1], m.beamRgbNorm[2]);
        },
        render(offA, offB, thick, thin) {
            if (lost || !uploaded)
                return null;
            gl!.uniform4fv(locOffA, offA);
            gl!.uniform4fv(locOffB, offB);
            gl!.uniform4fv(locThick, thick);
            gl!.uniform4fv(locThin, thin);
            gl!.drawArrays(gl!.TRIANGLES, 0, 3);
            return canvas;
        },
        dispose() {
            canvas.removeEventListener("webglcontextlost", onLost);
            try {
                if (!lost) {
                    gl!.deleteTexture(denTex);
                    gl!.deleteTexture(masksTex);
                    gl!.deleteTexture(tintTex);
                    gl!.deleteTexture(shadeTex);
                    gl!.deleteBuffer(buf);
                    gl!.deleteProgram(program);
                }
                gl!.getExtension("WEBGL_lose_context")?.loseContext();
            }
            catch { }
            releaseCanvases(canvas);
        },
    };
}
type Mote = {
    x: number;
    y: number;
    z: number;
    ox: number;
    oy: number;
    tw: number;
    to: number;
    size: number;
    fade: number;
};
type Disc = {
    x: number;
    y: number;
    r: number;
    ox: number;
    oy: number;
    alpha: number;
    fade: number;
};
export function buildScene(context: SceneContext): LiveScene & {
    ready?: Promise<void>;
} {
    const random = seededRandom(0x4d495354);
    const noise = makeNoise(random);
    let width = 0, height = 0, dpr = 1, dark = false;
    let frame: PhotoFrame = photoFrame(1, 1);
    let view = 1;
    const masks: {
        light?: Masks | null;
        dark?: Masks | null;
    } = {};
    let current: Masks | null = null;
    let loadToken = 0;
    let disposed = false;
    let pendingLoad: AbortController | undefined;
    const rawA = fbm(random, 3, 4), rawB = fbm(random, 3, 5);
    const denA = shapeNoise(rawA, 0.3, 0.8, 0), denB = shapeNoise(rawB, 0.25, 0.8, 0.12);
    const glGrid = createMistGl(denA, denB);
    type Fallback2d = {
        denCanvasA: SceneCanvas;
        denCanvasB: SceneCanvas;
        scratch: {
            canvas: SceneCanvas;
            context: SceneContext;
        };
        density: {
            canvas: SceneCanvas;
            context: SceneContext;
        };
        fogLayer: {
            canvas: SceneCanvas;
            context: SceneContext;
        };
        composite: {
            canvas: SceneCanvas;
            context: SceneContext;
        };
    };
    let fb: Fallback2d | null = null;
    const ensure2d = (): Fallback2d => {
        if (!fb) {
            fb = {
                denCanvasA: stripCanvas(denA),
                denCanvasB: stripCanvas(denB),
                scratch: spriteCanvas(GW, GH, 1),
                density: spriteCanvas(GW, GH, 1),
                fogLayer: spriteCanvas(GW, GH, 1),
                composite: spriteCanvas(GW, GH, 1),
            };
        }
        return fb;
    };
    const ensureMaskCanvases = (m: Masks): FallbackCanvases => {
        if (!m.canvases) {
            m.canvases = {
                beam: alphaCanvasFromBytes(m.masksRgba, 3, GW, GH),
                tint: rgbaCanvas(m.tintRgba, GW, GH),
                shade: rgbaCanvas(m.shadeRgba, GW, GH),
                layerMasks: [
                    alphaCanvasFromBytes(m.masksRgba, 0, GW, GH),
                    alphaCanvasFromBytes(m.masksRgba, 1, GW, GH),
                    alphaCanvasFromBytes(m.masksRgba, 2, GW, GH)
                ],
            };
        }
        return m.canvases;
    };
    const motes: Mote[] = [];
    const discs: Disc[] = [];
    let moteSprite: SceneCanvas | null = null;
    let discSprite: SceneCanvas | null = null;
    let spriteKey = "";
    const offsets = LAYERS.map(() => ({ a: random() * NW, b: random() * NW }));
    const uOffA = new Float32Array(4);
    const uOffB = new Float32Array(4);
    const uThick = new Float32Array(4);
    const uThin = new Float32Array(4);
    const drawTiled = (c: SceneContext, strip: SceneCanvas, span: number, offset: number) => {
        const sx = ((offset % NW) + NW) % NW;
        c.drawImage(strip, sx, 0, NW / span, NH, 0, 0, GW, GH);
    };
    const layer1ScaleA = NW / (GW * LAYERS[1].spanA);
    const layer1ScaleB = NW / (GW * LAYERS[1].spanB);
    const nhPerGh = NH / GH;
    const density1At = (gx: number, gy: number) => {
        const o = offsets[1], ny = gy * nhPerGh;
        return wrapSample(denA, gx * layer1ScaleA - o.a, ny) * wrapSample(denB, gx * layer1ScaleB - o.b, ny);
    };
    const ensureSprites = () => {
        const key = `${dark}:${dpr}`;
        if (key === spriteKey || !current)
            return;
        spriteKey = key;
        const [r, g, b] = current.beamRgb;
        const hot: [
            number,
            number,
            number
        ] = [Math.min(255, r + 30), Math.min(255, g + 30), Math.min(255, b + 30)];
        releaseCanvases(moteSprite, discSprite);
        moteSprite = glowSprite(6, [hot[0] * 0.8 + 51, hot[1] * 0.8 + 51, hot[2] * 0.8 + 51], dpr, 0.3);
        discSprite = bokehSprite(32, hot, dpr, 0.12);
    };
    const seedParticles = () => {
        motes.length = 0;
        discs.length = 0;
        const count = Math.round(Math.max(30, Math.min(160, (width * height) / 8000)));
        for (let i = 0; i < count; i++) {
            motes.push({
                x: random() * width, y: height * (0.04 + 0.8 * random()), z: random(), ox: random() * 90, oy: random() * 90,
                tw: 0.5 + random() * 1.2, to: random() * 90, size: 0.7 + random() * 0.8, fade: 1,
            });
        }
        const discCount = width * height > 600000 ? 5 : 3;
        for (let i = 0; i < discCount; i++) {
            discs.push({ x: random() * width, y: height * (0.08 + 0.6 * random()), r: 14 + random() * 22, ox: random() * 90, oy: random() * 90, alpha: 0.05 + random() * 0.05, fade: 1 });
        }
    };
    const load = (isDark: boolean) => {
        const token = ++loadToken;
        pendingLoad?.abort();
        pendingLoad = new AbortController();
        const key = isDark ? "dark" : "light";
        if (masks[key] !== undefined) {
            current = masks[key] ?? null;
            spriteKey = "";
            return Promise.resolve();
        }
        current = null;
        return loadImage(scenePhotoUrl("mist", isDark), pendingLoad.signal).then(image => {
            try {
                if (disposed || token !== loadToken)
                    return;
                if (!image && typeof document === "undefined")
                    throw new Error("Worker mist photo unavailable");
                const built = image ? buildMasks(image, isDark) : null;
                masks[key] = built;
                if (token === loadToken) {
                    current = built;
                    spriteKey = "";
                }
            }
            finally {
                closeSceneImage(image);
            }
        });
    };
    const renderGrid2d = (m: Masks): SceneCanvas => {
        const f2 = ensure2d();
        const mc = ensureMaskCanvases(m);
        const sc = f2.scratch.context, dc = f2.density.context, fc = f2.fogLayer.context, cc = f2.composite.context;
        cc.globalCompositeOperation = "source-over";
        cc.globalAlpha = 1;
        cc.clearRect(0, 0, GW, GH);
        for (let l = 0; l < LAYERS.length; l++) {
            const layer = LAYERS[l], o = offsets[l];
            const pc = l === 1 ? dc : sc;
            const product = l === 1 ? f2.density.canvas : f2.scratch.canvas;
            pc.globalCompositeOperation = "source-over";
            pc.globalAlpha = 1;
            pc.clearRect(0, 0, GW, GH);
            drawTiled(pc, f2.denCanvasA, layer.spanA, -o.a);
            pc.globalCompositeOperation = "destination-in";
            drawTiled(pc, f2.denCanvasB, layer.spanB, -o.b);
            pc.globalCompositeOperation = "source-over";
            fc.globalCompositeOperation = "copy";
            fc.drawImage(mc.layerMasks[l], 0, 0);
            fc.globalCompositeOperation = "destination-in";
            fc.drawImage(product, 0, 0);
            fc.globalCompositeOperation = "source-in";
            fc.drawImage(mc.tint, 0, 0);
            cc.globalAlpha = uThick[l];
            cc.drawImage(f2.fogLayer.canvas, 0, 0);
            fc.globalCompositeOperation = "copy";
            fc.drawImage(mc.layerMasks[l], 0, 0);
            fc.globalCompositeOperation = "destination-out";
            fc.drawImage(product, 0, 0);
            fc.globalCompositeOperation = "source-in";
            fc.drawImage(mc.shade, 0, 0);
            cc.globalAlpha = uThin[l];
            cc.drawImage(f2.fogLayer.canvas, 0, 0);
        }
        fc.globalCompositeOperation = "copy";
        fc.drawImage(mc.beam, 0, 0);
        fc.globalCompositeOperation = "destination-out";
        fc.drawImage(f2.density.canvas, 0, 0);
        fc.globalCompositeOperation = "source-in";
        fc.drawImage(mc.shade, 0, 0);
        cc.globalAlpha = uThin[3];
        cc.drawImage(f2.fogLayer.canvas, 0, 0);
        fc.globalCompositeOperation = "copy";
        fc.drawImage(mc.beam, 0, 0);
        fc.globalCompositeOperation = "destination-in";
        fc.drawImage(f2.density.canvas, 0, 0);
        fc.globalCompositeOperation = "source-in";
        fc.fillStyle = m.beamFill;
        fc.fillRect(0, 0, GW, GH);
        fc.globalCompositeOperation = "source-over";
        cc.globalCompositeOperation = "lighter";
        cc.globalAlpha = uThick[3];
        cc.drawImage(f2.fogLayer.canvas, 0, 0);
        cc.globalCompositeOperation = "source-over";
        cc.globalAlpha = 1;
        return f2.composite.canvas;
    };
    const scene: LiveScene & {
        ready?: Promise<void>;
    } = {
        dispose() {
            disposed = true;
            loadToken++;
            pendingLoad?.abort();
            glGrid?.dispose();
            for (const m of Object.values(masks)) {
                if (m?.canvases)
                    releaseCanvases(m.canvases.beam, m.canvases.tint, m.canvases.shade, m.canvases.layerMasks);
            }
            if (fb)
                releaseCanvases(fb.denCanvasA, fb.denCanvasB, fb.scratch.canvas, fb.density.canvas, fb.fogLayer.canvas, fb.composite.canvas);
            releaseCanvases(moteSprite, discSprite);
            current = null;
            delete masks.light;
            delete masks.dark;
        },
        mode(next) {
            dark = next;
            scene.ready = load(next);
        },
        resize(w, h, ratio, first) {
            const sx = width ? w / width : 1, sy = height ? h / height : 1;
            width = w;
            height = h;
            dpr = ratio;
            frame = photoFrame(w, h);
            view = Math.max(0.55, Math.min(1.15, frame.scale / 0.81));
            spriteKey = "";
            if (first || !motes.length)
                seedParticles();
            else {
                for (const m of motes) {
                    m.x *= sx;
                    m.y *= sy;
                }
                for (const d of discs) {
                    d.x *= sx;
                    d.y *= sy;
                }
            }
            if (!scene.ready)
                scene.ready = load(dark);
        },
        rate: () => FPS,
        frame(dt, seconds) {
            if (!current || !width) {
                clearFrame(context, dpr);
                return;
            }
            ensureSprites();
            const m = current;
            const breeze = 1 + 0.35 * noise(seconds * 0.03 + 7);
            const darkScale = dark ? 0.85 : 1;
            for (let l = 0; l < LAYERS.length; l++) {
                const layer = LAYERS[l], o = offsets[l];
                o.a -= (dt * layer.speedA * breeze * NW) / (GW * layer.spanA);
                o.b -= (dt * layer.speedB * breeze * NW) / (GW * layer.spanB);
                uOffA[l] = (((-o.a % NW) + NW) % NW) / NW;
                uOffB[l] = (((-o.b % NW) + NW) % NW) / NW;
                const swell = 0.85 + 0.15 * noise(seconds * 0.04 + l * 17);
                uThick[l] = layer.alpha * swell * darkScale;
                uThin[l] = layer.thin * darkScale;
            }
            const beamBreath = 0.85 + 0.15 * noise(seconds * 0.05 + 31);
            uThin[3] = dark ? 0.38 : 0.45;
            uThick[3] = darkScale * beamBreath;
            let grid: SceneCanvas | null = null;
            if (glGrid) {
                glGrid.uploadMasks(m);
                grid = glGrid.render(uOffA, uOffB, uThick, uThin);
            }
            if (!grid)
                grid = renderGrid2d(m);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
            context.globalCompositeOperation = "copy";
            context.globalAlpha = 1;
            context.imageSmoothingEnabled = true;
            context.imageSmoothingQuality = "high";
            context.drawImage(grid, frame.left, frame.top, frame.width, frame.height);
            context.globalCompositeOperation = "lighter";
            const moteGain = dark ? 0.7 : 1;
            if (moteSprite) {
                for (let i = 0; i < motes.length; i++) {
                    const mote = motes[i];
                    const speed = (6 + 10 * mote.z) * view;
                    const vx = noise(seconds * 0.07 + mote.ox) * speed - 3 * view;
                    const vy = noise(seconds * 0.06 + mote.oy) * speed * 0.7 + 1.2 * view;
                    mote.x += vx * dt;
                    mote.y += vy * dt;
                    if (mote.x < -20)
                        mote.x += width + 40;
                    else if (mote.x > width + 20)
                        mote.x -= width + 40;
                    if (mote.y > height * 0.86) {
                        mote.y = height * 0.04;
                        mote.fade = 0;
                    }
                    else if (mote.y < 0) {
                        mote.y = height * 0.84;
                        mote.fade = 0;
                    }
                    mote.fade = Math.min(1, mote.fade + dt / 1.5);
                    const gx = frame.u(mote.x) * GW, gy = frame.v(mote.y) * GH;
                    if (gx < 0 || gx >= GW || gy < 0 || gy >= GH)
                        continue;
                    const light = sample(m.volume, GW, GH, gx, gy) * (0.25 + 0.75 * density1At(gx, gy));
                    if (light < 0.02)
                        continue;
                    const tw = 0.55 + 0.45 * noise(seconds * mote.tw + mote.to);
                    const glint = Math.max(0, noise(seconds * 1.4 + mote.to * 1.7)) ** 4 * 2.6;
                    const s = (1.3 + 2 * mote.z) * mote.size * view;
                    context.globalAlpha = Math.min(1, light * (tw + glint) * 2.4 * moteGain * mote.fade);
                    context.drawImage(moteSprite, mote.x - s, mote.y - s, s * 2, s * 2);
                }
            }
            if (discSprite) {
                for (let i = 0; i < discs.length; i++) {
                    const d = discs[i];
                    d.x += (noise(seconds * 0.05 + d.ox) * 9 - 2) * view * dt;
                    d.y += (noise(seconds * 0.05 + d.oy) * 6 + 0.6) * view * dt;
                    if (d.x < -d.r * 2)
                        d.x += width + d.r * 4;
                    else if (d.x > width + d.r * 2)
                        d.x -= width + d.r * 4;
                    if (d.y > height * 0.8) {
                        d.y = height * 0.05;
                        d.fade = 0;
                    }
                    d.fade = Math.min(1, d.fade + dt / 2.5);
                    const gx = frame.u(d.x) * GW, gy = frame.v(d.y) * GH;
                    if (gx < 0 || gx >= GW || gy < 0 || gy >= GH)
                        continue;
                    const light = sample(m.volume, GW, GH, gx, gy);
                    if (light < 0.03)
                        continue;
                    context.globalAlpha = Math.min(1, light * d.alpha * moteGain * d.fade);
                    const r = d.r * view;
                    context.drawImage(discSprite, d.x - r, d.y - r, r * 2, r * 2);
                }
            }
            context.globalCompositeOperation = "source-over";
            context.globalAlpha = 1;
        },
    };
    return scene;
}
