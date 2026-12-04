import { fitCanvasBacking, sceneCanvas, sceneContext, imageWidth, imageHeight, closeSceneImage, loadSceneImage, type SceneCanvas, type SceneImage } from "./runtime.ts";
import { probeScenePhoto, type Rgba } from "./photo-probe.ts";
export { probeScenePhoto, type Rgba, type ScenePhotoProbe } from "./photo-probe.ts";
import { releaseCanvases, type Preparation } from "./preparation.ts";
import { photoFrame, scenePhotoUrl, type PhotoFrame } from "./kit.ts";
type Uniform = number | readonly number[] | Float32Array;
type TexSource = SceneCanvas | SceneImage | {
    width: number;
    height: number;
    data: Uint8Array;
};
type Filter = boolean | "mip";
export type PhotoGl = {
    ready: Promise<void>;
    readonly frame: PhotoFrame;
    readonly photo: SceneImage | null;
    readonly cropRect: {
        readonly x: number;
        readonly y: number;
        readonly w: number;
        readonly h: number;
    };
    ok(): boolean;
    mode(dark: boolean): void;
    resize(width: number, height: number): void;
    crop(x: number, y: number, w: number, h: number): void;
    clearCrop(): void;
    texture(name: string, source: TexSource, linear?: Filter): void;
    render(uniforms: Record<string, Uniform>, textures?: Record<string, TexSource>): SceneCanvas | null;
    dispose(): void;
};
const PRELUDE_COMMON = `
uniform sampler2D uPhoto;
uniform vec2 uCanvasPx;   // backing px of the full target canvas
uniform vec2 uCropBottom; // (cropX, cropY + cropH) in target backing px
uniform vec2 uCss;        // its CSS size
uniform vec4 uFrame;      // where the photo lands: left, top, width, height (canvas CSS px)
uniform vec4 uWashTop;    // premultiplied sRGB
uniform vec4 uWashBottom;
uniform vec2 uWashSpan;   // painter's top y and height (canvas CSS px)
uniform float uBaseLod;   // the browser's minification level for this size
vec2 cssPos() { return vec2(uCropBottom.x + gl_FragCoord.x, uCropBottom.y - gl_FragCoord.y) * (uCss / uCanvasPx); }
vec2 photoUv(vec2 css) { return (css - uFrame.xy) / uFrame.zw; }
vec2 uvToBacking(vec2 uv) { return (uFrame.xy + uv * uFrame.zw) * (uCanvasPx / uCss); }
vec4 texelAt(sampler2D s, vec2 size, vec2 ij) { return texture2D(s, (ij + 0.5) / size); }
vec3 washAt(vec3 photo, float y) {
  vec4 w = mix(uWashTop, uWashBottom, clamp((y - uWashSpan.x) / uWashSpan.y, 0.0, 1.0));
  return w.rgb + photo * (1.0 - w.a);
}
`;
const PRELUDE_2 = `#version 300 es
precision highp float;
out vec4 itshaFragColor;
#define texture2D texture
#define gl_FragColor itshaFragColor
${PRELUDE_COMMON}
// Measured against Chrome's own CSS paint (2026-11-26): plain bilinear while the photo is shrunk less than 2×
// (mean diff 0.4/255 at 1440×720; trilinear was 0.77 with visible edge noise), one mip level sharper than GL's
// automatic choice beyond that (Chrome paints a shrunk photo sharper than trilinear filtering).
vec3 photoAt(vec2 uv) {
  return textureLod(uPhoto, uv, max(uBaseLod - 1.0, 0.0)).rgb;
}
vec3 photoBlur(vec2 uv, float px) {
  return textureLod(uPhoto, uv, max(uBaseLod - 1.0, 0.0) + log2(1.0 + max(px, 0.0) * uCanvasPx.x / uCss.x)).rgb;
}
vec4 layerAt(sampler2D s, vec2 uv) { return textureLod(s, uv, max(uBaseLod - 1.0, 0.0)); }
void emit(vec3 rgb, float a) { itshaFragColor = vec4(rgb * a, a); }
`;
const PRELUDE_1 = `precision highp float;
${PRELUDE_COMMON}
vec3 photoAt(vec2 uv) { return texture2D(uPhoto, uv).rgb; }
vec3 photoBlur(vec2 uv, float px) { return texture2D(uPhoto, uv).rgb; }
vec4 layerAt(sampler2D s, vec2 uv) { return texture2D(s, uv); }
void emit(vec3 rgb, float a) { gl_FragColor = vec4(rgb * a, a); }
`;
const VERTEX_2 = `#version 300 es
in vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;
const VERTEX_1 = `attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;
export function makePhotoGl(target: SceneCanvas, id: string, fragment: string, options: {
    onPhoto?: (image: SceneImage) => void;
} = {}): PhotoGl {
    const canvas = sceneCanvas();
    canvas.width = canvas.height = 1;
    let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
    let gl2 = false;
    let program: WebGLProgram | null = null;
    let buffer: WebGLBuffer | null = null;
    let lost = false;
    let disposed = false;
    let failed = false;
    const uniformInfo = new Map<string, {
        loc: WebGLUniformLocation;
        type: number;
        scalar?: number;
        previous?: Float32Array;
        intBuf?: Int32Array;
    }>();
    let viewportW = 0, viewportH = 0, targetW = 0, targetH = 0, maxTexture = 0;
    let hasCrop = false;
    const cropReq = { x: 0, y: 0, w: 1, h: 1 };
    const cropRect = { x: 0, y: 0, w: 1, h: 1 };
    let mappingDirty = true, bindingsDirty = true;
    const needsClear = /\bdiscard\b/.test(fragment);
    const samplers = new Map<string, {
        tex: WebGLTexture | null;
        unit: number;
        source: TexSource | null;
        linear: Filter;
        w?: number;
        h?: number;
        configured?: Filter;
    }>();
    let photoTex: WebGLTexture | null = null;
    let photoImage: SceneImage | null = null;
    let photoUploaded = false;
    let dark = true;
    let width = 0, height = 0;
    let frame = photoFrame(1, 1);
    let frameRect = { left: 0, top: 0, width: 1, height: 1 };
    let washTop: Rgba = [0, 0, 0, 0], washBottom: Rgba = [0, 0, 0, 0];
    let wantedUrl = "";
    let resolveReady: () => void = () => { };
    const ready = new Promise<void>(resolve => { resolveReady = resolve; });
    const giveUp = () => {
        if (disposed)
            return;
        failed = true;
        photoUploaded = false;
        resolveReady();
        target.dispatchEvent(new Event("live-scene-failed"));
    };
    const compile = (type: number, source: string) => {
        const shader = gl!.createShader(type);
        if (!shader)
            return null;
        gl!.shaderSource(shader, source);
        gl!.compileShader(shader);
        if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS) && !gl!.isContextLost()) {
            console.warn("photo-gl shader:", gl!.getShaderInfoLog(shader));
            gl!.deleteShader(shader);
            return null;
        }
        return shader;
    };
    const uploadPhoto = () => {
        if (!gl || !program || !photoImage)
            return;
        if (imageWidth(photoImage) > maxTexture || imageHeight(photoImage) > maxTexture)
            throw new Error("Wallpaper photo exceeds GL limit");
        if (!photoTex)
            photoTex = gl.createTexture();
        if (!photoTex)
            throw new Error("Wallpaper texture allocation failed");
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, photoTex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photoImage);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        if (gl2) {
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        }
        else
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        mappingDirty = bindingsDirty = true;
        photoUploaded = !gl.isContextLost() && gl.getError() === gl.NO_ERROR;
        if (!photoUploaded && !gl.isContextLost())
            throw new Error("Wallpaper photo upload failed");
    };
    const uploadSampler = (name: string) => {
        const s = samplers.get(name);
        if (!gl || !s || !s.source)
            return;
        if (!s.tex)
            s.tex = gl.createTexture();
        if (!s.tex)
            throw new Error("Wallpaper sampler allocation failed");
        gl.activeTexture(gl.TEXTURE0 + s.unit);
        gl.bindTexture(gl.TEXTURE_2D, s.tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        const src = s.source;
        const w = "naturalWidth" in src ? src.naturalWidth : src.width;
        const h = "naturalHeight" in src ? src.naturalHeight : src.height;
        if (!w || !h || w > maxTexture || h > maxTexture)
            throw new Error("Wallpaper sampler exceeds GL limit");
        const allocate = s.w !== w || s.h !== h;
        if (allocate && typeof OffscreenCanvas !== "undefined" && src instanceof OffscreenCanvas)
            src.getContext("2d");
        if ("data" in src) {
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
            gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
            if (allocate)
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, src.width, src.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, src.data);
            else
                gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, src.width, src.height, gl.RGBA, gl.UNSIGNED_BYTE, src.data);
        }
        else {
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
            if (allocate)
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
            else
                gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
        }
        const filter = s.linear ? gl.LINEAR : gl.NEAREST;
        const mip = s.linear === "mip" && gl2;
        if (mip)
            gl.generateMipmap(gl.TEXTURE_2D);
        if (allocate || s.configured !== s.linear) {
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filter);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            s.configured = s.linear;
        }
        if (allocate && !gl.isContextLost() && gl.getError() !== gl.NO_ERROR)
            throw new Error("Wallpaper sampler upload failed");
        s.w = w;
        s.h = h;
    };
    const init = () => {
        if (!gl)
            return false;
        maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
        const vs = compile(gl.VERTEX_SHADER, gl2 ? VERTEX_2 : VERTEX_1);
        const fs = compile(gl.FRAGMENT_SHADER, (gl2 ? PRELUDE_2 : PRELUDE_1) + fragment);
        if (!vs || !fs) {
            if (vs)
                gl.deleteShader(vs);
            if (fs)
                gl.deleteShader(fs);
            return false;
        }
        program = gl.createProgram();
        if (!program) {
            gl.deleteShader(vs);
            gl.deleteShader(fs);
            return false;
        }
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.bindAttribLocation(program, 0, "aPos");
        gl.linkProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            console.warn("photo-gl link:", gl.getProgramInfoLog(program));
            gl.deleteProgram(program);
            program = null;
            return false;
        }
        uniformInfo.clear();
        viewportW = viewportH = targetW = targetH = 0;
        mappingDirty = bindingsDirty = true;
        const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
        for (let i = 0; i < count; i++) {
            const info = gl.getActiveUniform(program, i);
            if (!info)
                continue;
            const name = info.name.replace(/\[0\]$/, "");
            const loc = gl.getUniformLocation(program, info.name);
            if (loc)
                uniformInfo.set(name, { loc, type: info.type });
        }
        buffer = gl.createBuffer();
        if (!buffer)
            return false;
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.useProgram(program);
        photoTex = null;
        photoUploaded = false;
        for (const s of samplers.values()) {
            s.tex = null;
            s.w = s.h = undefined;
            s.configured = undefined;
        }
        uploadPhoto();
        for (const name of samplers.keys())
            uploadSampler(name);
        return true;
    };
    const onLost = (event: Event) => { event.preventDefault(); lost = true; photoUploaded = false; target.dispatchEvent(new Event("live-scene-contextlost")); };
    const onRestored = () => {
        lost = false;
        if (disposed)
            return;
        try {
            if (!init()) {
                giveUp();
                return;
            }
            target.dispatchEvent(new Event("live-scene-contextrestored"));
        }
        catch {
            giveUp();
        }
    };
    try {
        const attrs: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: "low-power" };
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
    if (gl) {
        canvas.addEventListener("webglcontextlost", onLost);
        canvas.addEventListener("webglcontextrestored", onRestored);
        try {
            if (!init())
                giveUp();
        }
        catch {
            giveUp();
        }
    }
    else
        giveUp();
    let photoRequest: AbortController | undefined;
    const loadPhoto = (src: string) => {
        if (!src || disposed)
            return;
        photoRequest?.abort();
        const request = new AbortController();
        photoRequest = request;
        const timer = setTimeout(() => request.abort(), 45000);
        void loadSceneImage(src, request.signal).then(next => {
            if (disposed || request !== photoRequest || src !== wantedUrl) {
                closeSceneImage(next);
                return;
            }
            if (!next || !imageWidth(next)) {
                closeSceneImage(next);
                if (!photoImage || typeof document === "undefined")
                    giveUp();
                return;
            }
            const old = photoImage;
            photoImage = next;
            closeSceneImage(old);
            try {
                if (!lost)
                    uploadPhoto();
                resolveReady();
                options.onPhoto?.(next);
            }
            catch {
                giveUp();
            }
        }).catch(() => {
            if (!disposed && request === photoRequest)
                giveUp();
        }).finally(() => clearTimeout(timer));
    };
    const probe = () => {
        mappingDirty = true;
        const found = probeScenePhoto(target);
        if (found && found.rect.width > 0 && found.rect.height > 0) {
            frameRect = found.rect;
            washTop = found.washTop ?? [0, 0, 0, 0];
            washBottom = found.washBottom ?? [0, 0, 0, 0];
        }
        else {
            frameRect = { left: 0, top: 0, width: Math.max(1, width), height: Math.max(1, height) };
            washTop = [0, 0, 0, 0];
            washBottom = [0, 0, 0, 0];
        }
        const base = photoFrame(frameRect.width, frameRect.height);
        const dx = frameRect.left, dy = frameRect.top;
        frame = {
            ...base, left: base.left + dx, top: base.top + dy,
            x: u => base.left + dx + u * base.width, y: v => base.top + dy + v * base.height,
            u: x => (x - base.left - dx) / base.width, v: y => (y - base.top - dy) / base.height,
        };
        const url = found?.url || scenePhotoUrl(id, dark);
        if (url !== wantedUrl) {
            wantedUrl = url;
            if (!failed)
                loadPhoto(url);
        }
    };
    const set = (name: string, value: Uniform) => {
        const info = uniformInfo.get(name);
        if (!info || !gl)
            return;
        if (typeof value === "number") {
            if (info.scalar === value)
                return;
            info.scalar = value;
            switch (info.type) {
                case gl.FLOAT:
                    gl.uniform1f(info.loc, value);
                    break;
                case gl.INT:
                case gl.BOOL:
                case gl.SAMPLER_2D:
                    gl.uniform1i(info.loc, Math.round(value));
                    break;
                default: break;
            }
            return;
        }
        const len = value.length;
        let previous = info.previous;
        if (previous && previous.length === len) {
            let same = true;
            for (let i = 0; i < len; i++)
                if (previous[i] !== value[i]) {
                    same = false;
                    break;
                }
            if (same)
                return;
            for (let i = 0; i < len; i++)
                previous[i] = value[i];
        }
        else {
            previous = new Float32Array(len);
            for (let i = 0; i < len; i++)
                previous[i] = value[i];
            info.previous = previous;
        }
        switch (info.type) {
            case gl.FLOAT:
                gl.uniform1fv(info.loc, previous);
                break;
            case gl.FLOAT_VEC2:
                gl.uniform2fv(info.loc, previous);
                break;
            case gl.FLOAT_VEC3:
                gl.uniform3fv(info.loc, previous);
                break;
            case gl.FLOAT_VEC4:
                gl.uniform4fv(info.loc, previous);
                break;
            case gl.INT:
            case gl.BOOL:
            case gl.SAMPLER_2D: {
                let intBuf = info.intBuf;
                if (!intBuf || intBuf.length !== len)
                    intBuf = info.intBuf = new Int32Array(len);
                for (let i = 0; i < len; i++)
                    intBuf[i] = Math.round(previous[i]);
                gl.uniform1iv(info.loc, intBuf);
                break;
            }
            default: break;
        }
    };
    const uCanvasPx = new Float32Array(2);
    const uCropBottom = new Float32Array(2);
    const uCss = new Float32Array(2);
    const uFrame = new Float32Array(4);
    const uWashTop = new Float32Array(4);
    const uWashBottom = new Float32Array(4);
    const uWashSpan = new Float32Array(2);
    const writePremul = (out: Float32Array, c: Rgba) => {
        out[0] = c[0] * c[3];
        out[1] = c[1] * c[3];
        out[2] = c[2] * c[3];
        out[3] = c[3];
    };
    const api: PhotoGl = {
        ready,
        get frame() { return frame; },
        get photo() { return photoImage; },
        get cropRect() { return cropRect; },
        ok: () => !!gl && !!program && !lost && !failed && !disposed && photoUploaded,
        mode(next) {
            dark = next;
            probe();
        },
        resize(w, h) {
            width = w;
            height = h;
            hasCrop = false;
            mappingDirty = true;
            probe();
        },
        crop(x, y, w, h) {
            const tw = Math.max(1, target.width), th = Math.max(1, target.height);
            const nx = Math.max(0, Math.min(tw - 1, Math.floor(x)));
            const ny = Math.max(0, Math.min(th - 1, Math.floor(y)));
            const nw = Math.max(1, Math.min(tw - nx, Math.ceil(w)));
            const nh = Math.max(1, Math.min(th - ny, Math.ceil(h)));
            if (hasCrop && cropReq.x === nx && cropReq.y === ny && cropReq.w === nw && cropReq.h === nh)
                return;
            hasCrop = true;
            cropReq.x = nx;
            cropReq.y = ny;
            cropReq.w = nw;
            cropReq.h = nh;
            mappingDirty = true;
        },
        clearCrop() {
            if (!hasCrop)
                return;
            hasCrop = false;
            mappingDirty = true;
        },
        texture(name, source, linear = true) {
            let s = samplers.get(name);
            if (!s) {
                s = { tex: null, unit: samplers.size + 1, source, linear };
                samplers.set(name, s);
                bindingsDirty = true;
            }
            if (s.source !== source && (name === "uPlate" || (typeof ImageBitmap !== "undefined" && s.source instanceof ImageBitmap)))
                releaseCanvases(s.source);
            s.source = source;
            s.linear = linear;
            if (gl && program && !lost && !failed && !disposed)
                uploadSampler(name);
        },
        render(uniforms, textures) {
            if (!api.ok() || !gl || !program)
                return null;
            if (textures)
                for (const name in textures)
                    api.texture(name, textures[name], samplers.get(name)?.linear ?? true);
            const tw = Math.max(1, target.width), th = Math.max(1, target.height);
            const ox = hasCrop ? Math.max(0, Math.min(tw - 1, cropReq.x)) : 0;
            const oy = hasCrop ? Math.max(0, Math.min(th - 1, cropReq.y)) : 0;
            const bw = hasCrop ? Math.max(1, Math.min(tw - ox, cropReq.w)) : tw;
            const bh = hasCrop ? Math.max(1, Math.min(th - oy, cropReq.h)) : th;
            fitCanvasBacking(canvas, bw, bh);
            cropRect.x = ox;
            cropRect.y = oy;
            cropRect.w = canvas.width;
            cropRect.h = canvas.height;
            if (viewportW !== canvas.width || viewportH !== canvas.height || targetW !== tw || targetH !== th) {
                viewportW = canvas.width;
                viewportH = canvas.height;
                targetW = tw;
                targetH = th;
                gl.viewport(0, 0, viewportW, viewportH);
                mappingDirty = true;
            }
            if (bindingsDirty) {
                gl.useProgram(program);
                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, photoTex);
                set("uPhoto", 0);
                for (const [name, s] of samplers) {
                    gl.activeTexture(gl.TEXTURE0 + s.unit);
                    gl.bindTexture(gl.TEXTURE_2D, s.tex);
                    set(name, s.unit);
                }
                bindingsDirty = false;
            }
            if (mappingDirty) {
                const cssW = width || tw, cssH = height || th;
                uCanvasPx[0] = tw;
                uCanvasPx[1] = th;
                uCropBottom[0] = ox;
                uCropBottom[1] = oy + canvas.height;
                uCss[0] = cssW;
                uCss[1] = cssH;
                uFrame[0] = frame.left;
                uFrame[1] = frame.top;
                uFrame[2] = frame.width;
                uFrame[3] = frame.height;
                writePremul(uWashTop, washTop);
                writePremul(uWashBottom, washBottom);
                uWashSpan[0] = frameRect.top;
                uWashSpan[1] = frameRect.height;
                set("uCanvasPx", uCanvasPx);
                set("uCropBottom", uCropBottom);
                set("uCss", uCss);
                set("uFrame", uFrame);
                set("uWashTop", uWashTop);
                set("uWashBottom", uWashBottom);
                set("uWashSpan", uWashSpan);
                const texelsPerPx = photoImage ? (imageWidth(photoImage) / frame.width) * (cssW / tw) : 1;
                set("uBaseLod", Math.log2(Math.max(1e-6, texelsPerPx)));
                mappingDirty = false;
            }
            for (const name in uniforms)
                set(name, uniforms[name]);
            if (needsClear)
                gl.clear(gl.COLOR_BUFFER_BIT);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            return canvas;
        },
        dispose() {
            if (disposed)
                return;
            disposed = true;
            photoRequest?.abort();
            resolveReady();
            canvas.removeEventListener("webglcontextlost", onLost);
            canvas.removeEventListener("webglcontextrestored", onRestored);
            try {
                if (gl && !lost) {
                    if (photoTex)
                        gl.deleteTexture(photoTex);
                    for (const s of samplers.values())
                        if (s.tex)
                            gl.deleteTexture(s.tex);
                    if (buffer)
                        gl.deleteBuffer(buffer);
                    if (program)
                        gl.deleteProgram(program);
                }
            }
            catch { }
            try {
                gl?.getExtension("WEBGL_lose_context")?.loseContext();
            }
            catch { }
            for (const s of samplers.values())
                releaseCanvases(s.source);
            samplers.clear();
            canvas.width = canvas.height = 0;
            photoTex = null;
            program = null;
            closeSceneImage(photoImage);
            photoImage = null;
            gl = null;
        },
    };
    return api;
}
export async function photoPlanes(job: Preparation, image: SceneImage, w = imageWidth(image), h = imageHeight(image)) {
    const canvas = sceneCanvas();
    canvas.width = w;
    canvas.height = h;
    const context = sceneContext(canvas, { willReadFrequently: true });
    if (!context) {
        releaseCanvases(canvas);
        return null;
    }
    let data: Uint8ClampedArray;
    try {
        context.drawImage(image, 0, 0, w, h);
        data = context.getImageData(0, 0, w, h).data;
    }
    catch {
        return null;
    }
    finally {
        releaseCanvases(canvas);
    }
    const n = w * h, r = new Float32Array(n), g = new Float32Array(n), b = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        if (!(i % 16384) && job.due())
            await job.checkpoint();
        r[i] = data[i * 4] / 255;
        g[i] = data[i * 4 + 1] / 255;
        b[i] = data[i * 4 + 2] / 255;
    }
    return [r, g, b];
}
export async function boxBlur(job: Preparation, f: Float32Array, w: number, h: number, r: number, tmp: Float32Array) {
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
            f[y * w + x] = s / n;
            s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
        }
    }
}
export async function pushPull(job: Preparation, rgb: Float32Array[], known: Float32Array, w: number, h: number) {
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
        const c = rgb.map(() => new Float32Array(w2 * h2)), k = new Float32Array(w2 * h2);
        for (let y = 0; y < h2; y++)
            for (let x = 0; x < w2; x++) {
                if (!x && !(y % 8) && job.due())
                    await job.checkpoint();
                let sk = 0;
                const sc = c.map(() => 0);
                for (let dy = 0; dy < 2; dy++)
                    for (let dx = 0; dx < 2; dx++) {
                        const yy = 2 * y + dy, xx = 2 * x + dx;
                        if (yy >= L.h || xx >= L.w)
                            continue;
                        const i = yy * L.w + xx;
                        sk += L.k[i];
                        for (let ch = 0; ch < sc.length; ch++)
                            sc[ch] += L.c[ch][i];
                    }
                const o = y * w2 + x, kk = Math.min(1, sk), norm = sk > 0 ? kk / sk : 0;
                k[o] = kk;
                for (let ch = 0; ch < sc.length; ch++)
                    c[ch][o] = sc[ch] * norm;
            }
        levels.push({ w: w2, h: h2, c, k });
    }
    const top = levels[levels.length - 1];
    let col = top.c.map(p => p.map((v, i) => (top.k[i] > 0 ? v / top.k[i] : 0)));
    for (let l = levels.length - 2; l >= 0; l--) {
        const L = levels[l], C = levels[l + 1];
        const next = rgb.map(() => new Float32Array(L.w * L.h));
        for (let y = 0; y < L.h; y++) {
            if (!(y % 8) && job.due())
                await job.checkpoint();
            const fy = Math.min(C.h - 1, Math.max(0, (y + 0.5) / 2 - 0.5)), y0 = Math.floor(fy), y1 = Math.min(C.h - 1, y0 + 1), ty = fy - y0;
            for (let x = 0; x < L.w; x++) {
                const fx = Math.min(C.w - 1, Math.max(0, (x + 0.5) / 2 - 0.5)), x0 = Math.floor(fx), x1 = Math.min(C.w - 1, x0 + 1), tx = fx - x0;
                const i = y * L.w + x, k = L.k[i];
                for (let ch = 0; ch < next.length; ch++) {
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
export type LiftedStar = {
    x: number;
    y: number;
    sigma: number;
    r: number;
    g: number;
    b: number;
    flux: number;
};
export async function liftStars(job: Preparation, P: Float32Array[], w: number, h: number, allow: Float32Array, threshold: number, cell = 16, perCell = 8) {
    const n = w * h, tmp = new Float32Array(n);
    const blur: Float32Array[] = [];
    for (const p of P) {
        const b = Float32Array.from(p);
        await boxBlur(job, b, w, h, 3, tmp);
        blur.push(b);
    }
    const hp = new Float32Array(n);
    for (let i = 0; i < n; i++)
        hp[i] = 0.3 * (P[0][i] - blur[0][i]) + 0.59 * (P[1][i] - blur[1][i]) + 0.11 * (P[2][i] - blur[2][i]);
    blur.length = 0;
    const found: LiftedStar[] = [];
    for (let y = 3; y < h - 3; y++)
        for (let x = 3; x < w - 3; x++) {
            if (x === 3 && !(y % 8) && job.due())
                await job.checkpoint();
            const i = y * w + x, v = hp[i];
            if (v < threshold || allow[i] < 0.5)
                continue;
            let peak = true;
            for (let dy = -1; dy <= 1 && peak; dy++)
                for (let dx = -1; dx <= 1; dx++) {
                    if ((dx || dy) && (hp[i + dy * w + dx] > v || (hp[i + dy * w + dx] === v && dy * 3 + dx < 0))) {
                        peak = false;
                        break;
                    }
                }
            if (!peak)
                continue;
            let bg0 = 0, bg1 = 0, bg2 = 0, cnt = 0;
            for (let dy = -3; dy <= 3; dy++)
                for (let dx = -3; dx <= 3; dx++) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== 3)
                        continue;
                    const j = i + dy * w + dx;
                    bg0 += P[0][j];
                    bg1 += P[1][j];
                    bg2 += P[2][j];
                    cnt++;
                }
            bg0 /= cnt;
            bg1 /= cnt;
            bg2 /= cnt;
            let sw = 0, sx = 0, sy = 0, f0 = 0, f1 = 0, f2 = 0;
            for (let dy = -2; dy <= 2; dy++)
                for (let dx = -2; dx <= 2; dx++) {
                    const j = i + dy * w + dx;
                    const e0 = Math.max(0, P[0][j] - bg0), e1 = Math.max(0, P[1][j] - bg1), e2 = Math.max(0, P[2][j] - bg2);
                    const l = 0.3 * e0 + 0.59 * e1 + 0.11 * e2;
                    sw += l;
                    sx += l * dx;
                    sy += l * dy;
                    f0 += e0;
                    f1 += e1;
                    f2 += e2;
                }
            if (sw <= 0)
                continue;
            const cx = sx / sw, cy = sy / sw;
            let m2 = 0;
            for (let dy = -2; dy <= 2; dy++)
                for (let dx = -2; dx <= 2; dx++) {
                    const j = i + dy * w + dx;
                    const l = 0.3 * Math.max(0, P[0][j] - bg0) + 0.59 * Math.max(0, P[1][j] - bg1) + 0.11 * Math.max(0, P[2][j] - bg2);
                    m2 += l * ((dx - cx) ** 2 + (dy - cy) ** 2);
                }
            const sigma = Math.min(1.6, Math.max(0.45, Math.sqrt(m2 / sw / 2)));
            const k = 1 / (2 * Math.PI * sigma * sigma);
            found.push({ x: x + 0.5 + cx, y: y + 0.5 + cy, sigma, r: f0 * k, g: f1 * k, b: f2 * k, flux: sw });
        }
    found.sort((a, b) => b.flux - a.flux);
    const cw = Math.ceil(w / cell), counts = new Uint8Array(cw * Math.ceil(h / cell));
    const stars: LiftedStar[] = [];
    const known = new Float32Array(n).fill(1);
    for (const st of found) {
        const c = Math.floor(st.y / cell) * cw + Math.floor(st.x / cell);
        if (counts[c] >= perCell)
            continue;
        counts[c]++;
        stars.push(st);
        const x0 = Math.floor(st.x), y0 = Math.floor(st.y), r = Math.max(3, Math.ceil(st.sigma * 3));
        for (let dy = -r; dy <= r; dy++)
            for (let dx = -r; dx <= r; dx++) {
                const yy = y0 + dy, xx = x0 + dx;
                if (yy >= 0 && yy < h && xx >= 0 && xx < w)
                    known[yy * w + xx] = 0;
            }
    }
    return { stars, known };
}
export function planesCanvas(planes: Float32Array[], w: number, h: number) {
    const canvas = sceneCanvas();
    canvas.width = w;
    canvas.height = h;
    const context = sceneContext(canvas);
    if (!context) {
        releaseCanvases(canvas);
        throw new Error("Photo plate context unavailable");
    }
    const image = context.createImageData(w, h), d = image.data;
    for (let i = 0, n = w * h; i < n; i++) {
        d[i * 4] = Math.round(Math.min(1, Math.max(0, planes[0][i])) * 255);
        d[i * 4 + 1] = Math.round(Math.min(1, Math.max(0, planes[1][i])) * 255);
        d[i * 4 + 2] = Math.round(Math.min(1, Math.max(0, planes[2][i])) * 255);
        d[i * 4 + 3] = 255;
    }
    context.putImageData(image, 0, 0);
    return canvas;
}
export async function subtractStars(job: Preparation, P: Float32Array[], stars: LiftedStar[], w: number, h: number) {
    const out = P.map(p => Float32Array.from(p));
    for (const st of stars) {
        if (job.due())
            await job.checkpoint();
        const r = Math.ceil(st.sigma * 3), x0 = Math.floor(st.x), y0 = Math.floor(st.y);
        for (let dy = -r; dy <= r; dy++)
            for (let dx = -r; dx <= r; dx++) {
                const yy = y0 + dy, xx = x0 + dx;
                if (yy < 0 || yy >= h || xx < 0 || xx >= w)
                    continue;
                const d2 = (xx + 0.5 - st.x) ** 2 + (yy + 0.5 - st.y) ** 2, g = Math.exp(-d2 / (2 * st.sigma * st.sigma));
                const i = yy * w + xx;
                out[0][i] = Math.max(0, out[0][i] - st.r * g);
                out[1][i] = Math.max(0, out[1][i] - st.g * g);
                out[2][i] = Math.max(0, out[2][i] - st.b * g);
            }
    }
    return out;
}
