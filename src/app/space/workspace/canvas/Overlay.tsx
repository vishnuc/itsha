"use client";
import { useEffect, useRef } from "react";
import { canRotate, style, isSection, local_2ad1ab77a494, isGeo, isInk, type El, type Side } from "./doc.ts";
import { SIDES, toWorld, outline as shapeOutline, sidePoint, union, type Box } from "./geom.ts";
import { boxOf, routeOf, useEditor, type Editor, type State } from "./editor.ts";
import { waypoints, touchScreen } from "./input.ts";
const SIDE_LABEL: Record<Side, string> = { t: "above", r: "to the right", b: "below", l: "to the left" };
export function Overlay({ editor, coarse }: {
    editor: Editor;
    coarse: boolean;
}) {
    const s = useEditor(editor, (x: State) => x);
    const { camera: c, doc } = s;
    const sx = (x: number) => (x + c.x) * c.z, sy = (y: number) => (y + c.y) * c.z;
    const scr = (b: Box): Box => ({ x: sx(b.x), y: sy(b.y), w: b.w * c.z, h: b.h * c.z });
    const sel = s.selection.map(id => doc.elements.find(e => e.id === id)).filter((e): e is El => !!e && !e.hidden);
    const calm = !s.gesture && !s.editing && s.canEdit && s.ready;
    const resizable = sel.filter(e => !e.locked && !local_2ad1ab77a494(e));
    const union0 = union(sel.map(e => boxOf(doc, e)));
    const box = union0 ? scr(union0) : null;
    const localSingle = resizable.length === 1 && sel.length === 1 ? resizable[0] : undefined;
    const resizeUnion = union(resizable.map(e => boxOf(doc, e))), resizeBox = localSingle ? scr(localSingle) : resizeUnion ? scr(resizeUnion) : null;
    const hover = s.hover && !s.selection.includes(s.hover) ? doc.elements.find(e => e.id === s.hover) : undefined;
    const single = sel.length === 1 ? sel[0] : undefined;
    const fingertip = coarse && !!box && (box.w < 44 || box.h < 44), speck = !!box && (box.w < 24 || box.h < 24);
    const quick = calm && !speck && editor.mode === "flow" && single && !single.locked && !single.rotation && (isGeo(single) || single.kind === "sticky") && s.tool === "select";
    const handles = calm && !fingertip && resizable.length > 0 && box && !(single && local_2ad1ab77a494(single)) && s.tool === "select";
    const hs = coarse ? ["nw", "ne", "se", "sw"] : ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
    const tiny = box && (box.w < 28 || box.h < 28);
    const target = s.preview?.to ? doc.elements.find(e => e.id === s.preview!.to!.id) : undefined;
    const used = new Set<Side>();
    if (quick && single)
        for (const e of doc.elements) {
            if (!local_2ad1ab77a494(e) || (e.from !== single.id && e.to !== single.id))
                continue;
            const r = routeOf(doc, e), p = e.from === single.id ? r.start : r.end;
            let best: Side = "t", d = Infinity;
            for (const side of SIDES) {
                const q = sidePoint(single, side), dd = Math.hypot(q.x - p.x, q.y - p.y);
                if (dd < d) {
                    d = dd;
                    best = side;
                }
            }
            used.add(best);
        }
    const outline = (e: El, cls: string, key?: string) => {
        if (local_2ad1ab77a494(e)) {
            const r = routeOf(doc, e);
            const pts = r.samples ?? (r.curve ? sampleCubic(r.curve) : r.pts);
            return <polyline key={key ?? e.id} className={cls} points={pts.map(p => `${sx(p.x)},${sy(p.y)}`).join(" ")}/>;
        }
        const b = scr(e), rotation = e.rotation ?? 0;
        if (cls === "cv-hover" && isGeo(e))
            return <path key={key ?? e.id} className={cls} transform={`translate(${b.x} ${b.y}) rotate(${rotation} ${b.w / 2} ${b.h / 2}) scale(${c.z})`} d={shapeOutline(e.kind, e.w, e.h)} vectorEffect="non-scaling-stroke"/>;
        return <rect key={key ?? e.id} className={cls} transform={rotation ? `rotate(${rotation} ${b.x + b.w / 2} ${b.y + b.h / 2})` : undefined} x={b.x - .5} y={b.y - .5} width={b.w + 1} height={b.h + 1} rx={isSection(e) ? 12 * c.z : 3}/>;
    };
    return <div className="cv-overlay" aria-hidden={!quick && !handles}>
    <svg className="cv-ov" width="100%" height="100%">
      {hover && s.tool === "select" && !coarse && !s.gesture && outline(hover, "cv-hover")}
      {sel.map(e => outline(e, e.locked ? "cv-sel locked" : "cv-sel"))}
      {sel.length > 1 && box && <rect className="cv-sel-box" x={box.x - 4} y={box.y - 4} width={box.w + 8} height={box.h + 8} rx={4}/>}
      {s.marquee && (() => { const m = scr(s.marquee); return <rect className="cv-marquee" x={m.x} y={m.y} width={m.w} height={m.h}/>; })()}
      {s.lasso && <polyline className="cv-lasso" points={s.lasso.map(p => `${sx(p.x)},${sy(p.y)}`).join(" ")}/>}
      {s.guides.map((g, i) => g.axis === "x"
            ? <line key={i} className="cv-guide" x1={sx(g.at)} x2={sx(g.at)} y1={sy(g.from) - 6} y2={sy(g.to) + 6}/>
            : <line key={i} className="cv-guide" y1={sy(g.at)} y2={sy(g.at)} x1={sx(g.from) - 6} x2={sx(g.to) + 6}/>)}
      {target && outline(target, "cv-target", "target")}
      {target && SIDES.map(side => { const p = sidePoint(target, side), on = s.preview?.to?.side === side; return <circle key={side} className={`cv-magnet${on ? " on" : ""}`} cx={sx(p.x)} cy={sy(p.y)} r={on ? 5.5 : 4}/>; })}
    </svg>
    <LaserTrail editor={editor}/>
    {handles && resizeBox && hs.filter(h => !tiny || h.length === 2).map(h => {
            const x = h.includes("w") ? 0 : h.includes("e") ? resizeBox.w : resizeBox.w / 2, y = h.includes("n") ? 0 : h.includes("s") ? resizeBox.h : resizeBox.h / 2;
            const p = localSingle ? toWorld(localSingle, { x: x / c.z, y: y / c.z }) : null;
            const left = p ? sx(p.x) : resizeBox.x + x, top = p ? sy(p.y) : resizeBox.y + y, rotate = `${localSingle?.rotation ?? 0}deg`;
            if (h.length === 1) {
                const along = h === "n" || h === "s", len = (along ? resizeBox.w : resizeBox.h) - 20;
                if (len < 8)
                    return null;
                const w = along ? len : 10, ht = along ? 10 : len;
                return <div key={h} className={`cv-handle cv-side h-${h}`} data-handle={h} style={{ left, top, width: w, height: ht, margin: `${-ht / 2}px 0 0 ${-w / 2}px`, rotate }}/>;
            }
            return <div key={h} className={`cv-handle h-${h}`} data-handle={h} style={{ left, top, rotate }}/>;
        })}
    {calm && handles && editor.mode === "draw" && sel.every(e => canRotate(e) && !e.locked) && resizeBox && (() => {
            const p = localSingle ? toWorld(localSingle, { x: localSingle.w / 2, y: -30 / c.z }) : { x: union0!.x + union0!.w / 2, y: union0!.y - 30 / c.z };
            return <div className="cv-rotate" data-rotate="" style={{ left: sx(p.x), top: sy(p.y) }}/>;
        })()}
    {calm && single && local_2ad1ab77a494(single) && !single.locked && s.tool === "select" && (() => {
            const r = routeOf(doc, single);
            if (style(single).route === "elbow")
                return null;
            const via = waypoints(single), pts = [r.start, ...via, r.end];
            return <>{via.map((p, i) => <div key={`v${i}`} className="cv-waypoint" data-waypoint={i} data-for={single.id} style={{ left: sx(p.x), top: sy(p.y) }}/>)}
        {via.length < 16 && pts.slice(1).map((p, i) => {
                    const curve = r.curves?.[i] ?? (!via.length ? r.curve : undefined);
                    const mid = curve ? { x: (curve[0].x + 3 * curve[1].x + 3 * curve[2].x + curve[3].x) / 8, y: (curve[0].y + 3 * curve[1].y + 3 * curve[2].y + curve[3].y) / 8 } : { x: (pts[i].x + p.x) / 2, y: (pts[i].y + p.y) / 2 };
                    return <div key={`m${i}`} className="cv-midpoint" data-midpoint={i} data-for={single.id} style={{ left: sx(mid.x), top: sy(mid.y) }}>+</div>;
                })}</>;
        })()}
    {calm && single && local_2ad1ab77a494(single) && !single.locked && (["a", "b"] as const).map(which => {
            const r = routeOf(doc, single), p = which === "a" ? r.start : r.end;
            return <div key={which} className="cv-end" data-end={which} data-for={single.id} style={{ left: sx(p.x), top: sy(p.y) }}/>;
        })}
    {quick && single && SIDES.filter(side => !used.has(side)).map(side => {
            const b = scr(single), gap = coarse ? 30 : 22, reach = coarse ? 22 : 14;
            const pos = side === "t" ? { left: b.x + b.w / 2, top: b.y - gap } : side === "b" ? { left: b.x + b.w / 2, top: b.y + b.h + gap } : side === "l" ? { left: b.x - gap, top: b.y + b.h / 2 } : { left: b.x + b.w + gap, top: b.y + b.h / 2 };
            if (doc.elements.some(e => e.id !== single.id && !e.hidden && !local_2ad1ab77a494(e) && !isSection(e) && !isInk(e) && (() => { const o = scr(e); return pos.left + reach > o.x && pos.left - reach < o.x + o.w && pos.top + reach > o.y && pos.top - reach < o.y + o.h; })()))
                return null;
            return <button key={side} type="button" className="cv-quick" data-quick={side} data-for={single.id} style={pos} aria-label={`Add a connected shape ${SIDE_LABEL[side]}`} title={`Add a connected shape ${SIDE_LABEL[side]}`} onClick={e => {
                    if (e.detail === 0)
                        editor.quickCreate(single.id, side);
                }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7v10M7 12h10"/></svg>
      </button>;
        })}
  </div>;
}
function sampleCubic(c: [
    {
        x: number;
        y: number;
    },
    {
        x: number;
        y: number;
    },
    {
        x: number;
        y: number;
    },
    {
        x: number;
        y: number;
    }
]) {
    const out = [];
    for (let i = 0; i <= 20; i++) {
        const t = i / 20, u = 1 - t;
        out.push({ x: u ** 3 * c[0].x + 3 * u * u * t * c[1].x + 3 * u * t * t * c[2].x + t ** 3 * c[3].x, y: u ** 3 * c[0].y + 3 * u * u * t * c[1].y + 3 * u * t * t * c[2].y + t ** 3 * c[3].y });
    }
    return out;
}
export { touchScreen };
function LaserTrail({ editor }: {
    editor: Editor;
}) {
    const layer = useRef<SVGGElement>(null);
    useEffect(() => {
        let frame = 0;
        const draw = () => {
            frame = 0;
            const g = layer.current;
            if (!g)
                return;
            const now = performance.now(), pts = editor.laserPoints;
            while (pts.length && now - pts[0].t > 1100)
                pts.shift();
            const frag = document.createDocumentFragment();
            for (let i = 0; i < pts.length; i++) {
                const a = editor.toScreen(pts[pts[i].move ? i : Math.max(0, i - 1)]), b = editor.toScreen(pts[i]), age = now - pts[i].t;
                const opacity = editor.laserActive ? Math.max(0, 1 - age / 400) : Math.max(0, 1 - (editor.laserReleasedAt - pts[i].t) / 400) * Math.max(0, 1 - (now - editor.laserReleasedAt) / 1000);
                if (!opacity)
                    continue;
                const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
                path.setAttribute("d", `M${a.x} ${a.y}L${b.x + .01} ${b.y}`);
                path.setAttribute("opacity", String(opacity));
                frag.append(path);
            }
            g.replaceChildren(frag);
            if (pts.length)
                frame = requestAnimationFrame(draw);
        };
        const wake = () => {
            if (!frame)
                frame = requestAnimationFrame(draw);
        };
        const off = editor.subscribeLaser(wake);
        wake();
        return () => {
            off();
            if (frame)
                cancelAnimationFrame(frame);
        };
    }, [editor]);
    return <svg className="cv-laser" width="100%" height="100%" aria-hidden="true"><g ref={layer}/></svg>;
}
