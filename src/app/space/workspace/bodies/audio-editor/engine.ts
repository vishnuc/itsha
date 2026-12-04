"use client";
import * as pcm from "../audio-convert/engine.ts";
export { ACCEPT, DEFAULT_SETTINGS, FORMATS, availableFormats, formatSupported, check, clamp, decode, download, fileProblem, filename, reason, timeLabel, pause } from "../audio-convert/engine.ts";
export type { Settings, Format, Edit } from "../audio-convert/engine.ts";
export type Gate = {
    source: number;
    step: number;
    gains: Float32Array;
};
export type Span = pcm.Span & {
    sourceId?: number;
    clipId?: string;
    gates?: Gate[];
};
export type Audio = pcm.Audio & {
    sources?: pcm.Audio[];
};
export const durationOf = (spans: Span[]) => pcm.durationOf(spans);
export const section = (spans: Span[], start: number, end: number): Span[] => pcm.section(spans, start, end);
export const change = (spans: Span[], kind: pcm.Edit, start: number, end: number, value = 1): Span[] => pcm.change(spans, kind, start, end, value);
let serial = 0;
export const clipId = () => `clip-${++serial}`;
export const original = (audio: Audio): Span[] => [{ ...pcm.original(audio)[0], sourceId: 0, clipId: clipId() }];
export const sourceOf = (audio: Audio, span: Span) => audio.sources?.[span.sourceId ?? 0] ?? audio;
export const retainedBytes = (audio: Audio) => (audio.sources ?? [audio]).reduce((sum, source) => sum + source.channels.reduce((n, c) => n + c.byteLength, 0), 0);
export function gateAt(span: Span, local: number) {
    let gain = 1;
    for (const gate of span.gates ?? []) {
        const position = pcm.clamp((span.source + local * span.rate - gate.source) / gate.step, 0, gate.gains.length - 1);
        const i = Math.floor(position), fraction = position - i;
        gain *= gate.gains[i] * (1 - fraction) + gate.gains[Math.min(i + 1, gate.gains.length - 1)] * fraction;
    }
    return gain;
}
export const gainAt = (span: Span, local: number) => pcm.gainAt(span, local) * gateAt(span, local);
export function render(audio: Audio, spans: Span[], offset: number, count: number, rate: number, channels: number) {
    const result = Array.from({ length: channels }, () => new Float32Array(count));
    let at = 0;
    for (const span of spans) {
        const start = Math.max(offset, Math.ceil(at * rate - 1e-7)), end = Math.min(offset + count, Math.ceil((at + span.duration) * rate - 1e-7));
        if (end > start) {
            const data = pcm.render(sourceOf(audio, span), [span], start - at * rate, end - start, rate, channels);
            for (let f = 0; f < end - start; f++) {
                const gate = gateAt(span, (start + f) / rate - at);
                for (let c = 0; c < channels; c++)
                    result[c][start - offset + f] = data[c][f] * gate;
            }
        }
        at += span.duration;
        if (at * rate >= offset + count)
            break;
    }
    return result;
}
export async function peakOf(audio: Audio, spans: Span[], signal: AbortSignal, progress: (n: number) => void) {
    const total = Math.ceil(durationOf(spans) * audio.rate);
    let peak = 0;
    for (let offset = 0; offset < total; offset += 8192) {
        pcm.check(signal);
        for (const channel of render(audio, spans, offset, Math.min(8192, total - offset), audio.rate, 2))
            for (const sample of channel)
                peak = Math.max(peak, Math.abs(sample));
        progress((offset + 8192) / total);
        await pcm.pause();
    }
    return peak;
}
export async function noiseGate(audio: Audio, spans: Span[], threshold: number, signal: AbortSignal, progress: (n: number) => void): Promise<Span[]> {
    const result: Span[] = [], total = durationOf(spans), floor = 10 ** (threshold / 20);
    let done = 0;
    for (const span of spans) {
        const frames = Math.max(1, Math.round(audio.rate * .005)), step = frames / audio.rate, count = Math.ceil(span.duration / step);
        const gains = new Float32Array(count + 1);
        let gain = 1, hold = 0;
        for (let block = 0; block < count; block++) {
            pcm.check(signal);
            const data = render(audio, [span], block * frames, Math.min(frames, Math.max(1, Math.ceil(span.duration * audio.rate) - block * frames)), audio.rate, 2);
            let square = 0;
            for (let f = 0; f < data[0].length; f++)
                square += Math.max(data[0][f] ** 2, data[1][f] ** 2);
            const rms = Math.sqrt(square / data[0].length);
            if (rms >= floor * (hold > 0 ? .8 : 1))
                hold = 10;
            const target = hold > 0 ? 1 : 0;
            hold = Math.max(0, hold - 1);
            gains[block] = gain;
            gain += (target - gain) * (target > gain ? 1 : 1 - Math.exp(-step / .08));
            if (block % 32 === 0) {
                progress((done + block * step) / total);
                await pcm.pause();
            }
        }
        gains[count] = gain;
        result.push({ ...span, gates: [...(span.gates ?? []), { source: span.source, step: frames / audio.rate * span.rate, gains }] });
        done += span.duration;
    }
    pcm.check(signal);
    progress(1);
    return result;
}
export type Clip = {
    id: string;
    name: string;
    start: number;
    end: number;
    spans: Span[];
};
export function clipsOf(audio: Audio, spans: Span[]): Clip[] {
    const clips: Clip[] = [];
    let at = 0;
    for (const span of spans) {
        const id = span.clipId ?? `source-${span.sourceId ?? 0}`, previous = clips[clips.length - 1];
        if (previous?.id === id) {
            previous.end += span.duration;
            previous.spans.push(span);
        }
        else
            clips.push({ id, name: sourceOf(audio, span).name, start: at, end: at + span.duration, spans: [span] });
        at += span.duration;
    }
    return clips;
}
export const duplicate = (spans: Span[]) => {
    const ids = new Map<string | undefined, string>();
    return spans.map(span => {
        if (!ids.has(span.clipId))
            ids.set(span.clipId, clipId());
        return { ...span, clipId: ids.get(span.clipId) };
    });
};
export async function encode(audio: Audio, spans: Span[], settings: pcm.Settings, signal: AbortSignal, progress: (n: number) => void): Promise<Blob> {
    const rate = settings.format === "ogg" || settings.format === "webm" ? 48000 : settings.sampleRate || audio.rate;
    const channels = settings.channels || Math.min(2, audio.channels.length), total = Math.ceil(durationOf(spans) * rate);
    if (!total)
        throw new Error("There is no audio to export.");
    pcm.check(signal);
    if (!await pcm.formatSupported(settings, rate, channels))
        throw new Error("This browser cannot write this format with these settings. Choose WAV or another sample rate.");
    pcm.check(signal);
    if (settings.format === "wav") {
        const bytesPerSample = settings.bits / 8, bytes = total * channels * bytesPerSample;
        if (bytes > 512 * 1024 * 1024)
            throw new Error("This WAV would exceed 512 MB. Trim the audio or choose a compressed format.");
        const header = new ArrayBuffer(44), v = new DataView(header);
        const text = (offset: number, value: string) => {
            for (let i = 0; i < value.length; i++)
                v.setUint8(offset + i, value.charCodeAt(i));
        };
        text(0, "RIFF");
        v.setUint32(4, 36 + bytes + bytes % 2, true);
        text(8, "WAVE");
        text(12, "fmt ");
        v.setUint32(16, 16, true);
        v.setUint16(20, 1, true);
        v.setUint16(22, channels, true);
        v.setUint32(24, rate, true);
        v.setUint32(28, rate * channels * bytesPerSample, true);
        v.setUint16(32, channels * bytesPerSample, true);
        v.setUint16(34, settings.bits, true);
        text(36, "data");
        v.setUint32(40, bytes, true);
        const parts: BlobPart[] = [header];
        for (let offset = 0; offset < total; offset += 8192) {
            pcm.check(signal);
            const count = Math.min(8192, total - offset), data = render(audio, spans, offset, count, rate, channels), buffer = new ArrayBuffer(count * channels * bytesPerSample), out = new DataView(buffer);
            let at = 0;
            for (let f = 0; f < count; f++)
                for (let c = 0; c < channels; c++) {
                    const sample = pcm.clamp(data[c][f], -1, 1);
                    if (settings.bits === 16)
                        out.setInt16(at, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
                    else {
                        const n = Math.round(sample * (sample < 0 ? 8388608 : 8388607));
                        out.setUint8(at, n & 255);
                        out.setUint8(at + 1, (n >> 8) & 255);
                        out.setUint8(at + 2, (n >> 16) & 255);
                    }
                    at += bytesPerSample;
                }
            parts.push(new Blob([buffer]));
            progress((offset + count) / total);
            await pcm.pause();
        }
        if (bytes % 2)
            parts.push(new Uint8Array(1));
        pcm.check(signal);
        return new Blob(parts, { type: "audio/wav" });
    }
    const m = await import("mediabunny");
    pcm.check(signal);
    const codec = { mp3: "mp3", m4a: "aac", ogg: "opus", webm: "opus", flac: "flac" } as const;
    const format = settings.format === "mp3" ? new m.Mp3OutputFormat() : settings.format === "m4a" ? new m.Mp4OutputFormat() : settings.format === "ogg" ? new m.OggOutputFormat() : settings.format === "webm" ? new m.WebMOutputFormat() : new m.FlacOutputFormat();
    const target = new m.BufferTarget(), output = new m.Output({ format, target }), source = new m.AudioSampleSource({ codec: codec[settings.format], bitrate: settings.bitrate * 1000 });
    output.addAudioTrack(source);
    let cancelling: Promise<void> | null = null;
    const abort = () => { cancelling ??= output.cancel().catch(() => { }); };
    signal.addEventListener("abort", abort, { once: true });
    try {
        pcm.check(signal);
        await output.start();
        for (let offset = 0; offset < total; offset += 8192) {
            pcm.check(signal);
            const count = Math.min(8192, total - offset), data = render(audio, spans, offset, count, rate, channels), planar = new Float32Array(count * channels);
            data.forEach((channel, c) => planar.set(channel, c * count));
            const sample = new m.AudioSample({ data: planar, format: "f32-planar", numberOfChannels: channels, sampleRate: rate, timestamp: offset / rate });
            try {
                await source.add(sample);
            }
            finally {
                sample.close();
            }
            progress((offset + count) / total * .98);
            await pcm.pause();
        }
        source.close();
        pcm.check(signal);
        await output.finalize();
        pcm.check(signal);
        if (!target.buffer)
            throw new Error("The browser returned an empty export.");
        progress(1);
        return new Blob([target.buffer], { type: { mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg", webm: "audio/webm", flac: "audio/flac" }[settings.format] });
    }
    catch (e) {
        abort();
        await cancelling;
        pcm.check(signal);
        throw e;
    }
    finally {
        signal.removeEventListener("abort", abort);
    }
}
