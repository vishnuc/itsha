export type MarkupText = {
    nodeType: 3;
    textContent: string;
};
export class MarkupElement {
    readonly nodeType = 1;
    children: MarkupElement[] = [];
    childNodes: (MarkupElement | MarkupText)[] = [];
    attributes: {
        name: string;
        localName: string;
        value: string;
    }[] = [];
    constructor(public name: string) { }
    get localName() { return this.name.split(":").pop()!; }
    get textContent(): string { return this.childNodes.map(n => n.textContent).join(""); }
    getAttribute(name: string) { return this.attributes.find(a => a.name === name)?.value ?? null; }
}
function entities(s: string) {
    return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (all, key: string) => {
        if (key[0] !== "#")
            return ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" } as Record<string, string>)[key.toLowerCase()] ?? all;
        const n = key[1].toLowerCase() === "x" ? parseInt(key.slice(2), 16) : Number(key.slice(1));
        return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : "\ufffd";
    });
}
export function parseMarkup(source: string, html = false): MarkupElement {
    if (source.length > 24 * 1024 * 1024 || /<!ENTITY|<!DOCTYPE[^>]*\[/i.test(source))
        throw new Error("Unsupported or oversized markup.");
    if (!html && /<!DOCTYPE|<!ENTITY/i.test(source))
        throw new Error("XML declarations with entities are unsupported.");
    const root = new MarkupElement("#document"), stack = [root];
    let count = 0, consumed = 0;
    const tokens = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<\/?[a-zA-Z_](?:[^'"<>]|"[^"]*"|'[^']*')*>|[^<]+/gi;
    for (const token of source.matchAll(tokens)) {
        if (token.index !== consumed && !html)
            throw new Error("Invalid XML.");
        consumed = token.index! + token[0].length;
        const s = token[0];
        if (++count > 300000 || stack.length > 64)
            throw new Error("This markup is too complex.");
        if (s.startsWith("<!--") || /^<\?|^<!doctype/i.test(s))
            continue;
        if (s.startsWith("<![CDATA[")) {
            stack.at(-1)!.childNodes.push({ nodeType: 3, textContent: s.slice(9, -3) });
            continue;
        }
        if (s.startsWith("</")) {
            const name = s.slice(2, -1).trim();
            if (!html && stack.at(-1)!.name !== name)
                throw new Error("This Office file contains invalid XML.");
            const index = stack.findLastIndex(n => html ? n.name.toLowerCase() === name.toLowerCase() : n.name === name);
            if (index > 0)
                stack.length = index;
            else if (!html)
                throw new Error("Invalid XML closing tag.");
        }
        else if (s.startsWith("<")) {
            const name = /^<([^\s/>]+)/.exec(s)![1], el = new MarkupElement(html ? name.toLowerCase() : name);
            const rest = s.slice(name.length + 1, s.endsWith("/>") ? -2 : -1);
            for (const a of rest.matchAll(/([^\s=]+)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s'"=<>`]+)))?/g)) {
                const key = html ? a[1].toLowerCase() : a[1];
                el.attributes.push({ name: key, localName: key.split(":").pop()!, value: entities(a[2] ?? a[3] ?? a[4] ?? "") });
            }
            stack.at(-1)!.children.push(el);
            stack.at(-1)!.childNodes.push(el);
            if (!s.endsWith("/>") && !(html && /^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/.test(el.name)))
                stack.push(el);
        }
        else
            stack.at(-1)!.childNodes.push({ nodeType: 3, textContent: entities(s) });
    }
    if (!html && (stack.length !== 1 || consumed !== source.length || root.children.length !== 1))
        throw new Error("This Office file contains invalid XML.");
    return root;
}
