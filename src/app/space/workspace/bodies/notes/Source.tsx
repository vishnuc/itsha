"use client";
import { useState } from "react";
import { keepKeyboard } from "../../phone-viewport.ts";
import { Btn, IconBtn, SK } from "../studio/Studio.tsx";
import { stripMarker } from "./format.ts";
import "./special.css";
export function sourceUrl(value: string): URL | null {
    try {
        const url = new URL(value.trim());
        return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url : null;
    }
    catch {
        return null;
    }
}
export function clippingSource(body: string) {
    const lines = body.split("\n");
    const section = lines.findIndex(line => /^##\s+Source\s*$/i.test(line));
    let index = -1;
    for (let i = section < 0 ? 0 : section + 1; i < lines.length; i++) {
        if (/^#{1,6}\s/.test(lines[i]))
            break;
        if (/^URL:\s*/i.test(lines[i])) {
            index = i;
            break;
        }
    }
    const raw = index < 0 ? "" : lines[index].replace(/^URL:\s*/i, "").trim();
    const address = /^<([^>]+)>$/.exec(raw)?.[1] ?? /^\[[^\]]*\]\(([^)]+)\)$/.exec(raw)?.[1] ?? raw;
    return { lines, section, index, raw, address, url: sourceUrl(address) };
}
export function clippingPreview(text: string): string {
    const { url } = clippingSource(text.slice(text.indexOf("\n") + 1));
    const excerpt = /(?:^|\n)##[ \t]+Pasted excerpt[ \t]*\n([\s\S]*?)(?=\n##\s|$)/i.exec(text)?.[1].split("\n").map(stripMarker).filter(Boolean).join(" ");
    return [url?.hostname.replace(/^www\./, ""), excerpt?.replace(/\s+/g, " ").slice(0, 140)].filter(Boolean).join(" · ");
}
export function SourceCard({ body, editable, onChange, max }: {
    body: string;
    editable: boolean;
    max: number;
    onChange: (body: string) => void;
}) {
    const source = clippingSource(body);
    const [editing, setEditing] = useState(false), [draft, setDraft] = useState("");
    const [base, setBase] = useState("");
    const [message, setMessage] = useState("");
    const begin = () => { setDraft(source.address); setBase(source.raw); setMessage(""); setEditing(true); };
    const apply = () => {
        if (!editable)
            return;
        const url = sourceUrl(draft);
        if (draft.trim() && !url) {
            setMessage("Enter an http or https address without sign-in details.");
            return;
        }
        if (source.raw !== base) {
            setMessage("The source changed. Close this field and reopen it to use the latest version.");
            return;
        }
        if (!url && source.index < 0) {
            setEditing(false);
            setMessage("");
            return;
        }
        const lines = [...source.lines];
        if (source.index >= 0)
            lines[source.index] = `URL: ${url?.href ?? ""}`;
        else if (source.section >= 0)
            lines.splice(source.section + 1, 0, "", `URL: ${url?.href ?? ""}`);
        else
            lines.unshift("## Source", "", `URL: ${url?.href ?? ""}`, "");
        const next = lines.join("\n");
        if (next.length > max && next.length > body.length) {
            setMessage("This note is too long to add the source. Shorten the note first.");
            return;
        }
        onChange(next);
        setEditing(false);
        setMessage("");
    };
    return <section className="wn-source" aria-label="Clipping source">
    <div className="wn-source-row">
      <span className="wn-source-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a18 18 0 0 0 0 18 18 18 0 0 0 0-18Z"/></svg></span>
      <div className="wn-source-name"><small>Source</small>{source.url
            ? <a href={source.url.href} target="_blank" rel="noopener noreferrer" title={source.url.href} {...keepKeyboard}>{source.url.hostname.replace(/^www\./, "")}</a>
            : <span>{source.raw ? "Check source address" : "No source added"}</span>}</div>
      {source.url && <IconBtn label="Copy source address" icon={SK.doc} {...keepKeyboard} onClick={() => {
                if (!navigator.clipboard?.writeText) {
                    setMessage("Couldn’t copy. Select the source link and copy its address.");
                    return;
                }
                void navigator.clipboard.writeText(source.url!.href).then(() => setMessage("Source address copied."), () => setMessage("Couldn’t copy this address."));
            }}/>}
      {editable && <IconBtn label={editing ? "Close source field" : "Edit source"} icon={editing ? SK.close : SK.adjust} {...keepKeyboard} onClick={() => editing ? setEditing(false) : begin()}/>}
    </div>
    {editing && <div className="wn-source-form" onKeyDown={event => {
                if (event.nativeEvent.isComposing)
                    return;
                if (event.key === "Enter") {
                    event.preventDefault();
                    event.stopPropagation();
                    apply();
                }
                if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    setEditing(false);
                }
            }}>
      <label>Source address<input autoFocus type="url" value={draft} readOnly={!editable} placeholder="https://example.com/article" onChange={event => { setDraft(event.target.value); setMessage(""); }}/></label>
      <Btn disabled={!editable} onClick={apply} {...keepKeyboard}>Apply source</Btn>
    </div>}
    {message && <p role="status">{message}</p>}
  </section>;
}
