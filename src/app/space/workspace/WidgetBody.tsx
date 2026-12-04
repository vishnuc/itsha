"use client";
import PanelLoader from "./PanelLoader.tsx";
import { NewAppBoundary, ToolHome, preloadWidgetBodies } from "./panel-gates.tsx";
export { preloadWidgetBodies } from "./panel-gates.tsx";
import { onReadWake } from "./read-recovery.ts";
import { PureComponent, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { baseKey } from "./modules.ts";
import { BASE_KEY_OF, DEFAULT_PRESET, LEGACY_KEYS, PROFILE_CARD_PRESET, createKey, createTarget, docContentKey, instanceOf, isDocKind, isMakerKind, legacyDocKind } from "./tools.ts";
import { currentNamespace, loadWidgets } from "./persist.ts";
import { WidgetContext, WIDGET_EVENT, updateWidget } from "./widget-context.tsx";
import { WIcon } from "./WIcon.tsx";
import { CHROME } from "./icons.ts";
import { bodyFor, forgetBody, ResolvedBody } from "./bodies/index.ts";
import { canEditWidget, spaceAccess } from "./space-access.ts";
import { primeDocContent, useWidgetContent } from "./use-widget-content.ts";
import { adoptPanel } from "./doc-adopt.ts";
import { bindTool, panelOf, tabOf } from "../../../local/adapters/unit_fe570c1505e40a82.ts";
import { isGuest } from "../../../local/adapters/unit_ea991d43e61385a6.ts";
import { isViewOnly } from "./view-only.ts";
import { awaitTool, useToolListed } from "./tools-store.ts";
import { useAppearance, useBoardCompactText, useDeviceAppearance } from "./AppearanceContext.tsx";
import { panelAppearance, resolvePanelFace } from "./panel-appearance-state.ts";
import { appearanceLayoutStyle } from "./appearance-style.ts";
import { releaseAppearanceSheet, syncAppearanceSheet } from "./color-engine.ts";
import { glassAttrs } from "./glass-step.ts";
import { defaultWallImage } from "./appearance-state.ts";
import PanelAtmosphere from "./PanelAtmosphere.tsx";
import { wallPhoto } from "./assets.ts";
import { usePreparedWallpaper } from "./useWallpaperReady.ts";
import { isOffline, ToolAlertCard, ToolAlertContext, useTroubles, type Trouble } from "./tool-alert.tsx";
import { bindBottom, syncHostClearance } from "./compose-foot.ts";
import { useUniversalInputMount } from "./universal-input.tsx";
import { isPublicView } from "./public/public-mode.ts";
import { loadFamilyHome, readyFamilyHome } from "./bodies/family-home-module.ts";
import { local_53da257d2a71 } from "../../../local/adapters/unit_bb9011dbe6a5affd.ts";
import { navTarget } from "./panel-nav.ts";
import { panelNavigationIntents } from "./panel-navigation-intent.ts";
type Props = {
    wkey: string;
    name: string;
    tid: string;
    active: boolean;
    mobile?: boolean;
    compact?: boolean;
    broadcastMount?: boolean;
};
type State = {
    failed: boolean;
    nonce: number;
    visited: boolean;
};
export function WidgetBody(props: Props) {
    const broadcastMount = useUniversalInputMount(props.tid);
    return <WidgetBodyFrame {...props} broadcastMount={broadcastMount}/>;
}
class WidgetBodyFrame extends PureComponent<Props, State> {
    state: State = { failed: false, nonce: 0, visited: false };
    static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
        return (props.active || props.broadcastMount) && !state.visited ? { visited: true } : null;
    }
    private stopWake?: () => void;
    private syncWake() {
        if (this.state.failed && typeof window !== "undefined")
            this.stopWake ??= onReadWake(this.back);
        else {
            this.stopWake?.();
            this.stopWake = undefined;
        }
    }
    private preparedKey = "";
    private prepare() {
        if (!this.props.active && !this.props.broadcastMount || this.preparedKey === this.props.wkey)
            return;
        const key = this.preparedKey = this.props.wkey;
        const creating = !!createTarget(key);
        void preloadWidgetBodies(creating ? [] : [key], !!LEGACY_KEYS[baseKey(key)], true);
        if (creating)
            void loadFamilyHome().catch(() => { });
        if (["root", "mine", "local_eea82f53ecae", "local_e3c260f121aa"].includes(navTarget(key) ?? ""))
            void local_53da257d2a71().catch(() => { });
    }
    componentDidMount() { this.syncWake(); this.prepare(); }
    componentDidUpdate() { this.syncWake(); this.prepare(); }
    componentWillUnmount() { this.stopWake?.(); this.stopWake = undefined; }
    private back = () => {
        if (this.state.failed)
            this.retry();
    };
    static getDerivedStateFromError(): Partial<State> {
        return { failed: true };
    }
    componentDidCatch(error: unknown) {
        console.error(`[space] widget "${this.props.wkey}" failed to render`, error);
    }
    private retry = () => {
        forgetBody(this.props.wkey);
        this.setState((s) => ({ failed: false, nonce: s.nonce + 1 }));
    };
    render(): ReactNode {
        if (!this.state.visited)
            return null;
        const { wkey, name } = this.props;
        if (this.state.failed) {
            if (isOffline())
                return <div className="twe" role="status"><WIcon d={CHROME.warn}/><p>Offline. {name ?? "This app"} will load when you’re back online.</p><button className="tw-btn" onClick={this.retry}>Retry</button></div>;
            return (<div className="twe">
          <WIcon d={CHROME.warn}/>
          <p>{name} didn’t load.</p>
          
          <small>This usually means the app updated. Retry, or reload the page.</small>
          <button className="tw-btn" onClick={this.retry}>Retry</button>
        </div>);
        }
        const Body = bodyFor(wkey);
        if (!Body)
            return null;
        return (<Suspense key={this.state.nonce} fallback={this.props.active ? <WidgetLoader name={this.props.mobile ? undefined : name}/> : null}>
        <WidgetContent {...this.props}/>
      </Suspense>);
    }
}
const needsDecision = (sync: import("./use-widget-content.ts").ContentSyncState) => sync.status === "error" || sync.status === "conflict" || sync.status === "unloaded" || (sync.status === "readonly" && sync.hasDraft);
function PanelAppearanceSync({ active, mobile, tid, host, state, onLargeText }: {
    active: boolean;
    mobile: boolean;
    tid: string;
    host: RefObject<HTMLDivElement | null>;
    state: import("./widget-state.ts").WidgetState;
    onLargeText: (large: boolean | null) => void;
}) {
    const environment = useAppearance(), device = useDeviceAppearance();
    const appearance = useMemo(() => panelAppearance(state), [state]);
    const mode = appearance.theme === undefined ? environment?.theme ?? device : appearance.theme ?? device;
    const face = useMemo(() => environment && state.appearance ? resolvePanelFace(appearance, mode, environment.faces[mode]) : null, [environment, state.appearance, appearance, mode]);
    const panelLargeText = face ? face.fontSize >= 18 : null;
    useLayoutEffect(() => {
        onLargeText(panelLargeText);
        return () => onLargeText(null);
    }, [panelLargeText, onLargeText]);
    const shippedWall = defaultWallImage(face?.wallImage, mode === 'dark');
    const wallSrc = face?.wall === 'custom' ? shippedWall?.src ?? environment?.wallImages.find(image => image.id === face?.wallImage)?.url ?? '' : '';
    const painted = usePreparedWallpaper(active && face ? face.wall : 'none', active && face
        ? face.wall === 'custom' ? wallSrc || undefined : wallPhoto(face.wall, mode === 'dark') : undefined);
    const boardBackdrop = environment?.backdrop ?? (mode === "dark" ? "dark" : "bright");
    const painting = useRef<HTMLElement[]>([]);
    useLayoutEffect(() => {
        const panel = active && face ? host.current?.closest<HTMLElement>(mobile ? "[data-mobile-pane]" : ".tw-panel") : undefined;
        const floating = mobile ? undefined : panel?.closest<HTMLElement>(".tw-float");
        const elements = [panel, floating].filter((e): e is HTMLElement => !!e);
        for (const el of painting.current)
            if (!elements.includes(el) && !el.dataset.widgetAppearance)
                releaseAppearanceSheet(el);
        painting.current = elements;
        if (!active || !face)
            return;
        const layoutEntries = Object.entries({
            ...appearanceLayoutStyle(face, painted.wall === 'custom' ? painted.src : ''),
            ...(painted.src && painted.wall !== 'custom' ? { [`--ws-wall-${painted.wall}`]: `url("${painted.src}")` } : {}),
        });
        for (const el of elements) {
            el.dataset.widgetAppearance = tid;
            el.classList.add('ws-appearance');
            el.classList.toggle('tw-glass', face.opacity < 100);
            el.dataset.wsTheme = mode;
            el.dataset.wsFont = face.font;
            el.dataset.wsMaterial = face.material ?? '';
            const elWall = el === panel ? painted.wall : 'none';
            el.dataset.wsWall = elWall;
            const tone = elWall === 'custom' ? shippedWall?.tone : undefined;
            if (tone)
                el.dataset.wsWallTone = tone;
            else
                delete el.dataset.wsWallTone;
            const glass = glassAttrs(face.opacity, elWall, mode, tone);
            el.dataset.glassStep = glass['data-glass-step'];
            const effectiveBackdrop = elWall !== 'none' ? glass['data-glass-backdrop'] : boardBackdrop;
            if (elWall !== 'none')
                el.dataset.glassBackdrop = glass['data-glass-backdrop'];
            else
                delete el.dataset.glassBackdrop;
            for (const [key, value] of layoutEntries)
                el.style.setProperty(key, value);
            syncAppearanceSheet(el, face, {
                theme: mode, wall: elWall, wallTone: tone, backdrop: effectiveBackdrop, step: Number(glass['data-glass-step']),
            });
        }
        return () => {
            for (const el of elements)
                if (el.dataset.widgetAppearance === tid) {
                    for (const [key] of layoutEntries)
                        el.style.removeProperty(key);
                    el.classList.remove('ws-appearance', 'tw-glass');
                    delete el.dataset.wsTheme;
                    delete el.dataset.wsFont;
                    delete el.dataset.wsMaterial;
                    delete el.dataset.wsWall;
                    delete el.dataset.wsWallTone;
                    delete el.dataset.glassStep;
                    delete el.dataset.glassBackdrop;
                    delete el.dataset.widgetAppearance;
                }
        };
    }, [active, mobile, tid, host, face, mode, wallSrc, painted.wall, painted.src, boardBackdrop]);
    useLayoutEffect(() => () => {
        for (const el of painting.current)
            if (!el.dataset.widgetAppearance)
                releaseAppearanceSheet(el);
        painting.current = [];
    }, []);
    return active && face ? <PanelAtmosphere wall={painted.wall} soundSrc="" dark={mode === "dark"}/> : null;
}
function WidgetContent({ wkey, name, tid, active, mobile = false, compact: narrow = mobile }: Props) {
    const namespace = currentNamespace();
    const activityHolds = useRef(0), mounted = useRef(true);
    const [dragHeld, setDragHeld] = useState(false);
    useLayoutEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
    const retainActivity = useCallback(() => {
        let retained = true;
        activityHolds.current += 1;
        if (mounted.current)
            setDragHeld(true);
        return () => {
            if (!retained)
                return;
            retained = false;
            activityHolds.current = Math.max(0, activityHolds.current - 1);
            if (mounted.current && !activityHolds.current)
                setDragHeld(false);
        };
    }, []);
    const bodyActive = active || dragHeld;
    const [state, setState] = useState(() => loadWidgets()[tid] ?? {});
    const host = useRef<HTMLDivElement>(null);
    const boardLargeText = useBoardCompactText();
    const [panelLargeText, setPanelLargeText] = useState<boolean | null>(null);
    const compact = !isPublicView() && (narrow || (state.appearance && panelLargeText !== null ? panelLargeText : boardLargeText));
    const isProfile = baseKey(wkey) === PROFILE_CARD_PRESET.key;
    const legacy = isProfile ? undefined : LEGACY_KEYS[baseKey(wkey)];
    const foreign = spaceAccess().access !== "owner" && (state.share ?? "shared") !== "person";
    const docCandidate = legacy && isDocKind(legacy.kind) && state.home !== true ? state.toolId ?? instanceOf(wkey) : null;
    const listed = useToolListed(docCandidate);
    const docTool = docCandidate && (listed || foreign) ? docCandidate : null;
    const doc = useMemo(() => docTool && legacy && isDocKind(legacy.kind) ? { kind: legacy.kind, toolId: docTool } : null, [docTool, legacy]);
    const content = useWidgetContent(tid, wkey, namespace, bodyActive, doc);
    const contentEnabled = content.enabled, contentUpdate = content.update;
    const shown = useMemo(() => doc ? { ...state, canvas: content.value?.canvas, content: content.value?.content } : state, [doc, state, content.value]);
    const update = useCallback((patch: import("./widget-state.ts").WidgetState) => {
        if (contentEnabled && ("canvas" in patch || "content" in patch)) {
            contentUpdate(patch);
            return;
        }
        updateWidget(tid, patch, namespace);
    }, [tid, namespace, contentEnabled, contentUpdate]);
    const homeIntent = useRef<object | null>(null);
    useLayoutEffect(() => {
        const pane = host.current?.closest("[data-tw-tid]");
        return () => {
            homeIntent.current = null;
            if (pane)
                panelNavigationIntents.delete(pane);
        };
    }, [tid, wkey, namespace, active, state.home, state.toolId, foreign]);
    const backToHome = useCallback(() => {
        if (!active || foreign)
            return;
        if (readyFamilyHome()) {
            homeIntent.current = null;
            update({ home: true });
            return;
        }
        if (homeIntent.current)
            return;
        const intent = {};
        homeIntent.current = intent;
        const finish = () => {
            if (homeIntent.current !== intent || namespace !== currentNamespace())
                return;
            homeIntent.current = null;
            update({ home: true });
        };
        void loadFamilyHome().then(finish, finish);
    }, [active, foreign, namespace, update]);
    const syncedTid = useRef(tid);
    useEffect(() => {
        const read = (e?: Event) => {
            const id = (e as CustomEvent | undefined)?.detail;
            if (id && id !== tid)
                return;
            const next = loadWidgets()[tid];
            setState(prev => {
                if (!next && Object.keys(prev).length === 0)
                    return prev;
                return next ?? {};
            });
        };
        if (syncedTid.current !== tid) {
            syncedTid.current = tid;
            read();
        }
        window.addEventListener(WIDGET_EVENT, read);
        return () => window.removeEventListener(WIDGET_EVENT, read);
    }, [tid]);
    useLayoutEffect(() => {
        if (!active || state.appearance || (state.opacity === undefined && !state.background))
            return;
        const panel = host.current?.closest<HTMLElement>(mobile ? "[data-mobile-pane]" : ".tw-panel");
        const floating = mobile ? undefined : panel?.closest<HTMLElement>(".tw-float");
        const elements = [panel, floating].filter((e): e is HTMLElement => !!e);
        for (const el of elements) {
            el.dataset.widgetAppearance = tid;
            if (state.opacity !== undefined) {
                el.style.setProperty("--ws-opacity", `${state.opacity}%`);
                el.style.setProperty("--ws-alpha", `${state.opacity / 100}`);
                el.dataset.widgetOpacity = 'true';
            }
            if (state.background) {
                el.style.setProperty("--ws-card", state.background);
                el.dataset.widgetBackground = 'true';
            }
        }
        return () => {
            for (const el of elements)
                if (el.dataset.widgetAppearance === tid) {
                    for (const key of ["--ws-opacity", "--ws-alpha", "--ws-card", "--ws-fill"])
                        el.style.removeProperty(key);
                    delete el.dataset.widgetAppearance;
                    delete el.dataset.widgetBackground;
                    delete el.dataset.widgetOpacity;
                }
        };
    }, [active, mobile, tid, state.appearance, state.opacity, state.background]);
    useLayoutEffect(() => {
        if (mobile && active && host.current)
            syncHostClearance(host.current);
    }, [mobile, active]);
    useEffect(() => (mobile && host.current ? bindBottom(host.current) : undefined), [mobile]);
    const isTool = !!legacy;
    const legacyDoc = legacyDocKind(wkey);
    const adoptable = !!legacyDoc && !isGuest() && !isViewOnly() && spaceAccess().access === "owner" && (state.share ?? "shared") !== "person"
        && content.sync.status === "saved" && !content.sync.hasDraft;
    useEffect(() => {
        if (!adoptable || !legacyDoc)
            return;
        let live = true;
        const spaceId = spaceAccess().spaceId;
        void adoptPanel(spaceId, tid).then(async (answer) => {
            if (answer?.toolId && !await awaitTool(answer.toolId))
                return;
            const panel = panelOf(host.current), tab = tabOf(host.current);
            if (!live || !answer || !panel || !tab || namespace !== currentNamespace() || spaceAccess().spaceId !== spaceId)
                return;
            const { toolId } = answer, kept = loadWidgets()[tid] ?? {};
            if (toolId)
                primeDocContent(namespace, toolId, { canvas: kept.canvas, content: kept.content }, docContentKey(legacyDoc));
            bindTool(toolId ? `${BASE_KEY_OF[legacyDoc]}:${toolId}` : createKey(legacyDoc, DEFAULT_PRESET[legacyDoc]), panel, tab);
            updateWidget(tid, { canvas: undefined, content: undefined, contentRef: undefined }, namespace);
        });
        return () => { live = false; };
    }, [adoptable, legacyDoc, tid, namespace]);
    const canEdit = canEditWidget(state.share) && (!content.enabled || content.canEdit) && (!isProfile || spaceAccess().access === "owner");
    const { troubles, report } = useTroubles();
    const sync = content.sync;
    const emptyMaker = isMakerKind(legacy?.kind) && shown.content === undefined;
    const contentTrouble: Trouble | null = !content.enabled || !needsDecision(sync) || sync.status === "unloaded" && emptyMaker ? null : sync.status === "unloaded" ? { text: sync.message, retry: sync.retry } : { text: sync.message, actions: [
            ...(sync.status === "error" || (sync.status === "conflict" && sync.canResolve) ? [{ label: sync.status === "conflict" ? "Save my draft" : "Retry", run: sync.retry }] : []),
            { label: sync.canResolve ? "Download copy" : "Download all drafts", run: sync.download },
            ...(sync.status === "conflict" ? [{ label: "Use saved copy", run: sync.useServer }] : [])
        ] };
    const last = [...troubles.entries()].pop();
    const contentSync = content.enabled ? content.sync : undefined;
    const widgetCtx = useMemo(() => ({ id: tid, wkey, state: shown, update, backToHome, active: bodyActive, visible: active, retainActivity, canEdit, foreign, mobile, compact, contentSync }), [tid, wkey, shown, update, backToHome, bodyActive, active, retainActivity, canEdit, foreign, mobile, compact, contentSync]);
    return <ToolAlertContext.Provider value={report}><WidgetContext.Provider value={widgetCtx}>
    <div className={`widget-host${content.enabled ? " widget-host-content" : ""}`} data-compact-header={compact && !mobile ? "" : undefined} data-panel-load-failed={troubles.has("load") || contentSync?.status === "unloaded" ? "" : undefined} ref={host}>
      {state.appearance && <PanelAppearanceSync active={active} mobile={mobile} tid={tid} host={host} state={state} onLargeText={setPanelLargeText}/>}
      <NewAppBoundary>{content.enabled ? <div className="widget-content-body">{doc ? <ToolHome wkey={wkey} name={mobile ? undefined : name}/> : <ResolvedBody wkey={wkey}/>}</div> : isTool ? <ToolHome wkey={wkey} name={mobile ? undefined : name}/> : <ResolvedBody wkey={wkey}/>}</NewAppBoundary>
      
      {contentTrouble ? <ToolAlertCard trouble={contentTrouble} status={sync.status}/>
            : last ? <ToolAlertCard key={last[0]} trouble={last[1]} onDismiss={() => report(last[0], null)}/> : null}
    </div>
  </WidgetContext.Provider></ToolAlertContext.Provider>;
}
export function WidgetLoader({ name }: {
    name?: string;
}) {
    return <PanelLoader name={name}/>;
}
