"use client";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { WIcon } from "../../WIcon.tsx";
import { MenuIcon } from "../../MenuIcon.tsx";
import { ButtonRow, SK, SkIcon } from "../studio/Studio.tsx";
import { KeyboardAwareComposer } from "../../KeyboardAwareComposer.tsx";
import { DAYS, DAY_LETTER, DAY_NAME } from "./model.ts";
import { moveMenuFocus, usePanelMenu } from "../../panel-popover.ts";
import { keepKeyboard } from "../../phone-viewport.ts";
export const IC = {
    plus: "M12 5v14M5 12h14",
    chevron: "M9 6l6 6-6 6",
    close: "M6 6l12 12M18 6L6 18",
    back: "M15 6l-6 6 6 6",
    more: "M6 12h.01M12 12h.01M18 12h.01",
    pencil: "M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4",
    sliders: "M4 8h10M18 8h2M4 16h4M12 16h8M14 6v4M8 14v4",
    trash: "M5 7h14M10 11v6M14 11v6M6 7l1 12h10l1-12M9 7V4h6v3",
    reset: "M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4",
    stopwatch: "M10 2h4M12 2v3M18.5 6.5L20 5M12 13V9M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16z",
    clock: "M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z",
    pause: "M9 6v12M15 6v12",
    play: "M8 5l11 7-11 7z",
    check: "M5 12l5 5 9-10",
    dumbbell: "M4 9v6M20 9v6M7 6v12M17 6v12M7 12h10",
    run: "M13 4a1.5 1.5 0 1 0 0 3M10 21l2-6 3 2v4M8 12l2-4h4l3 3 3 1M11 8l-1 4 3 3",
    hourglass: "M6 3h12M6 21h12M8 3v3.5l4 5.5 4-5.5V3M8 21v-3.5l4-5.5 4 5.5V21",
    calendar: "M5 5h14v15H5zM5 9h14M9 3v4M15 3v4",
    chart: "M5 20V10M10 20V4M15 20v-7M20 20v-4",
    list: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
    checklist: "M4 7l2 2 3-3M4 15l2 2 3-3M12 8h8M12 16h8",
    grid: "M5 5h6v6H5zM13 5h6v6h-6zM5 13h6v6H5zM13 13h6v6h-6z",
    timer: "M12 13l3-3M9 2h6M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16z",
    repeat: "M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4",
    moon: "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z",
    up: "M12 19V5M6 11l6-6 6 6",
    down: "M12 5v14M6 13l6 6 6-6",
    copy: "M9 9h11v11H9zM5 15H4V4h11v1",
    link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
    minusCircle: "M8 12h8M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z",
    history: "M4 12a8 8 0 1 0 2.3-5.7M4 4v4h4M12 8v4l3 2",
    sparkle: "M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6",
};
export function Sheet({ title, name, left, right, onClose, children, footer, half }: {
    title: string;
    name: string;
    left?: ReactNode;
    right?: ReactNode;
    onClose: () => void;
    children: ReactNode;
    footer?: ReactNode;
    half?: boolean;
}) {
    const id = useId();
    const box = useRef<HTMLDivElement>(null);
    useEffect(() => { box.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus(); }, []);
    useEffect(() => {
        const el = box.current;
        const key = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !document.querySelector("dialog[open]")) {
                e.stopPropagation();
                onClose();
            }
        };
        el?.addEventListener("keydown", key);
        return () => el?.removeEventListener("keydown", key);
    }, [onClose]);
    return (<div className="wkw-scrim" onPointerDown={(e) => {
            if (e.target === e.currentTarget)
                onClose();
        }}>
      <div ref={box} className={`wkw-sheet${half ? " half" : ""}`} role="dialog" aria-modal="true" aria-labelledby={id} data-sheet={name} tabIndex={-1} onPointerDownCapture={e => {
            if (e.pointerType !== "mouse")
                box.current?.setAttribute("data-touch-press", "");
            else
                box.current?.removeAttribute("data-touch-press");
        }} onMouseDownCapture={e => {
            if (box.current?.hasAttribute("data-touch-press") && e.target instanceof Element && !e.target.closest("input, textarea, select, label, a, [contenteditable]"))
                e.preventDefault();
        }}>
        <div className="wkw-sheet-bar">
          <div className="wkw-sheet-l">{left}</div>
          <h3 id={id}>{title}</h3>
          <div className="wkw-sheet-r">{right}</div>
        </div>
        <div className="wkw-sheet-body">{children}</div>
        {footer && <KeyboardAwareComposer as="div" dock="bottom" className="wkw-sheet-foot">{footer}</KeyboardAwareComposer>}
      </div>
    </div>);
}
type Ask = {
    title: string;
    message: string;
    action: string;
};
export function useConfirm() {
    const [q, setQ] = useState<(Ask & {
        done: (ok: boolean) => void;
    }) | null>(null);
    const dialog = useRef<HTMLDialogElement>(null);
    useEffect(() => {
        if (q)
            dialog.current?.showModal();
    }, [q]);
    const ask = useCallback((a: Ask) => new Promise<boolean>((done) => setQ({ ...a, done })), []);
    const answer = (ok: boolean) => { q?.done(ok); dialog.current?.close(); setQ(null); };
    const node = q ? (<dialog ref={dialog} className="conversation-confirm wkw-confirm" onCancel={(e) => { e.preventDefault(); answer(false); }} onKeyDown={(e) => e.stopPropagation()}>
      <h3>{q.title}</h3>
      <p>{q.message}</p>
      <ButtonRow align="end">
        <button type="button" autoFocus onClick={() => answer(false)}>Cancel</button>
        <button type="button" className="conversation-danger" data-act="confirm" onClick={() => answer(true)}>{q.action}</button>
      </ButtonRow>
    </dialog>) : null;
    return { ask, node };
}
export function Stepper({ label, value, min, max, onChange, name, show }: {
    label: string;
    value: number;
    min: number;
    max: number;
    onChange: (n: number) => void;
    name: string;
    show?: (n: number) => string;
}) {
    return (<div className="wkw-row wkw-stepper" data-stepper={name}>
      <span>{label}</span>
      <div className="wkw-step">
        <button type="button" data-step="-1" aria-label={`Fewer ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}><SkIcon d={SK.minus}/></button>
        <b data-value aria-live="polite">{show ? show(value) : value}</b>
        <button type="button" data-step="1" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}><SkIcon d={SK.plus}/></button>
      </div>
    </div>);
}
export function ChipPick({ label, value, chips, steps, text, attr, onChange }: {
    label: string;
    value: number;
    chips: number[];
    steps: number[];
    text: (n: number) => string;
    attr: string;
    onChange: (n: number) => void;
}) {
    const near = steps.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a), steps[0]);
    return (<div className="wkw-pick">
      <div className="wkw-row">
        <span>{label}</span>
        <label className="wkw-pill-select">
          <select aria-label={label} value={near} onChange={(e) => onChange(Number(e.target.value))}>
            {steps.map((s) => <option key={s} value={s}>{text(s)}</option>)}
          </select>
          <b>{text(value)}</b>
        </label>
      </div>
      <div className="wkw-chips" role="group" aria-label={label}>
        {chips.map((c) => (<button key={c} type="button" {...{ [attr]: c }} aria-pressed={c === value} className={c === value ? "on" : undefined} onClick={() => {
                onChange(c);
                try {
                    navigator.vibrate?.(8);
                }
                catch { }
            }}>{text(c)}</button>))}
      </div>
    </div>);
}
export function Icon({ d, className }: {
    d: string;
    className?: string;
}) { return <WIcon d={d} className={className}/>; }
export function DayPicker({ value, count, onToggle }: {
    value: Set<number>;
    count: (d: number) => number;
    onToggle: (d: number) => void;
}) {
    return (<div className="wkw-days" role="group" aria-label="Repeat on">
      {DAYS.map((d) => {
            const n = count(d) + (value.has(d) ? 1 : 0);
            return (<div key={d} className="wkw-daycol">
            <button type="button" data-repeat-day={d} aria-pressed={value.has(d)} aria-label={DAY_NAME[d]} className={value.has(d) ? "on" : undefined} onClick={() => onToggle(d)}>{DAY_LETTER[d]}</button>
            <span className="wkw-count" aria-label={n ? `${n} ${n === 1 ? "workout" : "workouts"}` : undefined}>{n || ""}</span>
          </div>);
        })}
    </div>);
}
export function Menu({ label, items, act = "menu" }: {
    label: string;
    act?: string;
    items: {
        label: string;
        act: string;
        icon?: string;
        danger?: boolean;
        sep?: boolean;
        run: () => void;
    }[];
}) {
    const menu = usePanelMenu(), id = useId();
    return (<div className="wkw-menuwrap" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
      <button ref={menu.trigger} type="button" className="wkw-icbtn" data-act={act} aria-label={label} aria-haspopup="menu" aria-controls={id} aria-expanded={menu.open} {...keepKeyboard} onPointerDown={event => { keepKeyboard.onPointerDown(event); menu.pressedOpen.current = !!menu.popup.current?.matches(":popover-open"); }} onClick={event => menu.toggle(event.detail)}>
        <Icon d={IC.more}/></button>
      <div ref={menu.popup} id={id} popover="auto" className="wkw-menu" role="menu" aria-label={label} onToggle={menu.onToggle} onKeyDown={event => moveMenuFocus(event.currentTarget, event)} {...keepKeyboard}>
        {items.map((it) => <button key={it.act} type="button" role="menuitem" data-act={it.act} className={`${it.danger ? "danger" : ""}${it.sep ? " sep" : ""}` || undefined} {...keepKeyboard} onClick={() => { menu.close(); it.run(); }}>{it.icon && <MenuIcon d={it.icon}/>}<span>{it.label}</span></button>)}
      </div>
    </div>);
}
