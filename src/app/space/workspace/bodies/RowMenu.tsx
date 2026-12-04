"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { MenuIcon } from "../MenuIcon.tsx";
import { MENU_ICON } from "../icons.ts";
import { hasNestedOverlay, moveMenuFocus, positionPanelPopover } from "../panel-popover.ts";
import { keepKeyboard } from "../phone-viewport.ts";
import { ConfirmDialog } from "./ConfirmAction.tsx";
import { RenameDialog, type RenameCopy, type RenameSave } from "./PanelRename.tsx";
function Kebab() {
    return <svg viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true" focusable="false"><circle cx="12" cy="5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="19" r="1.7"/></svg>;
}
export type RowMenuAction = {
    label: string;
    icon: string;
    onSelect: () => void;
    danger?: boolean;
};
export function RowMenu({ name, actions, rename, remove, disabled, className = "" }: {
    name: string;
    actions?: RowMenuAction[];
    rename?: RenameCopy & {
        onSave: RenameSave;
        name?: string;
    };
    remove?: {
        menuLabel?: string;
        label: string;
        description: string;
        onConfirm: () => Promise<boolean>;
    };
    disabled?: boolean;
    className?: string;
}) {
    const id = useId();
    const [built, setBuilt] = useState(false), [open, setOpen] = useState(false);
    const [asking, setAsking] = useState<"rename" | "delete" | null>(null);
    const button = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
    const pressedOpen = useRef(false);
    const close = useCallback((restore = false) => {
        if (menu.current?.matches(":popover-open"))
            menu.current.hidePopover();
        setOpen(false);
        setBuilt(false);
        if (restore)
            button.current?.focus({ preventScroll: true });
    }, []);
    useEffect(() => {
        if (!open)
            return;
        const escape = (event: KeyboardEvent) => {
            if (event.key !== "Escape" || event.defaultPrevented || hasNestedOverlay(menu.current))
                return;
            event.preventDefault();
            event.stopPropagation();
            close(true);
        };
        const dismiss = (event: Event) => {
            if (event.type === "scroll" && event.target instanceof Node && menu.current?.contains(event.target))
                return;
            close();
        };
        window.addEventListener("keydown", escape, true);
        window.addEventListener("scroll", dismiss, true);
        window.addEventListener("resize", dismiss);
        window.visualViewport?.addEventListener("resize", dismiss);
        window.visualViewport?.addEventListener("scroll", dismiss);
        return () => {
            window.removeEventListener("keydown", escape, true);
            window.removeEventListener("scroll", dismiss, true);
            window.removeEventListener("resize", dismiss);
            window.visualViewport?.removeEventListener("resize", dismiss);
            window.visualViewport?.removeEventListener("scroll", dismiss);
        };
    }, [open, close]);
    const pick = (what: "rename" | "delete") => { close(); setAsking(what); };
    if (!rename && !remove && !actions?.length)
        return null;
    return <>
    <button ref={button} type="button" className={`tool-home-more${className ? ` ${className}` : ""}`} disabled={disabled} aria-label={`Options for ${name}`} title="More" aria-haspopup="menu" aria-expanded={open} aria-controls={built ? id : undefined} data-no-drag="" {...keepKeyboard} onPointerDown={event => { keepKeyboard.onPointerDown(event); pressedOpen.current = !!menu.current?.matches(":popover-open"); }} onClick={event => {
            event.stopPropagation();
            const wasOpen = pressedOpen.current;
            pressedOpen.current = false;
            if (wasOpen || menu.current?.matches(":popover-open")) {
                close();
                return;
            }
            if (!menu.current)
                flushSync(() => setBuilt(true));
            const popup = menu.current, anchor = button.current;
            if (!popup || !anchor)
                return;
            (popup as unknown as {
                showPopover(options?: {
                    source?: HTMLElement;
                }): void;
            }).showPopover({ source: anchor });
            positionPanelPopover(popup, anchor, { minWidth: 170 });
            popup.scrollTop = 0;
            setOpen(true);
            if (event.detail === 0)
                popup.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
        }}><Kebab /></button>
    {built && <div ref={menu} id={id} popover="auto" className="row-menu" role="menu" aria-label={`Options for ${name}`} data-no-drag="" {...keepKeyboard} onToggle={() => {
                const shown = !!menu.current?.matches(":popover-open");
                setOpen(shown);
                if (!shown)
                    setBuilt(false);
            }} onClick={event => event.stopPropagation()} onKeyDown={event => moveMenuFocus(event.currentTarget, event)}>
      {actions?.map(action => <button key={action.label} type="button" role="menuitem" className={action.danger ? "danger" : undefined} {...keepKeyboard} onClick={() => { close(); action.onSelect(); }}><MenuIcon d={action.icon}/>{action.label}</button>)}
      {rename && <button type="button" role="menuitem" {...keepKeyboard} onClick={() => pick("rename")}><MenuIcon d={MENU_ICON.rename}/>Rename</button>}
      {remove && <button type="button" role="menuitem" className="danger" {...keepKeyboard} onClick={() => pick("delete")}><MenuIcon d={MENU_ICON.delete}/>{remove.menuLabel ?? "Delete"}</button>}
    </div>}
    {asking === "rename" && rename && <RenameDialog {...rename} name={rename.name ?? name} onClose={() => setAsking(null)}/>}
    {asking === "delete" && remove && <ConfirmDialog {...remove} onClose={() => setAsking(null)}/>}
  </>;
}
