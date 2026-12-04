"use client";
import { scrollport } from "../compose-foot.ts";
const seen = new Set<string>();
export function once(key: string): boolean {
    if (seen.has(key))
        return false;
    seen.add(key);
    if (seen.size > 400)
        seen.delete(seen.values().next().value as string);
    return true;
}
function scrollerOf(el: HTMLElement): HTMLElement | null {
    for (let p = el.parentElement; p; p = p.parentElement) {
        const s = getComputedStyle(p);
        if (/(auto|scroll)/.test(s.overflowY) && p.scrollHeight > p.clientHeight + 1)
            return p;
        if (p.matches(".tf-content, [data-ws-panel], body"))
            break;
    }
    return null;
}
function coveredFoot(box: HTMLElement): number {
    const style = getComputedStyle(box);
    const under = Math.max(parseFloat(style.getPropertyValue("--tw-foot")) || 0, parseFloat(style.getPropertyValue("--tw-under-bar")) || 0);
    const rect = box.getBoundingClientRect();
    let cover = under;
    const scope = box.closest<HTMLElement>(".tf-content") ?? box.parentElement;
    for (const c of scope?.querySelectorAll<HTMLElement>("[data-reveal-cover], [data-foot]") ?? []) {
        if (c.contains(box))
            continue;
        const r = c.getBoundingClientRect();
        if (r.height && r.top < rect.bottom && r.bottom > rect.top)
            cover = Math.max(cover, rect.bottom - r.top);
    }
    return cover;
}
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const LIGHT_MS = 1400;
function light(el: HTMLElement, elapsed = 0) {
    el.removeAttribute("data-just-added");
    void el.offsetWidth;
    el.style.animationDelay = elapsed ? `${-Math.round(elapsed)}ms` : "";
    el.setAttribute("data-just-added", "");
    window.setTimeout(() => { el.removeAttribute("data-just-added"); el.style.animationDelay = ""; }, Math.max(0, LIGHT_MS - elapsed));
}
export function revealRow(el: HTMLElement | null, { light: lit = true, margin = 12 }: {
    light?: boolean;
    margin?: number;
} = {}): boolean {
    if (!el || !el.isConnected)
        return false;
    if (lit)
        light(el);
    const box = scrollerOf(el);
    if (!box)
        return false;
    const full = box.matches('[data-bar-scroll="full"]') && !!box.closest(".widget-host[data-bar-active]");
    const b = full ? scrollport(box) : box.getBoundingClientRect(), r = el.getBoundingClientRect();
    const top = b.top + margin, bottom = b.bottom - (full ? 0 : coveredFoot(box)) - margin;
    let delta = 0;
    if (r.height > bottom - top || r.top < top)
        delta = r.top - top;
    else if (r.bottom > bottom)
        delta = r.bottom - bottom;
    if (Math.abs(delta) < 1)
        return false;
    box.scrollTo({ top: box.scrollTop + delta, behavior: reduced() ? "auto" : "smooth" });
    return true;
}
export function revealSoon(find: () => HTMLElement | null | undefined, opts?: {
    light?: boolean;
}) {
    if (typeof requestAnimationFrame !== "function")
        return;
    const start = performance.now();
    let shown: HTMLElement | null = null;
    const step = () => {
        const elapsed = performance.now() - start, el = find() ?? null;
        if (!shown) {
            if (el && el.isConnected) {
                revealRow(el, opts);
                shown = el;
            }
            else if (elapsed > 600)
                return;
        }
        else if (el && el !== shown && opts?.light !== false) {
            light(el, elapsed);
            shown = el;
        }
        if (elapsed < LIGHT_MS)
            requestAnimationFrame(step);
    };
    requestAnimationFrame(() => requestAnimationFrame(step));
}
