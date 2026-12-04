"use client";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { NAVIGATION_CHANGED } from "../navigation.ts";
import { WIcon } from "../WIcon.tsx";
import { CHROME } from "../icons.ts";
import { positionPanelPopover } from "../panel-popover.ts";
import { keepKeyboard } from "../phone-viewport.ts";
import { useWidget } from "../widget-context.tsx";
import { BACK_LAYER, useBack } from "../back-stack.ts";
export type ToolMoreItem = {
    label: string;
    icon?: string;
    onSelect?: () => void;
    checked?: boolean;
    disabled?: boolean;
    submenu?: ToolMoreItem[];
    separator?: boolean;
};
export function ToolMoreMenu({ title, items }: {
    title: string;
    items: ToolMoreItem[];
}) {
    const id = useId(), trigger = useRef<HTMLButtonElement>(null), popup = useRef<HTMLDivElement>(null);
    const widget = useWidget(), boardMenu = !!widget?.compact && !widget.mobile;
    const [open, setOpen] = useState(false), [path, setPath] = useState<string[]>([]);
    const keyboard = useRef(false), pressedOpen = useRef(false);
    let page = items;
    for (const name of path)
        page = page.find(item => item.label === name)?.submenu ?? [];
    const close = useCallback((restore = false) => {
        if (popup.current?.matches(":popover-open"))
            popup.current.hidePopover();
        setOpen(false);
        setPath([]);
        if (restore)
            trigger.current?.focus({ preventScroll: true });
    }, []);
    useBack(open, () => close(true), BACK_LAYER.options);
    const position = useCallback(() => {
        const el = popup.current, button = trigger.current;
        if (!el || !button)
            return;
        if (!boardMenu && window.matchMedia("(max-width: 640px) and (pointer: coarse)").matches) {
            el.style.left = "";
            el.style.top = "";
            el.style.maxWidth = "";
            el.style.maxHeight = "";
            return;
        }
        positionPanelPopover(el, button, { minWidth: 170 });
        const maxHeight = Math.min(440, Math.max(0, (window.visualViewport?.height ?? innerHeight) - 16));
        if (el.getBoundingClientRect().height > maxHeight) {
            el.style.maxHeight = `${maxHeight}px`;
            const b = button.getBoundingClientRect(), h = el.getBoundingClientRect().height;
            const top = (window.visualViewport?.offsetTop ?? 0) + 8, bottom = top + (window.visualViewport?.height ?? innerHeight) - 16;
            el.style.top = `${Math.max(top, Math.min(b.bottom + 6 + h <= bottom ? b.bottom + 6 : b.top - h - 6, bottom - h))}px`;
        }
    }, [boardMenu]);
    useLayoutEffect(() => {
        if (!open)
            return;
        position();
        if (popup.current)
            popup.current.scrollTop = 0;
        if (keyboard.current)
            popup.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({ preventScroll: true });
    }, [open, path, position]);
    useEffect(() => {
        if (!open)
            return;
        const dismiss = (e: Event) => {
            if (e.type === "scroll" && e.target instanceof Node && popup.current?.contains(e.target))
                return;
            close(false);
        };
        const escape = (e: globalThis.KeyboardEvent) => {
            if (e.key !== "Escape" || e.defaultPrevented || !popup.current?.matches(":popover-open"))
                return;
            e.preventDefault();
            e.stopPropagation();
            close(true);
        };
        window.addEventListener("resize", dismiss);
        window.addEventListener("scroll", dismiss, true);
        window.addEventListener(NAVIGATION_CHANGED, dismiss);
        window.addEventListener("itsha-open-menu", dismiss);
        document.addEventListener("keydown", escape, true);
        return () => {
            window.removeEventListener("resize", dismiss);
            window.removeEventListener("scroll", dismiss, true);
            window.removeEventListener(NAVIGATION_CHANGED, dismiss);
            window.removeEventListener("itsha-open-menu", dismiss);
            document.removeEventListener("keydown", escape, true);
        };
    }, [open, close]);
    const show = (keys: boolean) => {
        if (popup.current?.matches(":popover-open")) {
            close(keys);
            return;
        }
        keyboard.current = keys;
        setPath([]);
        (popup.current as unknown as {
            showPopover(options?: {
                source?: HTMLElement;
            }): void;
        } | null)?.showPopover({ source: trigger.current ?? undefined });
        setOpen(true);
    };
    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        e.stopPropagation();
        keyboard.current = true;
        if (e.key === "Escape") {
            e.preventDefault();
            close(true);
            return;
        }
        if (e.key === "ArrowLeft" && path.length) {
            e.preventDefault();
            setPath(path.slice(0, -1));
            return;
        }
        if (e.key === "ArrowRight" && (e.target as HTMLElement).hasAttribute("aria-haspopup")) {
            e.preventDefault();
            (e.target as HTMLElement).click();
            return;
        }
        if (e.key === "Tab") {
            close(true);
            return;
        }
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key))
            return;
        e.preventDefault();
        const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : index < 0 ? (e.key === "ArrowDown" ? 0 : buttons.length - 1) : (index + (e.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
        buttons[next]?.focus();
    };
    return <>
    <button ref={trigger} type="button" className="tf-more tf-menu" data-view-control data-no-drag="" aria-label={`More options for ${title}`} aria-haspopup="menu" aria-expanded={open} aria-controls={id} {...keepKeyboard} onPointerDown={e => { keepKeyboard.onPointerDown(e); pressedOpen.current = !!popup.current?.matches(":popover-open"); }} onClick={e => {
            e.stopPropagation();
            if (pressedOpen.current) {
                pressedOpen.current = false;
                close(false);
                return;
            }
            const active = document.activeElement;
            show(e.detail === 0 || !(active instanceof HTMLElement && (active.matches("input,textarea") || active.isContentEditable)));
        }} onKeyDown={e => {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                e.stopPropagation();
                if (open)
                    popup.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
                else
                    show(true);
            }
        }}>
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>
    </button>
    <div ref={popup} id={id} className="todo-row-menu tool-more-menu" data-board-menu={boardMenu || undefined} popover="auto" role="menu" data-no-drag="" aria-label={path.at(-1) ?? `More options for ${title}`} onClick={e => e.stopPropagation()} onToggle={e => {
            setOpen(e.newState === "open");
            if (e.newState === "closed")
                setPath([]);
        }} onKeyDown={onKeyDown}>
      {!!path.length && <button type="button" role="menuitem" className="todo-menu-back" data-view-control {...keepKeyboard} onClick={() => setPath(path.slice(0, -1))}><WIcon d={CHROME.back}/>Back to options</button>}
      {page.map((item, index) => <div key={`${item.label}:${index}`} role="presentation">
        {item.separator && <div role="separator" className="tf-more-separator"/>}
        <button type="button" role={item.checked === undefined ? "menuitem" : "menuitemradio"} aria-checked={item.checked} aria-haspopup={item.submenu ? "menu" : undefined} aria-expanded={item.submenu ? false : undefined} disabled={item.disabled} data-view-control {...keepKeyboard} onClick={() => {
                if (item.submenu) {
                    setPath([...path, item.label]);
                    return;
                }
                close(keyboard.current);
                item.onSelect?.();
            }}>
          {item.icon ? <WIcon d={item.icon}/> : !path.length ? <span className="tf-more-icon-space" aria-hidden="true"/> : null}<span>{item.label}</span>
          {item.submenu ? <WIcon d="M9 5l7 7-7 7" className="tf-more-marker"/> : item.checked && <WIcon d={CHROME.check} className="tf-more-marker"/>}
        </button>
      </div>)}
    </div>
  </>;
}
export function ToolHeaderSearch({ value, onChange, label, count, onClose, autoFocus = true }: {
    value: string;
    onChange: (value: string) => void;
    label: string;
    count: number;
    onClose: () => void;
    autoFocus?: boolean;
}) {
    return <div className="tf-header-search" role="search">
    <div className="tf-header-search-pill">
      <WIcon d={CHROME.search}/>
      <input type="search" autoFocus={autoFocus} data-view-control aria-label={label} placeholder={label} value={value} onChange={e => onChange(e.target.value)} onKeyDown={e => {
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                onClose();
            }
        }}/>
      <span role="status" className="tf-search-count">{count} found</span>
    </div>
    <button type="button" className="tf-menu tf-search-close" aria-label="Close search" onClick={onClose}><WIcon d={CHROME.close}/></button>
  </div>;
}
