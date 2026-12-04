import { paragraph, safeImage, safeLink, type Block, type Local_58f2a647b436, type Inline } from "./model.ts";
const escape = (s: string) => s.replace(/([\\`*_{}\[\]()#+.!|>~-])/g, "\\$1");
function readInline(s: string, depth = 0): Inline[] {
    if (depth > 8)
        return [{ text: s }];
    const out: Inline[] = [], token = /\\([\\`*_{}\[\]()#+.!|>~-])|!\[([^\]]*)\]\(([^\s)]+)\)|\[([^\]]+)\]\(([^\s)]+)\)|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*]+)\*|_([^_]+)_|`([^`]+)`|<u>([\s\S]*?)<\/u>|\*\*\*([^*]+)\*\*\*|___([^_]+)___/g;
    let offset = 0;
    for (const m of s.matchAll(token)) {
        if (m.index! > offset)
            out.push({ text: s.slice(offset, m.index) });
        if (m[1])
            out.push({ text: m[1] });
        else if (m[2] !== undefined)
            out.push(...(safeImage(m[3]) ? [{ image: m[3], alt: m[2] }] : [{ text: m[2] }]));
        else if (m[4])
            out.push(...readInline(m[4], depth + 1).map(r => "text" in r ? { ...r, href: safeLink(m[5]) } : r));
        else if (m[6] || m[7])
            out.push(...readInline(m[6] ?? m[7], depth + 1).map(r => "text" in r ? { ...r, bold: true } : r));
        else if (m[8] || m[9])
            out.push(...readInline(m[8] ?? m[9], depth + 1).map(r => "text" in r ? { ...r, italic: true } : r));
        else if (m[10])
            out.push({ text: m[10] });
        else if (m[11] !== undefined)
            out.push(...readInline(m[11], depth + 1).map(r => "text" in r ? { ...r, underline: true } : r));
        else
            out.push(...readInline(m[12] ?? m[13], depth + 1).map(r => "text" in r ? { ...r, bold: true, italic: true } : r));
        offset = m.index! + m[0].length;
    }
    if (offset < s.length)
        out.push({ text: s.slice(offset) });
    return out;
}
const cells = (s: string) => s.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, "|"));
export function readMarkdown(source: string): Local_58f2a647b436 {
    const lines = source.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n").split("\n"), blocks: Block[] = [];
    if (lines.length > 200000)
        throw new Error("This Markdown file exceeds 200,000 lines.");
    let current: string[] = [];
    const flush = () => {
        if (current.length)
            blocks.push({ kind: "paragraph", runs: readInline(current.join("\n")) });
        current = [];
    };
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i], h = /^(#{1,6})\s+(.*)/.exec(line), list = /^(\s*)([-+*]|\d+[.)])\s+(.*)/.exec(line);
        if (/^\s*(```|~~~)/.test(line)) {
            flush();
            const fence = line.trim().slice(0, 3), code: string[] = [];
            while (++i < lines.length && !lines[i].trim().startsWith(fence))
                code.push(lines[i]);
            blocks.push(paragraph(code.join("\n")));
        }
        else if (h) {
            flush();
            blocks.push({ kind: "paragraph", heading: Math.min(3, h[1].length) as 1 | 2 | 3, runs: readInline(h[2].replace(/\s+#+$/, "")) });
        }
        else if (list) {
            flush();
            const ordered = /^\d/.test(list[2]), previous = blocks.at(-1);
            blocks.push({ kind: "paragraph", runs: readInline(list[3]), list: { ordered, level: Math.min(8, Math.floor(list[1].replace(/\t/g, "    ").length / 2)), ...(ordered && (previous?.kind !== "paragraph" || !previous.list || previous.list.ordered !== ordered) ? { start: parseInt(list[2]) } : {}) } });
        }
        else if (line.includes("|") && i + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1])) {
            flush();
            const table = [cells(line)];
            i++;
            while (i + 1 < lines.length && lines[i + 1].includes("|") && lines[i + 1].trim())
                table.push(cells(lines[++i]));
            blocks.push({ kind: "table", rows: table.map(row => row.map(s => [{ kind: "paragraph", runs: readInline(s) }])) });
        }
        else if (/^\s*(---+|\*\*\*+|___+)\s*$/.test(line)) {
            flush();
            blocks.push({ kind: "break" });
        }
        else if (!line.trim())
            flush();
        else
            current.push(line.replace(/^>\s?/, ""));
    }
    flush();
    return { blocks };
}
export function writeMarkdown(doc: Local_58f2a647b436): string {
    function inline(runs: Inline[]): string {
        return runs.map(r => {
            if ("image" in r)
                return safeImage(r.image) ? `![${escape(r.alt)}](${r.image})` : escape(r.alt);
            let s = escape(r.text);
            if (r.bold)
                s = `**${s}**`;
            if (r.italic)
                s = `*${s}*`;
            if (r.underline)
                s = `<u>${s}</u>`;
            return r.href && safeLink(r.href) ? `[${s}](${r.href.replace(/\)/g, "%29")})` : s;
        }).join("");
    }
    function blocks(items: Block[]): string {
        const counters = new Map<number, number>();
        return items.map(b => {
            if (b.kind === "break")
                return b.column ? "" : "<!-- page break -->";
            if (b.kind === "table") {
                const rows = b.rows.map(r => r.map(c => blocks(c).replace(/\n+/g, " ").replace(/(?<!\\)\|/g, "\\|")));
                const width = rows.reduce((n, r) => Math.max(n, r.length), 0);
                return rows.length ? [rows[0], Array(width).fill("---"), ...rows.slice(1)].map(r => `| ${Array.from({ length: width }, (_, n) => r[n] ?? "").join(" | ")} |`).join("\n") : "";
            }
            const text = inline(b.runs);
            if (b.list) {
                const n = b.list.start ?? counters.get(b.list.level) ?? 1;
                counters.set(b.list.level, n + 1);
                const prefix = `${"  ".repeat(b.list.level)}${b.list.ordered ? `${n}.` : "-"} `;
                return prefix + text.replace(/\n/g, `\n${" ".repeat(prefix.length)}`);
            }
            counters.clear();
            return `${b.heading ? "#".repeat(b.heading) + " " : ""}${text}`;
        }).join("\n\n");
    }
    return blocks(doc.blocks) + "\n";
}
