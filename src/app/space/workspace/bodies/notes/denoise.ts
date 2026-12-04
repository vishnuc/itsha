const ROOT = "/audio/rnnoise/";
const WASM_URL = `${ROOT}rnnoise-0.2.1.wasm`;
const WASM_BYTES = 112141;
const WASM_SHA256 = "677147b9248aedc0a00de79dc090d1ecead37c08c8bb773a790da16109d2c487";
let compiled: WebAssembly.Module | null = null;
export type Denoise = {
    stream: MediaStream;
    stop: (stopSource?: boolean) => void;
};
export type DenoiseLoad = "memory" | "cache" | "network";
export type DenoiseStatus = {
    state: "loading";
    loaded: number;
    total: number | null;
} | {
    state: "ready";
    load: DenoiseLoad;
} | {
    state: "failed";
};
async function verifyWasm(bytes: ArrayBuffer) {
    if (bytes.byteLength !== WASM_BYTES)
        throw Error("RNNoise invalid size");
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    if (Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("") !== WASM_SHA256)
        throw Error("RNNoise invalid checksum");
}
async function loadWasm(signal: AbortSignal, onStatus: (status: DenoiseStatus) => void, timeout: (ms: number) => void): Promise<{
    module: WebAssembly.Module;
    load: DenoiseLoad;
}> {
    if (compiled) {
        timeout(3000);
        return { module: compiled, load: "memory" };
    }
    const prepare = async (bytes: ArrayBuffer, load: DenoiseLoad) => {
        if (signal.aborted)
            throw Error("RNNoise cancelled");
        const module = await WebAssembly.compile(bytes);
        if (!signal.aborted)
            compiled = module;
        return { module, load };
    };
    let cache: Cache | null = null, cached: Response | undefined;
    try {
        cache = await caches.open("itsha-rnnoise-0.2.1");
        cached = await cache.match(WASM_URL);
    }
    catch {
        cache = null;
    }
    if (signal.aborted)
        throw Error("RNNoise cancelled");
    if (cached) {
        let bytes: ArrayBuffer | null = null;
        try {
            const candidate = await cached.arrayBuffer();
            timeout(3000);
            await verifyWasm(candidate);
            bytes = candidate;
        }
        catch {
            if (signal.aborted)
                throw Error("RNNoise cancelled");
            timeout(8000);
            try {
                await cache?.delete(WASM_URL);
            }
            catch { }
        }
        if (bytes)
            return prepare(bytes, "cache");
    }
    if (signal.aborted)
        throw Error("RNNoise cancelled");
    onStatus({ state: "loading", loaded: 0, total: WASM_BYTES });
    const response = await fetch(WASM_URL, { signal, credentials: "same-origin" });
    if (!response.ok)
        throw Error("RNNoise unavailable");
    const total = WASM_BYTES;
    let bytes: ArrayBuffer;
    if (response.body) {
        const reader = response.body.getReader(), buffer = new Uint8Array(WASM_BYTES);
        let loaded = 0, complete = false;
        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done) {
                    complete = true;
                    break;
                }
                if (!value.byteLength)
                    continue;
                if (loaded + value.byteLength > WASM_BYTES)
                    throw Error("RNNoise invalid size");
                buffer.set(value, loaded);
                loaded += value.byteLength;
                timeout(loaded === WASM_BYTES ? 3000 : 8000);
                onStatus({ state: "loading", loaded, total });
            }
            bytes = buffer.buffer.slice(0, loaded);
        }
        finally {
            if (!complete)
                void reader.cancel().catch(() => null);
            reader.releaseLock();
        }
    }
    else {
        bytes = await response.arrayBuffer();
        onStatus({ state: "loading", loaded: bytes.byteLength, total });
    }
    timeout(3000);
    await verifyWasm(bytes);
    if (signal.aborted)
        throw Error("RNNoise cancelled");
    try {
        if (cache)
            void cache.put(WASM_URL, new Response(bytes, { headers: { "Content-Type": "application/wasm" } })).catch(() => null);
    }
    catch { }
    return prepare(bytes, "network");
}
function releaseWorklet(node: AudioWorkletNode) {
    node.onprocessorerror = null;
    node.disconnect();
    return new Promise<void>(resolve => {
        const finish = () => { clearTimeout(timer); node.port.onmessage = null; node.port.close(); resolve(); };
        const timer = setTimeout(finish, 100);
        node.port.onmessage = event => {
            if (event.data?.type === "stopped")
                finish();
        };
        try {
            node.port.postMessage({ type: "stop" });
        }
        catch {
            finish();
        }
    });
}
export async function denoise(stream: MediaStream, signal: AbortSignal, onStatus: (status: DenoiseStatus) => void): Promise<Denoise | null> {
    if (signal.aborted)
        return null;
    if (typeof AudioContext === "undefined" || typeof AudioWorkletNode === "undefined" || typeof WebAssembly === "undefined") {
        onStatus({ state: "failed" });
        return null;
    }
    let context: AudioContext | null = null, source: MediaStreamAudioSourceNode | null = null;
    let destination: MediaStreamAudioDestinationNode | null = null, node: AudioWorkletNode | null = null;
    let active = false, stopped = false, failed = false;
    let releasing = Promise.resolve();
    let rejectReady: ((reason: Error) => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const controller = new AbortController();
    const detach = () => {
        if (node) {
            releasing = releaseWorklet(node);
            node = null;
        }
        return releasing;
    };
    const stop = (stopSource = true) => {
        if (stopped)
            return;
        stopped = true;
        clearTimeout(timer);
        signal.removeEventListener("abort", abort);
        controller.abort();
        source?.disconnect();
        destination?.disconnect();
        destination?.stream.getTracks().forEach(track => track.stop());
        if (stopSource)
            stream.getTracks().forEach(track => track.stop());
        void detach().then(() => context?.close()).catch(() => null);
    };
    const abort = () => { controller.abort(); stop(active); };
    const timeout = (ms: number) => {
        clearTimeout(timer);
        if (!controller.signal.aborted)
            timer = setTimeout(abort, ms);
    };
    const report = (status: DenoiseStatus) => {
        if (!stopped && !signal.aborted)
            onStatus(status);
    };
    signal.addEventListener("abort", abort, { once: true });
    timeout(8000);
    const aborted = new Promise<never>((_, reject) => {
        controller.signal.addEventListener("abort", () => reject(Error("RNNoise cancelled")), { once: true });
    });
    void aborted.catch(() => null);
    const wait = <T,>(promise: Promise<T>) => Promise.race([promise, aborted]);
    const fail = () => {
        if (stopped || failed)
            return;
        failed = true;
        if (!active) {
            rejectReady?.(Error("RNNoise unavailable"));
            return;
        }
        source?.disconnect();
        if (source && destination)
            source.connect(destination);
        void detach();
        report({ state: "failed" });
    };
    try {
        context = new AudioContext({ sampleRate: 48000 });
        if (context.sampleRate !== 48000 || !context.audioWorklet)
            throw Error("RNNoise unsupported");
        const { module, load } = await wait(loadWasm(controller.signal, report, timeout));
        await wait(context.audioWorklet.addModule(`${ROOT}rnnoise-worklet-0.2.1.js`));
        source = context.createMediaStreamSource(stream);
        destination = context.createMediaStreamDestination();
        destination.channelCount = 1;
        destination.channelCountMode = "explicit";
        node = new AudioWorkletNode(context, "itsha-rnnoise-0.2.1", {
            numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1],
            channelCount: 1, channelCountMode: "explicit", processorOptions: { module },
        });
        const ready = new Promise<void>((resolve, reject) => {
            rejectReady = reject;
            node!.port.onmessage = event => {
                if (event.data?.type === "ready")
                    resolve();
                else if (event.data?.type === "failed")
                    fail();
            };
            node!.onprocessorerror = fail;
            source!.connect(node!);
            node!.connect(destination!);
            void context!.resume().catch(reject);
        });
        await wait(ready);
        if (failed || stopped || signal.aborted)
            throw Error("RNNoise unavailable");
        active = true;
        clearTimeout(timer);
        report({ state: "ready", load });
        return { stream: destination.stream, stop };
    }
    catch {
        stop(false);
        if (!signal.aborted)
            onStatus({ state: "failed" });
        return null;
    }
}
