import { cleanUrl } from "./tools.ts";
export type Playback = {
    position: number;
    playing: boolean;
    at: number;
    rate: number;
};
export type ReadyMedia = {
    v: 1;
    url: string;
    caption: string;
    page: number;
    bookmarks: number[];
    playback?: Playback;
};
export function readReadyMedia(raw = ""): ReadyMedia {
    let value: Record<string, unknown> = {};
    try {
        const parsed = JSON.parse(raw);
        if (parsed?.v === 1)
            value = parsed;
    }
    catch { }
    const n = (x: unknown, fallback: number, max: number) => typeof x === "number" && Number.isFinite(x) ? Math.min(max, Math.max(0, x)) : fallback;
    const p = value.playback as Partial<Playback> | undefined;
    return {
        v: 1, url: cleanUrl(typeof value.url === "string" ? value.url : raw) ?? "",
        caption: typeof value.caption === "string" ? value.caption.slice(0, 500) : "",
        page: Math.max(1, Math.floor(n(value.page, 1, 100000))),
        bookmarks: Array.isArray(value.bookmarks) ? [...new Set(value.bookmarks.filter((x): x is number => Number.isInteger(x) && x >= 1 && x <= 100000))].slice(0, 100).sort((a, b) => a - b) : [],
        ...(p && typeof p === "object" ? { playback: { position: n(p.position, 0, 604800), playing: p.playing === true, at: n(p.at, 0, Number.MAX_SAFE_INTEGER), rate: Math.max(.25, n(p.rate, 1, 2)) } } : {}),
    };
}
export function playbackPosition(p: Playback, now = Date.now()) {
    return Math.min(604800, Math.max(0, p.position + (p.playing ? Math.max(0, now - p.at) / 1000 * p.rate : 0)));
}
export function pdfPageUrl(url: string, page: number) {
    const target = new URL(url), hash = new URLSearchParams(target.hash.slice(1));
    hash.set("page", String(page));
    target.hash = hash.toString();
    return target.href;
}
