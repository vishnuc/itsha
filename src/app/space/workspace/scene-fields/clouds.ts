import { fitCanvasBacking, imageWidth, imageHeight, closeSceneImage, sceneCanvas, type SceneCanvas, type SceneContext, type SceneImage } from "./runtime.ts";
import { preparation, releaseCanvases, type Preparation } from "./preparation.ts";
import { PHOTO_H, PHOTO_W, clamp01, loadImage, makeNoise, photoFrame, scenePhotoUrl, seededRandom, smoothstep, spriteCanvas, type LiveScene, type PhotoFrame } from "./kit.ts";
import { probeScenePhoto } from "./photo-probe.ts";
const FPS = 30;
type Rgb = readonly [
    number,
    number,
    number
];
const HORIZON = 0.67;
const DECK_V = 1;
const STRIPS = [
    { v0: 0.545, v1: 0.7, scale: 0.8, speed: 6, haze: 0.45 },
    { v0: 0.64, v1: 0.86, scale: 1.6, speed: 12, haze: 0.75 },
    { v0: 0.8, v1: 1.06, scale: 3, speed: 22, haze: 1 }
];
const SHEEN = 2.6;
const TOP_SPEED = 0.005, SPEED_V = 0.3;
const LIFE_MIN = 60, LIFE_SPAN = 40, FADE = 12;
const OVERLAP = 1.5;
const SPLIT_W = 380, SPLIT_H = 160;
const MIRROR = 360, EDGE = 240;
const SOFT = 0.35;
const GROWTH = 3;
type Group = {
    speed: number;
    stretch: number;
    random: () => number;
    starts: number[];
    lens: number[];
    firstIndex: number;
    x0: number;
    w: number;
    cutL: boolean;
    cutR: boolean;
    vis: number;
};
type Blob = {
    canvas: SceneCanvas | null;
    based: SceneCanvas | null;
    levels: SceneCanvas[];
    tex: WebGLTexture | null;
    basedTex: WebGLTexture | null;
    levelTexs: WebGLTexture[];
    halfU: number;
    halfV: number;
    x0: number;
    y0: number;
    w: number;
    h: number;
    rank: number;
    home: Int32Array;
    group: Group;
    seed: number;
};
type Sky = {
    bg: SceneCanvas | null;
    land: SceneCanvas | null;
    mask: SceneCanvas | null;
    bgTex: WebGLTexture | null;
    landTex: WebGLTexture | null;
    maskTex: WebGLTexture | null;
    crest: Int32Array;
    crestTop: number;
    landY0: number;
    landRows: number;
    rows: number;
    pw: number;
    ph: number;
    blobs: Blob[];
    groups: Group[];
};
type CloudsGl = {
    readonly canvas: SceneCanvas;
    readonly maxTexture: number;
    uploadRgba(data: Uint8Array, w: number, h: number, mip: boolean, premul: boolean): WebGLTexture | null;
    uploadLandTextures(shadowBytes: Uint8Array, sunBytes: Uint8Array, sheenBytes: Uint8Array, tw: number, th: number): void;
    deleteTexture(tex: WebGLTexture | null): void;
    begin(backingW: number, backingH: number, cssW: number, cssH: number): boolean;
    drawQuad(tex0: WebGLTexture, tex1: WebGLTexture | null, tex2: WebGLTexture | null, w0: number, w1: number, w2: number, x: number, y: number, w: number, h: number, sx0: number, sy0: number, sx1: number, sy1: number, lod0: number, lod1: number, lod2: number, blend: boolean): void;
    drawWash(x: number, y: number, w: number, h: number, top: Float32Array, bottom: Float32Array, spanTop: number, spanH: number): void;
    drawLandShade(x: number, y: number, w: number, h: number, maskTex: WebGLTexture | null, maskRect: Float32Array, stripY0: Float32Array, stripH: Float32Array, stripTw: Float32Array, stripOff: Float32Array, stripA: Float32Array, shadowRgb: Rgb, dimRgb: Rgb): void;
    drawLandLight(x: number, y: number, w: number, h: number, maskTex: WebGLTexture | null, maskRect: Float32Array, stripY0: Float32Array, stripH: Float32Array, stripTw: Float32Array, stripOff: Float32Array, stripSw: Float32Array, stripSheenOff: Float32Array, sunA: Float32Array, sheenA: Float32Array, sunRgb: Rgb, sheenRgb: Rgb): void;
    dispose(): void;
};
function createCloudsGl(target: SceneCanvas): CloudsGl | null {
    if (process.env.NODE_ENV !== "production" && (globalThis as {
        __itshaSceneForce2d?: boolean;
    }).__itshaSceneForce2d)
        return null;
    const canvas = sceneCanvas();
    canvas.width = canvas.height = 1;
    let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
    let gl2 = false;
    try {
        const attrs: WebGLContextAttributes = {
            alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
            preserveDrawingBuffer: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true,
        };
        if ("transferToImageBitmap" in canvas) {
            gl = canvas.getContext("webgl2", attrs);
            gl2 = !!gl;
            if (!gl)
                gl = canvas.getContext("webgl", attrs);
        }
        else {
            gl = canvas.getContext("webgl2", attrs);
            gl2 = !!gl;
            if (!gl)
                gl = canvas.getContext("webgl", attrs);
        }
    }
    catch {
        gl = null;
    }
    if (!gl) {
        releaseCanvases(canvas);
        return null;
    }
    const vertSrc = gl2
        ? `#version 300 es
in vec2 aPos;
uniform vec4 uRect;
uniform vec2 uCss;
out vec2 vUv;
void main() {
  vec2 p = uRect.xy + aPos * uRect.zw;
  gl_Position = vec4(p.x / uCss.x * 2.0 - 1.0, 1.0 - p.y / uCss.y * 2.0, 0.0, 1.0);
  vUv = aPos;
}`
        : `attribute vec2 aPos;
uniform vec4 uRect;
uniform vec2 uCss;
varying vec2 vUv;
void main() {
  vec2 p = uRect.xy + aPos * uRect.zw;
  gl_Position = vec4(p.x / uCss.x * 2.0 - 1.0, 1.0 - p.y / uCss.y * 2.0, 0.0, 1.0);
  vUv = aPos;
}`;
    const fragHeader = gl2
        ? `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 itshaOut;
#define texture2D texture
#define gl_FragColor itshaOut
vec4 sampleMip(sampler2D s, vec2 uv, float lod) { return textureLod(s, uv, lod); }
`
        : `precision highp float;
varying vec2 vUv;
vec4 sampleMip(sampler2D s, vec2 uv, float lod) { return texture2D(s, uv); }
`;
    const blobFrag = `${fragHeader}
uniform sampler2D uTex0;
uniform sampler2D uTex1;
uniform sampler2D uTex2;
uniform vec3 uWeights;
uniform vec4 uUvScale;
uniform vec3 uLod;
void main() {
  vec4 c = vec4(0.0);
  if (uWeights.x > 0.0) c += sampleMip(uTex0, vUv * uUvScale.xy, uLod.x) * uWeights.x;
  if (uWeights.y > 0.0) c += sampleMip(uTex1, vUv * uUvScale.zw, uLod.y) * uWeights.y;
  if (uWeights.z > 0.0) c += sampleMip(uTex2, vUv, uLod.z) * uWeights.z;
  gl_FragColor = min(vec4(1.0), c);
}`;
    const washFrag = `${fragHeader}
uniform vec4 uWashTop;
uniform vec4 uWashBottom;
uniform vec2 uWashSpan;
uniform vec2 uCanvasPx;
uniform vec2 uCss;
void main() {
  float y = (uCanvasPx.y - gl_FragCoord.y) * (uCss.y / uCanvasPx.y);
  float t = clamp((y - uWashSpan.x) / max(1e-6, uWashSpan.y), 0.0, 1.0);
  gl_FragColor = mix(uWashTop, uWashBottom, t);
}`;
    const shadeFrag = `${fragHeader}
uniform sampler2D uMask;
uniform sampler2D uShadowTex;
uniform float uHasMask;
uniform vec4 uMaskRect;
uniform vec4 uStripY0;
uniform vec4 uStripH;
uniform vec4 uStripTw;
uniform vec4 uStripOff;
uniform vec4 uStripA;
uniform vec3 uShadowRgb;
uniform vec3 uDimRgb;
uniform vec2 uCanvasPx;
uniform vec2 uCss;
void main() {
  vec2 p = vec2(gl_FragCoord.x, uCanvasPx.y - gl_FragCoord.y) * (uCss / uCanvasPx);
  float landA = 1.0;
  if (uHasMask > 0.5) {
    if (p.y < uMaskRect.y) landA = 0.0;
    else if (p.y < uMaskRect.y + uMaskRect.w) {
      vec2 muv = vec2((p.x - uMaskRect.x) / uMaskRect.z, (p.y - uMaskRect.y) / uMaskRect.w);
      if (muv.x >= 0.0 && muv.x <= 1.0) landA = 1.0 - texture2D(uMask, muv).a;
    }
  }
  float gain = landA * uStripH.w;
  if (gain <= 0.0) { gl_FragColor = vec4(0.0); return; }
  vec3 rgb = vec3(0.0);
  float a = 0.0;
  if (p.y >= uStripY0.x && p.y < uStripY0.x + uStripH.x) {
    float sa = texture2D(uShadowTex, vec2((p.x - uStripOff.x) / uStripTw.x, (p.y - uStripY0.x) / uStripH.x)).r * uStripA.x;
    rgb = uShadowRgb * sa + rgb * (1.0 - sa);
    a = sa + a * (1.0 - sa);
  }
  if (p.y >= uStripY0.y && p.y < uStripY0.y + uStripH.y) {
    float sa = texture2D(uShadowTex, vec2((p.x - uStripOff.y) / uStripTw.y, (p.y - uStripY0.y) / uStripH.y)).g * uStripA.y;
    rgb = uShadowRgb * sa + rgb * (1.0 - sa);
    a = sa + a * (1.0 - sa);
  }
  if (p.y >= uStripY0.z && p.y < uStripY0.z + uStripH.z) {
    float sa = texture2D(uShadowTex, vec2((p.x - uStripOff.z) / uStripTw.z, (p.y - uStripY0.z) / uStripH.z)).b * uStripA.z;
    rgb = uShadowRgb * sa + rgb * (1.0 - sa);
    a = sa + a * (1.0 - sa);
  }
  if (p.y >= uStripY0.w) {
    float da = uStripTw.w;
    rgb = uDimRgb * da + rgb * (1.0 - da);
    a = da + a * (1.0 - da);
  }
  gl_FragColor = vec4(rgb, a) * gain;
}`;
    const lightFrag = `${fragHeader}
uniform sampler2D uMask;
uniform sampler2D uSunTex;
uniform sampler2D uSheenTex;
uniform float uHasMask;
uniform vec4 uMaskRect;
uniform vec4 uStripY0;
uniform vec4 uStripH;
uniform vec4 uStripTw;
uniform vec4 uStripOff;
uniform vec4 uStripSw;
uniform vec4 uStripSheenOff;
uniform vec4 uSunA;
uniform vec4 uSheenA;
uniform vec3 uSunRgb;
uniform vec3 uSheenRgb;
uniform vec2 uCanvasPx;
uniform vec2 uCss;
void main() {
  vec2 p = vec2(gl_FragCoord.x, uCanvasPx.y - gl_FragCoord.y) * (uCss / uCanvasPx);
  float landA = 1.0;
  if (uHasMask > 0.5) {
    if (p.y < uMaskRect.y) landA = 0.0;
    else if (p.y < uMaskRect.y + uMaskRect.w) {
      vec2 muv = vec2((p.x - uMaskRect.x) / uMaskRect.z, (p.y - uMaskRect.y) / uMaskRect.w);
      if (muv.x >= 0.0 && muv.x <= 1.0) landA = 1.0 - texture2D(uMask, muv).a;
    }
  }
  float gain = landA * uStripH.w;
  if (gain <= 0.0) { gl_FragColor = vec4(0.0); return; }
  vec3 rgb = vec3(0.0);
  float a = 0.0;
  if (p.y >= uStripY0.x && p.y < uStripY0.x + uStripH.x) {
    float v = (p.y - uStripY0.x) / uStripH.x;
    float sa = texture2D(uSunTex, vec2((p.x - uStripOff.x) / uStripTw.x, v)).r * uSunA.x;
    rgb = uSunRgb * sa + rgb * (1.0 - sa); a = sa + a * (1.0 - sa);
    float sb = texture2D(uSheenTex, vec2((p.x - uStripSheenOff.x) / uStripSw.x, v)).r * uSheenA.x;
    rgb = uSheenRgb * sb + rgb * (1.0 - sb); a = sb + a * (1.0 - sb);
  }
  if (p.y >= uStripY0.y && p.y < uStripY0.y + uStripH.y) {
    float v = (p.y - uStripY0.y) / uStripH.y;
    float sa = texture2D(uSunTex, vec2((p.x - uStripOff.y) / uStripTw.y, v)).g * uSunA.y;
    rgb = uSunRgb * sa + rgb * (1.0 - sa); a = sa + a * (1.0 - sa);
    float sb = texture2D(uSheenTex, vec2((p.x - uStripSheenOff.y) / uStripSw.y, v)).g * uSheenA.y;
    rgb = uSheenRgb * sb + rgb * (1.0 - sb); a = sb + a * (1.0 - sb);
  }
  if (p.y >= uStripY0.z && p.y < uStripY0.z + uStripH.z) {
    float v = (p.y - uStripY0.z) / uStripH.z;
    float sa = texture2D(uSunTex, vec2((p.x - uStripOff.z) / uStripTw.z, v)).b * uSunA.z;
    rgb = uSunRgb * sa + rgb * (1.0 - sa); a = sa + a * (1.0 - sa);
    float sb = texture2D(uSheenTex, vec2((p.x - uStripSheenOff.z) / uStripSw.z, v)).b * uSheenA.z;
    rgb = uSheenRgb * sb + rgb * (1.0 - sb); a = sb + a * (1.0 - sb);
  }
  gl_FragColor = vec4(rgb, a) * gain;
}`;
    const link = (fsSrc: string) => {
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
        const vs = compile(gl!.VERTEX_SHADER, vertSrc);
        const fs = compile(gl!.FRAGMENT_SHADER, fsSrc);
        const prog = vs && fs ? gl!.createProgram() : null;
        if (!vs || !fs || !prog) {
            if (vs)
                gl!.deleteShader(vs);
            if (fs)
                gl!.deleteShader(fs);
            return null;
        }
        gl!.attachShader(prog, vs);
        gl!.attachShader(prog, fs);
        gl!.bindAttribLocation(prog, 0, "aPos");
        gl!.linkProgram(prog);
        gl!.deleteShader(vs);
        gl!.deleteShader(fs);
        if (!gl!.getProgramParameter(prog, gl!.LINK_STATUS)) {
            gl!.deleteProgram(prog);
            return null;
        }
        return prog;
    };
    const blobProg = link(blobFrag);
    const washProg = link(washFrag);
    const shadeProg = link(shadeFrag);
    const lightProg = link(lightFrag);
    const buf = gl.createBuffer();
    const blankTex = gl.createTexture();
    const shadowTex = gl.createTexture();
    const sunTex = gl.createTexture();
    const sheenTex = gl.createTexture();
    if (!blobProg || !washProg || !shadeProg || !lightProg || !buf || !blankTex || !shadowTex || !sunTex || !sheenTex) {
        if (blobProg)
            gl.deleteProgram(blobProg);
        if (washProg)
            gl.deleteProgram(washProg);
        if (shadeProg)
            gl.deleteProgram(shadeProg);
        if (lightProg)
            gl.deleteProgram(lightProg);
        if (buf)
            gl.deleteBuffer(buf);
        if (blankTex)
            gl.deleteTexture(blankTex);
        if (shadowTex)
            gl.deleteTexture(shadowTex);
        if (sunTex)
            gl.deleteTexture(sunTex);
        if (sheenTex)
            gl.deleteTexture(sheenTex);
        releaseCanvases(canvas);
        return null;
    }
    const maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, blankTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const loc = (p: WebGLProgram, n: string) => gl!.getUniformLocation(p, n);
    gl.useProgram(blobProg);
    gl.uniform1i(loc(blobProg, "uTex0"), 0);
    gl.uniform1i(loc(blobProg, "uTex1"), 1);
    gl.uniform1i(loc(blobProg, "uTex2"), 2);
    const bLoc = {
        rect: loc(blobProg, "uRect"), css: loc(blobProg, "uCss"),
        weights: loc(blobProg, "uWeights"), uvScale: loc(blobProg, "uUvScale"), lod: loc(blobProg, "uLod"),
    };
    gl.useProgram(washProg);
    const wLoc = {
        rect: loc(washProg, "uRect"), css: loc(washProg, "uCss"), canvasPx: loc(washProg, "uCanvasPx"),
        top: loc(washProg, "uWashTop"), bottom: loc(washProg, "uWashBottom"), span: loc(washProg, "uWashSpan"),
    };
    gl.useProgram(shadeProg);
    gl.uniform1i(loc(shadeProg, "uMask"), 0);
    gl.uniform1i(loc(shadeProg, "uShadowTex"), 1);
    const sLoc = {
        rect: loc(shadeProg, "uRect"), css: loc(shadeProg, "uCss"), canvasPx: loc(shadeProg, "uCanvasPx"),
        hasMask: loc(shadeProg, "uHasMask"), maskRect: loc(shadeProg, "uMaskRect"),
        y0: loc(shadeProg, "uStripY0"), h: loc(shadeProg, "uStripH"), tw: loc(shadeProg, "uStripTw"),
        off: loc(shadeProg, "uStripOff"), a: loc(shadeProg, "uStripA"),
        shadowRgb: loc(shadeProg, "uShadowRgb"), dimRgb: loc(shadeProg, "uDimRgb"),
    };
    gl.useProgram(lightProg);
    gl.uniform1i(loc(lightProg, "uMask"), 0);
    gl.uniform1i(loc(lightProg, "uSunTex"), 1);
    gl.uniform1i(loc(lightProg, "uSheenTex"), 2);
    const lLoc = {
        rect: loc(lightProg, "uRect"), css: loc(lightProg, "uCss"), canvasPx: loc(lightProg, "uCanvasPx"),
        hasMask: loc(lightProg, "uHasMask"), maskRect: loc(lightProg, "uMaskRect"),
        y0: loc(lightProg, "uStripY0"), h: loc(lightProg, "uStripH"), tw: loc(lightProg, "uStripTw"),
        off: loc(lightProg, "uStripOff"), sw: loc(lightProg, "uStripSw"), sheenOff: loc(lightProg, "uStripSheenOff"),
        sunA: loc(lightProg, "uSunA"), sheenA: loc(lightProg, "uSheenA"),
        sunRgb: loc(lightProg, "uSunRgb"), sheenRgb: loc(lightProg, "uSheenRgb"),
    };
    let lost = false, disposed = false, activeProg: WebGLProgram | null = null;
    let curCssW = 1, curCssH = 1, curBackW = 1, curBackH = 1, landAllocated = false;
    let bound0: WebGLTexture | null = null, bound1: WebGLTexture | null = null, bound2: WebGLTexture | null = null;
    let blendMode = -1;
    const onLost = (e: Event) => { e.preventDefault(); lost = true; target.dispatchEvent(new Event("live-scene-contextlost")); };
    canvas.addEventListener("webglcontextlost", onLost);
    const setBlend = (mode: number) => {
        if (blendMode === mode)
            return;
        blendMode = mode;
        if (mode === 0) {
            gl!.disable(gl!.BLEND);
            return;
        }
        gl!.enable(gl!.BLEND);
        if (mode === 1)
            gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
        else if (mode === 2)
            gl!.blendFuncSeparate(gl!.DST_ALPHA, gl!.ONE_MINUS_SRC_ALPHA, gl!.ZERO, gl!.ONE);
        else
            gl!.blendFunc(gl!.ONE, gl!.ONE);
    };
    const bindUnit = (unit: number, tex: WebGLTexture) => {
        if (unit === 0) {
            if (bound0 === tex)
                return;
            bound0 = tex;
        }
        else if (unit === 1) {
            if (bound1 === tex)
                return;
            bound1 = tex;
        }
        else {
            if (bound2 === tex)
                return;
            bound2 = tex;
        }
        gl!.activeTexture(gl!.TEXTURE0 + unit);
        gl!.bindTexture(gl!.TEXTURE_2D, tex);
    };
    return {
        canvas,
        maxTexture,
        uploadRgba(data, w, h, mip, premul) {
            if (lost || disposed || w > maxTexture || h > maxTexture)
                return null;
            const tex = gl!.createTexture();
            if (!tex)
                return null;
            let bytes = data;
            if (premul) {
                const out = new Uint8Array(data.length);
                for (let i = 0; i < data.length; i += 4) {
                    const a = data[i + 3];
                    if (a === 255) {
                        out[i] = data[i];
                        out[i + 1] = data[i + 1];
                        out[i + 2] = data[i + 2];
                        out[i + 3] = 255;
                    }
                    else if (a > 0) {
                        out[i] = ((data[i] * a + 127) / 255) | 0;
                        out[i + 1] = ((data[i + 1] * a + 127) / 255) | 0;
                        out[i + 2] = ((data[i + 2] * a + 127) / 255) | 0;
                        out[i + 3] = a;
                    }
                }
                bytes = out;
            }
            bound0 = tex;
            gl!.activeTexture(gl!.TEXTURE0);
            gl!.bindTexture(gl!.TEXTURE_2D, tex);
            gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, w, h, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, bytes);
            gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.CLAMP_TO_EDGE);
            gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
            gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
            if (mip && gl2) {
                gl!.generateMipmap(gl!.TEXTURE_2D);
                gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR);
            }
            else {
                gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
            }
            return tex;
        },
        uploadLandTextures(shadowBytes, sunBytes, sheenBytes, tw, th) {
            if (lost || disposed)
                return;
            const up = (tex: WebGLTexture, bytes: Uint8Array) => {
                bound0 = tex;
                gl!.activeTexture(gl!.TEXTURE0);
                gl!.bindTexture(gl!.TEXTURE_2D, tex);
                if (!landAllocated) {
                    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, tw, th, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, bytes);
                    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.REPEAT);
                    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.CLAMP_TO_EDGE);
                    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
                    gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MAG_FILTER, gl!.LINEAR);
                }
                else {
                    gl!.texSubImage2D(gl!.TEXTURE_2D, 0, 0, 0, tw, th, gl!.RGBA, gl!.UNSIGNED_BYTE, bytes);
                }
            };
            up(shadowTex, shadowBytes);
            up(sunTex, sunBytes);
            up(sheenTex, sheenBytes);
            landAllocated = true;
        },
        deleteTexture(tex) {
            if (!tex || lost || disposed)
                return;
            if (bound0 === tex)
                bound0 = null;
            if (bound1 === tex)
                bound1 = null;
            if (bound2 === tex)
                bound2 = null;
            gl!.deleteTexture(tex);
        },
        begin(backingW, backingH, cssW, cssH) {
            if (lost || disposed)
                return false;
            fitCanvasBacking(canvas, Math.max(1, backingW), Math.max(1, backingH));
            if (curBackW !== canvas.width || curBackH !== canvas.height) {
                curBackW = canvas.width;
                curBackH = canvas.height;
                gl!.viewport(0, 0, curBackW, curBackH);
            }
            curCssW = cssW;
            curCssH = cssH;
            activeProg = null;
            gl!.clearColor(0, 0, 0, 0);
            gl!.clear(gl!.COLOR_BUFFER_BIT);
            return true;
        },
        drawQuad(tex0, tex1, tex2, w0, w1, w2, x, y, w, h, sx0, sy0, sx1, sy1, lod0, lod1, lod2, blend) {
            if (activeProg !== blobProg) {
                activeProg = blobProg;
                gl!.useProgram(blobProg);
                gl!.uniform2f(bLoc.css, curCssW, curCssH);
            }
            setBlend(blend ? 1 : 0);
            bindUnit(0, tex0);
            bindUnit(1, tex1 ?? blankTex);
            bindUnit(2, tex2 ?? blankTex);
            gl!.uniform4f(bLoc.rect, x, y, w, h);
            gl!.uniform3f(bLoc.weights, w0, w1, w2);
            gl!.uniform4f(bLoc.uvScale, sx0, sy0, sx1, sy1);
            gl!.uniform3f(bLoc.lod, lod0, lod1, lod2);
            gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
        },
        drawWash(x, y, w, h, top, bottom, spanTop, spanH) {
            activeProg = washProg;
            gl!.useProgram(washProg);
            setBlend(2);
            gl!.uniform4f(wLoc.rect, x, y, w, h);
            gl!.uniform2f(wLoc.css, curCssW, curCssH);
            gl!.uniform2f(wLoc.canvasPx, curBackW, curBackH);
            gl!.uniform4fv(wLoc.top, top);
            gl!.uniform4fv(wLoc.bottom, bottom);
            gl!.uniform2f(wLoc.span, spanTop, spanH);
            gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
        },
        drawLandShade(x, y, w, h, maskTex, maskRect, stripY0, stripH, stripTw, stripOff, stripA, shadowRgb, dimRgb) {
            if (!landAllocated)
                return;
            activeProg = shadeProg;
            gl!.useProgram(shadeProg);
            setBlend(1);
            bindUnit(0, maskTex ?? blankTex);
            bindUnit(1, shadowTex);
            gl!.uniform4f(sLoc.rect, x, y, w, h);
            gl!.uniform2f(sLoc.css, curCssW, curCssH);
            gl!.uniform2f(sLoc.canvasPx, curBackW, curBackH);
            gl!.uniform1f(sLoc.hasMask, maskTex ? 1 : 0);
            gl!.uniform4fv(sLoc.maskRect, maskRect);
            gl!.uniform4fv(sLoc.y0, stripY0);
            gl!.uniform4fv(sLoc.h, stripH);
            gl!.uniform4fv(sLoc.tw, stripTw);
            gl!.uniform4fv(sLoc.off, stripOff);
            gl!.uniform4fv(sLoc.a, stripA);
            gl!.uniform3f(sLoc.shadowRgb, shadowRgb[0] / 255, shadowRgb[1] / 255, shadowRgb[2] / 255);
            gl!.uniform3f(sLoc.dimRgb, dimRgb[0] / 255, dimRgb[1] / 255, dimRgb[2] / 255);
            gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
        },
        drawLandLight(x, y, w, h, maskTex, maskRect, stripY0, stripH, stripTw, stripOff, stripSw, stripSheenOff, sunA, sheenA, sunRgb, sheenRgb) {
            if (!landAllocated)
                return;
            activeProg = lightProg;
            gl!.useProgram(lightProg);
            setBlend(3);
            bindUnit(0, maskTex ?? blankTex);
            bindUnit(1, sunTex);
            bindUnit(2, sheenTex);
            gl!.uniform4f(lLoc.rect, x, y, w, h);
            gl!.uniform2f(lLoc.css, curCssW, curCssH);
            gl!.uniform2f(lLoc.canvasPx, curBackW, curBackH);
            gl!.uniform1f(lLoc.hasMask, maskTex ? 1 : 0);
            gl!.uniform4fv(lLoc.maskRect, maskRect);
            gl!.uniform4fv(lLoc.y0, stripY0);
            gl!.uniform4fv(lLoc.h, stripH);
            gl!.uniform4fv(lLoc.tw, stripTw);
            gl!.uniform4fv(lLoc.off, stripOff);
            gl!.uniform4fv(lLoc.sw, stripSw);
            gl!.uniform4fv(lLoc.sheenOff, stripSheenOff);
            gl!.uniform4fv(lLoc.sunA, sunA);
            gl!.uniform4fv(lLoc.sheenA, sheenA);
            gl!.uniform3f(lLoc.sunRgb, sunRgb[0] / 255, sunRgb[1] / 255, sunRgb[2] / 255);
            gl!.uniform3f(lLoc.sheenRgb, sheenRgb[0] / 255, sheenRgb[1] / 255, sheenRgb[2] / 255);
            gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, 4);
        },
        dispose() {
            if (disposed)
                return;
            disposed = true;
            canvas.removeEventListener("webglcontextlost", onLost);
            try {
                if (!lost) {
                    gl!.deleteProgram(blobProg);
                    gl!.deleteProgram(washProg);
                    gl!.deleteProgram(shadeProg);
                    gl!.deleteProgram(lightProg);
                    gl!.deleteBuffer(buf);
                    gl!.deleteTexture(blankTex);
                    gl!.deleteTexture(shadowTex);
                    gl!.deleteTexture(sunTex);
                    gl!.deleteTexture(sheenTex);
                }
                gl!.getExtension("WEBGL_lose_context")?.loseContext();
            }
            catch { }
            releaseCanvases(canvas);
        },
    };
}
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
async function boxBlur(job: Preparation, f: Float32Array, w: number, h: number, r: number, tmp: Float32Array) {
    const n = 2 * r + 1;
    for (let y = 0; y < h; y++) {
        if (!(y % 8) && job.due())
            await job.checkpoint();
        const row = y * w;
        let s = 0;
        for (let k = -r; k <= r; k++)
            s += f[row + Math.min(w - 1, Math.max(0, k))];
        for (let x = 0; x < w; x++) {
            tmp[row + x] = s / n;
            s += f[row + Math.min(w - 1, x + r + 1)] - f[row + Math.max(0, x - r)];
        }
    }
    for (let x = 0; x < w; x++) {
        if (!(x % 8) && job.due())
            await job.checkpoint();
        let s = 0;
        for (let k = -r; k <= r; k++)
            s += tmp[Math.min(h - 1, Math.max(0, k)) * w + x];
        for (let y = 0; y < h; y++) {
            if (!(y % 8) && job.due())
                await job.checkpoint();
            f[y * w + x] = s / n;
            s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
        }
    }
}
async function pushPull(job: Preparation, rgb: Float32Array[], known: Float32Array, w: number, h: number) {
    type Level = {
        w: number;
        h: number;
        c: Float32Array[];
        k: Float32Array;
    };
    const levels: Level[] = [{ w, h, c: rgb.map(p => {
                const q = new Float32Array(w * h);
                for (let i = 0; i < q.length; i++)
                    q[i] = p[i] * known[i];
                return q;
            }), k: known }];
    while (levels[levels.length - 1].w > 1 || levels[levels.length - 1].h > 1) {
        const L = levels[levels.length - 1], w2 = Math.ceil(L.w / 2), h2 = Math.ceil(L.h / 2);
        const c = [new Float32Array(w2 * h2), new Float32Array(w2 * h2), new Float32Array(w2 * h2)], k = new Float32Array(w2 * h2);
        for (let y = 0; y < h2; y++)
            for (let x = 0; x < w2; x++) {
                if (!x && !(y % 8) && job.due())
                    await job.checkpoint();
                let sk = 0, s0 = 0, s1 = 0, s2 = 0;
                for (let dy = 0; dy < 2; dy++)
                    for (let dx = 0; dx < 2; dx++) {
                        const yy = 2 * y + dy, xx = 2 * x + dx;
                        if (yy >= L.h || xx >= L.w)
                            continue;
                        const i = yy * L.w + xx;
                        sk += L.k[i];
                        s0 += L.c[0][i];
                        s1 += L.c[1][i];
                        s2 += L.c[2][i];
                    }
                const o = y * w2 + x, kk = Math.min(1, sk), norm = sk > 0 ? kk / sk : 0;
                k[o] = kk;
                c[0][o] = s0 * norm;
                c[1][o] = s1 * norm;
                c[2][o] = s2 * norm;
            }
        levels.push({ w: w2, h: h2, c, k });
    }
    let top = levels[levels.length - 1];
    let col = top.c.map(p => p.map((v, i) => (top.k[i] > 0 ? v / top.k[i] : 0)));
    for (let l = levels.length - 2; l >= 0; l--) {
        const L = levels[l], C = levels[l + 1];
        const next = [new Float32Array(L.w * L.h), new Float32Array(L.w * L.h), new Float32Array(L.w * L.h)];
        for (let y = 0; y < L.h; y++) {
            if (!(y % 8) && job.due())
                await job.checkpoint();
            const fy = Math.min(C.h - 1, Math.max(0, (y + 0.5) / 2 - 0.5)), y0 = Math.floor(fy), y1 = Math.min(C.h - 1, y0 + 1), ty = fy - y0;
            for (let x = 0; x < L.w; x++) {
                const fx = Math.min(C.w - 1, Math.max(0, (x + 0.5) / 2 - 0.5)), x0 = Math.floor(fx), x1 = Math.min(C.w - 1, x0 + 1), tx = fx - x0;
                const i = y * L.w + x, k = L.k[i];
                for (let ch = 0; ch < 3; ch++) {
                    const p = col[ch];
                    const up = (p[y0 * C.w + x0] * (1 - tx) + p[y0 * C.w + x1] * tx) * (1 - ty) + (p[y1 * C.w + x0] * (1 - tx) + p[y1 * C.w + x1] * tx) * ty;
                    next[ch][i] = (k > 0 ? L.c[ch][i] : 0) + up * (1 - k);
                }
            }
        }
        col = next;
        levels.pop();
    }
    return col;
}
async function smoothPlate(job: Preparation, src: Float32Array[], known: Float32Array, w: number, h: number) {
    const w2 = Math.ceil(w / 2), h2 = Math.ceil(h / 2), n2 = w2 * h2;
    const k2 = new Float32Array(n2), c2 = [new Float32Array(n2), new Float32Array(n2), new Float32Array(n2)];
    for (let y = 0; y < h2; y++)
        for (let x = 0; x < w2; x++) {
            if (!x && !(y % 8) && job.due())
                await job.checkpoint();
            let sk = 0, s0 = 0, s1 = 0, s2 = 0, m = 0;
            for (let dy = 0; dy < 2; dy++)
                for (let dx = 0; dx < 2; dx++) {
                    const yy = 2 * y + dy, xx = 2 * x + dx;
                    if (yy >= h || xx >= w)
                        continue;
                    const i = yy * w + xx, k = known[i];
                    sk += k;
                    s0 += src[0][i] * k;
                    s1 += src[1][i] * k;
                    s2 += src[2][i] * k;
                    m++;
                }
            const o = y * w2 + x;
            k2[o] = sk / m;
            if (sk > 0) {
                c2[0][o] = s0 / sk;
                c2[1][o] = s1 / sk;
                c2[2][o] = s2 / sk;
            }
        }
    const filled = c2.map(p => Float32Array.from(p)), t2 = new Float32Array(n2);
    let pp: Float32Array[] | null = null;
    for (let y = 0; y < h2; y++) {
        if (!(y % 8) && job.due())
            await job.checkpoint();
        const row = y * w2;
        let prev = -1;
        for (let x = 0; x <= w2; x++) {
            if (x < w2 && k2[row + x] < 0.5)
                continue;
            if (x === w2 && prev < 0) {
                pp ??= await pushPull(job, c2, k2, w2, h2);
                for (let ch = 0; ch < 3; ch++)
                    filled[ch].set(pp[ch].subarray(row, row + w2), row);
                break;
            }
            for (let ch = 0; ch < 3; ch++) {
                const f = filled[ch], a = prev < 0 ? f[row + x] : f[row + prev], b = x === w2 ? a : f[row + x];
                for (let k = prev + 1; k < x; k++)
                    f[row + k] = prev < 0 ? b : a + ((b - a) * (k - prev)) / (x - prev);
            }
            prev = x;
        }
    }
    for (const p of filled)
        for (let k = 0; k < 3; k++)
            await boxBlur(job, p, w2, h2, 11, t2);
    const result: Float32Array[] = [];
    for (const p of filled) {
        const q = new Float32Array(w * h);
        for (let y = 0; y < h; y++) {
            if (!(y % 8) && job.due())
                await job.checkpoint();
            const fy = Math.min(h2 - 1, Math.max(0, (y + 0.5) / 2 - 0.5)), y0 = Math.floor(fy), y1 = Math.min(h2 - 1, y0 + 1), ty = fy - y0;
            for (let x = 0; x < w; x++) {
                const fx = Math.min(w2 - 1, Math.max(0, (x + 0.5) / 2 - 0.5)), x0 = Math.floor(fx), x1 = Math.min(w2 - 1, x0 + 1), tx = fx - x0;
                q[y * w + x] = (p[y0 * w2 + x0] * (1 - tx) + p[y0 * w2 + x1] * tx) * (1 - ty) + (p[y1 * w2 + x0] * (1 - tx) + p[y1 * w2 + x1] * tx) * ty;
            }
        }
        result.push(q);
    }
    return result;
}
async function landCrest(job: Preparation, image: SceneImage, pw: number, ph: number) {
    const { context } = spriteCanvas(pw, ph, 1);
    if (!context)
        return null;
    context.drawImage(image, 0, 0, pw, ph);
    let d: Uint8ClampedArray;
    try {
        d = context.getImageData(0, 0, pw, ph).data;
    }
    catch {
        return null;
    }
    finally {
        releaseCanvases(context.canvas);
    }
    const crest = new Int32Array(pw).fill(ph);
    for (let x = 0; x < pw; x++) {
        if (!(x % 8) && job.due())
            await job.checkpoint();
        let run = 0;
        for (let y = 0; y < ph; y++) {
            const o = (y * pw + x) * 4, r = d[o], g = d[o + 1], b = d[o + 2];
            run = g > b + 12 && g > r ? run + 1 : 0;
            if (run >= 4) {
                crest[x] = y - 3;
                break;
            }
        }
    }
    return crest;
}
async function landEdge(job: Preparation, P: Float32Array[], D: Float32Array[], crest: Int32Array, pw: number, rows: number) {
    const n = pw * rows, landA = new Float32Array(n), sky = new Float32Array(n), land = new Uint8ClampedArray(n * 4);
    const mid = (src: Float32Array[], ch: number, x: number, c: number) => {
        const v = [c - 6, c - 5, c - 4, c - 3].map(y => src[ch][Math.max(0, y) * pw + x]).sort((a, b) => a - b);
        return (v[1] + v[2]) / 2;
    };
    const sP = [0, 0, 0], sD = [0, 0, 0], g = [0, 0, 0];
    for (let x = 0; x < pw; x++) {
        if (!(x % 8) && job.due())
            await job.checkpoint();
        const c = crest[x];
        if (c + 6 >= rows) {
            for (let y = 0; y < rows; y++)
                sky[y * pw + x] = 1;
            continue;
        }
        for (let ch = 0; ch < 3; ch++) {
            sP[ch] = mid(P, ch, x, c);
            sD[ch] = mid(D, ch, x, c);
            g[ch] = (D[ch][(c + 3) * pw + x] + D[ch][(c + 4) * pw + x] + D[ch][(c + 5) * pw + x]) / 3;
        }
        const dd = (g[0] - sD[0]) ** 2 + (g[1] - sD[1]) ** 2 + (g[2] - sD[2]) ** 2;
        const end = c + 2;
        let a = 0;
        for (let y = 0; y < rows; y++) {
            const i = y * pw + x, o = i * 4;
            if (y < c - 2) {
                sky[i] = 1;
                continue;
            }
            if (y > end) {
                landA[i] = 1;
                land[o] = P[0][i] * 255;
                land[o + 1] = P[1][i] * 255;
                land[o + 2] = P[2][i] * 255;
                land[o + 3] = 255;
                continue;
            }
            sky[i] = 1;
            if (dd > 0.002) {
                const proj = ((D[0][i] - sD[0]) * (g[0] - sD[0]) + (D[1][i] - sD[1]) * (g[1] - sD[1]) + (D[2][i] - sD[2]) * (g[2] - sD[2])) / dd;
                a = Math.max(a, clamp01((proj - 0.06) / 0.74));
            }
            if (a <= 0)
                continue;
            landA[i] = a;
            for (let ch = 0; ch < 3; ch++)
                land[o + ch] = clamp01(a >= 0.999 ? P[ch][i] : (P[ch][i] - (1 - a) * sP[ch]) / a) * 255;
            land[o + 3] = a * 255;
            for (let ch = 0; ch < 3; ch++) {
                P[ch][i] = sP[ch];
                if (D !== P)
                    D[ch][i] = sD[ch];
            }
        }
    }
    return { landA, sky, land };
}
async function planes(job: Preparation, image: SceneImage, pw: number, ph: number, rows: number) {
    const { canvas, context } = spriteCanvas(pw, ph, 1);
    if (!context)
        return null;
    context.drawImage(image, 0, 0, pw, ph);
    void canvas;
    let data: Uint8ClampedArray;
    try {
        data = context.getImageData(0, 0, pw, rows).data;
    }
    catch {
        return null;
    }
    finally {
        releaseCanvases(context.canvas);
    }
    const n = pw * rows, r = new Float32Array(n), g = new Float32Array(n), b = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        if (!(i % 16384) && job.due())
            await job.checkpoint();
        r[i] = data[i * 4] / 255;
        g[i] = data[i * 4 + 1] / 255;
        b[i] = data[i * 4 + 2] / 255;
    }
    return [r, g, b];
}
async function separate(job: Preparation, image: SceneImage, day: SceneImage, dark: boolean, glClouds: CloudsGl | null): Promise<Sky | null> {
    const pw = imageWidth(image) || PHOTO_W, ph = imageHeight(image) || PHOTO_H;
    const crest = await landCrest(job, day, pw, ph);
    if (!crest)
        return null;
    let low = 0;
    for (let x = 0; x < pw; x++)
        low = Math.max(low, crest[x]);
    const rows = Math.min(ph, low + 8), n = pw * rows;
    await job.checkpoint();
    const P = await planes(job, image, pw, ph, rows), D = dark ? await planes(job, day, pw, ph, rows) : P;
    if (!P || !D)
        return null;
    await job.checkpoint();
    const { landA, sky, land } = await landEdge(job, P, D, crest, pw, rows);
    const tmp = new Float32Array(n);
    const dilate = async (src: Float32Array, r: number) => { const m = Float32Array.from(src); await boxBlur(job, m, pw, rows, r, tmp); return m; };
    const fit = async (src: Float32Array[]) => {
        const s: Float32Array[] = [];
        for (const p of src) {
            const q = Float32Array.from(p);
            await boxBlur(job, q, pw, rows, 1, tmp);
            s.push(q);
        }
        const known = new Float32Array(n), a = new Float32Array(n);
        for (let i = 0; i < n; i++)
            known[i] = sky[i] >= 1 ? 1 : 0;
        let plate = src;
        for (let round = 0; round < 3; round++) {
            plate = await smoothPlate(job, src, known, pw, rows);
            await job.checkpoint();
            for (let i = 0; i < n; i++) {
                if (!(i % 16384) && job.due())
                    await job.checkpoint();
                a[i] = 0;
                if (sky[i] < 1)
                    continue;
                const x0 = -plate[0][i], x1 = -plate[1][i], x2 = -plate[2][i];
                const d0 = s[0][i] + x0, d1 = s[1][i] + x1, d2 = s[2][i] + x2;
                const sx = x0 + x1 + x2, det = 3 * (x0 * x0 + x1 * x1 + x2 * x2) - sx * sx;
                if (det < 0.004)
                    continue;
                const u = (3 * (x0 * d0 + x1 * d1 + x2 * d2) - sx * (d0 + d1 + d2)) / det;
                let m = 0;
                for (let ch = 0; ch < 3; ch++) {
                    const p = src[ch][i], b = plate[ch][i];
                    if (p > b)
                        m = Math.max(m, (p - b) / Math.max(1 - b, 0.02));
                }
                let v = Math.max(u, m > 0.06 ? m : 0);
                const gr = plate[1][i] - plate[0][i];
                if (u > 0.1 && gr > 0.08)
                    v = Math.max(v, 1 - (s[1][i] - s[0][i] + 0.01) / gr);
                a[i] = v > 0.03 ? Math.min(1, v) : 0;
            }
            if (round < 2) {
                const m = await dilate(a.map(v => (v > 0.1 ? 1 : 0)), 4);
                for (let i = 0; i < n; i++)
                    known[i] = sky[i] >= 1 && m[i] < 1e-4 ? 1 : 0;
            }
        }
        return { plate, a };
    };
    await job.checkpoint();
    const dayFit = await fit(D), alphaD = dayFit.a;
    await job.checkpoint();
    const near4 = await dilate(alphaD.map(v => (v > 0.06 ? 1 : 0)), 4);
    const star = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
    const Pc = dark ? P.map(p => Float32Array.from(p)) : P;
    if (dark) {
        const blur: Float32Array[] = [];
        for (const p of P) {
            const b = Float32Array.from(p);
            await boxBlur(job, b, pw, rows, 3, tmp);
            blur.push(b);
        }
        const pick = new Float32Array(n);
        for (let i = 0; i < n; i++) {
            if (!(i % 16384) && job.due())
                await job.checkpoint();
            const hp = 0.3 * (P[0][i] - blur[0][i]) + 0.59 * (P[1][i] - blur[1][i]) + 0.11 * (P[2][i] - blur[2][i]);
            const lum = 0.3 * blur[0][i] + 0.59 * blur[1][i] + 0.11 * blur[2][i];
            pick[i] = hp > 0.03 && lum < 0.33 && near4[i] < 1e-4 && sky[i] >= 1 ? 1 : 0;
        }
        await boxBlur(job, pick, pw, rows, 1, tmp);
        for (let i = 0; i < n; i++) {
            if (!(i % 16384) && job.due())
                await job.checkpoint();
            if (pick[i] < 1e-4)
                continue;
            for (let ch = 0; ch < 3; ch++) {
                const s = Math.max(0, P[ch][i] - blur[ch][i]);
                star[ch][i] = s;
                Pc[ch][i] = P[ch][i] - s;
            }
        }
    }
    if (dark)
        dayFit.plate.length = 0;
    const nightFit = dark ? await fit(Pc) : dayFit;
    const plate = nightFit.plate;
    const alpha = dark ? nightFit.a.map((v, i) => Math.max(v, alphaD[i])) : alphaD;
    await job.checkpoint();
    const hw = pw >> 1, hh = rows >> 1, hn = hw * hh;
    const ha = new Float32Array(hn);
    for (let y = 0; y < hh; y++)
        for (let x = 0; x < hw; x++) {
            if (!x && !(y % 8) && job.due())
                await job.checkpoint();
            const i = 2 * y * pw + 2 * x;
            ha[y * hw + x] = Math.max(alphaD[i], alphaD[i + 1], alphaD[i + pw], alphaD[i + pw + 1]);
        }
    const label = new Int32Array(hn), mark = new Int32Array(hn), stack: number[] = [];
    let ids = 0, tag = 0;
    const parts = async (pool: number[], t: number) => {
        const out: number[][] = [], me = ++tag;
        for (const p of pool)
            mark[p] = me;
        for (const s of pool) {
            if (mark[s] !== me || ha[s] <= t)
                continue;
            const members: number[] = [];
            mark[s] = -me;
            stack.push(s);
            while (stack.length) {
                if (!(members.length % 2048) && job.due())
                    await job.checkpoint();
                const p = stack.pop() as number;
                members.push(p);
                const px = p % hw, py = (p - px) / hw;
                for (let dy = -1; dy <= 1; dy++)
                    for (let dx = -1; dx <= 1; dx++) {
                        const qx = px + dx, qy = py + dy;
                        if (qx < 0 || qy < 0 || qx >= hw || qy >= hh)
                            continue;
                        const q = qy * hw + qx;
                        if (mark[q] === me && ha[q] > t) {
                            mark[q] = -me;
                            stack.push(q);
                        }
                    }
            }
            out.push(members);
        }
        return out;
    };
    const pool: number[] = [];
    for (let i = 0; i < hn; i++)
        if (ha[i] > 0.45)
            pool.push(i);
    const todo: [
        number[],
        number,
        number
    ][] = (await parts(pool, 0.45)).map((m, g) => [m, 0.45, g]);
    const groupOf: number[] = [-1];
    while (todo.length) {
        const [m, t, g] = todo.pop() as [
            number[],
            number,
            number
        ];
        if (m.length < 12)
            continue;
        let mx0 = hw, mx1 = -1, my0 = hh, my1 = -1;
        for (const p of m) {
            const x = p % hw, y = (p - x) / hw;
            mx0 = Math.min(mx0, x);
            mx1 = Math.max(mx1, x);
            my0 = Math.min(my0, y);
            my1 = Math.max(my1, y);
        }
        if (((mx1 - mx0 + 1) * 2 > SPLIT_W || (my1 - my0 + 1) * 2 > SPLIT_H) && t < 0.6) {
            const sub = (await parts(m, t + 0.1)).filter(c => c.length >= 12);
            if (sub.length) {
                for (const c of sub)
                    todo.push([c, t + 0.1, g]);
                continue;
            }
        }
        ids++;
        groupOf.push(g);
        for (const p of m)
            label[p] = ids;
    }
    if (!ids)
        return null;
    const base = new Float32Array(ids + 1);
    for (let i = 0; i < hn; i++)
        if (label[i] > 0)
            base[label[i]] = Math.max(base[label[i]], (((i / hw) | 0) * 2 + 1) / ph);
    const NB = 64, buckets: number[][] = Array.from({ length: NB }, () => []), heads = new Int32Array(NB);
    const level = (i: number) => Math.min(NB - 1, Math.floor(ha[i] * NB));
    for (let i = 0; i < hn; i++)
        if (label[i] > 0)
            buckets[level(i)].push(i);
    for (let lv = NB - 1; lv >= 0;) {
        if (!(heads[lv] % 2048) && job.due())
            await job.checkpoint();
        if (heads[lv] >= buckets[lv].length) {
            lv--;
            continue;
        }
        const p = buckets[lv][heads[lv]++], px = p % hw, py = (p - px) / hw;
        const nb = [px > 0 ? p - 1 : -1, px < hw - 1 ? p + 1 : -1, py > 0 ? p - hw : -1, py < hh - 1 ? p + hw : -1];
        for (const q of nb) {
            if (q < 0 || label[q])
                continue;
            label[q] = label[p];
            buckets[Math.min(lv, level(q))].push(q);
        }
    }
    const moving = (id: number) => base[id] > 0 && base[id] < DECK_V;
    const rank = new Int32Array(ids + 1);
    Array.from({ length: ids }, (_, k) => k + 1).sort((a, b) => base[b] - base[a]).forEach((id, k) => { rank[id] = k; });
    const box = Array.from({ length: ids + 1 }, () => [hw, hh, -1, -1]);
    for (let i = 0; i < hn; i++)
        if (label[i] > 0) {
            const b = box[label[i]], x = i % hw, y = (i - x) / hw;
            b[0] = Math.min(b[0], x);
            b[1] = Math.min(b[1], y);
            b[2] = Math.max(b[2], x);
            b[3] = Math.max(b[3], y);
        }
    const l1 = new Int32Array(n), l2 = new Int32Array(n), w1 = new Float32Array(n), w2 = new Float32Array(n);
    const R = 22;
    for (let id = 1; id <= ids; id++) {
        if (job.due())
            await job.checkpoint();
        const b = box[id];
        if (b[2] < 0)
            continue;
        const x0 = Math.max(0, 2 * b[0] - R), y0 = Math.max(0, 2 * b[1] - R), x1 = Math.min(pw - 1, 2 * b[2] + 1 + R), y1 = Math.min(rows - 1, 2 * b[3] + 1 + R);
        const bw = x1 - x0 + 1, bh = y1 - y0 + 1, m = new Float32Array(bw * bh), t2 = new Float32Array(bw * bh);
        for (let y = 0; y < bh; y++)
            for (let x = 0; x < bw; x++) {
                if (!x && !(y % 8) && job.due())
                    await job.checkpoint();
                const hx = Math.min(hw - 1, (x + x0) >> 1), hy = Math.min(hh - 1, (y + y0) >> 1);
                m[y * bw + x] = label[hy * hw + hx] === id ? 1 : 0;
            }
        await boxBlur(job, m, bw, bh, 10, t2);
        await boxBlur(job, m, bw, bh, 10, t2);
        for (let y = 0; y < bh; y++)
            for (let x = 0; x < bw; x++) {
                if (!x && !(y % 8) && job.due())
                    await job.checkpoint();
                const v = m[y * bw + x];
                if (v < 0.004)
                    continue;
                const i = (y + y0) * pw + x + x0;
                if (v > w1[i]) {
                    l2[i] = l1[i];
                    w2[i] = w1[i];
                    l1[i] = id;
                    w1[i] = v;
                }
                else if (v > w2[i]) {
                    l2[i] = id;
                    w2[i] = v;
                }
            }
    }
    for (let i = 0; i < n; i++) {
        if (!(i % 16384) && job.due())
            await job.checkpoint();
        const s = w1[i] + w2[i];
        if (s > 1) {
            w1[i] /= s;
            w2[i] /= s;
        }
        const deck = (1 - smoothstep(DECK_V - 0.03, DECK_V + 0.03, ((i / pw) | 0) / ph)) * sky[i];
        if (l1[i] && moving(l1[i]))
            w1[i] *= deck;
        else
            l1[i] = 0;
        if (l2[i] && moving(l2[i]))
            w2[i] *= deck;
        else
            l2[i] = 0;
    }
    await job.checkpoint();
    const sx0 = new Int32Array(ids + 1).fill(pw), sy0 = new Int32Array(ids + 1).fill(rows), sx1 = new Int32Array(ids + 1).fill(-1), sy1 = new Int32Array(ids + 1).fill(-1);
    for (let y = 0; y < rows; y++)
        for (let x = 0; x < pw; x++) {
            if (!x && !(y % 8) && job.due())
                await job.checkpoint();
            const i = y * pw + x;
            for (const [l, w] of [[l1[i], w1[i]], [l2[i], w2[i]]]) {
                if (!l || w < 0.004)
                    continue;
                sx0[l] = Math.min(sx0[l], x);
                sy0[l] = Math.min(sy0[l], y);
                sx1[l] = Math.max(sx1[l], x);
                sy1[l] = Math.max(sy1[l], y);
            }
        }
    const cutB = new Uint8Array(ids + 1);
    for (let x = 0; x < pw; x++)
        for (let y = Math.max(0, crest[x] - 3); y < Math.min(rows, crest[x] + 1); y++) {
            const i = y * pw + x;
            if (alpha[i] * w1[i] > 0.05 && l1[i])
                cutB[l1[i]] = 1;
            if (alpha[i] * w2[i] > 0.05 && l2[i])
                cutB[l2[i]] = 1;
        }
    const sprites: (ImageData | null)[] = [null];
    for (let id = 1; id <= ids; id++)
        sprites.push(sx1[id] < 0 ? null : new ImageData(sx1[id] - sx0[id] + 1, sy1[id] - sy0[id] + 1));
    const useGl = !!glClouds && pw <= glClouds.maxTexture && rows <= glClouds.maxTexture;
    const ownedTex: WebGLTexture[] = [];
    const uploadTex = (bytes: Uint8Array, w: number, h: number, mip: boolean, premul: boolean) => {
        const tex = glClouds!.uploadRgba(bytes, w, h, mip, premul);
        if (!tex)
            throw new Error("Cloud WebGL texture upload failed");
        ownedTex.push(tex);
        return tex;
    };
    try {
        const bgOut = useGl ? null : spriteCanvas(pw, rows, 1);
        if (bgOut) {
            job.own(bgOut.canvas);
            if (!bgOut.context)
                throw new Error("Cloud background context unavailable");
        }
        const bgData = bgOut ? bgOut.context!.createImageData(pw, rows) : null;
        const bd = bgData ? bgData.data : new Uint8Array(pw * rows * 4);
        const ll = [0, 0], aa = [0, 0], pre = [0, 0, 0], Q = [0, 0, 0];
        for (let y = 0; y < rows; y++)
            for (let x = 0; x < pw; x++) {
                if (!x && !(y % 8) && job.due())
                    await job.checkpoint();
                const i = y * pw + x, a = alpha[i];
                let k = 0;
                if (l1[i] && w1[i] > 0.004) {
                    ll[k] = l1[i];
                    aa[k++] = w1[i];
                }
                if (l2[i] && w2[i] > 0.004) {
                    ll[k] = l2[i];
                    aa[k++] = w2[i];
                }
                if (!k)
                    continue;
                if (k === 2 && rank[ll[0]] > rank[ll[1]]) {
                    const t = ll[0];
                    ll[0] = ll[1];
                    ll[1] = t;
                    const u = aa[0];
                    aa[0] = aa[1];
                    aa[1] = u;
                }
                for (let ch = 0; ch < 3; ch++)
                    pre[ch] = Math.min(a, Math.max(0, Pc[ch][i] - (1 - a) * plate[ch][i]));
                let Pm = 1;
                Q[0] = Q[1] = Q[2] = 0;
                for (let j = 0; j < k; j++) {
                    const w = aa[j], aj = a * w;
                    for (let ch = 0; ch < 3; ch++)
                        Q[ch] = Q[ch] * (1 - aj) + pre[ch] * w;
                    Pm *= 1 - aj;
                    const img = sprites[ll[j]];
                    if (img && a > 0) {
                        const o = ((y - sy0[ll[j]]) * img.width + (x - sx0[ll[j]])) * 4, d = img.data;
                        d[o] = Math.round((pre[0] / a) * 255);
                        d[o + 1] = Math.round((pre[1] / a) * 255);
                        d[o + 2] = Math.round((pre[2] / a) * 255);
                        d[o + 3] = Math.round(aj * 255);
                    }
                }
                const o = i * 4, lean = smoothstep(0.02, 0.15, Pm), boost = 1 / Math.max(Pm, 0.6);
                for (let ch = 0; ch < 3; ch++) {
                    const solved = Pm > 0.005 ? (Pc[ch][i] - Q[ch]) / Pm : plate[ch][i];
                    bd[o + ch] = Math.round(clamp01(plate[ch][i] + (solved - plate[ch][i]) * lean + star[ch][i] * boost) * 255);
                }
                bd[o + 3] = 255;
            }
        const bgTex = useGl ? uploadTex(bd as Uint8Array, pw, rows, true, false) : null;
        if (bgOut && bgData)
            bgOut.context!.putImageData(bgData, 0, 0);
        P.length = 0;
        D.length = 0;
        Pc.length = 0;
        plate.length = 0;
        star.length = 0;
        await job.checkpoint();
        const random = seededRandom(0x51ab + (dark ? 1 : 0)), grain = valueNoise(0x6a1e);
        const canvasOf = (img: ImageData) => {
            const { canvas, context } = spriteCanvas(img.width, img.height, 1);
            job.own(canvas);
            context?.putImageData(img, 0, 0);
            return canvas;
        };
        const texOf = (img: ImageData) => uploadTex(new Uint8Array(img.data.buffer, img.data.byteOffset, img.data.byteLength), img.width, img.height, true, true);
        const blobs: Blob[] = [];
        const groupBase = new Map<number, number>(), groups = new Map<number, Group>();
        for (let id = 1; id <= ids; id++)
            if (sprites[id] && moving(id))
                groupBase.set(groupOf[id], Math.max(groupBase.get(groupOf[id]) ?? 0, base[id]));
        const groupFor = (g: number) => {
            let G = groups.get(g);
            if (!G) {
                const depth = Math.min(1.3, (HORIZON - Math.min(groupBase.get(g) ?? HORIZON, HORIZON)) / (HORIZON - SPEED_V)), first = 40 + 120 * random();
                G = { speed: TOP_SPEED * depth, stretch: Math.min(2.5, Math.max(1, 1 / Math.max(depth, 0.01))), random: seededRandom(Math.floor(random() * 1e9)),
                    starts: [-first / 2], lens: [first], firstIndex: 0, x0: Infinity, w: 0, cutL: false, cutR: false, vis: 0 };
                groups.set(g, G);
            }
            return G;
        };
        for (let id = 1; id <= ids; id++) {
            if (job.due())
                await job.checkpoint();
            const img = sprites[id];
            sprites[id] = null;
            if (!img || !moving(id))
                continue;
            if (blobs.length % 3 === 2)
                await job.checkpoint();
            const iw = img.width, ih = img.height;
            const edgeA = (col: number) => {
                let m = 0;
                for (let y = 0; y < ih; y++)
                    m = Math.max(m, img.data[(y * iw + col) * 4 + 3]);
                return m;
            };
            const cutL = sx0[id] === 0 && edgeA(0) > 4, cutR = sx1[id] === pw - 1 && edgeA(iw - 1) > 4;
            const padL = cutL ? Math.min(iw, MIRROR) : 0, padR = cutR ? Math.min(iw, MIRROR) : 0, w2 = padL + iw + padR;
            const x0 = sx0[id] - padL, y0 = sy0[id];
            const home = new Int32Array(w2);
            for (let x = 0; x < w2; x++)
                home[x] = sx0[id] + (x < padL ? padL - 1 - x : x < padL + iw ? x - padL : 2 * iw - 1 - (x - padL));
            const data = new ImageData(w2, ih), dd = data.data;
            for (let y = 0; y < ih; y++)
                for (let x = 0; x < w2; x++) {
                    if (!x && !(y % 8) && job.due())
                        await job.checkpoint();
                    const o = (y * w2 + x) * 4, q = (y * iw + home[x] - sx0[id]) * 4;
                    dd[o] = img.data[q];
                    dd[o + 1] = img.data[q + 1];
                    dd[o + 2] = img.data[q + 2];
                    dd[o + 3] = img.data[q + 3];
                }
            if (padL || padR) {
                const key = new Float32Array(w2 * ih);
                for (let q = 0; q < key.length; q++)
                    key[q] = dd[q * 4 + 3] / 255;
                await boxBlur(job, key, w2, ih, 5, new Float32Array(key.length));
                for (let q = 0; q < key.length; q++) {
                    const X = x0 + (q % w2), Y = y0 + Math.floor(q / w2);
                    const nz = 0.65 * grain(X / 30, Y / 30) + 0.35 * grain(X / 13 + 31, Y / 13 + 7);
                    key[q] = clamp01(key[q] - 0.3 * (nz - 0.5));
                }
                for (let y = 0; y < ih; y++)
                    for (let x = 0; x < w2; x++) {
                        if (!x && !(y % 8) && job.due())
                            await job.checkpoint();
                        const u = x < padL ? x / padL : x >= padL + iw ? (w2 - 1 - x) / padR : 1;
                        if (u >= 1)
                            continue;
                        const q = y * w2 + x, th = -SOFT + (1 + SOFT) * (1 - smoothstep(0, 0.9, u));
                        dd[q * 4 + 3] = Math.round(dd[q * 4 + 3] * clamp01((key[q] - th) / SOFT));
                    }
            }
            const group = groupFor(groupOf[id]);
            let based: ImageData | null = null, gTop = 0;
            if (cutB[id]) {
                const reach = Math.ceil(group.speed * pw * (LIFE_MIN + LIFE_SPAN) * group.stretch);
                const raw = new Float32Array(w2), wide = new Float32Array(w2), e = new Float32Array(w2), R = 10;
                for (let x = 0; x < w2; x++) {
                    let g = 0;
                    for (let s = -reach; s <= reach; s += 4) {
                        const X = x0 + x + s;
                        if (X >= 0 && X < pw)
                            g = Math.max(g, crest[X] - crest[home[x]]);
                    }
                    raw[x] = g;
                }
                for (let x = 0; x < w2; x++) {
                    let m = 0;
                    for (let k = Math.max(0, x - R); k <= Math.min(w2 - 1, x + R); k++)
                        m = Math.max(m, raw[k]);
                    wide[x] = m;
                }
                for (let x = 0; x < w2; x++) {
                    let s = 0, c = 0;
                    for (let k = Math.max(0, x - R); k <= Math.min(w2 - 1, x + R); k++) {
                        s += wide[k];
                        c++;
                    }
                    e[x] = s / c;
                    gTop = Math.max(gTop, e[x]);
                }
                if (gTop > 0.5) {
                    based = new ImageData(new Uint8ClampedArray(dd), w2, ih);
                    const bd2 = based.data;
                    for (let x = 0; x < w2; x++) {
                        if (e[x] <= 0.5)
                            continue;
                        const E = Math.min(EDGE, 6 + 1.5 * e[x]), X = x0 + x;
                        const lift = E * (1 + 0.25 * (2 * (0.65 * grain(X / 60, 50.5) + 0.35 * grain(X / 22 + 9, 61.5)) - 1));
                        const ly = crest[home[x]] - y0;
                        for (let y = 0; y < ih; y++) {
                            const o = (y * w2 + x) * 4 + 3;
                            bd2[o] = Math.round(bd2[o] * smoothstep(lift - 6, lift + 6, ly - y));
                        }
                    }
                }
            }
            const src = (based ?? data).data, cw = Math.ceil(w2 / 2), chh = Math.ceil(ih / 2), hq = cw * chh;
            const ah = new Float32Array(hq), rgb = new Float32Array(hq * 3), depthIn = new Float32Array(hq);
            for (let y = 0; y < chh; y++)
                for (let x = 0; x < cw; x++) {
                    if (!x && !(y % 8) && job.due())
                        await job.checkpoint();
                    let r = 0, g = 0, bl = 0, a = 0, c = 0, whole = 0;
                    for (let dy = 0; dy < 2; dy++)
                        for (let dx = 0; dx < 2; dx++) {
                            const xx = 2 * x + dx, yy = 2 * y + dy;
                            if (xx >= w2 || yy >= ih)
                                continue;
                            const q = (yy * w2 + xx) * 4, al = src[q + 3] / 255;
                            r += src[q] * al;
                            g += src[q + 1] * al;
                            bl += src[q + 2] * al;
                            a += al;
                            c++;
                            whole += alpha[Math.min(rows - 1, y0 + yy) * pw + home[xx]];
                        }
                    const i = y * cw + x;
                    ah[i] = a / c;
                    if (a > 0) {
                        rgb[i * 3] = r / a;
                        rgb[i * 3 + 1] = g / a;
                        rgb[i * 3 + 2] = bl / a;
                    }
                    depthIn[i] = c && whole / c > 0.25 ? 1e9 : 0;
                }
            if (!based)
                for (let x = 0; x < cw; x++) {
                    const ly = Math.floor((crest[home[Math.min(w2 - 1, 2 * x)]] - y0) / 2) - 2;
                    if (ly < 1 || ly >= chh)
                        continue;
                    for (let y = ly + 1; y < chh; y++)
                        depthIn[y * cw + x] = depthIn[ly * cw + x];
                }
            const rim = depthIn.slice();
            const at = (x: number, y: number) => {
                if (x >= 0 && y >= 0 && x < cw && y < chh)
                    return depthIn[y * cw + x];
                return rim[(y < 0 ? 0 : y >= chh ? chh - 1 : y) * cw + (x < 0 ? 0 : x >= cw ? cw - 1 : x)];
            };
            for (let y = 0; y < chh; y++)
                for (let x = 0; x < cw; x++) {
                    if (!x && !(y % 8) && job.due())
                        await job.checkpoint();
                    const i = y * cw + x;
                    if (depthIn[i] > 0)
                        depthIn[i] = Math.min(depthIn[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.414, at(x + 1, y - 1) + 1.414);
                }
            let deepest = 1;
            for (let y = chh - 1; y >= 0; y--)
                for (let x = cw - 1; x >= 0; x--) {
                    const i = y * cw + x;
                    if (depthIn[i] > 0)
                        depthIn[i] = Math.min(depthIn[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.414, at(x - 1, y + 1) + 1.414);
                    if (depthIn[i] < 1e8 && ah[i] > 0.1)
                        deepest = Math.max(deepest, depthIn[i]);
                }
            const levels: SceneCanvas[] = [];
            const levelTexs: WebGLTexture[] = [];
            for (let l = 1; l <= GROWTH; l++) {
                const s = l / (GROWTH + 1), img = new ImageData(cw, chh), d = img.data;
                for (let y = 0; y < chh; y++)
                    for (let x = 0; x < cw; x++) {
                        if (!x && !(y % 8) && job.due())
                            await job.checkpoint();
                        const i = y * cw + x;
                        if (ah[i] <= 0)
                            continue;
                        const X = x0 + 2 * x, Y = y0 + 2 * y, nz = 0.65 * grain(X / 30, Y / 30) + 0.35 * grain(X / 13 + 31, Y / 13 + 7);
                        const g = Math.min(1, depthIn[i] / deepest) + 0.3 * (nz - 0.5), m = smoothstep(1 - s - 0.12, 1 - s + 0.12, g);
                        d[i * 4] = rgb[i * 3];
                        d[i * 4 + 1] = rgb[i * 3 + 1];
                        d[i * 4 + 2] = rgb[i * 3 + 2];
                        d[i * 4 + 3] = Math.round(ah[i] * m * 255);
                    }
                if (useGl)
                    levelTexs.push(texOf(img));
                else
                    levels.push(canvasOf(img));
            }
            blobs.push({
                canvas: useGl ? null : canvasOf(data),
                based: useGl ? null : (based && canvasOf(based)),
                levels,
                tex: useGl ? texOf(data) : null,
                basedTex: useGl && based ? texOf(based) : null,
                levelTexs,
                halfU: (w2 * 0.5) / cw,
                halfV: (ih * 0.5) / chh,
                x0, y0, w: w2, h: ih, rank: rank[id], home, group, seed: 1000 * random(),
            });
            const gx1 = group.w ? Math.max(group.x0 + group.w, x0 + w2) : x0 + w2;
            group.x0 = Math.min(group.x0, x0);
            group.w = gx1 - group.x0;
            group.cutL ||= cutL;
            group.cutR ||= cutR;
        }
        for (const G of groups.values()) {
            G.vis = Math.min(pw, G.x0 + G.w) - Math.max(0, G.x0);
            if (G.cutL && !G.cutR) {
                const first = 40 + 24 * G.random();
                G.lens[0] = first;
                G.starts[0] = -(first - 26);
            }
        }
        blobs.sort((a, b) => a.rank - b.rank);
        let high = ph;
        for (let x = 0; x < pw; x++)
            high = Math.min(high, crest[x]);
        const landY0 = Math.max(0, Math.min(rows - 1, high - 3));
        const landRows = Math.max(1, rows - landY0);
        const landBytes = new Uint8Array(land.buffer, land.byteOffset + landY0 * pw * 4, pw * landRows * 4);
        const maskBytes = new Uint8Array(pw * landRows * 4);
        for (let i = 0, off = landY0 * pw, m = pw * landRows; i < m; i++)
            maskBytes[i * 4 + 3] = Math.round((1 - landA[off + i]) * 255);
        let landCanvas: SceneCanvas | null = null, maskCanvas: SceneCanvas | null = null;
        let landTex: WebGLTexture | null = null, maskTex: WebGLTexture | null = null;
        if (useGl) {
            landTex = uploadTex(landBytes, pw, landRows, true, true);
            maskTex = uploadTex(maskBytes, pw, landRows, false, false);
        }
        else {
            const landOut = spriteCanvas(pw, landRows, 1), maskOut = spriteCanvas(pw, landRows, 1);
            job.own(landOut.canvas);
            job.own(maskOut.canvas);
            if (!landOut.context || !maskOut.context)
                throw new Error("Cloud mask context unavailable");
            const landData = landOut.context.createImageData(pw, landRows), maskData = maskOut.context.createImageData(pw, landRows);
            landData.data.set(landBytes);
            maskData.data.set(maskBytes);
            landOut.context.putImageData(landData, 0, 0);
            maskOut.context.putImageData(maskData, 0, 0);
            landCanvas = landOut.canvas;
            maskCanvas = maskOut.canvas;
        }
        return {
            bg: bgOut?.canvas ?? null, land: landCanvas, mask: maskCanvas,
            bgTex, landTex, maskTex,
            crest, crestTop: high / ph, landY0, landRows, rows, pw, ph, blobs, groups: [...groups.values()],
        };
    }
    catch (error) {
        if (glClouds)
            for (const tex of ownedTex)
                glClouds.deleteTexture(tex);
        throw error;
    }
}
function valueNoise(seed: number) {
    const random = seededRandom(seed), N = 64, g = new Float32Array(N * N);
    for (let i = 0; i < g.length; i++)
        g[i] = random();
    return (x: number, y: number) => {
        const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
        const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
        const x0 = ((xi % N) + N) % N, x1 = (x0 + 1) % N, y0 = ((yi % N) + N) % N, y1 = (y0 + 1) % N;
        const a = g[y0 * N + x0], b = g[y0 * N + x1], c = g[y1 * N + x0], d = g[y1 * N + x1];
        return a + (b - a) * sx + (c - a + (a - b - c + d) * sx) * sy;
    };
}
function fbm(seed: number, tw: number, th: number, freq: number, octaves: number, stretch: number) {
    const random = seededRandom(seed);
    const G = 64, grid = new Float32Array(G * G);
    for (let i = 0; i < grid.length; i++)
        grid[i] = random();
    const noise = (x: number, y: number, period: number) => {
        const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
        const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
        const x0 = ((xi % period) + period) % period, x1 = (x0 + 1) % period, y0 = yi & (G - 1), y1 = (y0 + 1) & (G - 1);
        const a = grid[y0 * G + x0], b = grid[y0 * G + x1], c = grid[y1 * G + x0], d = grid[y1 * G + x1];
        return a + (b - a) * sx + (c - a + (a - b - c + d) * sx) * sy;
    };
    const out = new Float32Array(tw * th);
    for (let y = 0; y < th; y++)
        for (let x = 0; x < tw; x++) {
            let v = 0, amp = 0.5, p = freq, norm = 0;
            for (let o = 0; o < octaves; o++) {
                v += amp * noise(x / tw * p, y / tw * p * stretch, p);
                norm += amp;
                amp *= 0.5;
                p *= 2;
            }
            out[y * tw + x] = v / norm;
        }
    return out;
}
function paint(field: Float32Array, tw: number, th: number, rgb: Rgb, alpha: number, curve: (d: number) => number) {
    const { canvas, context } = spriteCanvas(tw, th, 1);
    if (!context)
        return canvas;
    const img = context.createImageData(tw, th), d = img.data;
    for (let y = 0; y < th; y++) {
        const feather = smoothstep(0, 0.3, y / th) * smoothstep(0, 0.3, 1 - y / th);
        for (let x = 0; x < tw; x++) {
            const i = (y * tw + x) * 4;
            d[i] = rgb[0];
            d[i + 1] = rgb[1];
            d[i + 2] = rgb[2];
            d[i + 3] = Math.round(clamp01(curve(field[y * tw + x])) * alpha * feather * 255);
        }
    }
    context.putImageData(img, 0, 0);
    return canvas;
}
function packStripAlphas(fields: Float32Array[], tw: number, th: number, alpha: number, curve: (d: number) => number) {
    const out = new Uint8Array(tw * th * 4);
    for (let y = 0; y < th; y++) {
        const feather = smoothstep(0, 0.3, y / th) * smoothstep(0, 0.3, 1 - y / th);
        for (let x = 0; x < tw; x++) {
            const idx = y * tw + x, o = idx * 4;
            out[o] = Math.round(clamp01(curve(fields[0][idx])) * alpha * feather * 255);
            out[o + 1] = Math.round(clamp01(curve(fields[1][idx])) * alpha * feather * 255);
            out[o + 2] = Math.round(clamp01(curve(fields[2][idx])) * alpha * feather * 255);
            out[o + 3] = 255;
        }
    }
    return out;
}
export function buildScene(context: SceneContext): LiveScene {
    const random = seededRandom(0x434c4f44);
    const noise = makeNoise(random);
    let width = 0, height = 0, dpr = 1, dark = false, f: PhotoFrame = photoFrame(1, 1);
    const TW = 512, TH = 64;
    const fields = [fbm(101, TW, TH, 4, 4, 3), fbm(202, TW, TH, 4, 4, 3), fbm(303, TW, TH, 4, 4, 3)];
    const gusts = [fbm(404, TW, TH, 6, 4, 1.6), fbm(505, TW, TH, 6, 4, 1.6), fbm(606, TW, TH, 6, 4, 1.6)];
    const glClouds = createCloudsGl(context.canvas);
    let shadows: SceneCanvas[] = [], sunlit: SceneCanvas[] = [], sheen: SceneCanvas[] = [];
    let builtDark: boolean | null = null;
    const offsets = [random() * 4000, random() * 4000, random() * 4000], sheenX = [random() * 4000, random() * 4000, random() * 4000];
    let layers: {
        canvas: SceneCanvas;
        context: SceneContext;
    }[] | null = null;
    let scratch: {
        canvas: SceneCanvas;
        context: SceneContext;
    } | null = null;
    let scratchW = 0, scratchH = 0;
    let photoW = PHOTO_W, photoH = PHOTO_H;
    let last = 0;
    let drift = 0, skyStart = 0;
    let sky: Sky | null = null;
    let skyFor: boolean | null = null;
    let skyUrl = "";
    let token = 0;
    const prep = preparation(context.canvas);
    const releaseSky = () => {
        if (sky) {
            if (glClouds) {
                glClouds.deleteTexture(sky.bgTex);
                glClouds.deleteTexture(sky.landTex);
                glClouds.deleteTexture(sky.maskTex);
                for (const b of sky.blobs) {
                    glClouds.deleteTexture(b.tex);
                    glClouds.deleteTexture(b.basedTex);
                    for (const lt of b.levelTexs)
                        glClouds.deleteTexture(lt);
                }
            }
            releaseCanvases(sky.bg, sky.land, sky.mask, sky.blobs.map(b => [b.canvas, b.based, b.levels]));
        }
        sky = null;
    };
    let wash: CanvasGradient | null = null;
    let hasWash = false, washSpanTop = 0, washSpanH = 1;
    const washTopPremul = new Float32Array(4);
    const washBotPremul = new Float32Array(4);
    const uMaskRect = new Float32Array(4);
    const uStripY0 = new Float32Array(4);
    const uStripH = new Float32Array(4);
    const uStripTw = new Float32Array(4);
    const uStripOff = new Float32Array(4);
    const uStripA = new Float32Array(4);
    const uStripSw = new Float32Array(4);
    const uStripSheenOff = new Float32Array(4);
    const uSunA = new Float32Array(4);
    const uSheenA = new Float32Array(4);
    let resolveReady: () => void = () => { };
    const ready = new Promise<void>(resolve => { resolveReady = resolve; });
    const place = () => {
        const probe = probeScenePhoto(context.canvas);
        const found = probe?.rect;
        const rect = found && found.width > 0 && found.height > 0 ? found : { left: 0, top: 0, width, height };
        const fit = Math.max(rect.width / photoW, rect.height / photoH), w = photoW * fit, h = photoH * fit, scale = w / PHOTO_W;
        const left = rect.left + (rect.width - w) / 2, top = rect.top + (rect.height - h) / 2;
        f = { scale, left, top, width: w, height: h, x: u => left + u * w, y: v => top + v * h, u: x => (x - left) / w, v: y => (y - top) / h };
        wash = null;
        hasWash = false;
        if (probe?.washTop && probe.washBottom && rect) {
            const [t, b] = [probe.washTop, probe.washBottom];
            const top = t[3] > 0 ? t : [b[0], b[1], b[2], 0], bottom = b[3] > 0 ? b : [t[0], t[1], t[2], 0];
            const tr = Math.round(top[0] * 255) / 255, tg = Math.round(top[1] * 255) / 255, tb = Math.round(top[2] * 255) / 255, ta = top[3];
            const br = Math.round(bottom[0] * 255) / 255, bg = Math.round(bottom[1] * 255) / 255, bb = Math.round(bottom[2] * 255) / 255, ba = bottom[3];
            washTopPremul[0] = tr * ta;
            washTopPremul[1] = tg * ta;
            washTopPremul[2] = tb * ta;
            washTopPremul[3] = ta;
            washBotPremul[0] = br * ba;
            washBotPremul[1] = bg * ba;
            washBotPremul[2] = bb * ba;
            washBotPremul[3] = ba;
            washSpanTop = rect.top;
            washSpanH = rect.height;
            hasWash = true;
            if (!glClouds) {
                const css = (c: readonly number[]) => `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${c[3]})`;
                wash = context.createLinearGradient(0, rect.top, 0, rect.top + rect.height);
                wash.addColorStop(0, css(top));
                wash.addColorStop(1, css(bottom));
            }
        }
        return probe?.url ?? "";
    };
    const load = (url: string) => {
        const own = url || scenePhotoUrl("clouds", dark);
        if (skyFor === dark && skyUrl === own)
            return;
        skyFor = dark;
        skyUrl = own;
        const mine = ++token;
        const named = /wall-clouds(\.[a-z]+)/i.test(own);
        const dayUrl = !dark ? own : named ? own.replace(/wall-clouds(\.[a-z]+)/i, "wall-clouds-light$1") : scenePhotoUrl("clouds", false);
        void prep.run(async (job) => {
            const [image, day] = await Promise.all([loadImage(own, job.signal), dark ? loadImage(dayUrl, job.signal) : null]);
            try {
                job.check();
                if (mine !== token)
                    return;
                if (dark && !day && typeof document === "undefined")
                    throw new Error("Worker cloud day guide unavailable");
                if (image && imageWidth(image) && (imageWidth(image) !== photoW || imageHeight(image) !== photoH)) {
                    photoW = imageWidth(image);
                    photoH = imageHeight(image);
                    place();
                }
                const next = image ? await separate(job, image, day ?? image, dark, glClouds) : null;
                job.check();
                if (mine !== token) {
                    if (next && glClouds) {
                        glClouds.deleteTexture(next.bgTex);
                        glClouds.deleteTexture(next.landTex);
                        glClouds.deleteTexture(next.maskTex);
                        for (const b of next.blobs) {
                            glClouds.deleteTexture(b.tex);
                            glClouds.deleteTexture(b.basedTex);
                            for (const lt of b.levelTexs)
                                glClouds.deleteTexture(lt);
                        }
                    }
                    return;
                }
                if (!next)
                    throw new Error("Cloud separation unavailable");
                releaseSky();
                sky = next;
                if (!sky.bgTex) {
                    scratch ??= spriteCanvas(1, 1, 1);
                    for (const b of sky.blobs) {
                        if (scratch.canvas.width < b.w)
                            scratch.canvas.width = b.w;
                        if (scratch.canvas.height < b.h)
                            scratch.canvas.height = b.h;
                    }
                }
                skyStart = drift;
                if (width)
                    scene.frame(0, last);
                resolveReady();
            }
            finally {
                closeSceneImage(image);
                closeSceneImage(day);
            }
        }).finally(resolveReady);
    };
    const build = () => {
        if (builtDark === dark)
            return;
        builtDark = dark;
        if (glClouds) {
            const shadowBytes = packStripAlphas(fields, TW, TH, dark ? 0.6 : 0.5, d => smoothstep(0.46, 0.64, d));
            const sunBytes = packStripAlphas(fields, TW, TH, dark ? 0.13 : 0.14, d => 1 - smoothstep(0.32, 0.5, d));
            const sheenBytes = packStripAlphas(gusts, TW, TH, dark ? 0.035 : 0.07, d => smoothstep(0.6, 0.85, d));
            glClouds.uploadLandTextures(shadowBytes, sunBytes, sheenBytes, TW, TH);
            return;
        }
        releaseCanvases(shadows, sunlit, sheen);
        const shadow: Rgb = dark ? [4, 10, 18] : [16, 44, 12];
        const sun: Rgb = dark ? [120, 145, 175] : [255, 246, 214];
        shadows = fields.map(fd => paint(fd, TW, TH, shadow, dark ? 0.6 : 0.5, d => smoothstep(0.46, 0.64, d)));
        sunlit = fields.map(fd => paint(fd, TW, TH, sun, dark ? 0.13 : 0.14, d => 1 - smoothstep(0.32, 0.5, d)));
        sheen = gusts.map(fd => paint(fd, TW, TH, dark ? [150, 175, 205] : [236, 255, 196], dark ? 0.035 : 0.07, d => smoothstep(0.6, 0.85, d)));
    };
    const exposed = (b: Blob, crest: Int32Array, sh: number) => {
        const s = Math.round(sh);
        let g = 0;
        for (let x = 0; x < b.w; x += 2) {
            const X = b.x0 + x + s;
            if (X >= 0 && X < crest.length)
                g = Math.max(g, crest[X] - crest[b.home[x]]);
        }
        return g;
    };
    const mixed = (b: Blob, grow: number, based: number) => {
        scratch ??= spriteCanvas(b.w, b.h, 1);
        const c = scratch.context;
        if (!c)
            return b.canvas!;
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalCompositeOperation = "source-over";
        c.globalAlpha = 1;
        c.clearRect(0, 0, Math.max(scratchW, b.w) + 2, Math.max(scratchH, b.h) + 2);
        scratchW = b.w;
        scratchH = b.h;
        c.globalCompositeOperation = "lighter";
        c.imageSmoothingEnabled = true;
        c.imageSmoothingQuality = "high";
        const n = b.levels.length, at = Math.min(n + 1, grow * (n + 1)), i = Math.floor(at), u = at - i;
        const shape = (j: number, weight: number) => {
            if (weight <= 0 || j <= 0)
                return;
            if (j <= n) {
                c.globalAlpha = weight;
                c.drawImage(b.levels[j - 1], 0, 0, b.w / 2, b.h / 2, 0, 0, b.w, b.h);
                return;
            }
            if (based < 1 && b.canvas) {
                c.globalAlpha = weight * (1 - based);
                c.drawImage(b.canvas, 0, 0);
            }
            if (based > 0 && b.based) {
                c.globalAlpha = weight * based;
                c.drawImage(b.based, 0, 0);
            }
        };
        shape(i, 1 - u);
        shape(i + 1, u);
        c.globalAlpha = 1;
        c.globalCompositeOperation = "source-over";
        return scratch.canvas;
    };
    const advanceGroups = (s: Sky, tau: number) => {
        for (let gi = 0; gi < s.groups.length; gi++) {
            const g = s.groups[gi];
            while (g.starts[g.starts.length - 1] + g.lens[g.lens.length - 1] - OVERLAP * FADE <= tau) {
                const j = g.starts.length - 1;
                g.starts.push(g.starts[j] + g.lens[j] - OVERLAP * FADE);
                let len = (LIFE_MIN + LIFE_SPAN * g.random()) * g.stretch;
                if (g.cutL !== g.cutR)
                    len = Math.max(3 * FADE, Math.min(len, (0.5 * g.vis) / Math.max(g.speed * s.pw, 1e-6)));
                g.lens.push(len);
            }
            while (g.starts.length > 2) {
                g.starts.shift();
                g.lens.shift();
                g.firstIndex++;
            }
        }
    };
    const SHADOW_DAY: Rgb = [16, 44, 12], SHADOW_NIGHT: Rgb = [4, 10, 18];
    const DIM_DAY: Rgb = [20, 48, 16], DIM_NIGHT: Rgb = [4, 10, 18];
    const SUN_DAY: Rgb = [255, 246, 214], SUN_NIGHT: Rgb = [120, 145, 175];
    const SHEEN_DAY: Rgb = [236, 255, 196], SHEEN_NIGHT: Rgb = [150, 175, 205];
    const scene: LiveScene & {
        ready: Promise<void>;
    } = {
        ready,
        mode(next) {
            const nextUrl = (width ? place() : "") || scenePhotoUrl("clouds", next);
            if (next === dark && skyFor !== null && skyUrl === nextUrl)
                return;
            dark = next;
            if (width) {
                build();
                releaseSky();
                load(nextUrl);
            }
        },
        resize(w, h, ratio) { width = w; height = h; dpr = ratio; build(); load(place()); },
        rate: () => FPS,
        dispose() {
            token++;
            prep.cancel();
            releaseSky();
            glClouds?.dispose();
            releaseCanvases(shadows, sunlit, sheen, layers?.map(l => l.canvas), scratch?.canvas);
            resolveReady();
        },
        frame(dt, t) {
            last = t;
            if (!width || !height)
                return;
            const wind = 1 + 0.35 * noise(t * 0.04 + 3);
            drift += wind * dt;
            const s = Math.max(0.5, f.scale);
            for (let i = 0; i < STRIPS.length; i++) {
                if (dt > 0) {
                    const st = STRIPS[i];
                    offsets[i] += st.speed * wind * s * dt;
                    sheenX[i] += st.speed * SHEEN * wind * s * dt;
                }
            }
            const sun = clamp01(0.55 + 0.6 * noise(t * 0.07 + 11));
            const top = f.y(sky ? sky.crestTop : HORIZON);
            const easeIn = smoothstep(0, 6, t);
            if (glClouds && (!sky || sky.bgTex) && glClouds.begin(context.canvas.width, context.canvas.height, width, height)) {
                if (sky && sky.bgTex) {
                    const k = f.width / sky.pw;
                    const tau = drift - skyStart;
                    const texelsPerPx = (sky.pw / f.width) * (width / Math.max(1, context.canvas.width));
                    const baseLod = Math.log2(Math.max(1e-6, texelsPerPx));
                    const lodFull = Math.max(baseLod - 1, 0), lodHalf = Math.max(baseLod - 2, 0);
                    glClouds.drawQuad(sky.bgTex, null, null, 1, 0, 0, f.left, f.top, f.width, sky.rows * k, 1, 1, 1, 1, lodFull, 0, 0, false);
                    advanceGroups(sky, tau);
                    for (let bi = 0; bi < sky.blobs.length; bi++) {
                        const b = sky.blobs[bi], g = b.group;
                        if (!b.tex)
                            continue;
                        for (let j = Math.max(0, g.starts.length - 2); j < g.starts.length; j++) {
                            const age = tau - g.starts[j], life = g.lens[j], lifeIndex = g.firstIndex + j;
                            if (age < 0 || age >= life)
                                continue;
                            const room = Math.max(0, Math.min(8, (life - 3 * FADE) / 2));
                            const fade = smoothstep(0, FADE, Math.min(age - room * hash(b.seed, lifeIndex), life - room * hash(b.seed + 7.31, lifeIndex) - age));
                            if (fade <= 0.001)
                                continue;
                            const anchor = lifeIndex === 0 ? -g.starts[0] : g.cutL === g.cutR ? life / 2 : g.cutL ? life : 0;
                            let shift = (g.speed * width * (age - anchor)) / k;
                            const pos = g.x0 + shift;
                            if (!g.cutL && !g.cutR) {
                                if (pos + g.w <= -20)
                                    shift += sky.pw + g.w + 40;
                                else if (pos >= sky.pw + 20)
                                    shift -= sky.pw + g.w + 40;
                            }
                            const w = b.w * k, h = b.h * k, y = f.top + b.y0 * k, x = f.left + (b.x0 + shift) * k;
                            if (x >= width || x + w <= 0)
                                continue;
                            const based = b.basedTex ? smoothstep(0.5, 5, exposed(b, sky.crest, shift)) : 0;
                            const n = b.levelTexs.length;
                            if (fade >= 1) {
                                if (based <= 0 || !b.basedTex)
                                    glClouds.drawQuad(b.tex, null, null, 1, 0, 0, x, y, w, h, 1, 1, 1, 1, lodFull, 0, 0, true);
                                else if (based >= 1)
                                    glClouds.drawQuad(b.basedTex, null, null, 1, 0, 0, x, y, w, h, 1, 1, 1, 1, lodFull, 0, 0, true);
                                else
                                    glClouds.drawQuad(b.tex, b.basedTex, null, 1 - based, based, 0, x, y, w, h, 1, 1, 1, 1, lodFull, lodFull, 0, true);
                            }
                            else {
                                const at = Math.min(n + 1, fade * (n + 1)), idx = Math.floor(at), u = at - idx;
                                if (idx <= 0) {
                                    glClouds.drawQuad(b.levelTexs[0], null, null, u, 0, 0, x, y, w, h, b.halfU, b.halfV, 1, 1, lodHalf, 0, 0, true);
                                }
                                else if (idx < n) {
                                    glClouds.drawQuad(b.levelTexs[idx - 1], b.levelTexs[idx], null, 1 - u, u, 0, x, y, w, h, b.halfU, b.halfV, b.halfU, b.halfV, lodHalf, lodHalf, 0, true);
                                }
                                else if (based <= 0 || !b.basedTex) {
                                    glClouds.drawQuad(b.levelTexs[n - 1], b.tex, null, 1 - u, u, 0, x, y, w, h, b.halfU, b.halfV, 1, 1, lodHalf, lodFull, 0, true);
                                }
                                else if (based >= 1) {
                                    glClouds.drawQuad(b.levelTexs[n - 1], b.basedTex, null, 1 - u, u, 0, x, y, w, h, b.halfU, b.halfV, 1, 1, lodHalf, lodFull, 0, true);
                                }
                                else {
                                    glClouds.drawQuad(b.levelTexs[n - 1], b.tex, b.basedTex, 1 - u, u * (1 - based), u * based, x, y, w, h, b.halfU, b.halfV, 1, 1, lodHalf, lodFull, lodFull, true);
                                }
                            }
                        }
                    }
                    if (sky.landTex) {
                        glClouds.drawQuad(sky.landTex, null, null, 1, 0, 0, f.left, f.top + sky.landY0 * k, f.width, sky.landRows * k, 1, 1, 1, 1, lodFull, 0, 0, true);
                    }
                    if (hasWash) {
                        glClouds.drawWash(0, 0, width, f.top + sky.rows * k, washTopPremul, washBotPremul, washSpanTop, washSpanH);
                    }
                }
                if (easeIn > 0.0005) {
                    const landTop = Math.max(0, Math.floor(Math.min(f.y(STRIPS[0].v0), top)));
                    const landH = height - landTop;
                    if (landH > 0) {
                        if (sky && sky.maskTex) {
                            const k = f.width / sky.pw;
                            uMaskRect[0] = f.left;
                            uMaskRect[1] = f.top + sky.landY0 * k;
                            uMaskRect[2] = f.width;
                            uMaskRect[3] = sky.landRows * k;
                        }
                        for (let i = 0; i < STRIPS.length; i++) {
                            const st = STRIPS[i];
                            const y0 = f.y(st.v0), h = f.y(st.v1) - y0, tw = TW * st.scale * s * 1.6, sw = TW * st.scale * s * 0.9;
                            uStripY0[i] = y0;
                            uStripH[i] = h;
                            uStripTw[i] = tw;
                            uStripOff[i] = ((offsets[i] % tw) + tw) % tw;
                            uStripA[i] = (0.75 + 0.25 * (1 - sun)) * st.haze;
                            uStripSw[i] = sw;
                            uStripSheenOff[i] = ((sheenX[i] % sw) + sw) % sw;
                            uSunA[i] = sun * st.haze;
                            uSheenA[i] = (0.55 + 0.45 * sun) * st.haze;
                        }
                        uStripY0[3] = top;
                        uStripH[3] = easeIn;
                        uStripTw[3] = (1 - sun) * (dark ? 0.12 : 0.1);
                        glClouds.drawLandShade(0, landTop, width, landH, sky?.maskTex ?? null, uMaskRect, uStripY0, uStripH, uStripTw, uStripOff, uStripA, dark ? SHADOW_NIGHT : SHADOW_DAY, dark ? DIM_NIGHT : DIM_DAY);
                        glClouds.drawLandLight(0, landTop, width, landH, sky?.maskTex ?? null, uMaskRect, uStripY0, uStripH, uStripTw, uStripOff, uStripSw, uStripSheenOff, uSunA, uSheenA, dark ? SUN_NIGHT : SUN_DAY, dark ? SHEEN_NIGHT : SHEEN_DAY);
                    }
                }
                context.setTransform(1, 0, 0, 1, 0, 0);
                context.globalCompositeOperation = "copy";
                context.globalAlpha = 1;
                context.drawImage(glClouds.canvas, 0, 0);
                context.globalCompositeOperation = "source-over";
                context.setTransform(dpr, 0, 0, dpr, 0, 0);
                return;
            }
            context.setTransform(1, 0, 0, 1, 0, 0);
            context.clearRect(0, 0, context.canvas.width, context.canvas.height);
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
            context.globalCompositeOperation = "source-over";
            if (sky && sky.bg) {
                const k = f.width / sky.pw;
                const tau = drift - skyStart;
                context.imageSmoothingEnabled = true;
                context.imageSmoothingQuality = "high";
                context.drawImage(sky.bg, f.left, f.top, f.width, sky.rows * k);
                advanceGroups(sky, tau);
                for (let bi = 0; bi < sky.blobs.length; bi++) {
                    const b = sky.blobs[bi], g = b.group;
                    if (!b.canvas)
                        continue;
                    for (let j = Math.max(0, g.starts.length - 2); j < g.starts.length; j++) {
                        const age = tau - g.starts[j], life = g.lens[j], lifeIndex = g.firstIndex + j;
                        if (age < 0 || age >= life)
                            continue;
                        const room = Math.max(0, Math.min(8, (life - 3 * FADE) / 2));
                        const fade = smoothstep(0, FADE, Math.min(age - room * hash(b.seed, lifeIndex), life - room * hash(b.seed + 7.31, lifeIndex) - age));
                        if (fade <= 0.001)
                            continue;
                        const anchor = lifeIndex === 0 ? -g.starts[0] : g.cutL === g.cutR ? life / 2 : g.cutL ? life : 0;
                        let shift = (g.speed * width * (age - anchor)) / k;
                        const pos = g.x0 + shift;
                        if (!g.cutL && !g.cutR) {
                            if (pos + g.w <= -20)
                                shift += sky.pw + g.w + 40;
                            else if (pos >= sky.pw + 20)
                                shift -= sky.pw + g.w + 40;
                        }
                        const w = b.w * k, h = b.h * k, y = f.top + b.y0 * k, x = f.left + (b.x0 + shift) * k;
                        if (x >= width || x + w <= 0)
                            continue;
                        const based = b.based ? smoothstep(0.5, 5, exposed(b, sky.crest, shift)) : 0;
                        const at = fade * (b.levels.length + 1);
                        if (fade >= 1 && based <= 0) {
                            context.drawImage(b.canvas, 0, 0, b.w, b.h, x, y, w, h);
                        }
                        else if (fade >= 1 && based >= 1 && b.based) {
                            context.drawImage(b.based, 0, 0, b.w, b.h, x, y, w, h);
                        }
                        else if (at <= 1 && b.levels.length) {
                            context.globalAlpha = at;
                            context.drawImage(b.levels[0], 0, 0, b.w / 2, b.h / 2, x, y, w, h);
                            context.globalAlpha = 1;
                        }
                        else {
                            const src = mixed(b, fade, based);
                            context.drawImage(src, 0, 0, b.w, b.h, x, y, w, h);
                        }
                    }
                }
                if (sky.land)
                    context.drawImage(sky.land, f.left, f.top + sky.landY0 * k, f.width, sky.landRows * k);
                if (wash) {
                    context.globalCompositeOperation = "source-atop";
                    context.fillStyle = wash;
                    context.fillRect(0, 0, width, f.top + sky.rows * k);
                    context.globalCompositeOperation = "source-over";
                }
            }
            if (easeIn <= 0.0005 || shadows.length < STRIPS.length)
                return;
            const landTop = Math.max(0, Math.floor(Math.min(f.y(STRIPS[0].v0), top)));
            const landY = Math.floor(landTop * dpr);
            const landH = Math.max(1, context.canvas.height - landY);
            layers ??= [spriteCanvas(1, 1, 1), spriteCanvas(1, 1, 1)];
            for (const L of layers)
                fitCanvasBacking(L.canvas, context.canvas.width, landH);
            const shade = layers[0].context, light = layers[1].context;
            if (!shade || !light)
                return;
            for (const L of layers) {
                L.context.setTransform(1, 0, 0, 1, 0, 0);
                L.context.clearRect(0, 0, L.canvas.width, L.canvas.height);
                L.context.setTransform(dpr, 0, 0, dpr, 0, -landY);
            }
            for (let i = 0; i < STRIPS.length; i++) {
                const st = STRIPS[i];
                const y0 = f.y(st.v0), h = f.y(st.v1) - y0, tw = TW * st.scale * s * 1.6;
                for (let x = (offsets[i] % tw) - tw; x < width; x += tw) {
                    shade.globalAlpha = (0.75 + 0.25 * (1 - sun)) * st.haze;
                    shade.drawImage(shadows[i], x, y0, tw + 1, h);
                    light.globalAlpha = sun * st.haze;
                    light.drawImage(sunlit[i], x, y0, tw + 1, h);
                }
                const sw = TW * st.scale * s * 0.9;
                for (let x = (sheenX[i] % sw) - sw; x < width; x += sw) {
                    light.globalAlpha = (0.55 + 0.45 * sun) * st.haze;
                    light.drawImage(sheen[i], x, y0, sw + 1, h);
                }
            }
            shade.globalAlpha = (1 - sun) * (dark ? 0.12 : 0.1);
            shade.fillStyle = dark ? "rgb(4,10,18)" : "rgb(20,48,16)";
            shade.fillRect(0, top, width, height - top);
            if (sky && sky.mask) {
                const k = f.width / sky.pw;
                const maskTopY = f.top + sky.landY0 * k;
                const clearAbove = maskTopY - landY / dpr;
                for (const c of [shade, light]) {
                    c.globalAlpha = 1;
                    if (clearAbove > 0)
                        c.clearRect(0, landY / dpr, width, clearAbove);
                    c.globalCompositeOperation = "destination-out";
                    c.drawImage(sky.mask, f.left, maskTopY, f.width, sky.landRows * k);
                    c.globalCompositeOperation = "source-over";
                }
            }
            context.setTransform(1, 0, 0, 1, 0, 0);
            context.globalAlpha = easeIn;
            context.drawImage(layers[0].canvas, 0, landY);
            context.globalCompositeOperation = "lighter";
            context.drawImage(layers[1].canvas, 0, landY);
            context.globalCompositeOperation = "source-over";
            context.globalAlpha = 1;
            context.setTransform(dpr, 0, 0, dpr, 0, 0);
        },
    };
    return scene;
}
