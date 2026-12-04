"use client";
import { inputSent, inputRefused, useUniversalReceiver } from "../universal-input.tsx";
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { CANVAS_TEXT_MAX, SECTION_TEXT_MAX, SECTION_TITLE, hasLabel, local_2ad1ab77a494, isGeo, isInk, isSection, style, type El } from "./doc.ts";
import { LINE_PX, OUTLINE_PX, databaseRim, fontPx, headPath, outline, outlineDetails, sectionTitleBox, type Route } from "./geom.ts";
import { elInk, inkPath, type P3 } from "./ink.ts";
import { paint } from "./paint.ts";
import { PAD, column, fitted, fontFamily, fontsEpoch, lineHeight, neededHeight, onFontsChange, textWidth, wrap } from "./text.ts";
import { local_ee7d640a388a, local_1dd8250aa950 } from "./export.ts";
import { routeOf, shallow, useEditor, type Editor } from "./editor.ts";
import type { LiveInk } from "./input.ts";
import { Glyph } from "./icons.tsx";
import "./scene.css";
const serverFontsEpoch = () => 0;
const transform = (e: El) => `translate(${e.x}px,${e.y}px)${e.rotation ? ` rotate(${e.rotation}deg)` : ""}`;
export function Scene({ editor }: {
    editor: Editor;
}) {
    const doc = useEditor(editor, s => s.doc);
    const editing = useEditor(editor, s => s.editing);
    const erasing = useEditor(editor, s => s.erasing, shallow);
    const fontEpoch = useSyncExternalStore(onFontsChange, fontsEpoch, serverFontsEpoch);
    const elements = useMemo(() => [...doc.elements.filter(isSection), ...doc.elements.filter(e => !isSection(e))], [doc.elements]);
    const faded = erasing.length ? new Set(erasing) : null;
    return <>{elements.map(e => e.hidden ? null : <Item key={e.id} e={e} r={local_2ad1ab77a494(e) ? routeOf(doc, e) : undefined} editing={editing === e.id} faded={!!faded?.has(e.id)} editor={editor} fontEpoch={fontEpoch}/>)}</>;
}
const Item = memo(function Item({ e, r, editing, faded, editor }: {
    e: El;
    r?: Route;
    editing: boolean;
    faded: boolean;
    editor: Editor;
    fontEpoch: number;
}) {
    const opacity = (faded ? 0.25 : 1) * (e.opacity ?? 1);
    if (local_2ad1ab77a494(e) && r)
        return null;
    if (isSection(e))
        return <Section e={e} editing={editing} opacity={opacity} editor={editor}/>;
    if (isInk(e)) {
        const p = paint(e), ink = elInk(e);
        return <svg className={`cv-ink${e.kind === "highlighter" ? " hl" : ""}`} style={{ transform: transform(e), transformOrigin: `${e.w / 2}px ${e.h / 2}px`, ...(e.kind === "highlighter" ? { "--fade": opacity } : { opacity }) } as CSSProperties} width={Math.max(1, e.w)} height={Math.max(1, e.h)} overflow="visible" aria-hidden="true">
      {ink.filled ? <path d={ink.d} fill={p.stroke}/> : <path d={ink.d} fill="none" stroke={p.stroke} strokeWidth={ink.width} strokeLinecap="round" strokeLinejoin="round"/>}
    </svg>;
    }
    if (e.kind === "image") {
        return <CanvasImage e={e} opacity={opacity}/>;
    }
    const p = paint(e), st = style(e), px = fontPx(e), pad = PAD(e);
    const css = { transform: transform(e), width: e.w, height: e.h, opacity,
        "--lbl": p.text, "--fs": `${px}px`, "--px": `${pad.x}px`, "--py": `${pad.y}px`, "--ta": st.align === "l" ? "left" : st.align === "r" ? "right" : "center",
        "--jc": e.kind === "text" ? "flex-start" : "center", "--fw": e.bold ? 600 : 400, "--col": `${column(e)}px`, "--cv-label-font": fontFamily(e.font), "--cv-label-line": lineHeight(e.font), ...(e.kind === "sticky" ? { background: p.fill } : {}) } as CSSProperties;
    return <div className={`cv-node k-${e.kind}`} style={css}>
    {isGeo(e) && <Geo e={e}/>}
    {editing ? <TextEditor e={e} editor={editor}/> : e.text ? <div className="cv-label">{wrap(e.text, px, column(e), !!e.bold, e.font).map((line, i) => <span className="cv-label-line" key={i}>{line || "\u00a0"}</span>)}</div> : null}
  </div>;
});
const Geo = memo(function Geo({ e }: {
    e: El;
}) {
    const paths = useMemo(() => {
        const fill = outline(e.kind, e.w, e.h);
        return { fill, stroke: [fill, ...outlineDetails(e.kind, e.w, e.h), ...(e.kind === "database" ? [databaseRim(e.w, e.h)] : [])].join(" ") };
    }, [e]);
    const p = paint(e), sw = OUTLINE_PX[style(e).weight];
    return <svg className="cv-shape" width={e.w} height={e.h} viewBox={`0 0 ${Math.max(1, e.w)} ${Math.max(1, e.h)}`} overflow="visible" aria-hidden="true">
    {p.fill !== "none" && <path d={paths.fill} fill={p.fill}/>}
    <path d={paths.stroke} fill="none" stroke={p.stroke} strokeWidth={sw} strokeDasharray={dash(e, sw)} strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
});
function Section({ e, editing, opacity, editor }: {
    e: El;
    editing: boolean;
    opacity: number;
    editor: Editor;
}) {
    const [draft, setDraft] = useState<string>();
    useEffect(() => {
        if (!editing)
            setDraft(undefined);
    }, [editing]);
    const p = paint(e), title = e.text || SECTION_TITLE, tab = sectionTitleBox(e, textWidth((editing ? draft ?? e.text : e.text) || SECTION_TITLE, 14, true, e.font));
    return <div className="cv-section" style={{ transform: `translate(${e.x}px,${e.y}px)`, width: e.w, height: e.h, opacity }}>
    <svg className="cv-shape" width={e.w} height={e.h} overflow="visible" aria-hidden="true">
      <rect width={e.w} height={e.h} rx={12} fill={p.fill} stroke={p.stroke} strokeWidth={1} vectorEffect="non-scaling-stroke"/>
    </svg>
    <div className="cv-section-title" style={{ left: tab.x - e.x, top: tab.y - e.y, width: tab.w, height: tab.h, color: p.text, background: p.fill, borderColor: p.stroke, "--lbl": p.text, "--cv-label-font": fontFamily(e.font), "--cv-label-line": lineHeight(e.font) } as CSSProperties}>
      {editing ? <TextEditor e={e} editor={editor} onText={setDraft}/> : <span>{title}</span>}
    </div>
  </div>;
}
function CanvasImage({ e, opacity }: {
    e: El;
    opacity: number;
}) {
    const [failed, setFailed] = useState(false);
    useEffect(() => setFailed(false), [e.src]);
    return <div className="cv-img" style={{ transform: transform(e), width: e.w, height: e.h, opacity }}>
    {!failed ? <img src={e.src} alt="" draggable={false} referrerPolicy="no-referrer" decoding="async" onError={() => setFailed(true)}/>
            : <div className="cv-img-error" role="img" aria-label="Image unavailable"><Glyph name="image"/><span>Image unavailable</span></div>}
  </div>;
}
const dash = (e: El, w: number) => e.dash === "dashed" ? `${w * 4} ${w * 3}` : e.dash === "dotted" ? `0.01 ${w * 2.6}` : undefined;
function Local_8f0d706fff25({ e, r, editing, opacity, editor }: {
    e: El;
    r: Route;
    editing: boolean;
    opacity: number;
    editor: Editor;
}) {
    const [draft, setDraft] = useState<string>();
    useEffect(() => {
        if (!editing)
            setDraft(undefined);
    }, [editing]);
    const st = style(e), p = paint(e), w = LINE_PX[st.weight];
    const paths = useMemo(() => {
        const heads = [headPath(st.start, r.start, r.startDir, w), headPath(st.end, r.end, r.endDir, w)].filter(h => h !== null);
        return { d: local_1dd8250aa950(e, r), filled: heads.filter(h => h.filled).map(h => h.d).join(" "), open: heads.filter(h => !h.filled).map(h => h.d).join(" ") };
    }, [e, r]);
    const content = editing ? draft ?? e.text ?? "" : e.text ?? "", label = local_ee7d640a388a(e, content);
    return <>
    <svg className="cv-edge" style={{ opacity }} width="1" height="1" overflow="visible" aria-hidden="true">
      <path d={paths.d} fill="none" stroke={p.stroke} strokeWidth={w} strokeDasharray={dash(e, w)} strokeLinecap="round" strokeLinejoin="round"/>
      {paths.filled && <path d={paths.filled} fill={p.stroke} stroke={p.stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"/>}
      {paths.open && <path d={paths.open} fill="none" stroke={p.stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"/>}
    </svg>
    {(editing || e.text) && <div className="cv-edge-label" style={{ transform: `translate(${r.label.x}px,${r.label.y}px) translate(-50%,-50%)`, width: editing && !content ? 32 : label.width, "--fs": `${fontPx(e)}px`, "--cv-label-font": fontFamily(e.font), "--cv-label-line": lineHeight(e.font), fontWeight: e.bold ? 600 : 400, textAlign: st.align === "l" ? "left" : st.align === "r" ? "right" : "center", opacity } as CSSProperties}>
      {editing ? <TextEditor e={e} editor={editor} onText={setDraft}/> : label.lines.map((line, i) => <span className="cv-label-line" key={i}>{line || "\u00a0"}</span>)}
    </div>}
  </>;
}
function TextEditor({ e, editor, onText }: {
    e: El;
    editor: Editor;
    onText?: (text: string) => void;
}) {
    const [value, setValue] = useState(() => editor.seed ?? e.text ?? "");
    useLayoutEffect(() => { onText?.(value); }, [onText, value]);
    const field = useRef<HTMLTextAreaElement>(null), done = useRef(false), live = useRef(e);
    useLayoutEffect(() => { live.current = e; });
    useLayoutEffect(() => {
        const t = field.current;
        if (!t)
            return;
        editor.begin(false);
        t.focus({ preventScroll: true });
        const n = t.value.length;
        t.setSelectionRange(editor.seed !== undefined || editor.caretEnd ? n : 0, n);
        editor.seed = undefined;
        editor.caretEnd = false;
    }, []);
    const latest = useRef<(close?: boolean, sync?: boolean) => void>(() => { });
    useEffect(() => () => {
        if (!done.current)
            queueMicrotask(() => latest.current(false, false));
    }, []);
    function grow(text: string) {
        const cur = live.current;
        if (local_2ad1ab77a494(cur) || isSection(cur))
            return;
        const need = neededHeight(cur, text);
        if ((cur.kind === "text" && Math.abs(need - cur.h) > 0.5) || need > cur.h + 0.5)
            editor.preview({ ...editor.doc, elements: editor.doc.elements.map(x => x.id === cur.id ? { ...x, h: need } : x) });
    }
    const text = useRef(value);
    useLayoutEffect(() => { text.current = value; latest.current = save; });
    useEffect(() => {
        editor.registerEdit(() => latest.current());
        const hidden = () => {
            if (document.visibilityState === "hidden")
                latest.current();
        };
        document.addEventListener("visibilitychange", hidden);
        const shell = field.current?.closest<HTMLElement>(".tw");
        let up = !!shell?.hasAttribute("data-keyboard");
        const watch = shell ? new MutationObserver(() => {
            const now = shell.hasAttribute("data-keyboard");
            if (up && !now)
                latest.current();
            up = now;
        }) : null;
        if (shell)
            watch!.observe(shell, { attributes: true, attributeFilter: ["data-keyboard"] });
        return () => { editor.registerEdit(undefined); document.removeEventListener("visibilitychange", hidden); watch?.disconnect(); };
    }, [editor]);
    function save(close = true, sync = true) {
        if (done.current)
            return;
        done.current = true;
        const cur = editor.el(live.current.id) ?? live.current, typed = text.current;
        const next = fitted({ ...cur, text: typed.trim() ? typed : undefined });
        editor.flush();
        const gone = cur.kind === "text" && !next.text, base = editor.baseDoc();
        const run = () => editor.commit({ ...base, elements: gone ? base.elements.filter(x => x.id !== cur.id) : base.elements.map(x => x.id === cur.id ? { ...x, text: next.text, h: next.h } : x) }, gone ? { editing: null, selection: [] } : close ? { editing: null, selection: [cur.id] } : { editing: null });
        if (sync)
            flushSync(run);
        else
            run();
    }
    const inputProblem = useRef("");
    const limit = isSection(e) ? SECTION_TEXT_MAX : CANVAS_TEXT_MAX;
    useUniversalReceiver({ text: value => {
            inputProblem.current = value.length > limit ? isSection(e) ? "Section titles hold up to 200 characters." : "Canvas labels hold up to 4,000 characters." : "";
            if (inputProblem.current) {
                editor.notice(inputProblem.current);
                return;
            }
            text.current = value;
            setValue(value);
            grow(value);
        }, send: () => {
            if (inputProblem.current)
                return inputRefused(inputProblem.current);
            save();
            return inputSent();
        } });
    const px = fontPx(e), section = isSection(e), local_c08c6acfff81 = local_2ad1ab77a494(e), pad = section || local_c08c6acfff81 ? { x: 0, y: 0 } : PAD(e), lh = lineHeight(e.font);
    const lines = section ? 1 : wrap(value, px, local_c08c6acfff81 ? 208 : column(e), !!e.bold, e.font).length;
    return <textarea ref={field} className="cv-edit" data-cv-edit="" value={value} maxLength={limit} spellCheck autoCapitalize="sentences" aria-label={section ? "Section title" : "Label"} style={{ font: `${section || e.bold ? 600 : 400} ${px}px/${lh} ${fontFamily(e.font)}`, padding: `${pad.y}px ${pad.x}px`, height: lines * px * lh + pad.y * 2, textAlign: section ? "left" : style(e).align === "l" ? "left" : style(e).align === "r" ? "right" : "center" }} rows={Math.max(1, value.split("\n").length)} onChange={ev => { text.current = ev.target.value; setValue(ev.target.value); grow(ev.target.value); }} onKeyDown={ev => {
            ev.stopPropagation();
            if (ev.nativeEvent.isComposing)
                return;
            if (ev.key === "Escape" || (ev.key === "Enter" && (ev.metaKey || ev.ctrlKey))) {
                ev.preventDefault();
                save();
                editor.focusRoot?.();
            }
        }} onPointerDown={ev => ev.stopPropagation()}/>;
}
export function useLiveInk(editor: Editor, path: React.RefObject<SVGPathElement | null>): LiveInk {
    const [api] = useState<LiveInk>(() => {
        let frame = 0, next: {
            points: P3[];
            pen: boolean;
            hl: boolean;
        } | null = null;
        return {
            draw(points, pen, hl) {
                next = { points, pen, hl };
                if (frame)
                    return;
                frame = requestAnimationFrame(() => {
                    frame = 0;
                    const n = next, el = path.current;
                    if (!n || !el)
                        return;
                    const d = editor.state.defaults, weight = n.hl ? { s: 16, m: 24, l: 34, xl: 46 }[d.highlightSize] : { s: 3, m: 4.5, l: 6, xl: 11 }[d.inkSize];
                    const color = n.hl ? `var(--cv-hl-${d.highlightColor})` : `var(--cv-${d.inkColor})`;
                    const shape = inkPath(n.points, weight, n.pen && !n.hl, n.hl, false);
                    el.setAttribute("d", shape.d);
                    el.setAttribute("fill", shape.filled ? color : "none");
                    el.setAttribute("stroke", shape.filled ? "none" : color);
                    el.setAttribute("stroke-width", String(shape.width));
                    el.style.opacity = n.hl ? "var(--cv-hl-alpha)" : "1";
                });
            },
            outline(d) {
                if (frame)
                    cancelAnimationFrame(frame);
                frame = 0;
                next = null;
                const el = path.current, st = editor.state.defaults;
                if (!el)
                    return;
                el.setAttribute("d", d);
                el.setAttribute("fill", "none");
                el.setAttribute("stroke", `var(--cv-${st.inkColor})`);
                el.setAttribute("stroke-width", String({ s: 3, m: 4.5, l: 6, xl: 11 }[st.inkSize]));
                el.style.opacity = "1";
            },
            clear() {
                if (frame)
                    cancelAnimationFrame(frame);
                frame = 0;
                next = null;
                path.current?.setAttribute("d", "");
            },
        };
    });
    useEffect(() => () => api.clear(), [api]);
    return api;
}
export { hasLabel, LINE_PX };
