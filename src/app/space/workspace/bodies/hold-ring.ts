"use client";
const positioned = new WeakMap<HTMLElement, {
    count: number;
    original: string;
}>();
const NS = "http://www.w3.org/2000/svg";
const LEAD_MS = 120;
const OUT = 3, STROKE = 2.5, GAP = 7;
export type HoldRing = {
    lift(): void;
    cancel(): void;
};
const holding = new WeakSet<Element>();
export const isHoldHost = (el: Element) => holding.has(el);
export function holdRing(row: HTMLElement, liftMs: number): HoldRing {
    let svg: SVGSVGElement | null = null, rect: SVGRectElement | null = null;
    let fade: Animation | null = null, press: Animation | null = null, done = false;
    const still = (() => {
        try {
            return matchMedia("(prefers-reduced-motion: reduce)").matches;
        }
        catch {
            return false;
        }
    })();
    let ownsPosition = false;
    const show = () => {
        if (done || !row.isConnected)
            return;
        const style = getComputedStyle(row);
        let position = positioned.get(row);
        if (style.position === "static" || position) {
            if (!position) {
                position = { count: 0, original: row.style.position };
                positioned.set(row, position);
                row.style.position = "relative";
            }
            position.count += 1;
            ownsPosition = true;
        }
        const w = row.offsetWidth + OUT * 2, h = row.offsetHeight + OUT * 2, inset = STROKE / 2;
        svg = document.createElementNS(NS, "svg");
        svg.setAttribute("aria-hidden", "true");
        svg.setAttribute("width", String(w));
        svg.setAttribute("height", String(h));
        Object.assign(svg.style, { position: "absolute", left: `${-OUT}px`, top: `${-OUT}px`, overflow: "visible", pointerEvents: "none", zIndex: "3", opacity: "0" });
        rect = document.createElementNS(NS, "rect");
        rect.setAttribute("x", String(inset));
        rect.setAttribute("y", String(inset));
        rect.setAttribute("width", String(Math.max(0, w - STROKE)));
        rect.setAttribute("height", String(Math.max(0, h - STROKE)));
        rect.setAttribute("rx", String(Math.max(0, (parseFloat(style.borderTopLeftRadius) || 8) + OUT - inset)));
        Object.assign(rect.style, { fill: "none", stroke: "var(--ws-primary)", strokeWidth: String(STROKE), strokeLinecap: "round", strokeDasharray: `0.01 ${GAP}` });
        svg.append(rect);
        row.append(svg);
        const hold = Math.max(1, liftMs - LEAD_MS);
        fade = svg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: hold, easing: "linear", fill: "forwards" });
        if (still)
            return;
        rect.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -(GAP + 0.01) * 2 }], { duration: 450, iterations: Infinity, easing: "linear" });
        press = row.animate([{ scale: 1 }, { scale: 0.985 }], { duration: hold, easing: "ease-out", fill: "forwards" });
    };
    const timer = setTimeout(show, LEAD_MS);
    holding.add(row);
    const drop = (ms: number, pop: boolean) => {
        const ring = svg;
        if (!ring)
            return;
        const from = getComputedStyle(ring).opacity;
        fade?.cancel();
        const out = ring.animate(pop ? [{ opacity: from, transform: "scale(1)" }, { opacity: 0, transform: "scale(1.04)" }] : [{ opacity: from }, { opacity: 0 }], { duration: still ? 1 : ms, easing: "ease-out", fill: "forwards" });
        const remove = () => {
            ring.remove();
            if (!ownsPosition)
                return;
            ownsPosition = false;
            const position = positioned.get(row);
            if (position && --position.count === 0) {
                if (row.style.position === "relative")
                    row.style.position = position.original;
                positioned.delete(row);
            }
        };
        out.onfinish = remove;
        setTimeout(remove, ms + 100);
    };
    const release = (ms: number) => {
        const was = press;
        if (!was)
            return;
        press = null;
        const scale = getComputedStyle(row).scale;
        was.cancel();
        if (scale && scale !== "none" && scale !== "1")
            row.animate([{ scale }, { scale: 1 }], { duration: ms, easing: "ease-out" });
    };
    return {
        lift() {
            if (done)
                return;
            done = true;
            holding.delete(row);
            clearTimeout(timer);
            release(160);
            if (rect) {
                for (const a of rect.getAnimations())
                    a.cancel();
                rect.style.strokeDasharray = "none";
            }
            drop(220, true);
        },
        cancel() {
            if (done)
                return;
            done = true;
            holding.delete(row);
            clearTimeout(timer);
            release(120);
            drop(120, false);
        },
    };
}
