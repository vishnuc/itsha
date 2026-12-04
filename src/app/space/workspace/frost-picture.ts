import { readWallpaperGeometry, wallpaperRect, wallpaperStyle, watchWallpaperGeometry, type GeometryHint } from "./wallpaper-cover.ts";
import { navbarFlightPending, boardSettling } from "./board-motion.ts";
import type { FrostFilter, FrostJob, FrostLayer } from "./frost-picture.worker.ts";
const list = (value: string) => {
    const result: string[] = [];
    let depth = 0, quote = "", start = 0;
    for (let i = 0; i < value.length; i++) {
        const c = value[i];
        if (quote) {
            if (c === "\\")
                i++;
            else if (c === quote)
                quote = "";
        }
        else if (c === '"' || c === "'")
            quote = c;
        else if (c === "(")
            depth++;
        else if (c === ")")
            depth--;
        else if (c === "," && !depth) {
            result.push(value.slice(start, i).trim());
            start = i + 1;
        }
    }
    result.push(value.slice(start).trim());
    return result.filter(Boolean);
};
const imageUrl = (s: string) => /^url\(["']?(.*?)["']?\)$/.exec(s)?.[1];
const transparent = (s: string) => s === "transparent" || /\/\s*0\s*\)$/.test(s) || /^rgba\(.*?,\s*0\s*\)$/.test(s);
const intersects = (a: DOMRectReadOnly, b: DOMRectReadOnly) => a.left < b.right - .1 && a.right > b.left + .1 && a.top < b.bottom - .1 && a.bottom > b.top + .1;
const visible = (el: HTMLElement) => {
    if (el.closest("[data-pane-parked],[inert],[hidden]"))
        return false;
    const s = wallpaperStyle(el);
    return s.display !== "none" && s.display !== "contents" && s.visibility === "visible" && Number(s.opacity) > 0;
};
const panelSelector = ".tw-panel[data-tw-uid],.tw-pb-tab[data-mobile-pane]";
const beforeSelector = panelSelector + ",.tw-workspace-navbar,.workspace-navbar-reveal-area";
const selfSelector = ".tw-empty-card,.tw-guest-banner,.tw-offline-header,.mt";
const previousChains = new WeakMap<HTMLElement, {
    token: string;
    filter: FrostFilter;
}>();
const chainOf = (el: HTMLElement, style: CSSStyleDeclaration, bar: boolean, live: string): FrostFilter | null => {
    const token = style.getPropertyValue(bar ? "--tw-bar-frost" : "--ws-panel-frost").trim();
    const previous = previousChains.get(el);
    if (!live.includes("blur(") && previous?.token === token)
        return previous.filter;
    let raw = live.includes("blur(") ? live.trim() : token;
    raw = raw.replace(/calc\(\s*([\d.]+)\s*([+-])\s*([\d.]+)\s*\*\s*([\d.]+)\s*\)/g, (_, a, sign, b, c) => String(Number((Number(a) + (sign === "+" ? 1 : -1) * Number(b) * Number(c)).toFixed(8))));
    const m = /^blur\(([\d.]+)px\)\s+saturate\(([\d.]+)(%?)\)\s+contrast\(([\d.]+)(%?)\)\s+brightness\(([\d.]+)(%?)\)$/.exec(raw);
    if (!m || !Number(m[1]))
        return null;
    const filter = { blur: Number(m[1]), saturate: Number(m[2]) / (m[3] ? 100 : 1), contrast: Number(m[4]) / (m[5] ? 100 : 1), brightness: Number(m[6]) / (m[7] ? 100 : 1) };
    previousChains.set(el, { token, filter });
    return filter;
};
type Source = {
    key: string;
    job: Omit<FrostJob, "filter">;
    still?: HTMLCanvasElement;
    custom?: boolean;
};
type Picture = {
    sourceKey: string;
    url?: string;
    img?: HTMLImageElement;
    pendingUrl?: string;
    jobId?: number;
    pending?: boolean;
    failed?: boolean;
    cancelled?: boolean;
    waiters: Set<() => void>;
};
type Plate = {
    el: HTMLElement;
    part: "::before" | "self";
    x: number;
    y: number;
    key: string;
    source: Source;
    filter: FrostFilter;
};
const MAX_SHARED_PICTURES = 8;
const sharedCache = new Map<string, Picture>();
let sharedFrostWorker: Worker | null = null;
let frostIdleTimer = 0;
let frostJobSerial = 0;
const frostJobs = new Map<number, (data: {
    blob?: Blob;
    error?: boolean;
}) => void>();
const scheduleFrostIdle = () => {
    window.clearTimeout(frostIdleTimer);
    if (!sharedFrostWorker || frostJobs.size)
        return;
    frostIdleTimer = window.setTimeout(() => {
        frostIdleTimer = 0;
        if (!frostJobs.size && sharedFrostWorker) {
            sharedFrostWorker.terminate();
            sharedFrostWorker = null;
        }
    }, 5000);
};
function acquireFrostWorker(): Worker {
    window.clearTimeout(frostIdleTimer);
    frostIdleTimer = 0;
    if (sharedFrostWorker)
        return sharedFrostWorker;
    const worker = new Worker(new URL("/workers/dc3bfd9ffb9eb920.js", import.meta.url), { type: "module", name: "itsha-frost" });
    const crash = () => {
        if (sharedFrostWorker === worker)
            sharedFrostWorker = null;
        worker.terminate();
        const pending = [...frostJobs.values()];
        frostJobs.clear();
        for (const resolve of pending)
            resolve({ error: true });
    };
    worker.onerror = crash;
    worker.onmessageerror = crash;
    worker.onmessage = ({ data }: MessageEvent<{
        id?: number;
        blob?: Blob;
        error?: boolean;
    }>) => {
        if (data.id === undefined)
            return;
        const resolve = frostJobs.get(data.id);
        frostJobs.delete(data.id);
        scheduleFrostIdle();
        resolve?.(data);
    };
    sharedFrostWorker = worker;
    return worker;
}
const touchShared = (key: string, entry: Picture) => {
    sharedCache.delete(key);
    sharedCache.set(key, entry);
};
const trimShared = (keep?: Set<string>) => {
    for (const [key, entry] of sharedCache) {
        if (sharedCache.size <= Math.max(keep?.size ?? 0, MAX_SHARED_PICTURES))
            break;
        if (entry.pending || keep?.has(key))
            continue;
        release(entry);
        sharedCache.delete(key);
    }
};
function layersOf(style: CSSStyleDeclaration, images = style.backgroundImage): FrostLayer[] {
    const size = list(style.backgroundSize), position = list(style.backgroundPosition), repeat = list(style.backgroundRepeat), blend = list(style.backgroundBlendMode);
    return list(images).map((image, i) => ({ image, size: size[i % size.length] || "auto", position: position[i % position.length] || "0% 0%",
        repeat: repeat[i % repeat.length] || "repeat", blend: blend[i % blend.length] || "normal" })).filter(l => l.image !== "none");
}
function isOpaque(color: string) {
    if (transparent(color))
        return false;
    return !color.includes("/") && !color.startsWith("rgba(") || /\/\s*1\s*\)$/.test(color) || /,\s*1\s*\)$/.test(color);
}
const stillIds = new WeakMap<HTMLCanvasElement, number>();
let stillSerial = 0;
function readSource(root: HTMLElement, rect: DOMRect, area?: HTMLElement, flat?: string): Source | null {
    const style = wallpaperStyle(area || root), rootStyle = wallpaperStyle(root);
    const dpr = window.devicePixelRatio || 1;
    const color = flat ?? style.backgroundColor;
    if (!rect.width || !rect.height || !isOpaque(color))
        return null;
    const upload = !area && root.dataset.wsWall === "custom" && style.backgroundImage === "none";
    const layers = flat ? [] : layersOf(style, upload ? rootStyle.getPropertyValue("--ws-wall-url").trim() : style.backgroundImage);
    if (upload && !layers.length)
        return null;
    if (upload) {
        layers[0].size = "cover";
        layers[0].position = "50% 50%";
        layers[0].repeat = "no-repeat";
    }
    let still: HTMLCanvasElement | undefined, stillKey = "";
    if (!area && root.dataset.wsWall?.startsWith("fm-") && !layers.some(l => imageUrl(l.image))) {
        still = root.querySelector<HTMLCanvasElement>(":scope > .tw-station-static > canvas[data-station-static-ready]") ?? undefined;
        if (!still || !visible(still))
            return null;
        const r = wallpaperRect(still), host = still.parentElement!;
        if (!r.width || !r.height)
            return null;
        if (!stillIds.has(still))
            stillIds.set(still, ++stillSerial);
        stillKey = [stillIds.get(still), still.dataset.stationStaticReady, still.width, still.height].join(":");
        const vignette = wallpaperStyle(host, "::after").backgroundImage;
        layers.unshift({ image: "still", size: "auto", position: "0% 0%", repeat: "no-repeat", blend: "normal", rect: [r.left - rect.left, r.top - rect.top, r.width, r.height] });
        layers.unshift(...layersOf(wallpaperStyle(host, "::after"), vignette));
    }
    if (layers.some(l => { const url = imageUrl(l.image); return url && !/^(blob:|data:)/.test(url); }))
        return null;
    const job = { width: rect.width, height: rect.height, dpr, color, layers };
    return { key: JSON.stringify([root.dataset.wsTheme, root.dataset.wsMaterial, stillKey, job]), job, still, custom: !area && root.dataset.wsWall === "custom" };
}
function paintBox(el: HTMLElement, part: Plate["part"], style: CSSStyleDeclaration) {
    const r = wallpaperRect(el), host = wallpaperStyle(el);
    if (part === "self")
        return r;
    if (style.position !== "absolute" || ["normal", "none"].includes(style.content))
        return null;
    const leftBorder = parseFloat(host.borderLeftWidth) || 0, topBorder = parseFloat(host.borderTopWidth) || 0;
    const rightBorder = parseFloat(host.borderRightWidth) || 0, bottomBorder = parseFloat(host.borderBottomWidth) || 0;
    const w = r.width - leftBorder - rightBorder, h = r.height - topBorder - bottomBorder;
    const offset = (v: string, n: number) => v.endsWith("%") ? parseFloat(v) * n / 100 : v.endsWith("px") || v === "0" ? parseFloat(v) : NaN;
    const l = offset(style.left, w), t = offset(style.top, h), rr = offset(style.right, w), b = offset(style.bottom, h);
    if (![l, t, rr, b].every(Number.isFinite))
        return null;
    return new DOMRect(r.left + leftBorder + l - el.scrollLeft, r.top + topBorder + t - el.scrollTop, w - l - rr, h - t - b);
}
function translationOnly(el: HTMLElement, root: HTMLElement) {
    for (let node: HTMLElement | null = el; node && node !== root; node = node.parentElement) {
        const s = wallpaperStyle(node);
        if (s.display === "contents")
            continue;
        if (s.display === "none" || s.visibility !== "visible" || s.rotate && s.rotate !== "none" || s.scale && s.scale !== "none" && s.scale !== "1")
            return false;
        if (s.transform !== "none") {
            let m: DOMMatrixReadOnly;
            try {
                m = new DOMMatrixReadOnly(s.transform);
            }
            catch {
                return false;
            }
            if (m.m11 !== 1 || m.m22 !== 1 || m.m33 !== 1 || m.m44 !== 1 || m.m12 || m.m21 || m.m13 || m.m23 || m.m31 || m.m32 || m.m14 || m.m24 || m.m34)
                return false;
        }
    }
    return true;
}
async function bitmapOf(url: string) {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    try {
        return await createImageBitmap(img);
    }
    catch {
        const tile = document.createElement("canvas");
        tile.width = img.naturalWidth;
        tile.height = img.naturalHeight;
        const x = tile.getContext("2d");
        if (!x)
            throw Error("Frost texture unavailable");
        x.drawImage(img, 0, 0);
        return createImageBitmap(tile);
    }
}
async function vectorCrop(url: string, source: Source) {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    const { width, height, dpr } = source.job;
    const c = document.createElement("canvas");
    c.width = Math.round(width * dpr);
    c.height = Math.round(height * dpr);
    const x = c.getContext("2d");
    if (!x || !img.naturalWidth || !img.naturalHeight)
        throw Error("Frost vector unavailable");
    const scale = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight), w = img.naturalWidth * scale, h = img.naturalHeight * scale;
    x.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
    try {
        return await createImageBitmap(c);
    }
    finally {
        c.width = c.height = 0;
    }
}
function forceFallback() {
    if (process.env.NODE_ENV === "production")
        return false;
    try {
        return localStorage.getItem("itsha-frost") === "fallback";
    }
    catch {
        return false;
    }
}
function notifyWaiters(entry: Picture) {
    if (entry.cancelled) {
        entry.waiters.clear();
        return;
    }
    const wake = [...entry.waiters];
    entry.waiters.clear();
    for (const fn of wake)
        fn();
}
function startPicture(entry: Picture, source: Source, filter: FrostFilter, ready: () => void) {
    let worker: Worker;
    const fallback = forceFallback();
    entry.waiters.add(ready);
    entry.pending = true;
    try {
        worker = acquireFrostWorker();
    }
    catch {
        entry.pending = false;
        entry.failed = true;
        notifyWaiters(entry);
        return;
    }
    const jobId = ++frostJobSerial;
    entry.jobId = jobId;
    const fail = () => {
        frostJobs.delete(jobId);
        delete entry.jobId;
        scheduleFrostIdle();
        entry.pending = false;
        entry.failed = true;
        notifyWaiters(entry);
    };
    frostJobs.set(jobId, async (data) => {
        delete entry.jobId;
        if (!data.blob || entry.cancelled) {
            fail();
            return;
        }
        let url: string;
        try {
            url = URL.createObjectURL(data.blob);
        }
        catch {
            fail();
            return;
        }
        entry.pendingUrl = url;
        try {
            const img = new Image();
            img.decoding = "async";
            img.src = url;
            await img.decode();
            if (entry.cancelled)
                URL.revokeObjectURL(url);
            else {
                entry.url = url;
                entry.img = img;
            }
        }
        catch {
            URL.revokeObjectURL(url);
            entry.failed = true;
        }
        finally {
            delete entry.pendingUrl;
            entry.pending = false;
            notifyWaiters(entry);
        }
    });
    void (async () => {
        const layers = source.job.layers.map(l => ({ ...l }));
        const transfers: ImageBitmap[] = [];
        try {
            for (const l of layers) {
                const url = imageUrl(l.image);
                if (l.image === "still" && source.still)
                    l.bitmap = await createImageBitmap(source.still);
                else if (url?.startsWith("data:image/svg"))
                    l.bitmap = await bitmapOf(url);
                else if (source.custom && url?.startsWith("blob:")) {
                    const blob = await (await fetch(url)).blob();
                    if (blob.type === "image/svg+xml") {
                        l.bitmap = await vectorCrop(url, source);
                        l.rect = [0, 0, source.job.width, source.job.height];
                    }
                }
                if (l.bitmap)
                    transfers.push(l.bitmap);
            }
            if (entry.cancelled) {
                frostJobs.delete(jobId);
                delete entry.jobId;
                scheduleFrostIdle();
                return;
            }
            worker.postMessage({ id: jobId, ...source.job, layers, filter, forceFallback: fallback } satisfies FrostJob, transfers);
            transfers.length = 0;
        }
        catch {
            fail();
        }
        finally {
            for (const bitmap of transfers)
                bitmap.close();
        }
    })();
}
const property = (el: HTMLElement, key: string, value: string) => {
    if (el.style.getPropertyValue(key) !== value)
        el.style.setProperty(key, value);
};
const remove = (el: HTMLElement) => {
    if (el.hasAttribute("data-frost-picture"))
        el.removeAttribute("data-frost-picture");
    for (const name of ["image", "size", "x", "y"]) {
        const property = "--ws-picture-" + name;
        if (el.style.getPropertyValue(property))
            el.style.removeProperty(property);
    }
};
function release(entry: Picture) {
    entry.cancelled = true;
    if (entry.jobId !== undefined) {
        frostJobs.delete(entry.jobId);
        delete entry.jobId;
        scheduleFrostIdle();
    }
    entry.waiters.clear();
    if (entry.url)
        URL.revokeObjectURL(entry.url);
    if (entry.pendingUrl)
        URL.revokeObjectURL(entry.pendingUrl);
    delete entry.img;
}
const paneReuse = new WeakMap<HTMLElement, (pane: HTMLElement) => void>();
const frameKey = (pane: HTMLElement) => [pane.style.left, pane.style.top, pane.style.width, pane.style.height,
    pane.hasAttribute("data-mobile-top"), pane.hasAttribute("data-mobile-bottom")].join("|");
export function reuseFrostPane(pane: HTMLElement) {
    const root = pane.closest<HTMLElement>(".tw");
    if (root)
        paneReuse.get(root)?.(pane);
}
export function mountFrostPicture(root: HTMLElement) {
    const applied = new Set<HTMLElement>();
    let dead = false, reusedPane: HTMLElement | null = null;
    const frames = new Map<string, Plate>();
    const transparency = window.matchMedia("(prefers-reduced-transparency: reduce)");
    const liveOnly = () => {
        if (process.env.NODE_ENV === "production")
            return false;
        try {
            return localStorage.getItem("itsha-frost") === "live";
        }
        catch {
            return false;
        }
    };
    const read = (surfaces: HTMLElement[], hint?: GeometryHint, decodedOnly = false) => {
        if (dead || document.hidden)
            return;
        if (!decodedOnly && !navbarFlightPending(root) && root.querySelector(".workspace-drawer-frame[data-sliding]"))
            return;
        const plates: Plate[] = [];
        const glass = root.classList.contains("tw-glass") && !liveOnly() && !transparency.matches;
        if (!glass && !applied.size)
            return;
        const projected = root.classList.contains("tw-mobile-groups"), mobile = root.classList.contains("tw-mobile");
        const candidate = reusedPane;
        reusedPane = null;
        if (hint?.paneOnly && candidate && glass && projected && !root.hasAttribute("data-keyboard") &&
            !navbarFlightPending(root) && !boardSettling(root) && candidate.isConnected &&
            !candidate.closest("[data-pane-parked],[inert],[hidden],.ws-appearance,.tw-live") &&
            candidate.dataset.frostPicture && candidate.scrollLeft === 0 && candidate.scrollTop === 0) {
            const plate = frames.get(frameKey(candidate));
            const entry = plate && sharedCache.get(plate.key);
            if (plate && entry?.url) {
                let single = true, foundCandidate = false;
                for (const el of surfaces) {
                    if (!el.matches(panelSelector) || !el.hasAttribute("data-mobile-pane"))
                        continue;
                    if (el.closest("[data-pane-parked],[inert],[hidden]"))
                        continue;
                    if (el === candidate)
                        foundCandidate = true;
                    else {
                        single = false;
                        break;
                    }
                }
                if (single && foundCandidate) {
                    const cs = wallpaperStyle(candidate);
                    if (transparent(cs.backgroundColor) && cs.backgroundImage === "none") {
                        touchShared(plate.key, entry);
                        return () => {
                            if (dead)
                                return;
                            for (const el of [...applied]) {
                                if (el !== candidate && el.matches(panelSelector) && (!el.isConnected || el.closest("[data-pane-parked],[inert],[hidden]"))) {
                                    remove(el);
                                    applied.delete(el);
                                }
                            }
                            applied.add(candidate);
                        };
                    }
                }
            }
        }
        const fallback = forceFallback();
        const r = wallpaperRect(root), area = root.querySelector<HTMLElement>(":scope > .workspace-tabbed-content > .tw-area");
        const panels = surfaces.filter(el => el.matches(panelSelector) && projected === el.hasAttribute("data-mobile-pane") && el.closest(".tw") === root && visible(el));
        const rootUnscaled = Math.abs(r.width - root.offsetWidth) <= 1 && Math.abs(r.height - root.offsetHeight) <= 1;
        const source = rootUnscaled && glass ? readSource(root, r) : null;
        const areaStyle = area && wallpaperStyle(area);
        let areaFill: string | undefined, fillBox: DOMRect | undefined, uncertainArea = false;
        if (area && areaStyle) {
            if (areaStyle.backgroundImage === "none" && isOpaque(areaStyle.backgroundColor)) {
                areaFill = areaStyle.backgroundColor;
                fillBox = wallpaperRect(area);
            }
            else if (areaStyle.backgroundImage !== "none") {
                const gradient = /^linear-gradient\((.*)\)$/.exec(areaStyle.backgroundImage);
                const stops = gradient ? list(gradient[1]) : [];
                const tabs = parseFloat(areaStyle.getPropertyValue("--tw-mobile-tabs-height"));
                if (mobile && projected && root.dataset.wsWall === "none" && stops.length === 2 &&
                    stops[0] === stops[1] && isOpaque(stops[0]) && Number.isFinite(tabs)) {
                    const box = wallpaperRect(area);
                    areaFill = stops[0];
                    fillBox = new DOMRect(box.left, box.top, box.width, Math.max(0, box.height - tabs));
                }
                else
                    uncertainArea = true;
            }
            else if (!transparent(areaStyle.backgroundColor))
                uncertainArea = true;
        }
        const differentArea = areaFill && (areaFill !== wallpaperStyle(root).backgroundColor || wallpaperStyle(root).backgroundImage !== "none");
        const areaSource = differentArea && area && areaFill ? readSource(root, r, area, areaFill) : null;
        if (glass && source)
            for (const el of surfaces) {
                if (!el.isConnected)
                    continue;
                const part = el.matches(beforeSelector) ? "::before" : el.matches(selfSelector) ? "self" : null;
                if (!part)
                    continue;
                const panel = el.matches(panelSelector);
                if (panel) {
                    if (projected !== el.hasAttribute("data-mobile-pane"))
                        continue;
                    if (!projected && root.classList.contains("tw-floating"))
                        continue;
                }
                else if (!el.matches(".tw-empty-card") && el.parentElement !== root && !el.matches(".workspace-tabbed-content > .mt.mt-embedded"))
                    continue;
                if (el.closest(".tw") !== root || el.closest(".ws-appearance,.tw-live") || (!projected && el.closest(".tw-float")) || !visible(el))
                    continue;
                if (!translationOnly(el, root))
                    continue;
                if (panel && (!transparent(wallpaperStyle(el).backgroundColor) || wallpaperStyle(el).backgroundImage !== "none"))
                    continue;
                const style = wallpaperStyle(el, part === "::before" ? part : null);
                if (style.display === "none" || style.visibility !== "visible" || Number(style.opacity) !== 1)
                    continue;
                const liveFilter = style.getPropertyValue("backdrop-filter") || style.getPropertyValue("-webkit-backdrop-filter");
                if (!el.dataset.frostPicture && !liveFilter.includes("blur("))
                    continue;
                const filter = chainOf(el, style, el.matches(".tw-workspace-navbar,.workspace-navbar-reveal-area") || mobile && el.matches(".mt"), liveFilter);
                if (!filter)
                    continue;
                if (!el.dataset.frostPicture && style.backgroundImage !== "none")
                    continue;
                const box = paintBox(el, part, style);
                if (!box || box.width <= 0 || box.height <= 0)
                    continue;
                if (panels.some(other => other !== el && intersects(box, wallpaperRect(other))))
                    continue;
                if (!panel && mobile && el.matches(".tw-workspace-navbar,.workspace-navbar-reveal-area") &&
                    (el.hasAttribute("data-navbar-transitioning") || root.querySelector(":scope > .tw-workspace-navbar[data-navbar-transitioning]")))
                    continue;
                const boardPlate = panel || el.matches(".tw-empty-card");
                if (boardPlate && (uncertainArea || areaSource && fillBox &&
                    (box.left < fillBox.left - .1 || box.right > fillBox.right + .1 || box.top < fillBox.top - .1 || box.bottom > fillBox.bottom + .1)))
                    continue;
                const backing = boardPlate && areaSource ? areaSource : source;
                const key = `${backing.key}|${filter.blur}|${filter.saturate}|${filter.contrast}|${filter.brightness}|${fallback ? 1 : 0}`;
                plates.push({ el, part, x: r.left - box.left, y: r.top - box.top, key, source: backing, filter });
            }
        return () => {
            if (dead)
                return;
            const used = new Set(plates.map(p => p.key)), next = new Set<HTMLElement>();
            const canRemember = projected && panels.length === 1 && !navbarFlightPending(root) && !boardSettling(root)
                && !root.hasAttribute("data-keyboard");
            frames.clear();
            const activeSources = new Set([source?.key, areaSource?.key]);
            for (const [key, entry] of sharedCache) {
                if (entry.pending && !activeSources.has(entry.sourceKey)) {
                    entry.waiters.delete(geometry.schedule);
                    if (!entry.waiters.size) {
                        release(entry);
                        sharedCache.delete(key);
                    }
                }
            }
            for (const p of plates) {
                let entry = sharedCache.get(p.key);
                if (decodedOnly && !entry?.url)
                    continue;
                if (!entry) {
                    entry = { sourceKey: p.source.key, waiters: new Set() };
                    sharedCache.set(p.key, entry);
                }
                else
                    touchShared(p.key, entry);
                if (entry.pending)
                    entry.waiters.add(geometry.schedule);
                else if (!entry.url && !entry.failed && ![...sharedCache.values()].some(e => e.pending))
                    startPicture(entry, p.source, p.filter, geometry.schedule);
                if (!entry.url)
                    continue;
                property(p.el, "--ws-picture-image", `url("${entry.url}")`);
                property(p.el, "--ws-picture-size", `${p.source.job.width}px ${p.source.job.height}px`);
                property(p.el, "--ws-picture-x", `${p.x}px`);
                property(p.el, "--ws-picture-y", `${p.y}px`);
                if (p.el.dataset.frostPicture !== p.part)
                    p.el.dataset.frostPicture = p.part;
                next.add(p.el);
                if (canRemember && p.el === panels[0] && p.el.hasAttribute("data-mobile-top") && p.el.hasAttribute("data-mobile-bottom"))
                    frames.set(frameKey(p.el), p);
            }
            for (const el of applied)
                if (!next.has(el))
                    remove(el);
            applied.clear();
            for (const el of next)
                applied.add(el);
            trimShared(used);
        };
    };
    const clear = () => {
        reusedPane = null;
        frames.clear();
        for (const el of applied)
            remove(el);
        applied.clear();
    };
    paneReuse.set(root, pane => {
        if (dead || !root.classList.contains("tw-glass") || transparency.matches || liveOnly() ||
            root.hasAttribute("data-keyboard") || navbarFlightPending(root) || boardSettling(root) ||
            pane.closest(".ws-appearance,.tw-live") || !pane.hasAttribute("data-mobile-top") || !pane.hasAttribute("data-mobile-bottom"))
            return;
        const plate = frames.get(frameKey(pane)), entry = plate && sharedCache.get(plate.key);
        if (!plate || !entry?.url)
            return;
        property(pane, "--ws-picture-image", `url("${entry.url}")`);
        property(pane, "--ws-picture-size", `${plate.source.job.width}px ${plate.source.job.height}px`);
        property(pane, "--ws-picture-x", `${plate.x}px`);
        property(pane, "--ws-picture-y", `${plate.y}px`);
        if (pane.dataset.frostPicture !== plate.part)
            pane.dataset.frostPicture = plate.part;
        applied.add(pane);
        reusedPane = pane;
    });
    const geometry = watchWallpaperGeometry(root, read, undefined, clear);
    let firstLayout: ResizeObserver | undefined;
    if (root.classList.contains("tw-glass") && !transparency.matches && !liveOnly() &&
        [...sharedCache.values()].some(entry => entry.url)) {
        firstLayout = new ResizeObserver(() => {
            firstLayout?.disconnect();
            if (dead || !root.isConnected)
                return;
            const surfaces = [...root.querySelectorAll<HTMLElement>(beforeSelector + "," + selfSelector)];
            const apply = readWallpaperGeometry(() => read(surfaces, undefined, true));
            apply?.();
        });
        firstLayout.observe(root, { box: "border-box" });
    }
    let resolution: MediaQueryList;
    const dprChanged = () => {
        if (resolution) {
            resolution.removeEventListener("change", dprChanged);
            clear();
        }
        resolution = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
        resolution.addEventListener("change", dprChanged);
        geometry.schedule();
    };
    dprChanged();
    const compare = () => { clear(); geometry.schedule(); };
    const compareStorage = (event: StorageEvent) => {
        if (event.key === "itsha-frost" || event.key === null)
            compare();
    };
    const visibleDocument = () => {
        if (!document.hidden)
            geometry.schedule();
        else
            for (const [key, entry] of sharedCache)
                if (entry.pending) {
                    release(entry);
                    sharedCache.delete(key);
                }
    };
    document.addEventListener("visibilitychange", visibleDocument);
    if (process.env.NODE_ENV !== "production") {
        window.addEventListener("storage", compareStorage);
        window.addEventListener("itsha-frost-compare", compare);
    }
    let pendingSwap: ResizeObserver | undefined;
    const swapBeforePaint = () => {
        pendingSwap?.disconnect();
        pendingSwap = undefined;
        if (dead || !root.isConnected)
            return;
        if (document.hidden) {
            clear();
            return;
        }
        const surfaces = [...root.querySelectorAll<HTMLElement>(beforeSelector + "," + selfSelector)];
        const apply = readWallpaperGeometry(() => read(surfaces, undefined, true));
        apply?.();
    };
    return {
        invalidate() {
            reusedPane = null;
            frames.clear();
            pendingSwap?.disconnect();
            pendingSwap = undefined;
            if (root.classList.contains("tw-glass") && !transparency.matches && !liveOnly() &&
                [...sharedCache.values()].some(entry => entry.url)) {
                pendingSwap = new ResizeObserver(swapBeforePaint);
                pendingSwap.observe(root, { box: "border-box" });
            }
            else {
                clear();
            }
            geometry.schedule();
        },
        stop() {
            firstLayout?.disconnect();
            pendingSwap?.disconnect();
            pendingSwap = undefined;
            dead = true;
            reusedPane = null;
            paneReuse.delete(root);
            frames.clear();
            document.removeEventListener("visibilitychange", visibleDocument);
            geometry.stop();
            resolution.removeEventListener("change", dprChanged);
            if (process.env.NODE_ENV !== "production") {
                window.removeEventListener("storage", compareStorage);
                window.removeEventListener("itsha-frost-compare", compare);
            }
            for (const el of applied)
                remove(el);
            applied.clear();
            for (const [key, entry] of sharedCache) {
                entry.waiters.delete(geometry.schedule);
                if ((entry.pending && !entry.waiters.size) || entry.failed) {
                    release(entry);
                    sharedCache.delete(key);
                }
            }
            trimShared();
        },
    };
}
