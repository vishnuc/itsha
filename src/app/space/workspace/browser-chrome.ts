"use client";
import { useEffect, useRef, type RefObject } from "react";
import { NAVIGATION_CHANGED } from "./navigation.ts";
import type { SpaceTheme } from "./theme.ts";
import { NAVBAR_MOTION_END, navbarMotionRoot, navbarFlightPending, boardSettling, afterBoardMotion } from "./board-motion.ts";
function flatGradient(style: CSSStyleDeclaration) {
    if (style.backgroundSize.split(/\s+/).some(size => size === "0px" || size === "0%"))
        return;
    const match = /^linear-gradient\(\s*(?:(?:to [a-z ]+|[-\d.]+(?:deg|grad|rad|turn)),\s*)?(.+?),\s*\1\s*\)$/.exec(style.backgroundImage);
    if (match && CSS.supports("color", match[1]))
        return match[1];
}
type RGB = [
    number,
    number,
    number
];
type RGBA = [
    number,
    number,
    number,
    number
];
const clamp = (v: number) => Math.max(0, Math.min(255, v));
const linear = (v: number) => Math.sign(v) * (Math.abs(v) <= .04045 ? Math.abs(v) / 12.92 : ((Math.abs(v) + .055) / 1.055) ** 2.4);
const gamma = (v: number) => 255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055);
function colorOf(value: string): RGBA | null {
    const color = value.trim();
    if (color === "transparent")
        return [0, 0, 0, 0];
    if (color === "white")
        return [255, 255, 255, 1];
    if (color === "black")
        return [0, 0, 0, 1];
    const hex = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(color);
    if (hex)
        return [parseInt(hex[1].slice(0, 2), 16), parseInt(hex[1].slice(2, 4), 16), parseInt(hex[1].slice(4, 6), 16), hex[2] ? parseInt(hex[2], 16) / 255 : 1];
    const match = /^(rgb|rgba|oklab|oklch|color)\((.*)\)$/.exec(color);
    if (match) {
        const values = match[2].replace(/[,/]/g, " ").trim().split(/\s+/);
        const space = match[1] === "color" ? values.shift() : match[1];
        const number = (v: string, scale = 1) => v === "none" ? 0 : v.endsWith("%") ? parseFloat(v) * scale / 100 : parseFloat(v);
        const alpha = values[3] === undefined ? 1 : number(values[3]);
        let rgb: number[];
        if (space === "rgb" || space === "rgba")
            rgb = values.slice(0, 3).map(v => number(v, 255));
        else if (space === "srgb")
            rgb = values.slice(0, 3).map(v => number(v) * 255);
        else if (space === "srgb-linear")
            rgb = values.slice(0, 3).map(v => gamma(number(v)));
        else if (space === "display-p3") {
            const [r, g, b] = values.slice(0, 3).map(v => linear(number(v)));
            rgb = [gamma(1.224745 * r - .224904 * g), gamma(-.042058 * r + 1.042081 * g), gamma(-.019642 * r - .078655 * g + 1.098537 * b)];
        }
        else if (space === "oklab" || space === "oklch") {
            const L = number(values[0]), c = number(values[1], .4), h = number(values[2]) * Math.PI / 180;
            const a = space === "oklab" ? c : c * Math.cos(h), b = space === "oklab" ? number(values[2], .4) : c * Math.sin(h);
            const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, q = (L - .0894841775 * a - 1.291485548 * b) ** 3;
            rgb = [gamma(4.0767416621 * l - 3.3077115913 * m + .2309699292 * q), gamma(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * q), gamma(-.0041960863 * l - .7034186147 * m + 1.707614701 * q)];
        }
        else
            return null;
        if (rgb.length === 3 && [...rgb, alpha].every(Number.isFinite))
            return [clamp(rgb[0]), clamp(rgb[1]), clamp(rgb[2]), Math.min(1, Math.max(0, alpha))];
        return null;
    }
    return null;
}
function paintLayer(pixel: RGB, style: CSSStyleDeclaration, frostToken?: string) {
    const opacity = Number(style.opacity);
    if (opacity === 0)
        return;
    const backdrop = style.getPropertyValue("backdrop-filter");
    const live = backdrop && backdrop !== "none" ? backdrop : style.getPropertyValue("-webkit-backdrop-filter");
    const filter = (frostToken || live).replace(/calc\(\s*([\d.]+)\s*([+-])\s*([\d.]+)\s*\*\s*([\d.]+)\s*\)/g, (_, a, sign, b, c) => String(Number(a) + (sign === "+" ? 1 : -1) * Number(b) * Number(c)));
    let [r, g, b] = pixel;
    for (const [, kind, amount, percent] of filter.matchAll(/(saturate|brightness|contrast)\(\s*([\d.]+)(%?)\s*\)/g)) {
        const factor = Number(amount) / (percent ? 100 : 1);
        if (kind === "saturate") {
            const gray = .213 * r + .715 * g + .072 * b;
            r = clamp(gray + (r - gray) * factor);
            g = clamp(gray + (g - gray) * factor);
            b = clamp(gray + (b - gray) * factor);
        }
        else if (kind === "brightness") {
            r = clamp(r * factor);
            g = clamp(g * factor);
            b = clamp(b * factor);
        }
        else {
            r = clamp((r - 127.5) * factor + 127.5);
            g = clamp((g - 127.5) * factor + 127.5);
            b = clamp((b - 127.5) * factor + 127.5);
        }
    }
    for (const [i, v] of [r, g, b].entries())
        pixel[i] += (v - pixel[i]) * opacity;
    const over = (value?: string) => {
        const fill = value && colorOf(value);
        if (!fill)
            return;
        const alpha = fill[3] * opacity;
        for (let i = 0; i < 3; i++)
            pixel[i] += (fill[i] - pixel[i]) * alpha;
    };
    over(style.backgroundColor);
    if (!frostToken)
        over(flatGradient(style));
}
type ChromeSession = {
    refs: number;
    createdMeta: boolean;
    metas: HTMLMetaElement[];
    previous: {
        meta: HTMLMetaElement;
        content: string | null;
    }[];
    backgrounds: {
        style: CSSStyleDeclaration;
        value: string;
        priority: string;
    }[];
    published: string;
};
let chromeSession: ChromeSession | null = null;
function acquireChromeSession(): ChromeSession {
    if (chromeSession) {
        chromeSession.refs++;
        return chromeSession;
    }
    const existing = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')];
    const previous = existing.map(meta => ({ meta, content: meta.getAttribute("content") }));
    const metas = existing.length ? existing : [document.createElement("meta")];
    if (!existing.length) {
        metas[0].name = "theme-color";
        document.head.append(metas[0]);
    }
    const backgrounds = [document.documentElement, document.body].map(({ style }) => ({
        style, value: style.getPropertyValue("background-color"), priority: style.getPropertyPriority("background-color"),
    }));
    chromeSession = { refs: 1, createdMeta: !existing.length, metas, previous, backgrounds, published: "" };
    return chromeSession;
}
function releaseChromeSession(session: ChromeSession) {
    session.refs--;
    queueMicrotask(() => {
        if (chromeSession !== session || session.refs > 0)
            return;
        chromeSession = null;
        if (session.createdMeta)
            session.metas[0]?.remove();
        else
            for (const { meta, content } of session.previous) {
                if (content === null)
                    meta.removeAttribute("content");
                else
                    meta.content = content;
            }
        for (const { style, value, priority } of session.backgrounds) {
            if (value)
                style.setProperty("background-color", value, priority);
            else
                style.removeProperty("background-color");
        }
    });
}
export function useBrowserChrome(root: RefObject<HTMLElement | null>, theme: SpaceTheme) {
    const themeRef = useRef(theme);
    themeRef.current = theme;
    const scheduleRef = useRef<(() => void) | null>(null);
    useEffect(() => {
        const workspace = root.current;
        if (!workspace)
            return;
        const navRoot = navbarMotionRoot(workspace);
        const session = acquireChromeSession();
        let frame = 0, idle = 0, postTask = 0, settled = 0, debounced = 0;
        let deferred = false;
        let cancelDeferred = () => { };
        let pendingRootChange = true;
        let lastOverlayKey: string | null = null;
        const drawerFrame = ".workspace-drawer-frame";
        const drawerMoving = () => !!workspace.querySelector(`${drawerFrame}:is([data-preparing],[data-sliding])`);
        const topOverlayKey = () => {
            const mobile = workspace.classList.contains("tw-mobile");
            const pos = workspace.dataset.navbarPosition ?? "";
            const dim = workspace.hasAttribute("data-drawer-dim") ? "1" : "0";
            const access = workspace.hasAttribute("data-access-veil") ? "1" : "0";
            let frames = "";
            if (mobile || (pos !== "top" && window.innerWidth <= 1200)) {
                for (const el of workspace.querySelectorAll<HTMLElement>(`:scope > ${drawerFrame}[data-open="true"]`)) {
                    const sheet = el.querySelector<HTMLElement>(":scope > :is(.ms,.tw-picker)");
                    const appearance = sheet?.classList.contains("workspace-appearance-panel") ? ":app" : "";
                    frames += `${el.dataset.drawerKind ?? ""}${appearance};`;
                }
            }
            let dialogs = 0;
            for (const el of document.querySelectorAll('dialog[open],[role="dialog"]:not([inert]):not([hidden]):not([aria-hidden="true"]),[popover]:popover-open,.tw > .ms.open,body > .ms.open')) {
                if (el.closest("[inert],[hidden],[data-parked],[data-pane-parked]"))
                    continue;
                if (!mobile && pos === "top" && el.closest(drawerFrame) && !el.matches("dialog[open]"))
                    continue;
                dialogs++;
            }
            return `${mobile ? 1 : 0}|${pos}|${dim}|${access}|${frames}|${dialogs}`;
        };
        const cancelSample = () => {
            if (frame) {
                cancelAnimationFrame(frame);
                frame = 0;
            }
            if (idle) {
                window.cancelIdleCallback?.(idle);
                idle = 0;
            }
            if (postTask) {
                window.clearTimeout(postTask);
                postTask = 0;
            }
            if (deferred) {
                cancelDeferred();
                deferred = false;
            }
        };
        const paint = () => {
            frame = 0;
            idle = 0;
            postTask = 0;
            if (document.hidden || !workspace.isConnected || drawerMoving() || navbarFlightPending(navRoot) || boardSettling(navRoot))
                return;
            pendingRootChange = false;
            lastOverlayKey = topOverlayKey();
            const box = workspace.getBoundingClientRect();
            if (box.width < 1 || box.height < 1)
                return;
            const x = Math.max(0, Math.min(innerWidth - 1, box.left + box.width / 2)), y = Math.max(0, box.top) + 1;
            const hit = document.elementFromPoint(x, y);
            const band = workspace.matches('.tw-mobile:not(.tw-public)[data-navbar-position="top"]')
                ? workspace.querySelector<HTMLElement>(":scope > .workspace-navbar-reveal-area") : null;
            const ordinaryChrome = hit && !hit.closest("dialog,[role=dialog],.ms,.workspace-drawer-frame,[role=menu],.tw-menu") &&
                (hit === workspace || !!hit.closest(".tw-workspace-navbar,.workspace-navbar-reveal-area,.workspace-tabbed-content"));
            const top = band && ordinaryChrome && hit && workspace.contains(hit) && y < band.getBoundingClientRect().bottom ? band : hit;
            const layers: Element[] = [];
            for (let element = top; element; element = element.parentElement)
                layers.push(element);
            const base = themeRef.current === "dark" ? 17 : 255;
            const pixel: RGB = [base, base, base];
            for (const element of layers.reverse()) {
                if (element === document.body || element === document.documentElement)
                    continue;
                const token = (style: CSSStyleDeclaration, part: string) => {
                    if (element.getAttribute("data-frost-picture") !== part)
                        return;
                    const bar = element.matches(".tw-workspace-navbar,.workspace-navbar-reveal-area,.mt:not(.mt-embedded)");
                    return style.getPropertyValue(bar ? "--tw-bar-frost" : "--ws-panel-frost").trim();
                };
                const style = getComputedStyle(element);
                paintLayer(pixel, style, token(style, "self"));
                for (const pseudo of ["::before", "::after"]) {
                    const style = getComputedStyle(element, pseudo);
                    if (style.content === "none" || style.content === "normal" || style.display === "none" || style.visibility === "hidden" || style.width === "0px" || style.height === "0px")
                        continue;
                    paintLayer(pixel, style, token(style, pseudo));
                }
            }
            const color = `#${pixel.map(value => Math.round(clamp(value)).toString(16).padStart(2, "0")).join("")}`;
            try {
                const key = `itsha_chrome_top_${themeRef.current}`;
                if (localStorage.getItem(key) !== color)
                    localStorage.setItem(key, color);
            }
            catch { }
            for (const meta of session.metas)
                if (meta.content !== color)
                    meta.content = color;
            if (session.published !== color) {
                session.published = color;
                for (const { style } of session.backgrounds)
                    style.setProperty("background-color", color);
            }
        };
        const runPaint = () => {
            idle = 0;
            postTask = 0;
            if (document.hidden || !workspace.isConnected || drawerMoving() || navbarFlightPending(navRoot) || boardSettling(navRoot))
                return;
            if (!pendingRootChange && lastOverlayKey !== null && topOverlayKey() === lastOverlayKey)
                return;
            paint();
        };
        const scheduleAfterPaint = () => {
            if (document.hidden || drawerMoving()) {
                cancelSample();
                return;
            }
            if (frame || idle || postTask || deferred)
                return;
            frame = requestAnimationFrame(() => {
                frame = 0;
                if (document.hidden || drawerMoving())
                    return;
                if (navbarFlightPending(navRoot) || boardSettling(navRoot)) {
                    schedule();
                    return;
                }
                if (typeof window.requestIdleCallback === "function") {
                    idle = window.requestIdleCallback(runPaint, { timeout: 600 });
                }
                else {
                    postTask = window.setTimeout(runPaint, 50);
                }
            });
        };
        const schedule = () => {
            if (document.hidden || drawerMoving()) {
                cancelSample();
                return;
            }
            if (navbarFlightPending(navRoot) || boardSettling(navRoot)) {
                cancelSample();
                deferred = true;
                cancelDeferred = afterBoardMotion(navRoot, () => { deferred = false; scheduleAfterPaint(); }, 6);
            }
            else
                scheduleAfterPaint();
        };
        const scheduleDebounced = () => {
            pendingRootChange = true;
            clearTimeout(debounced);
            clearTimeout(settled);
            cancelSample();
            if (!document.hidden)
                debounced = window.setTimeout(schedule, 200);
        };
        scheduleRef.current = scheduleDebounced;
        const surface = `${drawerFrame},.ms,dialog,[role=dialog]`;
        const openSurface = `${drawerFrame},.ms.open,dialog[open],[role="dialog"]:not([inert]):not([hidden]):not([aria-hidden="true"])`;
        const onSurfaceChange = (drawer = false) => {
            clearTimeout(settled);
            clearTimeout(debounced);
            cancelSample();
            if (document.hidden || drawerMoving())
                return;
            if (!pendingRootChange && lastOverlayKey !== null && topOverlayKey() === lastOverlayKey)
                return;
            if (drawer) {
                settled = window.setTimeout(schedule, 120);
            }
            else {
                settled = window.setTimeout(schedule, 280);
            }
        };
        const onNavigationChanged = () => { onSurfaceChange(true); };
        const onToggle = () => { onSurfaceChange(false); };
        const onVisibility = () => {
            if (document.hidden) {
                clearTimeout(debounced);
                clearTimeout(settled);
                cancelSample();
            }
            else
                scheduleDebounced();
        };
        const rootObserver = new MutationObserver(records => {
            if (records.every(r => r.attributeName === "data-drawer-dim" || r.attributeName === "data-access-veil")) {
                onSurfaceChange(true);
            }
            else {
                scheduleDebounced();
            }
        });
        rootObserver.observe(workspace, { attributes: true, attributeFilter: ["style", "class", "data-ws-theme", "data-navbar-moving", "data-navbar-position", "data-drawer-dim", "data-access-veil"] });
        const drawerObserver = new MutationObserver(records => {
            if (drawerMoving()) {
                clearTimeout(settled);
                cancelSample();
                return;
            }
            if (records.some(record => record.type === "attributes" && record.target instanceof Element && record.target.matches(drawerFrame))) {
                onSurfaceChange(true);
                return;
            }
            for (const record of records) {
                if (record.type === "attributes") {
                    if (record.target instanceof Element && record.target.matches(surface)) {
                        onSurfaceChange();
                        return;
                    }
                }
                else {
                    for (const node of [...record.addedNodes, ...record.removedNodes]) {
                        if (node instanceof Element && (node.matches(openSurface) || !!node.querySelector(openSurface))) {
                            onSurfaceChange();
                            return;
                        }
                    }
                }
            }
        });
        drawerObserver.observe(workspace, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-open", "open", "data-present", "data-preparing", "data-sliding"] });
        const portalObserver = new MutationObserver(records => {
            if (drawerMoving()) {
                clearTimeout(settled);
                cancelSample();
                return;
            }
            for (const record of records) {
                if ([...record.addedNodes, ...record.removedNodes].some(node => node instanceof Element && (node.matches(openSurface) || !!node.querySelector(openSurface)))) {
                    onSurfaceChange();
                    return;
                }
            }
        });
        portalObserver.observe(document.body, { childList: true });
        window.addEventListener("resize", scheduleDebounced);
        navRoot?.addEventListener(NAVBAR_MOTION_END, scheduleDebounced);
        document.addEventListener("toggle", onToggle, true);
        window.addEventListener(NAVIGATION_CHANGED, onNavigationChanged);
        document.addEventListener("visibilitychange", onVisibility);
        scheduleDebounced();
        return () => {
            scheduleRef.current = null;
            window.removeEventListener(NAVIGATION_CHANGED, onNavigationChanged);
            document.removeEventListener("visibilitychange", onVisibility);
            rootObserver.disconnect();
            drawerObserver.disconnect();
            portalObserver.disconnect();
            cancelSample();
            clearTimeout(settled);
            clearTimeout(debounced);
            window.removeEventListener("resize", scheduleDebounced);
            navRoot?.removeEventListener(NAVBAR_MOTION_END, scheduleDebounced);
            document.removeEventListener("toggle", onToggle, true);
            releaseChromeSession(session);
        };
    }, [root]);
    useEffect(() => { scheduleRef.current?.(); }, [theme]);
}
