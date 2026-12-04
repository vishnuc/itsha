import { readVersions, type Versioned } from "../writer/versions.ts";
export type MeditationSession = {
    id: string;
    title: string;
    minutes: number;
    script: string;
};
export type MeditationDoc = Versioned & {
    v: 1;
    title: string;
    sessions: MeditationSession[];
    rate: number;
    pitch: number;
    voice: string;
    noise: boolean;
    bell: boolean;
    log: boolean;
    trackerId: string;
    selected?: string;
};
export const NOTES = "Local_50147fc4e262";
const obj = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const text = (v: unknown, cap: number) => typeof v === "string" ? v.slice(0, cap) : "";
const number = (v: unknown, lo: number, hi: number, fallback: number) => typeof v === "number" && Number.isFinite(v) ? Math.round(Math.max(lo, Math.min(hi, v)) * 100) / 100 : fallback;
export function readMeditation(raw: unknown): MeditationDoc {
    const o = obj(raw), used = new Set<string>(["breath-3", "breath-5", "breath-10", "body-scan", "sleep", "gratitude", "stress-reset"]);
    const sessions = (Array.isArray(o.sessions) ? o.sessions.slice(0, 12) : []).map((v, i) => {
        const s = obj(v);
        let id = text(s.id, 48);
        if (!/^[a-zA-Z0-9_-]{1,48}$/.test(id) || used.has(id))
            id = `session-${i}`;
        while (used.has(id))
            id += "x";
        used.add(id);
        return { id, title: text(s.title, 80) || "My session", minutes: number(s.minutes, 1, 20, 5), script: text(s.script, 12000) };
    });
    const trackerId = text(o.trackerId, 44);
    return { v: 1, ...(o.versions === undefined ? {} : { versions: readVersions(o.versions) }), title: text(o.title, 80) || "Guided meditation", sessions, rate: number(o.rate, .6, 1.4, 1), pitch: number(o.pitch, .6, 1.4, 1), voice: text(o.voice, 300), noise: o.noise === true, bell: o.bell !== false, log: o.log === true, trackerId: /^t_[a-z0-9]{1,40}$/.test(trackerId) ? trackerId : "", ...(typeof o.selected === "string" && /^[a-zA-Z0-9_-]{1,48}$/.test(o.selected) ? { selected: o.selected } : {}) };
}
