const chipSize = new WeakMap<HTMLElement, {
    key: string;
    w: number;
    h: number;
}>();
export function placeChip(el: HTMLElement | null, x: number, y: number, touch = false) {
    if (!el)
        return;
    const key = el.textContent ?? "";
    let size = chipSize.get(el);
    if (!size || size.key !== key) {
        size = { key, w: el.offsetWidth, h: el.offsetHeight };
        chipSize.set(el, size);
    }
    const { w, h } = size, PAD = 8;
    if (touch)
        y -= h + 46;
    let cx = x + 14, cy = y + 16;
    if (cx + w > window.innerWidth - PAD)
        cx = x - 14 - w;
    if (cy + h > window.innerHeight - PAD)
        cy = y - 16 - h;
    cx = Math.max(PAD, Math.min(cx, window.innerWidth - PAD - w));
    cy = Math.max(PAD, Math.min(cy, window.innerHeight - PAD - h));
    el.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
}
export const CARET_INSET = 0.5;
export function caretBox(top: number, height: number) {
    const h = Math.max(10, height - CARET_INSET * 2);
    return { top: top + (height - h) / 2, height: h };
}
export const SCROLL_EDGE = 44;
export function edgeScroll(strip: HTMLElement, x: number): number {
    if (strip.scrollWidth <= strip.clientWidth + 1)
        return 0;
    const r = strip.getBoundingClientRect();
    const MAX = 9;
    let dx = 0;
    if (x < r.left + SCROLL_EDGE)
        dx = -Math.ceil(Math.min(1, (r.left + SCROLL_EDGE - x) / SCROLL_EDGE) * MAX);
    else if (x > r.right - SCROLL_EDGE)
        dx = Math.ceil(Math.min(1, (x - (r.right - SCROLL_EDGE)) / SCROLL_EDGE) * MAX);
    if (!dx)
        return 0;
    const before = strip.scrollLeft;
    strip.scrollLeft = before + dx;
    return strip.scrollLeft - before;
}
