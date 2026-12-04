"use client";
const REST_ONLY = typeof navigator !== "undefined" && /Macintosh/.test(navigator.userAgent)
    && /Chrome\//.test(navigator.userAgent) && !/HeadlessChrome/.test(navigator.userAgent);
const REST_MS = 50;
const RACE_MS = 150;
const ONE_WAY: Record<string, string> = {
    "ew-resize": "e-resize", "ns-resize": "s-resize", "nwse-resize": "se-resize",
    "nesw-resize": "sw-resize", "col-resize": "ew-resize", "row-resize": "ns-resize",
};
let armed: Element | null = null;
let under: Element | null = null;
let shownAt = 0, recheck = false, listening = false;
let rest = 0, frame = 0, back = 0;
let resending: string | null = null;
let prepared = false;
const resting = () => REST_ONLY && document.hasFocus();
export function prepareZones() {
    if (!REST_ONLY || prepared)
        return;
    prepared = true;
    const sync = () => document.documentElement.toggleAttribute("data-rest-cursor", resting());
    sync();
    window.addEventListener("focus", sync);
    window.addEventListener("blur", sync);
    window.addEventListener("pointerup", settle, true);
}
function show(zone: Element, cursor: string) {
    armed = zone;
    shownAt = performance.now();
    recheck = false;
    document.body.classList.add("tw-grip-hover");
    document.body.style.setProperty("--tw-grip-cursor", cursor);
}
function hide() {
    if (!armed)
        return;
    armed = null;
    recheck = false;
    document.body.classList.remove("tw-grip-hover");
    document.body.style.removeProperty("--tw-grip-cursor");
}
function cancel() {
    clearTimeout(rest);
    clearTimeout(back);
    cancelAnimationFrame(frame);
    rest = back = frame = 0;
    if (resending && armed)
        document.body.style.setProperty("--tw-grip-cursor", resending);
    resending = null;
}
function resend(cursor: string) {
    const oneWay = ONE_WAY[cursor];
    if (!oneWay)
        return;
    resending = cursor;
    document.body.style.setProperty("--tw-grip-cursor", oneWay);
    frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
            frame = 0;
            back = window.setTimeout(() => { back = 0; cancel(); shownAt = performance.now(); }, 25);
        });
    });
}
function atRest(zone: Element, cursor: string) {
    cancel();
    if (armed && armed !== zone)
        hide();
    if (armed === zone && performance.now() - shownAt < RACE_MS)
        recheck = true;
    under = zone;
    rest = window.setTimeout(() => {
        rest = 0;
        if (under !== zone || !zone.isConnected)
            return;
        if (armed !== zone)
            show(zone, cursor);
        else if (recheck) {
            recheck = false;
            resend(cursor);
        }
    }, REST_MS);
}
function settle(e: PointerEvent) {
    if (e.pointerType !== "mouse" || e.buttons !== 0 || !resting())
        return;
    const targetZone = e.target instanceof Element ? e.target.closest<HTMLElement>(".tw-grip, .tw-gutter, [data-resize-zone]") : null;
    if (!targetZone && !under && !armed && !document.body.classList.contains("tw-resizing"))
        return;
    const zone = targetZone ?? document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>(".tw-grip, .tw-gutter, [data-resize-zone]");
    const cursor = zone?.dataset.cursor;
    if (!zone || !cursor)
        return;
    listen();
    cancel();
    under = zone;
    if (armed !== zone) {
        hide();
        show(zone, cursor);
    }
}
function watch(e: PointerEvent) {
    if (e.pointerType !== "mouse" || e.buttons !== 0) {
        disarm();
        return;
    }
    const zone = under ?? armed;
    if (!zone?.isConnected || !(e.target instanceof Node) || !zone.contains(e.target))
        disarm();
}
function listen() {
    if (listening)
        return;
    listening = true;
    window.addEventListener("pointermove", watch, true);
    window.addEventListener("pointerdown", disarm, true);
    window.addEventListener("blur", disarm);
    document.addEventListener("visibilitychange", disarm);
}
export function arm(zone: Element, cursor: string, e: {
    pointerType: string;
    buttons: number;
}) {
    if (e.pointerType !== "mouse" || e.buttons !== 0) {
        disarm();
        return;
    }
    listen();
    if (resting())
        atRest(zone, cursor);
    else if (armed !== zone)
        show(zone, cursor);
}
export function leave(zone: Element) {
    if ((under ?? armed) === zone)
        disarm();
}
export function disarm() {
    cancel();
    under = null;
    hide();
    if (!listening)
        return;
    listening = false;
    window.removeEventListener("pointermove", watch, true);
    window.removeEventListener("pointerdown", disarm, true);
    window.removeEventListener("blur", disarm);
    document.removeEventListener("visibilitychange", disarm);
}
