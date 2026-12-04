"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ButtonRow } from "./studio/Studio.tsx";
export default function ConfirmAction({ label, description, onConfirm, onOpenChange, disabled, className = "tf-no", children }: {
    label: string;
    description: string;
    onConfirm: () => Promise<boolean>;
    disabled?: boolean;
    onOpenChange?: (open: boolean) => void;
    className?: string;
    children?: ReactNode;
}) {
    const [open, setOpen] = useState(false);
    const changeOpen = (next: boolean) => { onOpenChange?.(next); setOpen(next); };
    return <>
    <button type="button" className={className} aria-label={label} title={label} disabled={disabled} onClick={() => changeOpen(true)}>{children ?? label}</button>
    {open && <ConfirmDialog label={label} description={description} onConfirm={onConfirm} onClose={() => changeOpen(false)}/>}
  </>;
}
export function ConfirmDialog({ label, description, onConfirm, onClose, tone = "danger", modal = true }: {
    label: string;
    description: string;
    onConfirm: () => Promise<boolean>;
    onClose: () => void;
    tone?: "danger" | "primary";
    modal?: boolean;
}) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const dialog = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    useEffect(() => {
        const el = dialog.current;
        if (!el)
            return;
        if (modal)
            el.showModal();
        else
            el.show();
        return () => el.close();
    }, [modal]);
    async function confirm() {
        if (busy)
            return;
        setBusy(true);
        setError("");
        try {
            if (await onConfirm())
                onClose();
            else
                setError("This did not complete. Please try again.");
        }
        catch {
            setError("Could not connect. Please try again.");
        }
        finally {
            setBusy(false);
        }
    }
    return <>{!modal && <div className="conversation-confirm-scrim" aria-hidden="true"/>}
  <dialog ref={dialog} className={`conversation-confirm${modal ? "" : " conversation-confirm-inline"}`} aria-labelledby={titleId} aria-modal={modal ? undefined : true} aria-describedby={`${titleId}-description`} onKeyDown={event => {
            event.stopPropagation();
            if (!modal && event.key === "Escape") {
                event.preventDefault();
                if (!busy)
                    onClose();
            }
        }} onCancel={event => {
            event.preventDefault();
            if (!busy)
                onClose();
        }}>
    <h3 id={titleId}>{label}?</h3>
    <p id={`${titleId}-description`}>{description}</p>
    {error && <p role="alert">{error}</p>}
    <ButtonRow align="end"><button type="button" autoFocus disabled={busy} onClick={onClose}>Cancel</button>
      <button type="button" className={tone === "primary" ? "conversation-primary" : "conversation-danger"} disabled={busy} onClick={() => void confirm()}>{busy ? "Working…" : label}</button></ButtonRow>
  </dialog></>;
}
