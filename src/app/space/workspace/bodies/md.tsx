"use client";
import { cloneElement, Fragment, isValidElement, memo, useEffect, useState, type ReactNode } from "react";
import { WIcon } from "../WIcon.tsx";
import { CHROME } from "../icons.ts";
import "../../../../local/adapters/unit_87b3236be5ca2bcd.css";
const unescape = (s: string) => s.replace(/\\([\\`*_{}[\]()#+\-.!~|>])/g, "$1");
const escapeable = /[\\`*_{}[\]()#+\-.!~|>]/;
const word = (s: string | undefined) => !!s && /[\p{L}\p{N}_]/u.test(s);
function codeEnd(text: string, from: number, length: number): number {
    for (let at = text.indexOf("`", from); at !== -1; at = text.indexOf("`", at)) {
        let end = at;
        while (text[end] === "`")
            end++;
        if (end - at === length)
            return at;
        at = end;
    }
    return -1;
}
function emphasisEnd(text: string, from: number, mark: string): number {
    const char = mark[0];
    for (let at = from; at < text.length; at++) {
        if (text[at] === "\\") {
            at++;
            continue;
        }
        if (text[at] === "`") {
            let end = at;
            while (text[end] === "`")
                end++;
            const close = codeEnd(text, end, end - at);
            if (close !== -1) {
                at = close + end - at - 1;
                continue;
            }
        }
        if (text[at] !== char)
            continue;
        let end = at;
        while (text[end] === char)
            end++;
        const run = end - at;
        if (run >= mark.length && (mark.length !== 1 || run % 2 === 1)
            && !/\s/.test(text[at - 1] ?? " ") && (char !== "_" || !word(text[end])))
            return end - mark.length;
        at = end - 1;
    }
    return -1;
}
function markdownLink(text: string, at: number): {
    label: string;
    href: string;
    title?: string;
    end: number;
} | null {
    const start = text[at] === "!" ? at + 1 : at;
    if (text[start] !== "[")
        return null;
    let labelEnd = start + 1, depth = 1;
    for (; labelEnd < text.length; labelEnd++) {
        if (text[labelEnd] === "\\") {
            labelEnd++;
            continue;
        }
        if (text[labelEnd] === "[")
            depth++;
        if (text[labelEnd] === "]" && --depth === 0)
            break;
    }
    if (text[labelEnd + 1] !== "(")
        return null;
    let end = labelEnd + 2;
    depth = 1;
    let quote = "";
    for (; end < text.length; end++) {
        const char = text[end];
        if (char === "\\") {
            end++;
            continue;
        }
        if (quote) {
            if (char === quote)
                quote = "";
            continue;
        }
        if ((char === '"' || char === "'") && /\s/.test(text[end - 1])) {
            quote = char;
            continue;
        }
        if (char === "(")
            depth++;
        if (char === ")" && --depth === 0)
            break;
    }
    if (depth !== 0)
        return null;
    const destination = text.slice(labelEnd + 2, end).trim();
    const match = /^(?:<([^<>\s]+)>|([^\s]+?))(?:\s+["'](.*)["'])?$/.exec(destination);
    const href = match && unescape(match[1] ?? match[2]);
    if (!href || !/^https?:\/\//i.test(href) || /[\s\u0000-\u001f\u007f]/.test(href))
        return null;
    return { label: text.slice(start + 1, labelEnd), href, title: match?.[3], end: end + 1 };
}
export function inline(text: string): ReactNode[] {
    return inlineNodes(text, 0, true);
}
function inlineNodes(text: string, depth: number, links: boolean): ReactNode[] {
    if (depth > 16)
        return [unescape(text)];
    const out: ReactNode[] = [];
    let at = 0, plain = "", k = 0;
    const flush = () => {
        if (plain) {
            out.push(plain);
            plain = "";
        }
    };
    while (at < text.length) {
        const char = text[at];
        if (char === "\\" && escapeable.test(text[at + 1] ?? "")) {
            plain += text[at + 1];
            at += 2;
            continue;
        }
        if (char === "`") {
            let end = at;
            while (text[end] === "`")
                end++;
            const close = codeEnd(text, end, end - at);
            if (close !== -1) {
                flush();
                let code = text.slice(end, close).replace(/\n/g, " ");
                if (code.startsWith(" ") && code.endsWith(" ") && code.trim())
                    code = code.slice(1, -1);
                out.push(<code key={k++}>{code}</code>);
                at = close + end - at;
                continue;
            }
            plain += text.slice(at, end);
            at = end;
            continue;
        }
        const link = links && (char === "[" || (char === "!" && text[at + 1] === "[")) ? markdownLink(text, at) : null;
        if (link) {
            flush();
            out.push(<a key={k++} href={link.href} title={link.title} target="_blank" rel="noopener noreferrer">{inlineNodes(link.label || link.href, depth + 1, false)}</a>);
            at = link.end;
            continue;
        }
        const angleUrl = links && char === "<" ? /^<(https?:\/\/[^<>\s\u0000-\u001f\u007f]+)>/i.exec(text.slice(at)) : null;
        const bareUrl = links && !word(text[at - 1]) && (char === "h" || char === "H") ? /^https?:\/\/[^\s<>\[\]`\u0000-\u001f\u007f]+/i.exec(text.slice(at)) : null;
        if (angleUrl || bareUrl) {
            let url = angleUrl ? angleUrl[1] : bareUrl![0].replace(/[.,;:!?*_~]+$/, "");
            if (!angleUrl) {
                let balance = 0;
                for (const c of url) {
                    if (c === "(")
                        balance++;
                    else if (c === ")")
                        balance--;
                }
                while (balance < 0 && url.endsWith(")")) {
                    url = url.slice(0, -1);
                    balance++;
                }
                url = url.replace(/[.,;:!?]+$/, "");
            }
            flush();
            out.push(<a key={k++} href={url} target="_blank" rel="noopener noreferrer">{url}</a>);
            at += angleUrl ? angleUrl[0].length : url.length;
            continue;
        }
        if (char === "*" || char === "_" || char === "~") {
            let end = at;
            while (text[end] === char)
                end++;
            const length = Math.min(end - at, char === "~" ? 2 : 3);
            const mark = char.repeat(length);
            if ((char !== "~" || length === 2) && !/\s/.test(text[at + length] ?? " ") && (char !== "_" || !word(text[at - 1]))) {
                const close = emphasisEnd(text, at + length, mark);
                if (close > at + length) {
                    flush();
                    const inner = inlineNodes(text.slice(at + length, close), depth + 1, links);
                    out.push(char === "~" ? <s key={k++}>{inner}</s> : length === 3 ? <strong key={k++}><em>{inner}</em></strong> : length === 2 ? <strong key={k++}>{inner}</strong> : <em key={k++}>{inner}</em>);
                    at = close + length;
                    continue;
                }
            }
            plain += text.slice(at, end);
            at = end;
            continue;
        }
        plain += char;
        at++;
    }
    flush();
    return out;
}
const FENCE = /^[ \t]*(`{3,}|~{3,})[ \t]*([^\r\n]*)$/;
const CLOSE_FENCE = /^[ \t]*(`{3,}|~{3,})[ \t]*$/;
const HEADING = /^(#{1,6})[ \t]+(.*)$/;
const RULE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const QUOTE = /^\s*>\s?(.*)$/;
const ITEM = /^([ \t]*)([-*+•]|\d{1,9}[.)])([ \t]+)(.*)$/;
const TASK = /^\[([ xX])\]\s+(.*)$/;
const TABLE_SEP = /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/;
const leading = (l: string) => /^\s*/.exec(l)![0].length;
const cells = (line: string): string[] => {
    const s = line.trim(), result: string[] = [];
    let start = s.startsWith("|") ? 1 : 0;
    for (let at = start; at < s.length; at++) {
        if (s[at] === "\\") {
            at++;
            continue;
        }
        if (s[at] === "`") {
            let end = at;
            while (s[end] === "`")
                end++;
            const close = codeEnd(s, end, end - at);
            if (close !== -1) {
                at = close + end - at - 1;
                continue;
            }
        }
        if (s[at] === "|") {
            result.push(s.slice(start, at).trim());
            start = at + 1;
        }
    }
    if (start < s.length || !s.endsWith("|"))
        result.push(s.slice(start).trim());
    return result;
};
const align = (sep: string): ("left" | "center" | "right" | undefined)[] => cells(sep).map((c) => (c.startsWith(":") && c.endsWith(":") ? "center" : c.endsWith(":") ? "right" : c.startsWith(":") ? "left" : undefined));
type Opts = {
    local_31e06f7d89fe: boolean;
};
type Family = {
    comment: string;
    keywords: Set<string>;
    caseless?: boolean;
};
const words = (s: string) => new Set(s.split(" "));
const C_LIKE = "if else for while do switch case break continue return function const let var new class extends implements interface type enum import export from default async await try catch finally throw typeof instanceof in of this super null undefined true false void static public private protected readonly abstract yield delete as is fn mut pub impl struct trait use mod match loop where self Self crate func go defer chan map package range struct select val fun when object override open lateinit init guard let var nil throws inout extension protocol int long short float double char bool boolean string byte unsigned signed sizeof namespace template typename using include define auto final virtual";
const SCRIPT = "def class return if elif else for while in not and or is None True False import from as with try except finally raise lambda yield pass break continue global nonlocal async await assert del print self end do then fi esac case function local export echo begin rescue ensure module require unless until nil true false";
const FAMILIES: Record<string, Family> = {
    c: { comment: "//|/\\*[\\s\\S]*?\\*/", keywords: words(C_LIKE) },
    script: { comment: "#", keywords: words(SCRIPT) },
    sql: { comment: "--", keywords: words("select from where insert into values update set delete create table alter drop index join left right inner outer on group by order having limit offset as and or not null is in exists distinct union all primary key foreign references default case when then else end begin commit rollback with returning count sum avg min max like between"), caseless: true },
    json: { comment: "", keywords: words("true false null") },
    css: { comment: "/\\*[\\s\\S]*?\\*/", keywords: words("important media import from to") },
};
const LANG_FAMILY: Record<string, string> = Object.fromEntries([
    ...["js", "javascript", "jsx", "ts", "typescript", "tsx", "mjs", "cjs", "java", "c", "h", "cpp", "c++", "cc", "cs", "csharp", "go", "golang", "rust", "rs", "swift", "kotlin", "kt", "php", "dart", "scala", "groovy", "objc", "objective-c"].map((l) => [l, "c"]),
    ...["python", "py", "ruby", "rb", "sh", "bash", "shell", "zsh", "console", "yaml", "yml", "toml", "r", "perl", "pl", "dockerfile", "makefile", "ini", "conf"].map((l) => [l, "script"]),
    ["sql", "sql"], ["postgres", "sql"], ["postgresql", "sql"], ["mysql", "sql"], ["sqlite", "sql"],
    ["json", "json"], ["jsonc", "c"], ["css", "css"], ["scss", "css"], ["less", "css"]
]);
const patterns = new Map<string, RegExp>();
function highlight(code: string, lang: string): ReactNode[] | null {
    const name = LANG_FAMILY[lang.toLowerCase()];
    if (!name || code.length > 40000)
        return null;
    const f = FAMILIES[name];
    let re = patterns.get(name);
    if (!re) {
        const comment = f.comment === "#" ? "#[^\\n]*" : f.comment === "--" ? "--[^\\n]*" : f.comment.replace("//", "//[^\\n]*");
        re = new RegExp(`${comment ? `(${comment})` : "((?!))"}|("(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*'|\`(?:\\\\.|[^\`\\\\])*\`)|(\\b(?:0x[\\da-fA-F]+|\\d[\\d_]*(?:\\.\\d+)?(?:e[+-]?\\d+)?)\\b)|([A-Za-z_$][\\w$]*)`, "g");
        patterns.set(name, re);
    }
    const out: ReactNode[] = [];
    let last = 0, k = 0, plain = "";
    const push = (cls: string, text: string) => {
        if (plain) {
            out.push(plain);
            plain = "";
        }
        out.push(<span key={k++} className={cls}>{text}</span>);
    };
    re.lastIndex = 0;
    for (let m = re.exec(code); m; m = re.exec(code)) {
        if (m[0] === "") {
            re.lastIndex++;
            continue;
        }
        plain += code.slice(last, m.index);
        last = m.index + m[0].length;
        if (m[1])
            push("tok-c", m[1]);
        else if (m[2])
            push("tok-s", m[2]);
        else if (m[3])
            push("tok-n", m[3]);
        else if (m[4] && f.keywords.has(f.caseless ? m[4].toLowerCase() : m[4]))
            push("tok-k", m[4]);
        else
            plain += m[0];
    }
    plain += code.slice(last);
    if (plain)
        out.push(plain);
    return out;
}
function CodeBlock({ lang, code }: {
    lang: string;
    code: string;
}) {
    const [copied, setCopied] = useState<"" | "ok" | "failed">("");
    useEffect(() => {
        if (!copied)
            return;
        const t = setTimeout(() => setCopied(""), 2000);
        return () => clearTimeout(t);
    }, [copied]);
    const label = copied === "ok" ? "Code copied" : copied === "failed" ? "Could not copy. Select the code instead." : "Copy code";
    return (<div className="md-code">
      <div className="md-code-head">
        <span>{lang || "code"}</span>
        <button type="button" className="md-copy" aria-label={label} title={label} onClick={() => {
            if (!navigator.clipboard?.writeText) {
                setCopied("failed");
                return;
            }
            void navigator.clipboard.writeText(code).then(() => setCopied("ok"), () => setCopied("failed"));
        }}>
          <WIcon d={copied === "ok" ? CHROME.check : CHROME.copy}/>
          <span>{copied === "ok" ? "Copied" : copied === "failed" ? "Copy failed" : "Copy"}</span>
        </button>
      </div>
      <pre><code>{highlight(code, lang) ?? code}</code></pre>
    </div>);
}
function blocks(lines: string[], opts: Opts, tight = false): ReactNode[] {
    const out: ReactNode[] = [];
    const para: string[] = [];
    let i = 0, k = 0;
    const flush = () => {
        if (!para.length)
            return;
        const content = para.map((l, j) => <Fragment key={j}>{j > 0 && <br />}{inline(l)}</Fragment>);
        out.push(tight ? <Fragment key={k++}>{content}</Fragment> : <p key={k++}>{content}</p>);
        para.length = 0;
    };
    while (i < lines.length) {
        const line = lines[i];
        const fence = FENCE.exec(line);
        if (fence && (fence[1][0] !== "`" || !fence[2].includes("`"))) {
            flush();
            const buf: string[] = [];
            i++;
            while (i < lines.length) {
                const close = CLOSE_FENCE.exec(lines[i]);
                if (close && close[1][0] === fence[1][0] && close[1].length >= fence[1].length) {
                    i++;
                    break;
                }
                buf.push(lines[i++]);
            }
            const lang = /^[\w#+.-]+/.exec(fence[2])?.[0] ?? "";
            out.push(opts.local_31e06f7d89fe ? <CodeBlock key={k++} lang={lang} code={buf.join("\n")}/> : <pre key={k++}><code>{buf.join("\n")}</code></pre>);
            continue;
        }
        const h = HEADING.exec(line);
        if (h) {
            flush();
            out.push(<strong key={k++} className={`md-h md-h${h[1].length}`} role={opts.local_31e06f7d89fe ? "heading" : undefined} aria-level={opts.local_31e06f7d89fe ? h[1].length : undefined}>{inline(h[2].replace(/[ \t]+#+[ \t]*$/, "").trim())}</strong>);
            i++;
            continue;
        }
        if (RULE.test(line)) {
            flush();
            out.push(<hr key={k++}/>);
            i++;
            continue;
        }
        if (QUOTE.test(line)) {
            flush();
            const inner: string[] = [];
            while (i < lines.length && QUOTE.test(lines[i]))
                inner.push(QUOTE.exec(lines[i++])![1]);
            out.push(<blockquote key={k++}>{blocks(inner, opts)}</blockquote>);
            continue;
        }
        if (line.includes("|") && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1]) && cells(line).length === cells(lines[i + 1]).length
            && (cells(line).length > 1 || /^\s*\|.*\|\s*$/.test(line))) {
            flush();
            const head = cells(line).map((c) => c.replace(/\u200B/g, ""));
            const showHead = head.some((c) => c.trim());
            const al = align(lines[i + 1]);
            i += 2;
            const body: string[][] = [];
            while (i < lines.length && lines[i].includes("|") && lines[i].trim() && !FENCE.test(lines[i]) && !HEADING.test(lines[i]) && !ITEM.test(lines[i]))
                body.push(cells(lines[i++]));
            const table = (<table key={opts.local_31e06f7d89fe ? undefined : k++}>
          {showHead && <thead><tr>{head.map((c, j) => <th key={j} scope="col" style={al[j] ? { textAlign: al[j] } : undefined}>{inline(c)}</th>)}</tr></thead>}
          {body.length > 0 && <tbody>{body.map((r, ri) => <tr key={ri}>{head.map((_, j) => <td key={j} style={al[j] ? { textAlign: al[j] } : undefined}>{inline(r[j] ?? "")}</td>)}</tr>)}</tbody>}
        </table>);
            out.push(opts.local_31e06f7d89fe ? <div key={k++} className="md-table-scroll" role="region" aria-label="Response table" tabIndex={0}>{table}</div> : table);
            continue;
        }
        if (ITEM.test(line)) {
            flush();
            const { node, next } = list(lines, i, k++, opts);
            out.push(node);
            i = next;
            continue;
        }
        if (!line.trim()) {
            flush();
            i++;
            continue;
        }
        para.push(line);
        i++;
    }
    flush();
    return out;
}
function list(lines: string[], i: number, key: number, opts: Opts): {
    node: ReactNode;
    next: number;
} {
    const first = ITEM.exec(lines[i])!;
    const indent = first[1].length;
    const ordered = /\d/.test(first[2]);
    const start = ordered ? parseInt(first[2], 10) : 1;
    const items: {
        lines: string[];
        task: RegExpExecArray | null;
    }[] = [];
    let loose = false;
    while (i < lines.length) {
        const m = ITEM.exec(lines[i]);
        if (!m || RULE.test(lines[i]) || m[1].length !== indent || /\d/.test(m[2]) !== ordered)
            break;
        const task = TASK.exec(m[4]);
        const it = { lines: [task ? task[2] : m[4]], task };
        const contentIndent = m[1].length + m[2].length + m[3].length;
        i++;
        while (i < lines.length) {
            const l = lines[i];
            if (!l.trim()) {
                let next = i + 1;
                while (next < lines.length && !lines[next].trim())
                    next++;
                const sibling = next < lines.length ? ITEM.exec(lines[next]) : null;
                if (sibling && sibling[1].length === indent && /\d/.test(sibling[2]) === ordered && !RULE.test(lines[next])) {
                    loose = true;
                    i = next;
                    break;
                }
                if (next < lines.length && leading(lines[next]) > indent) {
                    loose = true;
                    it.lines.push("");
                    i = next;
                    continue;
                }
                break;
            }
            if (leading(l) > indent) {
                it.lines.push(l.slice(Math.min(contentIndent, leading(l))));
                i++;
                continue;
            }
            if (ITEM.test(l) || FENCE.test(l) || HEADING.test(l) || RULE.test(l) || QUOTE.test(l))
                break;
            it.lines.push(l);
            i++;
        }
        items.push(it);
    }
    const li = (it: typeof items[number], j: number) => {
        const content = blocks(it.lines, opts, !loose);
        if (it.task) {
            const checked = it.task[1] !== " ";
            const box = <span key="task-state" className={`md-box${checked ? " on" : ""}`} role="img" aria-label={checked ? "Completed task" : "Incomplete task"}>{opts.local_31e06f7d89fe ? (checked ? <WIcon d={CHROME.check}/> : null) : checked ? "☑" : "☐"}</span>;
            const firstContent = content[0];
            if (isValidElement<{
                children?: ReactNode;
            }>(firstContent) && (firstContent.type === "p" || firstContent.type === Fragment)) {
                content[0] = cloneElement(firstContent, undefined, box, firstContent.props.children);
            }
            else
                content.unshift(box);
        }
        return (<li key={j} className={it.task ? "md-task" : undefined}>{content}</li>);
    };
    const className = loose ? "md-list-loose" : undefined;
    const node = ordered ? <ol key={key} start={start} className={className}>{items.map(li)}</ol> : <ul key={key} className={className}>{items.map(li)}</ul>;
    return { node, next: i };
}
function render(text: string, opts: Opts): ReactNode[] {
    try {
        return blocks(text.replace(/\r\n/g, "\n").split("\n"), opts);
    }
    catch {
        return [<p key="raw">{text}</p>];
    }
}
export function linkify(text: string): ReactNode[] {
    const out: ReactNode[] = [];
    const re = /https?:\/\/[^\s<>\[\]`\u0000-\u001f\u007f]+/gi;
    let last = 0, k = 0;
    for (let m = re.exec(text); m; m = re.exec(text)) {
        if (m.index > 0 && /[\p{L}\p{N}_]/u.test(text[m.index - 1]))
            continue;
        let url = m[0].replace(/[.,;:!?*_~'"]+$/, "");
        let balance = 0;
        for (const c of url) {
            if (c === "(")
                balance++;
            else if (c === ")")
                balance--;
        }
        while (balance < 0 && url.endsWith(")")) {
            url = url.slice(0, -1);
            balance++;
        }
        if (m.index > last)
            out.push(text.slice(last, m.index));
        out.push(<a key={k++} href={url} target="_blank" rel="noopener noreferrer">{url}</a>);
        last = m.index + url.length;
        re.lastIndex = last;
    }
    if (last < text.length)
        out.push(text.slice(last));
    return out;
}
export function settleStreaming(text: string): string {
    const cut = text.lastIndexOf("\n");
    const head = text.slice(0, cut + 1);
    let tail = text.slice(cut + 1);
    if (((head.match(/^[ \t]*(```|~~~)/gm) ?? []).length) % 2 === 1)
        return text;
    tail = tail.replace(/!?\[([^\]\n]*)\]\([^)\s]*$/, "$1").replace(/!?\[([^\]\n]*)$/, "$1");
    const drop = (mark: string) => { const at = tail.lastIndexOf(mark); tail = tail.slice(0, at) + tail.slice(at + mark.length); };
    for (const mark of ["**", "__", "~~"])
        if (tail.split(mark).length % 2 === 0)
            drop(mark);
    if ((tail.match(/`/g) ?? []).length % 2 === 1)
        drop("`");
    return head + tail;
}
export const Md = memo(function Md({ text, local_31e06f7d89fe = false }: {
    text: string;
    local_31e06f7d89fe?: boolean;
}) {
    const content = render(text, { local_31e06f7d89fe });
    return local_31e06f7d89fe ? null : <>{content}</>;
});
