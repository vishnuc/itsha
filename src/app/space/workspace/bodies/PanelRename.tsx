"use client";
import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import BusyLabel from "../BusyLabel.tsx";
import { WIcon } from "../WIcon.tsx";
import { CHROME } from "../icons.ts";
import { usePanelMaximiseItem } from "../PanelMaximise.tsx";
import { ToolMoreMenu, type ToolMoreItem } from "./ToolMoreMenu.tsx";
import { useFieldErrors } from "../field-errors.tsx";
import { keepKeyboard, focusOnOpen } from "../phone-viewport.ts";
import { useWidget } from "../widget-context.tsx";
import { useIsBoardOwner } from "../space-access.ts";
import { PANEL_TITLE_MAX, cleanPanelTitle } from "../widget-state.ts";
import { ButtonRow } from "./studio/Studio.tsx";
export type RenameSave = (name: string) => Promise<void>;
export type RenameCopy = {
    heading: string;
    field: string;
    max: number;
    allowEmpty?: boolean;
    placeholder?: string;
};
export function RenameDialog({ name, heading, field, max, allowEmpty = false, placeholder, onSave, onClose }: RenameCopy & {
    name: string;
    onSave: RenameSave;
    onClose: () => void;
}) {
    const [draft, setDraft] = useState(name), [busy, setBusy] = useState(false), [error, setError] = useState("");
    const dialog = useRef<HTMLDialogElement>(null), id = useId();
    const check = useFieldErrors({ name: !allowEmpty && !draft.trim() && "Enter a name." });
    useEffect(() => { const el = dialog.current; el?.showModal(); focusOnOpen(el?.querySelector("input")); return () => el?.close(); }, []);
    const close = () => {
        if (!busy)
            onClose();
    };
    return <dialog ref={dialog} className="conversation-confirm rename-list-dialog" aria-labelledby={id} onKeyDown={event => event.stopPropagation()} onCancel={event => { event.preventDefault(); close(); }}>
    <form noValidate onSubmit={async (event) => {
            event.preventDefault();
            if (busy || check.stop())
                return;
            const next = draft.replace(/\s+/g, " ").trim();
            if (next === name.trim()) {
                onClose();
                return;
            }
            setBusy(true);
            setError("");
            try {
                await onSave(next);
                onClose();
            }
            catch (e) {
                setError(e instanceof Error && e.message ? e.message : "Could not connect. Try again.");
                setBusy(false);
            }
        }}>
      <header className="rename-list-head">
        <h3 id={id}>{heading}</h3>
        <button type="button" className="rename-list-close" disabled={busy} aria-label="Close rename dialog" onClick={close}><WIcon d={CHROME.close}/></button>
      </header>
      <label className="rename-list-field" htmlFor={`${id}-name`}>
        <span>{field}</span>
        <input id={`${id}-name`} type="text" autoFocus autoComplete="off" required={!allowEmpty} value={draft} maxLength={max} disabled={busy} placeholder={placeholder} onFocus={event => event.currentTarget.select()} onChange={event => { setDraft(event.target.value); setError(""); }} {...check.field("name", { describedBy: error ? `${id}-error` : undefined })}/>
        {check.message("name")}
      </label>
      {error && <p id={`${id}-error`} role="alert">{error}</p>}
      <ButtonRow align="end" as="footer" className="rename-list-actions">
        <button type="button" className="rename-list-cancel" disabled={busy} onClick={close}>Cancel</button>
        <button type="submit" className="rename-list-save" disabled={busy} {...keepKeyboard}><BusyLabel busy={busy} label="Save" busyLabel="Saving…"/></button>
      </ButtonRow>
    </form>
  </dialog>;
}
export function PanelRename({ label = "Rename", name, disabled, className = "tf-tool", onSave, ...copy }: RenameCopy & {
    label?: string;
    name: string;
    disabled?: boolean;
    className?: string;
    onSave: RenameSave;
}) {
    const [open, setOpen] = useState(false);
    return <>
    <button type="button" className={`${className} panel-rename`} aria-label={label} title={label} disabled={disabled} onClick={() => setOpen(true)}><WIcon d={CHROME.pencil}/></button>
    {open && <RenameDialog {...copy} name={name} onSave={onSave} onClose={() => setOpen(false)}/>}
  </>;
}
export function usePanelTitle(wkey?: string): string | null {
    const widget = useWidget();
    if (!widget || widget.id.startsWith("side:") || (wkey !== undefined && widget.wkey !== wkey))
        return null;
    const title = widget.state.title;
    return title && title.key === widget.wkey ? title.text : null;
}
export type PanelHead = {
    title: string | null;
    rename: ((next: string, usual: string) => void) | null;
};
export const PanelHeadContext = createContext<PanelHead | null>(null);
export const usePanelHead = () => useContext(PanelHeadContext);
export function PanelTitleMore({ name }: {
    name: string;
}) {
    const widget = useWidget(), owner = useIsBoardOwner(), own = usePanelTitle();
    const maximise = usePanelMaximiseItem();
    const [renaming, setRenaming] = useState(false);
    const canRename = !!widget && owner && !widget.id.startsWith("side:");
    const title = own ?? name;
    const items: ToolMoreItem[] = [
        ...(canRename ? [{ label: "Rename panel", icon: CHROME.pencil, onSelect: () => setRenaming(true) }] : []),
        ...(maximise ? [maximise] : [])
    ];
    return <>
    {!!items.length && <ToolMoreMenu title={title} items={items}/>}
    {renaming && canRename && <RenameDialog heading="Rename panel" field="Panel name" max={PANEL_TITLE_MAX} allowEmpty placeholder={name} name={title} onClose={() => setRenaming(false)} onSave={async (next) => {
                if (!widget)
                    return;
                const text = cleanPanelTitle(next);
                widget.update({ title: text && text !== name ? { key: widget.wkey, text } : undefined });
            }}/>}
  </>;
}
export function PanelTitleRename({ wkey, name, className }: {
    wkey?: string;
    name: string;
    className?: string;
}) {
    const widget = useWidget();
    const owner = useIsBoardOwner();
    const own = usePanelTitle(wkey);
    if (!widget || !owner || widget.id.startsWith("side:") || (wkey !== undefined && widget.wkey !== wkey))
        return null;
    return <PanelRename label="Rename panel" heading="Rename panel" field="Panel name" max={PANEL_TITLE_MAX} allowEmpty placeholder={name} name={own ?? name} className={className} onSave={async (next) => {
            const text = cleanPanelTitle(next);
            widget.update({ title: text && text !== name ? { key: widget.wkey, text } : undefined });
        }}/>;
}
