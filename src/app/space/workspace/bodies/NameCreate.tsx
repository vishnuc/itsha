"use client";
import { useEffect, useId, useRef, useState, type InputHTMLAttributes, type ReactNode, type RefAttributes } from "react";
import { AppArt } from "../AppArt.tsx";
import { WIcon } from "../WIcon.tsx";
import { focusOnOpen, keepKeyboard } from "../phone-viewport.ts";
import { cleanPanelTitle, PANEL_TITLE_MAX } from "../widget-state.ts";
import { ToolFrame } from "./ToolFrame.tsx";
import { ButtonRow } from "./studio/Studio.tsx";
import { useLeaveGuard } from "./create-guard.tsx";
export function CreateIntro({ art, icon, heading, description }: {
    art?: string;
    icon?: string;
    heading: string;
    description?: string;
}) {
    return <div className="todo-create-intro"><span className="todo-create-icon">{art ? <AppArt id={art}/> : <WIcon d={icon}/>}</span><div><h2>{heading}</h2>{description && <p>{description}</p>}</div></div>;
}
export function CreateNameField({ id, label = "Name", input, children }: {
    id: string;
    label?: string;
    input: InputHTMLAttributes<HTMLInputElement> & RefAttributes<HTMLInputElement>;
    children?: ReactNode;
}) {
    return <><label htmlFor={id}>{label}</label><input id={id} className="tf-in" {...input}/>{children}</>;
}
export default function NameCreate({ name, art, icon, backLabel = "Apps", onCreate, onCancel }: {
    name: string;
    art?: string;
    icon?: string;
    backLabel?: string;
    onCreate: (name: string) => void | Promise<void>;
    onCancel: () => void;
}) {
    const [draft, setDraft] = useState(name), [busy, setBusy] = useState(false), [error, setError] = useState("");
    const input = useRef<HTMLInputElement>(null), lock = useRef(false), id = useId();
    useEffect(() => { focusOnOpen(input.current); }, []);
    const guard = useLeaveGuard(draft !== name, onCancel, `this new ${name}`);
    const cancel = () => {
        if (!lock.current)
            guard.request();
    };
    return <ToolFrame kind="embed" toolId={null} title={`New ${name}`} hideParent creation onBack={cancel} backLabel={backLabel}>
    <form className="todo-create" aria-label={`New ${name}`} aria-busy={busy} onKeyDown={event => {
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                cancel();
            }
        }} onSubmit={async (event) => {
            event.preventDefault();
            if (lock.current || guard.asking)
                return;
            lock.current = true;
            setBusy(true);
            setError("");
            try {
                await onCreate(cleanPanelTitle(draft) || name);
            }
            catch (e) {
                setError(e instanceof Error ? e.message : "Could not create this app. Try again.");
            }
            finally {
                lock.current = false;
                setBusy(false);
            }
        }}>
      <div className="todo-create-scroll"><div className="todo-create-body">
        <CreateIntro art={art} icon={icon} heading={`New ${name}`}/>
        <fieldset className="todo-create-fields" disabled={busy}>
          <CreateNameField id={id} input={{ ref: input, value: draft, maxLength: PANEL_TITLE_MAX, autoComplete: "off",
            onFocus: event => event.currentTarget.select(), onChange: event => setDraft(event.target.value) }}/>
        </fieldset>
        {error && <p className="todo-create-error" role="alert">{error}</p>}
      </div></div>
      {guard.bar ?? <ButtonRow align="end" key="actions" className="todo-create-actions">
        <button type="button" className="tf-no" disabled={busy} onClick={cancel}>Cancel</button>
        <button type="submit" className="tf-go" disabled={busy} {...keepKeyboard}>{busy ? "Creating…" : "Create"}</button>
      </ButtonRow>}
    </form>
  </ToolFrame>;
}
