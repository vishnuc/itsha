import type { SceneCanvas } from "./runtime.ts";
export type SnowBatch = {
    sprites(images: (SceneCanvas | null)[]): void;
    begin(): void;
    flake(depth: number, alpha: number, a: number, b: number, c: number, d: number, x: number, y: number, w: number, h: number): void;
    end(): void;
    dispose(): void;
};
export function snowBatch(gl: WebGL2RenderingContext, capacity: number): SnowBatch {
    const vs = `#version 300 es
    layout(location=0) in vec4 basis;
    layout(location=1) in vec4 centre;
    uniform vec2 backing;
    out vec2 uv;
    flat out float depth;
    flat out float opacity;
    void main() {
      uv=vec2(float(gl_VertexID & 1),float(gl_VertexID >> 1));
      vec2 q=uv-.5;
      vec2 p=centre.xy+basis.xy*q.x+basis.zw*q.y;
      gl_Position=vec4(p.x/backing.x*2.-1.,1.-p.y/backing.y*2.,0.,1.);
      opacity=centre.z; depth=centre.w;
    }`;
    const fs = `#version 300 es
    precision highp float;
    precision highp sampler2DArray;
    uniform sampler2DArray atlas;
    in vec2 uv;
    flat in float depth;
    flat in float opacity;
    out vec4 colour;
    void main() { colour=texture(atlas,vec3(uv,depth))*opacity; }`;
    const shader = (kind: number, source: string) => {
        const s = gl.createShader(kind);
        if (!s)
            throw new Error("Snow shader allocation failed");
        gl.shaderSource(s, source);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
            gl.deleteShader(s);
            throw new Error("Snow shader compilation failed");
        }
        return s;
    };
    const program = gl.createProgram();
    const instances = gl.createBuffer();
    const atlas = gl.createTexture();
    const vao = gl.createVertexArray();
    const dispose = () => {
        gl.deleteVertexArray(vao);
        gl.deleteBuffer(instances);
        gl.deleteTexture(atlas);
        gl.deleteProgram(program);
    };
    if (!program || !instances || !atlas || !vao) {
        dispose();
        throw new Error("Snow GPU allocation failed");
    }
    let vertex: WebGLShader | null = null, fragment: WebGLShader | null = null;
    try {
        vertex = shader(gl.VERTEX_SHADER, vs);
        fragment = shader(gl.FRAGMENT_SHADER, fs);
        gl.attachShader(program, vertex);
        gl.attachShader(program, fragment);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS))
            throw new Error("Snow GPU program failed");
    }
    catch (error) {
        dispose();
        throw error;
    }
    finally {
        gl.deleteShader(vertex);
        gl.deleteShader(fragment);
    }
    gl.useProgram(program);
    const backing = gl.getUniformLocation(program, "backing");
    gl.uniform1i(gl.getUniformLocation(program, "atlas"), 0);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    gl.bufferData(gl.ARRAY_BUFFER, capacity * 8 * 4, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 2; i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 8 * 4, i * 4 * 4);
        gl.vertexAttribDivisor(i, 1);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, atlas);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_BASE_LEVEL, 0);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAX_LEVEL, 0);
    if ("drawingBufferColorSpace" in gl)
        gl.drawingBufferColorSpace = "srgb";
    if ("unpackColorSpace" in gl)
        gl.unpackColorSpace = "srgb";
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.disable(gl.DITHER);
    gl.enable(gl.BLEND);
    gl.blendEquationSeparate(gl.FUNC_ADD, gl.FUNC_ADD);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    const data = new Float32Array(capacity * 8);
    let count = 0;
    return {
        sprites(images) {
            const size = images[0]?.width;
            if (!size || images.some(image => !image || image.width !== size || image.height !== size))
                throw new Error("Snow sprites unavailable");
            gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, size, size, images.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
            images.forEach((image, i) => {
                if (image)
                    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, size, size, 1, gl.RGBA, gl.UNSIGNED_BYTE, image);
            });
            if (gl.getError() !== gl.NO_ERROR)
                throw new Error("Snow sprite upload failed");
        },
        begin() {
            if (gl.isContextLost())
                throw new Error("Snow GPU context lost");
            count = 0;
            gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
            gl.uniform2f(backing, gl.drawingBufferWidth, gl.drawingBufferHeight);
            gl.clear(gl.COLOR_BUFFER_BIT);
        },
        flake(depth, alpha, a, b, c, d, x, y, w, h) {
            const i = count++ * 8;
            data[i] = a * w;
            data[i + 1] = b * w;
            data[i + 2] = c * h;
            data[i + 3] = d * h;
            data[i + 4] = x;
            data[i + 5] = y;
            data[i + 6] = alpha;
            data[i + 7] = depth;
        },
        end() {
            if (!count)
                return;
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * 8);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        },
        dispose,
    };
}
