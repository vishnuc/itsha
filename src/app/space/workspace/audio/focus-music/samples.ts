import { BGM_PACK_URL, type SampleEntry } from "./sample-manifest.ts";
import { RAIN_PACK_URL, type RainSampleEntry } from "./rain-manifest.ts";
export type SlicedSample = {
    entry: SampleEntry;
    buffer: AudioBuffer;
    offset: number;
    dur: number;
    midi: number;
    loopStart: number;
    loopEnd: number;
};
export type RainClip = {
    buffer: AudioBuffer;
    offset: number;
    dur: number;
};
type Bank = {
    ctx: BaseAudioContext;
    master: AudioBuffer;
    entriesById: Map<string, SampleEntry>;
    entriesByGroup: Map<string, SampleEntry[]>;
    cache: Map<string, SlicedSample>;
};
let rawBytes: Promise<ArrayBuffer | null> | null = null;
const banks = new Map<number, Bank>();
const decoding = new Map<number, Promise<Bank | null>>();
export type PackTransfer = {
    phase: "checking" | "downloading" | "ready" | "offline" | "failed";
    percent?: number;
    preparing?: boolean;
    received?: number;
    total?: number;
    unmeasured?: boolean;
};
function withTimeout<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
    return new Promise((resolve, reject) => {
        const expires = Date.now() + 60000;
        const finish = () => { clearTimeout(timer); signal?.removeEventListener("abort", abort); };
        const abort = () => { finish(); reject(new Error("Sound pack timed out")); };
        const timer = setTimeout(abort, 60000);
        promise.then(value => {
            finish();
            if (Date.now() >= expires)
                reject(new Error("Sound pack timed out"));
            else
                resolve(value);
        }, error => { finish(); reject(error); });
        if (signal?.aborted)
            abort();
        else
            signal?.addEventListener("abort", abort, { once: true });
    });
}
const invalidCache = new Set<string>();
const PACK_CACHE = "itsha-focus-sounds-v1";
const saved = new Set<string>();
async function savedPack(url: string): Promise<Response | undefined> {
    try {
        const response = typeof caches !== "undefined" ? await (await caches.open(PACK_CACHE)).match(url) : undefined;
        if (response)
            saved.add(url);
        return response;
    }
    catch {
        return undefined;
    }
}
async function savePack(url: string, bytes: ArrayBuffer) {
    if (saved.has(url))
        return;
    saved.add(url);
    try {
        if (typeof caches !== "undefined")
            await (await caches.open(PACK_CACHE)).put(url, new Response(bytes, { headers: { "Content-Type": "audio/mp4" } }));
    }
    catch {
        saved.delete(url);
    }
}
export const packBytes = (url: string) => url === BGM_PACK_URL ? 5500985 : url === RAIN_PACK_URL ? 6138370 : 0;
const completePack = (url: string, size: number, total = 0) => size > 0 && (!packBytes(url) || size === packBytes(url)) && (!total || size === total);
function discardPack(url: string) {
    saved.delete(url);
    if (typeof caches !== "undefined")
        void caches.open(PACK_CACHE).then(cache => cache.delete(url)).catch(() => { });
}
const transfers = new Map<string, PackTransfer>();
const transferListeners = new Set<() => void>();
export const packTransfer = (url: string): PackTransfer => transfers.get(url) ?? { phase: "checking" };
export function onPackTransfer(listener: () => void) {
    transferListeners.add(listener);
    return () => { transferListeners.delete(listener); };
}
function transfer(url: string, state: PackTransfer) {
    transfers.set(url, state);
    transferListeners.forEach(listener => listener());
}
async function fetchPack(url: string): Promise<ArrayBuffer | null> {
    transfer(url, { phase: "checking" });
    const controller = new AbortController();
    const deadline = setTimeout(() => controller.abort(), 180000);
    try {
        let cached = invalidCache.has(url) ? undefined : await withTimeout(savedPack(url), controller.signal);
        try {
            const response = cached || invalidCache.has(url) ? undefined : await withTimeout(fetch(url, { cache: "only-if-cached", mode: "same-origin", signal: controller.signal }), controller.signal);
            if (response?.ok && response.status !== 206)
                cached = response;
        }
        catch { }
        if (cached) {
            const bytes = await withTimeout(cached.arrayBuffer(), controller.signal);
            if (completePack(url, bytes.byteLength))
                return bytes;
            invalidCache.add(url);
            discardPack(url);
        }
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
            try {
                if (!invalidCache.has(url)) {
                    const response = await withTimeout(fetch(url, { cache: "force-cache", signal: controller.signal }), controller.signal);
                    if (response.status === 200) {
                        const bytes = await withTimeout(response.arrayBuffer(), controller.signal);
                        if (completePack(url, bytes.byteLength))
                            return bytes;
                        invalidCache.add(url);
                        discardPack(url);
                    }
                }
            }
            catch { }
            transfer(url, { phase: "offline" });
            return null;
        }
        transfer(url, { phase: "downloading" });
        const response = await withTimeout(fetch(url, { cache: invalidCache.has(url) ? "reload" : "force-cache", signal: controller.signal }), controller.signal);
        if (response.status !== 200)
            throw new Error("Incomplete sound pack");
        const total = Number(response.headers.get("Content-Length")) || 0;
        const progressTotal = packBytes(url) || total;
        if (!response.body) {
            transfer(url, { phase: "downloading", unmeasured: true });
            const bytes = await withTimeout(response.arrayBuffer(), controller.signal);
            if (!completePack(url, bytes.byteLength, total))
                throw new Error("Incomplete sound pack");
            return bytes;
        }
        const reader = response.body.getReader();
        const chunks: Uint8Array[] = [];
        let received = 0, lastUpdate = 0;
        try {
            for (;;) {
                const { done, value } = await withTimeout(reader.read(), controller.signal);
                if (done)
                    break;
                chunks.push(value);
                received += value.byteLength;
                if (progressTotal && received > progressTotal)
                    throw new Error("Incomplete sound pack");
                const percent = progressTotal ? Math.min(99, Math.floor(received * 100 / progressTotal)) : undefined;
                if (progressTotal && received === progressTotal)
                    transfer(url, { phase: "downloading", preparing: true, received, total: progressTotal });
                else if (Date.now() - lastUpdate >= 200) {
                    lastUpdate = Date.now();
                    transfer(url, { phase: "downloading", percent, received, total: progressTotal || undefined });
                }
            }
        }
        catch (error) {
            void reader.cancel().catch(() => { });
            throw error;
        }
        finally {
            reader.releaseLock();
        }
        if (!completePack(url, received, total))
            throw new Error("Incomplete sound pack");
        const bytes = new Uint8Array(received);
        let offset = 0;
        for (const chunk of chunks) {
            bytes.set(chunk, offset);
            offset += chunk.length;
        }
        return bytes.buffer;
    }
    catch {
        controller.abort();
        transfer(url, { phase: typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : "failed" });
        return null;
    }
    finally {
        clearTimeout(deadline);
    }
}
export function prefetchSamplePack(url = BGM_PACK_URL): Promise<ArrayBuffer | null> { return Promise.resolve(null); }
function resolveEntry(ctx: BaseAudioContext, bank: Bank, entry: SampleEntry): SlicedSample {
    const cached = bank.cache.get(entry.id);
    if (cached)
        return cached;
    const master = bank.master, rate = master.sampleRate;
    const start = Math.max(0, Math.min(master.length - 1, Math.round(entry.at * rate)));
    const count = Math.max(64, Math.min(master.length - start, Math.round(entry.dur * rate)));
    if (entry.kind !== "held") {
        let trim = 0;
        if (entry.kind === "drum") {
            const lSrc = master.getChannelData(0);
            const rSrc = master.numberOfChannels > 1 ? master.getChannelData(1) : lSrc;
            let peak = 0;
            const scan = Math.min(count, Math.floor(rate * 0.08));
            for (let i = 0; i < scan; i++) {
                const m = Math.max(Math.abs(lSrc[start + i]), Math.abs(rSrc[start + i]));
                if (m > peak)
                    peak = m;
            }
            const th = peak * 0.015;
            for (let i = 0; i < scan; i++) {
                if (Math.max(Math.abs(lSrc[start + i]), Math.abs(rSrc[start + i])) >= th) {
                    trim = Math.max(0, i - Math.floor(rate * 0.001));
                    break;
                }
            }
        }
        const sliced: SlicedSample = {
            entry,
            buffer: master,
            offset: (start + trim) / rate,
            dur: Math.max(0.05, (count - trim) / rate),
            midi: entry.midi ?? 60,
            loopStart: 0,
            loopEnd: 0,
        };
        bank.cache.set(entry.id, sliced);
        return sliced;
    }
    const lSrc = master.getChannelData(0);
    const rSrc = master.numberOfChannels > 1 ? master.getChannelData(1) : lSrc;
    const buf = ctx.createBuffer(2, count, rate);
    const lOut = buf.getChannelData(0), rOut = buf.getChannelData(1);
    lOut.set(lSrc.subarray(start, start + count));
    rOut.set(rSrc.subarray(start, start + count));
    const fi = Math.min(count >> 2, 64);
    for (let i = 0; i < fi; i++) {
        const g = 0.5 - 0.5 * Math.cos((Math.PI * i) / fi);
        lOut[i] *= g;
        rOut[i] *= g;
    }
    const fo = Math.min(count >> 2, 400);
    for (let i = 0; i < fo; i++) {
        const g = 0.5 - 0.5 * Math.cos((Math.PI * i) / fo);
        lOut[count - 1 - i] *= g;
        rOut[count - 1 - i] *= g;
    }
    let loopStart = entry.ls ? Math.max(0.05, entry.ls) : 0;
    let loopEnd = entry.le ? Math.min(count / rate - 0.01, entry.le) : 0;
    if (loopEnd > loopStart + 0.35) {
        const ls = Math.round(loopStart * rate);
        const le = Math.min(count - 4, Math.round(loopEnd * rate));
        const xf = Math.min(Math.floor(rate * 0.16), Math.floor(ls * 0.75), Math.floor((le - ls) * 0.35));
        if (xf >= 64) {
            for (let k = 0; k < xf; k++) {
                const u = k / xf;
                const a = Math.cos(u * Math.PI * 0.5);
                const b = Math.sin(u * Math.PI * 0.5);
                const dst = le - xf + k;
                const src = ls - xf + k;
                lOut[dst] = lOut[dst] * a + lOut[src] * b;
                rOut[dst] = rOut[dst] * a + rOut[src] * b;
            }
            loopStart = ls / rate;
            loopEnd = le / rate;
        }
    }
    const sliced: SlicedSample = {
        entry,
        buffer: buf,
        offset: 0,
        dur: count / rate,
        midi: entry.midi ?? 60,
        loopStart,
        loopEnd,
    };
    bank.cache.set(entry.id, sliced);
    return sliced;
}
export function ensureSamplePack(ctx: BaseAudioContext, url = BGM_PACK_URL): Promise<Bank | null> { return Promise.resolve(null); }
export const samplePackReady = (ctx: BaseAudioContext) => banks.has(ctx.sampleRate);
export function sampleZone(ctx: BaseAudioContext, group: string, midi: number): SlicedSample | null {
    const bank = banks.get(ctx.sampleRate);
    const list = bank?.entriesByGroup.get(group);
    if (!bank || !list || !list.length)
        return null;
    let best = list[0], dist = Math.abs(midi - (best.midi ?? 60));
    for (let i = 1; i < list.length; i++) {
        const d = Math.abs(midi - (list[i].midi ?? 60));
        if (d < dist) {
            dist = d;
            best = list[i];
        }
    }
    return resolveEntry(ctx, bank, best);
}
export function sampleById(ctx: BaseAudioContext, id: string): SlicedSample | null {
    const bank = banks.get(ctx.sampleRate);
    const entry = bank?.entriesById.get(id);
    return bank && entry ? resolveEntry(ctx, bank, entry) : null;
}
const DRUM_MAP: Record<string, string[]> = {
    "lofi:kick": ["kick_lofi_0", "kick_lofi_1"],
    "lofi:snare": ["snare_lofi_0", "snare_lofi_1", "snare_lofi_2"],
    "lofi:rim": ["rim_lofi_0", "rim_lofi_1"],
    "lofi:hat": ["hat_lofi_0", "hat_lofi_1", "hat_lofi_2"],
    "lofi:hat-open": ["hato_lofi_0", "hato_lofi_1"],
    "lofi:clap": ["clap_0", "clap_1"],
    "lofi:brush-tap": ["brush_jazz_0", "brush_jazz_1"],
    "lofi:brush-swish": ["brush_jazz_0", "brush_jazz_1"],
    "lofi:crash": ["crash_0"],
    "jazz:kick": ["kick_jazz_0", "kick_jazz_1"],
    "jazz:snare": ["snare_jazz_0", "snare_jazz_1"],
    "jazz:rim": ["rim_jazz_0", "rim_jazz_1"],
    "jazz:brush-tap": ["brush_jazz_0", "brush_jazz_1"],
    "jazz:brush-swish": ["brush_jazz_0", "brush_jazz_1"],
    "jazz:hat": ["hat_jazz_0", "hat_jazz_1", "hat_jazz_2"],
    "jazz:hat-open": ["hato_lofi_0", "hato_lofi_1"],
    "jazz:ride": ["ride_jazz_0", "ride_jazz_1", "ride_jazz_2"],
    "jazz:crash": ["crash_0"],
    "soft:kick": ["kick_jazz_0", "kick_jazz_1"],
    "soft:snare": ["snare_lofi_2", "snare_jazz_0"],
    "soft:rim": ["rim_jazz_0", "rim_jazz_1"],
    "soft:hat": ["hat_lofi_0", "hat_lofi_1", "hat_lofi_2"],
    "soft:hat-open": ["hato_lofi_0", "hato_lofi_1"],
    "soft:crash": ["crash_0"],
    "house:snare": ["snare_lofi_0", "snare_lofi_1"],
    "house:hat": ["hat_lofi_0", "hat_lofi_1", "hat_lofi_2"],
    "house:hat-open": ["hato_lofi_0", "hato_lofi_1"],
    "house:clap": ["clap_0", "clap_1"],
    "house:rim": ["rim_lofi_0", "rim_lofi_1"],
    "house:crash": ["crash_0"],
    "synthwave:snare": ["snare_lofi_0", "snare_lofi_1"],
    "synthwave:hat": ["hat_lofi_0", "hat_lofi_1", "hat_lofi_2"],
    "synthwave:hat-open": ["hato_lofi_0", "hato_lofi_1"],
    "synthwave:clap": ["clap_0", "clap_1"],
    "synthwave:rim": ["rim_lofi_0", "rim_lofi_1"],
    "synthwave:crash": ["crash_0"],
};
export function sampleDrum(ctx: BaseAudioContext, kit: string, hit: string, robin: number): SlicedSample | null {
    const ids = DRUM_MAP[`${kit}:${hit}`];
    if (!ids || !ids.length)
        return null;
    return sampleById(ctx, ids[robin % ids.length]);
}
type RainBank = {
    master: AudioBuffer;
    entries: Map<string, RainSampleEntry>;
};
let rawRainBytes: Promise<ArrayBuffer | null> | null = null;
const rainBanks = new Map<number, RainBank>();
const rainDecoding = new Map<number, Promise<RainBank | null>>();
export function prefetchRainPack(url = RAIN_PACK_URL): Promise<ArrayBuffer | null> { return Promise.resolve(null); }
export function ensureRainPack(ctx: BaseAudioContext, url = RAIN_PACK_URL): Promise<RainBank | null> { return Promise.resolve(null); }
export const rainPackReady = (ctx: BaseAudioContext) => rainBanks.has(ctx.sampleRate);
export function rainBedSample(ctx: BaseAudioContext, id: string): RainClip | null {
    const bank = rainBanks.get(ctx.sampleRate), entry = bank?.entries.get(id);
    if (!bank || !entry)
        return null;
    const maxDur = Math.max(0.2, bank.master.duration - entry.at - 0.02);
    return { buffer: bank.master, offset: entry.at, dur: Math.min(entry.dur, maxDur) };
}
export function rainThunderSample(ctx: BaseAudioContext, variant: number): RainClip | null {
    return rainBedSample(ctx, `thunder_${((variant % 4) + 4) % 4}`);
}
