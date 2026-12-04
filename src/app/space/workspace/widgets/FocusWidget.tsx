"use client";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { CHROME } from "../icons.ts";
import { WIcon } from "../WIcon.tsx";
import { keepKeyboard } from "../phone-viewport.ts";
import { FLOAT_DRAG_EVENT, isFrontWidgetWindow, minimiseOntoWindow, type FloatingWidgetContentProps, type FloatingWidgetDef } from "../floating-widget.ts";
import { Btn, IconBtn, SK } from "../bodies/studio/Studio.tsx";
import { FloatingWidgetHeader } from "../FloatingWidgetLayer.tsx";
import { useAnchoredPop } from "./anchor.ts";
import { WidgetMenu, useWidgetHold } from "./WidgetMenu.tsx";
import { useWidgetOpen } from "./open-state.ts";
import { removeWidget } from "./widget-set.ts";
import { BREAK_MAX, FOCUS_MAX, FOCUS_PRESETS, dismissFocusAnnouncement, focusLeft, focusLength, mmss, pauseFocus, resetFocus, resumeFocus, setFocusMinutes, setFocusRounds, setRoundLength, startFocus, useFocusAnnouncement, useFocusTimer, type FocusState } from "./focus-timer.ts";
export const FOCUS_WIDGET: FloatingWidgetDef = {
    id: "focus-timer",
    label: "Focus timer",
    Content: FocusWidgetContent,
    onClose: () => removeWidget("focus-timer"),
};
const TOAST_MS = 8000;
function FocusWidgetContent({ host, frame, consumeDrag, smallScreen, close: closeWidget }: FloatingWidgetContentProps) {
    const { state, now } = useFocusTimer();
    const [open, setOpen] = useWidgetOpen("focus-timer");
    const [menu, setMenu] = useState(false);
    const openMenu = useCallback(() => { setOpen(false); setMenu(true); }, [setOpen]);
    const closeMenu = useCallback(() => setMenu(false), []);
    const close = useCallback(() => setOpen(false), [setOpen]);
    const hold = useWidgetHold(frame, openMenu);
    useEffect(() => {
        const element = frame.current;
        if (!element)
            return;
        element.addEventListener(FLOAT_DRAG_EVENT, close);
        return () => element.removeEventListener(FLOAT_DRAG_EVENT, close);
    }, [frame, close]);
    const run = state.run, left = focusLeft(state, now), length = focusLength(state);
    const share = run ? Math.max(0, Math.min(1, 1 - left / length)) : 0;
    const paused = !!run && run.left !== undefined;
    const phase = run?.phase ?? "focus";
    const spoken = `Focus timer, ${mmss(left)} ${run ? paused ? "paused" : phase === "break" ? "break left" : "left" : "ready"}`;
    return <div className="fpill" data-phase={phase} data-running={(run && !paused) || undefined} data-paused={paused || undefined} data-open={open || undefined}>
    <button type="button" className="fpill-open" aria-label={spoken} title="Focus timer" aria-haspopup="dialog" aria-expanded={open} {...hold.handlers} onClick={() => {
            if (consumeDrag() || hold.consumeHold())
                return;
            setMenu(false);
            setOpen(!open);
        }}>
      <FocusRing share={share}/>
      <span className="fpill-time">{mmss(left)}</span>
    </button>
    {open && <FocusPop state={state} left={left} anchor={frame} host={host} docked={smallScreen} onClose={close} onCloseWidget={closeWidget}/>}
    {menu && <WidgetMenu label="Focus timer" anchor={frame} host={host} onClose={closeMenu} items={[
                { label: "Close widget", icon: CHROME.close, danger: true, onSelect: closeWidget }
            ]}/>}
    <FocusToast host={host} smallScreen={smallScreen}/>
  </div>;
}
function FocusRing({ share }: {
    share: number;
}) {
    return <svg className="fpill-ring" viewBox="0 0 24 24" aria-hidden="true">
    <circle className="fpill-track" cx="12" cy="12" r="9.5" pathLength={100}/>
    <circle className="fpill-done" cx="12" cy="12" r="9.5" pathLength={100} strokeDasharray={`${(share * 100).toFixed(2)} 100`}/>
  </svg>;
}
function FocusPop({ state, left, anchor, host, docked, onClose, onCloseWidget }: {
    state: FocusState;
    left: number;
    anchor: RefObject<HTMLDivElement | null>;
    host: HTMLElement;
    docked: boolean;
    onClose: () => void;
    onCloseWidget: () => void;
}) {
    const pop = useRef<HTMLDivElement>(null);
    useAnchoredPop(pop, anchor, host, docked, "focus-timer");
    const minimise = useCallback(() => { minimiseOntoWindow(anchor.current, pop.current); onClose(); }, [anchor, onClose]);
    useEffect(() => {
        const key = (event: KeyboardEvent) => {
            if (event.key === "Escape" && isFrontWidgetWindow(pop.current))
                minimise();
        };
        document.addEventListener("keydown", key);
        return () => document.removeEventListener("keydown", key);
    }, [minimise]);
    const run = state.run, paused = !!run && run.left !== undefined;
    const preset = (FOCUS_PRESETS as readonly number[]).includes(state.minutes);
    const [custom, setCustom] = useState(!preset);
    const phaseLine = !run ? "Ready" : paused ? `${state.rounds ? `Round ${run.round} · ` : ""}Paused`
        : !state.rounds ? "Focus"
            : run.phase === "break" ? `Round ${run.round} · Break, then ${state.focus} min focus` : `Round ${run.round} · Focus, then ${state.rest} min break`;
    return createPortal(<div ref={pop} className="fw-pop stu fpop" role="dialog" aria-label="Focus timer" data-docked={docked || undefined} data-small-screen={docked || undefined} onMouseDown={event => {
            if (!(event.target as Element).closest("input"))
                event.preventDefault();
        }}>
    <FloatingWidgetHeader title="Focus timer" onMinimise={minimise} onClose={onCloseWidget}/>
    <div className="fpop-clock" aria-live="off"><span className="fpop-time">{mmss(left)}</span><span className="fpop-phase" data-phase={run?.phase}>{phaseLine}</span></div>
    {!run && <>
      <div className="fpop-seg" role="radiogroup" aria-label="Kind of timer">
        {([[false, "Timer"], [true, "Rounds"]] as const).map(([rounds, label]) => <button key={label} type="button" role="radio" aria-checked={state.rounds === rounds} {...keepKeyboard} onClick={() => {
                    if (!rounds)
                        setCustom(!preset);
                    setFocusRounds(rounds);
                }}>{label}</button>)}
      </div>
      {!state.rounds ? <>
        <div className="fpop-presets" role="radiogroup" aria-label="Minutes">
          {FOCUS_PRESETS.map(minutes => <button key={minutes} type="button" role="radio" className="fpop-preset" aria-checked={!custom && state.minutes === minutes} {...keepKeyboard} onClick={() => { setCustom(false); setFocusMinutes(minutes); }}><span>{minutes}<small>min</small></span></button>)}
          <button type="button" role="radio" className="fpop-preset" aria-checked={custom} {...keepKeyboard} onClick={() => setCustom(true)}><span>Custom</span></button>
        </div>
        {custom && <div className="fpop-steps"><Stepper label="Minutes" value={state.minutes} max={FOCUS_MAX} step={5} onChange={setFocusMinutes}/></div>}
      </> : <>
        <div className="fpop-steps">
          <Stepper label="Focus" value={state.focus} max={FOCUS_MAX} step={5} onChange={minutes => setRoundLength("focus", minutes)}/>
          <Stepper label="Break" value={state.rest} max={BREAK_MAX} step={1} onChange={minutes => setRoundLength("rest", minutes)}/>
        </div>
        <p className="fpop-note">Focus and break take turns until you stop.</p>
      </>}
    </>}
    <div className="fpop-actions">
      {run && <Btn tone="ghost" icon={SK.reset} {...keepKeyboard} onClick={resetFocus}>Reset</Btn>}
      <Btn tone="primary" icon={run && !paused ? SK.pause : SK.play} {...keepKeyboard} onClick={() => {
            if (!run) {
                (document.activeElement as HTMLElement | null)?.blur?.();
                startFocus();
            }
            else if (paused)
                resumeFocus();
            else
                pauseFocus();
        }}>
        {!run ? "Start" : paused ? "Resume" : "Pause"}
      </Btn>
    </div>
  </div>, host);
}
function Stepper({ label, value, max, step, onChange }: {
    label: string;
    value: number;
    max: number;
    step: number;
    onChange: (minutes: number) => void;
}) {
    const [draft, setDraft] = useState(String(value));
    useEffect(() => { setDraft(String(value)); }, [value]);
    const typed = draft.trim() ? Number(draft) : NaN, current = Number.isFinite(typed) ? Math.min(max, Math.max(1, Math.round(typed))) : value;
    const commit = () => { onChange(current); setDraft(String(current)); };
    const down = Math.max(1, (Math.ceil(current / step) - 1) * step), up = Math.min(max, (Math.floor(current / step) + 1) * step);
    return <div className="fpop-step">
    <span className="fpop-step-label">{label}</span>
    <IconBtn round icon={SK.minus} label={`${label}: fewer minutes`} disabled={current <= 1} {...keepKeyboard} onClick={() => { onChange(down); setDraft(String(down)); }}/>
    <label className="fpop-num"><input className="stu-bare" type="text" inputMode="numeric" pattern="[0-9]*" maxLength={3} aria-label={`${label} minutes`} value={draft} onChange={event => setDraft(event.target.value.replace(/\D/g, ""))} onBlur={commit} onKeyDown={event => {
            if (event.key === "Enter") {
                event.preventDefault();
                commit();
            }
        }}/><small>min</small></label>
    <IconBtn round icon={SK.plus} label={`${label}: more minutes`} disabled={current >= max} {...keepKeyboard} onClick={() => { onChange(up); setDraft(String(up)); }}/>
  </div>;
}
function FocusToast({ host, smallScreen }: {
    host: HTMLElement;
    smallScreen: boolean;
}) {
    const note = useFocusAnnouncement();
    useEffect(() => {
        if (!note)
            return;
        const timer = setTimeout(() => dismissFocusAnnouncement(note.id), TOAST_MS);
        return () => clearTimeout(timer);
    }, [note]);
    if (!note)
        return null;
    return createPortal(<div className="fw-pop fw-toast" role="status" data-small-screen={smallScreen || undefined} onMouseDown={event => event.preventDefault()}>
    <WIcon d={CHROME.clock}/>
    <span><b>{note.title}</b><small>{note.body}</small></span>
    <button type="button" aria-label="Dismiss" title="Dismiss" {...keepKeyboard} onClick={() => dismissFocusAnnouncement(note.id)}><WIcon d={CHROME.close}/></button>
  </div>, host);
}
