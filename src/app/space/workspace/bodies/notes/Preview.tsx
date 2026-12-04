"use client";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { inline } from "../md.tsx";
import { linesOf, parseLines, stripMarker, type Line } from "./format.ts";
const Box = ({ done }: {
    done: boolean;
}) => (<svg className={`wn-box${done ? " on" : ""}`} viewBox="0 0 16 16" aria-hidden="true">
    <rect x="1.5" y="1.5" width="13" height="13" rx="3.5"/>
    {done && <path d="M4.6 8.3l2.2 2.2 4.6-4.9"/>}
  </svg>);
export function Preview({ text, from, cap, chars, onTick, full = false, outline = false }: {
    text: string;
    from: number;
    cap?: number;
    chars?: number;
    full?: boolean;
    outline?: boolean;
    onTick?: (i: number) => void;
}) {
    const lines = parseLines(text, from);
    const headings = lines.filter(l => l.kind === "heading");
    const refs = useRef(new Map<number, HTMLDivElement>());
    const [expanded, setExpanded] = useState(false);
    const out: ReactNode[] = [];
    let used = 0, checked = 0;
    const budget = full || expanded ? Infinity : cap ?? 12;
    const per = chars ?? 40;
    const hasContent = (k: number) => {
        for (let j = k + 1; j < lines.length; j++) {
            if (lines[j].kind === "heading")
                return false;
            if (lines[j].kind !== "blank" && lines[j].kind !== "rule")
                return true;
        }
        return false;
    };
    let lastBlank = true;
    for (let k = 0; k < lines.length; k++) {
        const l: Line = lines[k];
        if (l.kind === "task" && l.done && !full) {
            checked++;
            if (!expanded)
                continue;
        }
        if (used >= budget)
            continue;
        if (l.kind === "blank") {
            if (full && !lastBlank)
                out.push(<div key={l.i} className="wn-l-gap"/>);
            lastBlank = true;
            continue;
        }
        lastBlank = false;
        if (l.kind === "rule") {
            if (full)
                out.push(<hr key={l.i} className="wn-l-rule"/>);
            continue;
        }
        if (l.kind === "heading") {
            if (!full && !hasContent(k))
                continue;
            used += 1;
            out.push(<div key={l.i} ref={el => {
                    if (el)
                        refs.current.set(l.i, el);
                    else
                        refs.current.delete(l.i);
                }} className={`wn-l wn-l-h wn-l-h${Math.min(l.level, 3)}`}>{inline(l.text)}</div>);
            continue;
        }
        if (l.kind === "code") {
            const code = full || expanded ? l.text : l.text.split("\n").slice(0, Math.max(1, budget - used)).join("\n");
            used += code.split("\n").length;
            out.push(<pre key={l.i} className="wn-l-code" aria-label={l.language ? `${l.language} code` : "Code"}><code>{code}</code></pre>);
            continue;
        }
        if (l.kind === "table") {
            const rows = full ? l.table.rows : l.table.rows.slice(0, Math.max(1, budget - used));
            used += rows.length;
            const more = l.table.rows.length - rows.length;
            out.push(<div key={l.i} className={`wn-l-tblw${full ? " full" : ""}`}>
          <table className="wn-l-tbl"><tbody>{rows.map((r, ri) => (<tr key={ri}>{r.map((c, ci) => (l.table.head && ri === 0 ? <th key={ci}>{inline(c)}</th> : <td key={ci}>{inline(c)}</td>))}</tr>))}</tbody></table>
          {more > 0 && <div className="wn-l-fold">{more} more {more === 1 ? "row" : "rows"}</div>}
        </div>);
            continue;
        }
        const plain = stripMarker(l.text);
        const want = linesOf(plain, l.kind === "para" || l.kind === "quote" ? per : per - 3);
        const n = full ? want : Math.min(budget - used, want, l.kind === "para" || l.kind === "quote" ? Infinity : 3);
        used += n;
        const para = l.kind === "para" || l.kind === "quote";
        const clamp: CSSProperties | undefined = full || (para && n >= want) ? undefined : { WebkitLineClamp: n };
        if (l.kind === "task") {
            const label = plain || "Empty item";
            out.push(<div key={l.i} className={`wn-l wn-l-task${l.done ? " done" : ""}`} data-indent={l.indent || undefined}>
          {onTick
                    ? <button type="button" className="wn-tick" role="checkbox" aria-checked={l.done} aria-label={label} onClick={(e) => { e.stopPropagation(); onTick(l.i); }}><Box done={l.done}/></button>
                    : <span className="wn-tick" role="checkbox" aria-checked={l.done} aria-label={label} aria-disabled="true"><Box done={l.done}/></span>}
          <span className="wn-l-t" style={clamp}>{inline(l.text)}</span>
        </div>);
        }
        else if (l.kind === "bullet") {
            out.push(<div key={l.i} className="wn-l wn-l-li" data-indent={l.indent || undefined}>
          <span className="wn-l-mark" aria-hidden="true">{l.mark}</span><span className="wn-l-t" style={clamp}>{inline(l.text)}</span>
        </div>);
        }
        else if (l.kind === "quote") {
            out.push(<div key={l.i} className="wn-l wn-l-q"><span className="wn-l-t" style={clamp}>{inline(l.text)}</span></div>);
        }
        else {
            out.push(<div key={l.i} className="wn-l wn-l-p"><span className="wn-l-t" style={clamp}>{inline(l.text)}</span></div>);
        }
    }
    if (checked) {
        const total = lines.filter((l) => l.kind === "task").length;
        out.push(<button key="checked" type="button" data-view-control className="wn-l wn-l-fold wn-completed" aria-expanded={expanded} onClick={e => { e.stopPropagation(); setExpanded(v => !v); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>{checked} of {total} checked · {expanded ? "Collapse" : "Show all"}</button>);
    }
    return <>{outline && full && headings.length > 1 && <details className="wn-outline"><summary>On this page</summary><nav aria-label="Note sections">{headings.map(h => <button key={h.i} type="button" data-view-control onClick={e => {
                    const el = refs.current.get(h.i), scroll = el?.closest<HTMLElement>(".wn-ed-read");
                    if (!el || !scroll)
                        return;
                    scroll.scrollTop += el.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 12;
                    e.currentTarget.closest("details")?.removeAttribute("open");
                }}>{h.kind === "heading" ? stripMarker(h.text) : ""}</button>)}</nav></details>}{out}</>;
}
