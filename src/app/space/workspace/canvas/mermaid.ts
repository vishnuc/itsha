import { make, type El, type GeoKind, type Point } from "./doc.ts";
import { tidy, type Direction } from "./tidy.ts";
import { roomy } from "./text.ts";
import { grow, sectionTitleBox, union } from "./geom.ts";
type Edge = {
    from: string;
    to: string;
    text?: string;
    dash?: boolean;
    thick?: boolean;
    head: boolean;
};
const SHAPES: [
    string,
    string,
    GeoKind
][] = [["[[", "]]", "subprocess"], ["[\\", "/]", "trapezoid"], ["([", "])", "pill"], ["[(", ")]", "database"], ["((", "))", "ellipse"], ["[/", "/]", "parallelogram"],
    ["[\\", "\\]", "parallelogram"], ["{{", "}}", "hexagon"], ["[", "]", "rectangle"], ["(", ")", "rounded"], ["{", "}", "diamond"], [">", "]", "rectangle"]];
const EDGES: [
    RegExp,
    Partial<Edge>
][] = [
    [/^-->\|([^|]*)\|/, { head: true }], [/^--\s*([^\->][^>]*?)\s*-->/, { head: true }],
    [/^-\.->\|([^|]*)\|/, { head: true, dash: true }], [/^-\.\s*(.+?)\s*\.->/, { head: true, dash: true }], [/^-\.->/, { head: true, dash: true }],
    [/^==>\|([^|]*)\|/, { head: true, thick: true }], [/^==\s*(.+?)\s*==>/, { head: true, thick: true }], [/^==>/, { head: true, thick: true }],
    [/^-->/, { head: true }], [/^---\|([^|]*)\|/, { head: false }], [/^---/, { head: false }], [/^-\.-/, { head: false, dash: true }]
];
const clean = (s: string) => s.trim().replace(/^"([\s\S]*)"$/, "$1").replace(/<br\s*\/?>/gi, "\n").slice(0, 400);
export function mermaidKind(name: string): GeoKind {
    const groups: [
        GeoKind,
        string
    ][] = [
        ["subprocess", "fr-rect|subproc|subroutine|framed-rectangle"], ["manual", "sl-rect|manual-input|sloped-rectangle"],
        ["trapezoid", "trap-t|manual|inv-trapezoid|trapezoid-top"], ["delay", "delay|half-rounded-rectangle"],
        ["display", "curv-trap|curved-trapezoid|display"], ["merge", "flip-tri|manual-file|flipped-triangle"],
        ["storage", "win-pane|internal-storage|window-pane"], ["docs", "docs|documents|st-doc|stacked-document"],
        ["tape", "flag|paper-tape"], ["card", "notch-rect|card|notched-rectangle"], ["junction", "cross-circ|summary|crossed-circle"],
        ["document", "doc|document"], ["database", "cyl|database|cylinder"], ["diamond", "diam|decision|diamond|question"],
        ["hexagon", "hex|hexagon|prepare"], ["parallelogram", "lean-r|lean-right|in-out"], ["pill", "stadium|terminal|pill"],
        ["ellipse", "circle|circ"], ["triangle", "tri|extract|triangle"], ["rectangle", "rect|process|rectangle"], ["rounded", "rounded|event"]
    ];
    const key = name.trim().toLowerCase();
    for (const [kind, aliases] of groups)
        if (aliases.split("|").includes(key))
            return kind;
    return "rectangle";
}
function statementsOf(text: string): string[] {
    const out: string[] = [];
    let current = "", quote = "", depth = 0;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (quote) {
            current += ch;
            if (ch === "\\" && i + 1 < text.length)
                current += text[++i];
            else if (ch === quote)
                quote = "";
            continue;
        }
        if (ch === '"' || (ch === "'" && (i === 0 || /[\s:[(,{]/.test(text[i - 1]))))
            quote = ch;
        if (ch === "[" || ch === "{" || ch === "(")
            depth++;
        if (ch === "]" || ch === "}" || ch === ")")
            depth = Math.max(0, depth - 1);
        if ((ch === ";" || ch === "\n") && !depth) {
            if (current.trim())
                out.push(current.trim());
            current = "";
        }
        else
            current += ch;
    }
    if (current.trim())
        out.push(current.trim());
    return out;
}
type Group = {
    title: string;
    members: Set<string>;
    parent?: Group;
    section?: El;
};
export const isMermaid = (text: string) => /^\s*(flowchart|graph)(\s+(TD|TB|LR|RL|BT))?\s*(;|\n|$)/i.test(text);
export function fromMermaid(text: string, at: Point): El[] | null {
    const head = /^\s*(flowchart|graph)(?:\s+(TD|TB|LR|RL|BT))?/i.exec(text);
    if (!head)
        return null;
    const dir: Direction = /LR|RL/i.test(head[2] ?? "") ? "right" : "down";
    const nodes = new Map<string, {
        text: string;
        kind: GeoKind;
    }>(), edges: Edge[] = [];
    const groups: Group[] = [], stack: Group[] = [];
    const statements = statementsOf(text.slice(head[0].length));
    for (const statement of statements.slice(0, 400)) {
        if (/^(%%|style |classDef |class |click |linkStyle |direction )/.test(statement))
            continue;
        if (/^subgraph\s+/i.test(statement)) {
            const spec = statement.replace(/^subgraph\s+/i, ""), labelled = /^(?:[\w-]+)\s*\[([\s\S]*)\]$/.exec(spec);
            const group: Group = { title: clean(labelled ? labelled[1] : spec).slice(0, 200), members: new Set(), parent: stack[stack.length - 1] };
            groups.push(group);
            stack.push(group);
            continue;
        }
        if (/^end$/i.test(statement)) {
            stack.pop();
            continue;
        }
        let rest = statement, prev: string | null = null, pending: Partial<Edge> & {
            text?: string;
        } | null = null;
        while (rest) {
            const idMatch = /^[A-Za-z0-9_][\w-]*/.exec(rest);
            if (!idMatch)
                break;
            const id = idMatch[0];
            rest = rest.slice(id.length).trimStart();
            for (const group of stack)
                group.members.add(id);
            let label: string | undefined, kind: GeoKind = "rectangle";
            let explicit = false;
            if (rest.startsWith("@{")) {
                const attr = /^@\{((?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^}"'])*)\}/.exec(rest);
                if (attr) {
                    const shape = /(?:^|,)\s*shape\s*:\s*["']?([\w-]+)/i.exec(attr[1]);
                    const labelMatch = /(?:^|,)\s*label\s*:\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^,]*)/i.exec(attr[1]);
                    if (shape) {
                        kind = mermaidKind(shape[1]);
                        explicit = true;
                    }
                    if (labelMatch)
                        label = clean(labelMatch[1].replace(/^'([\s\S]*)'$/, "$1").replace(/\\"/g, '"'));
                    rest = rest.slice(attr[0].length).trimStart();
                }
            }
            for (const [open, close, k] of SHAPES) {
                if (!rest.startsWith(open))
                    continue;
                const end = rest.indexOf(close, open.length);
                if (end < 0)
                    continue;
                label = clean(rest.slice(open.length, end));
                kind = k;
                rest = rest.slice(end + close.length);
                break;
            }
            const known = nodes.get(id);
            if (!known || label !== undefined || explicit)
                nodes.set(id, { text: label ?? known?.text ?? id, kind: label !== undefined || explicit ? kind : known?.kind ?? "rectangle" });
            if (prev && pending)
                edges.push({ from: prev, to: id, head: pending.head ?? true, dash: pending.dash, thick: pending.thick, text: pending.text });
            rest = rest.trimStart();
            pending = null;
            for (const [re, style] of EDGES) {
                const m = re.exec(rest);
                if (!m)
                    continue;
                pending = { ...style, ...(m[1] ? { text: clean(m[1]) } : {}) };
                rest = rest.slice(m[0].length).trimStart();
                break;
            }
            if (!pending)
                break;
            prev = id;
        }
    }
    if (!nodes.size || nodes.size > 300)
        return null;
    const ids = new Map<string, El>();
    let i = 0;
    for (const [key, n] of nodes) {
        const w = n.kind === "diamond" ? 150 : 140, h = n.kind === "diamond" ? 90 : 60;
        ids.set(key, roomy(make(n.kind, { x: (i % 8) * 200, y: Math.floor(i / 8) * 140, w, h, text: n.text, color: n.kind === "diamond" ? "yellow" : n.kind === "pill" ? "green" : "blue" })));
        i++;
    }
    const links = edges.filter(e => ids.has(e.from) && ids.has(e.to)).map(e => make(e.head ? "arrow" : "line", {
        from: ids.get(e.from)!.id, to: ids.get(e.to)!.id, color: "gray", ...(e.text ? { text: e.text } : {}), ...(e.dash ? { dash: "dashed" as const } : {}), ...(e.thick ? { weight: "l" as const } : {})
    }));
    const laid = tidy({ version: 2, id: "mermaid", title: "", bg: "none", elements: [...links, ...ids.values()] }, null, dir);
    const out = laid?.elements ?? [...links, ...ids.values()];
    const placed = new Map(out.map(e => [e.id, e]));
    for (let i = groups.length - 1; i >= 0; i--) {
        const group = groups[i], boxes = [];
        for (const id of group.members) {
            const original = ids.get(id), e = original ? placed.get(original.id) : undefined;
            if (e)
                boxes.push({ x: e.x, y: e.y, w: e.w, h: e.h });
        }
        for (const child of groups)
            if (child.parent === group && child.section)
                boxes.push(child.section, sectionTitleBox(child.section));
        const box = union(boxes);
        if (!box)
            continue;
        group.section = make("section", { ...grow(box, 40), text: group.title, color: "gray" });
    }
    out.unshift(...groups.flatMap(g => g.section ? [g.section] : []));
    const shapes = out.filter(e => e.w);
    const x0 = Math.min(...shapes.map(e => e.x)), x1 = Math.max(...shapes.map(e => e.x + e.w)), y0 = Math.min(...shapes.map(e => e.y)), y1 = Math.max(...shapes.map(e => e.y + e.h));
    const dx = Math.round(at.x - (x0 + x1) / 2), dy = Math.round(at.y - (y0 + y1) / 2);
    return out.map(e => e.w ? { ...e, x: e.x + dx, y: e.y + dy } : e);
}
