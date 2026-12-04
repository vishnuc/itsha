import type { MakerDocument } from "../kit-render.ts";
export const documentDimensions = (paper: MakerDocument) => ({ width: paper.page.size === "letter" ? 816 : 210 * 96 / 25.4, height: paper.page.size === "letter" ? 1056 : 297 * 96 / 25.4, pad: Math.min(35, Math.max(5, paper.page.margin ?? 14)) * 96 / 25.4 });
export function paginateDocument(dom: Document, paper: MakerDocument): number {
    const source = dom.getElementById("md-source");
    if (!source)
        return 0;
    const { width, height, pad } = documentDimensions(paper), pages: HTMLElement[] = [];
    source.style.width = `${width - 2 * pad}px`;
    let body: HTMLElement, wrappers = new Map<Element, HTMLElement>();
    const next = () => { const sheet = dom.createElement("section"); sheet.className = "md-sheet"; sheet.style.cssText = `width:${width}px;height:${height}px;padding:${pad}px`; body = dom.createElement("div"); body.className = "md-page-body"; sheet.append(body); dom.body.append(sheet); pages.push(sheet); wrappers = new Map(); };
    next();
    const over = () => body.scrollHeight > body.clientHeight + 1;
    const container = (parents: Element[]) => {
        let parent = body;
        for (const node of parents) {
            let wrapper = wrappers.get(node);
            if (!wrapper) {
                wrapper = node.cloneNode(false) as HTMLElement;
                wrapper.removeAttribute("id");
                parent.append(wrapper);
                wrappers.set(node, wrapper);
            }
            parent = wrapper;
        }
        return parent;
    };
    const textBlock = (node: Element, parents: Element[]) => {
        const walker = dom.createTreeWalker(node, 4), text: Text[] = [];
        let current: Node | null;
        while ((current = walker.nextNode()))
            text.push(current as Text);
        const length = text.reduce((n, t) => n + t.length, 0);
        if (!length)
            return;
        const boundary = (offset: number): [
            Text,
            number
        ] => {
            for (const t of text) {
                if (offset <= t.length)
                    return [t, offset];
                offset -= t.length;
            }
            return [text[text.length - 1], text[text.length - 1].length];
        };
        const fragment = (start: number, end: number) => { const range = dom.createRange(), [a, x] = boundary(start), [b, y] = boundary(end); range.setStart(a, x); range.setEnd(b, y); const part = node.cloneNode(false) as HTMLElement; part.removeAttribute("id"); part.append(range.cloneContents()); return part; };
        let start = 0;
        while (start < length) {
            let low = start + 1, high = length, fit = start;
            while (low <= high) {
                const end = Math.floor((low + high) / 2), part = fragment(start, end);
                container(parents).append(part);
                const fits = !over();
                part.remove();
                if (fits) {
                    fit = end;
                    low = end + 1;
                }
                else
                    high = end - 1;
            }
            if (fit === start) {
                if (body.textContent?.trim()) {
                    next();
                    continue;
                }
                fit = start + 1;
            }
            if (fit < length) {
                const content = node.textContent ?? "", tail = content.slice(start, fit), space = tail.search(/\s+\S*$/);
                if (space > tail.length * .6)
                    fit = start + space + 1;
            }
            container(parents).append(fragment(start, fit));
            start = fit;
            if (start < length)
                next();
        }
    };
    const add = (node: Element, parents: Element[] = []) => {
        if (node.tagName === "TABLE") {
            const table = node as HTMLTableElement;
            let copy: HTMLTableElement, tbody: HTMLTableSectionElement;
            const startTable = () => {
                copy = table.cloneNode(false) as HTMLTableElement;
                for (const head of Array.from(table.children).filter(e => ["CAPTION", "COLGROUP", "THEAD"].includes(e.tagName)))
                    copy.append(head.cloneNode(true));
                tbody = dom.createElement("tbody");
                copy.append(tbody);
                container(parents).append(copy);
            };
            startTable();
            for (const row of Array.from(table.tBodies).flatMap(t => Array.from(t.rows))) {
                const clone = row.cloneNode(true);
                tbody!.append(clone);
                if (over()) {
                    clone.parentNode?.removeChild(clone);
                    if (!tbody!.children.length)
                        copy!.remove();
                    next();
                    startTable();
                    tbody!.append(clone);
                }
            }
            return;
        }
        let parent = container(parents), clone = node.cloneNode(true) as HTMLElement;
        parent.append(clone);
        if (!over())
            return;
        clone.remove();
        if (body.textContent?.trim()) {
            let tail = body.lastElementChild;
            while (tail?.lastElementChild)
                tail = tail.lastElementChild;
            const heading = tail?.closest("h1,h2,h3,h4,h5,h6") ?? null;
            heading?.remove();
            next();
            if (heading)
                body.append(heading);
            parent = container(parents);
            parent.append(clone);
            if (!over())
                return;
            clone.remove();
        }
        if (/^(P|LI|H[1-6])$/.test(node.tagName) || !Array.from(node.children).some(c => /^(P|UL|OL|LI|H[1-6]|ARTICLE|SECTION|HEADER|DIV)$/.test(c.tagName))) {
            textBlock(node, parents);
            return;
        }
        for (const child of Array.from(node.children))
            add(child, [...parents, node]);
    };
    for (const node of Array.from(source.children))
        add(node);
    source.remove();
    pages.forEach((sheet, i) => { const footer = dom.createElement("div"); footer.className = "md-page-number"; footer.textContent = `${i + 1} / ${pages.length}`; sheet.append(footer); });
    return pages.length * (height + 16);
}
export const previewDocumentHtml = (paper: MakerDocument) => `<!doctype html><html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta name="document-paper" content="${paper.page.size}-${paper.page.margin ?? 14}"><meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'"><style>*{box-sizing:border-box}html,body{margin:0;background:transparent}body{color:#17212b;font:12px/1.5 system-ui,sans-serif}table{border-collapse:collapse;width:100%}p{orphans:3;widows:3}h1,h2,h3{break-after:avoid}a{color:inherit}${(paper.css ?? "").replace(/<\/style/gi, "<\\/style")}.md-sheet{position:relative;background:white;margin-bottom:16px;outline:1px solid rgba(0,0,0,.09);outline-offset:-1px}.md-page-body{height:100%;overflow:hidden}.md-page-number{position:absolute;bottom:4mm;right:14mm;font:10px Arial,sans-serif;color:#5b6570}#md-source{position:absolute;visibility:hidden;top:0;left:0}</style></head><body><main id="md-source">${paper.html}</main></body></html>`;
