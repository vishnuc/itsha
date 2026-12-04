"use client";
export const ACCEPT = ".txt,.md,.html,.htm,.docx,.pdf";
export const MAX_TEXT = 100000;
const check = (signal: AbortSignal) => {
    if (signal.aborted)
        throw new DOMException("Cancelled", "AbortError");
};
function bounded(text: string): string {
    const clean = text.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n").replace(/\u0000/g, "").trim();
    if (clean.length > MAX_TEXT)
        throw new Error("Use up to 100,000 characters. Split this document into smaller parts.");
    if (!clean)
        throw new Error("This document has no readable text.");
    return clean;
}
export function htmlText(html: string): string {
    if (html.length > 5 * 1024 ** 2)
        throw new Error("Use an HTML file up to 5 MB.");
    const template = document.createElement("template");
    template.innerHTML = html;
    template.content.querySelectorAll("script,style,noscript,template,iframe,object,embed,svg,canvas,head,nav,footer,form,[hidden],[aria-hidden='true']").forEach(node => node.remove());
    const article = template.content.querySelector("article"), main = template.content.querySelector("main,[role='main']");
    const root = article && (article.textContent?.trim().length ?? 0) > 120 ? article : main ?? template.content;
    root.querySelectorAll("br,p,div,li,h1,h2,h3,h4,h5,h6,tr,section,article,blockquote,pre,dt,dd").forEach(node => node.append(document.createTextNode("\n")));
    root.querySelectorAll("td,th").forEach(node => node.append(document.createTextNode("\t")));
    return bounded((root.textContent ?? "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n"));
}
export function joinWrappedLines(page: string): string {
    const lines = page.split("\n"), longest = Math.max(0, ...lines.map(line => line.trim().length));
    let out = "";
    lines.forEach((line, i) => {
        const here = line.replace(/\s+$/, ""), next = lines[i + 1]?.trim() ?? "";
        out += here;
        if (i === lines.length - 1)
            return;
        const wraps = here.trim().length >= longest * .6 && !!next && !/[.!?:;。！？]["'”’)\]]*$/.test(here) && !/^([-•*–]|\d+[.)])\s/.test(next);
        out += wraps ? " " : "\n";
    });
    return out;
}
export async function readFile(file: File, signal: AbortSignal, progress: (text: string) => void): Promise<string> {
    if (!/\.(txt|md|html?|docx|pdf)$/i.test(file.name))
        throw new Error("Choose TXT, Markdown, HTML, DOCX or a PDF with selectable text.");
    if (!file.size || file.size > 30 * 1024 ** 2)
        throw new Error("Choose a nonempty document up to 30 MB.");
    check(signal);
    if (/\.docx$/i.test(file.name)) {
        const [{ readDocx }, { plainText }] = await Promise.all([import("../doc-convert/docx.ts"), import("../doc-convert/model.ts")]);
        check(signal);
        const doc = await readDocx(new Uint8Array(await file.arrayBuffer()));
        check(signal);
        return bounded(plainText(doc));
    }
    if (/\.pdf$/i.test(file.name)) {
        if (typeof Worker === "undefined")
            throw new Error("This browser cannot read PDFs locally because web workers are unavailable.");
        const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
        check(signal);
        pdfjs.GlobalWorkerOptions.workerSrc = `/pdfjs/${pdfjs.version}/pdf.worker.min.mjs`;
        const assets = `/pdfjs/${pdfjs.version}/`;
        const data = new Uint8Array(await file.arrayBuffer());
        check(signal);
        const task = pdfjs.getDocument({ data, enableXfa: false, useWasm: false, disableFontFace: true,
            cMapUrl: `${assets}cmaps/`, cMapPacked: true, standardFontDataUrl: `${assets}standard_fonts/`, wasmUrl: `${assets}wasm/`, iccUrl: `${assets}iccs/` });
        let password = false;
        const destroy = () => { void task.destroy().catch(() => { }); };
        task.onPassword = () => { password = true; destroy(); };
        signal.addEventListener("abort", destroy, { once: true });
        try {
            check(signal);
            const doc = await task.promise;
            check(signal);
            if (doc.numPages > 200)
                throw new Error("Use a PDF with up to 200 pages.");
            let text = "";
            for (let n = 1; n <= doc.numPages; n++) {
                check(signal);
                progress(`Reading page ${n} of ${doc.numPages}`);
                const page = await doc.getPage(n);
                try {
                    const content = await page.getTextContent();
                    let pageText = "";
                    for (const item of content.items) {
                        if ("str" in item)
                            pageText += item.str + (item.hasEOL ? "\n" : " ");
                        if (text.length + pageText.length > MAX_TEXT)
                            throw new Error("This PDF exceeds 100,000 characters. Split it into smaller parts.");
                    }
                    text += joinWrappedLines(pageText) + "\n\n";
                }
                finally {
                    page.cleanup();
                }
                await new Promise<void>(r => setTimeout(r, 0));
            }
            if (!text.trim())
                throw new Error("This PDF has no selectable text. Scanned PDFs need OCR, which is not included.");
            check(signal);
            return bounded(text);
        }
        catch (e) {
            check(signal);
            if (password)
                throw new Error("Password-protected PDFs are not supported. Choose an unlocked copy.");
            throw new Error(e instanceof Error && /selectable text|100,000|200 pages/.test(e.message) ? e.message : "This PDF could not be read. Try an unlocked PDF with selectable text.");
        }
        finally {
            signal.removeEventListener("abort", destroy);
            destroy();
        }
    }
    if (file.size > 5 * 1024 ** 2)
        throw new Error("Use a text or HTML file up to 5 MB.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    check(signal);
    const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
    let text: string;
    try {
        text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
    }
    catch {
        throw new Error("This document’s text encoding is not supported. Save a UTF-8 or UTF-16 copy and try again.");
    }
    if (/\.md$/i.test(file.name)) {
        const [{ readMarkdown }, { plainText }] = await Promise.all([import("../doc-convert/markdown.ts"), import("../doc-convert/model.ts")]);
        check(signal);
        return bounded(plainText(readMarkdown(text)));
    }
    if (/\.html?$/i.test(file.name)) {
        return htmlText(text);
    }
    return bounded(text);
}
