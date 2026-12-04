"use client";
import { loadMp3Encoder } from "../mp3-encoder.ts";
import { descriptiveTags } from "../image-convert/metadata.ts";
import type { MetadataTags } from "mediabunny";
export const ACCEPT = ".mp3,.m4a,.aac,.wav,.ogg,.opus,.flac,.webm,.mp4,.mov,.mkv,audio/mpeg,audio/mp4,audio/aac,audio/wav,audio/ogg,audio/flac,video/mp4,video/webm,video/quicktime,video/x-matroska";
export const LIMITS = "Up to 1 GB and 3 hours, with a 256 MB decoded-audio limit (about 11 minutes of stereo at 48 kHz).";
const MAX_PCM = 256 * 1024 * 1024, MAX_SECONDS = 3 * 60 * 60, CHUNK = 8192;
export type Format = "wav" | "mp3" | "m4a" | "ogg" | "webm" | "flac";
export type Settings = {
    format: Format;
    bitrate: number;
    bits: 16 | 24;
    sampleRate: 0 | 44100 | 48000;
    channels: 0 | 1 | 2;
    metadata?: "strip" | "keep";
};
export const DEFAULT_SETTINGS: Settings = { format: "wav", bitrate: 192, bits: 16, sampleRate: 0, channels: 0 };
export const FORMATS: {
    value: Format;
    label: string;
}[] = [{ value: "wav", label: "WAV" }, { value: "mp3", label: "MP3" }, { value: "m4a", label: "M4A · AAC" }, { value: "ogg", label: "OGG · Opus" }, { value: "webm", label: "WebM · Opus" }, { value: "flac", label: "FLAC" }];
export type Audio = {
    name: string;
    rate: number;
    channels: Float32Array[];
    frames: number;
    duration: number;
    peaks: Float32Array;
    tags?: MetadataTags;
};
type Ramp = {
    start: number;
    end: number;
    from: number;
    to: number;
};
export type Span = {
    source: number;
    duration: number;
    rate: number;
    gain: number;
    ramps: Ramp[];
};
export type Edit = "trim" | "delete" | "silence" | "fadeIn" | "fadeOut" | "volume" | "speed";
export const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
export const durationOf = (spans: Span[]) => spans.reduce((n, span) => n + span.duration, 0);
export const original = (audio: Audio): Span[] => [{ source: 0, duration: audio.duration, rate: 1, gain: 1, ramps: [] }];
export const reason = (e: unknown) => e instanceof Error ? e.message : "The audio could not be processed. Try another file.";
export function check(signal?: AbortSignal) {
    if (signal?.aborted)
        throw new DOMException("Cancelled", "AbortError");
}
export const pause = () => new Promise<void>(resolve => setTimeout(resolve, 0));
export function fileProblem(file: File) {
    if (!/\.(mp3|m4a|aac|wav|ogg|opus|flac|webm|mp4|mov|mkv)$/i.test(file.name))
        return "Choose MP3, M4A, AAC, WAV, OGG, Opus, FLAC, WebM, MP4, MOV or MKV.";
    if (!file.size)
        return "This file is empty.";
    if (file.size > 1024 ** 3)
        return "This file is over 1 GB. Choose a smaller file.";
    return "";
}
function dimensions(rate: number, channels: number, seconds: number) {
    if (!(rate > 0 && rate <= 192000 && channels >= 1 && channels <= 8 && seconds > 0 && Number.isFinite(seconds)))
        throw new Error("This file has unsupported audio dimensions.");
    if (seconds > MAX_SECONDS)
        throw new Error("This file is over 3 hours. Choose a shorter recording.");
    if (Math.ceil(seconds * rate) * channels * 4 > MAX_PCM)
        throw new Error("This recording exceeds the 256 MB decoded-audio limit. Choose a shorter or lower-rate copy.");
}
export type AudioInfo = {
    duration: number;
    rate: number;
    channels: number;
};
export async function inspectAudio(file: File, signal: AbortSignal): Promise<AudioInfo> {
    const problem = fileProblem(file);
    if (problem)
        throw new Error(problem);
    check(signal);
    const m = await import("mediabunny");
    check(signal);
    const input = new m.Input({ source: new m.BlobSource(file), formats: m.ALL_FORMATS });
    const abort = () => {
        if (!input.disposed)
            input.dispose();
    };
    signal.addEventListener("abort", abort, { once: true });
    try {
        check(signal);
        const track = await input.getPrimaryAudioTrack();
        if (!track)
            throw new Error("This file has no readable audio track.");
        const duration = await track.computeDuration() - await track.getFirstTimestamp(), rate = await track.getSampleRate(), channels = await track.getNumberOfChannels();
        dimensions(rate, channels, duration);
        check(signal);
        return { duration, rate, channels };
    }
    finally {
        signal.removeEventListener("abort", abort);
        if (!input.disposed)
            input.dispose();
    }
}
export function estimatedAudioSize(info: AudioInfo, settings: Settings): number | undefined {
    if (settings.format === "flac")
        return undefined;
    const rate = settings.format === "ogg" || settings.format === "webm" ? 48000 : settings.sampleRate || info.rate;
    const channels = settings.channels || info.channels;
    const pcm = Math.ceil(info.duration * rate) * channels * settings.bits / 8;
    return settings.format === "wav" ? 44 + pcm + pcm % 2 : info.duration * settings.bitrate * 1000 / 8;
}
export async function decode(file: File, signal: AbortSignal, progress: (n: number) => void, keepTags = false): Promise<Audio> {
    const problem = fileProblem(file);
    if (problem)
        throw new Error(problem);
    check(signal);
    const m = await import("mediabunny");
    check(signal);
    const input = new m.Input({ source: new m.BlobSource(file), formats: m.ALL_FORMATS });
    const abort = () => {
        if (!input.disposed)
            input.dispose();
    };
    signal.addEventListener("abort", abort, { once: true });
    let channels: Float32Array[], frames = 0, rate = 0;
    try {
        const track = await input.getPrimaryAudioTrack();
        check(signal);
        if (!track)
            throw new Error("This file has no readable audio track.");
        const first = await track.getFirstTimestamp(), end = await track.computeDuration();
        const seconds = end - first, count = await track.getNumberOfChannels();
        rate = await track.getSampleRate();
        dimensions(rate, count, seconds);
        check(signal);
        if (await track.canDecode()) {
            const capacity = Math.ceil(seconds * rate) + Math.ceil(rate / 10);
            if (capacity * count * 4 > MAX_PCM)
                throw new Error("This recording exceeds the decoded-audio limit. Choose a shorter copy.");
            channels = Array.from({ length: count }, () => new Float32Array(capacity));
            const sink = new m.AudioSampleSink(track);
            for await (const sample of sink.samples()) {
                try {
                    check(signal);
                    if (sample.sampleRate !== rate || sample.numberOfChannels !== count)
                        throw new Error("Audio that changes channel count or sample rate is not supported.");
                    const start = Math.round((sample.timestamp - first) * rate), skip = Math.max(0, -start), offset = Math.max(0, start), length = sample.numberOfFrames - skip;
                    if (length <= 0)
                        continue;
                    if (offset + length > capacity)
                        throw new Error("The audio exceeds its declared length. Choose a shorter copy.");
                    for (let c = 0; c < count; c++)
                        sample.copyTo(channels[c].subarray(offset, offset + length), { planeIndex: c, format: "f32-planar", frameOffset: skip, frameCount: length });
                    frames = Math.max(frames, offset + length);
                    progress(Math.min(.9, frames / capacity * .9));
                }
                finally {
                    sample.close();
                }
            }
        }
        else {
            if (file.size > 32 * 1024 * 1024)
                throw new Error("This browser needs a smaller file for its fallback decoder (up to 32 MB). Try another browser or a WAV copy.");
            if (typeof AudioContext === "undefined")
                throw new Error("This browser cannot decode this audio. Try an up-to-date browser or a WAV copy.");
            const context = new AudioContext({ sampleRate: rate });
            try {
                const buffer = await context.decodeAudioData(await file.arrayBuffer());
                check(signal);
                dimensions(buffer.sampleRate, buffer.numberOfChannels, buffer.duration);
                rate = buffer.sampleRate;
                frames = buffer.length;
                channels = Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c));
            }
            catch (e) {
                check(signal);
                throw new Error(`This browser cannot decode this audio. Try a WAV copy. ${reason(e)}`);
            }
            finally {
                await context.close();
            }
        }
        check(signal);
        if (!frames)
            throw new Error("This file contains no audio samples.");
        const peaks = new Float32Array(Math.min(32768, frames)), bin = frames / peaks.length;
        for (let i = 0; i < peaks.length; i++) {
            let peak = 0;
            for (let f = Math.floor(i * bin); f < Math.min(frames, Math.ceil((i + 1) * bin)); f++)
                for (const channel of channels!) {
                    const n = channel[f];
                    if (Number.isFinite(n))
                        peak = Math.max(peak, Math.abs(n));
                }
            peaks[i] = peak;
            if (i % 1024 === 0) {
                check(signal);
                progress(.9 + i / peaks.length * .1);
                await pause();
            }
        }
        progress(1);
        return { name: file.name, rate, channels: channels!, frames, duration: frames / rate, peaks, tags: keepTags ? descriptiveTags(await input.getMetadataTags()) : undefined };
    }
    catch (e) {
        check(signal);
        throw e;
    }
    finally {
        signal.removeEventListener("abort", abort);
        if (!input.disposed)
            input.dispose();
    }
}
function slice(span: Span, start: number, end: number): Span {
    return { ...span, source: span.source + start * span.rate, duration: end - start, ramps: span.ramps.map(r => ({ ...r, start: r.start - start, end: r.end - start })) };
}
export function section(spans: Span[], start: number, end: number): Span[] {
    const result: Span[] = [];
    let time = 0;
    for (const span of spans) {
        const a = Math.max(0, start - time), b = Math.min(span.duration, end - time);
        if (b > a + 1e-9)
            result.push(slice(span, a, b));
        time += span.duration;
    }
    return result;
}
export function change(spans: Span[], kind: Edit, start: number, end: number, value = 1): Span[] {
    const before = section(spans, 0, start), selected = section(spans, start, end), after = section(spans, end, durationOf(spans));
    if (kind === "trim")
        return selected;
    if (kind === "delete")
        return [...before, ...after];
    let time = 0;
    const changed = selected.map(span => {
        const offset = time;
        time += span.duration;
        if (kind === "silence")
            return { ...span, gain: 0 };
        if (kind === "volume")
            return { ...span, gain: span.gain * value };
        if (kind === "speed")
            return { ...span, duration: span.duration / value, rate: span.rate * value, ramps: span.ramps.map(r => ({ ...r, start: r.start / value, end: r.end / value })) };
        const length = Math.min(value, end - start), fadeIn = kind === "fadeIn";
        return { ...span, ramps: [...span.ramps, { start: (fadeIn ? 0 : end - start - length) - offset, end: (fadeIn ? length : end - start) - offset, from: fadeIn ? 0 : 1, to: fadeIn ? 1 : 0 }] };
    });
    return [...before, ...changed, ...after];
}
export function gainAt(span: Span, time: number) {
    let gain = span.gain;
    for (const ramp of span.ramps)
        gain *= ramp.from + (ramp.to - ramp.from) * clamp((time - ramp.start) / Math.max(1e-9, ramp.end - ramp.start), 0, 1);
    return gain;
}
const filters = new Map<number, {
    radius: number;
    weights: Float32Array[];
}>();
function filterFor(ratio: number) {
    const key = Math.round(ratio * 100000) / 100000, cached = filters.get(key);
    if (cached)
        return cached;
    const radius = Math.min(64, Math.ceil(8 * ratio)), cutoff = 1 / ratio;
    const weights = Array.from({ length: 256 }, (_, phase) => {
        const row = new Float32Array(radius * 2 + 1);
        let sum = 0;
        for (let i = -radius; i <= radius; i++) {
            const distance = i - phase / 256, x = Math.PI * distance * cutoff;
            const weight = Math.abs(distance) > radius ? 0 : (Math.abs(x) < 1e-8 ? 1 : Math.sin(x) / x) * (.5 + .5 * Math.cos(Math.PI * distance / radius));
            row[i + radius] = weight;
            sum += weight;
        }
        if (sum)
            for (let i = 0; i < row.length; i++)
                row[i] /= sum;
        return row;
    });
    if (filters.size >= 8)
        filters.delete(filters.keys().next().value!);
    const filter = { radius, weights };
    filters.set(key, filter);
    return filter;
}
function sampleAt(channel: Float32Array, index: number, frames: number) { const n = channel[clamp(index, 0, frames - 1)]; return Number.isFinite(n) ? n : 0; }
function read(channel: Float32Array, position: number, frames: number, ratio: number) {
    const i = Math.floor(position), mix = position - i;
    if (ratio <= 1.00001)
        return sampleAt(channel, i, frames) * (1 - mix) + sampleAt(channel, i + 1, frames) * mix;
    const filter = filterFor(ratio), row = filter.weights[Math.floor(mix * 256)];
    let sum = 0;
    for (let tap = 0; tap < row.length; tap++)
        sum += sampleAt(channel, i + tap - filter.radius, frames) * row[tap];
    return sum;
}
export function render(audio: Audio, spans: Span[], offset: number, count: number, rate: number, channels: number): Float32Array[] {
    const result = Array.from({ length: channels }, () => new Float32Array(count));
    let index = 0, start = 0;
    while (index < spans.length && start + spans[index].duration <= offset / rate) {
        start += spans[index].duration;
        index++;
    }
    for (let f = 0; f < count && index < spans.length; f++) {
        const t = (offset + f) / rate;
        while (index < spans.length && t >= start + spans[index].duration) {
            start += spans[index].duration;
            index++;
        }
        if (index >= spans.length)
            break;
        const span = spans[index], local = t - start, position = (span.source + local * span.rate) * audio.rate, gain = gainAt(span, local);
        const ratio = audio.rate * span.rate / rate;
        if (channels === 1 && audio.channels.length > 1) {
            let sum = 0;
            for (const channel of audio.channels)
                sum += read(channel, position, audio.frames, ratio);
            result[0][f] = sum / audio.channels.length * gain;
        }
        else
            for (let c = 0; c < channels; c++) {
                let sum = 0, n = 0;
                for (let source = c % audio.channels.length; source < audio.channels.length; source += channels) {
                    sum += read(audio.channels[source], position, audio.frames, ratio);
                    n++;
                }
                result[c][f] = sum / Math.max(1, n) * gain;
            }
    }
    return result;
}
export async function peakOf(audio: Audio, spans: Span[], signal: AbortSignal, progress: (n: number) => void) {
    const total = Math.ceil(durationOf(spans) * audio.rate);
    let peak = 0;
    for (let offset = 0; offset < total; offset += CHUNK) {
        check(signal);
        const data = render(audio, spans, offset, Math.min(CHUNK, total - offset), audio.rate, audio.channels.length);
        for (const channel of data)
            for (const sample of channel)
                peak = Math.max(peak, Math.abs(sample));
        progress(offset / total);
        await pause();
    }
    return peak;
}
const codecOf = (format: Exclude<Format, "wav">) => ({ mp3: "mp3", m4a: "aac", ogg: "opus", webm: "opus", flac: "flac" } as const)[format];
export async function prepareFormat(format: Format) {
    if (format !== "mp3")
        return;
    const m = await import("mediabunny");
    if (await m.canEncodeAudio("mp3"))
        return;
    await loadMp3Encoder();
}
export async function availableFormats(): Promise<Format[]> {
    const m = await import("mediabunny"), result: Format[] = ["wav"];
    if (await m.canEncodeAudio("mp3") || (typeof WebAssembly !== "undefined" && typeof Worker !== "undefined"))
        result.push("mp3");
    for (const format of ["m4a", "ogg", "webm", "flac"] as const)
        if (await m.canEncodeAudio(codecOf(format), { sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 }))
            result.push(format);
    return result;
}
export async function formatSupported(settings: Settings, rate = 48000, channels = 2) {
    if (settings.format === "wav")
        return true;
    await prepareFormat(settings.format);
    const m = await import("mediabunny");
    return m.canEncodeAudio(codecOf(settings.format), { sampleRate: settings.format === "ogg" || settings.format === "webm" ? 48000 : rate, numberOfChannels: channels, bitrate: settings.bitrate * 1000 });
}
export function outputSpec(audio: Audio, settings: Settings) {
    return { rate: settings.format === "ogg" || settings.format === "webm" ? 48000 : settings.sampleRate || audio.rate, channels: settings.channels || audio.channels.length };
}
async function writableRate(settings: Settings, rate: number, channels: number) {
    if (await formatSupported(settings, rate, channels))
        return rate;
    if (settings.sampleRate)
        return 0;
    for (const next of rate > 44100 ? [48000, 44100] : [44100, 48000])
        if (next !== rate && await formatSupported(settings, next, channels))
            return next;
    return 0;
}
export async function encode(audio: Audio, spans: Span[], settings: Settings, signal: AbortSignal, progress: (n: number) => void, budget = 512 * 1024 * 1024): Promise<Blob> {
    const spec = outputSpec(audio, settings), channels = spec.channels;
    if (!Math.ceil(durationOf(spans) * spec.rate))
        throw new Error("There is no audio to export.");
    check(signal);
    const rate = await writableRate(settings, spec.rate, channels), total = Math.ceil(durationOf(spans) * rate);
    if (!rate)
        throw new Error("This browser cannot write that format with these settings. Choose WAV, another sample rate or another quality.");
    check(signal);
    if (settings.format === "wav") {
        const bytesPerSample = settings.bits / 8, bytes = total * channels * bytesPerSample;
        if (bytes + 44 + bytes % 2 > budget)
            throw new Error("This WAV exceeds the available output memory. Remove earlier results, shorten the recording or choose a compressed format.");
        const header = new ArrayBuffer(44), view = new DataView(header), text = (offset: number, value: string) => {
            for (let i = 0; i < value.length; i++)
                view.setUint8(offset + i, value.charCodeAt(i));
        };
        text(0, "RIFF");
        view.setUint32(4, 36 + bytes + (bytes % 2), true);
        text(8, "WAVE");
        text(12, "fmt ");
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, channels, true);
        view.setUint32(24, rate, true);
        view.setUint32(28, rate * channels * bytesPerSample, true);
        view.setUint16(32, channels * bytesPerSample, true);
        view.setUint16(34, settings.bits, true);
        text(36, "data");
        view.setUint32(40, bytes, true);
        const parts: BlobPart[] = [header];
        for (let offset = 0; offset < total; offset += CHUNK) {
            check(signal);
            const count = Math.min(CHUNK, total - offset), data = render(audio, spans, offset, count, rate, channels), buffer = new ArrayBuffer(count * channels * bytesPerSample), v = new DataView(buffer);
            let at = 0;
            for (let f = 0; f < count; f++)
                for (let c = 0; c < channels; c++) {
                    const sample = clamp(data[c][f], -1, 1);
                    if (settings.bits === 16)
                        v.setInt16(at, Math.round(sample * (sample < 0 ? 32768 : 32767)), true);
                    else {
                        const n = Math.round(sample * (sample < 0 ? 8388608 : 8388607));
                        v.setUint8(at, n & 255);
                        v.setUint8(at + 1, (n >> 8) & 255);
                        v.setUint8(at + 2, (n >> 16) & 255);
                    }
                    at += bytesPerSample;
                }
            parts.push(new Blob([buffer]));
            progress((offset + count) / total);
            await pause();
        }
        if (bytes % 2)
            parts.push(new Uint8Array(1));
        check(signal);
        return new Blob(parts, { type: "audio/wav" });
    }
    const m = await import("mediabunny");
    check(signal);
    const format = settings.format === "mp3" ? new m.Mp3OutputFormat() : settings.format === "m4a" ? new m.Mp4OutputFormat() : settings.format === "ogg" ? new m.OggOutputFormat() : settings.format === "webm" ? new m.WebMOutputFormat() : new m.FlacOutputFormat();
    const target = new m.BufferTarget(), output = new m.Output({ format, target }), source = new m.AudioSampleSource({ codec: codecOf(settings.format), bitrate: settings.bitrate * 1000 });
    output.addAudioTrack(source);
    output.setMetadataTags(settings.metadata === "keep" ? descriptiveTags(audio.tags ?? {}) : {});
    let cancelling: Promise<void> | null = null, limitError: Error | undefined;
    target.on("write", ({ end }) => {
        if (end > budget && !limitError) {
            limitError = new Error("This output exceeds the remaining batch memory. Remove earlier results or use a lower bitrate.");
            abort();
        }
    });
    const abort = () => { cancelling ??= output.cancel().catch(() => { }); };
    signal.addEventListener("abort", abort, { once: true });
    try {
        check(signal);
        await output.start();
        for (let offset = 0; offset < total; offset += CHUNK) {
            check(signal);
            const count = Math.min(CHUNK, total - offset), data = render(audio, spans, offset, count, rate, channels), planar = new Float32Array(count * channels);
            data.forEach((channel, c) => planar.set(channel, c * count));
            const sample = new m.AudioSample({ data: planar, format: "f32-planar", numberOfChannels: channels, sampleRate: rate, timestamp: offset / rate });
            try {
                await source.add(sample);
            }
            finally {
                sample.close();
            }
            progress((offset + count) / total * .98);
            await pause();
        }
        source.close();
        check(signal);
        await output.finalize();
        check(signal);
        if (limitError)
            throw limitError;
        if (!target.buffer)
            throw new Error("The browser returned an empty export.");
        const mime = { mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg", webm: "audio/webm", flac: "audio/flac" }[settings.format];
        progress(1);
        return new Blob([target.buffer], { type: mime });
    }
    catch (e) {
        abort();
        await cancelling;
        check(signal);
        throw limitError ?? e;
    }
    finally {
        signal.removeEventListener("abort", abort);
    }
}
export function filename(name: string, suffix: string, format: Format) { return `${name.replace(/\.[^.]+$/, "").replace(/[\\/\u0000-\u001f:*?"<>|]/g, "").replace(/^\.+/, "").trim().slice(0, 160) || "audio"}-${suffix}.${format}`; }
export function download(blob: Blob, name: string) { const url = URL.createObjectURL(blob), a = document.createElement("a"); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
export function timeLabel(seconds: number) { const hundredths = Math.max(0, Math.round(seconds * 100)), minutes = Math.floor(hundredths / 6000); return `${minutes}:${((hundredths % 6000) / 100).toFixed(2).padStart(5, "0")}`; }
