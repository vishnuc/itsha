"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { WIcon } from "../WIcon.tsx";
import { MENU_ICON } from "../icons.ts";
import { MenuIcon } from "../MenuIcon.tsx";
import { boundPanelPopover } from "../panel-popover.ts";
export type TodoMoveAction = {
    key?: string;
    label: string;
    group: string;
    disabled?: boolean;
    run: () => void;
};
function positionMenu(popup: HTMLElement, button: HTMLElement) {
    const bounds = boundPanelPopover(popup, button);
    const rect = button.getBoundingClientRect(), box = popup.getBoundingClientRect();
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop ?? 0, height = viewport?.height ?? window.innerHeight;
    popup.style.left = `${Math.max(bounds.left, Math.min(rect.right - box.width, bounds.right - box.width))}px`;
    popup.style.top = `${Math.max(top + 8, Math.min(rect.bottom + box.height + 8 <= top + height ? rect.bottom + 6 : rect.top - box.height - 6, top + height - box.height - 8))}px`;
}
const QUICK_GROUPS = new Set(["Position", "Task level"]);
const MOVE_ICONS: Record<string, string> = {
    "Move up": MENU_ICON.moveUp,
    "Move down": MENU_ICON.moveDown,
    "Move to first": MENU_ICON.moveFirst,
    "Move to last": MENU_ICON.moveLast,
    "Make standalone": MENU_ICON.outdent,
};
const GROUP_ICONS: Record<string, string> = { "Move under task": MENU_ICON.under, Column: MENU_ICON.columns, Cell: MENU_ICON.cells };
const moveIcon = (action: TodoMoveAction) => MOVE_ICONS[action.label] ?? GROUP_ICONS[action.group] ?? MENU_ICON.move;
export default function TodoRowMenu({ title, details, itemLabel = "task", onEdit, moveActions, moveOpen, onMoveClose, onPriority, priority, onAddStep, onImages, onRemove }: {
    title: string;
    details: string[];
    itemLabel?: "task" | "item";
    onEdit: () => void;
    moveActions?: () => TodoMoveAction[];
    moveOpen?: boolean;
    onMoveClose?: () => void;
    priority?: number | null;
    onPriority?: () => void;
    onAddStep?: () => void;
    onImages?: () => void;
    onRemove?: () => void;
}) {
    const id = useId(), trigger = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false), [page, setPage] = useState<"actions" | "move">("actions");
    const [quick, setQuick] = useState(false);
    const [built, setBuilt] = useState(false);
    const rendered = built || !!moveOpen;
    const close = (restore = false) => {
        menu.current?.hidePopover();
        if (restore)
            trigger.current?.focus({ preventScroll: true });
    };
    useEffect(() => {
        if (moveOpen && menu.current && trigger.current) {
            menu.current.showPopover();
            positionMenu(menu.current, trigger.current);
        }
    }, [moveOpen]);
    useLayoutEffect(() => {
        const popup = menu.current, button = trigger.current;
        if (!open || !popup || !button)
            return;
        positionMenu(popup, button);
        popup.scrollTop = 0;
        popup.querySelector<HTMLButtonElement>(page === "move" ? '[data-move-action]:not(:disabled)' : 'button')?.focus({ preventScroll: true });
    }, [open, page]);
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
    const show = () => {
        const popup = menu.current;
        if (!popup)
            return;
        if (popup.matches(":popover-open")) {
            close(true);
            return;
        }
        flushSync(() => { setBuilt(true); setPage("actions"); setQuick(false); });
        popup.showPopover();
        if (trigger.current)
            positionMenu(popup, trigger.current);
    };
    const key = (event: KeyboardEvent<HTMLDivElement>) => {
        event.stopPropagation();
        if (event.key === "Escape" || (event.key === "ArrowLeft" && page === "move")) {
            event.preventDefault();
            if (page === "move" && !quick)
                setPage("actions");
            else
                close(true);
            return;
        }
        if (event.key === "ArrowRight" && (event.target as HTMLElement).dataset.moveTrigger !== undefined) {
            event.preventDefault();
            setPage("move");
            return;
        }
        if (event.key === "Tab") {
            close(true);
            return;
        }
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key))
            return;
        event.preventDefault();
        const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
        const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
            : (index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
        buttons[next]?.focus({ preventScroll: true });
    };
    const actions = [
        { label: onRemove ? "Edit details" : "View details", icon: onRemove ? MENU_ICON.edit : MENU_ICON.view, run: onEdit },
        ...(onPriority ? [{ label: "Change priority", icon: MENU_ICON.priority, run: onPriority }] : []),
        ...(onAddStep ? [{ label: itemLabel === "task" ? "Add subtask" : "Add step", icon: MENU_ICON.subtask, run: onAddStep }] : []),
        ...(onImages ? [{ label: "Attach images", icon: MENU_ICON.images, run: onImages }] : [])
    ];
    const moves = open && page === "move" ? (moveActions?.() ?? []).filter(action => !quick || (QUICK_GROUPS.has(action.group) && !action.disabled)) : [];
    return <div className="todo-row-overflow">
    <button ref={trigger} type="button" className="todo-more" aria-label={`More actions for ${title}`} aria-haspopup="menu" aria-expanded={open} aria-controls={id} onClick={show} title="More actions">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>
    </button>
    <div ref={menu} id={id} popover="auto" role="menu" aria-label={`${page === "move" ? "Move" : "Actions for"} ${title}`} className="todo-row-menu" onToggle={event => {
            const visible = event.newState === "open";
            setOpen(visible);
            if (visible && moveOpen) {
                setPage("move");
                setQuick(true);
            }
            if (!visible) {
                onMoveClose?.();
                setBuilt(false);
            }
        }} onKeyDown={key}>
      {rendered && (page === "move" ? <>
        {!quick && <button className="todo-menu-back" type="button" role="menuitem" onClick={() => setPage("actions")}><MenuIcon d={MENU_ICON.back}/>Back to actions</button>}
        <div className="todo-menu-summary" role="presentation"><strong>Move {itemLabel}</strong><span>{title}</span></div>
        {moves.map((action, index) => <div role="presentation" key={action.key ?? `${action.group}:${action.label}`}>
          {action.group !== moves[index - 1]?.group && <span className="todo-menu-group" role="presentation">{action.group}</span>}
          <button data-move-action type="button" role="menuitem" disabled={action.disabled} onClick={() => { close(true); action.run(); }}><MenuIcon d={moveIcon(action)}/><span>{action.label}</span></button>
        </div>)}
      </> : <>
        <div className="todo-menu-summary" role="presentation"><strong>{title}</strong>{details.length > 0 && <span>{details.join(" · ")}</span>}</div>
        {actions.map(action => <button key={action.label} type="button" role="menuitem" onClick={() => { close(true); action.run(); }}><MenuIcon d={action.icon} className={action.label === "Change priority" ? `todo-priority-symbol p${priority ?? 0}` : ""}/>{action.label}</button>)}
        {moveActions && <button data-move-trigger type="button" role="menuitem" aria-haspopup="menu" aria-expanded={false} onClick={() => setPage("move")}><MenuIcon d={MENU_ICON.move}/><span>Move</span><WIcon d="M9 5l7 7-7 7" className="todo-menu-chev"/></button>}
        {onRemove && <button type="button" role="menuitem" className="todo-menu-danger danger" onClick={() => { close(true); onRemove(); }}><MenuIcon d={MENU_ICON.delete}/>{itemLabel === "task" ? "Delete task" : "Remove item"}</button>}
      </>)}
    </div>
  </div>;
}
