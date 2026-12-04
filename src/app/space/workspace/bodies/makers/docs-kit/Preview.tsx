"use client";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { type MakerDocument } from "../kit.tsx";
import { documentDimensions, paginateDocument, previewDocumentHtml } from "./render.ts";
import { EditorNotice } from "../../EditorNotice.tsx";
export function DocumentPreview(paper: MakerDocument) {
    const root = useRef<HTMLDivElement>(null), frame = useRef<HTMLIFrameElement>(null), [width, setWidth] = useState(300), [height, setHeight] = useState(0), [error, setError] = useState(false);
    const dim = documentDimensions(paper), scale = Math.min(1, width / dim.width);
    const source = useMemo(() => previewDocumentHtml(paper), [paper.html, paper.css, paper.page.size, paper.page.margin]);
    useLayoutEffect(() => {
        const el = root.current;
        if (!el)
            return;
        let raf = 0;
        const schedule = () => {
            if (!raf)
                raf = requestAnimationFrame(() => { raf = 0; setWidth(el.clientWidth); });
        };
        const ro = new ResizeObserver(schedule);
        ro.observe(el);
        setWidth(el.clientWidth);
        return () => { cancelAnimationFrame(raf); ro.disconnect(); };
    }, []);
    return <div className="mk-paper" ref={root}>{error && <p className="mk-note" role="alert">Preview could not open.<EditorNotice> Use the document export options to keep your draft.</EditorNotice></p>}<div className="mk-paper-space" style={{ height: (height || dim.height) * scale, width: dim.width * scale }}><iframe ref={frame} title={`${paper.title} preview`} sandbox="allow-same-origin" srcDoc={source} style={{ width: dim.width, height: height || dim.height, transform: `scale(${scale})` }} onError={() => setError(true)} onLoad={async (e) => {
            const dom = e.currentTarget.contentDocument;
            if (!dom) {
                setError(true);
                return;
            }
            try {
                await Promise.race([dom.fonts.ready, new Promise(resolve => setTimeout(resolve, 2000))]);
                if (frame.current?.contentDocument === dom) {
                    setHeight(paginateDocument(dom, paper));
                    setError(false);
                }
            }
            catch {
                if (frame.current?.contentDocument === dom)
                    setError(true);
            }
        }}/></div></div>;
}
