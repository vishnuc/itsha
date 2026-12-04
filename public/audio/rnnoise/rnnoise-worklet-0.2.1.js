const FRAME = 480;
const RING = 1024;
class RNNoiseProcessor extends AudioWorkletProcessor {
    constructor(options) {
        super();
        this.state = 0;
        this.pointer = 0;
        this.used = 0;
        this.read = 0;
        this.write = FRAME;
        this.ring = new Float32Array(RING);
        this.failed = false;
        this.stopped = false;
        this.ready = false;
        this.port.onmessage = event => {
            if (event.data?.type !== "stop")
                return;
            this.stopped = true;
            this.destroy();
            this.port.postMessage({ type: "stopped" });
        };
        try {
            if (sampleRate !== 48000)
                throw Error("RNNoise requires 48 kHz");
            const instance = new WebAssembly.Instance(options.processorOptions.module, { a: {
                    a: requested => {
                        try {
                            const memory = this.wasm.c;
                            memory.grow(Math.ceil((requested - memory.buffer.byteLength) / 65536));
                            return 1;
                        }
                        catch {
                            return 0;
                        }
                    },
                    b: (destination, source, count) => {
                        new Uint8Array(this.wasm.c.buffer).copyWithin(destination, source, source + count);
                    },
                } });
            this.wasm = instance.exports;
            this.wasm.d();
            this.state = this.wasm.f(0);
            this.pointer = this.wasm.g(FRAME * Float32Array.BYTES_PER_ELEMENT);
            if (!this.state || !this.pointer)
                throw Error("RNNoise allocation failed");
            this.frame = new Float32Array(this.wasm.c.buffer, this.pointer, FRAME);
        }
        catch {
            this.fail();
        }
    }
    destroy() {
        if (this.state) {
            this.wasm.h(this.state);
            this.state = 0;
        }
        if (this.pointer) {
            this.wasm.i(this.pointer);
            this.pointer = 0;
        }
        this.frame = null;
    }
    fail() {
        if (this.failed)
            return;
        this.failed = true;
        try {
            this.destroy();
        }
        catch { }
        this.port.postMessage({ type: "failed" });
    }
    process(inputs, outputs) {
        if (this.stopped)
            return false;
        const input = inputs[0]?.[0], output = outputs[0]?.[0];
        if (!output)
            return true;
        if (!this.failed) {
            try {
                if (this.frame.buffer !== this.wasm.c.buffer)
                    this.frame = new Float32Array(this.wasm.c.buffer, this.pointer, FRAME);
                for (let i = 0; i < output.length; i++) {
                    this.frame[this.used++] = (input?.[i] ?? 0) * 32768;
                    if (this.used === FRAME) {
                        this.wasm.j(this.state, this.pointer, this.pointer);
                        for (let n = 0; n < FRAME; n++) {
                            this.ring[this.write] = this.frame[n] / 32768;
                            this.write = (this.write + 1) & (RING - 1);
                        }
                        this.used = 0;
                        if (!this.ready) {
                            this.ready = true;
                            this.port.postMessage({ type: "ready" });
                        }
                    }
                    output[i] = this.ring[this.read];
                    this.read = (this.read + 1) & (RING - 1);
                }
                return true;
            }
            catch {
                this.fail();
            }
        }
        for (let i = 0; i < output.length; i++)
            output[i] = input?.[i] ?? 0;
        return true;
    }
}
registerProcessor("itsha-rnnoise-0.2.1", RNNoiseProcessor);
