"use client";
import type { CanvasSink, Input, WrappedCanvas, Rotation } from "mediabunny";
import { decode, render, type Audio } from "../audio-convert/engine.ts";
import { check, MAX_OUTPUT, baseName, type Result } from "../video-convert/engine.ts";
import { clamp, durationOf, gainAt, length, ordered, outputSize, uid, type Media, type Project } from "./model.ts";
export const ACCEPT = ".mp4,.mov,.m4v,.webm,.mkv,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac";
export const MAX_PCM = 256 * 1024 ** 2, MAX_FILES = 2 * 1024 ** 3;
export type Asset = Media & {
    file: File;
    audio?: Audio;
    audioOffset: number;
    origin: number;
    fps: number;
    videoEnd: number;
};
export type Assets = Map<string, Asset>;
export const pcmBytes = (assets: Assets) => [...new Set([...assets.values()].map(a => a.audio))].reduce((n, audio) => n + (audio?.channels.reduce((n, c) => n + c.byteLength, 0) ?? 0), 0);
export const fileBytes = (assets: Assets) => [...new Set([...assets.values()].map(a => a.file))].reduce((n, file) => n + file.size, 0);
export const fileCount = (assets: Assets) => new Set([...assets.values()].map(a => a.file)).size;
export async function openMedia(file: File, signal: AbortSignal, budget: number, progress: (n: number) => void): Promise<Asset> {
    if (!/\.(mp4|mov|m4v|webm|mkv|mp3|m4a|aac|wav|ogg|opus|flac)$/i.test(file.name))
        throw new Error("Choose MP4, MOV, M4V, WebM, MKV, MP3, M4A, AAC, WAV, OGG, Opus or FLAC.");
    if (!file.size || file.size > MAX_FILES)
        throw new Error("Choose a nonempty file no larger than 2 GB.");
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
        const video = await input.getPrimaryVideoTrack(), audioTrack = await input.getPrimaryAudioTrack();
        if (!video && !audioTrack)
            throw new Error("This file has no readable video or sound track.");
        const tracks = [...(video ? [video] : []), ...(audioTrack ? [audioTrack] : [])];
        const origin = Math.max(0, await input.getFirstTimestamp(tracks)), duration = await input.computeDuration(tracks) - origin;
        if (!Number.isFinite(duration) || duration <= 0 || duration > 7200)
            throw new Error("Choose media up to two hours long with a readable duration.");
        const width = video ? await video.getDisplayWidth() : 0, height = video ? await video.getDisplayHeight() : 0;
        if (video && (!width || !height || width * height > 34000000))
            throw new Error("This video exceeds the 34 megapixel frame limit.");
        if (video && (typeof VideoDecoder === "undefined" || !await video.canDecode()))
            throw new Error("This browser cannot decode this video with WebCodecs. Try another codec or an up-to-date browser.");
        let audioOffset = 0;
        if (audioTrack) {
            const first = await audioTrack.getFirstTimestamp(), seconds = await audioTrack.computeDuration() - first;
            const required = (Math.ceil(seconds * await audioTrack.getSampleRate()) + Math.ceil(await audioTrack.getSampleRate() / 10)) * await audioTrack.getNumberOfChannels() * 4;
            if (!Number.isFinite(required) || required <= 0 || required > budget)
                throw new Error("This project would exceed 256 MB of decoded sound (about 11 minutes of stereo at 48 kHz). Use shorter files or a new project.");
            audioOffset = first - origin;
        }
        const stats = video ? await video.computePacketStats(120) : null;
        check(signal);
        progress(.05);
        const decodable = /\.m4v$/i.test(file.name) ? new File([file], file.name.replace(/\.m4v$/i, ".mp4"), { type: file.type }) : file;
        const audio = audioTrack ? await decode(decodable, signal, n => progress(.05 + n * .95)) : undefined;
        check(signal);
        if (audio && audio.channels.reduce((n, c) => n + c.byteLength, 0) > budget)
            throw new Error("Decoded sound exceeded the remaining 256 MB project budget. Choose a shorter copy.");
        const videoEnd = video ? await video.computeDuration() : 0;
        return { id: uid(), name: file.name.slice(0, 256), size: file.size, modified: file.lastModified, kind: video ? "video" : "audio", duration, width, height, file, audio, audioOffset, origin, videoEnd, fps: stats?.averagePacketRate || 30 };
    }
    finally {
        signal.removeEventListener("abort", abort);
        if (!input.disposed)
            input.dispose();
    }
}
export const manifest = (a: Asset): Media => ({ id: a.id, name: a.name, size: a.size, modified: a.modified, kind: a.kind, duration: a.duration, width: a.width, height: a.height });
export function missingMedia(p: Project, assets: Assets) { return p.sources.filter(m => p.segments.some(s => s.sourceId === m.id) && !assets.has(m.id)); }
export function mix(p: Project, assets: Assets, offset: number, count: number, rate: number) {
    const result = [new Float32Array(count), new Float32Array(count)];
    let clipped = false;
    for (const s of p.segments) {
        if (s.mute || !s.volume)
            continue;
        const a = assets.get(s.sourceId);
        if (!a?.audio)
            continue;
        const first = Math.max(0, Math.ceil((Math.max(s.at, s.at + a.audioOffset - s.start) * rate) - offset - 1e-6));
        const last = Math.min(count, Math.ceil(Math.min(s.at + length(s), s.at + a.audioOffset + a.audio.duration - s.start) * rate - offset - 1e-6));
        if (last <= first)
            continue;
        const local = (offset + first) / rate - s.at, source = Math.max(0, s.start + local - a.audioOffset);
        const data = render(a.audio, [{ source, duration: (last - first) / rate, rate: 1, gain: 1, ramps: [] }], 0, last - first, rate, 2);
        for (let f = first; f < last; f++) {
            const gain = gainAt(s, (offset + f) / rate - s.at);
            result[0][f] += data[0][f - first] * gain;
            result[1][f] += data[1][f - first] * gain;
        }
    }
    for (const channel of result)
        for (let i = 0; i < count; i++) {
            if (Math.abs(channel[i]) > 1)
                clipped = true;
            channel[i] = clamp(channel[i], -1, 1);
        }
    return { data: result, clipped };
}
type Decoder = {
    input: Input;
    sink: CanvasSink;
    stream?: AsyncGenerator<WrappedCanvas | null, void, unknown>;
    streamEnd?: number;
    nextTime: number;
    lastTime: number;
    last?: WrappedCanvas | null;
};
export class FrameRenderer {
    private decoders = new Map<string, Decoder>();
    private disposed = false;
    constructor(private canvas: HTMLCanvasElement, private assets: Assets) { }
    async paint(p: Project, time: number, sequential = false) {
        if (this.disposed)
            return;
        const context = this.canvas.getContext("2d", { alpha: false });
        if (!context)
            throw new Error("This browser cannot draw video frames.");
        const s = ordered(p, 0).find(s => time >= s.at - 1e-8 && time < s.at + length(s) - 1e-8);
        const asset = s && this.assets.get(s.sourceId);
        if (!s || !asset || asset.origin + s.start + time - s.at >= asset.videoEnd - 1e-8) {
            context.fillStyle = "black";
            context.fillRect(0, 0, this.canvas.width, this.canvas.height);
            return;
        }
        const key = JSON.stringify([s.sourceId, s.rotate, s.flip, s.crop, this.canvas.width, this.canvas.height]);
        let decoder = this.decoders.get(key);
        if (!decoder) {
            const m = await import("mediabunny");
            if (this.disposed)
                return;
            const input = new m.Input({ source: new m.BlobSource(asset.file), formats: m.ALL_FORMATS });
            try {
                const track = await input.getPrimaryVideoTrack();
                if (!track || this.disposed) {
                    input.dispose();
                    return;
                }
                const naturalRotation = await track.getRotation(), naturalFlip = await track.getFlip();
                const rotation = ((naturalRotation + (naturalFlip ? -s.rotate : s.rotate) + 360) % 360) as Rotation, flip = naturalFlip !== s.flip;
                const turned = s.rotate === 90 || s.rotate === 270, w = turned ? asset.height : asset.width, h = turned ? asset.width : asset.height;
                const left = Math.min(w - 1, Math.floor(s.crop.x * w)), top = Math.min(h - 1, Math.floor(s.crop.y * h));
                decoder = { input, sink: new m.CanvasSink(track, { width: this.canvas.width, height: this.canvas.height, fit: "contain", rotation, flip, crop: { left, top, width: Math.max(1, Math.min(w - left, Math.round(s.crop.width * w))), height: Math.max(1, Math.min(h - top, Math.round(s.crop.height * h))) }, poolSize: 2 }), nextTime: -1, lastTime: -1 };
                if (this.decoders.size >= 2) {
                    const oldest = this.decoders.keys().next().value!;
                    this.decoders.get(oldest)!.input.dispose();
                    this.decoders.delete(oldest);
                }
                this.decoders.set(key, decoder);
            }
            catch (e) {
                if (!input.disposed)
                    input.dispose();
                throw e;
            }
        }
        this.decoders.delete(key);
        this.decoders.set(key, decoder);
        const stamp = asset.origin + s.start + time - s.at, step = 1 / p.frameRate;
        let wrapped: WrappedCanvas | null;
        if (Math.abs(decoder.lastTime - stamp) < 1e-7)
            wrapped = decoder.last ?? null;
        else if (sequential) {
            if (!decoder.stream || decoder.streamEnd !== asset.origin + s.end || stamp < decoder.nextTime - step / 2 || stamp > decoder.nextTime + step * 4) {
                await decoder.stream?.return();
                function* times() {
                    for (let t = stamp; t < asset!.origin + s!.end - 1e-8; t += step)
                        yield t;
                }
                decoder.stream = decoder.sink.canvasesAtTimestamps(times());
                decoder.streamEnd = asset.origin + s.end;
                decoder.nextTime = stamp;
            }
            wrapped = null;
            while (decoder.nextTime <= stamp + step / 2) {
                const item = await decoder.stream.next();
                wrapped = item.done ? null : item.value;
                decoder.nextTime += step;
            }
        }
        else {
            await decoder.stream?.return();
            decoder.stream = undefined;
            wrapped = await decoder.sink.getCanvas(stamp);
        }
        if (this.disposed)
            return;
        decoder.last = wrapped;
        decoder.lastTime = stamp;
        context.fillStyle = "black";
        context.fillRect(0, 0, this.canvas.width, this.canvas.height);
        if (wrapped)
            context.drawImage(wrapped.canvas, 0, 0, this.canvas.width, this.canvas.height);
    }
    dispose() {
        this.disposed = true;
        for (const d of this.decoders.values())
            if (!d.input.disposed)
                d.input.dispose();
        this.decoders.clear();
    }
}
export type ExportSettings = {
    format: "mp4" | "webm";
    quality: "Low" | "Medium" | "High";
};
export async function exportTimeline(p: Project, assets: Assets, settings: ExportSettings, signal: AbortSignal, progress: (n: number) => void): Promise<Result> {
    const duration = durationOf(p);
    if (!duration)
        throw new Error("Add a clip before exporting.");
    if (missingMedia(p, assets).length)
        throw new Error("Relink the missing source files before exporting.");
    if (typeof VideoEncoder === "undefined")
        throw new Error("Export needs a browser with WebCodecs video encoding. Try an up-to-date Chrome, Edge or Safari.");
    const m = await import("mediabunny");
    check(signal);
    const { width, height } = outputSize(p), fps = p.frameRate, bitrate = { Low: 1500000, Medium: 4000000, High: 8000000 }[settings.quality];
    const sound = p.segments.some(s => !s.mute && s.volume > 0 && assets.get(s.sourceId)?.audio), audioBitrate = 192000;
    if (duration * (bitrate + (sound ? audioBitrate : 0)) / 8 * 1.25 > MAX_OUTPUT)
        throw new Error("This export could exceed 512 MB. Shorten the edit or lower export quality.");
    const codec = settings.format === "mp4" ? "avc" : await m.canEncodeVideo("vp9", { width, height, bitrate, frameRate: fps }) ? "vp9" : "vp8";
    if (!await m.canEncodeVideo(codec, { width, height, bitrate, frameRate: fps }))
        throw new Error(`This browser cannot encode ${settings.format.toUpperCase()} at ${width} × ${height}. Try WebM or a smaller resolution.`);
    const audioCodec = settings.format === "mp4" ? "aac" : "opus";
    if (sound && !await m.canEncodeAudio(audioCodec, { sampleRate: 48000, numberOfChannels: 2, bitrate: audioBitrate }))
        throw new Error("This browser cannot encode sound in this format. Choose WebM or mute every clip.");
    check(signal);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const renderer = new FrameRenderer(canvas, assets), target = new m.BufferTarget(), format = settings.format === "mp4" ? new m.Mp4OutputFormat({ fastStart: false }) : new m.WebMOutputFormat();
    const output = new m.Output({ format, target }), video = new m.CanvasSource(canvas, { codec, bitrate, keyFrameInterval: 2 });
    output.addVideoTrack(video, { frameRate: fps });
    const audio = sound ? new m.AudioSampleSource({ codec: audioCodec, bitrate: audioBitrate }) : null;
    if (audio)
        output.addAudioTrack(audio);
    let limitError: Error | null = null, cancelling: Promise<void> | undefined, clipped = false;
    const abort = () => { renderer.dispose(); cancelling ??= output.cancel().catch(() => { }); };
    target.on("write", ({ end }) => {
        if (end > MAX_OUTPUT && !limitError) {
            limitError = new Error("The output reached 512 MB. Shorten the edit or lower quality.");
            abort();
        }
    });
    signal.addEventListener("abort", abort, { once: true });
    try {
        check(signal);
        await output.start();
        let audioAt = 0;
        const frames = Math.ceil(duration * fps), totalAudio = Math.ceil(duration * 48000);
        for (let i = 0; i < frames; i++) {
            check(signal);
            if (limitError)
                throw limitError;
            const t = i / fps, end = Math.min(duration, (i + 1) / fps);
            await renderer.paint(p, t, true);
            check(signal);
            await video.add(t, end - t);
            while (audio && audioAt < Math.min(totalAudio, Math.ceil(end * 48000))) {
                check(signal);
                const count = Math.min(4096, totalAudio - audioAt, Math.ceil(end * 48000) - audioAt), mixed = mix(p, assets, audioAt, count, 48000);
                clipped ||= mixed.clipped;
                const data = new Float32Array(count * 2);
                data.set(mixed.data[0]);
                data.set(mixed.data[1], count);
                const sample = new m.AudioSample({ data, format: "f32-planar", numberOfChannels: 2, sampleRate: 48000, timestamp: audioAt / 48000 });
                try {
                    await audio.add(sample);
                }
                finally {
                    sample.close();
                }
                audioAt += count;
            }
            progress((i + 1) / frames * .98);
            if (i % 8 === 0)
                await new Promise<void>(resolve => setTimeout(resolve, 0));
        }
        video.close();
        audio?.close();
        check(signal);
        await output.finalize();
        check(signal);
        if (limitError)
            throw limitError;
        if (!target.buffer || target.buffer.byteLength > MAX_OUTPUT)
            throw new Error("The output could not fit within the 512 MB export limit.");
        progress(1);
        return { blob: new Blob([target.buffer], { type: format.mimeType }), name: `${baseName(p.sources.find(s => s.kind === "video")?.name ?? "Timeline")}-edited.${settings.format}`, description: `${width} × ${height} · ${fps} fps · ${sound ? "stereo mix" : "silent"}${clipped ? " · peaks limited; lower clip volumes for more headroom" : ""}` };
    }
    catch (e) {
        throw limitError ?? e;
    }
    finally {
        signal.removeEventListener("abort", abort);
        renderer.dispose();
        if (output.state !== "finalized") {
            abort();
            await cancelling;
        }
        canvas.width = canvas.height = 1;
    }
}
