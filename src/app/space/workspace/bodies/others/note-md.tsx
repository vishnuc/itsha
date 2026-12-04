"use client";
import { Fragment, type ReactNode } from "react";
import { inline } from "../md.tsx";
const FENCE = /^\s*(```|~~~)/;
const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const QUOTE = /^\s*>\s?(.*)$/;
const ITEM = /^(\s*)([-*+•]|\d+[.)])\s+(.*)$/;
const TASK = /^\[([ xX])\]\s+(.*)$/;
const TABLE_SEP = /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/;
const lead = (l: string) => /^\s*/.exec(l)![0].length;
const cells = (line: string) => {
    let s = line.trim();
    if (s.startsWith("|"))
        s = s.slice(1);
    if (s.endsWith("|"))
        s = s.slice(0, -1);
    return s.split(/(?<!\\)\|/).map(c => c.trim());
};
type Ctx = {
    toggle?: (line: number) => void;
    k: number;
    depth: number;
};
type Src = {
    text: string;
    line: number;
};
function blocks(src: Src[], ctx: Ctx): ReactNode[] {
    if (ctx.depth > 16)
        return [<p key={ctx.k++} data-line={src[0]?.line}>{src.map(l => l.text).join("\n")}</p>];
    const out: ReactNode[] = [], para: Src[] = [];
    const flush = () => {
        if (!para.length)
            return;
        out.push(<p key={ctx.k++} data-line={para[0].line}>{para.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l.text)}</Fragment>)}</p>);
        para.length = 0;
    };
    let i = 0;
    while (i < src.length) {
        const { text, line } = src[i];
        const fence = FENCE.exec(text);
        if (fence) {
            flush();
            const buf: string[] = [];
            i++;
            while (i < src.length && !src[i].text.trim().startsWith(fence[1]))
                buf.push(src[i++].text);
            i++;
            out.push(<pre key={ctx.k++} data-line={line}><code>{buf.join("\n")}</code></pre>);
            continue;
        }
        const h = HEADING.exec(text);
        if (h) {
            flush();
            out.push(<p key={ctx.k++} className={`ot-h ot-h${Math.min(3, h[1].length)}`} data-line={line}>{inline(h[2])}</p>);
            i++;
            continue;
        }
        if (RULE.test(text)) {
            flush();
            out.push(<hr key={ctx.k++} data-line={line}/>);
            i++;
            continue;
        }
        if (QUOTE.test(text)) {
            flush();
            const inner: Src[] = [];
            while (i < src.length && QUOTE.test(src[i].text)) {
                inner.push({ text: QUOTE.exec(src[i].text)![1], line: src[i].line });
                i++;
            }
            out.push(<blockquote key={ctx.k++} data-line={line}>{blocks(inner, { ...ctx, depth: ctx.depth + 1, k: ctx.k++ })}</blockquote>);
            continue;
        }
        if (text.includes("|") && i + 1 < src.length && TABLE_SEP.test(src[i + 1].text) && cells(text).length === cells(src[i + 1].text).length) {
            flush();
            const head = cells(text);
            i += 2;
            const rows: string[][] = [];
            while (i < src.length && src[i].text.includes("|") && src[i].text.trim())
                rows.push(cells(src[i++].text));
            out.push(<div key={ctx.k++} className="ot-table" data-line={line}><table>
        {head.some(c => c) && <thead><tr>{head.map((c, j) => <th key={j}>{inline(c)}</th>)}</tr></thead>}
        <tbody>{rows.map((r, ri) => <tr key={ri}>{head.map((_, j) => <td key={j}>{inline(r[j] ?? "")}</td>)}</tr>)}</tbody>
      </table></div>);
            continue;
        }
        if (ITEM.test(text)) {
            flush();
            const r = list(src, i, ctx);
            out.push(r.node);
            i = r.next;
            continue;
        }
        if (!text.trim()) {
            flush();
            i++;
            continue;
        }
        para.push(src[i]);
        i++;
    }
    flush();
    return out;
}
function list(src: Src[], i: number, ctx: Ctx): {
    node: ReactNode;
    next: number;
} {
    const first = ITEM.exec(src[i].text)!, indent = first[1].length, ordered = /\d/.test(first[2]);
    const items: {
        head: Src;
        body: string;
        sub: Src[];
    }[] = [];
    while (i < src.length) {
        const m = ITEM.exec(src[i].text);
        if (!m || m[1].length !== indent || /\d/.test(m[2]) !== ordered)
            break;
        const it = { head: src[i], body: m[3], sub: [] as Src[] };
        i++;
        while (i < src.length) {
            const l = src[i];
            if (!l.text.trim()) {
                if (i + 1 < src.length && src[i + 1].text.trim() && lead(src[i + 1].text) > indent) {
                    it.sub.push(l);
                    i++;
                    continue;
                }
                break;
            }
            if (lead(l.text) > indent) {
                it.sub.push(l);
                i++;
                continue;
            }
            break;
        }
        items.push(it);
    }
    const lis = items.map((it, j) => {
        const task = TASK.exec(it.body), done = !!task && task[1] !== " ";
        const cut = Math.min(...it.sub.filter(l => l.text.trim()).map(l => lead(l.text)), Infinity);
        const sub = it.sub.map(l => ({ text: Number.isFinite(cut) ? l.text.slice(Math.min(cut, lead(l.text))) : l.text, line: l.line }));
        return <li key={j} className={task ? `ot-task${done ? " done" : ""}` : undefined} data-line={it.head.line}>
      {task ? <>
        <button type="button" className="ot-box" role="checkbox" aria-checked={done} disabled={!ctx.toggle} aria-label={task[2].slice(0, 80)} onClick={e => { e.stopPropagation(); ctx.toggle?.(it.head.line); }}><span aria-hidden="true">{done && <svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>}</span></button>
        <span className="ot-task-text">{inline(task[2])}</span>
      </> : inline(it.body)}
      {sub.some(l => l.text.trim()) && blocks(sub, { ...ctx, depth: ctx.depth + 1, k: ctx.k++ })}
    </li>;
    });
    const start = ordered ? parseInt(first[2], 10) : undefined;
    return { node: ordered ? <ol key={ctx.k++} start={start}>{lis}</ol> : <ul key={ctx.k++}>{lis}</ul>, next: i };
}
export function NoteMarkdown({ text, toggle }: {
    text: string;
    toggle?: (line: number) => void;
}) {
    let body: ReactNode[];
    try {
        body = blocks(text.replace(/\r\n/g, "\n").split("\n").map((t, line) => ({ text: t, line })), { toggle, k: 0, depth: 0 });
    }
    catch {
        body = [<p key="raw" data-line={0}>{text}</p>];
    }
    return <>{body}</>;
}
export function toggleTaskLine(text: string, line: number): string {
    const lines = text.split("\n");
    if (line < 0 || line >= lines.length)
        return text;
    lines[line] = lines[line].replace(/^(\s*(?:>\s?)*\s*(?:[-*+•]|\d+[.)])\s+)\[([ xX])\]/, (_m, pre: string, c: string) => `${pre}${c === " " ? "[x]" : "[ ]"}`);
    return lines.join("\n");
}
export function continueList(text: string, caret: number): {
    from: number;
    to: number;
    insert: string;
} | null {
    const start = text.lastIndexOf("\n", caret - 1) + 1, line = text.slice(start, caret);
    const m = /^(\s*(?:>\s?)*)(\s*)([-*+•]|\d+[.)])(\s+)(\[[ xX]\]\s+)?(.*)$/.exec(line);
    if (!m)
        return null;
    const [, quote, indent, marker, gap, task, rest] = m;
    const end = text.indexOf("\n", caret), after = text.slice(caret, end === -1 ? text.length : end);
    if (!rest.trim() && !after.trim())
        return { from: start, to: caret, insert: quote };
    const num = /^\d+/.exec(marker);
    const nextMarker = num ? `${Number(num[0]) + 1}${marker.slice(num[0].length)}` : marker;
    return { from: caret, to: caret, insert: `\n${quote}${indent}${nextMarker}${gap}${task ? "[ ] " : ""}` };
}
export function sourceIndex(text: string, line: number, within: number): number {
    const lines = text.split("\n");
    let at = 0;
    for (let i = 0; i < Math.min(line, lines.length); i++)
        at += lines[i].length + 1;
    let left = Math.max(0, within);
    for (let i = line; i < lines.length; i++) {
        const marker = /^(\s*(?:>\s?)*\s*(?:(?:[-*+•]|\d+[.)])\s+(?:\[[ xX]\]\s+)?|#{1,6}\s+)?)/.exec(lines[i])![1].length;
        const body = lines[i].length - marker;
        if (left <= body || i === lines.length - 1)
            return Math.min(text.length, at + marker + Math.min(left, body));
        left -= body;
        at += lines[i].length + 1;
    }
    return Math.min(text.length, at);
}
