"use client";
import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { PanelMaximiseContext } from "../PanelMaximise.tsx";
import { hasLabel, imageUrl, local_2ad1ab77a494, isGeo, make, sanitize, type Side, type GeoKind } from "./doc.ts";
import { route } from "./geom.ts";
import { boxOf, byId, useEditor, type Editor, type Tool } from "./editor.ts";
import { attachInput, isField, keyboardUp } from "./input.ts";
import { Scene, useLiveInk } from "./Scene.tsx";
import { Overlay } from "./Overlay.tsx";
import { BackToContent, ContextBar, Empty, PopHost, ShapePicker, Toast, Toolbar, Zoom } from "./Chrome.tsx";
import { fitted } from "./text.ts";
import { fromMermaid, isMermaid } from "./mermaid.ts";
import { paint } from "./paint.ts";
import "./canvas.css";
import "./studio-canvas.css";
const FLOW_KEYS: Record<string, [
    Tool,
    GeoKind?
]> = { v: ["select"], h: ["hand"], p: ["pen"], m: ["highlighter"], r: ["geo"], k: ["laser"], f: ["section"], n: ["sticky"], a: ["local_c08c6acfff81"], o: ["geo", "ellipse"], d: ["geo", "diamond"], s: ["sticky"], t: ["text"], c: ["local_c08c6acfff81"], x: ["local_c08c6acfff81"] };
const DRAW_KEYS: Record<string, [
    Tool,
    GeoKind?
]> = { v: ["select"], h: ["hand"], p: ["pen"], b: ["pen"], m: ["highlighter"], e: ["eraser"], k: ["laser"], f: ["section"], n: ["sticky"], d: ["geo", "diamond"], r: ["geo", "rectangle"], o: ["geo", "ellipse"], l: ["line"], a: ["arrow"], t: ["text"], s: ["sticky"] };
export function CanvasEditor({ editor, header, label, status }: {
    editor: Editor;
    header: ReactNode;
    label: string;
    status?: ReactNode;
}) {
    const root = useRef<HTMLDivElement>(null), view = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null), grid = useRef<HTMLDivElement>(null), livePath = useRef<SVGPathElement>(null);
    const live = useLiveInk(editor, livePath);
    const [coarse, setCoarse] = useState(false), [narrow, setNarrow] = useState(false);
    const tool = useEditor(editor, s => s.tool), bg = useEditor(editor, s => s.doc.bg), canEdit = useEditor(editor, s => s.canEdit);
    const pointer = useRef<{
        x: number;
        y: number;
    } | null>(null);
    const [host, setHost] = useState<HTMLElement | null>(null);
    const rootRef = useCallback((el: HTMLDivElement | null) => { root.current = el; setHost(el); }, []);
    useLayoutEffect(() => {
        const apply = (c: {
            x: number;
            y: number;
            z: number;
        }) => {
            if (world.current)
                world.current.style.transform = `scale(${c.z}) translate(${c.x}px,${c.y}px)`;
            const g = grid.current;
            if (!g)
                return;
            let step = 20 * c.z;
            while (step < 12)
                step *= 5;
            g.style.backgroundSize = `${step}px ${step}px`;
            g.style.backgroundPosition = `${c.x * c.z}px ${c.y * c.z}px`;
            g.style.setProperty("--cv-dot", `${Math.min(1.4, Math.max(0.9, c.z))}px`);
        };
        editor.bind({ onCamera: apply, focusRoot: () => root.current?.focus({ preventScroll: true }), viewport: view.current ?? undefined });
        return () => editor.unbind();
    }, [editor]);
    useLayoutEffect(() => {
        const el = view.current!;
        const measure = () => {
            const w = el.clientWidth, h = el.clientHeight;
            if (!w || !h)
                return;
            setNarrow(w < 540);
            editor.measured(w, h);
        };
        measure();
        const ro = new ResizeObserver(measure);
        ro.observe(el);
        return () => ro.disconnect();
    }, [editor]);
    const maximised = useContext(PanelMaximiseContext)?.maximised ?? false;
    const wasMaximised = useRef(maximised);
    useLayoutEffect(() => {
        const restored = wasMaximised.current && !maximised;
        wasMaximised.current = maximised;
        if (!restored)
            return;
        editor.reframe();
        const frame = requestAnimationFrame(() => editor.reframe());
        return () => cancelAnimationFrame(frame);
    }, [editor, maximised]);
    useEffect(() => {
        const m = matchMedia("(pointer: coarse)"), set = () => setCoarse(m.matches);
        set();
        m.addEventListener("change", set);
        return () => m.removeEventListener("change", set);
    }, []);
    useEffect(() => attachInput(view.current!, editor, live, {
        edit: id => { flushSync(() => editor.set({ editing: id, selection: [id] })); },
        menuAt: () => editor.set({ menu: "more" }),
    }), [editor, live]);
    useEffect(() => {
        let finger = false;
        const press = (e: Event) => {
            if (e.type === "pointerdown") {
                finger = (e as PointerEvent).pointerType === "touch";
                if (finger)
                    return;
            }
            else if (!finger)
                return;
            const r = root.current, t = e.target instanceof Element ? e.target : null;
            if (!r || !t || view.current?.contains(t) || t.closest("[data-cv-ui],textarea.cv-edit,.universal-compose,.uiw,.uiw-bar"))
                return;
            const s = editor.state;
            if (s.editing && !(finger && keyboardUp(r))) {
                editor.finishEditing();
                if (r.contains(t))
                    editor.focusRoot?.();
            }
            if (!r.contains(t) && s.tool !== "select" && s.tool !== "hand" && s.tool !== "laser")
                editor.doneWithTool();
        };
        document.addEventListener("pointerdown", press, true);
        document.addEventListener("click", press, true);
        return () => { document.removeEventListener("pointerdown", press, true); document.removeEventListener("click", press, true); };
    }, [editor]);
    useEffect(() => {
        const onPaste = (e: ClipboardEvent) => {
            const el = root.current;
            if (!el || !el.contains(document.activeElement) || isField(document.activeElement) || !editor.state.canEdit || !editor.state.ready || editor.state.editing)
                return;
            const text = e.clipboardData?.getData("text/plain") ?? "";
            e.preventDefault();
            const at = pointer.current ? editor.toWorld(pointer.current.x, pointer.current.y) : editor.toWorld(editor.size.w / 2, editor.size.h / 2);
            try {
                const data = JSON.parse(text || localStorage.getItem("itsha-canvas-clipboard") || "null");
                if (data?.itshaCanvas === 2 && Array.isArray(data.elements)) {
                    const clean = sanitize({ version: 2, id: "clipboard", title: "", bg: "none", elements: data.elements });
                    if (clean?.elements.length) {
                        editor.paste(clean.elements, at);
                        return;
                    }
                }
            }
            catch { }
            if (isMermaid(text)) {
                const els = fromMermaid(text, at);
                if (els?.length) {
                    editor.add(els, { select: false });
                    editor.set({ selection: els.filter(x => !local_2ad1ab77a494(x)).map(x => x.id) });
                    editor.notice(`Added ${els.filter(x => !local_2ad1ab77a494(x)).length} ${(els.filter(x => !local_2ad1ab77a494(x)).length) === 1 ? "shape" : "shapes"} from the pasted flowchart.`);
                    return;
                }
            }
            if (e.clipboardData?.files.length && !text) {
                editor.notice("Pictures from your device can't be placed here yet — paste a picture's web address instead.");
                return;
            }
            const url = imageUrl(text.trim());
            if (url && /\.(png|jpe?g|gif|webp|avif|svg)([?#]|$)/i.test(url)) {
                void placeImage(url, at);
                return;
            }
            if (text.trim()) {
                const t = editor.newShape("text", at);
                t.text = text.slice(0, 4000);
                t.w = Math.min(420, Math.max(160, text.length * 7));
                editor.add([fitted(t)]);
            }
        };
        const placeImage = async (src: string, at: {
            x: number;
            y: number;
        }) => {
            const img = new Image();
            img.referrerPolicy = "no-referrer";
            const ok = await new Promise<boolean>(r => { const t = setTimeout(() => r(false), 12000); img.onload = () => { clearTimeout(t); r(true); }; img.onerror = () => { clearTimeout(t); r(false); }; img.src = src; });
            if (!ok) {
                editor.notice("That picture could not be loaded. Use a direct link to an image.");
                return;
            }
            const w = Math.min(360, img.naturalWidth || 360), h = Math.round(w * (img.naturalHeight || 240) / (img.naturalWidth || 360));
            if (editor.state.canEdit && editor.state.ready)
                editor.add([make("image", { src, x: at.x - w / 2, y: at.y - h / 2, w, h })]);
        };
        document.addEventListener("paste", onPaste);
        return () => document.removeEventListener("paste", onPaste);
    }, [editor]);
    function onKey(e: React.KeyboardEvent) {
        if (e.key === "Escape" && editor.state.editing && !isField(e.target)) {
            e.preventDefault();
            e.stopPropagation();
            editor.finishEditing();
            editor.focusRoot?.();
            return;
        }
        if (e.nativeEvent.isComposing || isField(e.target) || editor.state.editing)
            return;
        if ((e.key === "Enter" || e.key === " ") && (e.target as Element).closest?.("button,[role=button],a"))
            return;
        const s = editor.state, mod = e.metaKey || e.ctrlKey, k = e.key, key = k.toLowerCase(), flow = editor.mode === "flow";
        const stop = () => { e.preventDefault(); e.stopPropagation(); };
        const single = s.selection.length === 1 ? editor.el(s.selection[0]) : undefined;
        if (mod && (k === "=" || k === "+")) {
            stop();
            editor.zoomStep(1);
            return;
        }
        if (mod && k === "-") {
            stop();
            editor.zoomStep(-1);
            return;
        }
        if (mod && k === "0") {
            stop();
            editor.zoomAt(1, editor.size.w / 2, editor.size.h / 2);
            return;
        }
        if (e.shiftKey && (e.code === "Digit1" || k === "!")) {
            stop();
            editor.fit(null, 2);
            return;
        }
        if (e.shiftKey && (e.code === "Digit2" || k === "@")) {
            stop();
            editor.fit(editor.selected().length ? unionOf() : null, 2);
            return;
        }
        if (e.shiftKey && (e.code === "Digit0" || k === ")")) {
            stop();
            editor.zoomAt(1, editor.size.w / 2, editor.size.h / 2);
            return;
        }
        if (k === "Escape") {
            stop();
            if (s.picker || s.menu)
                editor.set({ picker: null, preview: null, menu: null });
            else if (s.gesture)
                editor.cancel();
            else if (s.selection.length)
                editor.set({ selection: [] });
            else if (s.tool !== "select" || s.toolLocked) {
                editor.chooseTool("select");
                editor.set({ toolLocked: false });
            }
            return;
        }
        if (!mod && !e.altKey && !e.shiftKey && (key === "h" || key === "k") && !s.canEdit) {
            stop();
            editor.chooseTool(key === "k" ? "laser" : "hand");
            return;
        }
        if (!s.canEdit || !s.ready)
            return;
        if (mod && key === "z") {
            stop();
            editor.undo(e.shiftKey);
            return;
        }
        if (mod && key === "y") {
            stop();
            editor.undo(true);
            return;
        }
        if (mod && key === "a") {
            stop();
            editor.selectAll();
            return;
        }
        if (mod && e.altKey && key === "c") {
            stop();
            editor.copyStyle();
            return;
        }
        if (mod && e.altKey && key === "v") {
            stop();
            editor.pasteStyle();
            return;
        }
        if (mod && e.altKey && key === "g") {
            stop();
            editor.addSection();
            return;
        }
        if (mod && (k === "]" || k === "[")) {
            stop();
            editor.orderStep(k === "]");
            return;
        }
        if (mod && key === "c") {
            if (editor.copy())
                stop();
            return;
        }
        if (mod && key === "x") {
            if (editor.copy(true))
                stop();
            return;
        }
        if (mod && key === "d") {
            stop();
            editor.duplicateSelection();
            return;
        }
        if (mod && key === "g") {
            stop();
            editor.group(!e.shiftKey);
            return;
        }
        if (mod && e.shiftKey && key === "l") {
            stop();
            editor.lock(!editor.selected().some(x => x.locked));
            return;
        }
        if (mod && k === "Enter" && flow && single && !local_2ad1ab77a494(single)) {
            stop();
            editor.quickCreate(single.id, editor.size.w >= editor.size.h ? "r" : "b");
            return;
        }
        if (k === "Delete" || k === "Backspace") {
            if (s.selection.length) {
                stop();
                editor.deleteSelection();
            }
            return;
        }
        if (k.startsWith("Arrow")) {
            if (!s.selection.length)
                return;
            stop();
            const side: Side = k === "ArrowUp" ? "t" : k === "ArrowDown" ? "b" : k === "ArrowLeft" ? "l" : "r";
            if (flow && single && (isGeo(single) || single.kind === "sticky")) {
                if (mod && !e.altKey) {
                    editor.keyboardCreate(side);
                    return;
                }
                if (e.altKey && !mod) {
                    editor.selectLinked(side);
                    return;
                }
            }
            const n = e.shiftKey ? 10 : 1;
            editor.nudge(side === "l" ? -n : side === "r" ? n : 0, side === "t" ? -n : side === "b" ? n : 0);
            return;
        }
        if (k === "]" && !mod) {
            stop();
            editor.order(true);
            return;
        }
        if (k === "[" && !mod) {
            stop();
            editor.order(false);
            return;
        }
        if (k === "Enter" && single && hasLabel(single) && !single.locked) {
            stop();
            editor.set({ editing: single.id });
            return;
        }
        if (mod || e.altKey)
            return;
        if (single && hasLabel(single) && !single.locked && k.length === 1 && k !== " ") {
            stop();
            editor.editWith(single.id, k);
            return;
        }
        const map = flow ? FLOW_KEYS : DRAW_KEYS, hit = map[key];
        if (hit && !e.shiftKey) {
            stop();
            editor.chooseTool(hit[0], hit[1]);
            return;
        }
    }
    const unionOf = () => {
        const sel = editor.selected();
        if (!sel.length)
            return null;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const e of sel) {
            const b = boxOf(editor.doc, e);
            x0 = Math.min(x0, b.x);
            y0 = Math.min(y0, b.y);
            x1 = Math.max(x1, b.x + b.w);
            y1 = Math.max(y1, b.y + b.h);
        }
        return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    };
    return <PopHost.Provider value={host}><div ref={rootRef} className="cv" data-mode={editor.mode} data-coarse={coarse ? "" : undefined} tabIndex={0} role="application" aria-roledescription={editor.mode === "flow" ? "flowchart canvas" : "drawing canvas"} aria-label={label} onPointerDownCapture={e => setCoarse(e.pointerType !== "mouse")} onKeyDown={onKey} onPointerMove={e => {
            const r = view.current?.getBoundingClientRect();
            if (r)
                pointer.current = { x: e.clientX - r.left, y: e.clientY - r.top };
        }}>
    {header}
    <div ref={view} className="cv-view" data-tool={tool} data-bg={bg} data-readonly={canEdit ? undefined : ""}>
      <div ref={grid} className="cv-bg" aria-hidden="true"/>
      <div ref={world} className="cv-world">
        <Scene editor={editor}/>
        <PreviewEdge editor={editor}/>
        <svg className="cv-live" width="1" height="1" overflow="visible" aria-hidden="true"><path ref={livePath} strokeLinecap="round" strokeLinejoin="round"/></svg>
      </div>
      <Overlay editor={editor} coarse={coarse}/>
      <Empty editor={editor}/>
      <ContextBar editor={editor} coarse={coarse}/>
      <ShapePicker editor={editor}/>
      <Toolbar editor={editor} coarse={coarse} narrow={narrow}/>
      <Zoom editor={editor} compact={narrow || coarse} coarse={coarse}/>
      <BackToContent editor={editor}/>
      <Toast editor={editor}/>
      {status}
      <Announcer editor={editor}/>
    </div>
  </div></PopHost.Provider>;
}
function PreviewEdge({ editor }: {
    editor: Editor;
}) {
    const preview = useEditor(editor, s => s.preview), doc = useEditor(editor, s => s.doc);
    if (!preview || (!preview.from && !preview.a))
        return null;
    const temp = make("arrow", { ...(preview.from ? { from: preview.from.id, fromSide: preview.from.side } : { a: [preview.a!.x, preview.a!.y] as [
                number,
                number
            ] }),
        ...(preview.to ? { to: preview.to.id, toSide: preview.to.side } : { b: [preview.b.x, preview.b.y] as [
                number,
                number
            ] }),
        route: editor.mode === "draw" || editor.state.tool === "line" ? "straight" : editor.state.defaults.route });
    const r = route(temp, byId(doc)), p = paint(temp);
    return <svg className="cv-edge cv-preview" width="1" height="1" overflow="visible" aria-hidden="true"><path d={r.d} fill="none" stroke={p.stroke} strokeWidth={2} strokeDasharray="6 5" strokeLinecap="round"/></svg>;
}
function Announcer({ editor }: {
    editor: Editor;
}) {
    const text = useEditor(editor, s => {
        const m = byId(s.doc), els = s.selection.map(id => m.get(id)).filter(Boolean) as {
            kind: string;
            text?: string;
        }[];
        return !els.length ? "" : els.length > 1 ? `${els.length} objects selected` : `${els[0].kind === "arrow" || els[0].kind === "line" ? "Local_8f0d706fff25" : els[0].kind}${els[0].text ? `: ${els[0].text.slice(0, 80)}` : ""} selected`;
    });
    return <div className="cv-sr" aria-live="polite">{text}</div>;
}
