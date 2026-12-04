"use client";
import { useEffect, useRef, useState } from "react";
import { IconBtn, SK } from "../../studio/Studio.tsx";
import { CARD_H, CARD_W, type TreeLayout } from "./tree-layout.ts";
type Camera = {
    x: number;
    y: number;
    scale: number;
};
export default function TreeView({ layout, selected, onSelect }: {
    layout: TreeLayout;
    selected: string;
    onSelect: (id: string) => void;
}) {
    const stage = useRef<HTMLDivElement>(null), [camera, setCamera] = useState<Camera>({ x: 0, y: 0, scale: 1 }), cameraRef = useRef(camera);
    cameraRef.current = camera;
    const pointers = useRef(new Map<number, {
        x: number;
        y: number;
    }>()), gesture = useRef<{
        points: {
            x: number;
            y: number;
        }[];
        camera: Camera;
    } | null>(null);
    const change = (next: Camera) => { cameraRef.current = next; setCamera(next); };
    const fit = () => {
        const el = stage.current;
        if (!el?.clientWidth || !el.clientHeight)
            return;
        const scale = Math.max(.01, Math.min(1.3, (el.clientWidth - 24) / layout.width, (el.clientHeight - 24) / layout.height));
        change({ scale, x: (el.clientWidth - layout.width * scale) / 2, y: (el.clientHeight - layout.height * scale) / 2 });
    };
    useEffect(() => {
        const el = stage.current;
        if (!el)
            return;
        const observer = new ResizeObserver(fit);
        observer.observe(el);
        fit();
        return () => observer.disconnect();
    }, [layout.width, layout.height]);
    const zoom = (by: number) => {
        const el = stage.current;
        if (!el)
            return;
        const old = cameraRef.current, scale = Math.max(.01, Math.min(3, old.scale * by)), ratio = scale / old.scale;
        change({ scale, x: el.clientWidth / 2 - (el.clientWidth / 2 - old.x) * ratio, y: el.clientHeight / 2 - (el.clientHeight / 2 - old.y) * ratio });
    };
    const focus = () => {
        const node = layout.nodes.find(n => n.person.id === selected), el = stage.current;
        if (!node || !el?.clientWidth)
            return;
        const scale = Math.min(1.3, (el.clientWidth - 32) / CARD_W);
        change({ scale, x: el.clientWidth / 2 - (node.x + CARD_W / 2) * scale, y: el.clientHeight / 2 - (node.y + CARD_H / 2) * scale });
    };
    useEffect(() => { focus(); }, [selected, layout.width, layout.height]);
    const press = useRef<{
        x: number;
        y: number;
        id: string;
        moved: boolean;
        touch: boolean;
    } | null>(null);
    const resetGesture = () => { gesture.current = pointers.current.size ? { points: [...pointers.current.values()], camera: { ...cameraRef.current } } : null; };
    return <div className="ft-diagram">
    <div className="stu-toolbar" role="group" aria-label="Tree navigation">
      <IconBtn icon={SK.zoomOut} label="Zoom out" onClick={() => zoom(1 / 1.3)}/>
      <IconBtn icon={SK.zoomIn} label="Zoom in" onClick={() => zoom(1.3)}/>
      <IconBtn icon={SK.fit} label="Fit" onClick={fit}/>
      <IconBtn icon={SK.person} label="Focus person" disabled={!selected} onClick={focus}/>
      <span className="stu-meta">{Math.round(camera.scale * 100)}%</span>
    </div>
    <div ref={stage} className="ft-stage" aria-label="Family diagram. Drag the background to pan." onPointerDown={e => {
            if (e.pointerType === "mouse" && e.button !== 0 || pointers.current.size >= 2)
                return;
            e.preventDefault();
            if (!pointers.current.size)
                press.current = { x: e.clientX, y: e.clientY, id: (e.target as Element).closest("[data-person]")?.getAttribute("data-person") || "", moved: false, touch: e.pointerType !== "mouse" };
            else if (press.current)
                press.current.moved = true;
            pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            e.currentTarget.setPointerCapture(e.pointerId);
            resetGesture();
        }} onPointerMove={e => {
            if (!pointers.current.has(e.pointerId) || !gesture.current)
                return;
            if (press.current && !press.current.moved) {
                if (Math.hypot(e.clientX - press.current.x, e.clientY - press.current.y) < (press.current.touch ? 8 : 3))
                    return;
                press.current.moved = true;
            }
            pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            const points = [...pointers.current.values()], start = gesture.current, el = stage.current!;
            if (e.pointerType !== "mouse" && points.length > 1 && start.points.length > 1) {
                const distance = (p: {
                    x: number;
                    y: number;
                }[]) => Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
                const rect = el.getBoundingClientRect(), sx = (start.points[0].x + start.points[1].x) / 2 - rect.left, sy = (start.points[0].y + start.points[1].y) / 2 - rect.top;
                const scale = Math.max(.01, Math.min(3, start.camera.scale * distance(points) / Math.max(1, distance(start.points)))), ratio = scale / start.camera.scale;
                change({ scale, x: (points[0].x + points[1].x) / 2 - rect.left - (sx - start.camera.x) * ratio, y: (points[0].y + points[1].y) / 2 - rect.top - (sy - start.camera.y) * ratio });
            }
            else
                change({ ...start.camera, x: start.camera.x + points[0].x - start.points[0].x, y: start.camera.y + points[0].y - start.points[0].y });
        }} onPointerUp={e => {
            if (!pointers.current.has(e.pointerId))
                return;
            const p = press.current;
            if (p && !p.moved && p.id)
                onSelect(p.id);
            press.current = null;
            pointers.current.delete(e.pointerId);
            resetGesture();
            if (e.currentTarget.hasPointerCapture(e.pointerId))
                e.currentTarget.releasePointerCapture(e.pointerId);
        }} onPointerCancel={e => { press.current = null; pointers.current.delete(e.pointerId); resetGesture(); }} onLostPointerCapture={e => { press.current = null; pointers.current.delete(e.pointerId); resetGesture(); }}>
      <div className="ft-world" style={{ width: layout.width, height: layout.height, transform: `translate(${camera.x}px,${camera.y}px) scale(${camera.scale})` }}>
        <svg width={layout.width} height={layout.height} aria-hidden="true"><g fill="none" stroke="var(--ws-muted)" strokeWidth="1.5">{layout.paths.map((d, i) => <path key={i} d={d}/>)}</g></svg>
        {layout.nodes.map(({ person, x, y }) => <button type="button" key={person.id} className="ft-person" data-person={person.id} title={[person.name || "Unnamed person", person.born, person.died].filter(Boolean).join(" · ")} aria-pressed={selected === person.id} style={{ left: x, top: y, width: CARD_W, height: CARD_H }} onClick={e => {
                if (e.detail === 0)
                    onSelect(person.id);
            }}>
          <strong>{person.name || "Unnamed person"}</strong><small>{[person.born ? `b. ${person.born}` : "", person.died ? `d. ${person.died}` : ""].filter(Boolean).join(" · ") || "Dates unknown"}</small>
        </button>)}
      </div>
    </div>
    <p className="mk-note">Ancestors appear above descendants.</p>
  </div>;
}
