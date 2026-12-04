"use client";
import "./board-motion.ts";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { Workspace, type SpaceControls } from "./Workspace.tsx";
import { trackSpaceOpen } from "../../../local/adapters/unit_844f916d967a9e08.ts";
import { gaAccount } from "../../../local/adapters/unit_9cd51db3a8180090.ts";
import { Skeleton } from "./Skeleton.tsx";
import { preloadSpaceBodies } from "../boot-bodies.ts";
import { afterBoardIdle } from "../boot-idle.ts";
import { activeSpaceId, apiListSpaces, apiCreateSpace, apiDeleteSpace, apiPutState, apiRenameSpace, cacheSpace, clearNamespace, completeMigration, hydrate, ownsSpace, pendingLegacyState, setActiveSpaceId, spaceNamespace, spaceSync, type Space, type SpaceSummary, WEB_LINK_CHANGED, subscribeSpaceTouch, type WebLinkChange } from "./spaces.ts";
import { rememberShared, rememberTool, resetAccountLabels } from "./tool-names.ts";
import type { ToolSummary } from "./tools.ts";
import type { Local_f28713234a8c } from "../../../local/adapters/unit_1eb362863e79a2c8.ts";
import type { SpaceState } from "./space-state.ts";
import { arrangeTiles, arrangeWindows, layoutPanels } from "./auto-arrange.ts";
import { seedFloats } from "./floats.ts";
import { WORKSPACE_CAPACITY_HINT } from "./workspace-capacity.ts";
import { setSessionHint } from "../../../lib/session-hint.ts";
import { syncAccountURL } from "../../../local/adapters/unit_e1616f98e8f65d1b.ts";
import { openNavigation } from "./navigation.ts";
import { handoffFocus } from "./focus-handoff.ts";
import { decodeSharedLayout, type SpaceTemplateId } from "./space-templates.ts";
import { pollWhenDisconnected, startRealtime, subscribeRealtime } from "../../../local/adapters/unit_d91ca45af96f51d0.ts";
import { seedTools, SPACE_DELETED_EVENT } from "./tools-store.ts";
import { currentNamespace, hasGeneralLook, loadGeneralLook, restoreNamespace } from "./persist.ts";
import { GUEST_ID, isDemoSignedIn, isGuest, isViewOnly, observePlanRefusals, openGate, readPlan, type GateReason } from "../../../local/adapters/unit_ea991d43e61385a6.ts";
import { refreshPushRegistration } from "../../../local/adapters/unit_122fec807418c3f8.ts";
import { local_a34eabd8f06b } from "../../../local/adapters/unit_d24e25229d2d013c.ts";
import { takeWebLinkReturn } from "./only-space.ts";
import { openWebLinkSheet, WebLinkSheetHost } from "../../../local/adapters/unit_493e1a57f38b5072.ts";
import { captureLook } from "./public/look.ts";
import { useTileGap } from "./use-tile-gap.ts";
import type { WebLinkLook } from "../../../local/adapters/unit_035c6a1d628ace41.ts";
import { FloatingWidgetLayer } from "./FloatingWidgetLayer.tsx";
import { MiniPlayerWidget } from "./audio/MiniPlayer.tsx";
import { AppWidgets } from "./widgets/AppWidgets.tsx";
import { bindWidgetAccount } from "./widgets/widget-set.ts";
const CREATE_COOLDOWN_MS = 1500, CREATE_REPEAT_MS = 10000;
const LEFT_ELSEWHERE_MS = 120000;
const subscribeNever = () => () => { };
function afterPaint(run: () => void) {
    let done = false;
    const once = () => {
        if (!done) {
            done = true;
            run();
        }
    };
    requestAnimationFrame(() => setTimeout(once, 0));
    setTimeout(once, 120);
}
export function SpaceWorkspace({ userLabel, userId, spaces: initial, tools, local_e3c260f121aa, sharedLayout, directory, toolLabels = [], deferredInventory = false, bootToolsPrepared = false, }: {
    userLabel?: string;
    userId: string;
    spaces: Space[];
    tools: ToolSummary[];
    local_e3c260f121aa: Local_f28713234a8c[];
    sharedLayout?: string;
    directory?: SpaceSummary[];
    toolLabels?: {
        id: string;
        name: string;
    }[];
    deferredInventory?: boolean;
    bootToolsPrepared?: boolean;
}) {
    useEffect(() => {
        let stop: (() => void) | undefined;
        const cancel = afterBoardIdle(() => { stop = local_a34eabd8f06b(); });
        return () => { cancel(); stop?.(); };
    }, []);
    useState(() => {
        if (typeof window === "undefined" || bootToolsPrepared)
            return;
        resetAccountLabels();
        seedTools(tools, !deferredInventory, userId);
        for (const label of toolLabels)
            rememberTool(label);
    });
    const mounted = useSyncExternalStore(subscribeNever, () => true, () => false);
    const tileGap = useTileGap();
    useEffect(() => {
        if (userId === GUEST_ID)
            return;
        observePlanRefusals();
        readPlan();
        if (isViewOnly())
            return;
        if (!isDemoSignedIn()) {
            refreshPushRegistration();
            window.addEventListener("online", refreshPushRegistration);
        }
        const stop = startRealtime(userId);
        return () => { window.removeEventListener("online", refreshPushRegistration); stop(); };
    }, [userId]);
    const [generation, setGeneration] = useState(0);
    const [busy, setBusy] = useState(false);
    const [leavePending, setLeavePending] = useState(false), [leaveFailed, setLeaveFailed] = useState(false);
    useEffect(() => {
        if (!leaveFailed)
            return;
        const timer = setTimeout(() => setLeaveFailed(false), 8000);
        return () => clearTimeout(timer);
    }, [leaveFailed]);
    const [incomingShared, setIncomingShared] = useState(() => {
        let token = sharedLayout;
        try {
            if (typeof window !== "undefined")
                token ??= sessionStorage.getItem("itsha_pending_shared_layout") ?? undefined;
        }
        catch { }
        return token && decodeSharedLayout(token) ? token : undefined;
    });
    const dismissShared = useCallback(() => {
        setIncomingShared(undefined);
        try {
            sessionStorage.removeItem("itsha_pending_shared_layout");
        }
        catch { }
        const url = new URL(window.location.href);
        if (url.searchParams.has("share")) {
            url.searchParams.delete("share");
            window.history.replaceState(history.state, "", url.pathname + url.search + url.hash);
        }
    }, []);
    const [boot] = useState(() => {
        if (typeof window === "undefined") {
            return { legacy: null as SpaceState | null, spaces: initial, activeId: initial[0]?.id ?? "" };
        }
        hydrate(userId, initial, directory ?? initial, true);
        const legacy = initial.length && (!directory || directory.length === initial.length) ? pendingLegacyState(userId, initial) : null;
        let spaces = initial;
        if (legacy && initial[0]) {
            const lifted = { ...initial[0], state: legacy };
            cacheSpace(userId, lifted);
            spaces = [lifted, ...initial.slice(1)];
        }
        const activeId = activeSpaceId(userId, initial);
        const opening = spaces.find(space => space.id === activeId);
        if (opening && legacy)
            preloadSpaceBodies(opening, userId);
        return { legacy, spaces, activeId };
    });
    const [spaces, setSpaces] = useState<Space[]>(boot.spaces);
    const [activeId, setActiveId] = useState(boot.activeId);
    const spacesRef = useRef(spaces), activeIdRef = useRef(activeId);
    spacesRef.current = spaces;
    activeIdRef.current = activeId;
    const leftSpaces = useRef(new Set<string>()), leftDirectory = useRef(new Set<string>()), leavingSpaces = useRef(new Set<string>());
    const leftElsewhere = useRef(new Map<string, {
        at: number;
        out: boolean;
    }>());
    const active = spaces.find((s) => s.id === activeId) ?? spaces[0];
    const mobileSelections = useRef<Map<string, string>>(new Map());
    const mobileScope = `${userId}\0${active?.id ?? activeId}`;
    const rememberMobileTab = useCallback((tid: string) => {
        mobileSelections.current.set(mobileScope, tid);
    }, [mobileScope]);
    useState(() => {
        for (const s of boot.spaces)
            rememberShared(s.tools);
    });
    if (mounted && active)
        spaceSync.bind(userId, active);
    if (mounted)
        bindWidgetAccount(userId);
    useEffect(() => {
        if (userId !== GUEST_ID)
            setSessionHint(true);
    }, [userId]);
    useEffect(() => { gaAccount(userId !== GUEST_ID || isDemoSignedIn()); trackSpaceOpen(); }, [userId]);
    useEffect(() => {
        if (userId === GUEST_ID && !isDemoSignedIn())
            return;
        const next = takeWebLinkReturn();
        if (next && next !== location.pathname + location.search)
            window.location.replace(next);
    }, [userId]);
    useEffect(() => {
        spaceSync.onAdopt((fresh, inPlace) => {
            setSpaces((prev) => prev.map((s) => (s.id === fresh.id ? { ...s, ...fresh, name: fresh.name || s.name, position: s.position } : s)));
            if (!inPlace)
                setGeneration((g) => g + 1);
        });
        return () => spaceSync.onAdopt(null);
    }, []);
    useEffect(() => {
        spaceSync.onMetadata((fresh) => {
            rememberShared(fresh.tools);
            setSpaces((prev) => prev.map((space) => space.id === fresh.id ? {
                ...space, name: fresh.name || space.name, owner: fresh.owner, ownerId: fresh.ownerId,
                access: fresh.access, members: fresh.members, tools: fresh.tools,
                webLink: fresh.webLink === undefined ? space.webLink : fresh.webLink,
                rev: Math.max(space.rev, fresh.rev), updatedAt: fresh.updatedAt,
            } : space));
        });
        return () => spaceSync.onMetadata(null);
    }, []);
    const [gone, setGone] = useState<string | null>(null);
    useEffect(() => {
        spaceSync.onList((rows, goneId) => {
            const leftAtArrival = new Set(leftSpaces.current);
            const leavingAtArrival = new Set(leavingSpaces.current);
            const epochAtArrival = inventoryEpoch.current;
            for (const [id, mark] of leftElsewhere.current) {
                if (!rows.some(r => r.id === id))
                    mark.out = true;
                else if (mark.out)
                    leftElsewhere.current.delete(id);
            }
            for (const id of leftAtArrival)
                if (!rows.some(r => r.id === id))
                    leftSpaces.current.delete(id);
            for (const r of rows)
                if (!leftAtArrival.has(r.id))
                    rememberShared(r.tools);
            setSpaces((prev) => {
                const live = prev.find((s) => s.id === activeId);
                const visible = rows.filter(r => !leftAtArrival.has(r.id) && !leftSpaces.current.has(r.id) && !(epochAtArrival !== inventoryEpoch.current && leftDirectory.current.has(r.id)));
                const next = visible.map((r) => {
                    const had = prev.find((s) => s.id === r.id);
                    if (r.id === activeId && had)
                        return { ...had, name: r.name, owner: r.owner, ownerId: r.ownerId, access: r.access, members: r.members, tools: r.tools, webLink: r.webLink };
                    if (had && had.rev >= r.rev)
                        return { ...had, name: r.name, owner: r.owner, ownerId: r.ownerId, access: r.access, members: r.members, tools: r.tools, position: r.position, webLink: r.webLink };
                    spaceSync.cacheListed(userId, r);
                    return r;
                });
                for (const s of prev)
                    if ((leavingAtArrival.has(s.id) || leavingSpaces.current.has(s.id)) && !leftAtArrival.has(s.id) && !leftSpaces.current.has(s.id) && !(epochAtArrival !== inventoryEpoch.current && leftDirectory.current.has(s.id)) && !next.some(r => r.id === s.id))
                        next.splice(Math.min(prev.indexOf(s), next.length), 0, s);
                if (live && (leavingAtArrival.has(activeId) || leavingSpaces.current.has(activeId)))
                    return next;
                if (activeIdRef.current !== activeId)
                    return next;
                if (live && (leftAtArrival.has(activeId) || leftSpaces.current.has(activeId)))
                    return next;
                if (live && goneId !== activeId && !visible.some((r) => r.id === activeId)) {
                    next.splice(Math.min(Math.max(prev.indexOf(live), 0), next.length), 0, live);
                    return next;
                }
                if (live && !visible.some((r) => r.id === activeId)) {
                    if (!ownsSpace(live) && !(Date.now() - (leftElsewhere.current.get(live.id)?.at ?? 0) < LEFT_ELSEWHERE_MS))
                        setGone(live.name);
                    const home = visible.find(ownsSpace) ?? visible[0];
                    if (home) {
                        syncAccountURL(null, true);
                        setActiveSpaceId(userId, home.id);
                        setActiveId(home.id);
                    }
                }
                return next;
            });
        });
        return () => spaceSync.onList(null);
    }, [activeId, userId]);
    useEffect(() => {
        if (!gone)
            return;
        const t = setTimeout(() => setGone(null), 8000);
        return () => clearTimeout(t);
    }, [gone]);
    useEffect(() => {
        const dropped = (event: Event) => {
            const detail = (event as CustomEvent<{
                owner?: string;
                id?: string;
            }>).detail;
            if (!detail?.id || detail.owner !== userId)
                return;
            inventoryEpoch.current++;
            leftSpaces.current.add(detail.id);
            const home = spacesRef.current.find(s => s.id !== detail.id && ownsSpace(s)) ?? spacesRef.current.find(s => s.id !== detail.id);
            const open = detail.id === activeIdRef.current && !!home;
            flushSync(() => {
                setSpaces(prev => prev.filter(s => s.id !== detail.id));
                if (open) {
                    syncAccountURL(null, true);
                    setActiveSpaceId(userId, home.id);
                    setActiveId(home.id);
                }
            });
            if (open)
                clearNamespace(spaceNamespace(userId, detail.id));
        };
        window.addEventListener(SPACE_DELETED_EVENT, dropped);
        return () => window.removeEventListener(SPACE_DELETED_EVENT, dropped);
    }, [userId]);
    const shared = !!active && (active.access !== "owner" || active.members.length > 0);
    useEffect(() => {
        const off = subscribeRealtime(topics => {
            for (const topic of topics)
                if (topic.startsWith("left:"))
                    leftElsewhere.current.set(topic.slice(5), { at: Date.now(), out: false });
            if (topics.includes("spaces"))
                void spaceSync.refresh(false);
            else if (topics.includes("*"))
                void spaceSync.catchUp();
        });
        const stopPoll = pollWhenDisconnected(() => {
            void spaceSync.refresh(false);
        }, 60000 + Math.random() * 15000);
        return () => { stopPoll(); off(); };
    }, [shared, activeId]);
    const [conflict, setConflict] = useState<false | "conflict" | "limit" | "layout_limit" | "storage">(false);
    const [storageRetry, setStorageRetry] = useState<(() => void) | null>(null);
    const [conflictGate, setConflictGate] = useState<{
        spaceId: string;
        reason: GateReason;
    } | null>(null);
    useEffect(() => {
        spaceSync.onConflict(info => {
            if (info.gateReason && isGuest()) {
                setConflict(false);
                setConflictGate({ spaceId: info.spaceId, reason: info.gateReason });
            }
            else {
                setConflictGate(null);
                setConflict(info.reason ?? "conflict");
            }
            setStorageRetry(() => info.retry ?? null);
        });
        return () => spaceSync.onConflict(null);
    }, []);
    useEffect(() => {
        if (!conflictGate)
            return;
        if (isGuest() && conflictGate.spaceId === activeId)
            openGate("signup", conflictGate.reason);
        setConflictGate(null);
    }, [conflictGate, activeId, generation]);
    useEffect(() => {
        if (!conflict || conflict === "storage")
            return;
        const t = setTimeout(() => setConflict(false), 7000);
        return () => clearTimeout(t);
    }, [conflict]);
    useEffect(() => {
        const onStorage = (e: StorageEvent) => {
            if (e.key)
                spaceSync.remoteWrite(e.key);
        };
        window.addEventListener("storage", onStorage);
        return () => window.removeEventListener("storage", onStorage);
    }, []);
    useEffect(() => {
        let last = Date.now();
        const onVisible = () => {
            if (document.visibilityState !== "visible")
                return;
            const now = Date.now();
            if (now - last < 10000)
                return;
            last = now;
            void spaceSync.catchUp();
        };
        document.addEventListener("visibilitychange", onVisible);
        window.addEventListener("focus", onVisible);
        return () => {
            document.removeEventListener("visibilitychange", onVisible);
            window.removeEventListener("focus", onVisible);
        };
    }, []);
    useEffect(() => {
        const onHide = () => {
            if (document.visibilityState === "hidden")
                spaceSync.flush();
        };
        const onPageHide = () => spaceSync.flush();
        document.addEventListener("visibilitychange", onHide);
        window.addEventListener("pagehide", onPageHide);
        return () => {
            document.removeEventListener("visibilitychange", onHide);
            window.removeEventListener("pagehide", onPageHide);
            spaceSync.flush();
        };
    }, []);
    const migrated = useRef(false);
    useEffect(() => {
        if (!boot.legacy || migrated.current || !boot.spaces[0])
            return;
        migrated.current = true;
        const target = boot.spaces[0];
        (async () => {
            const rev = await apiPutState(target.id, target.rev, boot.legacy!, userId);
            if (rev === null)
                return;
            completeMigration();
            setSpaces((prev) => prev.map((s) => (s.id === target.id ? { ...s, rev } : s)));
        })();
    }, [boot, userId]);
    const switchFocus = useRef<HTMLSpanElement>(null);
    const restoreSpaceFocus = useCallback(() => {
        if (document.activeElement !== switchFocus.current)
            return;
        afterPaint(() => {
            const anchor = switchFocus.current;
            if (!anchor || document.activeElement !== anchor)
                return;
            const root = document.querySelector<HTMLElement>(".tw.tw-unified-nav");
            if (!root || root.querySelector('.workspace-drawer-frame[data-open="true"] > :is(.ms,.tw-picker)'))
                return;
            const selected = root.querySelector<HTMLElement>('.workspace-space-tab.active [role="tab"], .workspace-spaces-trigger.tabbed');
            const target = selected && !selected.closest('[inert],[hidden]') ? selected : root.querySelector<HTMLElement>('.workspace-navbar-reveal-area:not([inert]) button') ?? root;
            if (!handoffFocus(target, anchor))
                handoffFocus(root, anchor);
        });
    }, []);
    useEffect(restoreSpaceFocus, [activeId, restoreSpaceFocus]);
    const onSwitch = useCallback((id: string) => {
        if (id === activeId || !spaces.some(space => space.id === id))
            return;
        openNavigation(null, () => {
            handoffFocus(switchFocus.current, document.querySelector<HTMLElement>(".tw.tw-unified-nav"));
            syncAccountURL(null, true);
            spaceSync.flush();
            setActiveSpaceId(userId, id);
            setActiveId(id);
        });
    }, [activeId, spaces, userId, restoreSpaceFocus]);
    const inventoryEpoch = useRef(0);
    const creating = useRef(false);
    const lastCreate = useRef<{
        at: number;
        id: string;
        request: string;
    } | null>(null);
    const onCreate = useCallback(async (name: string, template?: SpaceTemplateId, shared?: string) => {
        if (creating.current)
            return false;
        const request = JSON.stringify([name, template ?? null, shared ?? null]), last = lastCreate.current, since = last ? Date.now() - last.at : Infinity;
        if (last && (since < CREATE_COOLDOWN_MS || since < CREATE_REPEAT_MS && last.request === request && spacesRef.current.some(s => s.id === last.id)))
            return true;
        creating.current = true;
        setBusy(true);
        spaceSync.flush();
        const created = await apiCreateSpace(name, template, shared, userId !== GUEST_ID && hasGeneralLook(userId) ? loadGeneralLook(userId) : undefined);
        creating.current = false;
        setBusy(false);
        if (!created)
            return false;
        lastCreate.current = { at: Date.now(), id: created.id, request };
        inventoryEpoch.current++;
        if (shared)
            dismissShared();
        const restore = currentNamespace();
        cacheSpace(userId, created);
        restoreNamespace(restore);
        syncAccountURL(null, true);
        setSpaces((prev) => prev.some((s) => s.id === created.id) ? prev : [...prev, created]);
        setActiveSpaceId(userId, created.id);
        setActiveId(created.id);
        return true;
    }, [userId, dismissShared]);
    const onRename = useCallback(async (id: string, name: string) => {
        const before = spaces.find((s) => s.id === id);
        if (!before)
            return;
        spaceSync.flush();
        setSpaces((prev) => prev.map((s) => (s.id === id ? { ...s, name } : s)));
        const rev = await apiRenameSpace(id, name, before.rev);
        inventoryEpoch.current++;
        setSpaces((prev) => prev.map((s) => (s.id === id ? (rev === null ? { ...s, name: before.name } : { ...s, name, rev }) : s)));
    }, [spaces]);
    const onDelete = useCallback(async (id: string) => {
        if (spaces.filter(ownsSpace).length <= 1)
            return;
        spaceSync.release(id);
        setBusy(true);
        const ok = await apiDeleteSpace(id);
        setBusy(false);
        if (!ok)
            return;
        inventoryEpoch.current++;
        clearNamespace(spaceNamespace(userId, id));
        const rest = spaces.filter((s) => s.id !== id);
        setSpaces(rest);
        if (id === activeId && rest[0]) {
            syncAccountURL(null, true);
            setActiveSpaceId(userId, rest[0].id);
            setActiveId(rest[0].id);
        }
    }, [spaces, activeId, userId]);
    const onLeave = useCallback(async (id: string): Promise<boolean> => {
        leavingSpaces.current.add(id);
        setLeaveFailed(false);
        setLeavePending(true);
        const failed = () => { leavingSpaces.current.delete(id); setLeavePending(false); setLeaveFailed(true); return false; };
        try {
            const response = await fetch(`/api/space/${encodeURIComponent(id)}/members`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ do: "leave" }) });
            const result = await response.json().catch(() => null) as {
                ok?: boolean;
            } | null;
            if (!response.ok || result?.ok !== true)
                return failed();
        }
        catch {
            return failed();
        }
        leftSpaces.current.add(id);
        leftDirectory.current.add(id);
        leavingSpaces.current.delete(id);
        setLeavePending(false);
        inventoryEpoch.current++;
        spaceSync.release(id);
        clearNamespace(spaceNamespace(userId, id));
        const rest = spacesRef.current.filter(s => s.id !== id);
        setSpaces(prev => prev.filter(s => s.id !== id));
        if (id === activeIdRef.current) {
            const home = rest.find(ownsSpace) ?? rest[0];
            if (home) {
                syncAccountURL(null, true);
                setActiveSpaceId(userId, home.id);
                activeIdRef.current = home.id;
                setActiveId(home.id);
            }
        }
        return true;
    }, [userId]);
    const onArrangeSpace = useCallback(async (id: string, width: number, height: number, arrangementMode?: SpaceState["mode"]) => {
        const before = spaces.find((s) => s.id === id);
        if (!before || !ownsSpace(before) || id === activeId || width <= 0 || height <= 0)
            return;
        const state: SpaceState = (arrangementMode ?? before.state.mode) === "floating"
            ? { ...before.state, floats: arrangeWindows(before.state.floats ?? seedFloats(before.state.layout, new Map(), width, height), width, height) }
            : { ...before.state, layout: arrangeTiles(layoutPanels(before.state.layout), width, height) };
        delete state.autoArrange;
        setBusy(true);
        const rev = await apiPutState(id, before.rev, state, userId);
        setBusy(false);
        if (rev === null)
            return;
        const next = { ...before, state, rev };
        const restore = currentNamespace();
        cacheSpace(userId, next);
        restoreNamespace(restore);
        setSpaces((prev) => prev.map((s) => (s.id === id ? next : s)));
    }, [spaces, activeId, userId]);
    const [inventoryState, setInventoryState] = useState<"loading" | "ready" | "error">(deferredInventory ? "loading" : "ready");
    const [inventoryAttempt, setInventoryAttempt] = useState(0);
    useEffect(() => {
        const changed = (event: Event) => {
            const change = (event as CustomEvent<WebLinkChange>).detail;
            if (!change || change.userId !== userId)
                return;
            inventoryEpoch.current++;
            setSpaces(previous => previous.map(space => space.id === change.spaceId ? { ...space, name: change.name, webLink: change.webLink } : space));
        };
        window.addEventListener(WEB_LINK_CHANGED, changed);
        return () => window.removeEventListener(WEB_LINK_CHANGED, changed);
    }, [userId]);
    useEffect(() => {
        if (!deferredInventory)
            return;
        let cancelled = false;
        void (async () => {
            const epoch = inventoryEpoch.current;
            const rows = await apiListSpaces();
            if (cancelled)
                return;
            if (epoch !== inventoryEpoch.current) {
                setInventoryAttempt(n => n + 1);
                return;
            }
            if (!rows) {
                setInventoryState("error");
                return;
            }
            spaceSync.receiveList(userId, rows);
            setInventoryState("ready");
        })();
        return () => { cancelled = true; };
    }, [deferredInventory, userId, inventoryAttempt]);
    useEffect(() => {
        if (!mounted || userId === GUEST_ID)
            return;
        const url = new URL(location.href), id = url.searchParams.get("space") ?? url.searchParams.get("only"), slug = url.searchParams.get("weblink");
        if (!id && !slug)
            return;
        const target = slug ? spaces.find(space => ownsSpace(space) && space.webLink?.slug === slug) : spaces.find(space => space.id === id);
        if (!target && inventoryState !== "ready")
            return;
        if (target && target.id !== activeId) {
            onSwitch(target.id);
            return;
        }
        if (target) {
            setActiveSpaceId(userId, target.id);
            if (slug && ownsSpace(target) && target.webLink?.slug === slug)
                openWebLinkSheet(target.id);
        }
        url.searchParams.delete("space");
        url.searchParams.delete("only");
        url.searchParams.delete("weblink");
        history.replaceState(history.state, "", url.pathname + url.search + url.hash);
    }, [mounted, userId, spaces, activeId, inventoryState, onSwitch]);
    const lookFlight = useRef<Promise<void> | null>(null), lookChanged = useRef<(() => void) | null>(null);
    useEffect(() => {
        if (!mounted || userId === GUEST_ID || !active || !ownsSpace(active) || active.webLink?.mode !== "live" || active.webLink.paused || isViewOnly())
            return;
        const id = active.id, namespace = spaceNamespace(userId, id);
        let stopped = false, timer: ReturnType<typeof setTimeout> | undefined, pending: WebLinkLook | null = null;
        let previous = JSON.stringify(captureLook(id));
        const send = () => {
            timer = undefined;
            if (stopped || !pending || currentNamespace() !== namespace)
                return;
            if (lookFlight.current) {
                void lookFlight.current.finally(() => {
                    if (!stopped && pending)
                        send();
                });
                return;
            }
            const look = pending;
            pending = null;
            const flight = (async () => {
                try {
                    const response = await fetch(`/api/space/${encodeURIComponent(id)}/web-link`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ look }), signal: AbortSignal.timeout(20000) });
                    await response.arrayBuffer();
                }
                catch { }
            })();
            lookFlight.current = flight;
            void flight.finally(() => {
                if (lookFlight.current === flight)
                    lookFlight.current = null;
            });
        };
        const changed = () => {
            if (stopped || currentNamespace() !== namespace)
                return;
            const look = captureLook(id), signature = JSON.stringify(look);
            if (signature === previous)
                return;
            previous = signature;
            pending = look;
            clearTimeout(timer);
            timer = setTimeout(send, 5000);
        };
        lookChanged.current = changed;
        let probe: ReturnType<typeof setTimeout> | undefined;
        const later = () => { clearTimeout(probe); probe = setTimeout(changed, 1000); };
        const off = subscribeSpaceTouch(later);
        const root = document.querySelector(".tw.tw-unified-nav"), observer = new MutationObserver(later);
        if (root)
            observer.observe(root, { attributes: true, attributeFilter: ["style", "class", "data-ws-theme", "data-ws-font", "data-ws-material", "data-ws-wall"] });
        return () => {
            stopped = true;
            clearTimeout(timer);
            clearTimeout(probe);
            off();
            observer.disconnect();
            if (lookChanged.current === changed)
                lookChanged.current = null;
        };
    }, [mounted, userId, generation, active?.id, active?.access, active?.webLink?.mode, active?.webLink?.paused]);
    useEffect(() => { lookChanged.current?.(); }, [tileGap]);
    const onRetryInventory = useCallback(() => { setInventoryState("loading"); setInventoryAttempt(n => n + 1); }, []);
    const onMembers = useCallback((id: string, members: Space["members"]) => setSpaces((prev) => prev.map((s) => (s.id === id ? { ...s, members } : s))), []);
    const pendingSpaces = useMemo(() => inventoryState === "ready" ? [] : (directory ?? []).filter(s => !leftDirectory.current.has(s.id) && !spaces.some(loaded => loaded.id === s.id)), [inventoryState, directory, spaces]);
    const activeSpaceKey = active?.id ?? activeId;
    const controls = useMemo<SpaceControls>(() => ({
        userId,
        spaces,
        activeId: activeSpaceKey,
        mobileSelection: mobileSelections.current.get(mobileScope) ?? null,
        rememberMobileTab,
        busy: busy || leavePending,
        pendingSpaces,
        inventoryState,
        onRetryInventory,
        onSwitch,
        onCreate,
        onRename,
        onDelete,
        onLeave,
        onArrangeSpace,
        sharedLayout: incomingShared,
        onDismissShared: dismissShared,
        onMembers,
    }), [userId, spaces, activeSpaceKey, mobileScope, generation, rememberMobileTab, busy, leavePending, pendingSpaces, inventoryState, onRetryInventory, onSwitch, onCreate, onRename, onDelete, onLeave, onArrangeSpace, incomingShared, dismissShared, onMembers]);
    if (!mounted || !active) {
        const first = initial[0];
        return <Skeleton layout={first?.state.layout ?? null} tiled={first?.state.mode !== "floating"}/>;
    }
    const notice = leaveFailed ? (<div className="tw-toast" role="alert" style={{ zIndex: 81 }}><span>Could not leave this space. Please try again.</span></div>) : conflict ? (<div className="tw-toast" role="status">
      <b>{conflict === "storage" ? "Your change couldn’t be saved safely" : conflict === "layout_limit" ? "Space layout limit reached" : conflict === "limit" ? "Space limit reached" : userId === GUEST_ID ? "Showing the latest version of this space" : "This space changed on another device"}</b>
      <span>{conflict === "storage" ? "Keep this tab open and free some browser storage, then retry saving." : conflict === "layout_limit" ? `${WORKSPACE_CAPACITY_HINT} Your saved board is unchanged.` : conflict === "limit" ? "Adding tools requires an active plan with available slots. Your saved board is unchanged." : "Your last change was replaced by the newer version."}</span>
      {conflict === "storage" && <button type="button" className="t-btn" onClick={() => { setConflict(false); storageRetry?.(); }}>Retry save</button>}
    </div>) : gone ? (<div className="tw-toast" role="status">
      <b>{gone} is no longer shared with you</b>
      <span>The owner removed you, or the space was deleted.</span>
    </div>) : null;
    return (<><span ref={switchFocus} tabIndex={-1} role="group" aria-label="Switching space" data-space-focus-handoff/><Workspace tools={tools} local_e3c260f121aa={local_e3c260f121aa} key={`${active.id}:${generation}`} userLabel={userLabel} controls={controls} notice={notice}/><WebLinkSheetHost spaces={spaces} userId={userId} activeId={active.id}/>
    
    <FloatingWidgetLayer /><AppWidgets userId={userId}/><MiniPlayerWidget /></>);
}
