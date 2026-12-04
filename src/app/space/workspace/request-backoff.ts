"use client";
let account = "";
const deadlines = new Map<string, number>();
export const requestAccount = () => account;
export const setRequestAccount = (owner: string) => { account = owner; };
export const requestRetryAt = () => deadlines.get(account) ?? 0;
export async function observeRequestLimit(response: Response, owner = account) {
    if (response.status !== 429)
        return;
    let raw: string;
    try {
        raw = await response.clone().text();
    }
    catch {
        return;
    }
    let body: {
        code?: string;
        retryAfter?: unknown;
    } | null = null;
    let json = true;
    try {
        body = JSON.parse(raw);
    }
    catch {
        json = false;
    }
    if (json && body?.code !== "account_rate_limit")
        return;
    const now = Date.now(), header = response.headers.get("Retry-After");
    const seconds = header !== null && header.trim() !== "" ? Number(header) : NaN;
    const headerAt = Number.isFinite(seconds) ? now + Math.max(0, seconds) * 1000 : header ? Date.parse(header) : NaN;
    const bodySeconds = Number(body?.retryAfter);
    const bodyAt = body?.retryAfter != null && Number.isFinite(bodySeconds) ? now + Math.max(0, bodySeconds) * 1000 : NaN;
    const until = Math.max(now + 1000, Number.isFinite(headerAt) ? headerAt : 0, Number.isFinite(bodyAt) ? bodyAt : 0, !Number.isFinite(headerAt) && !Number.isFinite(bodyAt) ? now + 60000 : 0);
    deadlines.set(owner, Math.max(deadlines.get(owner) ?? 0, until));
}
export function deferredRequest(path: string): Response | null {
    if (path === "/api/auth" || path.startsWith("/api/auth/"))
        return null;
    const remaining = requestRetryAt() - Date.now();
    if (remaining <= 0)
        return null;
    const retryAfter = Math.ceil(remaining / 1000);
    return Response.json({ error: "Itsha is busy for a moment. Please wait before trying again.", code: "account_rate_limit", retryAfter }, { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": String(retryAfter) } });
}
