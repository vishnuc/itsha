import { cleanUrl } from "../../tools.ts";
import { WIDGET_CONTENT_MAX } from "../../widget-state.ts";
import type { Playback } from "../../ready-content.ts";
export const CONTENT_MAX = WIDGET_CONTENT_MAX;
export const TEXT_MAX = 12000;
export const fits = (s: string) => s.length <= CONTENT_MAX;
export type Kind = "ebook" | "youtube" | "image" | "text";
export const kindOf = (wkey: string): Kind => {
    const [base, ref] = wkey.split(":"), k = base === "ready" ? ref : base.replace(/s$/, "");
    return k === "ebook" || k === "youtube" || k === "image" ? k : "text";
};
const num = (x: unknown, lo: number, hi: number): number | undefined => typeof x === "number" && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : undefined;
const str = (x: unknown, max: number): string => (typeof x === "string" ? x.slice(0, max) : "");
export const MAX_BOOKMARKS = 100, MAX_NOTES = 60, NOTE_CHARS = 500, MAX_IMAGES = 24, CAPTION_CHARS = 500, ALT_CHARS = 1000;
export type Note = {
    t: number;
    text: string;
};
export type Pic = {
    url: string;
    caption: string;
    alt?: string;
    deco?: boolean;
    w?: number;
    h?: number;
    rot?: number;
};
export type Media = {
    v: 1;
    url: string;
    caption: string;
    page: number;
    bookmarks: number[];
    playback?: Playback;
    offset?: number;
    title?: string;
    resume?: number;
    dur?: number;
    notes?: Note[];
    images?: Pic[];
    fill?: boolean;
};
function readPlayback(p: unknown): Playback | undefined {
    if (!p || typeof p !== "object")
        return undefined;
    const v = p as Record<string, unknown>;
    return { position: num(v.position, 0, 604800) ?? 0, playing: v.playing === true, at: num(v.at, 0, Number.MAX_SAFE_INTEGER) ?? 0, rate: Math.max(.25, num(v.rate, 0, 2) ?? 1) };
}
function readPic(x: unknown): Pic | null {
    if (!x || typeof x !== "object")
        return null;
    const v = x as Record<string, unknown>, url = cleanUrl(v.url);
    if (!url)
        return null;
    const w = num(v.w, 1, 100000), h = num(v.h, 1, 100000), rot = num(v.rot, 0, 270);
    return {
        url, caption: str(v.caption, CAPTION_CHARS),
        ...(typeof v.alt === "string" && v.alt ? { alt: v.alt.slice(0, ALT_CHARS) } : {}),
        ...(v.deco === true ? { deco: true } : {}),
        ...(w && h ? { w: Math.round(w), h: Math.round(h) } : {}),
        ...(rot ? { rot: (Math.round(rot / 90) * 90) % 360 } : {}),
    };
}
export function readMedia(raw = ""): Media {
    let v: Record<string, unknown> = {};
    try {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && parsed.v === 1)
            v = parsed;
    }
    catch { }
    const legacy = !("v" in v);
    const url = cleanUrl(legacy ? raw : v.url) ?? "";
    const media: Media = {
        v: 1, url, caption: str(v.caption, CAPTION_CHARS),
        page: Math.floor(num(v.page, 1, 100000) ?? 1),
        bookmarks: Array.isArray(v.bookmarks) ? [...new Set(v.bookmarks.filter((x): x is number => Number.isInteger(x) && x >= 1 && x <= 100000))].sort((a, b) => a - b).slice(0, MAX_BOOKMARKS) : [],
    };
    const playback = readPlayback(v.playback);
    if (playback)
        media.playback = playback;
    const offset = num(v.offset, 0, 1);
    if (offset)
        media.offset = Math.round(offset * 1000) / 1000;
    if (typeof v.title === "string" && v.title.trim())
        media.title = v.title.trim().slice(0, 200);
    const resume = num(v.resume, 0, 604800);
    if (resume)
        media.resume = Math.floor(resume);
    const dur = num(v.dur, 0, 604800);
    if (dur)
        media.dur = Math.floor(dur);
    if (Array.isArray(v.notes)) {
        const notes = v.notes.map(n => n && typeof n === "object" ? { t: Math.floor(num((n as Note).t, 0, 604800) ?? 0), text: str((n as Note).text, NOTE_CHARS).trim() } : null)
            .filter((n): n is Note => !!n && !!n.text).sort((a, b) => a.t - b.t).slice(0, MAX_NOTES);
        if (notes.length)
            media.notes = notes;
    }
    if (Array.isArray(v.images)) {
        const images = v.images.map(readPic).filter((p): p is Pic => !!p).slice(0, MAX_IMAGES);
        if (images.length)
            media.images = images;
    }
    if (v.fill === true)
        media.fill = true;
    return media;
}
export const picsOf = (m: Media): Pic[] => m.images ?? (m.url ? [{ url: m.url, caption: m.caption }] : []);
export function writeMedia(m: Media): string {
    const first = m.images?.[0];
    const out: Record<string, unknown> = { v: 1, url: first ? first.url : m.url, caption: first ? first.caption : m.caption, page: Math.max(1, Math.floor(m.page) || 1), bookmarks: m.bookmarks };
    if (m.playback)
        out.playback = m.playback;
    if (m.offset)
        out.offset = Math.round(m.offset * 1000) / 1000;
    if (m.title)
        out.title = m.title;
    if (m.resume)
        out.resume = Math.floor(m.resume);
    if (m.dur)
        out.dur = Math.floor(m.dur);
    if (m.notes?.length)
        out.notes = m.notes;
    if (m.images?.length)
        out.images = m.images;
    if (m.fill)
        out.fill = true;
    return JSON.stringify(out);
}
export const emptyMedia = (): Media => ({ v: 1, url: "", caption: "", page: 1, bookmarks: [] });
export type TextMode = "note" | "heading";
export type Align = "left" | "center" | "right";
export const TEXT_COLORS = ["blue", "green", "orange", "red", "violet"] as const;
export type TextColor = (typeof TEXT_COLORS)[number];
export type TextDoc = {
    text: string;
    mode: TextMode;
    align?: Align;
    color?: TextColor;
};
function v2(raw: string): Record<string, unknown> | null {
    if (!raw.startsWith("{\"v\":2"))
        return null;
    try {
        const p = JSON.parse(raw);
        if (!p || typeof p !== "object" || Array.isArray(p) || p.v !== 2 || typeof p.text !== "string")
            return null;
        return Object.keys(p).every(k => ["v", "text", "mode", "align", "color"].includes(k)) ? p : null;
    }
    catch {
        return null;
    }
}
export function readText(raw = ""): TextDoc {
    const p = v2(raw);
    if (!p)
        return { text: raw, mode: "note" };
    return {
        text: p.text as string, mode: p.mode === "heading" ? "heading" : "note",
        ...(p.align === "left" || p.align === "center" || p.align === "right" ? { align: p.align } : {}),
        ...(TEXT_COLORS.includes(p.color as TextColor) ? { color: p.color as TextColor } : {}),
    };
}
export function writeText(d: TextDoc): string {
    if (d.mode === "note" && !d.align && !d.color && !v2(d.text))
        return d.text;
    return JSON.stringify({ v: 2, text: d.text, ...(d.mode === "heading" ? { mode: "heading" } : {}), ...(d.align ? { align: d.align } : {}), ...(d.color ? { color: d.color } : {}) });
}
export type YouTubeRef = {
    id: string | null;
    list: string | null;
    start: number;
    shorts: boolean;
};
const YT_ID = /^[A-Za-z0-9_-]{11}$/;
export function parseTime(t: string | null | undefined): number {
    if (!t)
        return 0;
    const s = t.trim();
    if (/^\d+(\.\d+)?s?$/.test(s))
        return Math.floor(parseFloat(s));
    const hms = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(s);
    if (hms && (hms[1] || hms[2] || hms[3]))
        return (+(hms[1] ?? 0)) * 3600 + (+(hms[2] ?? 0)) * 60 + (+(hms[3] ?? 0));
    const clock = /^(?:(\d+):)?(\d{1,2}):(\d{2})$/.exec(s);
    if (clock)
        return (+(clock[1] ?? 0)) * 3600 + (+clock[2]) * 60 + (+clock[3]);
    return 0;
}
export function formatTime(seconds: number): string {
    const s = Math.max(0, Math.floor(seconds)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    return h ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
}
export function parseYouTube(input: string): YouTubeRef | null {
    const text = input.trim();
    if (YT_ID.test(text))
        return { id: text, list: null, start: 0, shorts: false };
    let u: URL;
    try {
        u = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    }
    catch {
        return null;
    }
    const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
    const hash = new URLSearchParams(u.hash.slice(1));
    const start = parseTime(u.searchParams.get("t") ?? u.searchParams.get("start") ?? hash.get("t") ?? hash.get("start"));
    const listRaw = u.searchParams.get("list"), list = listRaw && /^[A-Za-z0-9_-]{2,64}$/.test(listRaw) ? listRaw : null;
    let id: string | null = null, shorts = false;
    if (host === "youtu.be")
        id = u.pathname.split("/")[1] ?? null;
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
        const [first, second] = u.pathname.split("/").filter(Boolean);
        if (first === "watch")
            id = u.searchParams.get("v");
        else if (first === "shorts" || first === "live" || first === "embed" || first === "v" || first === "e") {
            id = second ?? null;
            shorts = first === "shorts";
        }
        else if (first === "playlist")
            id = null;
        else
            return null;
    }
    else
        return null;
    if (id && !YT_ID.test(id))
        id = null;
    if (!id && !list)
        return null;
    return { id, list, start, shorts };
}
export function youTubeLink(ref: YouTubeRef): string {
    if (!ref.id)
        return `https://www.youtube.com/playlist?list=${ref.list}`;
    const base = ref.shorts ? `https://www.youtube.com/shorts/${ref.id}` : `https://www.youtube.com/watch?v=${ref.id}`;
    const q = [ref.list && !ref.shorts ? `list=${ref.list}` : "", ref.start ? `t=${ref.start}s` : ""].filter(Boolean);
    return q.length ? `${base}${ref.shorts ? "?" : "&"}${q.join("&")}` : base;
}
export type Source = {
    kind: "link";
    url: string;
};
export type Intake = {
    source: Source;
} | {
    error: string;
};
export function firstLink(text: string): string {
    for (const line of text.split(/\r?\n/)) {
        const t = line.trim();
        if (t && !t.startsWith("#"))
            return t;
    }
    return "";
}
export function intake(kind: Kind, text: string): Intake {
    const t = firstLink(text);
    if (!t)
        return { error: "Paste a link first." };
    if (kind === "youtube") {
        const ref = parseYouTube(t);
        return ref ? { source: { kind: "link", url: youTubeLink(ref) } } : { error: "That isn't a YouTube link. Paste a link to a video, a Short or a playlist." };
    }
    const url = cleanUrl(/^[a-z][a-z0-9+.-]*:/i.test(t) ? t : `https://${t}`);
    if (!url || !/^https?:\/\/[^/]+\.[^/]+/i.test(url))
        return { error: "That isn't a web link. Links start with https://" };
    return { source: { kind: "link", url } };
}
export const hostOf = (url: string) => {
    try {
        return new URL(url).hostname.replace(/^www\./, "");
    }
    catch {
        return "";
    }
};
