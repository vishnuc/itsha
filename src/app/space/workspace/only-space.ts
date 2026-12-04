import { PUBLIC_ROUTE_NAMES, USERNAME_RE, WEB_LINK_SLUG_RE } from "../../../local/adapters/unit_0978e8e94da18bc9.ts";
const SPACE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
export function webLinkReturnTo(value: unknown): string | null {
    if (typeof value !== "string")
        return null;
    const match = /^\/(space\/)?([a-z][a-z0-9_]{2,19})\/([a-z0-9-]{3,40})(\?clone=1)?$/.exec(value);
    return match && USERNAME_RE.test(match[2]) && (match[1] || !PUBLIC_ROUTE_NAMES.includes(match[2])) && WEB_LINK_SLUG_RE.test(match[3]) ? value : null;
}
const AUTH_RETURN_KEY = "itsha_web_link_auth_return_v1";
export function rememberWebLinkReturn(params: URLSearchParams) {
    const only = params.get("only");
    const path = webLinkReturnTo(params.get("next")) ?? (only && SPACE_ID_RE.test(only) ? `/space?only=${encodeURIComponent(only)}` : null);
    if (path)
        try {
            sessionStorage.setItem(AUTH_RETURN_KEY, JSON.stringify({ path, at: Date.now() }));
        }
        catch { }
}
export function clearWebLinkReturn() {
    try {
        sessionStorage.removeItem(AUTH_RETURN_KEY);
    }
    catch { }
}
export function takeWebLinkReturn(): string | null {
    try {
        const raw = sessionStorage.getItem(AUTH_RETURN_KEY);
        if (!raw)
            return null;
        sessionStorage.removeItem(AUTH_RETURN_KEY);
        const value = JSON.parse(raw) as {
            path?: unknown;
            at?: number;
        };
        if (typeof value.at !== "number" || !Number.isFinite(value.at) || Date.now() - value.at > 24 * 60 * 60 * 1000)
            return null;
        if (typeof value.path === "string" && /^\/space\?only=[a-zA-Z0-9_-]{1,128}$/.test(value.path))
            return value.path;
        return webLinkReturnTo(value.path);
    }
    catch {
        return null;
    }
}
