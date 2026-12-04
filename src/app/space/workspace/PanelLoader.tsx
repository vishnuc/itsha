"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import { styleFlag } from "./style-state.ts";
import { PresentationWait } from "./presentation.tsx";
import { foregroundCovered, onWallpaperCover } from "./wallpaper-cover.ts";
export function LoaderRing({ className = "twl-ring" }: {
    className?: string;
} = {}) {
    const ring = useRef<HTMLElement>(null);
    useEffect(() => {
        const el = ring.current;
        if (!el)
            return;
        let shown = false;
        const behindSheet = !!el.closest(".tw-area");
        const sync = () => el.toggleAttribute("data-animating", shown && !document.hidden && !(behindSheet && foregroundCovered()));
        const seen = new IntersectionObserver(entries => {
            shown = !!entries[entries.length - 1]?.isIntersecting;
            sync();
        });
        seen.observe(el);
        document.addEventListener("visibilitychange", sync);
        const offCover = behindSheet ? onWallpaperCover(sync) : () => { };
        return () => { seen.disconnect(); offCover(); document.removeEventListener("visibilitychange", sync); };
    }, []);
    return <i ref={ring} className={className} aria-hidden="true"/>;
}
export default function PanelLoader({ name }: {
    name?: string;
    delay?: boolean;
}) {
    return <PresentationWait><LoaderBody name={name}/></PresentationWait>;
}
function LoaderBody({ name }: {
    name?: string;
}) {
    const ref = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const element = ref.current, parent = element?.parentElement;
        if (!element || !parent || !parent.matches(".tool-home,.panel-mine-list,.tool-home-list,[data-bar-scroll],.va-content,.aia-content,.vn-content,.ready-pdf-scroll"))
            return;
        const home = parent.matches(".tool-home") ? parent
            : parent.matches(".panel-mine-list,.tool-home-list") && parent.parentElement?.matches(".tool-home") ? parent.parentElement : null;
        const sync = (exclude?: Element) => {
            const children = [...parent.children].filter(child => child !== exclude);
            styleFlag(parent, "data-direct-loader", children.some(child => child.matches(".twl")));
            styleFlag(parent, "data-only-loader", children.length === 1 && children[0].matches(".twl"));
            if (home)
                styleFlag(home, "data-home-loader", [...home.querySelectorAll(":scope > .twl, :scope > .panel-mine-list > .twl, :scope > .tool-home-list > .twl:only-child")].some(loader => loader !== exclude));
        };
        sync();
        const siblings = new MutationObserver(() => sync());
        siblings.observe(parent, { childList: true });
        return () => { siblings.disconnect(); sync(element); };
    }, []);
    return <div ref={ref} className="twl" role="status" aria-live="polite">
    <LoaderRing />
    <small>{name ? `Loading ${name}…` : "Loading…"}</small>
  </div>;
}
