"use client";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { createPortal } from "react-dom";
import { FLOAT_DRAG_EVENT, FLOAT_PLACE_EVENT, STACKED_WIDGET, placeFloatingWidget, spotIn, raiseFloatingWidget, readSavedSpot, saveFloatSpot, settleFloatingWidget, takeDroppedSpot, useFloatingWidget, useFloatingWidgets, type FloatingWidgetDef, type FloatView } from "./floating-widget.ts";
import { keepKeyboard } from "./phone-viewport.ts";
import { CHROME } from "./icons.ts";
import { WIcon } from "./WIcon.tsx";
import "./floating-widget.css";
const VARS = ["--fw-x", "--fw-y"] as const;
export function FloatingWidgetLayer() {
    const widgets = useFloatingWidgets();
    const [host, setHost] = useState<HTMLElement | null>(null);
    const [small, setSmall] = useState(false);
    const [publicView, setPublicView] = useState(false);
    const room = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        const root = document.querySelector<HTMLElement>(".tw.tw-unified-nav");
        setHost(previous => previous === root ? previous : root);
    });
    useEffect(() => {
        if (!host)
            return;
        const read = () => { setSmall(host.classList.contains("tw-mobile")); setPublicView(host.classList.contains("tw-public")); };
        read();
        const classes = new MutationObserver(read);
        classes.observe(host, { attributes: true, attributeFilter: ["class"] });
        const parent = host.parentNode;
        const swap = new MutationObserver(() => {
            if (host.isConnected)
                return;
            setHost(document.querySelector<HTMLElement>(".tw.tw-unified-nav"));
        });
        if (parent)
            swap.observe(parent, { childList: true });
        const appear = new MutationObserver(records => {
            for (const record of records)
                record.addedNodes.forEach(node => {
                    if (!(node instanceof HTMLElement))
                        return;
                    if (node.matches("[data-floating-widget]") && !node.classList.contains("fw"))
                        settleFloatingWidget(node);
                    else if (node.matches(".fw-pop, .mp-pop"))
                        raiseFloatingWidget(node);
                });
        });
        appear.observe(host, { childList: true });
        const press = (event: PointerEvent) => {
            const item = event.target instanceof Element ? event.target.closest<HTMLElement>(STACKED_WIDGET) : null;
            if (item?.parentElement === host)
                raiseFloatingWidget(item);
        };
        host.addEventListener("pointerdown", press, true);
        return () => { classes.disconnect(); swap.disconnect(); appear.disconnect(); host.removeEventListener("pointerdown", press, true); };
    }, [host]);
    useEffect(() => {
        const bounds = room.current;
        if (!host || !bounds)
            return;
        let width = 0, timerId = 0, frameId = 0;
        const observer = new ResizeObserver(() => {
            const next = Math.round(bounds.getBoundingClientRect().width);
            if (!width || next === width) {
                width = next;
                return;
            }
            width = next;
            window.clearTimeout(timerId);
            cancelAnimationFrame(frameId);
            timerId = window.setTimeout(() => {
                frameId = requestAnimationFrame(() => {
                    const view: FloatView = small ? "small" : "big";
                    const loose = widgets.flatMap(def => {
                        const element = host.querySelector<HTMLElement>(`:scope > .fw[data-floating-widget="${def.id}"]`);
                        return element && !readSavedSpot(def.storageKey ?? `itsha-float-${def.id}`, view) ? [element] : [];
                    });
                    if (!loose.length)
                        return;
                    const all = Array.from(host.querySelectorAll<HTMLElement>(":scope > .fw"));
                    all.forEach(element => { element.dataset.still = ""; });
                    loose.forEach(element => { element.dataset.placing = ""; });
                    loose.forEach(element => { delete element.dataset.placing; placeFloatingWidget(element, view); });
                    void host.offsetWidth;
                    all.forEach(element => { delete element.dataset.still; });
                });
            }, 80);
        });
        observer.observe(bounds);
        return () => { observer.disconnect(); window.clearTimeout(timerId); cancelAnimationFrame(frameId); };
    }, [host, small, widgets]);
    if (!host || publicView || !widgets.length)
        return null;
    return createPortal(<>
    <span ref={room} className="fw-bounds" data-small-screen={small || undefined} aria-hidden="true"/>
    {widgets.map(def => <FloatingWidgetFrame key={def.id} def={def} host={host} room={room} small={small}/>)}
  </>, host);
}
function FloatingWidgetFrame({ def, host, room, small }: {
    def: FloatingWidgetDef;
    host: HTMLElement;
    room: RefObject<HTMLSpanElement | null>;
    small: boolean;
}) {
    const frame = useRef<HTMLDivElement | null>(null);
    const view: FloatView = small ? "small" : "big";
    const key = def.storageKey ?? `itsha-float-${def.id}`;
    const drag = useFloatingWidget({
        id: def.id, room, vars: VARS, capture: "drag",
        threshold: type => type === "mouse" ? 4 : 6,
        onStart: () => frame.current?.dispatchEvent(new CustomEvent(FLOAT_DRAG_EVENT)),
        onDrop: spot => saveFloatSpot(key, spot, view),
    });
    useLayoutEffect(() => {
        const element = frame.current;
        if (!element)
            return;
        const dropped = view === "big" ? takeDroppedSpot(def.id, element, room.current) : null;
        if (dropped)
            saveFloatSpot(key, dropped, view);
        const spot = dropped ?? readSavedSpot(key, view);
        element.dataset.still = "";
        if (spot) {
            element.style.setProperty(VARS[0], String(spot.x));
            element.style.setProperty(VARS[1], String(spot.y));
            settleFloatingWidget(element);
        }
        else
            placeFloatingWidget(element, view);
        void element.offsetWidth;
        delete element.dataset.still;
    }, [key, view]);
    useEffect(() => {
        const element = frame.current;
        if (!element)
            return;
        const place = (event: Event) => {
            const at = (event as CustomEvent<{
                left: number;
                top: number;
            }>).detail, area = room.current?.getBoundingClientRect();
            if (!at || !area?.width)
                return;
            const spot = spotIn(area, { left: at.left, top: at.top, width: element.offsetWidth, height: element.offsetHeight });
            element.dataset.still = "";
            element.style.setProperty(VARS[0], String(spot.x));
            element.style.setProperty(VARS[1], String(spot.y));
            saveFloatSpot(key, settleFloatingWidget(element) ?? spot, view);
            raiseFloatingWidget(element);
            void element.offsetWidth;
            delete element.dataset.still;
        };
        element.addEventListener(FLOAT_PLACE_EVENT, place);
        return () => element.removeEventListener(FLOAT_PLACE_EVENT, place);
    }, [key, view, room]);
    const { ref: bindRef, ...handlers } = drag.bind;
    const size: CSSProperties | undefined = def.size ? { width: def.size.width, height: def.size.height } : undefined;
    const Content = def.Content;
    return <div {...handlers} ref={element => { frame.current = element; bindRef(element); }} className="fw" role="group" aria-label={def.label} data-small-screen={small || undefined} data-still="" style={size} onClick={event => {
            if (!event.currentTarget.contains(event.target as Node))
                return;
            if (drag.consumeDrag())
                return;
            if ((event.target as Element).closest("button, a, input, [role='slider']"))
                return;
            def.onTap?.();
        }}>
    <Content id={def.id} smallScreen={small} host={host} frame={frame} consumeDrag={drag.consumeDrag} close={() => def.onClose?.()}/>
  </div>;
}
export function FloatingWidgetHeader({ title, ...controls }: {
    title: string;
} & ControlProps) {
    return <header className="fwh">
    <span className="fwh-grip" aria-hidden="true"><WIcon d={CHROME.grip}/></span>
    <span className="fwh-title">{title}</span>
    <FloatingWidgetControls title={title} {...controls}/>
  </header>;
}
type ControlProps = {
    onMinimise: () => void;
    onClose: () => void;
    onMaximise?: () => void;
    maximised?: boolean;
    busy?: boolean;
    closeLabel?: string;
};
export function FloatingWidgetControls({ title, onMinimise, onClose, onMaximise, maximised = false, busy = false, closeLabel = "Close" }: {
    title: string;
} & ControlProps) {
    return <span className="fwh-actions">
    {onMaximise && <button type="button" className="fwh-btn" aria-pressed={maximised} aria-label={`${maximised ? "Restore" : "Maximize"} ${title}`} title={maximised ? "Restore" : "Maximize"} {...keepKeyboard} onClick={onMaximise}><WIcon d={maximised ? CHROME.shrink : CHROME.expand}/></button>}
    <button type="button" className="fwh-btn" aria-label={`Minimize ${title}`} title="Minimize" disabled={busy} {...keepKeyboard} onClick={onMinimise}><WIcon d={CHROME.minimize}/></button>
    <button type="button" className="fwh-btn" aria-label={closeLabel === "Close" ? `Close ${title}` : closeLabel} title={closeLabel} disabled={busy} {...keepKeyboard} onClick={onClose}><WIcon d={CHROME.close}/></button>
  </span>;
}
