export type AudioFormat = {
    mime: string;
    ext: string;
    name: string;
};
const MP3: AudioFormat = { mime: "audio/mpeg", ext: "mp3", name: "MP3" };
const AAC: AudioFormat = { mime: "audio/aac", ext: "aac", name: "AAC" };
const M4A: AudioFormat = { mime: "audio/mp4", ext: "m4a", name: "M4A" };
const WAV: AudioFormat = { mime: "audio/wav", ext: "wav", name: "WAV" };
const FLAC: AudioFormat = { mime: "audio/flac", ext: "flac", name: "FLAC" };
const OGG: AudioFormat = { mime: "audio/ogg", ext: "ogg", name: "OGG" };
const WEBM: AudioFormat = { mime: "audio/webm", ext: "webm", name: "WebM" };
export const MUSIC_ACCEPT = "audio/*,.mp3,.m4a,.aac,.wav,.flac,.ogg,.oga,.opus,.webm";
export const SNIFF_BYTES = 16;
const ascii = (bytes: Uint8Array, at: number, text: string) => {
    if (bytes.length < at + text.length)
        return false;
    for (let i = 0; i < text.length; i++)
        if (bytes[at + i] !== text.charCodeAt(i))
            return false;
    return true;
};
export function sniffAudio(head: Uint8Array): AudioFormat | null {
    if (ascii(head, 0, "ID3"))
        return MP3;
    if (ascii(head, 0, "fLaC"))
        return FLAC;
    if (ascii(head, 0, "OggS"))
        return OGG;
    if (ascii(head, 0, "RIFF") && ascii(head, 8, "WAVE"))
        return WAV;
    if (ascii(head, 4, "ftyp"))
        return M4A;
    if (head.length >= 4 && head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3)
        return WEBM;
    if (head.length >= 2 && head[0] === 0xff && (head[1] & 0xe0) === 0xe0) {
        const layer = (head[1] >> 1) & 3;
        if (layer === 0)
            return (head[1] & 0xf6) === 0xf0 ? AAC : null;
        return MP3;
    }
    return null;
}
export function guessAudio(file: {
    name: string;
    type: string;
}): AudioFormat | null {
    const type = file.type.toLowerCase(), ext = file.name.toLowerCase().split(".").pop() ?? "";
    if (type === "audio/mpeg" || type === "audio/mp3" || ext === "mp3")
        return MP3;
    if (type === "audio/flac" || type === "audio/x-flac" || ext === "flac")
        return FLAC;
    if (type === "audio/wav" || type === "audio/x-wav" || type === "audio/wave" || ext === "wav")
        return WAV;
    if (type === "audio/ogg" || type === "audio/opus" || ["ogg", "oga", "opus"].includes(ext))
        return OGG;
    if (type === "audio/webm" || ext === "webm")
        return WEBM;
    if (type === "audio/aac" || ext === "aac")
        return AAC;
    if (type === "audio/mp4" || type === "audio/x-m4a" || type === "audio/m4a" || ext === "m4a" || ext === "mp4")
        return M4A;
    return type.startsWith("audio/") ? { mime: type, ext: ext || "audio", name: ext.toUpperCase() || "Audio" } : null;
}
