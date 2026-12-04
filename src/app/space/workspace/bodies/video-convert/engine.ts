"use client";
import type { AudioCodec, AudioSample, Conversion, OutputFormat, VideoCodec } from "mediabunny";
import { loadMp3Encoder } from "../mp3-encoder.ts";
import { descriptiveTags } from "../image-convert/metadata.ts";
import { mediaArchive } from "../image-convert/archive.ts";
export const ACCEPT = ".mp4,.mov,.m4v,.webm,.mkv,video/mp4,video/quicktime,video/x-m4v,video/webm,video/x-matroska";
export const MAX_OUTPUT = 512 * 1024 ** 2;
export type Format = "mp4" | "webm" | "mov" | "mkv" | "gif" | "m4a" | "mp3" | "wav" | "ogg" | "webm-audio";
export type Rect = {
    x: number;
    y: number;
    width: number;
    height: number;
};
export type Options = {
    format: Format;
    resolution: "Original" | "1080p" | "720p" | "480p";
    quality: "Low" | "Medium" | "High";
    videoBitrate?: number;
    audioBitrate?: number;
    metadata?: "strip" | "keep";
    frameRate?: number;
    mute: boolean;
    volume?: number;
    start?: number;
    end?: number;
    rotate?: 0 | 90 | 180 | 270;
    flip?: boolean;
    crop?: Rect;
};
export type MediaInfo = {
    duration: number;
    width: number;
    height: number;
    videoCodec: string;
    hasAudio: boolean;
    canDecodeVideo: boolean;
};
export type Result = {
    blob: Blob;
    name: string;
    description: string;
};
type GifWriter = {
    writeFrame(data: Uint8Array, width: number, height: number, options: {
        palette: number[][];
        delay: number;
        repeat: number;
    }): void;
    finish(): void;
    bytes(): Uint8Array;
    bytesView(): Uint8Array;
};
const isAudio = (format: Format) => ["m4a", "mp3", "wav", "ogg", "webm-audio"].includes(format);
const plainSentence = (text: string) => /^[A-Z][^]*[.!?]$/.test(text) && !/[a-z]\.[a-z]|\(\)|[`{}<>]|\b[a-z]+[A-Z][a-zA-Z]*\b/.test(text);
export const errorText = (error: unknown) => error instanceof Error && plainSentence(error.message) ? error.message : "This video could not be processed. Try another file or format.";
export const sizeText = (bytes: number) => bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${(bytes / 1024 ** 2).toFixed(1)} MB`;
export const baseName = (name: string) => name.replace(/\.[^.]+$/, "").replace(/[\\/\u0000-\u001f:*?"<>|]/g, "").replace(/^\.+/, "").trim().slice(0, 160) || "video";
export function check(signal: AbortSignal) {
    if (signal.aborted)
        throw new DOMException("Cancelled", "AbortError");
}
function validate(file: File) {
    if (!/\.(mp4|mov|m4v|webm|mkv)$/i.test(file.name))
        throw new Error("Choose MP4, MOV, M4V, WebM or MKV. Older video formats are not supported.");
    if (!file.size || file.size > 2 * 1024 ** 3)
        throw new Error("Choose a nonempty video no larger than 2 GB.");
}
async function open(file: File) {
    validate(file);
    const m = await import("mediabunny");
    return new m.Input({ source: new m.BlobSource(file), formats: [m.MP4, m.QTFF, m.MATROSKA, m.WEBM] });
}
export async function inspectVideo(file: File, signal: AbortSignal): Promise<MediaInfo> {
    check(signal);
    const input = await open(file);
    const abort = () => input.dispose();
    signal.addEventListener("abort", abort, { once: true });
    try {
        check(signal);
        const track = await input.getPrimaryVideoTrack();
        if (!track)
            throw new Error("This file has no readable video track.");
        const duration = await input.computeDuration();
        if (!Number.isFinite(duration) || duration <= 0 || duration > 7200)
            throw new Error("Choose a video with a readable duration of up to two hours.");
        const width = await track.getDisplayWidth(), height = await track.getDisplayHeight();
        if (!width || !height || width * height > 34000000)
            throw new Error("This video exceeds the local editor’s 34 megapixel frame limit.");
        const info = { duration, width, height, videoCodec: await track.getCodec() ?? "unknown", hasAudio: !!await input.getPrimaryAudioTrack(), canDecodeVideo: typeof VideoDecoder !== "undefined" && await track.canDecode() };
        check(signal);
        return info;
    }
    finally {
        signal.removeEventListener("abort", abort);
        input.dispose();
    }
}
async function videoCodec(m: typeof import("mediabunny"), format: OutputFormat, options: Options, width: number, height: number, bitrate: number) {
    const order: VideoCodec[] = options.format === "webm" ? ["vp9", "vp8"] : options.format === "mkv" ? ["avc", "vp9", "vp8", "hevc", "av1"] : ["avc", "hevc", "av1"];
    for (const codec of order)
        if (format.getSupportedCodecs().includes(codec) && await m.canEncodeVideo(codec, { width, height, bitrate, frameRate: options.frameRate }))
            return codec;
    const webm = await m.canEncodeVideo("vp9", { width, height, bitrate }) || await m.canEncodeVideo("vp8", { width, height, bitrate });
    throw new Error(`This browser cannot encode ${options.format.toUpperCase()} at this size.${webm ? " Choose WebM output, or a smaller resolution." : " Try a smaller resolution or a browser with WebCodecs video encoding."}`);
}
async function audioCodec(m: typeof import("mediabunny"), format: OutputFormat, kind: Format, bitrate: number) {
    if (kind === "mp3" && !await m.canEncodeAudio("mp3")) {
        await loadMp3Encoder();
    }
    const order: AudioCodec[] = kind === "wav" ? ["pcm-s16"] : kind === "mp3" ? ["mp3"] : kind === "m4a" ? ["aac"] : ["webm", "webm-audio", "ogg"].includes(kind) ? ["opus"] : ["aac", "opus", "mp3"];
    for (const codec of order)
        if (format.getSupportedCodecs().includes(codec) && await m.canEncodeAudio(codec, { numberOfChannels: 2, sampleRate: 48000, bitrate }))
            return codec;
    throw new Error(`This browser cannot encode sound for ${kind.toUpperCase()}. Choose WAV or OGG for sound only, WebM for video, or remove sound.`);
}
export function encodingRates(options: Options) {
    return { videoBitrate: options.videoBitrate ?? { Low: 1500000, Medium: 4000000, High: 8000000 }[options.quality],
        audioBitrate: options.audioBitrate ?? { Low: 96000, Medium: 160000, High: 256000 }[options.quality] };
}
export function estimatedVideoSize(duration: number, options: Options, hasAudio = true): number | undefined {
    if (options.format === "gif" || !Number.isFinite(duration) || duration <= 0)
        return undefined;
    const { videoBitrate, audioBitrate } = encodingRates(options), soundOnly = isAudio(options.format);
    return duration * ((soundOnly ? 0 : videoBitrate) + (hasAudio && (!options.mute || soundOnly) ? options.format === "wav" ? 48000 * 2 * 16 : audioBitrate : 0)) / 8;
}
export async function convertVideo(file: File, options: Options, signal: AbortSignal, progress: (value: number) => void, known?: MediaInfo, budget = MAX_OUTPUT): Promise<Result> {
    check(signal);
    const info = known ?? await inspectVideo(file, signal), soundOnly = isAudio(options.format);
    if (!soundOnly && !info.canDecodeVideo)
        throw new Error(`This browser cannot decode ${info.videoCodec} video with WebCodecs. Try a different browser or extract sound only.`);
    if (!soundOnly && options.format !== "gif" && typeof VideoEncoder === "undefined")
        throw new Error("This browser has no WebCodecs video encoder. GIF and sound-only output may still work.");
    if (soundOnly && !info.hasAudio)
        throw new Error("This video has no sound track to extract.");
    if (options.format === "gif")
        return gifVideo(file, options, info, signal, progress, budget);
    const m = await import("mediabunny");
    check(signal);
    const format = options.format === "mp4" || options.format === "m4a" ? new m.Mp4OutputFormat({ fastStart: false }) : options.format === "webm" || options.format === "webm-audio" ? new m.WebMOutputFormat() : options.format === "mov" ? new m.MovOutputFormat({ fastStart: false }) : options.format === "mkv" ? new m.MkvOutputFormat() : options.format === "ogg" ? new m.OggOutputFormat() : options.format === "wav" ? new m.WavOutputFormat() : new m.Mp3OutputFormat();
    const start = options.start ?? 0, end = options.end ?? info.duration, duration = end - start;
    if (!Number.isFinite(duration) || start < 0 || end > info.duration || duration <= 0)
        throw new Error("Choose a valid start and end time.");
    const turned = options.rotate === 90 || options.rotate === 270, crop = options.crop ?? { x: 0, y: 0, width: 1, height: 1 };
    const sourceWidth = turned ? info.height : info.width, sourceHeight = turned ? info.width : info.height;
    const cropWidth = Math.max(2, Math.round(sourceWidth * crop.width)), cropHeight = Math.max(2, Math.round(sourceHeight * crop.height));
    const maxEdge = options.resolution === "Original" ? Infinity : parseInt(options.resolution) * 16 / 9;
    const maxShort = options.resolution === "Original" ? Infinity : parseInt(options.resolution);
    const scale = Math.min(1, maxEdge / Math.max(cropWidth, cropHeight), maxShort / Math.min(cropWidth, cropHeight));
    const width = Math.max(2, Math.floor(cropWidth * scale / 2) * 2), height = Math.max(2, Math.floor(cropHeight * scale / 2) * 2);
    const { videoBitrate, audioBitrate } = encodingRates(options);
    if (!Number.isFinite(videoBitrate) || videoBitrate < 250000 || videoBitrate > 50000000 || !Number.isFinite(audioBitrate) || audioBitrate < 32000 || audioBitrate > 320000)
        throw new Error("Choose a video bitrate from 0.25 to 50 Mbps and audio from 32 to 320 kbps.");
    const keepAudio = info.hasAudio && (!options.mute || soundOnly);
    const estimate = estimatedVideoSize(duration, options, info.hasAudio)! * 1.25;
    if (budget <= 0 || estimate > budget)
        throw new Error("This export could exceed the 512 MB output limit. Trim it, lower quality, or remove earlier results.");
    const vc = soundOnly ? undefined : await videoCodec(m, format, options, width, height, videoBitrate);
    const ac = keepAudio ? await audioCodec(m, format, options.format, audioBitrate) : undefined;
    check(signal);
    const input = await open(file), target = new m.BufferTarget(), output = new m.Output({ format, target });
    const volume = Math.max(0, Math.min(1, options.volume ?? 1));
    let conversion: Conversion | undefined, limitError: Error | undefined;
    target.on("write", ({ end }) => {
        if (end > budget && !limitError) {
            limitError = new Error("The output exceeds the local output limit. Trim it or lower quality.");
            if (conversion)
                void conversion.cancel().catch(() => { });
        }
    });
    const abort = () => {
        if (conversion)
            void conversion.cancel().catch(() => { });
        else
            input.dispose();
    };
    signal.addEventListener("abort", abort, { once: true });
    try {
        check(signal);
        const audio = await input.getPrimaryAudioTrack();
        if (keepAudio && audio && !await audio.canDecode())
            throw new Error("This browser cannot decode the sound in this video. Remove sound or try a different browser.");
        conversion = await m.Conversion.init({ input, output, tracks: "primary", copy: false, trim: { start, end }, tags: options.metadata === "keep" ? descriptiveTags : {}, showWarnings: false,
            video: soundOnly ? { discard: true } : { codec: vc, width, height, fit: "fill", rotate: options.rotate, flip: options.flip, crop: { left: Math.round(crop.x * sourceWidth), top: Math.round(crop.y * sourceHeight), width: cropWidth, height: cropHeight }, allowTransformationMetadata: false, bitrate: videoBitrate, frameRate: options.frameRate },
            audio: keepAudio ? { codec: ac, bitrate: audioBitrate, numberOfChannels: 2, sampleRate: 48000, process: volume === 1 ? undefined : (sample: AudioSample) => {
                    check(signal);
                    const data = new Float32Array(sample.numberOfFrames * sample.numberOfChannels);
                    sample.copyTo(data, { planeIndex: 0, format: "f32" });
                    for (let i = 0; i < data.length; i++)
                        data[i] *= volume;
                    return new m.AudioSample({ data, format: "f32", numberOfChannels: sample.numberOfChannels, sampleRate: sample.sampleRate, timestamp: sample.timestamp });
                } } : { discard: true } });
        check(signal);
        if (!conversion.isValid || conversion.discardedTracks.some(track => track.reason !== "discarded_by_user"))
            throw new Error("This browser cannot read or write one of the selected tracks. Choose WebM, remove sound, or use sound-only output.");
        conversion.onProgress = value => {
            if (!signal.aborted)
                progress(Math.min(.99, value));
        };
        await conversion.execute();
        check(signal);
        if (limitError)
            throw limitError;
        if (!target.buffer || target.buffer.byteLength > budget)
            throw new Error("The output exceeds the local output limit. Trim it or lower quality.");
        const ext = options.format === "m4a" ? "m4a" : options.format === "webm-audio" ? "webm" : format.fileExtension.replace(/^\./, "");
        progress(1);
        return { blob: new Blob([target.buffer], { type: options.format === "m4a" ? "audio/mp4" : options.format === "webm-audio" ? "audio/webm" : format.mimeType }), name: `${baseName(file.name)}-converted.${ext}`, description: [options.format.toUpperCase(), vc?.toUpperCase(), ac?.toUpperCase(), !soundOnly && !keepAudio ? "silent" : undefined].filter(Boolean).join(" · ") };
    }
    catch (error) {
        throw limitError ?? error;
    }
    finally {
        signal.removeEventListener("abort", abort);
        if (conversion && conversion.state !== "done")
            await conversion.cancel().catch(() => { });
        if (output.state !== "finalized")
            await output.cancel().catch(() => { });
        input.dispose();
    }
}
export async function thumbnails(file: File, info: MediaInfo, signal: AbortSignal): Promise<string[]> {
    const m = await import("mediabunny"), input = await open(file), urls: string[] = [];
    const abort = () => input.dispose();
    signal.addEventListener("abort", abort, { once: true });
    try {
        check(signal);
        const track = await input.getPrimaryVideoTrack();
        if (!track || !info.canDecodeVideo)
            return [];
        const sink = new m.CanvasSink(track, { width: 144, height: 82, fit: "cover", poolSize: 1 });
        for await (const frame of sink.canvasesAtTimestamps(Array.from({ length: 7 }, (_, i) => info.duration * i / 7))) {
            check(signal);
            if (!frame)
                continue;
            const blob = await canvasBlob(frame.canvas, "image/jpeg");
            check(signal);
            urls.push(URL.createObjectURL(blob));
        }
        return urls;
    }
    catch (error) {
        urls.forEach(url => URL.revokeObjectURL(url));
        throw error;
    }
    finally {
        signal.removeEventListener("abort", abort);
        input.dispose();
    }
}
function canvasBlob(canvas: HTMLCanvasElement | OffscreenCanvas, type: string): Promise<Blob> {
    if ("convertToBlob" in canvas)
        return canvas.convertToBlob({ type, quality: .7 });
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("This browser cannot create timeline thumbnails.")), type, .7));
}
async function gifVideo(file: File, options: Options, info: MediaInfo, signal: AbortSignal, progress: (value: number) => void, budget: number): Promise<Result> {
    const start = options.start ?? 0, duration = (options.end ?? info.duration) - start;
    if (duration <= 0 || duration > 15)
        throw new Error("GIF output supports clips up to 15 seconds. Trim the video first or choose a video format.");
    if (budget < 32 * 1024 ** 2)
        throw new Error("Remove earlier results before creating a GIF.");
    const m = await import("mediabunny"), { GIFEncoder, quantize, applyPalette } = await import("gifenc");
    check(signal);
    const input = await open(file), abort = () => input.dispose();
    signal.addEventListener("abort", abort, { once: true });
    try {
        check(signal);
        const track = await input.getPrimaryVideoTrack();
        if (!track)
            throw new Error("This file has no video track.");
        const scale = Math.min(1, (options.resolution === "480p" ? 480 : 640) / Math.max(info.width, info.height));
        const width = Math.max(1, Math.round(info.width * scale)), height = Math.max(1, Math.round(info.height * scale)), fps = options.frameRate === 15 ? 15 : 10;
        const sink = new m.CanvasSink(track, { width, height, fit: "fill", poolSize: 1 }), gif = GIFEncoder() as GifWriter;
        const blank = document.createElement("canvas");
        blank.width = width;
        blank.height = height;
        const blankContext = blank.getContext("2d");
        if (!blankContext)
            throw new Error("This browser cannot create GIF frames.");
        blankContext.fillStyle = "#000";
        blankContext.fillRect(0, 0, width, height);
        const count = Math.ceil(duration * fps);
        let n = 0;
        for await (const frame of sink.canvasesAtTimestamps(Array.from({ length: count }, (_, i) => start + i / fps))) {
            check(signal);
            const ctx = (frame?.canvas ?? blank).getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
            if (!ctx)
                throw new Error("This browser cannot read video frames for GIF output.");
            const data = ctx.getImageData(0, 0, width, height).data, palette = quantize(data, options.quality === "Low" ? 64 : options.quality === "Medium" ? 128 : 256);
            gif.writeFrame(applyPalette(data, palette), width, height, { palette, delay: Math.min(1 / fps, duration - n / fps) * 1000, repeat: 0 });
            if (gif.bytesView().byteLength > Math.min(budget, 64 * 1024 ** 2))
                throw new Error("This GIF is too large. Use lower quality or a shorter clip.");
            progress(++n / count * .99);
            await new Promise(resolve => setTimeout(resolve, 0));
        }
        check(signal);
        gif.finish();
        progress(1);
        return { blob: new Blob([new Uint8Array(gif.bytes())], { type: "image/gif" }), name: `${baseName(file.name)}-converted.gif`, description: `GIF · ${width} × ${height} · ${fps} fps · silent` };
    }
    finally {
        signal.removeEventListener("abort", abort);
        input.dispose();
    }
}
export function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob), link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export async function zipResults(results: Result[], signal: AbortSignal): Promise<Blob> {
    if (results.reduce((n, r) => n + r.blob.size, 0) > 100 * 1024 ** 2)
        throw new Error("Download large results individually. ZIP is limited to 100 MB.");
    return mediaArchive(results, signal);
}
