"use client";
import { PresentationWait } from "../../presentation.tsx";
import { inputSent, inputRefused, useUniversalReceiver } from "../../universal-input.tsx";
import { isPublicView } from "../../public/public-mode.ts";
import { PanelMaximise, usePanelMaximiseItem } from "../../PanelMaximise.tsx";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode, type ComponentProps } from "react";
import { useWidget } from "../../widget-context.tsx";
import { SaveStatus } from "../../save-status.tsx";
import { EditorNotice } from "../EditorNotice.tsx";
import { intake, type Kind, type Source } from "./content.ts";
import { keepKeyboard } from "../../phone-viewport.ts";
import { hasNestedOverlay, positionPanelPopover } from "../../panel-popover.ts";
import { focusField } from "../../field-errors.tsx";
import { baseKey } from "../../modules.ts";
import { contentMax, BASE_KEY_OF, KIND_PLURAL, LEGACY_KEYS, TOOL_NAME_MAX, instanceOf, isDocKind, type DocKind } from "../../tools.ts";
import { rememberTool, useToolLabels, widgetLabel } from "../../tool-names.ts";
import { refreshTools } from "../../tools-store.ts";
import { useIsBoardOwner, useOwnBoard } from "../../space-access.ts";
import { BodyShareTag } from "../../../../../local/adapters/unit_befc00792236243c.ts";
import { BACK_LAYER, useBack } from "../../back-stack.ts";
import { offlineOr, useMessageCard } from "../../tool-alert.tsx";
import { WIcon } from "../../WIcon.tsx";
import { CHROME, MENU_ICON } from "../../icons.ts";
import RenameTool from "../RenameTool.tsx";
import { PanelTitleRename, usePanelHead } from "../PanelRename.tsx";
import { PANEL_TITLE_MAX } from "../../widget-state.ts";
import { ToolMoreMenu, type ToolMoreItem } from "../ToolMoreMenu.tsx";
import { DropZone, SK } from "../studio/Studio.tsx";
const PATHS: Record<string, string> = {
    edit: CHROME.pencil,
    undo: SK.undo,
    redo: SK.redo,
    more: "M5 12h.01M12 12h.01M19 12h.01",
    search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 2-4.35-4.35",
    bookmark: "M7 4h10a1 1 0 0 1 1 1v15l-6-4-6 4V5a1 1 0 0 1 1-1Z",
    toc: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
    rotate: "M20 11a8 8 0 1 0-2.34 5.66M20 4v7h-7",
    expand: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
    close: "M6 6l12 12M18 6 6 18",
    up: "m6 15 6-6 6 6",
    down: "m6 9 6 6 6-6",
    left: "m15 6-6 6 6 6",
    right: "m9 6 6 6-6 6",
    plus: "M12 5v14M5 12h14",
    minus: "M5 12h14",
    trash: MENU_ICON.delete,
    clear: MENU_ICON.clear,
    external: MENU_ICON.open,
    link: "M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1",
    check: "m5 12 5 5 9-10",
    moon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z",
    page: "M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm7 0v5h5",
    zoom: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 2-4.35-4.35M8 11h6M11 8v6",
    fit: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5M9 9h6v6H9z",
    speed: "M12 14l4-4M4.9 19a9 9 0 1 1 14.2 0",
    note: "M5 4h14v11l-5 5H5zM14 20v-5h5",
    image: "M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.5 9.5h.01",
    replace: "M4 8h13l-3-3M20 16H7l3 3",
    download: "M12 4v11M7 10l5 5 5-5M5 20h14",
    code: "m8 7-5 5 5 5M16 7l5 5-5 5M13.5 4.5l-3 15",
    adjust: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M14 4v4M8 10v4M16 16v4",
    alignL: "M4 6h16M4 10h10M4 14h16M4 18h10",
    alignC: "M4 6h16M7 10h10M4 14h16M7 18h10",
    alignR: "M4 6h16M10 10h10M4 14h16M10 18h10",
    people: "M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM21 19v-1a4 4 0 0 0-3-3.87M15 4.13a3 3 0 0 1 0 5.74",
    text: "M5 6V4h14v2M12 4v16M9 20h6",
    play: "M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z",
    retry: "M4 12a8 8 0 0 1 14-5.3L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.3L4 15M4 20v-5h5",
    heading: "M6 4v16M18 4v16M6 12h12",
};
export function Icon({ name, filled = false, className }: {
    name: string;
    filled?: boolean;
    className?: string;
}) {
    return <svg className={className} viewBox="0 0 24 24" aria-hidden="true" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={name === "more" ? 3 : 1.8} strokeLinecap="round" strokeLinejoin="round"><path d={PATHS[name] ?? ""}/></svg>;
}
const coarseQuery = () => (typeof window === "undefined" ? null : window.matchMedia("(pointer: coarse)"));
export function useCoarse(): boolean {
    return useSyncExternalStore(cb => {
        const q = coarseQuery(), observer = new MutationObserver(cb);
        q?.addEventListener("change", cb);
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-ws-touch"] });
        return () => { q?.removeEventListener("change", cb); observer.disconnect(); };
    }, () => (coarseQuery()?.matches ?? false) || (typeof document !== "undefined" && document.documentElement.hasAttribute("data-ws-touch")), () => false);
}
export const localGet = (key: string): string | null => {
    try {
        return localStorage.getItem(key);
    }
    catch {
        return null;
    }
};
export const localSet = (key: string, value: string | null) => {
    try {
        if (value === null)
            localStorage.removeItem(key);
        else
            localStorage.setItem(key, value);
    }
    catch { }
};
export function urlKey(url: string) {
    let h = 5381;
    for (let i = 0; i < url.length; i++)
        h = (h * 33) ^ url.charCodeAt(i);
    return (h >>> 0).toString(36);
}
export const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
export function useWriter() {
    const widget = useWidget()!;
    const raw = widget.state.content ?? "";
    const live = useRef(widget), latest = useRef(raw), seen = useRef(raw);
    const pending = useRef<string | null>(null), timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    useLayoutEffect(() => {
        live.current = widget;
        if (raw !== seen.current) {
            seen.current = raw;
            if (pending.current === null)
                latest.current = raw;
        }
    });
    const flush = useCallback(() => {
        if (timer.current) {
            clearTimeout(timer.current);
            timer.current = null;
        }
        const next = pending.current;
        pending.current = null;
        const w = live.current;
        if (next === null || !w.canEdit)
            return;
        if (next !== (w.state.content ?? ""))
            w.update({ content: next });
    }, []);
    const write = useCallback((next: string, wait = 0): boolean => {
        if (next.length > contentMax(live.current.wkey))
            return false;
        if (!live.current.canEdit)
            return false;
        latest.current = next;
        pending.current = next;
        if (timer.current)
            clearTimeout(timer.current);
        timer.current = null;
        if (wait > 0)
            timer.current = setTimeout(flush, wait);
        else
            flush();
        return true;
    }, [flush]);
    const handOver = useCallback(() => { flush(); live.current.contentSync?.flush(); }, [flush]);
    useEffect(() => {
        const hidden = () => {
            if (document.visibilityState === "hidden")
                handOver();
        };
        window.addEventListener("pagehide", handOver);
        document.addEventListener("visibilitychange", hidden);
        return () => { window.removeEventListener("pagehide", handOver); document.removeEventListener("visibilitychange", hidden); handOver(); };
    }, [handOver]);
    const current = useCallback(() => latest.current, []);
    return { write, flush: handOver, latest: current };
}
function savedOf(widget: ReturnType<typeof useWidget>): {
    kind: DocKind;
    id: string;
} | null {
    const kind = widget ? LEGACY_KEYS[baseKey(widget.wkey)]?.kind : undefined;
    if (!widget || !kind || !isDocKind(kind) || widget.state.home === true)
        return null;
    const id = widget.state.toolId ?? instanceOf(widget.wkey);
    return id ? { kind, id } : null;
}
export function useMobileAppHeader() { const widget = useWidget(); return !!(widget?.compact ?? widget?.mobile) && !isPublicView(); }
export function Bar({ name, children, center, mobilePrimary, mobileItems }: {
    name: string;
    children?: ReactNode;
    center?: ReactNode;
    mobilePrimary?: ReactNode;
    mobileItems?: ToolMoreItem[];
}) {
    const widget = useWidget(), owner = useIsBoardOwner(), ownBoard = useOwnBoard(), head = usePanelHead();
    useToolLabels();
    const saved = savedOf(widget), foreign = !!widget?.foreign;
    const compact = !!(widget?.compact ?? widget?.mobile) && !isPublicView();
    const compactBoard = compact && !widget?.mobile;
    const maximise = usePanelMaximiseItem();
    const sharedMore = compact && !center && (mobileItems !== undefined || children == null || children === false);
    const shown = saved ? widgetLabel(`${BASE_KEY_OF[saved.kind]}:${saved.id}`, name) : head?.title ?? name;
    const home = !!saved && !foreign && ownBoard, canRename = owner && !foreign && !!widget?.canEdit && (!!saved || !!head?.rename);
    const [renaming, setRenaming] = useState(false), [error, setError] = useState("");
    const header = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const el = header.current;
        if (!el || !canRename)
            return;
        const beginRename = () => setRenaming(true);
        el.addEventListener("itsha-header-rename", beginRename);
        return () => el.removeEventListener("itsha-header-rename", beginRename);
    }, [canRename]);
    useMessageCard(error, () => setError(""));
    useBack(home && !!widget?.mobile && !!widget.active, () => widget?.update({ home: true }), BACK_LAYER.tool);
    const rename = async (next: string) => {
        if (!saved) {
            head?.rename?.(next, name);
            return;
        }
        try {
            const res = await fetch("/api/v1/do", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ do: "update", tool: saved.kind, in: saved.id, data: { name: next } }) });
            const data = await res.json().catch(() => null);
            if (!res.ok || data?.status !== "done" || !data.data?.tool) {
                setError(data?.text || "The name could not be saved.");
                return;
            }
            rememberTool(data.data.tool);
            void refreshTools();
        }
        catch {
            setError(offlineOr("Could not connect. The name was not saved."));
        }
    };
    const moreItems: ToolMoreItem[] = [
        ...(mobileItems ?? []),
        ...((compactBoard || !!head?.rename) && sharedMore && canRename ? [{ label: "Rename", icon: CHROME.pencil, separator: !!mobileItems?.length, onSelect: () => setRenaming(true) }] : []),
        ...(compactBoard && sharedMore && maximise ? [{ ...maximise, separator: !canRename && !!mobileItems?.length }] : [])
    ];
    return <div ref={header} className={compact ? "tf-bar ot-bar tf-mobile-bar" : "tf-bar ot-bar"} data-bar-glass="">
    {home && (!compact || !center) && <button type="button" className="tf-menu" title={`Back to saved ${KIND_PLURAL[saved.kind]}`} aria-label={`Back to saved ${KIND_PLURAL[saved.kind]}`} onClick={() => widget?.update({ home: true })}><WIcon d={CHROME.back}/></button>}
    {center ?? <span className="tf-title"><span className="ot-title">
      {renaming ? <input className="ot-name-in" autoFocus defaultValue={shown} maxLength={saved ? TOOL_NAME_MAX : PANEL_TITLE_MAX} aria-label="Name" onFocus={e => e.currentTarget.select()} onBlur={e => {
                    setRenaming(false);
                    const v = e.target.value.trim();
                    if ((v || !saved) && v !== shown)
                        void rename(v);
                }} onKeyDown={e => {
                    e.stopPropagation();
                    if (e.key === "Enter")
                        e.currentTarget.blur();
                    if (e.key === "Escape") {
                        e.currentTarget.value = shown;
                        e.currentTarget.blur();
                    }
                }}/>
                : canRename && !compactBoard && !(head?.rename && sharedMore) ? <button type="button" className="ot-name ot-name-btn" title="Rename" onClick={() => setRenaming(true)}>{shown}</button>
                    : <span className="ot-name" title={shown}>{shown}</span>}
      <EditorNotice><SaveStatus /></EditorNotice></span></span>}
    
    {!compact && !center && canRename && saved && !renaming && <RenameTool kind={saved.kind} toolId={saved.id} name={shown}/>}
    {!compact && !center && canRename && !saved && !renaming && <PanelTitleRename name={name}/>}
    <span className="tf-aside">{compact && mobileItems !== undefined ? mobilePrimary : children}</span>
    {compact && !!moreItems.length && <ToolMoreMenu title={shown} items={moreItems}/>}
    {!(compactBoard && sharedMore) && <PanelMaximise />}
    <BodyShareTag />
  </div>;
}
export function Tool({ icon, label, on, menu, onClick, disabled, filled, ...rest }: {
    icon: string;
    label: string;
    on?: boolean;
    menu?: boolean;
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
    disabled?: boolean;
    filled?: boolean;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "children" | "className">) {
    return <button type="button" {...rest} className="tf-tool" aria-label={label} title={label} data-pop-anchor={menu ? "" : undefined} aria-pressed={menu ? undefined : on} aria-expanded={menu ? !!on : undefined} disabled={disabled} onClick={onClick}><Icon name={icon} filled={filled} className={icon === "more" ? "ot-more-icon" : undefined}/></button>;
}
export function Pop({ anchor, onClose, children, label, place = "below", wide = false, headerOptions = false }: {
    anchor: DOMRect | null;
    onClose: () => void;
    children: ReactNode;
    label: string;
    place?: "above" | "below";
    wide?: boolean;
    headerOptions?: boolean;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const widget = useWidget(), head = usePanelHead(), owner = useIsBoardOwner();
    const renameInMenu = headerOptions && !!widget?.compact && !widget.mobile && !isPublicView()
        && owner && !widget.foreign && widget.canEdit && (!!savedOf(widget) || !!head?.rename);
    useLayoutEffect(() => {
        const el = ref.current, host = el?.parentElement;
        if (!el || !anchor || !host)
            return;
        if (!el.matches(":popover-open"))
            el.showPopover();
        positionPanelPopover(el, host, { anchor, place, minWidth: wide ? 280 : 228 });
    }, [anchor, place, wide]);
    useEffect(() => {
        const dismiss = (e: Event) => {
            if (e.target instanceof Node && ref.current?.contains(e.target))
                return;
            if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
                return;
            onClose();
        };
        const key = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !e.defaultPrevented && !hasNestedOverlay(ref.current)) {
                e.stopPropagation();
                e.preventDefault();
                ref.current?.hidePopover();
                onClose();
            }
        };
        window.addEventListener("scroll", dismiss, true);
        window.addEventListener("resize", onClose);
        document.addEventListener("keydown", key, true);
        return () => { window.removeEventListener("scroll", dismiss, true); window.removeEventListener("resize", onClose); document.removeEventListener("keydown", key, true); };
    }, [onClose]);
    return <div ref={ref} popover="auto" className={`ot-pop${wide ? " wide" : ""}`} role="dialog" aria-label={label} onToggle={event => {
            if (event.newState === "closed" && !ref.current?.matches(":popover-open"))
                onClose();
        }}>{children}{renameInMenu && <Rows><Row icon="edit" label="Rename" onClick={() => {
                const bar = ref.current?.closest(".widget-host")?.querySelector(".ot-bar");
                onClose();
                bar?.dispatchEvent(new Event("itsha-header-rename"));
            }}/></Rows>}</div>;
}
export const Rows = ({ children, label }: {
    children: ReactNode;
    label?: string;
}) => <div className="ot-rows" role="group" aria-label={label}>{children}</div>;
export function Row({ icon, label, value, onClick, disabled, danger, check, chevron, href }: {
    icon?: string;
    label: ReactNode;
    value?: ReactNode;
    onClick?: () => void;
    disabled?: boolean;
    danger?: boolean;
    check?: boolean;
    chevron?: boolean;
    href?: string;
}) {
    const body = <>{icon && <Icon name={icon} className="menu-ic"/>}<span className="ot-row-label">{label}</span>{value !== undefined && <span className="ot-row-value">{value}</span>}{check && <span className="ot-row-check"><Icon name="check"/></span>}{chevron && <span className="ot-row-chev"><Icon name="right"/></span>}</>;
    if (href)
        return <a className="ot-row" href={href} target="_blank" rel="noopener noreferrer" onClick={onClick}>{body}</a>;
    return <button type="button" className={`ot-row${danger ? " danger" : ""}`} disabled={disabled} onClick={onClick}>{body}</button>;
}
export function SwitchRow({ icon, label, on, onChange, disabled, sub }: {
    icon?: string;
    label: string;
    on: boolean;
    onChange: (on: boolean) => void;
    disabled?: boolean;
    sub?: string;
}) {
    return <button type="button" className="ot-row" role="switch" aria-checked={on} disabled={disabled} onClick={() => onChange(!on)}>
    {icon && <Icon name={icon} className="menu-ic"/>}<span className="ot-row-label">{label}{sub && <small>{sub}</small>}</span><i className={`ot-switch${on ? " on" : ""}`} aria-hidden="true"/>
  </button>;
}
export function Seg<T extends string>({ value, options, onChange, label, disabled }: {
    value: T;
    options: {
        value: T;
        label: ReactNode;
        title?: string;
    }[];
    onChange: (v: T) => void;
    label: string;
    disabled?: boolean;
}) {
    return <div className="ot-seg" role="radiogroup" aria-label={label} aria-disabled={disabled || undefined}>
    {options.map(o => <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={value === o.value ? "on" : ""} title={o.title} aria-label={o.title} disabled={disabled} onClick={() => onChange(o.value)}>{o.label}</button>)}
  </div>;
}
export const MenuHead = ({ children }: {
    children: ReactNode;
}) => <div className="ot-menu-h">{children}</div>;
export type ToastState = {
    text: string;
    undo?: () => void;
    id: number;
} | null;
export function useToast() {
    const [toast, setToast] = useState<ToastState>(null);
    useEffect(() => {
        if (!toast)
            return;
        const t = setTimeout(() => setToast(null), toast.undo ? 6000 : 3200);
        return () => clearTimeout(t);
    }, [toast]);
    const show = useCallback((text: string, undo?: () => void) => setToast({ text, undo, id: Date.now() }), []);
    return { toast, show, hide: useCallback(() => setToast(null), []) };
}
export function Toast({ toast, hide }: {
    toast: ToastState;
    hide: () => void;
}) {
    if (!toast)
        return null;
    return <div className="ot-toast" role="status" key={toast.id}><span>{toast.text}</span>{toast.undo && <button type="button" onClick={() => { toast.undo?.(); hide(); }}>Undo</button>}</div>;
}
export const EXAMPLES: Record<Exclude<Kind, "text">, {
    url: string;
    label: string;
}> = {
    ebook: { url: "https://mozilla.github.io/pdf.js/web/compressed.tracemonkey-pldi-09.pdf", label: "a research paper" },
    youtube: { url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ", label: "Big Buck Bunny" },
    image: { url: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/0c/GoldenGateBridge-001.jpg/1280px-GoldenGateBridge-001.jpg", label: "the Golden Gate Bridge" },
};
const EMPTY_COPY: Record<Exclude<Kind, "text">, {
    icon: string;
    title: string;
    line: string;
    field: string;
    none: string;
}> = {
    ebook: { icon: "page", title: "Add a PDF", line: "Search, bookmark and pick up where you left off.", field: "Paste a PDF link", none: "No PDF yet" },
    youtube: { icon: "play", title: "Add a video", line: "Watch with timestamped notes beside your work.", field: "Paste a YouTube link", none: "No video yet" },
    image: { icon: "image", title: "Add an image", line: "Zoom into a picture or keep a gallery in sight.", field: "Paste an image link", none: "No image yet" },
};
export function useLinkIntake(root: React.RefObject<HTMLElement | null>, enabled: boolean, take: (text: string, how: "drop" | "paste") => string | null) {
    const [over, setOver] = useState(false);
    const latest = useRef(take);
    useLayoutEffect(() => { latest.current = take; });
    useEffect(() => {
        const el = root.current;
        if (!el || !enabled)
            return;
        let depth = 0;
        const linky = (e: DragEvent) => !!e.dataTransfer && [...e.dataTransfer.types].some(t => t === "text/uri-list" || t === "text/plain");
        const enter = (e: DragEvent) => {
            if (!linky(e))
                return;
            e.preventDefault();
            depth++;
            setOver(true);
        };
        const overFn = (e: DragEvent) => {
            if (!linky(e))
                return;
            e.preventDefault();
            if (e.dataTransfer)
                e.dataTransfer.dropEffect = "link";
        };
        const leave = () => {
            depth = Math.max(0, depth - 1);
            if (!depth)
                setOver(false);
        };
        const drop = (e: DragEvent) => {
            depth = 0;
            setOver(false);
            const text = e.dataTransfer?.getData("text/uri-list") || e.dataTransfer?.getData("text/plain") || "";
            if (!text)
                return;
            e.preventDefault();
            latest.current(text, "drop");
        };
        const paste = (e: ClipboardEvent) => {
            if (isTyping(e.target))
                return;
            const text = e.clipboardData?.getData("text/plain") ?? "";
            if (!text.trim())
                return;
            e.preventDefault();
            latest.current(text, "paste");
        };
        el.addEventListener("dragenter", enter);
        el.addEventListener("dragover", overFn);
        el.addEventListener("dragleave", leave);
        el.addEventListener("drop", drop);
        el.addEventListener("paste", paste);
        return () => { el.removeEventListener("dragenter", enter); el.removeEventListener("dragover", overFn); el.removeEventListener("dragleave", leave); el.removeEventListener("drop", drop); el.removeEventListener("paste", paste); };
    }, [root, enabled]);
    return over;
}
export function barPage(mode: "full" | "safe" = "full") {
    return isPublicView() ? undefined : mode;
}
export function ScrollDropZone(props: ComponentProps<typeof DropZone>) {
    return <div className="ot-drop-page" data-bar-scroll={barPage()}><DropZone {...props}/></div>;
}
export function EmptyLink({ kind, canEdit, loading, onSource, error, onError }: {
    kind: Exclude<Kind, "text">;
    canEdit: boolean;
    loading: boolean;
    onSource: (s: Source) => void | string | null;
    error: string;
    onError: (e: string) => void;
}) {
    const copy = EMPTY_COPY[kind], [draft, setDraft] = useState("");
    const field = useRef<HTMLInputElement>(null), widget = useWidget(), hintId = useId();
    const coarse = useCoarse();
    useEffect(() => {
        if (coarse || loading || !canEdit || !widget?.active)
            return;
        const a = document.activeElement;
        if (a && a !== document.body && isTyping(a))
            return;
        field.current?.focus({ preventScroll: true });
    }, [coarse, loading, canEdit, widget?.active]);
    const submit = (text: string, broadcast = false) => {
        if (!canEdit || loading)
            return inputRefused(loading ? "This app is still loading." : "View only");
        const parsed = intake(kind, text);
        const problem = "error" in parsed ? parsed.error : onSource(parsed.source);
        if (problem) {
            onError(problem);
            if (!broadcast && field.current)
                focusField(field.current);
            return inputRefused(problem);
        }
        onError("");
        return inputSent();
    };
    useUniversalReceiver({ text: setDraft, send: () => submit(draft, true),
        unavailable: loading ? "This app is still loading." : undefined });
    if (!canEdit && !loading)
        return <div className="ot-empty" data-bar-scroll={barPage("safe")}><span className="ot-empty-icon"><Icon name={copy.icon}/></span><strong>{copy.none}</strong><p>An editor of this Space can add one for everyone.</p></div>;
    if (loading)
        return <PresentationWait><div className="ot-empty" data-bar-scroll={barPage("safe")} role="status" aria-busy="true"><span className="ot-loading-line"/>Loading…</div></PresentationWait>;
    return <div className="ot-empty stu" data-bar-scroll={barPage()}><DropZone local={false} icon={kind === "ebook" ? SK.doc : kind === "youtube" ? SK.play : SK.image} title={copy.title} line={copy.line}>
    <form className="ot-linkform" noValidate onSubmit={e => { e.preventDefault(); submit(draft); }}>
      <input ref={field} className="ot-field" type="url" inputMode="url" autoComplete="off" autoCapitalize="off" spellCheck={false} enterKeyHint="go" aria-label={copy.field} placeholder={copy.field} value={draft} maxLength={2000} disabled={loading} aria-invalid={!!error} aria-describedby={hintId} onChange={e => {
            setDraft(e.target.value);
            if (error)
                onError("");
        }} onPaste={e => {
            const t = e.clipboardData.getData("text/plain");
            if (t && !("error" in intake(kind, t))) {
                e.preventDefault();
                setDraft(t.trim());
                submit(t);
            }
        }}/>
      <button type="submit" className="ot-primary" disabled={loading} {...keepKeyboard}>Open</button>
    </form>
    <p id={hintId} className={`ot-hint${error ? " err" : ""}`} role={error ? "alert" : undefined}>{error || (loading ? "Loading…" : "You can also drop or paste a link anywhere here.")}</p>
    <button type="button" className="ot-quiet" disabled={loading} onClick={() => submit(EXAMPLES[kind].url)}>Try an example: {EXAMPLES[kind].label}</button>
  </DropZone></div>;
}
export function LinkField({ label, hint, onSubmit, submitLabel }: {
    label: string;
    hint: string;
    onSubmit: (text: string) => string | null;
    submitLabel: string;
}) {
    const [draft, setDraft] = useState(""), [error, setError] = useState("");
    const field = useRef<HTMLInputElement>(null), hintId = `${useId()}-hint`;
    useUniversalReceiver({ text: setDraft, send: () => { const error = onSubmit(draft); setError(error ?? ""); return error ? inputRefused(error) : inputSent(); } });
    return <form className="ot-menu-form" noValidate onSubmit={e => {
            e.preventDefault();
            const err = onSubmit(draft);
            setError(err ?? "");
            if (err && field.current)
                focusField(field.current);
        }}>
    <input ref={field} className="ot-field" type="url" inputMode="url" autoFocus autoComplete="off" spellCheck={false} placeholder={label} aria-label={label} value={draft} maxLength={2000} aria-invalid={!!error} aria-describedby={hintId} onChange={e => { setDraft(e.target.value); setError(""); }}/>
    <p id={hintId} className={`ot-hint${error ? " err" : ""}`} role={error ? "alert" : undefined}>{error || hint}</p>
    <button type="submit" className="ot-primary" {...keepKeyboard}>{submitLabel}</button>
  </form>;
}
