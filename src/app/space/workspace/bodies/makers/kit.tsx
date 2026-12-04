"use client";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useWidget } from "../../widget-context.tsx";
import { isPublicView } from "../../public/public-mode.ts";
import { contentMax } from "../../tools.ts";
import { widgetLabel } from "../../tool-names.ts";
import PanelLoader from "../../PanelLoader.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
import { Bar, Pop, Row, Rows, Seg, Toast, Tool, useCoarse, useToast, useWriter } from "../others/ui.tsx";
import { dimensions, documentHtml, settleDocument, paginate, type MakerDocument } from "./kit-render.ts";
export * from "./kit-render.ts";
import { Btn, IconBtn, SK, SkIcon } from "../studio/Studio.tsx";
export type MakerDocState<T> = {
    doc: T;
    set: (next: T | ((prev: T) => T), wait?: number) => boolean;
    flush: () => void;
    canEdit: boolean;
    loading: boolean;
    hasContent: boolean;
    tooBig: boolean;
    left: number;
};
const parse = (raw: string): unknown => {
    try {
        return JSON.parse(raw);
    }
    catch {
        return null;
    }
};
const SEEDS_TITLE = new Set([
    "flyers", "posters", "brochures", "handbooks", "presentations", "timelines", "agendas", "meetingminutes", "drafts", "stories",
    "quizzes", "datacharts", "familytrees", "seatingcharts", "floorplans", "printcalendars", "stickers", "trips", "transcripts",
    "ready:flyer", "ready:poster", "ready:brochure", "ready:handbook", "ready:slides", "ready:timeline", "ready:agenda", "ready:minutes",
    "ready:draft", "ready:story", "ready:quiz", "ready:chart", "ready:familytree", "ready:seating", "ready:floorplan",
    "ready:printcalendar", "ready:sticker", "ready:trip", "ready:transcript"
]);
export const seedsTitle = (wkey: string) => SEEDS_TITLE.has(wkey.startsWith("ready:") ? wkey : wkey.split(":")[0]);
function seededTitle<T>(doc: T, wkey: string, tabId: string, read: (raw: unknown) => T): T {
    if (!seedsTitle(wkey))
        return doc;
    const title = doc && typeof doc === "object" ? (doc as {
        title?: unknown;
    }).title : undefined;
    if (typeof title !== "string")
        return doc;
    const name = widgetLabel(wkey, "", tabId).trim().slice(0, 80);
    if (!name || name === title)
        return doc;
    const seeded = { ...doc, title: name };
    return (read(JSON.parse(JSON.stringify(seeded))) as {
        title?: unknown;
    } | null)?.title === name ? seeded : doc;
}
export function useMakerDoc<T>(read: (raw: unknown) => T): MakerDocState<T> {
    const widget = useWidget()!, writer = useWriter(), raw = widget.state.content ?? "", max = contentMax(widget.wkey);
    const loading = widget.contentSync?.status === "loading" || widget.contentSync?.status === "unloaded";
    const [doc, setDoc] = useState(() => { const first = read(parse(raw)); return !raw && !loading ? seededTitle(first, widget.wkey, widget.id, read) : first; });
    const current = useRef(doc), dirty = useRef(false), wanted = useRef(""), seen = useRef(raw), deferred = useRef<string | null>(null);
    const live = useRef({ widget, writer, read });
    const canEdit = widget.canEdit && !loading;
    useLayoutEffect(() => { live.current = { widget, writer, read }; });
    useEffect(() => {
        const typing = () => { const el = document.activeElement; return !!el?.matches("input,textarea,select,[contenteditable=true]") && el.closest("[data-maker-id]")?.getAttribute("data-maker-id") === widget.id; };
        const sync = () => {
            if (deferred.current === null || dirty.current || typing())
                return;
            const next = live.current.read(parse(deferred.current));
            deferred.current = null;
            current.current = next;
            setDoc(next);
        };
        if (seen.current !== raw) {
            seen.current = raw;
            if (raw === wanted.current) {
                dirty.current = false;
                deferred.current = null;
            }
            else
                deferred.current = raw;
        }
        if (dirty.current && wanted.current.length <= max && writer.latest() !== wanted.current && !widget.contentSync?.hasDraft && widget.contentSync?.status === "saved")
            dirty.current = false;
        sync();
        if (!raw && !loading && !dirty.current && deferred.current === null) {
            const named = seededTitle(current.current, widget.wkey, widget.id, live.current.read);
            if (named !== current.current) {
                current.current = named;
                setDoc(named);
            }
        }
        const blur = () => { queueMicrotask(sync); };
        document.addEventListener("focusout", blur);
        return () => document.removeEventListener("focusout", blur);
    }, [raw, widget.id, widget.wkey, widget.contentSync?.hasDraft, widget.contentSync?.status, writer.latest, max, loading]);
    const set = useCallback((next: T | ((prev: T) => T), wait = 600) => {
        const { widget: w, writer: out, read: clean } = live.current;
        if (!w.canEdit || w.contentSync?.status === "loading" || w.contentSync?.status === "unloaded")
            return false;
        const previous = current.current;
        let value = clean(typeof next === "function" ? (next as (prev: T) => T)(previous) : next);
        if (deferred.current !== null && !dirty.current && previous && value && typeof previous === "object" && typeof value === "object") {
            const remote = clean(parse(deferred.current));
            if (remote && typeof remote === "object" && !Array.isArray(remote)) {
                const merged = { ...remote } as Record<string, unknown>, before = previous as Record<string, unknown>;
                for (const [key, field] of Object.entries(value))
                    if (JSON.stringify(field) !== JSON.stringify(before[key]))
                        merged[key] = field;
                value = clean(merged);
            }
        }
        const serialized = JSON.stringify(value);
        current.current = value;
        dirty.current = true;
        wanted.current = serialized;
        deferred.current = null;
        setDoc(value);
        if (serialized.length > contentMax(w.wkey))
            return false;
        const accepted = out.write(serialized, wait);
        if (accepted && serialized === (w.state.content ?? ""))
            dirty.current = false;
        return accepted;
    }, []);
    const flush = useCallback(() => live.current.writer.flush(), []);
    const left = max - JSON.stringify(doc).length;
    return { doc, set, flush, canEdit, loading, hasContent: widget.state.content !== undefined, tooBig: left < 0, left };
}
export function MakerLoader() {
    const sync = useWidget()?.contentSync;
    return sync?.status === "unloaded" ? <div className="twl" role="alert"><small>{sync.message}</small><Btn onClick={sync.retry} {...keepKeyboard}>Retry</Btn></div> : <PanelLoader delay/>;
}
export type MakerAction = {
    label: string;
    icon?: string;
    onClick: () => void | Promise<void>;
    disabled?: boolean;
    danger?: boolean;
    preview?: boolean;
};
export type MakerFrameProps = {
    name: string;
    editor?: ReactNode;
    preview?: ReactNode;
    children?: ReactNode;
    actions?: MakerAction[];
    mobileActions?: MakerAction[];
    mobilePrimary?: ReactNode;
    canEdit?: boolean;
    loading?: boolean;
    hasContent?: boolean;
    tooBig?: boolean;
    left?: number;
    flush?: () => void;
    toast?: ReturnType<typeof useToast>;
};
export function MakerSplit({ editor, preview, editable, flush, className = "" }: {
    editor?: ReactNode;
    preview?: ReactNode;
    editable: boolean;
    flush?: () => void;
    className?: string;
}) {
    const scroll = isPublicView() ? undefined : "full";
    return <div className={`mk-split${className ? ` ${className}` : ""}`}>
    {editable && editor && <div className="mk-editor" data-bar-scroll={scroll} onBlur={flush}>{editor}</div>}
    <div className="mk-preview" data-bar-scroll={scroll}>{preview}</div>
  </div>;
}
export function MakerFrame({ name, editor, preview, children, actions = [], mobileActions = [], mobilePrimary, canEdit, loading, hasContent, tooBig, left, flush, toast }: MakerFrameProps) {
    const widget = useWidget(), coarse = useCoarse(), ownToast = useToast(), notes = toast ?? ownToast;
    const editable = canEdit ?? widget?.canEdit ?? false, max = contentMax(widget?.wkey ?? "");
    const [view, setView] = useState<"edit" | "preview">("edit"), [menu, setMenu] = useState<DOMRect | null>(null);
    const visitor = isPublicView();
    const mobileHeader = !!(widget?.compact ?? widget?.mobile) && !visitor;
    const headerPrimary = mobileHeader && mobilePrimary;
    const headerActions = mobileHeader ? [...mobileActions, ...actions] : actions;
    const viewInMore = !!headerPrimary && !!editor && editable;
    return <div className="tf ot mk stu" data-bar-root={visitor ? undefined : ""} data-bar-scroll={visitor ? undefined : "safe"} data-maker-id={widget?.id} data-coarse={coarse || undefined} data-view={editable ? view : "preview"} data-readonly={!editable || undefined} onBlur={e => {
            if (!e.currentTarget.contains(e.relatedTarget as Node))
                flush?.();
        }}>
    {!visitor && <Bar name={name}>{headerPrimary}{!viewInMore && !!editor && editable && <span className="mk-view"><Seg label="Document view" value={view} options={[{ value: "edit", label: "Edit" }, { value: "preview", label: "Preview" }]} onChange={v => { flush?.(); setView(v); }}/></span>}
      {(!!headerActions.length || viewInMore || mobileHeader && !widget?.mobile) && <Tool icon="more" label={`${name} options`} disabled={loading} menu on={!!menu} onClick={e => setMenu(menu ? null : e.currentTarget.getBoundingClientRect())}/>}</Bar>}
    {loading && !(hasContent ?? widget?.state.content !== undefined) ? <MakerLoader /> : children ?? <MakerSplit editor={editor} preview={preview} editable={editable} flush={flush}/>}
    {!visitor && (tooBig || left !== undefined && left < max * .15) && <div className="mk-room" data-bar-glass="" role="status">{tooBig ? "This draft is too large to save. Shorten it to keep your changes." : `${Math.max(0, left ?? 0).toLocaleString()} ${Math.max(0, left ?? 0) === 1 ? "character" : "characters"} left.`}</div>}
    <Toast toast={notes.toast} hide={notes.hide}/>
    {menu && <Pop anchor={menu} label={`${name} options`} headerOptions onClose={() => setMenu(null)}>
      {viewInMore && <Rows label="Document view">
        <Row label="Edit" check={view === "edit"} onClick={() => { setMenu(null); flush?.(); setView("edit"); }}/>
        <Row label="Preview" check={view === "preview"} onClick={() => { setMenu(null); flush?.(); setView("preview"); }}/>
      </Rows>}
      <Rows>{headerActions.map(a => <Row key={a.label} label={a.label} icon={a.icon} danger={a.danger} disabled={a.disabled} onClick={() => {
                    setMenu(null);
                    flush?.();
                    if (a.preview)
                        setView("preview");
                    Promise.resolve().then(a.onClick).catch(() => notes.show("That action could not finish. Please try again."));
                }}/>)}</Rows></Pop>}
  </div>;
}
export function PaperPreview(document: MakerDocument) {
    const root = useRef<HTMLDivElement>(null), frame = useRef<HTMLIFrameElement>(null);
    const [width, setWidth] = useState(300), [height, setHeight] = useState(0), [zoomed, setZoomed] = useState(false);
    const source = useMemo(() => documentHtml(document, true), [document.title, document.html, document.css, document.page.size, document.page.margin]);
    const pageWidth = dimensions(document.page).width, fit = Math.min(1, width / pageWidth), small = fit < .66, scale = zoomed && small ? 1 : fit;
    useLayoutEffect(() => {
        const el = root.current;
        if (!el)
            return;
        let raf = 0;
        const sync = () => setWidth(el.clientWidth);
        const schedule = () => {
            if (!raf)
                raf = requestAnimationFrame(() => { raf = 0; sync(); });
        };
        const ro = new ResizeObserver(schedule);
        ro.observe(el);
        sync();
        return () => { cancelAnimationFrame(raf); ro.disconnect(); };
    }, []);
    return <div className="mk-paper" ref={root}>{small && <button type="button" className="mk-secondary mk-zoom" aria-pressed={zoomed} onClick={() => setZoomed(z => !z)}><SkIcon d={zoomed ? SK.zoomOut : SK.zoomIn}/>{zoomed ? "Fit to width" : "Actual size"}</button>}<div className="mk-paper-space" style={{ height: (height || dimensions(document.page).height) * scale, width: pageWidth * scale }}>
    <iframe ref={frame} title={`${document.title} preview`} sandbox="allow-same-origin" srcDoc={source} style={{ width: pageWidth, height: height || dimensions(document.page).height, transform: `scale(${scale})` }} onLoad={async (e) => {
            const el = e.currentTarget, doc = el.contentDocument;
            if (!doc)
                return;
            await settleDocument(doc);
            if (frame.current?.contentDocument === doc)
                setHeight(paginate(doc, document.page));
        }}/>
  </div></div>;
}
export function MakerGroup({ title, children }: {
    title: string;
    children: ReactNode;
}) {
    return <section className="mk-group"><h3>{title}</h3><div className="mk-group-rows">{children}</div></section>;
}
export type MakerFieldProps = {
    label: string;
    value: string;
    onChange: (value: string) => void;
    maxLength: number;
    placeholder?: string;
    multiline?: boolean;
    type?: "text" | "email" | "tel" | "url" | "date" | "time";
    disabled?: boolean;
    hint?: string;
    inputMode?: "text" | "decimal" | "numeric";
    onBlur?: () => void;
};
export function MakerField({ label, value, onChange, maxLength, placeholder, multiline, type = "text", disabled, hint, inputMode, onBlur }: MakerFieldProps) {
    const id = useId(), props = { id, value, maxLength, placeholder, disabled, onBlur, inputMode, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value), onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key.length === 1 || ["Backspace", "Delete", "Enter"].includes(e.key))
                e.stopPropagation();
        }, onKeyUp: (e: React.KeyboardEvent) => {
            if (e.key.length === 1 || ["Backspace", "Delete", "Enter"].includes(e.key))
                e.stopPropagation();
        }, "aria-describedby": hint ? `${id}-hint` : undefined };
    const area = useRef<HTMLTextAreaElement>(null);
    useLayoutEffect(() => {
        const field = area.current;
        if (!field || CSS.supports?.("field-sizing", "content"))
            return;
        const grow = () => {
            const edge = field.offsetHeight - field.clientHeight;
            if (field.clientHeight && field.scrollHeight > field.clientHeight)
                field.style.height = `${field.scrollHeight + edge}px`;
        };
        grow();
        field.addEventListener("focus", grow);
        let hidden = !field.clientHeight;
        const seen = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
            const was = hidden;
            hidden = !field.clientHeight;
            if (was && !hidden)
                grow();
        });
        seen?.observe(field);
        return () => { field.removeEventListener("focus", grow); seen?.disconnect(); };
    }, [value, multiline]);
    return <div className={`mk-field${multiline ? " mk-multiline" : ""}`}><label htmlFor={id}>{label}</label>{multiline ? <textarea ref={area} {...props} rows={3}/> : <input {...props} type={type}/>}{hint && <small id={`${id}-hint`}>{hint}</small>}</div>;
}
export function NumberField(props: Omit<MakerFieldProps, "type" | "multiline" | "inputMode" | "maxLength"> & {
    maxLength?: number;
    decimals?: number;
}) {
    const { decimals = 4, maxLength = 16, onChange, ...field } = props;
    return <MakerField {...field} maxLength={maxLength} inputMode="decimal" onChange={value => {
            if ((decimals === 0 ? /^\d*$/ : new RegExp(`^\\d*(?:[.,]\\d{0,${decimals}})?$`)).test(value))
                onChange(value.replace(",", "."));
        }}/>;
}
export function DateField(props: Omit<MakerFieldProps, "type" | "multiline" | "maxLength">) { return <MakerField {...props} type="date" maxLength={10}/>; }
export type MakerOption<T extends string> = {
    value: T;
    label: string;
    swatch?: string;
};
const withSwatch = (o: {
    label: string;
    swatch?: string;
}) => o.swatch ? <span className="mk-swatch-label"><i className="mk-swatch" style={{ background: o.swatch }} aria-hidden="true"/>{o.label}</span> : o.label;
export function MakerChoice<T extends string>({ label, value, options, onChange, disabled }: {
    label: string;
    value: T;
    options: readonly MakerOption<T>[];
    onChange: (value: T) => void;
    disabled?: boolean;
}) {
    const [anchor, setAnchor] = useState<DOMRect | null>(null), row = useRef<HTMLDivElement>(null);
    const chosen = options.find(o => o.value === value);
    return <div ref={row} className="mk-choice"><Row label={label} value={chosen ? withSwatch(chosen) : value} chevron disabled={disabled} onClick={() => setAnchor(row.current?.getBoundingClientRect() ?? null)}/>
    {anchor && <Pop anchor={anchor} label={label} onClose={() => setAnchor(null)}><Rows>{options.map(o => <Row key={o.value} label={withSwatch(o)} check={o.value === value} onClick={() => { onChange(o.value); setAnchor(null); }}/>)}</Rows></Pop>}</div>;
}
export type RepeatRowsProps<T> = {
    items: T[];
    onChange: (items: T[]) => void;
    create: () => T;
    renderItem: (item: T, index: number, change: (item: T) => void) => ReactNode;
    itemKey: (item: T, index: number) => string;
    label: string;
    max: number;
    min?: number;
    openKey?: string;
};
export function RepeatRows<T>({ items, onChange, create, renderItem, itemKey, label, max, min = 0 }: RepeatRowsProps<T>) {
    const move = (index: number, delta: number) => { const next = [...items]; [next[index], next[index + delta]] = [next[index + delta], next[index]]; onChange(next); };
    const name = label.toLowerCase();
    return <div className="mk-repeat">{items.map((item, index) => <section className="mk-repeat-item" key={itemKey(item, index)}><div className="mk-repeat-head"><span>{label} {index + 1}</span><div>
    <IconBtn icon={SK.up} label={`Move ${name} ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)}/>
    <IconBtn icon={SK.down} label={`Move ${name} ${index + 1} down`} disabled={index === items.length - 1} onClick={() => move(index, 1)}/>
    <IconBtn icon={SK.trash} label={`Remove ${name} ${index + 1}`} disabled={items.length <= min} onClick={() => onChange(items.filter((_, i) => i !== index))}/>
    </div></div>{renderItem(item, index, next => onChange(items.map((old, i) => i === index ? next : old)))}</section>)}
    <Btn icon={SK.plus} className="mk-add" disabled={items.length >= max} onClick={() => onChange([...items, create()])}>Add {name}</Btn></div>;
}
