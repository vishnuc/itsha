"use client";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { IconBtn, SK } from "../studio/Studio.tsx";
import type { NoteField } from "./field.ts";
export function NoteFind({ root, version, onClose }: {
    root: RefObject<HTMLDivElement | null>;
    version: string;
    onClose: () => void;
}) {
    const [query, setQuery] = useState("");
    const [at, setAt] = useState(-1);
    const [matches, setMatches] = useState<{
        el: HTMLInputElement | NoteField;
        start: number;
        end: number;
    }[]>([]);
    const input = useRef<HTMLInputElement>(null);
    useLayoutEffect(() => { input.current?.focus({ preventScroll: true }); }, []);
    useLayoutEffect(() => {
        const scan = () => {
            const next: typeof matches = [];
            if (query)
                root.current?.querySelectorAll<HTMLInputElement | NoteField>("input.wn-ed-title, .wn-ed-body, .wn-seg, .wn-cell").forEach(el => {
                    const pattern = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu");
                    for (const match of el.value.matchAll(pattern))
                        next.push({ el, start: match.index, end: match.index + match[0].length });
                });
            setMatches(next);
            setAt(-1);
        };
        scan();
        const editor = root.current;
        editor?.addEventListener("note-field-ready", scan);
        return () => editor?.removeEventListener("note-field-ready", scan);
    }, [query, version, root]);
    const go = (direction: number) => {
        if (!matches.length)
            return;
        const index = (at < 0 ? (direction > 0 ? 0 : matches.length - 1) : (at + direction + matches.length) % matches.length);
        const match = matches[index];
        if (!match.el.isConnected)
            return;
        setAt(index);
        match.el.focus({ preventScroll: true });
        match.el.setSelectionRange(match.start, match.end);
        if ("revealNoteSelection" in match.el)
            match.el.revealNoteSelection?.();
        if (match.el instanceof HTMLTextAreaElement && match.el.scrollHeight > match.el.clientHeight) {
            const mirror = document.createElement("div"), ink = getComputedStyle(match.el);
            for (const property of ["font", "line-height", "letter-spacing", "padding", "box-sizing", "word-break", "overflow-wrap", "tab-size"])
                mirror.style.setProperty(property, ink.getPropertyValue(property));
            Object.assign(mirror.style, { position: "fixed", visibility: "hidden", width: `${match.el.clientWidth}px`, whiteSpace: "pre-wrap", pointerEvents: "none" });
            mirror.textContent = match.el.value.slice(0, match.start);
            const marker = document.createElement("span");
            marker.textContent = match.el.value.slice(match.start, match.end) || " ";
            mirror.append(marker);
            document.body.append(mirror);
            const offset = marker.getBoundingClientRect().top - mirror.getBoundingClientRect().top;
            match.el.scrollTop = Math.max(0, offset - match.el.clientHeight / 2);
            mirror.remove();
        }
        const flow = "revealNoteSelection" in match.el ? null : match.el.closest<HTMLElement>(".wn-flow");
        if (flow) {
            const field = match.el.getBoundingClientRect(), frame = flow.getBoundingClientRect();
            if (field.top < frame.top)
                flow.scrollTop -= frame.top - field.top + 8;
            else if (field.bottom > frame.bottom)
                flow.scrollTop += field.bottom - frame.bottom + 8;
        }
        const table = match.el.closest<HTMLElement>(".wn-tbl-scroll");
        if (table) {
            const field = match.el.getBoundingClientRect(), frame = table.getBoundingClientRect();
            if (field.left < frame.left)
                table.scrollLeft -= frame.left - field.left + 8;
            else if (field.right > frame.right)
                table.scrollLeft += field.right - frame.right + 8;
        }
    };
    return <div className="wn-find" role="search" aria-label="Find in note" onKeyDown={e => {
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                onClose();
            }
            if (e.key === "Enter") {
                e.preventDefault();
                go(e.shiftKey ? -1 : 1);
            }
        }}>
    <input ref={input} type="search" aria-label="Find in note" placeholder="Find in note" value={query} onChange={e => setQuery(e.target.value)}/>
    <span role="status">{query ? matches.length ? at < 0 ? `${matches.length} found` : `${at + 1} / ${matches.length}` : "No matches" : ""}</span>
    <IconBtn icon={SK.up} label="Previous match" disabled={!matches.length} onMouseDown={e => e.preventDefault()} onClick={() => go(-1)}/>
    <IconBtn icon={SK.down} label="Next match" disabled={!matches.length} onMouseDown={e => e.preventDefault()} onClick={() => go(1)}/>
    <IconBtn icon={SK.close} label="Close find" onMouseDown={e => e.preventDefault()} onClick={onClose}/>
  </div>;
}
export function LinkPicker({ onInsert }: {
    onInsert: (url: string, label: string) => void;
}) {
    const [url, setUrl] = useState(""), [label, setLabel] = useState("");
    const [error, setError] = useState(false);
    let valid = false, address = "";
    try {
        const parsed = new URL(url.trim());
        valid = ["https:", "http:"].includes(parsed.protocol) && !parsed.username && !parsed.password;
        address = parsed.href;
    }
    catch { }
    return <div className="wn-link-picker" onKeyDown={e => {
            if (e.key === "Enter") {
                e.preventDefault();
                e.currentTarget.querySelector<HTMLButtonElement>("button")?.click();
            }
        }}>
    <label>Address<input type="url" aria-invalid={error || undefined} placeholder="https://example.com" value={url} onChange={e => { setUrl(e.target.value); setError(false); }}/></label>
    <label>Text<input value={label} placeholder="Selected text" onChange={e => setLabel(e.target.value)}/></label>
    {error && <p role="alert">Enter a valid http or https address.</p>}
    <button type="button" className="wn-btn" data-keep={!valid ? "" : undefined} onClick={() => {
            if (!valid) {
                setError(true);
                return;
            }
            onInsert(address, label.trim());
            setUrl("");
            setLabel("");
            setError(false);
        }}>Insert link</button>
  </div>;
}
