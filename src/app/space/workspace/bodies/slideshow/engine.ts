"use client";
import { imageDimensions } from "../photo-editor/intake.ts";
export type Slide = {
    id: string;
    name: string;
    bitmap: ImageBitmap;
    thumbnail: string;
    duration: number;
    caption: string;
    fit?: "Fill" | "Fit";
    x?: number;
    y?: number;
};
export type Settings = {
    ratio: "16:9" | "9:16" | "1:1";
    resolution: "720p" | "1080p";
    transition: "cut" | "fade" | "slide";
    zoom: boolean;
    format: "mp4" | "webm";
    volume?: number;
    musicStart?: number;
};
export const PHOTO_ACCEPT = ".jpg,.jpeg,.png,.webp,.avif";
export const MUSIC_ACCEPT = ".mp3,.m4a,.aac,.wav,.ogg,.opus,.webm,.flac";
export const MAX_PHOTOS = 30, MAX_PIXELS = 32000000, MAX_SECONDS = 180;
const MAX_OUTPUT = 256 * 1024 ** 2;
export const durationOf = (slides: Slide[]) => slides.reduce((n, s) => n + s.duration, 0);
export const check = (signal: AbortSignal) => {
    if (signal.aborted)
        throw new DOMException("Cancelled", "AbortError");
};
export const message = (e: unknown) => e instanceof Error ? e.message : "This file could not be processed. Try another file or browser.";
export function dimensions(settings: Settings) {
    const short = settings.resolution === "1080p" ? 1080 : 720, long = short * 16 / 9;
    return settings.ratio === "1:1" ? { width: short, height: short } : settings.ratio === "9:16" ? { width: short, height: long } : { width: long, height: short };
}
export function release(slide: Slide) { slide.bitmap.close(); URL.revokeObjectURL(slide.thumbnail); }
export async function openPhoto(file: File, signal: AbortSignal): Promise<Slide> {
    if (!/\.(jpe?g|png|webp|avif)$/i.test(file.name))
        throw new Error(`${file.name}: choose JPG, PNG, WebP or AVIF.`);
    if (!file.size || file.size > 20 * 1024 ** 2)
        throw new Error(`${file.name}: choose a nonempty photo up to 20 MB.`);
    if (typeof createImageBitmap !== "function")
        throw new Error("This browser cannot decode photos for the slideshow. Try an up-to-date browser.");
    const size = await imageDimensions(file);
    check(signal);
    if (size && (!size.width || !size.height || size.width * size.height > 40000000))
        throw new Error(`${file.name}: use a photo up to 40 megapixels.`);
    let bitmap: ImageBitmap | null = null;
    try {
        bitmap = await createImageBitmap(file);
        check(signal);
        if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 40000000)
            throw new Error(`${file.name}: use a photo up to 40 megapixels.`);
        const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
        if (scale < 1) {
            const small = await createImageBitmap(bitmap, { resizeWidth: Math.max(1, Math.round(bitmap.width * scale)), resizeHeight: Math.max(1, Math.round(bitmap.height * scale)), resizeQuality: "high" });
            bitmap.close();
            bitmap = small;
            check(signal);
        }
        const canvas = document.createElement("canvas");
        canvas.width = 160;
        canvas.height = 100;
        const ctx = canvas.getContext("2d");
        if (!ctx)
            throw new Error("This browser cannot draw a slideshow.");
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const thumb = await new Promise<Blob | null>(r => canvas.toBlob(r, "image/jpeg", .75));
        check(signal);
        if (!thumb)
            throw new Error("This browser cannot create photo previews.");
        return { id: crypto.randomUUID(), name: file.name, bitmap, thumbnail: URL.createObjectURL(thumb), duration: 3, caption: "" };
    }
    catch (e) {
        bitmap?.close();
        if (signal.aborted)
            check(signal);
        throw new Error(`${file.name}: ${message(e)} The browser may not support this image format.`);
    }
}
export async function openMusic(file: File, signal: AbortSignal): Promise<AudioBuffer> {
    if (!/\.(mp3|m4a|aac|wav|ogg|opus|webm|flac)$/i.test(file.name) || !file.size || file.size > 30 * 1024 ** 2)
        throw new Error("Choose MP3, M4A, AAC, WAV, OGG, Opus, WebM or FLAC audio up to 30 MB.");
    if (typeof AudioContext === "undefined")
        throw new Error("This browser cannot decode local music.");
    const context = new AudioContext({ sampleRate: 48000 });
    try {
        const audio = await context.decodeAudioData(await file.arrayBuffer());
        check(signal);
        if (!audio.duration || audio.duration > 600 || audio.numberOfChannels > 2 || audio.length * audio.numberOfChannels > 60000000)
            throw new Error("Use mono or stereo music up to ten minutes (60 million decoded samples).");
        return audio;
    }
    catch (e) {
        check(signal);
        throw new Error(`Music could not be opened: ${message(e)} Try a browser-supported audio format.`);
    }
    finally {
        void context.close().catch(() => { });
    }
}
function caption(ctx: CanvasRenderingContext2D, text: string, width: number, height: number) {
    if (!text.trim())
        return;
    const font = Math.round(Math.min(width, height) * .045), padding = font * .7, max = width * .88;
    ctx.font = `500 ${font}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const lines: string[] = [];
    let line = "";
    for (const character of Array.from(text.replace(/\s+/g, " "))) {
        if (ctx.measureText(line + character).width > max && line) {
            lines.push(line.trim());
            line = "";
        }
        line += character;
    }
    if (line)
        lines.push(line.trim());
    const shown = lines.slice(0, 3);
    if (lines.length > 3)
        shown[2] = shown[2].slice(0, -1) + "…";
    const blockHeight = shown.length * font * 1.3 + padding * 2, y = height - blockHeight - height * .04;
    ctx.fillStyle = "rgba(0,0,0,.65)";
    ctx.fillRect(width * .04, y, width * .92, blockHeight);
    ctx.fillStyle = "#fff";
    shown.forEach((s, i) => ctx.fillText(s, width / 2, y + padding + i * font * 1.3, max));
}
export function drawFrame(canvas: HTMLCanvasElement, slides: Slide[], settings: Settings, time: number) {
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx)
        throw new Error("This browser cannot draw the slideshow.");
    const w = canvas.width, h = canvas.height;
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
    if (!slides.length)
        return;
    let at = Math.max(0, Math.min(time, durationOf(slides) - .001)), index = 0;
    while (index < slides.length - 1 && at >= slides[index].duration)
        at -= slides[index++].duration;
    const current = slides[index], next = slides[index + 1], fade = Math.min(.6, current.duration / 3), mix = next && settings.transition !== "cut" ? Math.max(0, (at - current.duration + fade) / fade) : 0;
    const paint = (s: Slide, phase: number, x: number, alpha: number) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x, 0);
        ctx.beginPath();
        ctx.rect(0, 0, w, h);
        ctx.clip();
        const zoom = settings.zoom ? 1 + .12 * Math.max(0, Math.min(1, phase)) : 1;
        const scale = (s.fit === "Fit" ? Math.min(w / s.bitmap.width, h / s.bitmap.height) : Math.max(w / s.bitmap.width, h / s.bitmap.height)) * (s.fit === "Fit" ? 1 : zoom), iw = s.bitmap.width * scale, ih = s.bitmap.height * scale;
        ctx.drawImage(s.bitmap, (w - iw) * (1 - (s.x ?? 0)) / 2, (h - ih) * (1 - (s.y ?? 0)) / 2, iw, ih);
        caption(ctx, s.caption, w, h);
        ctx.restore();
    };
    paint(current, at / current.duration, settings.transition === "slide" ? -mix * w : 0, 1);
    if (next && mix > 0)
        paint(next, 0, settings.transition === "slide" ? (1 - mix) * w : 0, settings.transition === "fade" ? mix : 1);
}
function audioChunk(audio: AudioBuffer, start: number, duration: number, length: number, offsetSeconds = 0, volume = 1): AudioBuffer {
    const end = Math.min(length, audio.duration - offsetSeconds), count = Math.max(1, Math.round(duration * audio.sampleRate));
    const out = new AudioBuffer({ length: count, numberOfChannels: audio.numberOfChannels, sampleRate: audio.sampleRate });
    const offset = Math.round((start + offsetSeconds) * audio.sampleRate), fade = Math.min(2, end);
    for (let channel = 0; channel < audio.numberOfChannels; channel++) {
        const source = audio.getChannelData(channel), dest = out.getChannelData(channel);
        for (let i = 0; i < count; i++) {
            const t = start + i / audio.sampleRate;
            dest[i] = (source[offset + i] ?? 0) * volume * Math.min(1, Math.max(0, (end - t) / fade));
        }
    }
    return out;
}
export async function exportSlideshow(slides: Slide[], settings: Settings, music: AudioBuffer | null, signal: AbortSignal, progress: (n: number) => void): Promise<Blob> {
    const duration = durationOf(slides), musicStart = Math.max(0, Math.min(settings.musicStart ?? 0, Math.max(0, (music?.duration ?? 0) - .1))), musicDuration = Math.max(0, (music?.duration ?? 0) - musicStart);
    check(signal);
    if (!slides.length || duration > MAX_SECONDS)
        throw new Error(`Use at least one slide and keep the slideshow within ${MAX_SECONDS} seconds.`);
    if (typeof VideoEncoder === "undefined")
        throw new Error("This browser has no WebCodecs video encoder. Preview works; export needs a browser with video encoding.");
    const m = await import("mediabunny");
    check(signal);
    const { width, height } = dimensions(settings), bitrate = settings.resolution === "1080p" ? 6000000 : 3000000;
    const videoCodec = settings.format === "mp4" ? "avc" : "vp9", audioCodec = settings.format === "mp4" ? "aac" : "opus";
    if (!await m.canEncodeVideo(videoCodec, { width, height, bitrate, frameRate: 30 }))
        throw new Error(`This browser cannot encode ${settings.format === "mp4" ? "H.264 MP4" : "VP9 WebM"} at this size. Try the other format or 720p.`);
    if (music && !await m.canEncodeAudio(audioCodec, { numberOfChannels: music.numberOfChannels, sampleRate: music.sampleRate, bitrate: 128000 }))
        throw new Error(`This browser cannot encode ${audioCodec.toUpperCase()} music. Try the other video format or remove music.`);
    check(signal);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const target = new m.BufferTarget(), output = new m.Output({ format: settings.format === "mp4" ? new m.Mp4OutputFormat({ fastStart: false }) : new m.WebMOutputFormat(), target });
    const video = new m.CanvasSource(canvas, { codec: videoCodec, bitrate, keyFrameInterval: 2 });
    const audio = music ? new m.AudioBufferSource({ codec: audioCodec, bitrate: 128000 }) : null;
    output.addVideoTrack(video, { frameRate: 30 });
    if (audio)
        output.addAudioTrack(audio);
    let limitError: Error | null = null;
    target.on("write", ({ end }) => {
        if (end > MAX_OUTPUT && !limitError) {
            limitError = new Error("The export exceeds 256 MB. Use fewer slides or 720p.");
            void output.cancel().catch(() => { });
        }
    });
    const abort = () => { void output.cancel().catch(() => { }); };
    signal.addEventListener("abort", abort, { once: true });
    try {
        check(signal);
        await output.start();
        const frames = Math.ceil(duration * 30);
        let audioAt = 0, audioClosed = false;
        for (let frame = 0; frame < frames; frame++) {
            check(signal);
            if (limitError)
                throw limitError;
            const time = frame / 30;
            drawFrame(canvas, slides, settings, time);
            await video.add(time, Math.min(1 / 30, duration - time));
            if (music && audio && !audioClosed && audioAt < Math.min(duration, musicDuration) && audioAt <= time + 1 / 30) {
                const length = Math.min(1, duration - audioAt, musicDuration - audioAt);
                await audio.add(audioChunk(music, audioAt, length, duration, musicStart, (settings.volume ?? 100) / 100));
                audioAt += length;
                if (audioAt >= Math.min(duration, musicDuration) - .00001) {
                    audio.close();
                    audioClosed = true;
                }
            }
            if (frame % 8 === 0 || frame === frames - 1)
                progress((frame + 1) / frames * .97);
            if (frame % 8 === 0)
                await new Promise<void>(r => setTimeout(r, 0));
        }
        video.close();
        if (!audioClosed)
            audio?.close();
        check(signal);
        await output.finalize();
        check(signal);
        if (limitError)
            throw limitError;
        if (!target.buffer || target.buffer.byteLength > MAX_OUTPUT)
            throw new Error("The slideshow could not be written within the 256 MB output limit.");
        progress(1);
        return new Blob([target.buffer], { type: settings.format === "mp4" ? "video/mp4" : "video/webm" });
    }
    catch (e) {
        check(signal);
        throw limitError ?? e;
    }
    finally {
        signal.removeEventListener("abort", abort);
        if (output.state !== "finalized")
            await output.cancel().catch(() => { });
        canvas.width = 1;
        canvas.height = 1;
    }
}
