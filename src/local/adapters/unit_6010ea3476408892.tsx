import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { NavbarPosition } from "../../lib/space-chrome-hint.ts";
import { WIcon } from "../../app/space/workspace/WIcon.tsx";
import { BACK_LAYER, useBack } from "../../app/space/workspace/back-stack.ts";
import { useSpaceReorder, type SpaceView } from "../../app/space/workspace/space-navigation.ts";
import { CHROME } from "../../app/space/workspace/icons.ts";
import { NAVIGATION_CHANGED, openNavigation, type NavigationSection } from "../../app/space/workspace/navigation.ts";
import { SPACE_NAME_MAX, type SpaceState } from "../../app/space/workspace/space-state.ts";
import { type Space, type SpaceSummary } from "../../app/space/workspace/spaces.ts";
import type { ToolSummary } from "../../app/space/workspace/tools.ts";
import { SPACE_TEMPLATES, type SpaceTemplateId } from "../../app/space/workspace/space-templates.ts";
import { SpaceTemplatePreview } from "../../app/space/workspace/SpaceTemplatePreview.tsx";
import { SpaceLayoutIcon, type SpaceLayoutPreview } from "../../app/space/workspace/SpaceLayoutIcon.tsx";
import { useSpacePreviews } from "../../app/space/workspace/space-preview.ts";
import { SpaceActionsMenu } from "../../app/space/workspace/SpaceActionsMenu.tsx";
import { SpaceDragPreview } from "../../app/space/workspace/SpaceDragPreview.tsx";
import { SpaceTabsOverflow } from "../../app/space/workspace/SpaceTabsOverflow.tsx";
import { useFieldErrors } from "../../app/space/workspace/field-errors.tsx";
import { keepKeyboard } from "../../app/space/workspace/phone-viewport.ts";
import { SPACE_CARRY_MENU_EVENT, type SpaceCarryMenu } from "../../app/space/workspace/space-drag-hover.ts";
import type { SpaceMember } from "./unit_463180917e0dd516.ts";
export const preloadSpaceSharing = (): Promise<void> => Promise.resolve();
const TEMPLATE_ICON = "M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z";
const SPACE_VIEW_LABELS: Record<SpaceView, string> = { tiled: "Tiled", floating: "Floating", tabbed: "Tabbed", deck: "Deck" };
const LOCAL_TEMPLATES = SPACE_TEMPLATES.filter((t) => t.id === "lifestyle" || t.id === "productivity");
type Props = {
    tabbed?: boolean;
    onBackPeople?: () => void;
    navbarPosition: NavbarPosition;
    navbarOnly?: boolean;
    navbarHost?: HTMLElement | null;
    onNavbarOpen?: () => void;
    onReorder: (id: string, targetId: string) => void;
    canChooseLayout: boolean;
    layoutForSpace: (id: string) => {
        view: SpaceView;
        override: SpaceView | null;
    };
    onSpaceView: (id: string, view: SpaceView | null) => void;
    onAppearance: (id: string) => void;
    onPeople: (id: string) => void;
    peopleOpen: boolean;
    pendingSpaces?: SpaceSummary[];
    inventoryState?: "loading" | "ready" | "error";
    onRetryInventory?: () => void;
    spaceOrder?: string[];
    spaces: Space[];
    activeId: string;
    busy?: boolean;
    sharedLayout?: string;
    tools: ToolSummary[];
    userId: string;
    onDismissShared: () => void;
    activeLayout?: Pick<SpaceState, "layout" | "floats" | "mode">;
    onSwitch: (id: string) => void;
    onCreate: (name: string, template?: SpaceTemplateId, shared?: string) => Promise<boolean>;
    onRename: (id: string, name: string) => void;
    onDelete: (id: string) => void;
    onLeave: (id: string) => Promise<boolean>;
    onArrange: (id: string) => void;
    onMembers: (id: string, members: SpaceMember[]) => void;
};
function nextName(spaces: Space[], base = "Space"): string {
    const taken = new Set(spaces.map((s) => s.name.toLowerCase()));
    if (base !== "Space" && !taken.has(base.toLowerCase()))
        return base;
    for (let n = base === "Space" ? spaces.length + 1 : 2; n < 100; n++) {
        const name = `${base.slice(0, 35)} ${n}`;
        if (!taken.has(name.toLowerCase()))
            return name;
    }
    return "New space";
}
export function readSharedToken(_value: string): string {
    return "";
}
export const SpaceMenu = memo(function SpaceMenu({ tabbed = false, navbarPosition, navbarOnly = false, navbarHost, onNavbarOpen, onReorder, canChooseLayout, layoutForSpace, onSpaceView, onAppearance, spaceOrder, spaces, activeId, busy, userId, activeLayout, onSwitch, onCreate, onRename, onDelete, onArrange, onDismissShared, }: Props) {
    const [open, setOpen] = useState(false);
    const [view, setView] = useState<"list" | "templates">("list");
    const tabActiveId = activeId;
    const switchFromTab = (id: string) => {
        if (id !== activeId)
            onSwitch(id);
    };
    const [navbarOpen, setNavbarOpen] = useState(false);
    const [carry, setCarry] = useState(false);
    const carryRef = useRef(false);
    const menuId = useId();
    const navbarButton = useRef<HTMLButtonElement>(null);
    const navbarAnchor = useRef<HTMLButtonElement | null>(null);
    const menuBox = useRef<HTMLDivElement>(null);
    const [editing, setEditing] = useState<string | null>(null);
    const [draft, setDraft] = useState("");
    const nameCheck = useFieldErrors({ name: !draft.trim() && "Enter a name." });
    const resetName = nameCheck.reset;
    const [ask, setAsk] = useState<{
        id: string;
        kind: "arrange" | "delete";
    } | null>(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const box = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const button = useRef<HTMLButtonElement>(null);
    const [host, setHost] = useState<HTMLElement | null>(null);
    const lock = useRef(false);
    const active = spaces.find((s) => s.id === activeId) ?? spaces[0];
    const previews = useSpacePreviews(userId);
    const previewState = (space?: Space): SpaceLayoutPreview | undefined => {
        const state = space?.id === activeId ? (activeLayout ?? space?.state) : space ? (previews.get(space.id) ?? space.state) : undefined;
        if (!space || !state)
            return state;
        const layoutView = layoutForSpace(space.id).view;
        if (layoutView === "deck")
            return { ...state, view: "deck" };
        return (layoutView !== "tiled" && layoutView !== "floating") || layoutView === state.mode ? state : { ...state, mode: layoutView };
    };
    const asking = ask ? spaces.find((s) => s.id === ask.id) : null;
    const working = !!busy || saving;
    const orderedSpaces = useMemo(() => {
        const all = new Map(spaces.map((s) => [s.id, s]));
        return [...new Set([...(spaceOrder ?? []), ...all.keys()])].filter((id) => all.has(id)).map((id) => all.get(id)!);
    }, [spaces, spaceOrder]);
    const spaceIds = useMemo(() => orderedSpaces.map((s) => s.id), [orderedSpaces]);
    useLayoutEffect(() => {
        if (!navbarHost)
            return;
        navbarHost.toggleAttribute("data-tabbed-people", false);
        navbarHost.toggleAttribute("data-shared-strip", false);
    }, [navbarHost]);
    const reorderSpaces = useCallback((id: string, targetId: string) => {
        if (id !== targetId)
            onReorder(id, targetId);
    }, [onReorder]);
    const verticalNavbar = navbarPosition === "left" || navbarPosition === "right";
    const rowDrag = useSpaceReorder({ ids: spaceIds, onMove: reorderSpaces, axis: "y", disabled: working || !!editing });
    const tabDrag = useSpaceReorder({ ids: spaceIds, onMove: reorderSpaces, axis: verticalNavbar ? "y" : "x", disabled: working });
    const draggingSpace = spaces.find((s) => s.id === (rowDrag.draggingId ?? tabDrag.draggingId));
    const dragPosition = rowDrag.preview ?? tabDrag.preview;
    const close = useCallback(() => {
        setOpen(false);
        carryRef.current = false;
        setCarry(false);
        setView("list");
        setEditing(null);
        setAsk(null);
        onDismissShared();
    }, [onDismissShared]);
    useEffect(() => {
        if (!open)
            return;
        const select = (e: Event) => {
            if ((e as CustomEvent<NavigationSection>).detail !== "spaces")
                close();
        };
        window.addEventListener(NAVIGATION_CHANGED, select);
        return () => window.removeEventListener(NAVIGATION_CHANGED, select);
    }, [open, close]);
    useEffect(() => {
        if (!tabbed)
            return;
        const toggle = (e: Event) => {
            const detail = (e as CustomEvent<SpaceCarryMenu>).detail;
            if (!detail?.open) {
                if (carryRef.current) {
                    carryRef.current = false;
                    setCarry(false);
                    setOpen(false);
                    setView("list");
                }
                return;
            }
            if (!navbarHost || !navbarButton.current)
                return;
            navbarAnchor.current = navbarButton.current;
            carryRef.current = true;
            setCarry(true);
            setNavbarOpen(true);
            setView("list");
            setEditing(null);
            setAsk(null);
            setError("");
            setOpen(true);
        };
        window.addEventListener(SPACE_CARRY_MENU_EVENT, toggle);
        return () => window.removeEventListener(SPACE_CARRY_MENU_EVENT, toggle);
    }, [tabbed, navbarHost]);
    useBack(tabbed && (open || !!ask), () => {
        if (ask)
            setAsk(null);
        else
            close();
    }, BACK_LAYER.shell + 1);
    useEffect(() => {
        if (navbarOpen && !navbarHost)
            close();
    }, [navbarHost, navbarOpen, close]);
    useLayoutEffect(() => {
        const popup = menuBox.current;
        const anchor = navbarAnchor.current ?? navbarButton.current;
        if (!open || (!navbarOpen && !navbarOnly) || !navbarHost || !popup || !anchor)
            return;
        const place = () => {
            if (!anchor.isConnected || !popup.isConnected)
                return;
            const viewport = window.visualViewport;
            const frame = navbarHost.getBoundingClientRect();
            const btn = anchor.getBoundingClientRect();
            const leftEdge = (viewport?.offsetLeft ?? 0) + 8;
            const topEdge = (viewport?.offsetTop ?? 0) + 8;
            const rightEdge = (viewport?.offsetLeft ?? 0) + (viewport?.width ?? window.innerWidth) - 8;
            const bottomEdge = (viewport?.offsetTop ?? 0) + (viewport?.height ?? window.innerHeight) - 8;
            const vertical = navbarPosition === "left" || navbarPosition === "right";
            let side = navbarPosition;
            const availableRight = Math.max(0, rightEdge - frame.right - 6);
            const availableLeft = Math.max(0, frame.left - leftEdge - 6);
            if (side === "left" && availableRight < 180 && availableLeft > availableRight)
                side = "right";
            else if (side === "right" && availableLeft < 180 && availableRight > availableLeft)
                side = "left";
            const maxWidth = vertical ? Math.min(rightEdge - leftEdge, side === "left" ? availableRight : availableLeft) : rightEdge - leftEdge;
            const below = Math.max(0, bottomEdge - btn.bottom - 6);
            const above = Math.max(0, btn.top - topEdge - 6);
            let aboveAnchor = side === "bottom";
            if (!vertical && (aboveAnchor ? above : below) < 120 && (aboveAnchor ? below : above) > (aboveAnchor ? above : below))
                aboveAnchor = !aboveAnchor;
            const maxHeight = vertical ? bottomEdge - topEdge : aboveAnchor ? above : below;
            popup.style.position = "fixed";
            popup.style.width = `${Math.max(0, Math.min(tabbed && view === "list" ? 360 : 460, maxWidth))}px`;
            popup.style.maxWidth = `${Math.max(0, maxWidth)}px`;
            popup.style.maxHeight = `${Math.max(0, maxHeight)}px`;
            popup.style.transform = "none";
            const rect = popup.getBoundingClientRect();
            const x = vertical ? (side === "left" ? frame.right + 6 : frame.left - rect.width - 6) : tabbed ? leftEdge + (rightEdge - leftEdge - rect.width) / 2 : btn.left;
            const y = vertical ? btn.top : aboveAnchor ? btn.top - rect.height - 6 : btn.bottom + 6;
            popup.style.left = `${Math.max(leftEdge, Math.min(x, rightEdge - rect.width))}px`;
            popup.style.top = `${Math.max(topEdge, Math.min(y, bottomEdge - rect.height))}px`;
            popup.style.right = "auto";
            popup.style.bottom = "auto";
        };
        place();
        let raf = 0;
        const schedule = () => {
            if (!raf)
                raf = requestAnimationFrame(() => { raf = 0; place(); });
        };
        const onScroll = (event: Event) => {
            if (event.target instanceof Node && popup.contains(event.target))
                return;
            schedule();
        };
        const observer = new ResizeObserver(schedule);
        observer.observe(navbarHost);
        observer.observe(anchor);
        observer.observe(popup);
        window.addEventListener("resize", schedule, { passive: true });
        window.addEventListener("scroll", onScroll, { capture: true, passive: true });
        window.visualViewport?.addEventListener("resize", schedule);
        window.visualViewport?.addEventListener("scroll", schedule);
        return () => {
            cancelAnimationFrame(raf);
            observer.disconnect();
            window.removeEventListener("resize", schedule);
            window.removeEventListener("scroll", onScroll, true);
            window.visualViewport?.removeEventListener("resize", schedule);
            window.visualViewport?.removeEventListener("scroll", schedule);
            for (const property of ["position", "width", "left", "right", "top", "bottom", "max-height", "max-width", "transform"]) {
                popup.style.removeProperty(property);
            }
        };
    }, [open, navbarOpen, navbarOnly, navbarHost, navbarPosition, host, view, editing, spaces, tabbed]);
    useLayoutEffect(() => {
        setHost(box.current?.closest<HTMLElement>(".tw") ?? null);
    }, []);
    useEffect(() => {
        if (!open && !ask)
            return;
        if (carry)
            return;
        const down = (e: PointerEvent) => {
            const t = e.target as Element | null;
            const opener = navbarOpen || navbarOnly ? (navbarAnchor.current ?? navbarButton.current) : null;
            if (!ask && !box.current?.contains(t) && !opener?.contains(t) && !t?.closest?.("[data-space-menu-layer],.sl-space-actions-pop")) {
                close();
            }
        };
        const key = (e: KeyboardEvent) => {
            if (e.key !== "Escape" || e.defaultPrevented || document.querySelector(".sl-space-actions-pop:popover-open, .workspace-info-pop:popover-open"))
                return;
            if (ask) {
                setAsk(null);
                return;
            }
            close();
            (navbarOpen || navbarOnly ? (navbarAnchor.current ?? navbarButton.current) : button.current)?.focus();
        };
        document.addEventListener("pointerdown", down, true);
        document.addEventListener("keydown", key);
        return () => {
            document.removeEventListener("pointerdown", down, true);
            document.removeEventListener("keydown", key);
        };
    }, [open, ask, close, navbarOpen, navbarOnly, carry]);
    useEffect(() => {
        if (editing !== null) {
            input.current?.focus();
            input.current?.select();
        }
    }, [editing]);
    useEffect(() => { resetName(); }, [editing, resetName]);
    useEffect(() => {
        if (open)
            lock.current = false;
    }, [open]);
    async function create(name: string, template?: SpaceTemplateId) {
        if (lock.current || working)
            return;
        lock.current = true;
        setSaving(true);
        setError("");
        let created = false;
        try {
            if (await onCreate(name, template)) {
                created = true;
                close();
            }
            else {
                setError("Could not create this space. Please try again.");
            }
        }
        catch {
            setError("Could not create this space. Please try again.");
        }
        finally {
            if (!created)
                lock.current = false;
            setSaving(false);
        }
    }
    function commit() {
        if (nameCheck.stop())
            return;
        const name = draft.replace(/\s+/g, " ").trim();
        if (!name)
            return;
        if (editing === "") {
            void create(name);
            return;
        }
        if (editing) {
            onRename(editing, name);
            setEditing(null);
        }
    }
    const editor = (id: string) => (<form className="sl-nameform" noValidate onSubmit={(e) => { e.preventDefault(); commit(); }}>
      <input aria-label={id ? "Rename space" : "Space name"} value={draft} maxLength={SPACE_NAME_MAX} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => {
            if (e.key === "Enter" && (e.repeat || e.nativeEvent.isComposing)) {
                e.preventDefault();
                return;
            }
            if (e.key === "Escape") {
                e.stopPropagation();
                setEditing(null);
            }
        }} {...nameCheck.field("name", { ref: input })}/>
      <button className="sl-primary" disabled={working} {...keepKeyboard}>{id ? "Save" : "Create"}</button>
      <button type="button" className="sl-icon" aria-label="Cancel naming space" onClick={() => setEditing(null)}>
        <WIcon d={CHROME.close}/>
      </button>
      {nameCheck.message("name")}
    </form>);
    const openNavbar = (anchor: HTMLButtonElement, showList = true, onOpened?: () => void) => {
        navbarAnchor.current = anchor;
        openNavigation("spaces", () => {
            onNavbarOpen?.();
            setNavbarOpen(true);
            setView("list");
            setEditing(null);
            setError("");
            setOpen(showList);
            onOpened?.();
        });
    };
    const spaceActions = (s: Space, fromNavbar = false) => {
        const layout = canChooseLayout ? layoutForSpace(s.id) : null;
        const prepare = (action: () => void, showList = false) => {
            if (fromNavbar && navbarAnchor.current)
                openNavbar(navbarAnchor.current, showList, action);
            else
                action();
        };
        return (<SpaceActionsMenu name={s.name} disabled={working} tabbed={tabbed} navbarPosition={fromNavbar ? navbarPosition : undefined} onOpen={fromNavbar ? (anchor) => { navbarAnchor.current = anchor; } : undefined}>
        <button type="button" role="menuitem" disabled={working} aria-label={`Rename ${s.name}`} onClick={() => prepare(() => { setEditing(s.id); setDraft(s.name); }, true)}>
          <WIcon d={CHROME.pencil}/><span>Rename</span>
        </button>
        <button type="button" role="menuitem" disabled={working} aria-label={`Appearance for ${s.name} only`} title="Appearance for this space only" onClick={() => { close(); onAppearance(s.id); }}>
          <WIcon d={CHROME.appearance}/><span>Appearance</span>
        </button>
        <button type="button" role="menuitem" disabled={working || !previewState(s)?.layout} aria-label={`Auto arrange ${s.name}`} title="Auto arrange layout" onClick={() => prepare(() => setAsk({ id: s.id, kind: "arrange" }))}>
          <WIcon d={CHROME.refresh}/><span>Auto arrange</span>
        </button>
        {layout && (<label className="sl-space-layout-row" title={`Layout for ${s.name} only`}>
            <WIcon d={CHROME.tiled}/><span className="sl-space-layout-label">Layout</span>
            <span className="workspace-layout-select-wrap">
              <select className="workspace-layout-select" aria-label={`Layout for ${s.name} only`} value={layout.override ?? "default"} disabled={working} onChange={(e) => onSpaceView(s.id, e.target.value === "default" ? null : (e.target.value as SpaceView))}>
                <option value="default">Default</option>
                {layout.override === "tabbed" && <option value="tabbed" hidden>{SPACE_VIEW_LABELS.tabbed}</option>}
                {(["tiled", "floating", "deck"] as const).map((choice) => (<option key={choice} value={choice}>{SPACE_VIEW_LABELS[choice]}</option>))}
              </select>
              <svg viewBox="0 0 12 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m1 1 5 5 5-5"/>
              </svg>
            </span>
          </label>)}
        <button type="button" role="menuitem" className="sl-space-action-danger" disabled={working || spaces.length <= 1} aria-label={`Delete ${s.name}`} title={spaces.length <= 1 ? "Keep at least one space" : "Delete"} onClick={() => prepare(() => setAsk({ id: s.id, kind: "delete" }))}>
          <WIcon d={CHROME.trash}/><span>Delete</span>
        </button>
      </SpaceActionsMenu>);
    };
    const row = (s: Space) => editing === s.id ? (<div key={s.id} className="pl-row sl-edit">{editor(s.id)}</div>) : (<div className={`pl-row sl-space sl-space-managed${s.id === activeId ? " active" : ""}${rowDrag.draggingId === s.id ? " sl-dragging" : ""}${rowDrag.overId === s.id && rowDrag.draggingId !== s.id ? " sl-drop-target" : ""}`} key={s.id} data-space-order-id={s.id} data-space-hover-id={s.id} data-space-drop={rowDrag.overId === s.id ? (rowDrag.dropSide ?? undefined) : undefined}>
        <button type="button" className="sl-icon sl-grip" aria-label={`Reorder ${s.name}`} title="Drag to reorder" disabled={working || orderedSpaces.length < 2} {...rowDrag.bind(s.id)} onKeyDown={(e) => {
            const index = orderedSpaces.findIndex((x) => x.id === s.id);
            const next = orderedSpaces[index + (e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0)];
            if (next && next.id !== s.id) {
                e.preventDefault();
                reorderSpaces(s.id, next.id);
            }
        }}>
          <WIcon d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01"/>
        </button>
        <button className="sl-space-open" disabled={working} aria-current={s.id === activeId || undefined} onClick={() => {
            if (s.id !== activeId)
                onSwitch(s.id);
            close();
        }}>
          <SpaceLayoutIcon state={previewState(s)} className="sl-glyph"/>
          <span className="sl-space-text">
            <span className="sl-space-name">
              <strong>{s.name}</strong>
              {s.id === activeId && <WIcon d={CHROME.check} className="sl-tick"/>}
            </span>
          </span>
        </button>
        <div className="sl-space-controls">{spaceActions(s)}</div>
      </div>);
    const menu = open && (<div ref={menuBox} id={menuId} className={`tw-menu tw-spacemenu sl-menu${navbarOpen || navbarOnly ? " workspace-spaces-popover" : ""}${tabbed && (navbarOpen || navbarOnly) ? " workspace-spaces-dropdown" : ""}`} data-space-menu-layer data-space-carry-list={carry || undefined} role="dialog" aria-label="Spaces">
      {view === "templates" ? (<>
          <header className="sl-head">
            <button className="sl-icon" aria-label="Back to spaces" onClick={() => setView("list")}><WIcon d={CHROME.back}/></button>
            <div className="sl-head-mid"><h2>Templates</h2><p>Start with a ready-made layout</p></div>
            <button className="sl-icon" aria-label="Close spaces" onClick={close}><WIcon d={CHROME.close}/></button>
          </header>
          <div className="sl-content">
            {error && <p className="sl-error" role="alert">{error}</p>}
            <div className="sl-templates">
              {LOCAL_TEMPLATES.map((t) => (<button className={`sl-template sl-${t.id}`} key={t.id} disabled={working} onClick={() => void create(nextName(spaces, t.name), t.id)} aria-label={`Create ${t.name} space`}>
                  <SpaceTemplatePreview template={t.id}/>
                  <span className="sl-template-copy">
                    <strong>{t.name}<WIcon d={CHROME.forward}/></strong>
                    <span>{t.description}</span>
                    <small>{t.includes.join(" · ")}</small>
                  </span>
                </button>))}
            </div>
            <p className="sl-caption">Each template creates a separate space with fresh apps.</p>
          </div>
        </>) : (<>
          <header className="sl-head">
            <div><h2>Spaces</h2></div>
            <button className="sl-icon" aria-label="Close spaces" onClick={close}><WIcon d={CHROME.close}/></button>
          </header>
          <div className="sl-content">
            {error && <p className="sl-error" role="alert">{error}</p>}
            <p className="sl-order-hint">Drag the handles to reorder spaces on this device.</p>
            <p className="pl-h">Yours</p>
            <div className="pl-group sl-group" data-space-order-list>
              {orderedSpaces.map((s) => row(s))}
              {editing === "" ? (<div className="pl-row sl-edit">{editor("")}</div>) : (<button type="button" className="pl-row sl-act" disabled={working} onClick={() => { setEditing(""); setDraft(nextName(spaces)); }}>
                  <span><WIcon d={CHROME.spaceAdd}/>New space</span>
                </button>)}
              <button type="button" className="pl-row sl-act" disabled={working} onClick={() => { setView("templates"); setEditing(null); setError(""); }}>
                <span><WIcon d={TEMPLATE_ICON}/>From a template</span>
                <i className="pl-chevron" aria-hidden="true"/>
              </button>
            </div>
          </div>
        </>)}
      <footer className="sl-footer">
        <span>{working ? "Saving…" : `${spaces.length} ${spaces.length === 1 ? "space" : "spaces"}`}</span>
        <span>Saved in this browser</span>
      </footer>
    </div>);
    const createWorkspace = (<button type="button" ref={navbarButton} className="workspace-space-add workspace-space-add-last" aria-label="New space" data-nav-tooltip="New space" disabled={working} onClick={(e) => {
            if (open && navbarOpen && navbarAnchor.current === e.currentTarget) {
                close();
                return;
            }
            openNavbar(e.currentTarget, true, () => { setEditing(""); setDraft(nextName(spaces)); });
        }}>
      <WIcon d={CHROME.plus}/>
    </button>);
    const navbarRow = (s: Space) => (<div key={s.id} data-space-order-id={s.id} data-space-hover-id={s.id} data-space-drop={tabDrag.overId === s.id ? (tabDrag.dropSide ?? undefined) : undefined} className={`workspace-space-tab${s.id === tabActiveId ? " active" : ""}${tabDrag.draggingId === s.id ? " sl-dragging" : ""}${tabDrag.overId === s.id && tabDrag.draggingId !== s.id ? " sl-drop-target" : ""}`}>
      <button type="button" role="tab" aria-selected={s.id === tabActiveId} aria-label={s.name} data-nav-tooltip={s.name} tabIndex={s.id === tabActiveId || (!orderedSpaces.some((space) => space.id === tabActiveId) && s.id === orderedSpaces[0]?.id) ? 0 : -1} disabled={working} {...tabDrag.bind(s.id)} onKeyDown={(e) => {
            const previousKey = verticalNavbar ? "ArrowUp" : "ArrowLeft";
            const nextKey = verticalNavbar ? "ArrowDown" : "ArrowRight";
            const index = orderedSpaces.findIndex((x) => x.id === s.id);
            const next = orderedSpaces[index + (e.key === previousKey ? -1 : e.key === nextKey ? 1 : 0)];
            if (next && next.id !== s.id) {
                e.preventDefault();
                if (e.altKey)
                    reorderSpaces(s.id, next.id);
                else
                    switchFromTab(next.id);
            }
        }} onClick={() => { close(); switchFromTab(s.id); }}>
        <span className="workspace-space-layout"><SpaceLayoutIcon state={previewState(s)}/></span>
        <span className="workspace-space-name">{s.name}</span>
      </button>
      {spaceActions(s, true)}
    </div>);
    const navbar = tabbed ? (<div className="workspace-tabbed-switcher">
      <button ref={navbarButton} type="button" className="workspace-spaces-trigger tabbed" data-space-carry-title="" aria-label={`Switch space: ${active?.name ?? "Space"}`} aria-haspopup="dialog" aria-controls={menuId} aria-expanded={open && navbarOpen} data-nav-tooltip={active?.name ?? "Spaces"} disabled={working} onClick={(event) => {
            if (open && navbarOpen)
                close();
            else
                openNavbar(event.currentTarget);
        }}>
        <SpaceLayoutIcon state={previewState(active)}/>
        <span>{active?.name ?? "Space"}</span>
        <WIcon d={CHROME.chevron}/>
      </button>
    </div>) : (<>
      <SpaceTabsOverflow scope={userId} dragging={!!draggingSpace} position={navbarPosition} activeId={tabActiveId} orderKey={orderedSpaces.map((space) => space.id).join("|")} ariaLabel="Your spaces" footer={verticalNavbar ? createWorkspace : undefined}>
        {orderedSpaces.map((s) => navbarRow(s))}
      </SpaceTabsOverflow>
      {!verticalNavbar && createWorkspace}
    </>);
    return (<div className="tw-spacebox" ref={box}>
      {!navbarOnly && (<button ref={button} className="tw-spacebtn" data-nav-tooltip={active ? `Spaces · ${active.name}` : "Switch or manage spaces"} aria-label={`Spaces: ${active?.name ?? "Space"}`} aria-expanded={open && !navbarOpen} onClick={() => (open && !navbarOpen ? close() : openNavigation("spaces", () => { setNavbarOpen(false); setOpen(true); }))}>
          <SpaceLayoutIcon state={previewState(active)}/>
          <span className="tw-spacename">{active?.name ?? "Space"}</span>
          {busy && <span className="tw-spacedot" aria-hidden/>}
          <span className="tw-space-label">{active?.name ?? "Space"}</span>
        </button>)}
      {navbarHost && createPortal(navbar, navbarHost)}
      {host && draggingSpace && dragPosition && createPortal(<SpaceDragPreview name={draggingSpace.name} state={previewState(draggingSpace)} position={dragPosition} axis={rowDrag.draggingId || verticalNavbar ? "y" : "x"}/>, host)}
      {menu && ((navbarOpen || navbarOnly) && host ? createPortal(menu, host) : menu)}
      {ask && asking && host && createPortal(<div className="tw-ask-veil" onPointerDown={(e) => {
                if (e.target === e.currentTarget)
                    setAsk(null);
            }}>
          <div className="tw-ask" role="dialog" aria-modal="true" aria-labelledby="tw-ask-t">
            <h3 id="tw-ask-t">{ask.kind === "arrange" ? "Auto arrange this space?" : "Delete this space?"}</h3>
            <p>
              {ask.kind === "arrange" ? (<>We’ll resize and arrange the panels in <b>{asking.name}</b> for this screen. Your apps, tab groups and content stay.</>) : (<><b>{asking.name}</b> and its arrangement will be removed from this browser. This cannot be undone.</>)}
            </p>
            <div className="tw-ask-row">
              <button className="tw-ask-no" onClick={() => setAsk(null)}>Cancel</button>
              <button className={`tw-ask-yes${ask.kind !== "arrange" ? " danger" : ""}`} disabled={working} onClick={() => {
                if (ask.kind === "arrange") {
                    onArrange(ask.id);
                    setOpen(false);
                }
                else
                    onDelete(ask.id);
                setAsk(null);
            }}>
                {ask.kind === "arrange" ? "Auto arrange" : "Delete"}
              </button>
            </div>
          </div>
        </div>, host)}
    </div>);
});
