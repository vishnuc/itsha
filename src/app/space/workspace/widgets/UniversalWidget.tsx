"use client";
import { lazy, Suspense, useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { createPortal } from "react-dom";
import { CHROME } from "../icons.ts";
import { WIcon } from "../WIcon.tsx";
import { currentNamespace, subscribeNamespace } from "../persist.ts";
import PanelLoader from "../PanelLoader.tsx";
import { minimiseOntoWindow, type FloatingWidgetContentProps, type FloatingWidgetDef } from "../floating-widget.ts";
import { FloatingWidgetHeader } from "../FloatingWidgetLayer.tsx";
import { UniversalInputScope, useUniversalInput } from "../universal-input.tsx";
import { useAnchoredPop } from "./anchor.ts";
import { WidgetMenu, useWidgetHold } from "./WidgetMenu.tsx";
import { useWidgetOpen } from "./open-state.ts";
import { removeWidget } from "./widget-set.ts";
import { withSharedChromeStyles } from "../bodies/shared-style-loaders.ts";
const Composer = lazy(() => withSharedChromeStyles(() => import("../bodies/UniversalInputBody.tsx")).then(module => ({ default: module.UniversalComposer })));
export const KEYBOARD_ICON = "M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1ZM7 10h.01M10.5 10h.01M14 10h.01M17 10h.01M7 13.5h.01M17 13.5h.01M10 14h4";
export const UNIVERSAL_WIDGET: FloatingWidgetDef = {
    id: "universal-input",
    label: "Universal input",
    Content: UniversalWidgetContent,
    onClose: () => removeWidget("universal-input"),
};
function UniversalWidgetContent(props: FloatingWidgetContentProps) {
    return <UniversalInputScope><UniversalWidgetPill {...props}/></UniversalInputScope>;
}
function UniversalWidgetPill({ host, frame, consumeDrag, smallScreen, close }: FloatingWidgetContentProps) {
    const bus = useUniversalInput();
    const [open, setOpen] = useWidgetOpen("universal-input");
    const [focus, setFocus] = useState(false);
    const [menu, setMenu] = useState(false);
    const openMenu = useCallback(() => setMenu(true), []);
    const closeMenu = useCallback(() => setMenu(false), []);
    const minimise = useCallback(() => setOpen(false), [setOpen]);
    const hold = useWidgetHold(frame, openMenu);
    const finger = useRef(false);
    return <div className="uiw" data-open={open ? "" : undefined}>
    <button type="button" className="uiw-open" aria-label={open ? "Minimize Universal input" : "Universal input"} title="Universal input" aria-haspopup="dialog" aria-expanded={open} {...hold.handlers} onPointerDown={event => { finger.current = event.pointerType !== "mouse"; hold.handlers.onPointerDown(event); }} onClick={() => {
            if (consumeDrag() || hold.consumeHold())
                return;
            setMenu(false);
            if (open) {
                if (!bus?.sending)
                    minimise();
            }
            else {
                setFocus(!finger.current);
                setOpen(true);
            }
            finger.current = false;
        }}>
      <WIcon d={KEYBOARD_ICON}/>
    </button>
    {open && <UniversalBar anchor={frame} host={host} docked={smallScreen} focus={focus} onMinimise={minimise} onClose={close}/>}
    {menu && <WidgetMenu label="Universal input" anchor={frame} host={host} onClose={closeMenu} items={[
                { label: "Close widget", icon: CHROME.close, danger: true, onSelect: close }
            ]}/>}
  </div>;
}
function UniversalBar({ anchor, host, docked, focus, onMinimise, onClose }: {
    anchor: RefObject<HTMLDivElement | null>;
    host: HTMLElement;
    docked: boolean;
    focus: boolean;
    onMinimise: () => void;
    onClose: () => void;
}) {
    const bar = useRef<HTMLDivElement>(null);
    const bus = useUniversalInput();
    const namespace = useSyncExternalStore(subscribeNamespace, currentNamespace, () => "");
    const first = useRef(namespace);
    const sending = !!bus?.sending;
    useAnchoredPop(bar, anchor, host, docked, "universal-input");
    const minimise = useCallback(() => { minimiseOntoWindow(anchor.current, bar.current); onMinimise(); }, [anchor, onMinimise]);
    useEffect(() => {
        const key = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !sending && bar.current?.contains(document.activeElement ?? null))
                minimise();
        };
        document.addEventListener("keydown", key);
        return () => document.removeEventListener("keydown", key);
    }, [sending, minimise]);
    return createPortal(<div ref={bar} className="fw-pop uiw-bar" role="dialog" aria-label="Universal input" data-docked={docked || undefined} data-small-screen={docked || undefined}>
    <FloatingWidgetHeader title="Universal input" busy={sending} onMinimise={minimise} onClose={onClose}/>
    <Suspense fallback={<PanelLoader name="Universal input"/>}>
      <Composer key={namespace} sourceId="widget" className="universal-input--widget" rows={2} autoFocus={focus && namespace === first.current}/>
    </Suspense>
  </div>, host);
}
