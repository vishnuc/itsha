"use client";
import { scrollport, useTabbedScrollUnder } from "../../compose-foot.ts";
import { memo, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { Icon } from "../others/ui.tsx";
import { dimensions, notify, reason, reorder, thumbnail, type Page, type Session } from "./engine.ts";
function Preview({ session, page, tabbed }: {
    session: Session;
    page: Page;
    tabbed: boolean;
}) {
    const ref = useRef<HTMLSpanElement>(null), [visible, setVisible] = useState(false), [url, setUrl] = useState(""), [error, setError] = useState("");
    useEffect(() => {
        const el = ref.current;
        if (!el)
            return;
        if (typeof IntersectionObserver === "undefined") {
            setVisible(true);
            return;
        }
        const observer = new IntersectionObserver(entries => setVisible(entries.some(e => e.isIntersecting)), { root: (tabbed ? el.closest(".stu-work") : el.closest(".pt-scroll")), rootMargin: "180px" });
        observer.observe(el);
        return () => observer.disconnect();
    }, [tabbed]);
    useEffect(() => {
        if (!visible) {
            setUrl("");
            return;
        }
        let alive = true;
        setUrl("");
        setError("");
        void thumbnail(session, page).then(value => {
            if (alive)
                setUrl(value);
        }).catch(e => {
            if (alive)
                setError(reason(e));
        });
        return () => { alive = false; };
    }, [visible, session, page]);
    const [w, h] = dimensions(page);
    return <span ref={ref} className="pt-preview" style={{ "--pt-ar": w / h } as CSSProperties}>
    {url ? <img src={url} alt="" draggable={false}/> : <span className="pt-preview-placeholder" title={error || undefined}>{error ? "Preview unavailable" : <Icon name="page"/>}</span>}
  </span>;
}
type Drag = {
    id: string;
    pointer: number;
    x: number;
    y: number;
    active: boolean;
    target: string;
    after: boolean;
};
function PageGrid({ session: s, pages, selection, disabled, reordering }: {
    session: Session;
    pages: Page[];
    selection: Set<string>;
    disabled: boolean;
    reordering: boolean;
}) {
    const grid = useRef<HTMLDivElement>(null), buttons = useRef(new Map<string, HTMLButtonElement>()), anchor = useRef<string | null>(null);
    const tabbed = useTabbedScrollUnder(grid);
    const drag = useRef<Drag | null>(null), suppress = useRef(false), [moving, setMoving] = useState<Drag | null>(null);
    const [columns, setColumns] = useState(2), [focused, setFocused] = useState<string | null>(null);
    const focusId = pages.some(p => p.id === focused) ? focused : pages[0]?.id;
    useEffect(() => {
        const el = grid.current;
        if (!el)
            return;
        const measure = () => setColumns(Math.max(1, Math.min(8, Math.floor((el.clientWidth + 12) / 142))));
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    useEffect(() => {
        if (disabled || !reordering) {
            drag.current = null;
            setMoving(null);
        }
    }, [disabled, reordering]);
    function select(id: string, range = false) {
        if (disabled)
            return;
        s.selected = new Set(s.selected);
        const a = s.pages.findIndex(p => p.id === anchor.current), b = s.pages.findIndex(p => p.id === id);
        if (range && a >= 0) {
            s.pages.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(p => s.selected.add(p.id));
        }
        else {
            if (s.selected.has(id))
                s.selected.delete(id);
            else
                s.selected.add(id);
            anchor.current = id;
        }
        s.notice = "";
        notify(s);
    }
    function onKey(e: KeyboardEvent<HTMLButtonElement>, id: string, index: number) {
        if (!/^(Arrow(Left|Right|Up|Down)|Home|End| |Enter)$/.test(e.key))
            return;
        e.stopPropagation();
        if (disabled)
            return;
        let next = index;
        if (e.key === "ArrowLeft")
            next--;
        else if (e.key === "ArrowRight")
            next++;
        else if (e.key === "ArrowUp")
            next -= columns;
        else if (e.key === "ArrowDown")
            next += columns;
        else if (e.key === "Home")
            next = e.ctrlKey || e.metaKey ? 0 : index - index % columns;
        else if (e.key === "End")
            next = e.ctrlKey || e.metaKey ? s.pages.length - 1 : Math.min(s.pages.length - 1, index - index % columns + columns - 1);
        else if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            if (!e.repeat)
                select(id, e.shiftKey);
            return;
        }
        else
            return;
        e.preventDefault();
        next = Math.max(0, Math.min(s.pages.length - 1, next));
        const target = s.pages[next];
        if (!target)
            return;
        setFocused(target.id);
        buttons.current.get(target.id)?.focus({ preventScroll: true });
        buttons.current.get(target.id)?.scrollIntoView({ block: "nearest" });
        if (e.shiftKey) {
            anchor.current ??= id;
            select(target.id, true);
        }
    }
    function down(e: PointerEvent<HTMLButtonElement>, id: string) {
        suppress.current = false;
        if (disabled || e.button !== 0 || !e.isPrimary || (e.pointerType !== "mouse" && !reordering))
            return;
        e.stopPropagation();
        drag.current = { id, pointer: e.pointerId, x: e.clientX, y: e.clientY, active: false, target: id, after: false };
        e.currentTarget.setPointerCapture(e.pointerId);
    }
    function pointerMove(e: PointerEvent<HTMLButtonElement>) {
        const d = drag.current;
        if (!d || d.pointer !== e.pointerId)
            return;
        if (!d.active && Math.hypot(e.clientX - d.x, e.clientY - d.y) < (e.pointerType === "mouse" ? 6 : 10))
            return;
        d.active = true;
        e.preventDefault();
        e.stopPropagation();
        const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLButtonElement>(".pt-page");
        if (target && grid.current?.contains(target)) {
            const rect = target.getBoundingClientRect();
            d.target = target.dataset.pageId!;
            d.after = e.clientX >= rect.left + rect.width / 2;
        }
        const page = grid.current?.closest<HTMLElement>(".tw.tw-mobile:not(.tw-public) [data-bar-scroll=full]");
        const scroll = page ?? grid.current?.closest<HTMLElement>(".pt-scroll"), rect = scroll ? (page ? scrollport(scroll) : scroll.getBoundingClientRect()) : null;
        if (scroll && rect) {
            if (e.clientY < rect.top + 44)
                scroll.scrollTop -= 18;
            else if (e.clientY > rect.bottom - 44)
                scroll.scrollTop += 18;
        }
        setMoving({ ...d });
    }
    function finish(e: PointerEvent<HTMLButtonElement>, cancelled = false) {
        const d = drag.current;
        if (!d || d.pointer !== e.pointerId)
            return;
        drag.current = null;
        setMoving(null);
        if (e.currentTarget.hasPointerCapture(e.pointerId))
            e.currentTarget.releasePointerCapture(e.pointerId);
        if (d.active) {
            e.preventDefault();
            e.stopPropagation();
            suppress.current = true;
            if (!cancelled) {
                const previous = s.pages;
                reorder(s, d.id, d.target, d.after);
                if (s.pages !== previous) {
                    s.notice = "Page order updated.";
                    notify(s);
                }
            }
        }
    }
    const rows = Array.from({ length: Math.ceil(pages.length / columns) }, (_, n) => pages.slice(n * columns, (n + 1) * columns));
    return <div ref={grid} className="pdf-page-grid" role="grid" aria-label="PDF pages" aria-multiselectable="true" aria-rowcount={rows.length} aria-colcount={columns} data-reorder={reordering || undefined} style={{ "--pt-cols": columns } as CSSProperties}>
    {rows.map((row, ri) => <div className="pdf-page-grid-row" role="row" key={ri} aria-rowindex={ri + 1}>
      {row.map((p, ci) => {
                const index = ri * columns + ci, selected = selection.has(p.id), isMoving = moving && (selection.has(moving.id) ? selected : p.id === moving.id);
                return <button type="button" role="gridcell" key={p.id} ref={el => {
                        if (el)
                            buttons.current.set(p.id, el);
                        else
                            buttons.current.delete(p.id);
                    }} className="pt-page" data-page-id={p.id} data-selected={selected || undefined} data-moving={isMoving || undefined} data-drop={moving?.target === p.id && moving.id !== p.id ? moving.after ? "after" : "before" : undefined} aria-selected={selected} aria-colindex={ci + 1} aria-label={`Page ${index + 1}, ${p.name}${p.ink?.length ? ", visual signature added" : ""}${p.rotation ? `, rotated ${p.rotation} degrees` : ""}`} tabIndex={focusId === p.id ? 0 : -1} disabled={disabled} onFocus={() => setFocused(p.id)} onKeyDown={e => onKey(e, p.id, index)} onKeyUp={e => {
                        if (e.key === " " || e.key === "Enter") {
                            e.preventDefault();
                            e.stopPropagation();
                        }
                    }} onClick={e => {
                        e.stopPropagation();
                        if (!suppress.current || e.detail === 0)
                            select(p.id, e.shiftKey);
                        suppress.current = false;
                    }} onPointerDown={e => down(e, p.id)} onPointerMove={pointerMove} onPointerUp={e => finish(e)} onPointerCancel={e => finish(e, true)} onLostPointerCapture={() => { drag.current = null; setMoving(null); }} onDragStart={e => e.preventDefault()}>
          <span className="pt-paper"><Preview session={s} page={p} tabbed={tabbed}/><span className="pt-selection" aria-hidden="true">{selected && <Icon name="check"/>}</span></span>
          <span className="pt-page-title">Page {index + 1}<small>{p.ink?.length ? "Signature" : ""}{p.rotation > 0 ? ` ${p.rotation}°` : ""}</small></span>
          <span className="pt-source" title={p.name}>{p.name}</span>
        </button>;
            })}
    </div>)}
  </div>;
}
export default memo(PageGrid);
