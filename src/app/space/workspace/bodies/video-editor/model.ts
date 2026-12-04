import type { Options, Rect } from "../video-convert/engine.ts";
export type Ratio = "Free" | "1:1" | "4:5" | "9:16" | "16:9" | "4:3";
export type Edit = {
    start: number;
    end: number;
    rotate: 0 | 90 | 180 | 270;
    flip: boolean;
    crop: Rect;
    ratio: Ratio;
    resolution: Options["resolution"];
    mute: boolean;
    volume: number;
};
export type Media = {
    id: string;
    name: string;
    size: number;
    modified: number;
    kind: "video" | "audio";
    duration: number;
    width: number;
    height: number;
};
export type Placement = {
    track: number;
    at: number;
};
export type Segment = Edit & {
    id: string;
    sourceId: string;
    kind: Media["kind"];
    track: number;
    at: number;
    fadeIn: number;
    fadeOut: number;
    fadeOffset?: number;
    fadeDuration?: number;
};
export type Project = Edit & {
    version: 2;
    sources: Media[];
    segments: Segment[];
    frameRate: number;
};
export const FULL: Rect = { x: 0, y: 0, width: 1, height: 1 };
export const MAX_SEGMENTS = 300, MAX_SOURCES = 32, MAX_TRACKS = 8, MAX_DURATION = 7200;
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export const uid = () => crypto.randomUUID();
export const initial = (duration = 0): Edit => ({ start: 0, end: duration, rotate: 0, flip: false, crop: { ...FULL }, ratio: "Free", resolution: "Original", mute: false, volume: 1 });
export const empty = (): Project => ({ ...initial(), version: 2, sources: [], segments: [], frameRate: 30 });
export const length = (s: Segment) => s.end - s.start;
export const durationOf = (p: Project) => p.segments.reduce((n, s) => Math.max(n, s.at + length(s)), 0);
export const ordered = (p: Project, track: number) => p.segments.filter(s => s.track === track).sort((a, b) => a.at - b.at);
export const frame = (time: number, fps: number) => Math.round(time * fps) / fps;
export function segment(media: Media, at: number, track = 0): Segment {
    return { ...initial(media.duration), id: uid(), sourceId: media.id, kind: media.kind, track, at, fadeIn: 0, fadeOut: 0 };
}
export function patch(p: Project, id: string, values: Partial<Segment>): Project {
    return { ...p, segments: p.segments.map(s => s.id === id ? { ...s, ...values } : s) };
}
export function split(p: Project, id: string, time: number): Project {
    const s = p.segments.find(s => s.id === id);
    if (!s || p.segments.length >= MAX_SEGMENTS)
        return p;
    const local = frame(time, p.frameRate) - s.at;
    if (local < 1 / p.frameRate - 1e-6 || length(s) - local < 1 / p.frameRate - 1e-6)
        return p;
    const envelope = { fadeDuration: s.fadeDuration ?? length(s), fadeOffset: s.fadeOffset ?? 0 };
    return { ...p, segments: p.segments.flatMap(item => item.id !== id ? [item] : [
            { ...s, ...envelope, end: s.start + local },
            { ...s, ...envelope, id: uid(), start: s.start + local, at: s.at + local, fadeOffset: envelope.fadeOffset + local }
        ]) };
}
export function removeRange(p: Project, track: number, from: number, to: number, ripple: boolean): Project {
    const a = Math.max(0, Math.min(from, to)), b = Math.max(from, to);
    if (b <= a)
        return p;
    const segments: Segment[] = [];
    for (const s of p.segments) {
        if (s.track !== track || s.at + length(s) <= a) {
            segments.push(s);
            continue;
        }
        if (s.at >= b) {
            segments.push({ ...s, at: s.at - (ripple ? b - a : 0) });
            continue;
        }
        const end = s.at + length(s), env = { fadeDuration: s.fadeDuration ?? length(s), fadeOffset: s.fadeOffset ?? 0 };
        if (s.at < a)
            segments.push({ ...s, ...env, end: s.start + a - s.at });
        if (end > b)
            segments.push({ ...s, ...env, id: s.at < a ? uid() : s.id, start: s.start + b - s.at, at: ripple ? a : b, fadeOffset: env.fadeOffset + b - s.at });
    }
    return { ...p, segments };
}
export function trim(p: Project, id: string, side: "start" | "end", time: number): Project {
    const s = p.segments.find(s => s.id === id), media = s && p.sources.find(m => m.id === s.sourceId);
    if (!s || !media)
        return p;
    const row = ordered(p, s.track), index = row.findIndex(item => item.id === id), prev = row[index - 1], next = row[index + 1], min = 1 / p.frameRate;
    if (side === "start") {
        const at = clamp(time, Math.max(0, s.at - s.start, prev ? prev.at + length(prev) : 0), s.at + length(s) - min);
        return patch(p, id, { at, start: s.start + at - s.at, fadeOffset: undefined, fadeDuration: undefined });
    }
    const end = clamp(time, s.at + min, Math.min(s.at + media.duration - s.start, next?.at ?? MAX_DURATION));
    return patch(p, id, { end: s.start + end - s.at, fadeOffset: undefined, fadeDuration: undefined });
}
export function trimStart(p: Project, id: string, time: number, ripple: boolean): Project {
    const s = p.segments.find(s => s.id === id);
    if (!s || !ripple || time <= s.at)
        return trim(p, id, "start", time);
    return removeRange(p, s.track, s.at, Math.min(time, s.at + length(s) - 1 / p.frameRate), true);
}
export function move(p: Project, id: string, at: number, track?: number): Project {
    const s = p.segments.find(s => s.id === id);
    if (!s)
        return p;
    const target = s.kind === "video" ? 0 : clamp(track ?? s.track, 1, MAX_TRACKS);
    at = clamp(at, 0, MAX_DURATION - length(s));
    if (p.segments.some(other => other.id !== id && other.track === target && at < other.at + length(other) - 1e-6 && at + length(s) > other.at + 1e-6))
        return p;
    return patch(p, id, { at, track: target });
}
export function reorder(p: Project, id: string, direction: -1 | 1): Project {
    const s = p.segments.find(s => s.id === id);
    if (!s)
        return p;
    const row = ordered(p, s.track), index = row.findIndex(s => s.id === id), other = row[index + direction];
    if (!other)
        return p;
    const left = direction < 0 ? other : s, right = direction < 0 ? s : other, gap = Math.max(0, right.at - left.at - length(left));
    return { ...p, segments: p.segments.map(item => item.id === right.id ? { ...item, at: left.at } : item.id === left.id ? { ...item, at: left.at + length(right) + gap } : item) };
}
export function gainAt(s: Segment, local: number) {
    const at = local + (s.fadeOffset ?? 0), total = s.fadeDuration ?? length(s);
    return (s.mute ? 0 : s.volume) * (s.fadeIn ? clamp(at / s.fadeIn, 0, 1) : 1) * (s.fadeOut ? clamp((total - at) / s.fadeOut, 0, 1) : 1);
}
export function outputSize(p: Project) {
    const first = ordered(p, 0)[0], source = p.sources.find(m => m.id === first?.sourceId);
    const turned = first?.rotate === 90 || first?.rotate === 270;
    const w = source ? (turned ? source.height : source.width) * first.crop.width : 1280, h = source ? (turned ? source.width : source.height) * first.crop.height : 720;
    const short = p.resolution === "Original" ? 2160 : parseInt(p.resolution), scale = Math.min(1, short / Math.min(w, h), short * 16 / 9 / Math.max(w, h));
    return { width: Math.max(2, Math.floor(w * scale / 2) * 2), height: Math.max(2, Math.floor(h * scale / 2) * 2) };
}
export function serialize(p: Project) {
    const first = ordered(p, 0)[0];
    return JSON.stringify({ ...p, sources: p.sources.filter(m => p.segments.some(s => s.sourceId === m.id)), ...(first ? { start: first.start, end: first.end, rotate: first.rotate, flip: first.flip, crop: first.crop, ratio: first.ratio, volume: first.volume, mute: first.mute } : {}) }, null, 2);
}
export function parseProject(text: string): Project {
    const data = JSON.parse(text);
    if (!data || typeof data !== "object" || Array.isArray(data))
        throw new Error("This is not a video edit file.");
    const finite = (n: unknown, min: number, max: number): n is number => typeof n === "number" && Number.isFinite(n) && n >= min && n <= max;
    const readEdit = (v: Record<string, unknown>): Edit => {
        if (!v || typeof v !== "object" || Array.isArray(v))
            throw new Error("Invalid edit settings.");
        const e = { ...initial(), ...v } as Edit, c = e.crop;
        if (!finite(e.start, 0, MAX_DURATION) || !finite(e.end, e.start, MAX_DURATION) || ![0, 90, 180, 270].includes(e.rotate) || typeof e.flip !== "boolean" || typeof e.mute !== "boolean" || !finite(e.volume, 0, 2) || !["Original", "1080p", "720p", "480p"].includes(e.resolution) || !["Free", "1:1", "4:5", "9:16", "16:9", "4:3"].includes(e.ratio) || !c || !finite(c.x, 0, 1) || !finite(c.y, 0, 1) || !finite(c.width, .001, 1) || !finite(c.height, .001, 1) || c.x + c.width > 1.00001 || c.y + c.height > 1.00001)
            throw new Error("This edit contains invalid trim, crop or sound settings.");
        return { start: e.start, end: e.end, rotate: e.rotate, flip: e.flip, crop: { x: c.x, y: c.y, width: c.width, height: c.height }, ratio: e.ratio, resolution: e.resolution, mute: e.mute, volume: e.volume };
    };
    if (data.version !== undefined && data.version !== 1 && data.version !== 2)
        throw new Error("Unsupported video edit version.");
    if (data.version === 2 && !Array.isArray(data.segments))
        throw new Error("This timeline is missing its segment list.");
    const root = readEdit(data);
    if (!Array.isArray(data.segments)) {
        if (!root.end)
            throw new Error("The saved single-clip edit has no duration.");
        const source: Media = { id: "legacy", name: typeof data.name === "string" ? data.name.slice(0, 256) : "Original video", size: 0, modified: 0, kind: "video", duration: root.end, width: 1280, height: 720 };
        return { ...empty(), ...root, sources: [source], segments: [{ ...segment(source, 0), ...root }] };
    }
    if (data.version !== 2 || !Array.isArray(data.sources) || data.sources.length > MAX_SOURCES || data.segments.length > MAX_SEGMENTS || !finite(data.frameRate, 1, 60))
        throw new Error("Unsupported video edit version or project limits.");
    const sources: Media[] = data.sources.map((m: Media) => {
        if (!m || typeof m.id !== "string" || !m.id || m.id.length > 100 || typeof m.name !== "string" || m.name.length > 256 || !["video", "audio"].includes(m.kind) || !finite(m.duration, .001, MAX_DURATION) || !finite(m.size, 0, 2 * 1024 ** 3) || !finite(m.modified, 0, Number.MAX_SAFE_INTEGER) || !finite(m.width, 0, 100000) || !finite(m.height, 0, 100000) || (m.kind === "video" && (m.width < 1 || m.height < 1 || m.width * m.height > 34000000)))
            throw new Error("Invalid source in video edit file.");
        return { id: m.id, name: m.name, size: m.size, modified: m.modified, kind: m.kind, duration: m.duration, width: m.width, height: m.height };
    });
    const segments: Segment[] = data.segments.map((s: Segment) => {
        if (!s || typeof s !== "object")
            throw new Error("Invalid segment in video edit file.");
        const e = readEdit(s), media = sources.find(m => m.id === s.sourceId);
        if (!s || typeof s.id !== "string" || !s.id || s.id.length > 100 || !media || !["video", "audio"].includes(s.kind) || (s.kind === "video" && media.kind !== "video") || !Number.isInteger(s.track) || (s.kind === "video" ? s.track !== 0 : s.track < 1 || s.track > MAX_TRACKS) || !finite(s.at, 0, MAX_DURATION - (e.end - e.start)) || e.end > media.duration + .001 || e.end <= e.start || !finite(s.fadeIn, 0, MAX_DURATION) || !finite(s.fadeOut, 0, MAX_DURATION) || (s.fadeOffset !== undefined && !finite(s.fadeOffset, 0, MAX_DURATION)) || (s.fadeDuration !== undefined && !finite(s.fadeDuration, .001, MAX_DURATION)))
            throw new Error("Invalid segment in video edit file.");
        return { ...e, id: s.id, sourceId: media.id, kind: s.kind, track: s.track, at: s.at, fadeIn: s.fadeIn, fadeOut: s.fadeOut, fadeOffset: s.fadeOffset, fadeDuration: s.fadeDuration };
    });
    if (new Set(sources.map(m => m.id)).size !== sources.length || new Set(segments.map(s => s.id)).size !== segments.length)
        throw new Error("This edit contains duplicate identifiers.");
    const p: Project = { ...root, version: 2, sources, segments, frameRate: data.frameRate };
    for (let track = 0; track <= MAX_TRACKS; track++) {
        const row = ordered(p, track);
        if (row.some((s, i) => i > 0 && s.at < row[i - 1].at + length(row[i - 1]) - 1e-6))
            throw new Error("Clips on the same track must not overlap.");
    }
    return p;
}
