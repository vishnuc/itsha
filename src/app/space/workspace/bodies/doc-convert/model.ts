import { parseMarkup, type MarkupElement } from "./markup.ts";
export type TextStyle = {
    font?: string;
    size?: number;
    tracking?: number;
    color?: string;
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    href?: string;
    field?: "PAGE" | "NUMPAGES";
};
export type Position = {
    x: number;
    y: number;
    width: number;
    height: number;
};
export type ColumnRegion = {
    start: number;
    end: number;
    columns: number;
    gap?: number;
    widths?: number[];
};
export type PageLayout = {
    regions?: ColumnRegion[];
    headerOffset?: number;
    footerOffset?: number;
    start: number;
    end: number;
    width: number;
    height: number;
    margins: [
        number,
        number,
        number,
        number
    ];
    columns?: number;
    columnGap?: number;
    header?: Paragraph[];
    footer?: Paragraph[];
    scanned?: boolean;
    background?: string;
};
export type Structure = {
    pages: number;
    paragraphs: number;
    headings: number;
    tables: number;
    images: number;
    columns: number;
};
export type Inline = ({
    text: string;
} & TextStyle) | {
    image: string;
    alt: string;
    width?: number;
    height?: number;
};
export type TextLine = Position & {
    runs: Inline[];
    baseline: number;
    tab?: number;
};
export type Paragraph = {
    kind: "paragraph";
    runs: Inline[];
    textLines?: TextLine[];
    behindText?: boolean;
    title?: boolean;
    heading?: 1 | 2 | 3;
    list?: {
        ordered: boolean;
        level: number;
        start?: number;
        marker?: string;
        hanging?: number;
    };
    align?: "left" | "center" | "right" | "justify";
    indent?: number;
    spaceBefore?: number;
    spaceAfter?: number;
    lineHeight?: number;
    linePoints?: number;
    position?: Position;
    rtl?: boolean;
};
export type Block = Paragraph | {
    kind: "table";
    rows: Block[][][];
    widths?: number[];
    position?: Position;
    spans?: number[][];
    rowHeights?: number[];
    cellShading?: (string | undefined)[][];
    borderColor?: string;
    borderWidth?: number;
    headerRows?: number;
    cellMargins?: [
        number,
        number,
        number,
        number
    ];
} | {
    kind: "break";
    column?: boolean;
};
export type Local_58f2a647b436 = {
    blocks: Block[];
    pages?: PageLayout[];
    mode?: "editable" | "exact";
    warnings?: string[];
    structure?: Structure;
};
export type Cell = string | number | boolean | null;
export type Sheet = {
    name: string;
    rows: Cell[][];
    widths?: number[];
    rowCount?: number;
    dates?: Record<string, string>;
    nested?: boolean;
};
export const MAX_CELLS = 500000;
export const MAX_BYTES = 60 * 1024 * 1024;
export function paragraph(text: string): Paragraph { return { kind: "paragraph", runs: [{ text }] }; }
export const escapeXml = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
export function safeLink(value: string): string | undefined {
    const s = value.trim();
    return /^(https?:\/\/|mailto:|#)/i.test(s) && !/[\u0000-\u0020<>"']/u.test(s) ? s : undefined;
}
export function safeImage(value: string): boolean { return /^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(value) && value.length <= 30 * 1024 * 1024; }
export function plainText(doc: Local_58f2a647b436): string {
    const blocks = (items: Block[]): string => items.map(b => b.kind === "break" ? b.column ? "\n" : "\f" : b.kind === "table" ? b.rows.map(r => r.map(c => blocks(c)).join("\t")).join("\n") : (b.heading ? "#".repeat(b.heading) + " " : "") + b.runs.map(r => "text" in r ? r.text : r.alt).join("")).join("\n\n");
    return blocks(doc.blocks);
}
export function textDocument(text: string): Local_58f2a647b436 {
    const pages = text.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n").split("\f"), blocks: Block[] = [];
    for (const [i, page] of pages.entries()) {
        if (i)
            blocks.push({ kind: "break" });
        for (const part of page.split(/\n\s*\n/)) {
            if (blocks.length >= 100000)
                throw new Error("This document exceeds 100,000 paragraphs.");
            blocks.push(paragraph(part));
        }
    }
    return { blocks };
}
export function tableDocument(rows: Cell[][], widths?: number[]): Local_58f2a647b436 { return { blocks: [{ kind: "table", widths: widths?.map(w => w * 5.25), rows: rows.map(row => row.map(c => [paragraph(c === null ? "" : String(c))])) }] }; }
export function checkCells(rows: Cell[][]) {
    if (rows.length > 100000 || rows.some(r => r.length > 16384) || rows.reduce((n, r) => n + r.length, 0) > MAX_CELLS)
        throw new Error("This table is too large. Use up to 100,000 rows and 500,000 cells.");
}
export const xml = (source: string) => parseMarkup(source);
export const children = (el: MarkupElement, name: string) => el.children.filter(c => c.localName === name);
export function descendants(el: MarkupElement, name: string): MarkupElement[] {
    const out: MarkupElement[] = [];
    const visit = (n: MarkupElement) => {
        for (const c of n.children) {
            if (c.localName === name)
                out.push(c);
            visit(c);
        }
    };
    visit(el);
    return out;
}
export const first = (el: MarkupElement, name: string) => descendants(el, name)[0];
export const attr = (el: MarkupElement | undefined, name: string) => el?.attributes.find(a => a.localName === name)?.value ?? "";
export function summarize(doc: Local_58f2a647b436): Structure {
    const s: Structure = { pages: doc.pages?.length ?? 1 + doc.blocks.filter(b => b.kind === "break" && !b.column).length, paragraphs: 0, headings: 0, tables: 0, images: doc.pages?.filter(p => p.background).length ?? 0, columns: Math.max(1, ...(doc.pages?.flatMap(p => [p.columns ?? 1, ...(p.regions?.map(r => r.columns) ?? [])]) ?? [1])) };
    const visit = (items: Block[]) => {
        for (const b of items) {
            if (b.kind === "table") {
                s.tables++;
                b.rows.forEach(r => r.forEach(visit));
            }
            else if (b.kind === "paragraph") {
                s.paragraphs++;
                if (b.heading || b.title)
                    s.headings++;
                s.images += b.runs.filter(r => "image" in r).length;
            }
        }
    };
    visit(doc.blocks);
    return s;
}
export function resolvePart(base: string, target: string): string {
    if (/^[a-z]+:|^\/\//i.test(target))
        return "";
    const parts: string[] = target.startsWith("/") ? [] : base.split("/").slice(0, -1);
    for (const p of target.split("/")) {
        if (p === "..")
            parts.pop();
        else if (p && p !== ".")
            parts.push(p);
    }
    return parts.join("/");
}
