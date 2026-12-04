import { contentMax } from "./tools.ts";
import { sanitize as sanitizeCanvas, type Doc } from "./canvas/doc.ts";
import appConfig from "../../../local/adapters/unit_cd9adae733bcf7e7.ts";
export const WIDGET_CONTENT_MAX = appConfig.toolDataLimits.widgetContentCharacters;
import { sanitizePanelAppearance, type PanelAppearanceState } from "./panel-appearance-state.ts";
export const SHARE_MODES = ["mirror", "shared", "person"] as const;
export type ShareMode = (typeof SHARE_MODES)[number];
export const isShareMode = (v: unknown): v is ShareMode => typeof v === "string" && (SHARE_MODES as readonly string[]).includes(v);
export type WidgetState = {
    toolId?: string;
    share?: ShareMode;
    memberShares?: Record<string, ShareMode>;
    home?: boolean;
    sessionId?: string;
    sessions?: string[];
    local_14e7aa26d6df?: Partial<Record<"text" | "image" | "video", string>>;
    local_96e5af4ba669?: Record<string, string>;
    opacity?: number;
    background?: string;
    appearance?: PanelAppearanceState;
    contentRef?: string;
    content?: string;
    canvas?: Doc;
    title?: {
        key: string;
        text: string;
    };
};
export const PANEL_TITLE_MAX = 60;
export const cleanPanelTitle = (v: unknown) => typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, PANEL_TITLE_MAX).trim() : "";
export type WidgetStates = Record<string, WidgetState>;
export const Local_cf5a3004406e = 10;
export const historyLimit = (v: unknown) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 10 ? v : Local_cf5a3004406e;
export const isSessionId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v);
export function sanitizeWidgets(v: unknown, keys: Record<string, string> = {}): WidgetStates {
    const out: WidgetStates = {};
    if (!v || typeof v !== "object" || Array.isArray(v))
        return out;
    for (const [id, raw] of Object.entries(v).slice(0, 500)) {
        if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id) || ["__proto__", "constructor", "prototype"].includes(id) || !raw || typeof raw !== "object" || Array.isArray(raw))
            continue;
        const r = raw as Record<string, unknown>, w: WidgetState = {};
        if (typeof r.toolId === "string" && /^t_[a-z0-9]{1,40}$/.test(r.toolId))
            w.toolId = r.toolId;
        if (typeof r.home === "boolean")
            w.home = r.home;
        if (isShareMode(r.share) && r.share !== "shared")
            w.share = r.share;
        if (r.memberShares && typeof r.memberShares === "object" && !Array.isArray(r.memberShares)) {
            const entries = Object.entries(r.memberShares).filter(([userId, mode]) => /^[a-zA-Z0-9_-]{1,128}$/.test(userId) && !["__proto__", "constructor", "prototype"].includes(userId) && isShareMode(mode)).sort(([a], [b]) => a.localeCompare(b)).slice(0, 500);
            if (entries.length)
                w.memberShares = Object.fromEntries(entries) as Record<string, ShareMode>;
        }
        if (isSessionId(r.sessionId))
            w.sessionId = r.sessionId;
        if (Array.isArray(r.sessions))
            w.sessions = [...new Set(r.sessions.filter(isSessionId))].slice(-100);
        if (r.local_14e7aa26d6df && typeof r.local_14e7aa26d6df === 'object') {
            w.local_14e7aa26d6df = {};
            for (const mode of ['text', 'image', 'video'] as const) {
                const value = (r.local_14e7aa26d6df as Record<string, unknown>)[mode];
                if (typeof value === 'string' && /^[a-z0-9-]{0,64}$/i.test(value))
                    w.local_14e7aa26d6df[mode] = value;
            }
        }
        if (r.local_96e5af4ba669 && typeof r.local_96e5af4ba669 === 'object')
            w.local_96e5af4ba669 = Object.fromEntries(Object.entries(r.local_96e5af4ba669).filter(([key, value]) => /^[a-z0-9:_-]{1,100}$/i.test(key) && isSessionId(value)).slice(-50)) as Record<string, string>;
        if (typeof r.opacity === "number" && Number.isFinite(r.opacity))
            w.opacity = Math.max(0, Math.min(100, r.opacity));
        if (typeof r.background === "string" && /^#[0-9a-f]{6}$/i.test(r.background))
            w.background = r.background;
        const appearance = sanitizePanelAppearance(r.appearance);
        if (appearance)
            w.appearance = appearance;
        if (typeof r.contentRef === "string" && r.contentRef.length > 0 && r.contentRef.length <= 1000)
            w.contentRef = r.contentRef;
        if (typeof r.content === "string" && r.content.length <= (keys[id] ? contentMax(keys[id]) : appConfig.toolDataLimits.longContentCharacters))
            w.content = r.content;
        const canvas = sanitizeCanvas(r.canvas);
        if (canvas)
            w.canvas = canvas;
        const title = r.title && typeof r.title === "object" && !Array.isArray(r.title) ? r.title as Record<string, unknown> : null;
        const titleText = cleanPanelTitle(title?.text);
        if (title && titleText && typeof title.key === "string" && title.key.length > 0 && title.key.length <= 200)
            w.title = { key: title.key, text: titleText };
        out[id] = w;
    }
    return out;
}
export const isItshaKey = (key: string) => key === "local_31e06f7d89fe" || (false);
