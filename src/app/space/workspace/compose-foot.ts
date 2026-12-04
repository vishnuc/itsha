import { styleFlag } from "./style-state.ts";
import { useLayoutEffect, useState, type RefObject } from "react";
const owners = new WeakMap<HTMLElement, HTMLElement>();
const footScrollers = new WeakSet<HTMLElement>();
const inFlow = (e: Element): e is HTMLElement => {
    if (!(e instanceof HTMLElement))
        return false;
    const s = getComputedStyle(e);
    return s.display !== "none" && s.display !== "contents" && s.position !== "absolute" && s.position !== "fixed";
};
const scrollsDown = (e: HTMLElement) => {
    const o = getComputedStyle(e).overflowY;
    const full = e.matches('[data-bar-scroll="full"]') && !!e.closest(".tw.tw-mobile:not(.tw-public)");
    return (o === "auto" || o === "scroll") && (full || e.scrollWidth <= e.clientWidth + 1);
};
const drawnOff = (e: Element) => {
    const s = getComputedStyle(e);
    const t = s.transform && s.transform !== "none" ? new DOMMatrixReadOnly(s.transform).m42 : 0;
    const tr = s.translate && s.translate !== "none" ? parseFloat(s.translate.split(/\s+/)[1] ?? "0") || 0 : 0;
    return t + tr;
};
export function scrollport(el: Element): DOMRect {
    const r = el.getBoundingClientRect(), style = getComputedStyle(el);
    const end = parseFloat(style.scrollPaddingBottom) || 0;
    const start = el.matches('[data-bar-scroll="full"]') && el.closest(".widget-host[data-bar-active]") ? parseFloat(style.scrollPaddingTop) || 0 : 0;
    return start || end ? new DOMRect(r.x, r.y + start, r.width, Math.max(0, r.height - start - end)) : r;
}
export function useTabbedScrollUnder(ref: RefObject<HTMLElement | null>, ready = true) {
    const [tabbed, setTabbed] = useState(false);
    useLayoutEffect(() => {
        const shell = ref.current?.closest(".tw");
        if (!ready || !shell) {
            setTabbed(false);
            return;
        }
        const sync = () => setTabbed(shell.matches(".tw-mobile:not(.tw-public)"));
        const observer = new MutationObserver(sync);
        observer.observe(shell, { attributes: true, attributeFilter: ["class"] });
        sync();
        return () => observer.disconnect();
    }, [ref, ready]);
    return tabbed;
}
type MeasureJob = {
    read: () => (() => void) | null;
};
const dirtyJobs = new Set<MeasureJob>();
let batchRaf = 0;
function flushBatch() {
    batchRaf = 0;
    if (!dirtyJobs.size)
        return;
    const jobs = [...dirtyJobs];
    dirtyJobs.clear();
    const writes: (() => void)[] = [];
    for (const job of jobs) {
        const write = job.read();
        if (write)
            writes.push(write);
    }
    for (const write of writes)
        write();
}
function scheduleJob(job: MeasureJob) {
    dirtyJobs.add(job);
    if (!batchRaf)
        batchRaf = requestAnimationFrame(flushBatch);
}
export function bindFoot(composer: HTMLElement): () => void {
    const parent = composer.parentElement;
    if (!parent || typeof ResizeObserver === "undefined")
        return () => { };
    const host: HTMLElement = parent;
    const pane = host.closest<HTMLElement>(".tw-pb-tab");
    const parked = () => !!pane?.hasAttribute("data-pane-parked");
    owners.set(host, composer);
    let under: HTMLElement | null = null, rows: HTMLElement[] = [], scrollers: HTMLElement[] = [];
    let foot = -1, initialized = false, structureDirty = false, dirtyWhileParked = false;
    const lastSizes = new WeakMap<Element, string>();
    const unmark = () => {
        delete host.dataset.footHost;
        host.style.removeProperty("--tw-foot");
        if (under)
            delete under.dataset.footUnder;
        for (const r of rows)
            delete r.dataset.foot;
        for (const s of scrollers) {
            delete s.dataset.footScroll;
            footScrollers.delete(s);
        }
        under = null;
        rows = [];
        scrollers = [];
        foot = -1;
    };
    const readFootHeight = (top: HTMLElement) => {
        const hs = getComputedStyle(host), ts = getComputedStyle(top);
        const bottom = host.getBoundingClientRect().bottom - (parseFloat(hs.borderBottomWidth) || 0);
        const start = top.getBoundingClientRect().top - drawnOff(top) - (parseFloat(ts.marginTop) || 0) - (parseFloat(hs.rowGap) || 0);
        return Math.max(0, Math.round((bottom - start) * 2) / 2);
    };
    const measureJob: MeasureJob = {
        read: () => {
            if (parked() || !under || !rows.length || !composer.isConnected || composer.parentElement !== host || owners.get(host) !== composer)
                return null;
            const next = readFootHeight(rows[0]);
            if (next === foot)
                return null;
            return () => { foot = next; host.style.setProperty("--tw-foot", `${next}px`); };
        },
    };
    const parts = () => {
        const s = getComputedStyle(host);
        if (!s.display.endsWith("flex") || !s.flexDirection.startsWith("column"))
            return null;
        const drawn: HTMLElement[] = [composer];
        for (let e = composer.nextElementSibling; e; e = e.nextElementSibling)
            if (inFlow(e))
                drawn.push(e);
        for (let e = composer.previousElementSibling; e; e = e.previousElementSibling) {
            if (!inFlow(e))
                continue;
            if (parseFloat(getComputedStyle(e).flexGrow) > 0) {
                const scroll = scrollsDown(e) ? [e] : [...e.children].filter((k): k is HTMLElement => inFlow(k) && scrollsDown(k));
                return scroll.length ? { under: e, rows: drawn, scroll } : null;
            }
            drawn.unshift(e);
        }
        return null;
    };
    const sameList = (a: readonly Element[], b: readonly Element[]) => a.length === b.length && a.every((x, i) => x === b[i]);
    const updateJob: MeasureJob = {
        read: () => {
            if (!composer.isConnected || composer.parentElement !== host || owners.get(host) !== composer)
                return null;
            if (parked()) {
                dirtyWhileParked = true;
                return null;
            }
            initialized = true;
            structureDirty = false;
            dirtyWhileParked = false;
            const found = parts();
            const same = found ? found.under === under && sameList(found.rows, rows) && sameList(found.scroll, scrollers) : !under;
            const nextFoot = found ? readFootHeight(found.rows[0]) : -1;
            return () => {
                if (!composer.isConnected || composer.parentElement !== host || owners.get(host) !== composer || parked())
                    return;
                if (!same) {
                    unmark();
                    if (found) {
                        ({ under, rows, scroll: scrollers } = found);
                        host.dataset.footHost = "";
                        under.dataset.footUnder = "";
                        for (const r of rows)
                            r.dataset.foot = "";
                        for (const k of scrollers) {
                            k.dataset.footScroll = "";
                            footScrollers.add(k);
                        }
                    }
                    watch();
                }
                if (!found || !under)
                    return;
                if (nextFoot !== foot) {
                    foot = nextFoot;
                    host.style.setProperty("--tw-foot", `${nextFoot}px`);
                }
                if (!same)
                    scheduleJob(measureJob);
            };
        },
    };
    const resize = new ResizeObserver(entries => {
        if (parked())
            return;
        let changed = false;
        for (const entry of entries) {
            const b = entry.borderBoxSize?.[0], c = entry.contentBoxSize?.[0];
            const size = b && c ? `${b.inlineSize}:${b.blockSize}|${c.inlineSize}:${c.blockSize}` : `${entry.contentRect.width}:${entry.contentRect.height}`;
            if (lastSizes.get(entry.target) !== size) {
                lastSizes.set(entry.target, size);
                changed = true;
            }
        }
        if (!changed && initialized && !dirtyWhileParked)
            return;
        dirtyWhileParked = false;
        if (initialized && under && !structureDirty)
            scheduleJob(measureJob);
        else
            scheduleJob(updateJob);
    });
    const mutate = new MutationObserver(() => {
        structureDirty = true;
        if (parked()) {
            dirtyWhileParked = true;
            dirtyJobs.delete(updateJob);
            dirtyJobs.delete(measureJob);
            return;
        }
        if (!initialized)
            return;
        scheduleJob(updateJob);
    });
    const paneWatch = pane ? new MutationObserver(() => {
        if (parked()) {
            dirtyJobs.delete(updateJob);
            dirtyJobs.delete(measureJob);
            return;
        }
        if (dirtyWhileParked || !initialized)
            scheduleJob(updateJob);
    }) : null;
    const watch = () => {
        resize.disconnect();
        mutate.disconnect();
        resize.observe(host);
        for (const r of rows)
            resize.observe(r);
        if (!rows.includes(composer))
            resize.observe(composer);
        mutate.observe(host, { childList: true });
        if (under)
            mutate.observe(under, { childList: true });
    };
    watch();
    paneWatch?.observe(pane!, { attributes: true, attributeFilter: ["data-pane-parked"] });
    return () => {
        dirtyJobs.delete(updateJob);
        dirtyJobs.delete(measureJob);
        resize.disconnect();
        mutate.disconnect();
        paneWatch?.disconnect();
        if (owners.get(host) === composer) {
            owners.delete(host);
            unmark();
        }
    };
}
const FLOATING_COMPOSER_FOOT = ".todo-compose, .rm-add, .tk-add, .wt-add, .wt-add2, .wc-compose, .wr-compose, .we-add, .wk-add, .wn-compose, .support-compose";
function fullBarScroll(host: HTMLElement) {
    const parked = () => !!host.closest("[data-pane-parked]");
    let scroll: HTMLElement | null = null, stack: HTMLElement | null = null;
    let rows: HTMLElement[] = [], path: HTMLElement[] = [];
    let floatingFoot = false;
    const set = (el: HTMLElement, key: string, px: number) => {
        const value = `${Math.max(0, Math.round(px * 2) / 2)}px`;
        if (el.style.getPropertyValue(key) !== value)
            el.style.setProperty(key, value);
    };
    const measureJob: MeasureJob = {
        read: () => {
            if (parked() || !scroll || !stack || !scroll.isConnected || scroll.closest("[hidden]"))
                return null;
            const s = scroll, st = stack;
            const box = host.getBoundingClientRect(), viewport = s.getBoundingClientRect(), stage = st.getBoundingClientRect();
            if (box.width < 1 || box.height < 1 || (viewport.width < 1 && viewport.height < 1))
                return null;
            const hs = getComputedStyle(host), ss = getComputedStyle(s);
            const topClear = parseFloat(hs.paddingTop) || 0, bottomClear = parseFloat(hs.paddingBottom) || 0;
            const over = viewport.top - box.top - (parseFloat(ss.marginTop) || 0);
            const under = box.bottom - viewport.bottom - (parseFloat(ss.marginBottom) || 0);
            const column = stage.width < box.width - 1;
            const stackTop = column ? 0 : stage.top - box.top - topClear;
            const stackBottom = column ? 0 : box.bottom - bottomClear - stage.bottom;
            const headGlass = over - (stage.top - box.top) + stackTop;
            const footGlass = floatingFoot ? 0 : under - (box.bottom - stage.bottom) + stackBottom;
            return () => {
                set(s, "--tw-over-bar", over);
                set(s, "--tw-under-bar", under);
                set(st, "--tw-head-glass", headGlass);
                set(st, "--tw-foot-glass", footGlass);
                set(st, "--tw-stack-top", stackTop);
                set(st, "--tw-stack-bottom", stackBottom);
            };
        },
    };
    let lastSizes = new WeakMap<Element, string>();
    const sizes = new ResizeObserver(entries => {
        if (parked())
            return;
        let changed = false;
        for (const entry of entries) {
            const b = entry.borderBoxSize?.[0], c = entry.contentBoxSize?.[0];
            const size = b && c ? `${b.inlineSize}:${b.blockSize}|${c.inlineSize}:${c.blockSize}` : `${entry.contentRect.width}:${entry.contentRect.height}`;
            if (lastSizes.get(entry.target) !== size) {
                lastSizes.set(entry.target, size);
                changed = true;
            }
        }
        if (changed)
            scheduleJob(measureJob);
    });
    const clear = () => {
        dirtyJobs.delete(measureJob);
        sizes.disconnect();
        lastSizes = new WeakMap<Element, string>();
        if (scroll) {
            scroll.style.removeProperty("--tw-over-bar");
            scroll.style.removeProperty("--tw-under-bar");
        }
        if (stack) {
            delete stack.dataset.barStack;
            delete stack.dataset.barFootFloating;
            for (const key of ["--tw-head-glass", "--tw-foot-glass", "--tw-stack-top", "--tw-stack-bottom"])
                stack.style.removeProperty(key);
        }
        for (const row of rows) {
            delete row.dataset.barGlassActive;
            delete row.dataset.barFloatingComposer;
        }
        for (const node of path)
            delete node.dataset.barPath;
        delete host.dataset.barActive;
        scroll = stack = null;
        rows = [];
        path = [];
        floatingFoot = false;
    };
    const prepare = (next: HTMLElement): (() => void) | null => {
        let root = next.closest<HTMLElement>(".tf") ?? next.closest<HTMLElement>("[data-bar-root]");
        if (!root || !host.contains(root)) {
            root = next;
            while (root.parentElement && root.parentElement !== host)
                root = root.parentElement;
        }
        const backing = next.closest<HTMLElement>("[data-bar-root]") ?? root;
        const box = host.getBoundingClientRect(), viewport = next.getBoundingClientRect(), stage = backing.getBoundingClientRect();
        if (box.width < 1 || box.height < 1 || (viewport.width < 1 && viewport.height < 1))
            return null;
        const hs = getComputedStyle(host), ss = getComputedStyle(next);
        const column = stage.width < box.width - 1;
        const fixed: HTMLElement[] = [], parents: HTMLElement[] = [];
        for (let node: HTMLElement = next; node !== root && node.parentElement; node = node.parentElement) {
            parents.push(node.parentElement);
            const layout = getComputedStyle(node.parentElement);
            const vertical = layout.display.endsWith("flex") && layout.flexDirection.startsWith("column");
            for (const sibling of node.parentElement.children) {
                if (sibling !== node && sibling instanceof HTMLElement &&
                    (vertical || sibling.hasAttribute("data-bar-glass")) &&
                    inFlow(sibling) &&
                    (!column || backing.contains(sibling)) &&
                    sibling.offsetHeight > 0)
                    fixed.push(sibling);
            }
        }
        for (let node = root.parentElement; node && node !== host; node = node.parentElement)
            parents.push(node);
        const footRows = fixed.filter(el => Boolean(next.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING));
        const nextFloatingFoot = footRows.length > 0 && footRows.every(el => el.matches(FLOATING_COMPOSER_FOOT));
        const topClear = parseFloat(hs.paddingTop) || 0, bottomClear = parseFloat(hs.paddingBottom) || 0;
        const over = viewport.top - box.top - (parseFloat(ss.marginTop) || 0);
        const under = box.bottom - viewport.bottom - (parseFloat(ss.marginBottom) || 0);
        const stackTop = column ? 0 : stage.top - box.top - topClear;
        const stackBottom = column ? 0 : box.bottom - bottomClear - stage.bottom;
        const headGlass = over - (stage.top - box.top) + stackTop;
        const footGlass = nextFloatingFoot ? 0 : under - (box.bottom - stage.bottom) + stackBottom;
        return () => {
            if (!host.isConnected || !next.isConnected || parked())
                return;
            if (next !== scroll || backing !== stack) {
                clear();
                scroll = next;
                stack = backing;
                path = parents;
                host.dataset.barActive = "";
                backing.dataset.barStack = "";
                for (const node of path)
                    node.dataset.barPath = "";
                sizes.observe(host);
                sizes.observe(next);
                sizes.observe(backing);
                for (const parent of parents)
                    sizes.observe(parent);
            }
            floatingFoot = nextFloatingFoot;
            if (floatingFoot)
                backing.dataset.barFootFloating = "";
            else
                delete backing.dataset.barFootFloating;
            for (const row of rows)
                if (!fixed.includes(row)) {
                    delete row.dataset.barGlassActive;
                    delete row.dataset.barFloatingComposer;
                    sizes.unobserve(row);
                }
            for (const row of fixed) {
                if (!rows.includes(row)) {
                    row.dataset.barGlassActive = "";
                    sizes.observe(row, { box: "border-box" });
                }
                if (floatingFoot && footRows.includes(row))
                    row.dataset.barFloatingComposer = "";
                else
                    delete row.dataset.barFloatingComposer;
            }
            rows = fixed;
            set(next, "--tw-over-bar", over);
            set(next, "--tw-under-bar", under);
            set(backing, "--tw-head-glass", headGlass);
            set(backing, "--tw-foot-glass", footGlass);
            set(backing, "--tw-stack-top", stackTop);
            set(backing, "--tw-stack-bottom", stackBottom);
        };
    };
    return { prepare, clear };
}
const OWN_UNDER = ".pn, .wn:not(.two) .wn-scroll, .wkw";
export function syncHostClearance(host: HTMLElement) {
    const privateBoard = !host.closest(".tw")?.classList.contains("tw-public");
    const visibleBar = '[data-bar-scroll]:not([hidden], [hidden] *)';
    const full = privateBoard && !!host.querySelector(':is([data-bar-scroll="full"], [data-bar-scroll="safe"]):not([hidden], [hidden] *)');
    const under = !!host.querySelector(".pn, .wn:not(.two) .wn-scroll, .wkw, [data-foot-host], " + (privateBoard ? visibleBar : "[data-bar-scroll]"));
    styleFlag(host, "data-bar-full", full);
    styleFlag(host, "data-bar-under", under && !full);
}
export function bindBottom(host: HTMLElement): () => void {
    if (typeof ResizeObserver === "undefined")
        return () => { };
    let scroller: HTMLElement | null = null, initialized = false, dirtyWhileParked = false, lastHostSize = "", verifyTries = 0;
    const fullScroll = fullBarScroll(host);
    const shell = host.closest<HTMLElement>(".tw");
    const pane = host.closest<HTMLElement>(".tw-pb-tab");
    const parked = () => !!pane?.hasAttribute("data-pane-parked");
    const syncClearance = () => {
        if (!parked())
            syncHostClearance(host);
    };
    const refused = new WeakSet<HTMLElement>();
    const unmark = () => {
        if (!scroller)
            return;
        if (!footScrollers.has(scroller))
            delete scroller.dataset.footScroll;
        if (scroller.dataset.barScroll === "")
            delete scroller.dataset.barScroll;
        scroller = null;
        syncClearance();
    };
    const innerBottom = () => {
        const s = getComputedStyle(host);
        return host.getBoundingClientRect().bottom - (parseFloat(s.paddingBottom) || 0) - (parseFloat(s.borderBottomWidth) || 0);
    };
    const reaches = (e: Element, bottom: number) => Math.abs(e.getBoundingClientRect().bottom - bottom) <= 1.5;
    const find = (): HTMLElement | null => {
        if (host.querySelector("[data-foot-host]") || host.querySelector(OWN_UNDER))
            return null;
        const bottom = innerBottom(), wide = host.clientWidth * 0.6;
        let level: Element[] = [host];
        for (let depth = 0; depth < 14 && level.length; depth++) {
            const next: Element[] = [];
            for (const e of level)
                for (const k of e.children) {
                    if (!(k instanceof HTMLElement))
                        continue;
                    const s = getComputedStyle(k);
                    if (s.display === "none" || s.position === "fixed" || s.visibility === "hidden")
                        continue;
                    if (s.display !== "contents") {
                        const r = k.getBoundingClientRect();
                        if (r.height < 1 || r.width < wide || Math.abs(r.bottom - bottom) > 1.5)
                            continue;
                        if (scrollsDown(k)) {
                            if (!refused.has(k))
                                return k;
                            continue;
                        }
                    }
                    next.push(k);
                }
            level = next;
        }
        return null;
    };
    const holds = (e: HTMLElement) => "barScroll" in e.dataset && "footScroll" in e.dataset && e.isConnected && host.contains(e) && scrollsDown(e) && reaches(e, innerBottom())
        && !host.querySelector("[data-foot-host]") && !host.querySelector(OWN_UNDER);
    const verifyJob: MeasureJob = {
        read: () => {
            const current = scroller;
            if (!current || !host.isConnected || parked() || !current.isConnected)
                return null;
            if (reaches(current, innerBottom())) {
                verifyTries = 0;
                return null;
            }
            return () => {
                if (scroller !== current)
                    return;
                refused.add(current);
                unmark();
                if (++verifyTries < 3)
                    scheduleJob(updateJob);
                else
                    verifyTries = 0;
            };
        },
    };
    const updateJob: MeasureJob = {
        read: () => {
            if (!host.isConnected || parked() || host.closest("[hidden],[data-pane-parked]"))
                return null;
            initialized = true;
            dirtyWhileParked = false;
            if (shell?.matches(".tw-mobile:not(.tw-public)")) {
                const fullCandidates = host.querySelectorAll<HTMLElement>('[data-bar-scroll="full"]:not([hidden], [hidden] *)');
                for (const candidate of fullCandidates) {
                    const writeFull = fullScroll.prepare(candidate);
                    if (writeFull) {
                        return () => {
                            syncClearance();
                            unmark();
                            writeFull();
                        };
                    }
                }
                const safeCandidates = host.querySelectorAll<HTMLElement>('[data-bar-scroll="safe"]:not([hidden], [hidden] *)');
                for (const candidate of safeCandidates) {
                    const rect = candidate.getBoundingClientRect();
                    if (rect.width > 0 || rect.height > 0) {
                        return () => {
                            syncClearance();
                            unmark();
                            fullScroll.clear();
                        };
                    }
                }
            }
            if (scroller) {
                if (holds(scroller)) {
                    return () => {
                        syncClearance();
                        fullScroll.clear();
                    };
                }
                return () => {
                    fullScroll.clear();
                    unmark();
                    scheduleJob(updateJob);
                };
            }
            const found = find();
            return () => {
                fullScroll.clear();
                if (!found || !found.isConnected || !host.isConnected || parked())
                    return;
                scroller = found;
                found.dataset.footScroll = "";
                if (!found.hasAttribute("data-bar-scroll"))
                    found.dataset.barScroll = "";
                syncClearance();
                scheduleJob(verifyJob);
            };
        },
    };
    const resize = new ResizeObserver(entries => {
        if (parked())
            return;
        const entry = entries[entries.length - 1];
        const b = entry?.borderBoxSize?.[0], c = entry?.contentBoxSize?.[0];
        const size = b && c ? `${b.inlineSize}:${b.blockSize}|${c.inlineSize}:${c.blockSize}` : entry ? `${entry.contentRect.width}:${entry.contentRect.height}` : "";
        if (initialized && size && size === lastHostSize && !dirtyWhileParked)
            return;
        if (size)
            lastHostSize = size;
        dirtyWhileParked = false;
        scheduleJob(updateJob);
    });
    const mutate = new MutationObserver(records => {
        let realMutation = false, unparked = false;
        for (const record of records) {
            if (pane && record.target === pane && record.attributeName === "data-pane-parked") {
                if (!parked())
                    unparked = true;
                continue;
            }
            realMutation = true;
        }
        if (parked()) {
            if (realMutation)
                dirtyWhileParked = true;
            dirtyJobs.delete(updateJob);
            dirtyJobs.delete(verifyJob);
            return;
        }
        if (!realMutation) {
            if (unparked && (dirtyWhileParked || !initialized)) {
                dirtyWhileParked = false;
                syncClearance();
                scheduleJob(updateJob);
            }
            return;
        }
        if (!initialized) {
            syncClearance();
            return;
        }
        const full = host.hasAttribute("data-bar-active") && host.querySelector<HTMLElement>('[data-bar-scroll="full"]:not([hidden], [hidden] *)');
        if (full && records.every(record => (pane && record.target === pane) ||
            (full.contains(record.target) && !(record.target === full && record.type === "attributes"))))
            return;
        syncClearance();
        scheduleJob(updateJob);
    });
    syncClearance();
    resize.observe(host);
    mutate.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-foot-host", "data-bar-scroll", "data-bar-glass", "class", "hidden"] });
    if (shell)
        mutate.observe(shell, { attributes: true, attributeFilter: ["class"] });
    if (pane)
        mutate.observe(pane, { attributes: true, attributeFilter: ["data-pane-parked"] });
    return () => {
        dirtyJobs.delete(updateJob);
        dirtyJobs.delete(verifyJob);
        resize.disconnect();
        mutate.disconnect();
        fullScroll.clear();
        unmark();
    };
}
