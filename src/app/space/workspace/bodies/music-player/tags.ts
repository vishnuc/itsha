export type TrackTags = {
    title: string;
    artist?: string;
};
export const titleFromName = (name: string) => name.replace(/\.[a-z0-9]{1,5}$/i, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 200) || "Untitled track";
function text(bytes: Uint8Array, encoding: number) {
    const body = bytes.subarray(1);
    try {
        const label = encoding === 0 ? "latin1" : encoding === 1 ? "utf-16" : encoding === 2 ? "utf-16be" : "utf-8";
        return new TextDecoder(label).decode(body).replace(/\u0000+$/g, "").split("\u0000")[0].trim();
    }
    catch {
        return "";
    }
}
const syncsafe = (b: Uint8Array, at: number) => ((b[at] & 0x7f) << 21) | ((b[at + 1] & 0x7f) << 14) | ((b[at + 2] & 0x7f) << 7) | (b[at + 3] & 0x7f);
export async function readTags(file: Blob, name = (file as Blob & {
    name?: string;
}).name ?? ""): Promise<TrackTags> {
    const fallback = { title: titleFromName(name) };
    try {
        const head = new Uint8Array(await file.slice(0, 10).arrayBuffer());
        if (head.length < 10 || head[0] !== 0x49 || head[1] !== 0x44 || head[2] !== 0x33)
            return fallback;
        const version = head[3], size = syncsafe(head, 6);
        if (version < 3 || version > 4 || size <= 0)
            return fallback;
        const tag = new Uint8Array(await file.slice(10, 10 + Math.min(size, 262144)).arrayBuffer());
        let at = 0, title = "", artist = "";
        if (head[5] & 0x40 && tag.length >= 4)
            at += version === 4 ? syncsafe(tag, 0) : ((tag[0] << 24) | (tag[1] << 16) | (tag[2] << 8) | tag[3]) + 4;
        while (at + 10 <= tag.length && (!title || !artist)) {
            const id = String.fromCharCode(tag[at], tag[at + 1], tag[at + 2], tag[at + 3]);
            if (!/^[A-Z0-9]{4}$/.test(id))
                break;
            const length = version === 4 ? syncsafe(tag, at + 4) : ((tag[at + 4] << 24) | (tag[at + 5] << 16) | (tag[at + 6] << 8) | tag[at + 7]) >>> 0;
            const body = tag.subarray(at + 10, at + 10 + length);
            if (id === "TIT2" && body.length > 1)
                title = text(body, body[0]);
            if (id === "TPE1" && body.length > 1)
                artist = text(body, body[0]);
            at += 10 + length;
        }
        return { title: title.slice(0, 200) || fallback.title, ...(artist ? { artist: artist.slice(0, 120) } : {}) };
    }
    catch {
        return fallback;
    }
}
export function measureTrack(file: Blob): Promise<number> {
    return new Promise(resolve => {
        if (typeof Audio === "undefined") {
            resolve(0);
            return;
        }
        const url = URL.createObjectURL(file), audio = new Audio();
        let settled = false;
        const finish = (ms: number) => {
            if (settled)
                return;
            settled = true;
            window.clearTimeout(timer);
            audio.removeAttribute("src");
            audio.load();
            URL.revokeObjectURL(url);
            resolve(ms);
        };
        const timer = window.setTimeout(() => finish(0), 8000);
        audio.preload = "metadata";
        audio.onloadedmetadata = () => finish(Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : 0);
        audio.onerror = () => finish(0);
        audio.src = url;
    });
}
