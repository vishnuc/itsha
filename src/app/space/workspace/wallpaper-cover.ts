import { navbarFlightPending } from "./board-motion.ts";
const covers = new Set<symbol>();
const foregroundCovers = new Set<symbol>();
const visualForegroundCovers = new Set<symbol>();
const fullForegroundCovers = new Set<symbol>();
const coverListeners = new Set<() => void>();
export const wallpaperCovered = () => covers.size > 0;
export const foregroundCovered = () => foregroundCovers.size > 0;
export function foregroundWallpaperCovered(element?: Element) {
    if (!visualForegroundCovers.size)
        return false;
    if (!element || fullForegroundCovers.size)
        return true;
    return areaProof(element);
}
type CoverageRead = () => (() => void) | void;
const coverageReads = new Set<CoverageRead>();
let coverageFrame = 0, coverageTask = 0, coverageDeferrals = 0;
let geometry: {
    rects: WeakMap<Element, DOMRect>;
    styles: WeakMap<Element, Map<string, CSSStyleDeclaration>>;
} | undefined;
let applyingCoverage = false, pendingCoverSignal = false;
function readRect(el: Element) {
    const known = geometry?.rects.get(el);
    if (known)
        return known;
    const rect = el.getBoundingClientRect();
    geometry?.rects.set(el, rect);
    return rect;
}
function readStyle(el: Element, pseudo: string | null = null) {
    let styles = geometry?.styles.get(el);
    if (!styles && geometry) {
        styles = new Map();
        geometry.styles.set(el, styles);
    }
    const key = pseudo ?? '', known = styles?.get(key);
    if (known)
        return known;
    const style = getComputedStyle(el, pseudo);
    styles?.set(key, style);
    return style;
}
export function readWallpaperGeometry<T>(read: () => T): T {
    if (geometry)
        return read();
    geometry = { rects: new WeakMap(), styles: new WeakMap() };
    try {
        return read();
    }
    finally {
        geometry = undefined;
    }
}
function postCoverageTask() {
    coverageTask = window.setTimeout(() => {
        coverageTask = 0;
        coverageDeferrals = 0;
        const reads = [...coverageReads];
        coverageReads.clear();
        const writes = readWallpaperGeometry(() => reads.map(read => read()));
        applyingCoverage = true;
        try {
            for (const write of writes)
                if (typeof write === 'function')
                    write();
        }
        finally {
            applyingCoverage = false;
            if (pendingCoverSignal) {
                pendingCoverSignal = false;
                coverListeners.forEach(listener => listener());
            }
        }
    }, 0);
}
export function scheduleCoverage(read: CoverageRead, laidOut = false) {
    coverageReads.add(read);
    if (coverageTask)
        return;
    if (laidOut) {
        if (coverageFrame)
            cancelAnimationFrame(coverageFrame);
        coverageFrame = 0;
        postCoverageTask();
        return;
    }
    if (coverageFrame)
        return;
    coverageFrame = requestAnimationFrame(() => { coverageFrame = 0; postCoverageTask(); });
}
const presentationFlags = new Set(['data-preparing', 'data-open', 'data-sliding', 'data-present', 'class', 'data-parked', 'hidden', 'inert']);
function invalidatePreparedCoverage(records?: MutationRecord[]) {
    if (!coverageTask || coverageDeferrals >= 6 || records && !records.some(record => record.type === 'childList' || presentationFlags.has(record.attributeName ?? '')))
        return;
    coverageDeferrals++;
    window.clearTimeout(coverageTask);
    coverageTask = 0;
    if (!coverageFrame && coverageReads.size)
        coverageFrame = requestAnimationFrame(() => { coverageFrame = 0; postCoverageTask(); });
}
export function cancelCoverage(read: CoverageRead) {
    coverageReads.delete(read);
    if (coverageReads.size)
        return;
    if (coverageFrame)
        cancelAnimationFrame(coverageFrame);
    if (coverageTask)
        window.clearTimeout(coverageTask);
    coverageFrame = coverageTask = coverageDeferrals = 0;
}
type AreaProofTracker = {
    get: (element: Element) => boolean;
    stop: () => void;
};
let areaTracker: AreaProofTracker | undefined;
function areaProof(element: Element) {
    areaTracker ??= trackAreaProofs();
    return areaTracker.get(element);
}
function trackAreaProofs(): AreaProofTracker {
    const entries = new Map<Element, boolean>();
    const observed = new Set<Element>();
    const motion = new Set<Element>();
    const measure: CoverageRead = () => {
        const next = new Map<Element, boolean>();
        for (const element of entries.keys()) {
            if (!element.isConnected)
                continue;
            const area = element.closest('.tw-area');
            if (!area) {
                next.set(element, false);
                continue;
            }
            const style = readStyle(area);
            if (style.overflowX === 'visible' || style.overflowY === 'visible') {
                next.set(element, false);
                continue;
            }
            const a = readRect(area), r = readRect(element);
            next.set(element, r.left >= a.left && r.right <= a.right && r.top >= a.top && r.bottom <= a.bottom);
        }
        for (const el of motion)
            if (!el.isConnected || !el.getAnimations().some(a => a.playState === 'running' || a.pending))
                motion.delete(el);
        const navbarMoving = [...observed].some(el => el instanceof HTMLElement && el.matches('.tw') && navbarFlightPending(el));
        return () => {
            if (areaTracker !== tracker)
                return;
            let changed = false;
            for (const [element, previous] of entries) {
                if (!next.has(element)) {
                    entries.delete(element);
                    intersection.unobserve(element);
                    continue;
                }
                const covered = next.get(element)!;
                if (covered !== previous) {
                    entries.set(element, covered);
                    changed = true;
                }
            }
            if (changed)
                signal();
            if (motion.size || navbarMoving)
                schedule();
        };
    };
    const schedule = () => scheduleCoverage(measure);
    const resize = new ResizeObserver(() => scheduleCoverage(measure, true));
    const intersection = new IntersectionObserver(() => scheduleCoverage(measure, true), { threshold: [0, 1] });
    const flags = new MutationObserver(schedule);
    const transition = (event: Event) => {
        if (event.target instanceof Element && observed.has(event.target)) {
            if (event.type === 'transitionrun')
                motion.add(event.target);
            schedule();
        }
    };
    const events = ['scroll', 'transitionrun', 'transitionend', 'transitioncancel', 'itsha-navbar-motion-start', 'itsha-navbar-motion-end'];
    for (const event of events)
        document.addEventListener(event, event === 'scroll' || event.startsWith('itsha-') ? schedule : transition, true);
    window.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('scroll', schedule);
    const tracker = {
        get(element: Element) {
            if (!entries.has(element)) {
                entries.set(element, false);
                intersection.observe(element);
                for (let el: Element | null = element; el; el = el.parentElement) {
                    if (!observed.has(el)) {
                        observed.add(el);
                        resize.observe(el);
                        flags.observe(el, { attributes: true, childList: true, attributeFilter: ['style', 'class', 'hidden', 'inert', 'data-kb-lift', 'data-switching', 'data-mobile-pane', 'data-navbar-position', 'data-navbar-hidden', 'data-navbar-transitioning'] });
                    }
                    if (el.matches('.tw'))
                        break;
                }
                schedule();
            }
            return entries.get(element) ?? false;
        },
        stop() {
            cancelCoverage(measure);
            resize.disconnect();
            intersection.disconnect();
            flags.disconnect();
            for (const event of events)
                document.removeEventListener(event, event === 'scroll' || event.startsWith('itsha-') ? schedule : transition, true);
            window.removeEventListener('resize', schedule);
            window.visualViewport?.removeEventListener('resize', schedule);
            window.visualViewport?.removeEventListener('scroll', schedule);
        },
    };
    return tracker;
}
const notifyCovers: CoverageRead = () => () => { pendingCoverSignal = true; };
const signal = () => {
    if (applyingCoverage)
        pendingCoverSignal = true;
    else
        scheduleCoverage(notifyCovers);
};
export function coverWallpaper(foreground = false, proven = false, wallAlso = true): () => void {
    const id = Symbol();
    const setVisual = (covered: boolean, board = covered && wallAlso) => {
        const before = wallpaperCovered(), front = foregroundWallpaperCovered(), full = fullForegroundCovers.size > 0;
        if (board)
            covers.add(id);
        else
            covers.delete(id);
        if (foreground && covered)
            visualForegroundCovers.add(id);
        else
            visualForegroundCovers.delete(id);
        if (foreground && covered && board)
            fullForegroundCovers.add(id);
        else
            fullForegroundCovers.delete(id);
        if (!visualForegroundCovers.size || fullForegroundCovers.size) {
            areaTracker?.stop();
            areaTracker = undefined;
        }
        if (before !== wallpaperCovered() || front !== foregroundWallpaperCovered() || full !== (fullForegroundCovers.size > 0))
            signal();
    };
    if (foreground) {
        const before = foregroundCovered();
        foregroundCovers.add(id);
        if (!before)
            signal();
    }
    let stop = () => { };
    if (proven || (foreground && document.querySelector(".fm-stream")))
        setVisual(true);
    else {
        const root = document.querySelector<HTMLElement>(".tw.tw-unified-nav");
        const area = root?.querySelector<HTMLElement>(".tw-area");
        if (root && area) {
            stop = foreground
                ? watchFullDrawers(root, area, setVisual)
                : watchOpaqueBoard(area, root.classList.contains("tw-floating"), !root.classList.contains("tw-glass"), setVisual);
        }
    }
    return () => {
        stop();
        setVisual(false);
        const before = foregroundCovered();
        foregroundCovers.delete(id);
        if (before !== foregroundCovered())
            signal();
    };
}
export function onWallpaperCover(listener: () => void) {
    coverListeners.add(listener);
    return () => { coverListeners.delete(listener); };
}
let preview: string | null = null;
const previewListeners = new Set<() => void>();
const previewGeometryListeners = new Set<() => void>();
const notifyPreview: CoverageRead = () => () => {
    previewListeners.forEach(listener => {
        try {
            listener();
        }
        catch { }
    });
};
export function setWallpaperPreview(target: string | null) {
    if (preview === target)
        return;
    preview = target;
    previewGeometryListeners.forEach(schedule => schedule());
    scheduleCoverage(notifyPreview);
}
export function onWallpaperPreview(listener: () => void) {
    previewListeners.add(listener);
    return () => { previewListeners.delete(listener); };
}
export function wallpaperPreviewOwns(element: Element) {
    if (preview === null)
        return false;
    if (element.closest('.fm-live[data-mode="stage"],.fm-canvas[data-mode="stage"],.fm-canvas[data-mode="stream"],.fm-live[data-mode="stream"]'))
        return false;
    const panel = element.closest<HTMLElement>("[data-widget-appearance]");
    return preview === "" ? !panel : panel?.dataset.widgetAppearance === preview;
}
type Rect = {
    l: number;
    r: number;
    t: number;
    b: number;
};
const rectangle = (r: DOMRectReadOnly): Rect => ({ l: r.left, r: r.right, t: r.top, b: r.bottom });
const intersect = (a: Rect, b: Rect): Rect => ({
    l: Math.max(a.l, b.l), r: Math.min(a.r, b.r), t: Math.max(a.t, b.t), b: Math.min(a.b, b.b),
});
const nonEmpty = (r: Rect) => r.r > r.l && r.b > r.t;
function opaqueColor(color: string) {
    if (!color || color === "transparent")
        return false;
    const slash = /\/\s*([\d.]+)(%?)\s*\)$/.exec(color);
    if (slash)
        return Number(slash[1]) >= (slash[2] ? 100 : 1);
    const rgba = /^rgba?\(([^)]+)\)$/.exec(color);
    if (rgba) {
        const values = rgba[1].split(",");
        return values.length !== 4 || Number(values[3]) >= 1;
    }
    return /^(?:color|oklch|oklab|lab|lch|hsl|hwb)\([^/]+\)$/.test(color);
}
function plainRect(style: CSSStyleDeclaration) {
    if (style.display === "none" || style.contentVisibility === "hidden" ||
        style.visibility !== "visible" || Number(style.opacity) < 1 ||
        style.mixBlendMode && style.mixBlendMode !== "normal" ||
        style.clip && style.clip !== "auto" ||
        style.clipPath && style.clipPath !== "none" ||
        style.maskImage && style.maskImage !== "none" ||
        style.filter && style.filter !== "none")
        return false;
    if ([style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomLeftRadius, style.borderBottomRightRadius]
        .some(radius => radius.split(/\s+/).some(value => parseFloat(value) > 0)))
        return false;
    if (style.transform !== "none") {
        try {
            const m = new DOMMatrixReadOnly(style.transform);
            if (!m.is2D || m.b || m.c || m.a <= 0 || m.d <= 0)
                return false;
        }
        catch {
            return false;
        }
    }
    return true;
}
function opaqueRect(element: HTMLElement, root: HTMLElement, pseudo = false): Rect | null {
    if (element.closest("[data-preparing],[hidden],[inert]"))
        return null;
    const style = readStyle(element);
    const paint = pseudo ? readStyle(element, "::before") : style;
    if (!plainRect(style) || !plainRect(paint) || !opaqueColor(paint.backgroundColor) ||
        pseudo && (paint.content === "none" || paint.content === "normal"))
        return null;
    let rect = rectangle(readRect(element));
    if (!pseudo && paint.backgroundClip !== "border-box") {
        if ([paint.borderTopWidth, paint.borderRightWidth, paint.borderBottomWidth, paint.borderLeftWidth].some(w => parseFloat(w) > 0) ||
            paint.backgroundClip !== "padding-box")
            return null;
    }
    for (let parent = element.parentElement; parent && parent !== root; parent = parent.parentElement) {
        const p = readStyle(parent);
        if (p.display === "contents")
            continue;
        if (!plainRect(p))
            return null;
        if (p.overflowX !== "visible" || p.overflowY !== "visible") {
            if ([p.borderTopWidth, p.borderRightWidth, p.borderBottomWidth, p.borderLeftWidth].some(w => parseFloat(w) > 0))
                return null;
            rect = intersect(rect, rectangle(readRect(parent)));
        }
    }
    return nonEmpty(rect) ? rect : null;
}
const chromeSelector = ":scope > :is(.tw-workspace-navbar,.workspace-navbar-reveal-area,.mt,.tw-offline-header,.tw-guest-banner)";
function opaqueChrome(root: HTMLElement) {
    return [...root.querySelectorAll<HTMLElement>(chromeSelector)].flatMap(el => {
        const rect = opaqueRect(el, root, el.matches(".tw-workspace-navbar,.workspace-navbar-reveal-area"));
        return rect ? [rect] : [];
    });
}
function fullyCovered(bounds: Rect, rectangles: Rect[]) {
    if (!nonEmpty(bounds))
        return false;
    const rects = rectangles.map(r => intersect(r, bounds)).filter(nonEmpty);
    const edges = [...new Set([bounds.l, bounds.r, ...rects.flatMap(r => [r.l, r.r])])].sort((a, b) => a - b);
    for (let i = 1; i < edges.length; i++) {
        const left = edges[i - 1], right = edges[i];
        const band = rects.filter(r => r.l <= left && r.r >= right).sort((a, b) => a.t - b.t);
        let bottom = bounds.t;
        for (const r of band) {
            if (r.t > bottom)
                break;
            bottom = Math.max(bottom, r.b);
        }
        if (bottom < bounds.b)
            return false;
    }
    return true;
}
export function watchOpaqueBoard(area: HTMLElement, floating: boolean, defaultOpaque: boolean, onChange?: (covered: boolean) => void): () => void {
    const root = area.closest<HTMLElement>(".tw");
    let visuallyCovered = false, dead = false;
    let release: (() => void) | undefined;
    let panels: HTMLElement[] = [];
    const dragging = () => document.body.matches(".tw-dragging,.tw-resizing,.workspace-space-dragging");
    const setCovered = (covered: boolean) => {
        if (dead && covered || visuallyCovered === covered)
            return;
        visuallyCovered = covered;
        if (onChange)
            onChange(covered);
        else if (covered)
            release = coverWallpaper(false, true);
        else {
            release?.();
            release = undefined;
        }
    };
    const check: CoverageRead = () => {
        if (dead)
            return;
        if (!root || navbarFlightPending(root) || dragging() || root.hasAttribute("data-switching")) {
            return () => setCovered(false);
        }
        const solid = panels.filter(panel => {
            const own = panel.hasAttribute("data-widget-appearance") ? panel
                : panel.querySelector<HTMLElement>(":scope > .tw-panel[data-widget-appearance]");
            return own ? own.classList.contains("ws-appearance") && !own.classList.contains("tw-glass") : onChange && root ? !root.classList.contains("tw-glass") : defaultOpaque;
        });
        if (!solid.length)
            return () => setCovered(false);
        const paint = solid.flatMap(panel => panel.matches("[data-mobile-pane]") ? [panel] :
            [panel, ...panel.querySelectorAll<HTMLElement>(":scope > :is(.tw-ph,.tw-pb), :scope > .tw-panel > :is(.tw-ph,.tw-pb)")]);
        const rects = paint.flatMap(el => { const r = opaqueRect(el, root); return r ? [r] : []; });
        const covered = fullyCovered(rectangle(readRect(root)), [...rects, ...opaqueChrome(root)]);
        return () => setCovered(covered);
    };
    const schedule = () => {
        if (!dead)
            scheduleCoverage(check);
    };
    const sizes = new ResizeObserver(() => {
        if (!dead && (visuallyCovered || !document.body.matches(".tw-dragging,.tw-resizing")))
            scheduleCoverage(check, true);
    });
    const looks = new MutationObserver(records => {
        const wasCovered = visuallyCovered;
        if (wasCovered)
            setCovered(false);
        if (wasCovered || records.some(r => r.attributeName !== "style"))
            schedule();
    });
    const bind = () => {
        sizes.disconnect();
        looks.disconnect();
        const projected = root?.classList.contains("tw-mobile-groups");
        panels = [...area.querySelectorAll<HTMLElement>(projected ? ".tw-pb-tab[data-mobile-pane]" : floating ? ".tw-float[data-float-uid]" : ".tw-panel[data-tw-uid]")];
        sizes.observe(area);
        if (root) {
            sizes.observe(root);
            for (const el of root.querySelectorAll<HTMLElement>(chromeSelector)) {
                sizes.observe(el);
                looks.observe(el, { attributes: true, attributeFilter: ["class", "hidden", "data-navbar-reserve-hidden", "data-navbar-hidden", "data-navbar-transitioning"] });
            }
        }
        for (const panel of panels) {
            sizes.observe(panel);
            looks.observe(panel, { attributes: true, attributeFilter: floating || projected ? ["data-widget-appearance", "data-glass-step", "data-preparing", "inert", "hidden", "style"] : ["data-widget-appearance", "data-glass-step", "data-preparing", "inert", "hidden"] });
            if (floating && !projected) {
                const panelScope = panel.querySelector(".tw-panel");
                if (panelScope)
                    looks.observe(panelScope, { attributes: true, attributeFilter: ["data-widget-appearance", "data-glass-step", "data-preparing"] });
            }
        }
        schedule();
    };
    bind();
    const rootKey = () => root ? [root.classList.contains("tw-floating"), root.classList.contains("tw-mobile-groups"), root.classList.contains("tw-glass"), root.dataset.glassStep, root.dataset.navbarPosition, root.dataset.wsTheme, root.hasAttribute("data-switching")].join(":") : "";
    let key = rootKey();
    const rootFlags = root ? new MutationObserver(() => {
        const next = rootKey();
        if (next === key)
            return;
        key = next;
        floating = root.classList.contains("tw-floating");
        setCovered(false);
        bind();
    }) : null;
    rootFlags?.observe(root!, { attributes: true, attributeFilter: ["data-glass-step", "data-navbar-position", "data-ws-theme", "data-switching", "class"] });
    let moving = dragging();
    const dragFlags = new MutationObserver(() => {
        const next = dragging();
        if (moving === next)
            return;
        moving = next;
        if (moving)
            setCovered(false);
        else
            schedule();
    });
    dragFlags.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    const selector = ".tw-panel[data-tw-uid],.tw-float[data-float-uid],.tw-pb-tab[data-mobile-pane]";
    const topology = onChange ? new MutationObserver(records => {
        if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node => node instanceof Element && (node.matches(selector) || node.querySelector(selector)))))
            bind();
    }) : null;
    topology?.observe(area, { childList: true, subtree: true });
    const onMotion = () => { setCovered(false); };
    root?.addEventListener("itsha-navbar-motion-start", onMotion);
    root?.addEventListener("itsha-navbar-motion-end", schedule);
    return () => {
        dead = true;
        root?.removeEventListener("itsha-navbar-motion-start", onMotion);
        root?.removeEventListener("itsha-navbar-motion-end", schedule);
        rootFlags?.disconnect();
        topology?.disconnect();
        dragFlags.disconnect();
        sizes.disconnect();
        looks.disconnect();
        cancelCoverage(check);
        setCovered(false);
    };
}
export function watchFullDrawers(root: HTMLElement, area: HTMLElement, onChange?: (covered: boolean, board?: boolean) => void) {
    let release: (() => void) | undefined, releaseBoard: (() => void) | undefined;
    let visuallyCovered = false, boardCovered = false, dead = false;
    let frames: HTMLElement[] = [];
    const setCovered = (covered: boolean, board = covered) => {
        if (dead && (covered || board) || covered === visuallyCovered && board === boardCovered)
            return;
        const previousBoard = boardCovered;
        visuallyCovered = covered;
        boardCovered = board;
        if (onChange)
            onChange(covered, board);
        else {
            if (board && !covered && !releaseBoard)
                releaseBoard = coverWallpaper(false, true);
            if (covered && (!release || board !== previousBoard)) {
                const next = coverWallpaper(true, true, board);
                release?.();
                release = next;
            }
            else if (!covered && release) {
                release();
                release = undefined;
            }
            if ((!board || covered) && releaseBoard) {
                releaseBoard();
                releaseBoard = undefined;
            }
        }
    };
    const check: CoverageRead = () => {
        if (dead)
            return;
        const opened = frames.filter(frame => frame.dataset.open === "true");
        if (!opened.length)
            return () => setCovered(false);
        if (navbarFlightPending(root))
            return () => setCovered(false);
        const rects = opened.flatMap(frame => {
            if (frame.hasAttribute("data-sliding") || frame.hasAttribute("data-preparing"))
                return [];
            const sheet = frame.querySelector<HTMLElement>(":scope > :is(.ms,.tw-picker)");
            const rect = sheet && opaqueRect(sheet, root);
            return rect ? [rect] : [];
        });
        if (!rects.length)
            return () => setCovered(false);
        const covered = fullyCovered(rectangle(readRect(area)), rects);
        const board = fullyCovered(rectangle(readRect(root)), [...rects, ...opaqueChrome(root)]);
        return () => setCovered(covered, board);
    };
    const schedule = () => {
        if (dead)
            return;
        if ((visuallyCovered || boardCovered) && !frames.some(frame => frame.dataset.open === "true" &&
            !frame.hasAttribute("data-sliding") && !frame.hasAttribute("data-preparing")))
            setCovered(false);
        if (visuallyCovered || boardCovered || frames.some(frame => frame.dataset.open === "true"))
            scheduleCoverage(check);
    };
    const flags = new MutationObserver(records => {
        invalidatePreparedCoverage(records);
        if (records.some(record => record.type === 'childList'))
            bind();
        else
            schedule();
    });
    const bind = () => {
        flags.disconnect();
        sizes.disconnect();
        sizes.observe(area);
        sizes.observe(root);
        frames = [...root.querySelectorAll<HTMLElement>(":scope > .workspace-drawer-frame")];
        flags.observe(root, { attributes: true, attributeFilter: ["data-glass-step", "data-ws-theme", "class"] });
        for (const frame of frames) {
            flags.observe(frame, { attributes: true, attributeFilter: ["data-open", "data-preparing", "data-sliding", "data-content-bounded"], childList: true });
            sizes.observe(frame);
            const sheet = frame.querySelector<HTMLElement>(":scope > :is(.ms,.tw-picker)");
            if (sheet) {
                sizes.observe(sheet);
                flags.observe(sheet, { attributes: true, attributeFilter: ['class', 'style', 'data-glass-step', 'data-ws-theme'] });
            }
        }
        schedule();
    };
    const mounts = new MutationObserver(records => {
        if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node => node instanceof Element && node.matches(".workspace-drawer-frame"))))
            bind();
    });
    mounts.observe(root, { childList: true });
    const sizes = new ResizeObserver(() => {
        if (!dead && (visuallyCovered || boardCovered || frames.some(frame => frame.dataset.open === "true")))
            scheduleCoverage(check, true);
    });
    const onMotion = () => { setCovered(false); };
    root.addEventListener("itsha-navbar-motion-start", onMotion);
    root.addEventListener("itsha-navbar-motion-end", schedule);
    bind();
    return () => {
        dead = true;
        root.removeEventListener("itsha-navbar-motion-start", onMotion);
        root.removeEventListener("itsha-navbar-motion-end", schedule);
        flags.disconnect();
        mounts.disconnect();
        sizes.disconnect();
        cancelCoverage(check);
        setCovered(false);
    };
}
type RoundedCover = {
    box: Rect;
    clip: Rect;
    corners: [
        number,
        number
    ][];
};
const sharpPanels = ".tw-panel[data-tw-uid],.tw-pb-tab[data-mobile-pane]";
const sharpChrome = ".tw-workspace-navbar,.workspace-navbar-reveal-area,.mt,.tw-offline-header,.tw-guest-banner,.tw-people-strip";
const sharpOverlays = "local_1633aff10ecf";
const sharpSurfaces = [sharpPanels, sharpChrome, sharpOverlays].join(",");
const sharpGeometry = sharpSurfaces + "local_a3746c1eca5c";
const pixels = (value: string, length: number) => {
    if (value.endsWith("%"))
        return parseFloat(value) / 100 * length;
    if (value === "0" || value.endsWith("px"))
        return Number.parseFloat(value);
    return NaN;
};
function painted(style: CSSStyleDeclaration, partial = false) {
    return style.display !== "none" && style.display !== "contents" &&
        style.visibility === "visible" && (partial ? Number(style.opacity) > 0 : Number(style.opacity) === 1);
}
function frosted(style: CSSStyleDeclaration) {
    const filter = style.getPropertyValue("backdrop-filter") || style.getPropertyValue("-webkit-backdrop-filter");
    return Number(/blur\(([\d.]+)px\)/.exec(filter)?.[1]) > 0;
}
function surfaceFrosted(el: HTMLElement, style: CSSStyleDeclaration, pseudo?: "::before" | "::after") {
    return el.dataset.frostPicture === (pseudo || "self") || frosted(style);
}
function axisAligned(style: CSSStyleDeclaration) {
    if (style.clip && style.clip !== "auto" || style.maskImage && style.maskImage !== "none" ||
        style.filter && style.filter !== "none" || style.mixBlendMode !== "normal")
        return false;
    if (style.transform === "none")
        return true;
    try {
        const m = new DOMMatrixReadOnly(style.transform);
        return m.is2D && !m.b && !m.c && m.a > 0 && m.d > 0 ||
            !m.is2D && !m.m12 && !m.m13 && !m.m14 && !m.m21 && !m.m23 &&
                !m.m24 && !m.m31 && !m.m32 && !m.m34 && m.m11 > 0 && m.m22 > 0 && m.m44 === 1;
    }
    catch {
        return false;
    }
}
function roundedCover(element: HTMLElement, root: HTMLElement, allowFrost: boolean, pseudo?: "::before" | "::after", knownOpaque = false, maskOnly = false): RoundedCover | null {
    const style = readStyle(element), paint = pseudo ? readStyle(element, pseudo) : style;
    if (!painted(style, maskOnly) || !painted(paint, maskOnly) || pseudo &&
        (["none", "normal"].includes(paint.content) || paint.position !== "absolute"))
        return null;
    if (!axisAligned(style) || !axisAligned(paint) || paint.clipPath && paint.clipPath !== "none")
        return null;
    if (!knownOpaque && !(allowFrost && surfaceFrosted(element, paint, pseudo)) && !opaqueColor(paint.backgroundColor))
        return null;
    let box = rectangle(readRect(element));
    if (!nonEmpty(box))
        return null;
    if (pseudo) {
        const w = box.r - box.l, h = box.b - box.t;
        let t = pixels(paint.top, h), r = pixels(paint.right, w), b = pixels(paint.bottom, h), l = pixels(paint.left, w);
        const ph = pixels(paint.height, h), pw = pixels(paint.width, w);
        if (!Number.isFinite(t) && Number.isFinite(b) && Number.isFinite(ph))
            t = h - b - ph;
        if (!Number.isFinite(b) && Number.isFinite(t) && Number.isFinite(ph))
            b = h - t - ph;
        if (!Number.isFinite(l) && Number.isFinite(r) && Number.isFinite(pw))
            l = w - r - pw;
        if (!Number.isFinite(r) && Number.isFinite(l) && Number.isFinite(pw))
            r = w - l - pw;
        if (![t, r, b, l].every(Number.isFinite))
            return null;
        const sx = element.matches(".tw-pb-tab[data-mobile-pane]") ? element.scrollLeft : 0;
        const sy = element.matches(".tw-pb-tab[data-mobile-pane]") ? element.scrollTop : 0;
        box = { l: box.l + l - sx, r: box.r - r - sx, t: box.t + t - sy, b: box.b - b - sy };
        if (!nonEmpty(box))
            return null;
    }
    let clip = rectangle(readRect(root));
    if (pseudo && element.matches(".tw-pb-tab[data-mobile-pane]") && (element.scrollTop || element.scrollLeft)) {
        clip = intersect(clip, rectangle(readRect(element)));
    }
    for (let parent = element.parentElement; parent && parent !== root; parent = parent.parentElement) {
        const p = readStyle(parent);
        if (p.display === "contents")
            continue;
        if (!painted(p, maskOnly) || !axisAligned(p))
            return null;
        if (p.overflowX !== "visible" || p.overflowY !== "visible" || p.clipPath && p.clipPath !== "none") {
            let bounds = rectangle(readRect(parent));
            if (p.clipPath && p.clipPath !== "none") {
                const inset = /^inset\(([^()]*)\)$/.exec(p.clipPath)?.[1]?.trim().split(/\s+/);
                if (!inset || inset.length > 4)
                    return null;
                const w = bounds.r - bounds.l, h = bounds.b - bounds.t;
                const [top, right = top, bottom = top, left = right] = inset;
                const t = pixels(top, h), r = pixels(right, w), b = pixels(bottom, h), l = pixels(left, w);
                if (![t, r, b, l].every(Number.isFinite))
                    return null;
                bounds = { l: bounds.l + l, r: bounds.r - r, t: bounds.t + t, b: bounds.b - b };
            }
            const w = bounds.r - bounds.l, h = bounds.b - bounds.t;
            const radii = [p.borderTopLeftRadius, p.borderTopRightRadius, p.borderBottomRightRadius, p.borderBottomLeftRadius];
            if (radii.some(value => parseFloat(value) > 0)) {
                const [tl, tr, br, bl] = radii.map(value => {
                    const [x, y = x] = value.split(/\s+/);
                    return [pixels(x, w) || 0, pixels(y, h) || 0];
                });
                const a = { l: bounds.l + Math.max(tl[0], bl[0]), r: bounds.r - Math.max(tr[0], br[0]), t: bounds.t, b: bounds.b };
                const b = { l: bounds.l, r: bounds.r, t: bounds.t + Math.max(tl[1], tr[1]), b: bounds.b - Math.max(bl[1], br[1]) };
                const inside = (outer: Rect) => outer.l <= box.l && outer.r >= box.r && outer.t <= box.t && outer.b >= box.b;
                if (!inside(a) && !inside(b))
                    return null;
            }
            clip = intersect(clip, bounds);
        }
    }
    if (!nonEmpty(intersect(clip, box)))
        return null;
    const w = box.r - box.l, h = box.b - box.t;
    const corners = [paint.borderTopLeftRadius, paint.borderTopRightRadius, paint.borderBottomRightRadius, paint.borderBottomLeftRadius].map(value => {
        const [x, y = x] = value.split(/\s+/);
        return [Math.max(0, pixels(x, w) || 0), Math.max(0, pixels(y, h) || 0)];
    });
    const ratio = Math.min(1, w / (corners[0][0] + corners[1][0] || 1), w / (corners[3][0] + corners[2][0] || 1), h / (corners[0][1] + corners[3][1] || 1), h / (corners[1][1] + corners[2][1] || 1));
    return { box, clip, corners: corners.map(([x, y]): [
            number,
            number
        ] => [x * ratio, y * ratio]) };
}
function inscribedRects({ box, clip, corners: [tl, tr, br, bl] }: RoundedCover) {
    return [
        { l: box.l + Math.max(tl[0], bl[0]), r: box.r - Math.max(tr[0], br[0]), t: box.t, b: box.b },
        { l: box.l, r: box.r, t: box.t + Math.max(tl[1], tr[1]), b: box.b - Math.max(bl[1], br[1]) }
    ].map(r => intersect(r, clip)).filter(nonEmpty);
}
function coveredByShapes(bounds: Rect, shapes: RoundedCover[], proof: Rect[]) {
    if (fullyCovered(bounds, proof))
        return true;
    const relevant = shapes.filter(s => nonEmpty(intersect(bounds, intersect(s.box, s.clip))));
    if (!fullyCovered(bounds, relevant.map(s => intersect(s.box, s.clip))))
        return false;
    const edges = [...new Set([bounds.l, bounds.r, ...relevant.flatMap(s => {
                const r = intersect(bounds, intersect(s.box, s.clip));
                return [r.l, r.r];
            })])].sort((a, b) => a - b);
    const inset = (dx: number, [rx, ry]: [
        number,
        number
    ]) => rx && ry && dx < rx
        ? ry * (1 - Math.sqrt(Math.max(0, 1 - (1 - Math.max(0, dx) / rx) ** 2))) : 0;
    const vertical = ({ box, clip, corners: [tl, tr, br, bl] }: RoundedCover, x: number) => ({
        t: Math.max(clip.t, box.t + Math.max(inset(x - box.l, tl), inset(box.r - x, tr))),
        b: Math.min(clip.b, box.b - Math.max(inset(x - box.l, bl), inset(box.r - x, br))),
    });
    const coversBand = (left: number, right: number) => {
        const intervals = relevant.flatMap(s => {
            const r = intersect(s.box, s.clip);
            if (r.l > left || r.r < right)
                return [];
            const a = vertical(s, left), b = vertical(s, right);
            return [{ t: Math.max(a.t, b.t), b: Math.min(a.b, b.b) }];
        }).sort((a, b) => a.t - b.t);
        let bottom = bounds.t;
        for (const r of intervals) {
            if (r.t > bottom)
                break;
            bottom = Math.max(bottom, r.b);
            if (bottom >= bounds.b)
                return true;
        }
        return false;
    };
    const epsilon = .25 / Math.max(1, window.devicePixelRatio || 1);
    const band = (l: number, r: number): boolean => {
        if (coversBand(l, r))
            return true;
        const m = (l + r) / 2;
        return r - l > epsilon && coversBand(m, m) && band(l, m) && band(m, r);
    };
    return edges.slice(1).every((r, i) => band(edges[i], r));
}
function sharpMask(bounds: Rect, covers: RoundedCover[]) {
    const w = bounds.r - bounds.l, h = bounds.b - bounds.t;
    const x = (v: number) => v - bounds.l, y = (v: number) => v - bounds.t;
    const rect = (r: Rect) => `x="${x(r.l)}" y="${y(r.t)}" width="${r.r - r.l}" height="${r.b - r.t}"`;
    const cutouts = covers.map(({ box, clip, corners: [tl, tr, br, bl] }, i) => {
        const l = x(box.l), r = x(box.r), t = y(box.t), b = y(box.b);
        const path = `M${l + tl[0]} ${t} H${r - tr[0]} A${tr.join(" ")} 0 0 1 ${r} ${t + tr[1]} V${b - br[1]} A${br.join(" ")} 0 0 1 ${r - br[0]} ${b} H${l + bl[0]} A${bl.join(" ")} 0 0 1 ${l} ${b - bl[1]} V${t + tl[1]} A${tl.join(" ")} 0 0 1 ${l + tl[0]} ${t} Z`;
        return `<clipPath id="c${i}"><rect ${rect(clip)}/></clipPath><path fill="black" clip-path="url(#c${i})" d="${path}"/>`;
    }).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}" style="mask-type:luminance"><rect width="${w}" height="${h}" fill="white"/>${cutouts}</mask><rect width="${w}" height="${h}" fill="white" mask="url(#m)"/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
export function watchSharpWallpaper(canvas: HTMLCanvasElement, onChange: (covered: boolean) => void) {
    const wrapper = canvas.closest<HTMLElement>(".tw-live");
    const root = wrapper?.closest<HTMLElement>(".tw.tw-unified-nav");
    if (!wrapper || !root)
        return () => { };
    const rootField = wrapper.parentElement === root;
    const owner = wrapper.closest<HTMLElement>(".tw-panel[data-tw-uid],.tw-pb-tab[data-mobile-pane]");
    if (!rootField && !owner)
        return () => { };
    const canMask = CSS.supports("mask-image", 'url("data:image/svg+xml,%3Csvg/%3E")') ||
        CSS.supports("-webkit-mask-image", 'url("data:image/svg+xml,%3Csvg/%3E")');
    let dead = false, lastMask = "", covered = false;
    const setCovered = (next: boolean) => {
        if (covered !== next) {
            covered = next;
            onChange(next);
        }
    };
    if (rootField && canMask && root.classList.contains("tw-glass"))
        wrapper.setAttribute("data-wallpaper-mask-pending", "");
    const clear = () => {
        wrapper.removeAttribute("data-wallpaper-mask-pending");
        if (wrapper.hasAttribute("data-wallpaper-sharp"))
            wrapper.removeAttribute("data-wallpaper-sharp");
        if (lastMask) {
            wrapper.style.removeProperty("--wallpaper-sharp-mask");
            lastMask = "";
        }
    };
    const setSharpState = (next: string) => {
        wrapper.removeAttribute("data-wallpaper-mask-pending");
        if (wrapper.dataset.wallpaperSharp !== next)
            wrapper.dataset.wallpaperSharp = next;
    };
    const check = (surfaces: HTMLElement[]) => {
        if (dead)
            return;
        const bounds = rectangle(readRect(wrapper));
        if (!nonEmpty(bounds))
            return () => { clear(); setCovered(false); };
        const vp = window.visualViewport;
        const visible = intersect(bounds, vp ? { l: vp.offsetLeft, r: vp.offsetLeft + vp.width,
            t: vp.offsetTop, b: vp.offsetTop + vp.height } : { l: 0, r: window.innerWidth, t: 0, b: window.innerHeight });
        const previewing = wallpaperPreviewOwns(canvas);
        const projected = root.classList.contains("tw-mobile-groups");
        const glass = root.classList.contains("tw-glass");
        const covers: RoundedCover[] = [];
        const unproved: RoundedCover[] = [];
        let hasFrost = false;
        for (const el of surfaces) {
            if (!el.isConnected || el.closest('.tw-live,[data-pane-parked],[hidden],.workspace-drawer-frame[data-present="false"],.workspace-appearance-host[data-parked]') ||
                (el.classList.contains("set-imgpop") && !el.classList.contains("open")) || el.closest(".tw") !== root)
                continue;
            const panel = el.matches(sharpPanels);
            if (panel && projected !== el.hasAttribute("data-mobile-pane"))
                continue;
            if (!projected && el.matches(".tf-bar,[data-bar-glass-active],[data-bar-stack]"))
                continue;
            if (!rootField) {
                if (owner?.contains(el))
                    continue;
                if (panel) {
                    if (!owner)
                        continue;
                    const front = projected ? el : el.closest(".tw-float") || el;
                    const back = projected ? owner : owner.closest(".tw-float") || owner;
                    const depth = (node: Element) => Number.parseInt(readStyle(node).zIndex) || 0;
                    if (front === back || depth(front) < depth(back) ||
                        depth(front) === depth(back) && !(back.compareDocumentPosition(front) & Node.DOCUMENT_POSITION_FOLLOWING))
                        continue;
                }
            }
            const style = readStyle(el);
            if (style.display === "none" || style.display === "contents" || style.visibility !== "visible" || Number(style.opacity) === 0)
                continue;
            const surfaceBounds = intersect(bounds, rectangle(readRect(el)));
            if (!nonEmpty(surfaceBounds))
                continue;
            const before = readStyle(el, "::before"), after = readStyle(el, "::after");
            const ownLook = el.classList.contains("ws-appearance");
            const solidLook = panel && (ownLook ? !el.classList.contains("tw-glass") : !glass);
            const ownPhoto = panel && ownLook && el.dataset.wsWall !== "none" && el.dataset.wsWall !== "custom" && style.backgroundImage.includes("url(");
            let shape = roundedCover(el, root, rootField, undefined, solidLook && !projected || ownPhoto);
            const first = roundedCover(el, root, rootField, "::before"), second = roundedCover(el, root, rootField, "::after");
            if (shape)
                covers.push(shape);
            if (first)
                covers.push(first);
            if (second)
                covers.push(second);
            if (rootField && (shape && surfaceFrosted(el, style) || first && surfaceFrosted(el, before, "::before") || second && frosted(after)))
                hasFrost = true;
            if (panel && solidLook && projected && !shape) {
                const host = el.querySelector<HTMLElement>(":scope > .widget-host");
                if (host) {
                    const s = readStyle(host);
                    const r = rectangle(readRect(host));
                    const t = pixels(s.paddingTop, r.b - r.t) || 0;
                    const b = pixels(s.getPropertyValue("--tw-bar-clear").trim(), r.b - r.t) || 0;
                    shape = roundedCover(host, root, rootField, undefined, true);
                    if (shape) {
                        shape.box.t += t;
                        shape.box.b -= b;
                        if (nonEmpty(shape.box))
                            covers.push(shape);
                    }
                }
            }
            if (rootField && !shape && !first && !second) {
                const a = roundedCover(el, root, true, "::before", false, true);
                const b = roundedCover(el, root, true, "::after", false, true);
                const c = roundedCover(el, root, true, undefined, false, true);
                if (a)
                    unproved.push(a);
                if (b)
                    unproved.push(b);
                if (c)
                    unproved.push(c);
                if (a && surfaceFrosted(el, before, "::before") || b && frosted(after) || c && surfaceFrosted(el, style))
                    hasFrost = true;
                if (!a && !b && !c && (!panel || !projected) &&
                    !el.matches(".workspace-navbar-reveal-area,[data-bar-stack]")) {
                    const fallback = roundedCover(el, root, false, undefined, true, true);
                    if (fallback)
                        unproved.push(fallback);
                }
            }
        }
        const maskCovers = rootField && hasFrost && canMask ? [...covers, ...unproved] : covers;
        const proof = maskCovers.flatMap(inscribedRects);
        const full = !nonEmpty(visible) || coveredByShapes(visible, maskCovers, proof);
        if (previewing && full)
            return () => { clear(); setCovered(false); };
        if (!rootField || !hasFrost || !canMask && !full) {
            return () => { clear(); setCovered(full); };
        }
        const next = full ? "" : sharpMask(bounds, maskCovers);
        return () => {
            if (dead)
                return;
            if (next !== lastMask) {
                if (next)
                    wrapper.style.setProperty("--wallpaper-sharp-mask", next);
                else
                    wrapper.style.removeProperty("--wallpaper-sharp-mask");
                lastMask = next;
            }
            setSharpState(full ? "covered" : "visible");
            setCovered(full);
        };
    };
    const geometry = watchWallpaperGeometry(root, check, wrapper);
    return () => { dead = true; geometry.stop(); clear(); setCovered(false); };
}
export const wallpaperRect = readRect;
export const wallpaperStyle = readStyle;
export type GeometryHint = {
    paneOnly: boolean;
};
type GeometrySubscriber = (surfaces: HTMLElement[], hint?: GeometryHint) => (() => void) | void;
type GeometryWatch = {
    subscribe: (read: GeometrySubscriber, extra?: HTMLElement, rootResize?: () => void) => () => void;
    schedule: () => void;
};
const geometryWatches = new WeakMap<HTMLElement, GeometryWatch>();
export function watchWallpaperGeometry(root: HTMLElement, read: GeometrySubscriber, extra?: HTMLElement, rootResize?: () => void) {
    let watch = geometryWatches.get(root);
    if (!watch) {
        watch = createGeometryWatch(root);
        geometryWatches.set(root, watch);
    }
    return { stop: watch.subscribe(read, extra, rootResize), schedule: watch.schedule };
}
function createGeometryWatch(root: HTMLElement): GeometryWatch {
    let dead = false;
    let surfaces: HTMLElement[] = [], topologyDirty = true, fullInvalidated = true;
    const observedSizes = new WeakMap<Element, string>();
    const transitions = new Map<Element, Map<string, number>>();
    const subscribers = new Map<GeometrySubscriber, {
        extra?: HTMLElement;
        rootResize?: () => void;
    }>();
    const selector = sharpGeometry + ",.tw-station-static,.tw-station-static > canvas,.tw-upload-live";
    const tracksDrawerSlide = () => {
        for (const sub of subscribers.values())
            if (sub.extra)
                return true;
        return false;
    };
    const moving = () => navbarFlightPending(root) ||
        (tracksDrawerSlide() && surfaces.some(el => el.closest('.workspace-drawer-frame[data-sliding="true"]'))) ||
        transitions.size > 0;
    const tick: CoverageRead = () => {
        if (dead || document.hidden)
            return;
        const paneOnly = !topologyDirty && !fullInvalidated;
        fullInvalidated = false;
        if (topologyDirty)
            rebind();
        const now = performance.now();
        for (const [el, properties] of transitions) {
            if (el.closest("[data-pane-parked]")) {
                transitions.delete(el);
                continue;
            }
            for (const [key, end] of properties) {
                if (end === Infinity) {
                    const pseudo = key.endsWith('::before') ? '::before' : key.endsWith('::after') ? '::after' : null;
                    const s = readStyle(el, pseudo);
                    const ms = (list: string) => Math.max(0, ...list.split(',').map(value => parseFloat(value) * (value.trim().endsWith('ms') ? 1 : 1000)));
                    properties.set(key, now + ms(s.transitionDuration) + ms(s.transitionDelay) + 64);
                }
                else if (now > end)
                    properties.delete(key);
            }
            if (!el.isConnected || !properties.size)
                transitions.delete(el);
        }
        const hint: GeometryHint = { paneOnly };
        const apply = [...subscribers.keys()].map(read => read(surfaces, hint));
        return () => {
            if (dead)
                return;
            for (const write of apply)
                if (typeof write === "function")
                    write();
            if (moving()) {
                fullInvalidated = true;
                schedule();
            }
        };
    };
    const schedule = () => {
        if (!dead && !document.hidden)
            scheduleCoverage(tick);
    };
    const scheduleFull = () => { fullInvalidated = true; schedule(); };
    let rootSize = "";
    const sizes = new ResizeObserver(entries => {
        if (dead || document.hidden)
            return;
        let changed = false;
        for (const entry of entries) {
            if (entry.target.closest('[data-pane-parked],[hidden],.workspace-drawer-frame[data-present="false"],.workspace-appearance-host[data-parked]'))
                continue;
            const box = entry.borderBoxSize?.[0];
            const size = box ? `${box.inlineSize}:${box.blockSize}` : `${entry.contentRect.width}:${entry.contentRect.height}`;
            if (entry.target === root) {
                if (rootSize && rootSize !== size)
                    for (const sub of subscribers.values())
                        sub.rootResize?.();
                rootSize = size;
            }
            if (observedSizes.get(entry.target) === size && entry.target.closest(".tw-pb-tab[data-mobile-pane]"))
                continue;
            observedSizes.set(entry.target, size);
            changed = true;
        }
        if (!changed)
            return;
        fullInvalidated = true;
        scheduleCoverage(tick, true);
    });
    const attributes = [
        "class", "style", "hidden", "data-open", "data-sliding", "data-present", "data-preparing",
        "data-navbar-hidden", "data-navbar-transitioning", "data-navbar-reserve-hidden", "data-navbar-position",
        "data-glass-step", "data-ws-theme", "data-ws-wall", "data-widget-appearance", "data-kb-owner", "data-kb-host", "data-kb-lift",
        "data-frost-picture", "data-ws-material", "data-glass-backdrop", "data-ready", "data-station-static-ready",
        "data-switching", "data-mobile-pane", "data-pane-parked", "data-mobile-top", "data-mobile-bottom", "data-slide-side", "data-content-bounded"
    ];
    const looks = new MutationObserver(records => {
        invalidatePreparedCoverage(records);
        const stripPicture = (style: string | null) => (style ?? "").replace(/--ws-picture-[\w-]+:[^;]*;?/g, "").trim();
        let relevant = false, onlyPanePark = true;
        for (const r of records) {
            if (r.attributeName === "data-mobile-pane") {
                topologyDirty = true;
                relevant = true;
                onlyPanePark = false;
                continue;
            }
            if (r.attributeName === "data-frost-picture")
                continue;
            if (r.attributeName === "style" && stripPicture(r.oldValue) === stripPicture((r.target as Element).getAttribute("style")))
                continue;
            relevant = true;
            if (r.attributeName !== "data-pane-parked" || !(r.target instanceof Element) || !r.target.matches(".tw-pb-tab[data-mobile-pane]")) {
                onlyPanePark = false;
            }
        }
        if (!relevant)
            return;
        if (!onlyPanePark)
            fullInvalidated = true;
        schedule();
    });
    const bind = () => { topologyDirty = true; fullInvalidated = true; schedule(); };
    const sized = new Set<HTMLElement>();
    const rebind = () => {
        topologyDirty = false;
        surfaces = [...root.querySelectorAll<HTMLElement>(sharpSurfaces)];
        const nodes = [...root.querySelectorAll<HTMLElement>(selector)];
        const next = new Set<HTMLElement>([root, ...nodes]);
        for (const { extra } of subscribers.values())
            if (extra)
                next.add(extra);
        for (const el of sized)
            if (!next.has(el)) {
                sizes.unobserve(el);
                sized.delete(el);
            }
        for (const el of next)
            if (!sized.has(el)) {
                sizes.observe(el, el === root ? { box: "border-box" } : undefined);
                sized.add(el);
            }
        looks.disconnect();
        looks.observe(root, { attributes: true, attributeOldValue: true, attributeFilter: attributes });
        for (const el of nodes)
            looks.observe(el, { attributes: true, attributeOldValue: true, attributeFilter: attributes });
    };
    const topology = new MutationObserver(records => {
        let structural = false, mutatedElement = false;
        for (const record of records) {
            if (record.target instanceof Element && record.target.matches(".workspace-drawer-frame")) {
                structural = true;
                break;
            }
            for (const node of record.addedNodes) {
                if (node instanceof Element) {
                    mutatedElement = true;
                    if (node.matches(selector) || node.querySelector(selector)) {
                        structural = true;
                        break;
                    }
                }
            }
            if (structural)
                break;
            for (const node of record.removedNodes) {
                if (node instanceof Element) {
                    mutatedElement = true;
                    if (node.matches(selector) || node.querySelector(selector)) {
                        structural = true;
                        break;
                    }
                }
            }
            if (structural)
                break;
        }
        if (structural) {
            invalidatePreparedCoverage();
            bind();
        }
        else if (mutatedElement)
            invalidatePreparedCoverage();
    });
    topology.observe(root, { subtree: true, childList: true });
    const geometryProperties = /^(?:transform|translate|scale|inset|top|right|bottom|left|width|height|border-.*radius|opacity)/;
    const transition = (event: TransitionEvent) => {
        const el = event.target;
        if (!(el instanceof Element) || !el.matches(sharpGeometry) || !geometryProperties.test(event.propertyName))
            return;
        const key = event.propertyName + event.pseudoElement;
        if (event.type === "transitionrun") {
            if (el.closest("[data-pane-parked]"))
                return;
            let active = transitions.get(el);
            if (!active)
                transitions.set(el, active = new Map());
            active.set(key, Infinity);
        }
        else {
            const active = transitions.get(el);
            active?.delete(key);
            if (!active?.size)
                transitions.delete(el);
        }
        scheduleFull();
    };
    previewGeometryListeners.add(scheduleFull);
    const transparency = window.matchMedia("(prefers-reduced-transparency: reduce)");
    transparency.addEventListener("change", scheduleFull);
    const paneScroll = (event: Event) => {
        if (event.target instanceof HTMLElement && event.target.matches(".tw-pb-tab[data-mobile-pane]"))
            scheduleFull();
    };
    root.addEventListener("scroll", paneScroll, true);
    root.addEventListener("transitionrun", transition);
    root.addEventListener("transitionend", transition);
    root.addEventListener("transitioncancel", transition);
    root.addEventListener("itsha-navbar-motion-start", scheduleFull);
    root.addEventListener("itsha-navbar-motion-end", scheduleFull);
    window.addEventListener("resize", scheduleFull);
    window.visualViewport?.addEventListener("resize", scheduleFull);
    window.visualViewport?.addEventListener("scroll", scheduleFull);
    document.addEventListener("visibilitychange", scheduleFull);
    const stop = () => {
        document.removeEventListener("visibilitychange", scheduleFull);
        dead = true;
        geometryWatches.delete(root);
        cancelCoverage(tick);
        topology.disconnect();
        sizes.disconnect();
        looks.disconnect();
        previewGeometryListeners.delete(scheduleFull);
        transitions.clear();
        transparency.removeEventListener("change", scheduleFull);
        root.removeEventListener("scroll", paneScroll, true);
        root.removeEventListener("transitionrun", transition);
        root.removeEventListener("transitionend", transition);
        root.removeEventListener("transitioncancel", transition);
        root.removeEventListener("itsha-navbar-motion-start", scheduleFull);
        root.removeEventListener("itsha-navbar-motion-end", scheduleFull);
        window.removeEventListener("resize", scheduleFull);
        window.visualViewport?.removeEventListener("resize", scheduleFull);
        window.visualViewport?.removeEventListener("scroll", scheduleFull);
    };
    return { schedule: scheduleFull, subscribe(read, extra, rootResize) {
            subscribers.set(read, { extra, rootResize });
            bind();
            return () => {
                subscribers.delete(read);
                if (!subscribers.size)
                    stop();
                else
                    bind();
            };
        } };
}
