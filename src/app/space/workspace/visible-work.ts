import { foregroundCovered, onWallpaperCover } from "./wallpaper-cover.ts";
export function visibleInterval(run: () => void, ms: number, catchUp = false): () => void {
    let timer = 0;
    const sync = () => {
        window.clearInterval(timer);
        timer = 0;
        if (document.hidden)
            return;
        if (catchUp)
            run();
        timer = window.setInterval(run, ms);
    };
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", sync); };
}
export function watchVisibleSurface(selector: string, changed: (shown: boolean) => void, trackMounts = true) {
    const nodes = new Map<Element, boolean>();
    let shown: boolean | undefined;
    const publish = () => {
        const next = !document.hidden && [...nodes].some(([node, visible]) => visible && !node.closest("[inert],[hidden]") && !(node.closest(".tw-area") && foregroundCovered()));
        if (shown === next)
            return;
        shown = next;
        changed(next);
    };
    const observer = new IntersectionObserver(entries => {
        for (const entry of entries)
            if (nodes.has(entry.target))
                nodes.set(entry.target, entry.isIntersecting && entry.intersectionRatio > 0);
        publish();
    });
    const bind = () => {
        const next = new Set(document.querySelectorAll<HTMLElement>(selector));
        for (const node of nodes.keys())
            if (!next.has(node as HTMLElement)) {
                observer.unobserve(node);
                nodes.delete(node);
            }
        for (const node of next)
            if (!nodes.has(node)) {
                nodes.set(node, false);
                observer.observe(node);
            }
        publish();
    };
    const mutations = new MutationObserver(records => {
        if (records.some(record => [...record.addedNodes, ...record.removedNodes].some(node => node instanceof Element && (node.matches(selector) || !!node.querySelector(selector))))) {
            bind();
            if (!trackMounts && nodes.size)
                mutations.disconnect();
        }
    });
    bind();
    if (trackMounts || !nodes.size)
        mutations.observe(document.body, { childList: true, subtree: true });
    const offCover = onWallpaperCover(publish);
    document.addEventListener("visibilitychange", publish);
    return () => { offCover(); document.removeEventListener("visibilitychange", publish); mutations.disconnect(); observer.disconnect(); nodes.clear(); };
}
