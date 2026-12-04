"use client";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { SnippetDoc } from "./model.ts";
import { snippetSource, SNIPPET_BG, SNIPPET_HEIGHT_MAX } from "./sandbox.ts";
import { previewGuards } from "./preview-guards.ts";
type Look = {
    height: number;
    bg: string;
};
const looks = new Map<string, Look>(), LOOKS_KEPT = 48;
function remember(page: string, look: Look) {
    looks.delete(page);
    looks.set(page, look);
    if (looks.size > LOOKS_KEPT)
        looks.delete(looks.keys().next().value!);
}
export default function SnippetPreview({ doc, revision = 0 }: {
    doc: SnippetDoc;
    revision?: number;
}) {
    const page = JSON.stringify([doc.html, doc.css, doc.js]);
    const frame = useRef<HTMLIFrameElement>(null), [look, setLook] = useState<Look>(() => looks.get(page) ?? { height: 240, bg: "" });
    const [mounted, setMounted] = useState(false);
    const code = JSON.stringify([doc.html, doc.css, doc.js, revision]);
    const source = useMemo(() => {
        const token = crypto.randomUUID();
        return { token, html: snippetSource(doc, token) };
    }, [code]);
    useLayoutEffect(() => { setMounted(true); }, []);
    useLayoutEffect(() => {
        if (!mounted)
            return;
        const node = frame.current!;
        let token = source.token;
        const guards = previewGuards(node, stopped => {
            token = crypto.randomUUID();
            node.srcdoc = snippetSource(stopped ? { ...doc,
                html: '<pre id="itsha-snippet-error" style="white-space:pre-wrap;padding:12px;margin:0;font:13px/1.5 monospace">This snippet tried to open another page, so it was stopped.</pre>',
                css: node.style.backgroundColor ? `html,body{background:${node.style.backgroundColor}}` : "", js: "",
            } : doc, token);
        });
        const receive = (event: MessageEvent) => {
            if (event.source !== frame.current?.contentWindow || event.origin !== "null")
                return;
            const d = event.data;
            if (!d || typeof d !== "object" || Array.isArray(d) || Object.keys(d).length !== 4 || d.type !== "itsha-snippet-height" || d.token !== token || !Number.isInteger(d.height) || d.height < 1 || d.height > SNIPPET_HEIGHT_MAX || typeof d.bg !== "string" || d.bg !== "" && !SNIPPET_BG.test(d.bg))
                return;
            if (event.ports.length === 1)
                guards.connect(event.ports[0]);
            const next = { height: d.height as number, bg: d.bg as string };
            setLook(next);
            remember(page, next);
        };
        window.addEventListener("message", receive);
        return () => { window.removeEventListener("message", receive); guards.dispose(); };
    }, [source, mounted]);
    if (!mounted)
        return null;
    return <iframe key={source.token} ref={frame} className="snip-frame" title={doc.title || "Web snippet preview"} sandbox="allow-scripts" scrolling="no" srcDoc={source.html} referrerPolicy="no-referrer" allow="camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; payment 'none'; fullscreen 'none'; display-capture 'none'; publickey-credentials-get 'none'; publickey-credentials-create 'none'; screen-wake-lock 'none'; web-share 'none'; usb 'none'; serial 'none'; hid 'none'; bluetooth 'none'; accelerometer 'none'; gyroscope 'none'; magnetometer 'none'" style={{ height: look.height, background: look.bg || undefined }}/>;
}
