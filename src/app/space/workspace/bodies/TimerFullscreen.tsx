"use client";
import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { CHROME } from "../icons.ts";
import { WIcon } from "../WIcon.tsx";
import type { TimerFace } from "../tools.ts";
import { Btn } from "./studio/Studio.tsx";
import { TimerFacePicker, TIMER_FACE_NAMES } from "./TimerFaces.tsx";
type FullElement = HTMLDivElement & {
    webkitRequestFullscreen?: () => void;
};
type FullDocument = Document & {
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => void;
};
const fullElement = () => document.fullscreenElement ?? (document as FullDocument).webkitFullscreenElement ?? null;
export function requestTimerFullscreen(element: HTMLDivElement | null) {
    if (!element || fullElement())
        return;
    const el = element as FullElement;
    try {
        if (el.requestFullscreen)
            void el.requestFullscreen({ navigationUI: "hide" }).catch(() => { });
        else
            el.webkitRequestFullscreen?.();
    }
    catch { }
}
export function timerFullscreenStyle(source: HTMLElement): CSSProperties {
    const style = getComputedStyle(source);
    const tokens = ["text", "muted", "faint", "accent", "primary", "primary-soft", "on-primary-soft", "button",
        "on-button", "on-primary", "hover", "hair", "edge", "surface-2", "control-2", "card-raised", "secondary", "weight", "font-scale"];
    const theme = Object.fromEntries(tokens.map(token => [`--ws-${token}`, style.getPropertyValue(`--ws-${token}`)]).filter(([, value]) => value.trim()));
    return { ...theme, "--ws-card": style.getPropertyValue("--ws-card-seen").trim() || style.getPropertyValue("--ws-card").trim(),
        fontFamily: style.fontFamily } as CSSProperties;
}
export function TimerFullscreen({ host, style, label, phase, face, onFaceChange, faceDisabled, children, controls, error, onClose, onShortcut }: {
    host: RefObject<HTMLDivElement | null>;
    style: CSSProperties;
    label: string;
    phase?: string;
    face: TimerFace;
    onFaceChange?: (face: TimerFace) => void;
    faceDisabled?: boolean;
    children: ReactNode;
    controls: ReactNode;
    error?: string | null;
    onClose: () => void;
    onShortcut: (event: ReactKeyboardEvent) => void;
}) {
    const [pickerOpen, setPickerOpen] = useState(false);
    const picker = useRef<HTMLDivElement>(null), faceButton = useRef<HTMLButtonElement | null>(null), pickerId = useId();
    const closePicker = useCallback(() => {
        setPickerOpen(false);
        faceButton.current?.focus({ preventScroll: true });
    }, []);
    useEffect(() => {
        if (pickerOpen)
            picker.current?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]:not(:disabled)')?.focus({ preventScroll: true });
    }, [pickerOpen]);
    useEffect(() => {
        const el = host.current;
        let wasFull = fullElement() === el;
        const onFullscreen = () => {
            if (fullElement() === el)
                wasFull = true;
            else if (wasFull)
                onClose();
        };
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                if (picker.current)
                    closePicker();
                else
                    onClose();
                return;
            }
            if (event.key !== "Tab" || !el)
                return;
            const buttons = Array.from(el.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
            const first = buttons[0], last = buttons[buttons.length - 1];
            if (!first || !last)
                return;
            const active = document.activeElement;
            if (!buttons.some(button => button === active) || (event.shiftKey ? active === first : active === last)) {
                event.preventDefault();
                event.stopPropagation();
                (event.shiftKey ? last : first).focus({ preventScroll: true });
            }
        };
        document.addEventListener("fullscreenchange", onFullscreen);
        document.addEventListener("webkitfullscreenchange", onFullscreen);
        window.addEventListener("keydown", onKey, true);
        el?.focus({ preventScroll: true });
        return () => {
            document.removeEventListener("fullscreenchange", onFullscreen);
            document.removeEventListener("webkitfullscreenchange", onFullscreen);
            window.removeEventListener("keydown", onKey, true);
            if (el && fullElement() === el) {
                try {
                    if (document.exitFullscreen)
                        void document.exitFullscreen().catch(() => { });
                    else
                        (document as FullDocument).webkitExitFullscreen?.();
                }
                catch { }
            }
        };
    }, [host, onClose, closePicker]);
    return createPortal(<div ref={host} className="wm-full stu" style={style} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`${label}, full screen`} onKeyDown={event => { onShortcut(event); event.stopPropagation(); }} onClick={event => {
            event.stopPropagation();
            if (pickerOpen && event.target instanceof Node && !picker.current?.contains(event.target) && !faceButton.current?.contains(event.target)) {
                if (picker.current?.contains(document.activeElement))
                    closePicker();
                else
                    setPickerOpen(false);
            }
        }}>
    <div className="wm-full-stage">
      <div className="wm-full-time" role="timer" aria-live="off">{children}</div>
      {phase && <span className="wm-sr-only" role="status">{phase}</span>}
    </div>
    <div className="wm-full-bottom">
      {error && <p className="wm-full-error" role="status">{error}</p>}
      <div className="wm-full-controls">
        {controls}
        {onFaceChange && <button type="button" className="stu-btn wm-btn" ref={faceButton} disabled={faceDisabled} aria-label={`Face: ${TIMER_FACE_NAMES[face]}`} aria-expanded={pickerOpen} aria-controls={pickerOpen ? pickerId : undefined} onClick={() => setPickerOpen(open => !open)}>Face <WIcon d={CHROME.chevron}/></button>}
        <Btn className="wm-btn" icon={CHROME.shrink} onClick={onClose}>Exit full screen</Btn>
      </div>
    </div>
    {pickerOpen && onFaceChange && <div className="wm-full-face-popover" id={pickerId} ref={picker}>
      <TimerFacePicker face={face} disabled={!!faceDisabled} onChange={next => { closePicker(); onFaceChange(next); }}/>
    </div>}
  </div>, document.body);
}
