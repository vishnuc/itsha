"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { WIcon } from "../WIcon.tsx";
import { CHROME } from "../icons.ts";
import { MenuIcon } from "../MenuIcon.tsx";
import { PRIORITIES } from "../tools.ts";
import { boundPanelPopover } from "../panel-popover.ts";
export const FLAG = CHROME.flag;
const CHOICES = [...PRIORITIES.map(p => ({ value: p.n, label: `${p.name} priority` })), { value: 0, label: "No priority" }];
export default function TodoPriority({ title, value, disabled, onChange }: {
    title: string;
    value: number | null | undefined;
    disabled: boolean;
    onChange: (priority: number | null) => void;
}) {
    const id = useId(), trigger = useRef<HTMLButtonElement>(null), menu = useRef<HTMLSpanElement>(null);
    const [open, setOpen] = useState(false);
    const [built, setBuilt] = useState(false);
    const selected = value ?? 0;
    const label = CHOICES.find(choice => choice.value === selected)?.label ?? "No priority";
    const close = (restore = false) => {
        menu.current?.hidePopover();
        if (restore)
            trigger.current?.focus({ preventScroll: true });
    };
    useEffect(() => {
        if (!open)
            return;
        const dismiss = (event: Event) => {
            if (event.type === "scroll" && event.target instanceof Node && menu.current?.contains(event.target))
                return;
            menu.current?.hidePopover();
        };
        window.addEventListener("resize", dismiss);
        window.addEventListener("scroll", dismiss, true);
        return () => {
            window.removeEventListener("resize", dismiss);
            window.removeEventListener("scroll", dismiss, true);
        };
    }, [open]);
    useEffect(() => {
        if (disabled)
            menu.current?.hidePopover();
    }, [disabled]);
    const show = () => {
        const popup = menu.current, button = trigger.current;
        if (disabled || !popup || !button)
            return;
        if (popup.matches(":popover-open")) {
            close(true);
            return;
        }
        flushSync(() => setBuilt(true));
        popup.showPopover();
        const bounds = boundPanelPopover(popup, button);
        const rect = button.getBoundingClientRect(), box = popup.getBoundingClientRect();
        const viewport = window.visualViewport;
        const top = viewport?.offsetTop ?? 0, height = viewport?.height ?? window.innerHeight;
        popup.style.left = `${Math.max(bounds.left, Math.min(rect.right - box.width, bounds.right - box.width))}px`;
        popup.style.top = `${Math.max(top + 8, Math.min(rect.bottom + box.height + 8 <= top + height ? rect.bottom + 6 : rect.top - box.height - 6, top + height - box.height - 8))}px`;
        popup.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
    };
    const key = (event: KeyboardEvent<HTMLSpanElement>) => {
        event.stopPropagation();
        if (event.key === "Escape") {
            event.preventDefault();
            close(true);
            return;
        }
        if (event.key === "Tab") {
            close(true);
            return;
        }
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key))
            return;
        event.preventDefault();
        const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button")];
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
            : (index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
        buttons[next]?.focus({ preventScroll: true });
    };
    return <span className="todo-priority-control" onPointerDown={e => e.stopPropagation()} onClick={e => { e.preventDefault(); e.stopPropagation(); }}>
    <button ref={trigger} type="button" className={`todo-priority-flag p${selected}`} aria-label={`Priority for ${title}: ${label}`} title={`${label} · Change priority`} aria-haspopup="menu" aria-expanded={open} aria-controls={id} aria-disabled={disabled} onClick={show} onKeyDown={e => {
            e.stopPropagation();
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                show();
            }
        }}><WIcon d={FLAG}/></button>
    <span ref={menu} id={id} popover="auto" role="menu" aria-label={`Priority for ${title}`} className="todo-priority-menu" onToggle={event => {
            const shown = event.newState === "open";
            setOpen(shown);
            if (!shown)
                setBuilt(false);
        }} onKeyDown={key}>
      {built && <>
      <span className="todo-priority-heading" role="presentation">Priority</span>
      {CHOICES.map(choice => <button key={choice.value} type="button" role="menuitemradio" aria-checked={selected === choice.value} disabled={disabled} onClick={() => {
                    close(true);
                    if (!disabled && selected !== choice.value)
                        onChange(choice.value || null);
                }}>
        <MenuIcon d={FLAG} className={`todo-priority-symbol p${choice.value}`}/>
        <span>{choice.label}</span>
        {selected === choice.value && <WIcon d="M5 12l4 4L19 6" className="todo-priority-check"/>}
      </button>)}
      </>}
    </span>
  </span>;
}
