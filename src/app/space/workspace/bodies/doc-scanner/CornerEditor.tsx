"use client";
import { useRef, useState, type PointerEvent } from "react";
import { clamp } from "../collage/local-images.tsx";
import { validCorners, type Corners } from "./engine.ts";
const LABELS = ["Top left", "Top right", "Bottom right", "Bottom left"];
export default function CornerEditor({ url, corners, disabled, onChange }: {
    url: string;
    corners: Corners;
    disabled: boolean;
    onChange: (corners: Corners) => void;
}) {
    const [loupe, setLoupe] = useState<{
        x: number;
        y: number;
    } | null>(null);
    const root = useRef<HTMLDivElement>(null), drag = useRef<{
        id: number;
        index: number;
        x: number;
        y: number;
        corners: Corners;
    } | null>(null);
    function change(index: number, x: number, y: number, from = corners) {
        const next = from.map((point, i) => i === index ? { x: clamp(x, 0, 1), y: clamp(y, 0, 1) } : point) as Corners;
        if (validCorners(next)) {
            setLoupe(next[index]);
            onChange(next);
        }
    }
    function move(event: PointerEvent<HTMLButtonElement>) {
        const start = drag.current, box = root.current?.getBoundingClientRect();
        if (!start || start.id !== event.pointerId || !box)
            return;
        change(start.index, start.corners[start.index].x + (event.clientX - start.x) / box.width, start.corners[start.index].y + (event.clientY - start.y) / box.height, start.corners);
    }
    return <div className="ds-source" ref={root}><img className="stu-media" src={url} alt="Source page with adjustable corners" draggable={false}/>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points={corners.map(point => `${point.x * 100},${point.y * 100}`).join(" ")}/></svg>
    {loupe && <div className="ds-loupe" aria-hidden="true" style={{ left: loupe.x > .5 ? 8 : "auto", right: loupe.x > .5 ? "auto" : 8, top: loupe.y > .5 ? 8 : "auto", bottom: loupe.y > .5 ? "auto" : 8 }}><img src={url} alt="" draggable={false} style={{ width: `${(root.current?.clientWidth ?? 100) * 3}px`, height: `${(root.current?.clientHeight ?? 100) * 3}px`, left: `${48 - loupe.x * (root.current?.clientWidth ?? 100) * 3}px`, top: `${48 - loupe.y * (root.current?.clientHeight ?? 100) * 3}px` }}/><i /></div>}
    {corners.map((point, index) => <button key={index} type="button" className="ds-corner" onBlur={() => setLoupe(null)} disabled={disabled} aria-label={`${LABELS[index]} corner`} style={{ left: `${point.x * 100}%`, top: `${point.y * 100}%` }} onPointerDown={event => {
                if (!event.isPrimary || (event.pointerType === "mouse" && event.button !== 0))
                    return;
                event.preventDefault();
                event.stopPropagation();
                event.currentTarget.setPointerCapture(event.pointerId);
                setLoupe(point);
                drag.current = { id: event.pointerId, index, x: event.clientX, y: event.clientY, corners };
            }} onPointerMove={move} onPointerUp={() => { drag.current = null; setLoupe(null); }} onPointerCancel={() => { drag.current = null; setLoupe(null); }} onLostPointerCapture={() => { drag.current = null; setLoupe(null); }} onKeyDown={event => {
                const dx = event.key === "ArrowLeft" ? -.005 : event.key === "ArrowRight" ? .005 : 0, dy = event.key === "ArrowUp" ? -.005 : event.key === "ArrowDown" ? .005 : 0;
                if (dx || dy) {
                    event.preventDefault();
                    event.stopPropagation();
                    change(index, point.x + dx, point.y + dy);
                }
            }}><i /></button>)}
  </div>;
}
