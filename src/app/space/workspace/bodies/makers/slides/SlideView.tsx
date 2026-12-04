"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { GuideOverlay } from "../design-kit/DesignTools.tsx";
import type { Slide, SlidesDoc } from "./model.ts";
import { slideScene, slideSvg, type TextKey } from "./scene.ts";
export default function SlideView({ doc, slide, edit, thumbnail = false, guides = false }: {
    doc: SlidesDoc;
    slide: Slide;
    edit?: (next: Partial<Slide>) => void;
    thumbnail?: boolean;
    guides?: boolean;
}) {
    const [editing, setEditing] = useState<TextKey | null>(null), [failedImage, setFailedImage] = useState(""), input = useRef<HTMLTextAreaElement>(null);
    useEffect(() => { setEditing(null); }, [slide.id, slide.layout]);
    useEffect(() => {
        if (editing)
            input.current?.focus({ preventScroll: true });
    }, [editing]);
    const scene = slideScene(doc, slide), display = { ...scene, image: undefined, texts: scene.texts.filter(t => !edit || t.key !== editing) };
    return <div className="sld-art" style={{ aspectRatio: `${scene.width} / ${scene.height}`, ...(thumbnail ? { width: 74 * scene.width / scene.height, height: 74 } : {}) }}>
    <div className="sld-vector" dangerouslySetInnerHTML={{ __html: slideSvg(display, slide.title || "Untitled slide") }}/>
    {scene.image?.src && (failedImage === scene.image.src ? <span className="sld-image-empty" role="status">{thumbnail ? "Image unavailable" : "This image could not be read. Replace it with a fresh JPEG or PNG."}</span> : <img className="sld-view-image" src={scene.image.src} alt="" draggable={false} style={{ left: `${scene.image.x / scene.width * 100}%`, top: `${scene.image.y / scene.height * 100}%`, width: `${scene.image.w / scene.width * 100}%`, height: `${scene.image.h / scene.height * 100}%` }} onError={() => setFailedImage(scene.image!.src)}/>)}
    {edit && scene.texts.map(box => {
            const style: CSSProperties = { left: `${box.x / scene.width * 100}%`, top: `${box.y / scene.height * 100}%`, width: `${box.w / scene.width * 100}%`, height: `${box.h / scene.height * 100}%`, fontSize: `${Math.max(box.size, 24) / scene.width * 100}cqw`, fontFamily: box.font, fontWeight: box.bold ? 700 : 400, lineHeight: 1.24, textAlign: box.align, color: box.color };
            const label = box.key === "bullets" ? "Bullets, one per line" : box.key === "body" ? (slide.layout === "quote" ? "Quote" : "Left column") : box.key === "subtitle" ? (slide.layout === "quote" ? "Attribution" : slide.layout === "image" ? "Caption" : "Subtitle") : "Title";
            return editing === box.key ? <textarea key={box.key} ref={input} className="sld-inline" style={{ ...style, fontSize: `max(16px,${box.size / scene.width * 100}cqw)` }} aria-label={label} value={box.key === "bullets" ? slide.bullets.join("\n") : slide[box.key]} placeholder={label} maxLength={box.key === "title" ? 160 : box.key === "subtitle" ? 300 : box.key === "body" ? 2400 : 3207} onKeyDown={e => {
                    if (e.key.length === 1 || ["Backspace", "Delete", "Enter"].includes(e.key))
                        e.stopPropagation();
                }} onChange={e => edit(box.key === "bullets" ? { bullets: e.target.value.split("\n").slice(0, 8).map(s => s.slice(0, 400)) } : { [box.key]: e.target.value })} onBlur={() => setEditing(null)}/> : <button key={box.key} type="button" className="sld-edit-area" style={style} aria-label={`Edit ${label.toLowerCase()}`} onClick={() => setEditing(box.key)}>{!box.paragraphs.some(p => p.text) && <span>{label}</span>}</button>;
        })}
    {guides && !thumbnail && <GuideOverlay width={scene.width} height={scene.height} inset={72} columns={slide.layout === "two" ? 2 : 3}/>}
    {!thumbnail && scene.image && !scene.image.src && <div className="sld-image-empty" style={{ color: scene.texts[0]?.color }}>Add your own image below</div>}
  </div>;
}
