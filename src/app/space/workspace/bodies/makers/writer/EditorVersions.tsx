"use client";
import { useRef, useState } from "react";
import { EditorialField as MakerField } from "./EditorialField.tsx";
import { keepKeyboard, keepKeyboardSurface } from "../../../phone-viewport.ts";
import { versionData, type Versioned } from "./versions.ts";
import { Btn, IconBtn, SK } from "../../studio/Studio.tsx";
import "./writing.css";
export function EditorVersions<T extends Versioned>({ doc, read, set, limit, notify, disabled = false }: {
    doc: T;
    read: (value: unknown) => T;
    set: (value: T, wait?: number) => boolean;
    limit: number;
    notify: (message: string, undo?: () => void) => void;
    disabled?: boolean;
}) {
    const [label, setLabel] = useState("");
    const live = useRef(doc);
    live.current = doc;
    const recovery = (before: T, after: T) => () => {
        if (JSON.stringify(live.current) === JSON.stringify(after))
            set(before, 0);
        else
            notify("Newer edits are kept. Restore the version again if needed.");
    };
    const versions = doc.versions ?? [];
    function save() {
        const data = versionData(doc);
        if (versions.some(v => v.data === data)) {
            notify("This version is already saved.");
            return;
        }
        if (versions.length >= 5) {
            notify("Remove a version before saving another. You can keep five.");
            return;
        }
        const next = { ...doc, versions: [{ id: crypto.randomUUID(), date: new Date().toISOString(), label: label.trim() || "Saved version", data }, ...versions] };
        if (JSON.stringify(next).length > limit) {
            notify("There is no room for this version. Export your work or remove an older version first.");
            return;
        }
        if (set(next, 0)) {
            setLabel("");
            notify("Version saved.");
        }
    }
    function restore(data: string) {
        const before = doc, content = JSON.parse(data) as Record<string, unknown>;
        delete content.versions;
        const next = read({ ...content, versions });
        if (JSON.stringify(next).length > limit) {
            notify("This version will not fit with the current history. Remove another version first.");
            return;
        }
        if (set(next, 0))
            notify("Version restored.", recovery(before, next));
    }
    return <details className="b09-options b09-versions b09-card" {...keepKeyboardSurface}>
    <summary {...keepKeyboard}><span className="b09-summary-title">Versions</span><span className="b09-summary-meta">{versions.length ? `${versions.length} saved` : "None yet"}</span></summary>
    <div className="b09-version-content">
      <div className="b09-version-form">
        <MakerField hideLabel label="Version name (optional)" value={label} maxLength={80} onChange={setLabel} disabled={disabled} placeholder="Version name (optional)"/>
        <Btn {...keepKeyboard} disabled={disabled} onClick={save}>Save version</Btn>
      </div>
      <p className="b09-hint b09-version-help">Save before big edits. Versions share document storage and permissions.</p>
      {versions.length ? <ul className="b09-version-list" aria-label="Saved versions">
        {versions.map(v => <li className="b09-version" key={v.id}>
          <div className="b09-version-info"><strong>{v.label}</strong><time dateTime={v.date}>{new Date(v.date).toLocaleString()}</time></div>
          <div className="b09-version-actions">
            <Btn {...keepKeyboard} aria-label={`Restore ${v.label}`} disabled={disabled} onClick={() => restore(v.data)}>Restore</Btn>
            <IconBtn {...keepKeyboard} icon={SK.trash} label={`Remove ${v.label}`} disabled={disabled} onClick={() => {
                    const before = doc;
                    const next = { ...doc, versions: versions.filter(item => item.id !== v.id) };
                    if (set(next, 0))
                        notify("Version removed.", recovery(before, next));
                }}/>
          </div>
        </li>)}
      </ul> : <p className="b09-hint b09-version-empty">No saved versions yet.</p>}
    </div>
  </details>;
}
