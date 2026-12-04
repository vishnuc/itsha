import { escapeHtml } from "./format.ts";
export { currencyDigits, formatMoney, escapeHtml, writtenDate, writtenTime } from "./format.ts";
export type MakerPage = {
    size: "a4" | "letter";
    margin?: number;
};
export type MakerDocument = {
    title: string;
    html: string;
    css?: string;
    page: MakerPage;
};
export const dimensions = (page: MakerPage) => ({ width: page.size === "letter" ? 816 : 210 * 96 / 25.4, height: page.size === "letter" ? 1056 : 297 * 96 / 25.4, margin: Math.min(35, Math.max(5, page.margin ?? 14)) });
export function documentHtml({ title, html, css = "", page }: MakerDocument, preview = false) {
    const { margin } = dimensions(page);
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src https: data: blob:; style-src 'unsafe-inline'; font-src 'none'"><title>${escapeHtml(title)}</title><style>
    *{box-sizing:border-box}body{margin:0;background:white;color:#17212b;font:12px/1.5 system-ui,sans-serif}img{max-width:100%}table{border-collapse:collapse;width:100%}thead{display:table-header-group}tfoot{display:table-footer-group}tr,img{break-inside:avoid}p{orphans:3;widows:3}h1,h2,h3{break-after:avoid}a{color:inherit} @page{size:${page.size === "letter" ? "letter" : "A4"};margin:${margin}mm}
    ${css.replace(/<\/style/gi, "<\\/style")}
    ${preview ? "html,body{background:transparent}.mk-sheet{background:white;position:relative;margin-bottom:16px;overflow:hidden;outline:1px solid rgba(0,0,0,.09);outline-offset:-1px}.mk-page-body{height:100%;overflow:hidden}.mk-page-number{position:absolute;bottom:4mm;right:14mm;font-size:10px;color:#5b6570}#mk-source{position:absolute;visibility:hidden;top:0;left:0}" : ""}
    @media print{body{margin:0}#mk-source{position:static;visibility:visible}.mk-sheet{margin:0;break-after:page}.mk-sheet:last-child{break-after:auto}}
    </style></head><body><main id="mk-source">${html}</main></body></html>`;
}
export async function settleDocument(doc: Document) {
    await Promise.race([doc.fonts?.ready, new Promise(resolve => setTimeout(resolve, 4000))]);
    await Promise.all(Array.from(doc.images, img => img.complete ? Promise.resolve() : new Promise<void>(resolve => {
        const done = () => { clearTimeout(timer); img.removeEventListener("load", done); img.removeEventListener("error", done); resolve(); };
        const timer = setTimeout(done, 6000);
        img.addEventListener("load", done);
        img.addEventListener("error", done);
    })));
    for (const img of Array.from(doc.images))
        if (!img.naturalWidth)
            img.remove();
}
export async function printDocument(document: MakerDocument): Promise<void> {
    const markup = documentHtml(document), frame = window.document.createElement("iframe");
    frame.title = document.title;
    frame.setAttribute("sandbox", "allow-same-origin allow-modals");
    frame.style.cssText = "position:fixed;width:1px;height:1px;left:-10000px;top:0;border:0";
    const loaded = new Promise<void>((resolve, reject) => { frame.onload = () => resolve(); frame.onerror = () => reject(new Error("Document could not open.")); });
    frame.srcdoc = markup;
    window.document.body.append(frame);
    const cleanup = () => frame.remove();
    try {
        await loaded;
        const win = frame.contentWindow, doc = frame.contentDocument;
        if (!win || !doc)
            throw new Error("Printing is unavailable.");
        await settleDocument(doc);
        win.addEventListener("afterprint", cleanup, { once: true });
        window.setTimeout(cleanup, 300000);
        win.focus();
        win.print();
    }
    catch {
        cleanup();
        const tab = window.open("", "_blank");
        if (!tab)
            throw new Error("Allow a new tab to print this document.");
        tab.opener = null;
        tab.document.open();
        tab.document.write(markup);
        tab.document.close();
    }
}
export function paginate(doc: Document, page: MakerPage): number {
    const source = doc.getElementById("mk-source");
    if (!source)
        return 0;
    const { width, height, margin } = dimensions(page), pad = margin * 96 / 25.4;
    source.style.width = `${width - 2 * pad}px`;
    let body: HTMLElement, sheet: HTMLElement;
    const pages: HTMLElement[] = [];
    const nextPage = () => {
        sheet = doc.createElement("section");
        sheet.className = "mk-sheet";
        sheet.style.cssText = `width:${width}px;height:${height}px;padding:${pad}px`;
        body = doc.createElement("div");
        body.className = "mk-page-body";
        sheet.append(body);
        doc.body.append(sheet);
        pages.push(sheet);
    };
    nextPage();
    const over = () => body.scrollHeight > body.clientHeight + 1;
    const add = (node: Element) => {
        if (node.tagName === "TABLE") {
            const table = node as HTMLTableElement;
            let copy!: HTMLTableElement, tbody!: HTMLTableSectionElement;
            const startTable = () => {
                copy = table.cloneNode(false) as HTMLTableElement;
                for (const head of Array.from(table.children).filter(e => ["CAPTION", "COLGROUP", "THEAD"].includes(e.tagName)))
                    copy.append(head.cloneNode(true));
                tbody = doc.createElement("tbody");
                copy.append(tbody);
                body.append(copy);
            };
            startTable();
            for (const row of Array.from(table.tBodies).flatMap(b => Array.from(b.rows))) {
                tbody.append(row.cloneNode(true));
                if (over()) {
                    const last = tbody.lastElementChild!;
                    last.remove();
                    if (!tbody.children.length)
                        copy.remove();
                    nextPage();
                    startTable();
                    tbody.append(last);
                }
            }
            return;
        }
        const hadContent = body.childNodes.length > 0;
        body.append(node.cloneNode(true));
        if (!over())
            return;
        body.lastChild?.remove();
        if (hadContent)
            nextPage();
        const clone = node.cloneNode(true) as HTMLElement;
        body.append(clone);
        if (!over())
            return;
        clone.remove();
        if (node.children.length) {
            for (const child of Array.from(node.children))
                add(child);
            return;
        }
        const words = (node.textContent ?? "").split(/(\s+)/);
        let part = node.cloneNode(false) as HTMLElement;
        body.append(part);
        for (const word of words) {
            const before = part.textContent ?? "";
            part.textContent = before + word;
            if (over() && before) {
                part.textContent = before;
                nextPage();
                part = node.cloneNode(false) as HTMLElement;
                part.textContent = word;
                body.append(part);
            }
        }
    };
    for (const node of Array.from(source.children))
        add(node);
    source.remove();
    pages.forEach((p, i) => { const n = doc.createElement("div"); n.className = "mk-page-number"; n.textContent = `${i + 1} / ${pages.length}`; p.append(n); });
    return pages.length * (height + 16);
}
export function safeFileName(name: string, ext: string): string {
    const suffix = ext.replace(/[^a-z0-9]/gi, "").slice(0, 12).toLowerCase();
    const base = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").replace(/[.\s]+$/, "").slice(0, 100).trim() || "document";
    return `${base}${suffix ? `.${suffix}` : ""}`;
}
export function downloadBlob(blob: Blob, fileName: string): void {
    const url = URL.createObjectURL(blob), link = document.createElement("a");
    link.href = url;
    link.download = fileName.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-").slice(0, 120);
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
