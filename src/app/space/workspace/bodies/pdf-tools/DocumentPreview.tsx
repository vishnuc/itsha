"use client";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { IconBtn, SK } from "../studio/Studio.tsx";
import { dimensions, reason, type Session } from "./engine.ts";
import { pageImage, type Compression } from "./operations.ts";
export default function DocumentPreview({ session: s, index, onIndex, compression, overlay }: {
    session: Session;
    index: number;
    onIndex: (index: number) => void;
    compression?: Compression;
    overlay?: ReactNode;
}) {
    const [url, setUrl] = useState(""), [error, setError] = useState(""), [loading, setLoading] = useState(false);
    const [compare, setCompare] = useState(false), [actual, setActual] = useState(false);
    const page = s.pages[index] ?? s.pages[0];
    useEffect(() => {
        if (!page || s.task) {
            setUrl("");
            setLoading(false);
            setError("");
            return;
        }
        const controller = new AbortController();
        let objectUrl = "";
        setError("");
        setLoading(true);
        setUrl("");
        const timer = setTimeout(() => {
            void pageImage(s, page, controller.signal, compression?.method === "raster" ? compression.dpi : 110, compression?.method === "raster" && !compare ? compression.quality / 100 : undefined)
                .then(blob => {
                if (!controller.signal.aborted) {
                    objectUrl = URL.createObjectURL(blob);
                    setUrl(objectUrl);
                    setLoading(false);
                }
            })
                .catch(e => {
                if (!controller.signal.aborted) {
                    setError(reason(e));
                    setLoading(false);
                }
            });
        }, 320);
        return () => {
            clearTimeout(timer);
            controller.abort();
            if (objectUrl)
                URL.revokeObjectURL(objectUrl);
        };
    }, [s, s.version, page, compression?.method, compression?.dpi, compression?.quality, compare]);
    if (!page)
        return <p className="stu-note">Add a PDF to preview your edits.</p>;
    const [w, h] = dimensions(page);
    return <div className="pt-document">
    <div className="pt-preview-toolbar">
      <IconBtn icon={SK.left} label="Previous preview page" disabled={!!s.task || index <= 0} onClick={() => onIndex(index - 1)}/>
      <span>Page {index + 1} of {s.pages.length}</span>
      <IconBtn icon={SK.right} label="Next preview page" disabled={!!s.task || index >= s.pages.length - 1} onClick={() => onIndex(index + 1)}/>
      <IconBtn icon={actual ? SK.fit : SK.zoomIn} label={actual ? "Fit preview" : "Inspect full resolution"} pressed={actual} onClick={() => setActual(!actual)}/>
      {compression?.method === "raster" && <IconBtn icon={SK.compare} label="Show before compression" pressed={compare} onClick={() => setCompare(!compare)}/>}
    </div>
    <div className="pt-document-scroll" data-actual={actual || undefined} aria-busy={loading}>
      {error ? <p className="pt-preview-error" role="status">{error}</p> : <div className="pt-document-paper" style={{ "--pt-page-ratio": w / h } as CSSProperties}>
        {url ? <img src={url} alt={`Export preview, page ${index + 1}${compression?.method === "raster" ? compare ? ", before compression" : ", after compression" : ""}`}/>
                : <span className="pt-preview-wait" role="status">{s.task ? "Working…" : "Preparing preview…"}</span>}
        {url && overlay}
      </div>}
    </div>
    {compression?.method === "raster" && <p className="stu-note center">{compare ? "Before compression" : `After compression · ${compression.dpi} DPI · ${compression.quality}% JPEG`}</p>}
  </div>;
}
