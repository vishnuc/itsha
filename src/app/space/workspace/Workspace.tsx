"use client";
import { BASE_KEY_OF } from "./tools.ts";
import { countedFreeApp } from "./free-account.ts";
import { isLapsedAccount, isFreeAccount } from "../../../local/adapters/unit_ea991d43e61385a6.ts";
import { handoffFocus } from "./focus-handoff.ts";
import { ambientSoundQuiet, onAmbientFocusChange } from "./ambient-audio-focus.ts";
import { isPublicView, publicStyle } from "./public/public-mode.ts";
import { holdRing, type HoldRing } from "./bodies/hold-ring.ts";
import { useSearchParams } from "../../../local/adapters/unit_d278379db2c6fe58.ts";
import { accountView, openAccountLink, openAccountView, setAccountHost, syncAccountURL, type SpaceAccountView } from "../../../local/adapters/unit_e1616f98e8f65d1b.ts";
import { Suspense, lazy, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ComponentProps, CSSProperties, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { createAppearanceHostStore, createElementHostStore, useAppearanceHost, useElementHost, type AppearanceHostStore, type ElementHostStore } from "./appearance-host-state.ts";
import { FloatLayer, type PickerDrop } from "./FloatLayer.tsx";
import { Ghost } from "./Ghost.tsx";
const GalaxyField = lazy(() => import("./GalaxyField.tsx").then(m => ({ default: m.GalaxyField })));
const RainField = lazy(() => import("./RainField.tsx").then(m => ({ default: m.RainField })));
const SceneField = lazy(() => import("./SceneField.tsx").then(m => ({ default: m.SceneField })));
const DropletsField = lazy(() => import("./DropletsField.tsx").then(m => ({ default: m.DropletsField })));
const SnowField = lazy(() => import("./SnowField.tsx").then(m => ({ default: m.SnowField })));
const StationWall = lazy(() => import("./StationWall.tsx").then(m => ({ default: m.StationWall })));
import { closeStationPlayer, liveStation, onStationPicked, onStationStopped, playStation, stopStation, switchStation } from "./audio/focus-music/focus-station.ts";
import { soundStation, stationSoundId } from "./audio/focus-music/genres.ts";
import { coverWallpaper, watchOpaqueBoard, watchFullDrawers, setWallpaperPreview } from "./wallpaper-cover.ts";
import { usePreparedWallpaper } from "./useWallpaperReady.ts";
import { mountFrostPicture } from "./frost-picture.ts";
import { wallPhoto } from "./assets.ts";
import { usePhoneViewport } from "./phone-viewport.ts";
import { UniversalInputProvider } from "./universal-input.tsx";
import { useWidgetOn } from "./widgets/widget-set.ts";
import { useBrowserChrome } from "./browser-chrome.ts";
import { Node } from "./Node.tsx";
import { useMobileLayout } from "./useMobileLayout.ts";
import { useDeckOrder } from "./deck-order.ts";
import { useDeckDrop, type DeckDropApi } from "./useDeckDrop.ts";
import type { MobileGroup } from "./mobile-layout-memory.ts";
import { mobileGroupTabs, reconcileMobileGroups, type MobileGroupTab } from "./mobile-layout-model.ts";
import { MobileLayoutDividers, MOBILE_PANEL_GAP } from "./MobileLayoutDividers.tsx";
import "./mobile-live-layout.css";
import "./shared-styles.ts";
import { withSharedBodyStyles, withSharedChromeStyles } from "./bodies/shared-style-loaders.ts";
import { hasBody, readyBody } from "./bodies/loaders.ts";
import { preloadWidgetBodies } from "./panel-gates.tsx";
import { warmListCopy } from "./list-add-queue.ts";
import { warmToolCopy } from "./tab-read-cache.ts";
import { warmDocCopy } from "./use-widget-content.ts";
import { loadFamilyHome } from "./bodies/family-home-module.ts";
import { local_53da257d2a71 } from "../../../local/adapters/unit_bb9011dbe6a5affd.ts";
import { navTarget } from "./panel-nav.ts";
import { WIcon } from "./WIcon.tsx";
import { local_191911aaaab0 } from "../../../local/adapters/unit_6447641c36e2c575.ts";
import { usePanelRuntimeBridge } from "../../../local/adapters/unit_5faf58fc95d2bd86.ts";
import "./picker-tabs.css";
import { PickerHeading } from "./PickerHeading.tsx";
import { PickerHint } from "./PickerHint.tsx";
import { PickerTabBar } from "./PickerTabBar.tsx";
import { AssetsPanel, preloadAssetsPanel, preloadAssetsPanelEarly } from "../boot-drawers.tsx";
import { OfflineHeader, SyncToast } from "./OfflineHeader.tsx";
import { UpgradePopup, GuestBanner } from "../../../local/adapters/unit_d1ecd4a752118600.ts";
import { AuthSheetHost } from "../../../local/adapters/unit_ade67afdc79ac1d2.ts";
import Local_667a59bfb711 from "../../../local/adapters/unit_37f87173ec3a4b42.ts";
import { local_9c67b2d6160f, autoBotPage, blockFreeTabs, blockMenuView, menuGateReason, blockWidget, isDemoSignedIn, isGuest, isViewOnly, tabsIn, widgetGate } from "../../../local/adapters/unit_ea991d43e61385a6.ts";
import { guestNetworkAccount } from "../../../local/adapters/unit_aabb23877d28438c.ts";
import { SpaceMenu } from "../../../local/adapters/unit_6010ea3476408892.tsx";
import { DEFAULT_BOARD_VIEW, useSpaceNavigation, type SpaceView, type DefaultSpaceView } from "./space-navigation.ts";
import { publishSpacePreview } from "./space-preview.ts";
import { registerSpaceDrag, useSpaceDragHover, getSpaceDragPoint, type SpaceDragPoint } from "./space-drag-hover.ts";
import { getPanelSpaceDrag, setPanelSpaceDrag, clearPanelSpaceDrag, type PanelSpaceDrag } from "./space-panel-drag.ts";
import { NavigationTooltip } from "./NavigationTooltip.tsx";
import { MENU_VIEW, NAVIGATION_CHANGED, openNavigation, type NavigationSection } from "./navigation.ts";
import { MobileTabs } from "./MobileTabs.tsx";
import DrawerSlide, { prewarmDrawer } from "./DrawerSlide.tsx";
import { onDemand } from "./on-demand.tsx";
import type { WelcomeArrangement } from "../../../local/adapters/unit_86ba3bb44a0a295e.ts";
import WelcomeWizardLoading from "../../../local/adapters/unit_d17ace2a2676f103.ts";
import { ONBOARDING_TOOLS, PICK_COUNT, clearOnboardingCheckout, finishOnboarding, onboardingAudience, resetOnboarding, shouldOpenOnboarding, shouldShowSignInReminder, syncOnboarding, unfinishedOnboarding } from "../../../local/adapters/unit_53d5e06d954aab82.ts";
import { SPACE_LAYOUT_HINT_KEY, workspaceBreakpointFloor, workspaceDevice } from "../../../lib/space-chrome-hint.ts";
import PanelLoader from "./PanelLoader.tsx";
const drawerLoading = (title: string, close: () => void, failed: boolean, retry: () => void, embedded = false, back?: () => void) => <>
  {!embedded && <div className="ms-scrim ms-scrim-clear open" onClick={close} aria-hidden="true"/>}
  <aside className={`ms ms-settings open${embedded ? " menu-appearance" : ""}`} aria-label={title}>
    <div className={`ms-chrome ms-head${back ? " mobile-slide-head" : ""}`}>{back && <button type="button" className="mobile-slide-back" aria-label="Back to menu" onClick={back}><WIcon d={CHROME.back}/></button>}<h2>{title}</h2><button className="ms-close" onClick={close} aria-label="Close">✕</button></div>
    
    <div className="ms-inner">{failed ? <div className="twe"><p>Could not load {title.toLowerCase()}. The app may have just updated.</p><button className="tw-btn" onClick={retry}>Try again</button></div> : <PanelLoader name={title.toLowerCase()} delay/>}</div>
  </aside>
</>;
import { MobileMenu, preloadMobileMenu } from "./MobileMenu.tsx";
import { usePrefetch } from "./prefetch.ts";
import { bootSnapshot, bootServerSnapshot, subscribeBoot } from "../boot-state.ts";
const WelcomeWizard = onDemand<ComponentProps<typeof import("../../../local/adapters/unit_86ba3bb44a0a295e.ts").default>>(() => import("../../../local/adapters/unit_86ba3bb44a0a295e.ts"), () => true, (p, failed, retry) => <WelcomeWizardLoading tabbed={p.tabbed} suspended={p.suspended} onClose={p.onClose} failed={failed} retry={retry}/>);
const SignInReminder = onDemand<ComponentProps<typeof import("../guest/SignInReminder.tsx").default>>(() => import("../guest/SignInReminder.tsx"), () => true, () => null);
type PickerProps = ComponentProps<typeof import("../../../local/adapters/unit_9036b2b1500b5353.tsx").Picker>;
const loadingPickerTabs = [
    { id: "mine", name: "My Apps", icon: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M5 20a7 7 0 0 1 14 0" },
    { id: "templates", name: "Templates", icon: "M9 9.5A1.5 1.5 0 0 1 10.5 8h8A1.5 1.5 0 0 1 20 9.5v9a1.5 1.5 0 0 1-1.5 1.5h-8A1.5 1.5 0 0 1 9 18.5ZM15 8V5.5a1.5 1.5 0 0 0-1.5-1.5h-8A1.5 1.5 0 0 0 4 5.5v8A1.5 1.5 0 0 0 5.5 15H9" },
    { id: "browse", name: "Apps", icon: CHROME.gridadd }
] as const;
const pickerLoading = (p: PickerProps, failed = false, retry?: () => void) => <>
    <div className="tw-drawer-veil" onClick={p.onClose} aria-hidden="true"/>
    <div className="tw-picker tw-picker-tabs" role="dialog" aria-label="Add to your Space" aria-busy={!failed} onKeyDown={e => {
        if (e.key === 'Escape') {
            e.stopPropagation();
            p.onClose();
        }
    }}>
      <header className={`tw-phead${p.mobile ? " mobile-slide-head" : ""}`}>{p.mobile && p.onBack && <button type="button" className="mobile-slide-back" aria-label="Back to menu" onClick={p.onBack}><WIcon d={CHROME.back}/></button>}<PickerHeading />
        <div className="tw-phead-actions">
          <button className="tw-pclose" aria-label="Close" onClick={p.onClose}><WIcon d={CHROME.close}/></button>
        </div>
      </header>
      {failed ? <div className="twe"><p>Could not load apps.</p><button className="tw-btn" onClick={retry}>Retry</button></div> : <>
        <PickerHint mobile={p.mobile}/>
        <PickerTabBar tabs={loadingPickerTabs} value={p.initialTab ?? "browse"} onChange={next => { p.onInitialTabChange?.(next); p.setQuery(""); p.setCat("All"); }} label="Add to your Space" idPrefix="picker-tab" controls="picker-tab-content" className="tw-picker-tabbar"/>
        <div className="tw-pbody" id="picker-tab-content" role="tabpanel" aria-labelledby={`picker-tab-${p.initialTab ?? "browse"}`}><PanelLoader name={p.initialTab === "mine" ? "My Apps" : p.initialTab === "templates" ? "templates" : "apps"} delay/></div>
      </>}
    </div>
  </>;
const Picker = onDemand<PickerProps>(() => withSharedBodyStyles(() => import("../../../local/adapters/unit_9036b2b1500b5353.tsx"), undefined, true).then(m => ({ default: m.Picker })), p => p.open !== false, pickerLoading);
const UserMenu = onDemand<ComponentProps<typeof import("../../../local/adapters/unit_5f46b505486f8291.ts").UserMenu>>(() => import("../../../local/adapters/unit_5f46b505486f8291.ts").then(m => ({ default: m.UserMenu })), p => !!(p.panel || p.active), (p, failed, retry) => p.panel
    ? <section className="mobile-account-content" aria-label="Account details">{failed ? <button className="tw-btn" onClick={retry}>Try again</button> : <PanelLoader name="account" delay/>}</section>
    : <div className="tw-userbox"><button type="button" className={p.menuItem ? "tw-userentry" : "tw-account-trigger"} aria-label={`Account: ${p.label}`} aria-haspopup="dialog" onClick={() => openAccountView("account")}>
      <span className="tw-avatar" aria-hidden="true"><span className="tw-avatar-i">{Array.from(p.label.trim())[0]?.toUpperCase() || "?"}</span></span>
      {p.menuItem && <span className="tw-userentry-copy"><strong>Account</strong><small>{p.label}</small></span>}
      <span className="tw-account-plan" aria-hidden="true"> </span>
      {p.menuItem && <WIcon d={CHROME.forward} className="workspace-account-chevron"/>}
    </button></div>);
import { rememberRooms, rememberTool, useToolLabels, widgetLabel } from "./tool-names.ts";
import { appDragIntent, beginNewApp, pruneNewApps, type NewApp } from "./new-app.ts";
import { setMe } from "../../../local/adapters/unit_4be34e7efb0605ac.ts";
import { loadNavbarHidden, loadNavbarPosition, saveNavbarHidden, saveNavbarPosition, setSpaceChromeHint, type NavbarPosition } from "../../../lib/space-chrome-hint.ts";
import { setSpaceAccess, spaceAccess } from "./space-access.ts";
import { usePlaybackBoard } from "./audio/playback-hub.ts";
import { REMOVE_TABS_EVENT } from "../../../local/adapters/unit_9006826bb10a30c5.ts";
import { demoMineToolId } from "./demo-mine.ts";
import { setSharedPolling } from "./list-sync.ts";
import { OPEN_MEMBERS_EVENT } from "../../../local/adapters/unit_463180917e0dd516.ts";
import type { SpaceMember } from "../../../local/adapters/unit_463180917e0dd516.ts";
import { APP_LIMIT_EVENT, appLimitRefusal, blockAppCreate, openAppLimit, type AppLimit, placementCreateKind, refreshTools, subscribeTools, noteTool, knownTools } from "./tools-store.ts";
import { Local_3f8fe9e8c03e, BIND_EVENT, ROOM_EVENT, TOOL_OPEN_EVENT, pendingToolOpen, queueToolOpen, type ToolOpenDetail } from "../../../local/adapters/unit_fe570c1505e40a82.ts";
import { Local_e7a12f4db85e, type Local_e9a8659a5be4 } from "../../../local/adapters/unit_a6f9677d666480f5.ts";
import { local_0d9869654b15, isCustomId } from "../../../local/adapters/unit_8d4d634ab5cefb83.ts";
import { LEGACY_KEYS, MAKERS, PRESET_REF, createTarget, instanceOf, isDocKind, legacyRef, presetKey, toolKey, type ToolSummary, type ToolKind, type ToolOptions } from "./tools.ts";
import type { Local_f28713234a8c } from "../../../local/adapters/unit_1eb362863e79a2c8.ts";
const WorkspaceLayoutSettings = onDemand<ComponentProps<typeof import("./WorkspaceLayoutSettings.tsx").WorkspaceLayoutSettings>>(() => import("./WorkspaceLayoutSettings.tsx").then(m => ({ default: m.WorkspaceLayoutSettings })), () => true, (_p, failed, retry) => <section className="notch-layout-settings" aria-label="Space layout"><h3>Space</h3>{failed ? <button className="tw-btn" onClick={retry}>Try again</button> : <PanelLoader name="space layout" delay/>}</section>);
const SettingsPanel = onDemand<ComponentProps<typeof import("./Settings.tsx").SettingsPanel>>(() => withSharedChromeStyles(() => import("./Settings.tsx")).then(m => ({ default: m.SettingsPanel })), p => p.open, (p, failed, retry) => drawerLoading("Appearance", p.onClose, failed, retry, p.embedded, p.onBack), undefined, true, true);
const prepareAppearance = () => Promise.all([preloadAssetsPanelEarly(), SettingsPanel.preloadEarly()]).then(() => { });
const PanelAppearance = onDemand<ComponentProps<typeof import("./PanelAppearance.tsx").default>>(() => withSharedChromeStyles(() => import("./PanelAppearance.tsx")), p => !!p.target, (p, failed, retry) => drawerLoading("Panel appearance", p.onClose, failed, retry), undefined, false, true);
import { AppearanceContext, AppearanceMediaContext, BoardCompactTextContext, useDeviceAppearance } from "./AppearanceContext.tsx";
import { useWorkspaceAppearancePreferences } from "./workspace-appearance-preferences.ts";
import { appearanceLayoutStyle } from "./appearance-style.ts";
import { releaseAppearanceSheet, syncAppearanceSheet } from "./color-engine.ts";
import { glassBackdrop, glassStep, wallToneOf, type WallTone } from "./glass-step.ts";
import { PANEL_APPEARANCE_EVENT, TOOL_OPTIONS_EVENT, TOOL_DRAG_FOCUS_EVENT, openPanelAppearance, type SettingsTarget } from "./widget-context.tsx";
import { PANEL_HEADERS_KEY, conversationKey, freshPreferences, savePreference } from "../../../local/adapters/unit_8636b9f6e4887382.ts";
import { isItshaKey, type WidgetState } from "./widget-state.ts";
import { cleanContent, contentKind } from "./widget-content.ts";
import { local_4826ceb68e43, local_748da17df7ac, local_786885962d37 } from "../../../local/adapters/unit_f275c11ec3a3e939.ts";
import { updateWidget, WIDGET_EVENT } from "./widget-context.tsx";
import { snapshotState, loadWidgets, saveWidgets, currentNamespace, spaceNamespace } from "./persist.ts";
import type { HistoryRow } from "../../../local/adapters/unit_fd05d6c98196fd2b.ts";
import { ZoneMap, type ZoneMapData } from "./ZoneMap.tsx";
import { useSiteThemeSync } from "../../theme-toggle.tsx";
import { CHROME } from "./icons.ts";
import { caretBox, edgeScroll } from "./chip.ts";
import { placeDragChip } from "./touch-tip.ts";
import { THEME_KEY, applyColorScheme, clearTheme, commitTheme, freezeThemeTransitions, loadTheme, resolveTheme, type SpaceTheme } from "./theme.ts";
import { baseKey, byKey, toolOf } from "./modules.ts";
import { isLocalUtility } from "./local-utilities.ts";
import { addTabAt, cascade, closeFloat, focusFloat, mapFloat, moveTab, newWindow, seedFloats, setRect, tearTab, withFloats, withLayout, layoutRects, type FloatWin, type Rect } from "./floats.ts";
import { bindSpace, bindFace, bindGeneralLook, loadOwnLook, saveOwnLook, saveOwnFaces, loadGeneralLook, hasGeneralLook, headersUnsent, loadCompact, loadDeckCompact, loadFloats, loadAutoArrange, markHeadersUnsent, loadLayout, loadMobileBp, loadMobileOrder, loadMode, MOBILE_BP_DEFAULT, THEME_PRESETS, loadFont, loadFontSize, loadHero, loadHero2, loadOpacity, loadRadius, loadWeight, loadMaterial, loadFace, saveFace, writeBothFaces, loadBaseTheme, saveBaseTheme, loadRoles, loadThemes, loadSound, loadThemeId, loadWallImage, noRoles, saveRoles, loadWallpaper, saveThemes, saveSound, saveWallImage, sanitizeRoles, type ThemeFace, type ThemeSpec, saveCompact, saveFloats, saveAutoArrange, saveFont, saveFontSize, saveHero, saveHero2, saveLayout, saveThemeId, saveMobileBp, saveMode, saveOpacity, saveRadius, saveWallpaper, saveWeight, type RoleKey, type SpaceFont, type SpaceMode, type SpaceRoles, type SpaceWeight, type ThemeMaterial, type Wallpaper } from "./persist.ts";
import { SHIPPED_THEMES, canonicalWallImage, defaultWallImage, isSceneWall, migrateRainLook, themeNameFor } from "./appearance-state.ts";
import { adoptGeneralLook, seedGeneralLook, sendGeneralLook } from "./general-look.ts";
import { apiListSpacesFresh, spaceSync, type Space } from "./spaces.ts";
import { WALLPAPER_LIMIT, WALLPAPER_MAX_BYTES, addWallpaper, listWallpapers, removeWallpaper } from "./wallpaper-store.ts";
import { SOUND_LIMIT, SOUND_MAX_BYTES, addSound, listSounds, removeSound } from "./audio-store.ts";
import { addTabs, applyDrop, buildPreview, findByUid, flattenTabs, isPanel, leaf, mkTab, panel, removeByUid, removeTab, rightmostPanel, setActiveTab, setSizes, shape, singlePanel, splitAt, type Drag, type FlatTab, type LayoutNode, type Panel, type Zone, retab } from "./tree.ts";
import { HOME_REACH, ROOT_EDGE, dropLabel, homeLabel, hitZone, panelZones, rootZones } from "./zones.ts";
import "../../../local/adapters/unit_87b3236be5ca2bcd.css";
import "./workspace.css";
import "./workspace-navbar.css";
import "./unified-navbar.css";
import "./glass.css";
import "./touch-press.css";
import "./bodies/studio/studio.css";
import { installTouchPress } from "./touch-press.ts";
import { local_4ceb3d02289e, readNavigation, rememberNavigation, requestWorkspaceAppearance, requestWorkspacePeople, type Local_ccca0b6a0cc7, type MenuView, type NavigationSnapshot } from "./navigation.ts";
import { BACK_LAYER, useBack } from "./back-stack.ts";
import { useSwipeNav, type SwipeHost } from "./swipe-nav.ts";
import { bindDrawerStyle } from "./style-state.ts";
import { navbarProjectedStyle, navbarRestingArea, setNavbarProjectionBase, disposeNavbarProjection, type NavbarProjectedRect } from "./navbar-motion.ts";
import { setNavbarExtent, finishNavbarMotion, disposeNavbarExtent, navbarFlightPending, navbarGeometryChanged, boardSettling, boardObserverPriority, afterBoardMotion } from "./board-motion.ts";
import { arrangeAddedWindows, arrangeTiles, arrangeWindows, layoutPanels } from "./auto-arrange.ts";
import { additionIssue, additionPanel, capacityIssue } from "./workspace-capacity.ts";
import { trackEvent } from "../../../local/adapters/unit_68f9db7fe6dff8bc.ts";
import { appKind, trackAppOpen } from "../../../local/adapters/unit_844f916d967a9e08.ts";
import { GA_CONSENT_CHANGED } from "../../../local/adapters/unit_9cd51db3a8180090.ts";
export type SpaceControls = {
    userId: string;
    spaces: Space[];
    activeId: string;
    mobileSelection: string | null;
    rememberMobileTab: (tid: string) => void;
    busy: boolean;
    pendingSpaces?: import("./spaces.ts").SpaceSummary[];
    inventoryState?: "loading" | "ready" | "error";
    onRetryInventory?: () => void;
    onSwitch: (id: string) => void;
    onCreate: (name: string, template?: import("./space-templates.ts").SpaceTemplateId, shared?: string) => Promise<boolean>;
    sharedLayout?: string;
    onDismissShared: () => void;
    onRename: (id: string, name: string) => void;
    onDelete: (id: string) => void;
    onLeave: (id: string) => Promise<boolean>;
    onArrangeSpace: (id: string, width: number, height: number, mode?: SpaceMode) => void;
    onMembers: (id: string, members: SpaceMember[]) => void;
};
const NO_TIDS: string[] = [];
const headersRead = new Set<string>();
const HEADERS_EVENT = "itsha-panel-headers";
const sameRect = (a: DOMRect | undefined, b: DOMRect | undefined) => a === b || (!!a && !!b && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height);
function sameZone(a: Zone | null, b: Zone | null): boolean {
    if (a === b)
        return true;
    if (!a || !b)
        return false;
    return a.targetUid === b.targetUid && a.side === b.side && a.index === b.index && a.slot === b.slot
        && !!a.self === !!b.self && !!a.noop === !!b.noop && a.group === b.group
        && (a.caret === b.caret || (!!a.caret && !!b.caret
            && a.caret.x === b.caret.x && a.caret.y === b.caret.y && a.caret.h === b.caret.h))
        && sameRect(a.rect, b.rect);
}
function sameMap(a: ZoneMapData | null, b: ZoneMapData | null): boolean {
    if (a === b)
        return true;
    if (!a || !b)
        return false;
    if (a.hit !== b.hit || a.zones.length !== b.zones.length)
        return false;
    for (let i = 0; i < a.zones.length; i++) {
        const p = a.zones[i], q = b.zones[i];
        if (p.kind !== q.kind || p.side !== q.side || p.x !== q.x || p.y !== q.y || p.w !== q.w
            || p.h !== q.h || !!p.noop !== !!q.noop)
            return false;
    }
    return true;
}
function savedArrangement(owner: boolean, row: {
    state: {
        layout: LayoutNode | null;
        floats: FloatWin[] | null;
    };
} | undefined) {
    let tree = loadLayout(), windows = loadFloats();
    if (!owner && row && !flattenTabs(tree).length && !windows?.some(window => window.tabs.length)) {
        tree = row.state.layout;
        windows = row.state.floats;
    }
    const hasTree = flattenTabs(tree).length > 0;
    const hasWindows = !!windows?.some(window => window.tabs.length);
    const pair = hasWindows && (!hasTree || loadMode() === "floating") ? withFloats(tree, windows!) : withLayout(windows, tree, 1200, 800);
    return { ...pair, autoArrange: loadAutoArrange() };
}
const sameJson = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
const samePanelIds = (a: {
    uid: string;
}[], b: {
    uid: string;
}[]) => {
    const ids = new Set(a.map(p => p.uid));
    return a.length === b.length && b.every(p => ids.has(p.uid));
};
const hiddenArrangeSize = (mobile: boolean, before: {
    uid: string;
}[], after: {
    uid: string;
}[], width: number, height: number) => {
    if (!mobile)
        return { width, height };
    const had = new Set(before.map(p => p.uid));
    if (after.every(p => had.has(p.uid)))
        return null;
    return { width: Math.max(1200, width), height: Math.max(800, height) };
};
function PanelAppearanceDrawer({ target, onClose }: {
    target: SettingsTarget | null;
    onClose: () => void;
}) {
    const [last, setLast] = useState(target);
    if (target && target !== last)
        setLast(target);
    const selected = target ?? last;
    return <DrawerSlide open={!!target} side="right" kind="panel" identity={selected?.widgetId}>
    <PanelAppearance target={selected} open={!!target} onClose={onClose}/>
  </DrawerSlide>;
}
function SingletonNotice({ kind, onClose, onShow }: {
    kind: "universal" | "local_665b7ab379f3";
    onClose: () => void;
    onShow: () => void;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    useLayoutEffect(() => { const el = dialog.current; el?.showModal(); return () => el?.close(); }, []);
    const name = kind === "universal" ? "Universal input" : "Local_3f83859d3774";
    return <dialog ref={dialog} className="conversation-confirm" aria-labelledby="singleton-notice-title" onKeyDown={event => event.stopPropagation()} onCancel={event => { event.preventDefault(); onClose(); }}>
    <h3 id="singleton-notice-title">Already in this Space</h3>
    <p>This Space already has a {name}. A Space can have one.</p>
    <div><button type="button" style={{ minHeight: 44 }} onClick={onClose}>OK</button>
      <button type="button" className="conversation-primary" style={{ minHeight: 44 }} onClick={onShow}>Show it</button></div>
  </dialog>;
}
let uploadSoundStarted = false;
function followStation(id: string | null) {
    const station = soundStation(id);
    if (station)
        void playStation(station, { announce: false });
    else
        stopStation();
}
function stopClosedBackgroundMusic(tabs: readonly {
    w: string;
}[]) {
    if (tabs.some(tab => tab.w === "focusmusic"))
        closeStationPlayer();
}
function readShellBucket(w: number, floor: number, bp: number) {
    return { measured: w > 0, smallScreen: w > 0 && w < floor, belowBp: w > 0 && w < bp };
}
const migratedRainScopes = new Set<string>();
type WallImageItem = {
    id: string;
    url: string;
    name: string;
    size: number;
    blob: Blob;
};
type SoundClipItem = {
    id: string;
    url: string;
    name: string;
    size: number;
};
let wallLibraryCache: WallImageItem[] | null = null;
let wallLibraryPromise: Promise<WallImageItem[]> | null = null;
const wallLibraryListeners = new Set<() => void>();
const emitWallLibrary = () => {
    for (const fn of wallLibraryListeners)
        fn();
};
function loadWallLibrary(): Promise<WallImageItem[]> {
    if (wallLibraryCache)
        return Promise.resolve(wallLibraryCache);
    if (!wallLibraryPromise) {
        wallLibraryPromise = listWallpapers().then((recs) => {
            wallLibraryCache = recs.map((r) => ({
                id: r.id, url: URL.createObjectURL(r.blob), name: r.name, size: r.size, blob: r.blob,
            }));
            emitWallLibrary();
            return wallLibraryCache;
        }).catch(() => {
            wallLibraryPromise = null;
            return [];
        });
    }
    return wallLibraryPromise;
}
let soundLibraryCache: SoundClipItem[] | null = null;
let soundLibraryPromise: Promise<SoundClipItem[]> | null = null;
const soundLibraryListeners = new Set<() => void>();
const emitSoundLibrary = () => {
    for (const fn of soundLibraryListeners)
        fn();
};
function loadSoundLibrary(): Promise<SoundClipItem[]> {
    if (soundLibraryCache)
        return Promise.resolve(soundLibraryCache);
    if (!soundLibraryPromise) {
        soundLibraryPromise = listSounds().then((recs) => {
            soundLibraryCache = recs.map((r) => ({
                id: r.id, url: URL.createObjectURL(r.blob), name: r.name, size: r.size,
            }));
            emitSoundLibrary();
            return soundLibraryCache;
        }).catch(() => {
            soundLibraryPromise = null;
            return [];
        });
    }
    return soundLibraryPromise;
}
const SpaceMenuHost = memo(function SpaceMenuHost({ store, ...props }: Omit<ComponentProps<typeof SpaceMenu>, "navbarHost"> & {
    store: ElementHostStore;
}) {
    const navbarHost = useElementHost(store);
    return <SpaceMenu {...props} navbarHost={navbarHost}/>;
});
const WallpaperCoverageBridge = memo(function WallpaperCoverageBridge({ host, assetsOpen, panelAppearanceWidgetId, shellMobile, dragging, mobileMenu, picker, hasPanelAppearance, mobile, hasActiveMobileGroup, hasMaxUid, liveWallpaper, mode, opacity, layout, floatList, rootRef, areaRef, userId, activeId, navigationSnapshot, }: {
    host: AppearanceHostStore;
    assetsOpen: boolean;
    panelAppearanceWidgetId: string | undefined;
    shellMobile: boolean;
    dragging: boolean;
    mobileMenu: boolean;
    picker: boolean;
    hasPanelAppearance: boolean;
    mobile: boolean;
    hasActiveMobileGroup: boolean;
    hasMaxUid: boolean;
    liveWallpaper: boolean;
    mode: SpaceMode;
    opacity: number;
    layout: LayoutNode | null;
    floatList: FloatWin[];
    rootRef: {
        current: HTMLDivElement | null;
    };
    areaRef: {
        current: HTMLDivElement | null;
    };
    userId: string;
    activeId: string;
    navigationSnapshot: {
        current: NavigationSnapshot;
    };
}) {
    const { shown: appearanceShown, only: appearanceOnly } = useAppearanceHost(host);
    useLayoutEffect(() => {
        if (navigationSnapshot.current.appearanceOnly !== appearanceOnly) {
            navigationSnapshot.current = { ...navigationSnapshot.current, appearanceOnly };
            rememberNavigation(userId, activeId, navigationSnapshot.current);
        }
    }, [userId, activeId, appearanceOnly, navigationSnapshot]);
    const previewingWallpaper = assetsOpen && appearanceShown;
    useLayoutEffect(() => {
        setWallpaperPreview(panelAppearanceWidgetId ?? (previewingWallpaper ? "" : null));
    }, [panelAppearanceWidgetId, previewingWallpaper]);
    useLayoutEffect(() => () => setWallpaperPreview(null), []);
    const sheetCovered = !previewingWallpaper && shellMobile && !dragging && (mobileMenu || assetsOpen || picker || hasPanelAppearance);
    const boardCovered = !previewingWallpaper && (mobile ? hasActiveMobileGroup : hasMaxUid);
    useLayoutEffect(() => boardCovered ? coverWallpaper() : undefined, [boardCovered]);
    useLayoutEffect(() => sheetCovered ? coverWallpaper(true) : undefined, [sheetCovered]);
    useLayoutEffect(() => {
        const root = rootRef.current, area = areaRef.current;
        if (!root || !area || sheetCovered || previewingWallpaper || dragging)
            return;
        return watchFullDrawers(root, area);
    }, [sheetCovered, previewingWallpaper, dragging, rootRef, areaRef]);
    useLayoutEffect(() => {
        const root = rootRef.current, area = areaRef.current;
        if (!root || !area || mobile || previewingWallpaper || boardCovered || sheetCovered || !liveWallpaper)
            return;
        return watchOpaqueBoard(area, mode === "floating", opacity === 100);
    }, [mobile, mode, opacity, previewingWallpaper, boardCovered, sheetCovered, liveWallpaper, layout, floatList, rootRef, areaRef]);
    return null;
});
type BaseSettingsProps = Omit<ComponentProps<typeof SettingsPanel>, "open" | "onClose" | "onBack" | "embedded" | "heading" | "before" | "after" | "afterTheme" | "lookNotice" | "scope" | "face" | "glassBackdrop" | "afterSize">;
const WorkspaceAppearanceSlot = memo(function WorkspaceAppearanceSlot({ open = false, host, onClose, onBack, settingsProps, workspaceOnlySettings, spaceName, ownLook, hasWorkspaceMediaChoices, onFollowGeneralLook, onResetWorkspaceMedia, afterTheme, }: {
    open?: boolean;
    host: AppearanceHostStore;
    onClose: () => void;
    onBack: () => void;
    settingsProps: BaseSettingsProps;
    workspaceOnlySettings: BaseSettingsProps;
    spaceName: string;
    ownLook: boolean;
    hasWorkspaceMediaChoices: boolean;
    onFollowGeneralLook: () => void;
    onResetWorkspaceMedia: () => void;
    afterTheme: ReactNode;
}) {
    const { only: appearanceOnly } = useAppearanceHost(host);
    const lookRow = useMemo(() => (<div className="pa-inherit"><div><strong>Look</strong><small>{ownLook ? "This space has its own look." : "Following the general look. A change here gives this space its own look."}</small></div>{ownLook && <button type="button" onClick={onFollowGeneralLook}>Use general look</button>}</div>), [ownLook, onFollowGeneralLook]);
    const generalLookNotice = useMemo(() => ownLook ? (<div className="pa-inherit"><div><strong>{spaceName} has its own look</strong><small>Edit it from this space’s ⋮ menu → Appearance, or follow the general look again.</small></div><button type="button" onClick={onFollowGeneralLook}>Use general look</button></div>) : undefined, [ownLook, spaceName, onFollowGeneralLook]);
    const before = useMemo(() => appearanceOnly ? (<div className="pa-target"><span className="pa-target-icon"><WIcon d={CHROME.appearance}/></span><div><strong>{spaceName}</strong><small>Only this space</small></div></div>) : undefined, [appearanceOnly, spaceName]);
    const after = useMemo(() => appearanceOnly ? (<>{lookRow}<div className="pa-inherit"><div><strong>Theme and sound</strong><small>{hasWorkspaceMediaChoices ? "Custom choices for this space on this device." : "Following this device’s defaults."}</small></div>{hasWorkspaceMediaChoices && <button type="button" onClick={onResetWorkspaceMedia}>Reset</button>}</div><p className="pa-note">Uploaded images, sounds and saved themes share the same library.</p></>) : undefined, [appearanceOnly, lookRow, hasWorkspaceMediaChoices, onResetWorkspaceMedia]);
    return <SettingsPanel embedded open={open} onClose={onClose} onBack={onBack} {...(appearanceOnly ? workspaceOnlySettings : settingsProps)} heading={appearanceOnly ? "Space appearance" : undefined} before={before} lookNotice={appearanceOnly ? undefined : generalLookNotice} after={after} afterTheme={appearanceOnly ? undefined : afterTheme}/>;
});
const AppearanceMenuButton = memo(function AppearanceMenuButton({ host, assetsOpen, shellMobile, closeAssets, }: {
    host: AppearanceHostStore;
    assetsOpen: boolean;
    shellMobile: boolean;
    closeAssets: () => void;
}) {
    const { shown: appearanceShown } = useAppearanceHost(host);
    return <button className="tw-grid tw-navigation-action" aria-label={shellMobile ? "Appearance" : "Style"} data-nav-tooltip="Customize theme, colors and layout" aria-expanded={assetsOpen && appearanceShown} onPointerEnter={event => {
            if (event.pointerType === "mouse")
                void prepareAppearance();
        }} onPointerDown={() => void prepareAppearance()} onClick={() => assetsOpen && appearanceShown ? closeAssets() : window.dispatchEvent(new CustomEvent("itsha-open-appearance"))}><WIcon d={CHROME.appearance}/><span>{shellMobile ? "Appearance" : "Style"}</span></button>;
});
const AssetsMenuButton = memo(function AssetsMenuButton({ host, assetsOpen, local_885ff65ec7d1, shellMobile, closeAssets, }: {
    host: AppearanceHostStore;
    assetsOpen: boolean;
    local_885ff65ec7d1: boolean;
    shellMobile: boolean;
    closeAssets: () => void;
}) {
    const { shown: appearanceShown } = useAppearanceHost(host);
    return <button className="tw-grid tw-navigation-action" aria-label={shellMobile ? "Settings" : "Open menu"} data-nav-tooltip={shellMobile ? "Account and tool preferences" : "Settings, activity, notifications and assets"} aria-expanded={assetsOpen && !local_885ff65ec7d1 && !appearanceShown} onClick={() => {
            if (assetsOpen && !local_885ff65ec7d1 && !appearanceShown) {
                closeAssets();
                return;
            }
            window.dispatchEvent(new CustomEvent(TOOL_OPTIONS_EVENT, { detail: null }));
            window.dispatchEvent(new CustomEvent("itsha-open-menu", { detail: { view: shellMobile ? "settings" : "menu" } }));
        }}><WIcon d={shellMobile ? CHROME.settings : CHROME.menu}/><span>{shellMobile ? "Settings" : "Menu"}</span></button>;
});
export function Workspace({ userLabel, controls, notice, tools, local_e3c260f121aa, publicView: publicLayout, publicFace }: {
    userLabel?: string;
    controls: SpaceControls;
    notice?: ReactNode;
    tools: ToolSummary[];
    local_e3c260f121aa: Local_f28713234a8c[];
    publicView?: "tiled" | "floating" | "deck";
    publicFace?: ReactNode;
}) {
    bindSpace(controls.userId, controls.activeId);
    setMe(controls.userId);
    const activeSpace = controls.spaces.find((s) => s.id === controls.activeId);
    const boardOwner = !isPublicView() && (activeSpace?.access ?? "owner") === "owner";
    setSpaceAccess({
        spaceId: controls.activeId,
        ownerId: activeSpace?.ownerId ?? controls.userId,
        owner: activeSpace?.owner ?? null,
        access: activeSpace?.access ?? "owner",
        members: activeSpace?.members ?? [],
    });
    setSharedPolling(!isPublicView() && !!activeSpace && (activeSpace.access !== "owner" || activeSpace.members.length > 0));
    useSiteThemeSync();
    const areaRef = useRef<HTMLDivElement | null>(null);
    const boardSize = useCallback((arrangementMode: SpaceMode) => {
        const area = areaRef.current;
        if (!area || area.clientWidth <= 0 || area.clientHeight <= 0)
            return null;
        const style = getComputedStyle(area);
        const width = area.clientWidth - (arrangementMode === "tiled" ? parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) : 0);
        const height = area.clientHeight - (arrangementMode === "tiled" ? parseFloat(style.paddingTop) + parseFloat(style.paddingBottom) : 0);
        return width > 0 && height > 0 ? { width, height } : null;
    }, []);
    const [capacityNotice, setCapacityNotice] = useState<{
        message: string;
        added?: boolean;
        title?: string;
    } | null>(null);
    const showCapacityNotice = useCallback((message: string) => setCapacityNotice({ message }), []);
    useEffect(() => {
        const added = () => setCapacityNotice(current => current && !current.added ? current : { message: "Added to My Apps", added: true });
        window.addEventListener("itsha-widget-added", added);
        return () => window.removeEventListener("itsha-widget-added", added);
    }, []);
    useEffect(() => {
        if (!capacityNotice)
            return;
        const timer = window.setTimeout(() => setCapacityNotice(null), 5000);
        return () => window.clearTimeout(timer);
    }, [capacityNotice]);
    const [initialArrangement] = useState(() => savedArrangement(boardOwner, activeSpace));
    const [layout, setLayoutState] = useState<LayoutNode | null>(initialArrangement.layout);
    const layoutRef = useRef<LayoutNode | null>(layout);
    const [floats, setFloatsState] = useState<FloatWin[] | null>(initialArrangement.floats);
    const floatsRef = useRef<FloatWin[] | null>(floats);
    const [autoArrangeEnabled, setAutoArrangeState] = useState(initialArrangement.autoArrange);
    const autoArrangeRef = useRef(autoArrangeEnabled);
    const seedOnlyRef = useRef(false);
    const mobileRef = useRef(false);
    const setFloats = useCallback((next: FloatWin[], automatic = autoArrangeRef.current) => {
        const issue = capacityIssue(floatsRef.current ?? layoutPanels(layoutRef.current), next);
        if (issue) {
            showCapacityNotice(issue);
            return false;
        }
        if (blockFreeTabs(tabsIn(floatsRef.current ?? layoutPanels(layoutRef.current)), tabsIn(next), "app-limit"))
            return false;
        const pair = withFloats(layoutRef.current, next);
        pruneNewApps(new Set(flattenTabs(pair.layout).map(tab => tab.tid)));
        if (modeRef.current === "floating" && automatic && !samePanelIds(layoutPanels(layoutRef.current), layoutPanels(pair.layout))) {
            const tiled = boardSize("tiled");
            const size = tiled && hiddenArrangeSize(mobileRef.current, layoutPanels(layoutRef.current), layoutPanels(pair.layout), tiled.width, tiled.height);
            if (size)
                pair.layout = arrangeTiles(layoutPanels(pair.layout), size.width, size.height);
        }
        floatsRef.current = pair.floats;
        setFloatsState(pair.floats);
        if (pair.layout !== layoutRef.current) {
            layoutRef.current = pair.layout;
            setLayoutState(pair.layout);
        }
        return true;
    }, [showCapacityNotice, boardSize]);
    const setLayout = useCallback((next: LayoutNode | null) => {
        const issue = capacityIssue(layoutPanels(layoutRef.current), layoutPanels(next));
        if (issue) {
            showCapacityNotice(issue);
            return false;
        }
        if (blockFreeTabs(tabsIn(layoutPanels(layoutRef.current)), tabsIn(layoutPanels(next)), "app-limit"))
            return false;
        const el = areaRef.current;
        const pair = withLayout(floatsRef.current, next, Math.max(1200, el?.clientWidth ?? 0), Math.max(800, el?.clientHeight ?? 0));
        pruneNewApps(new Set(flattenTabs(pair.layout).map(tab => tab.tid)));
        layoutRef.current = pair.layout;
        setLayoutState(pair.layout);
        if (pair.floats !== floatsRef.current) {
            floatsRef.current = pair.floats;
            setFloatsState(pair.floats);
        }
        return true;
    }, [showCapacityNotice]);
    const { value: workspaceAppearancePreferences, setTheme: setWorkspaceTheme, setSound: setWorkspaceSound, reset: resetWorkspaceAppearancePreferences } = useWorkspaceAppearancePreferences(controls.userId, controls.activeId);
    const workspaceAppearancePreferencesRef = useRef(workspaceAppearancePreferences);
    workspaceAppearancePreferencesRef.current = workspaceAppearancePreferences;
    const deviceAppearance = useDeviceAppearance();
    const [defaultTheme, setThemeState] = useState<SpaceTheme>(() => resolveTheme(loadTheme()));
    const theme = isPublicView() ? deviceAppearance : workspaceAppearancePreferences.theme === undefined ? defaultTheme : workspaceAppearancePreferences.theme ?? deviceAppearance;
    bindFace(theme);
    bindGeneralLook(!isPublicView());
    if (!isPublicView())
        seedGeneralLook(controls.userId, controls.activeId);
    useState(() => {
        const scope = !isPublicView() && !loadOwnLook() ? `general:${controls.userId}` : currentNamespace();
        if (migratedRainScopes.has(scope))
            return null;
        migratedRainScopes.add(scope);
        for (const mode of ["light", "dark"] as const) {
            const saved = loadFace(mode), migrated = migrateRainLook(saved, mode);
            if (migrated !== saved)
                saveFace(migrated, mode);
        }
        return null;
    });
    const [lookTick, setLookTick] = useState(0);
    const selectedBaseRef = useRef<string | undefined>(undefined);
    const ownLook = !isPublicView() && loadOwnLook();
    const lookUser = controls.userId;
    const touchLookTimer = useRef(0);
    const cancelTouchLook = useCallback(() => {
        if (!touchLookTimer.current)
            return;
        window.clearTimeout(touchLookTimer.current);
        touchLookTimer.current = 0;
    }, []);
    const flushTouchLook = useCallback(() => {
        if (!touchLookTimer.current)
            return;
        window.clearTimeout(touchLookTimer.current);
        touchLookTimer.current = 0;
        if (isPublicView() || loadOwnLook() || !hasGeneralLook(lookUser)) {
            spaceSync.touch();
            return;
        }
        sendGeneralLook(lookUser);
        saveOwnFaces(loadGeneralLook(lookUser));
        spaceSync.touch();
    }, [lookUser]);
    useEffect(() => {
        window.addEventListener("pagehide", flushTouchLook);
        window.addEventListener("beforeunload", flushTouchLook);
        return () => {
            window.removeEventListener("pagehide", flushTouchLook);
            window.removeEventListener("beforeunload", flushTouchLook);
            flushTouchLook();
        };
    }, [flushTouchLook]);
    const touchLook = useCallback(() => {
        if (selectedBaseRef.current && !loadBaseTheme())
            writeBothFaces(() => saveBaseTheme(selectedBaseRef.current));
        setLookTick(t => t + 1);
        if (touchLookTimer.current)
            window.clearTimeout(touchLookTimer.current);
        touchLookTimer.current = window.setTimeout(flushTouchLook, 180);
    }, [flushTouchLook]);
    const [defaultThemeChoice, setThemeChoice] = useState<SpaceTheme | null>(loadTheme);
    const themeChoice = workspaceAppearancePreferences.theme === undefined ? defaultThemeChoice : workspaceAppearancePreferences.theme;
    const faceRef = useRef<SpaceTheme>(theme);
    const applyFaceRef = useRef<(f: ThemeFace) => void>(() => { });
    const pickTheme = useCallback((t: SpaceTheme | null) => {
        freezeThemeTransitions();
        setWorkspaceTheme(undefined);
        const next = t === null ? clearTheme() : t;
        if (t !== null)
            commitTheme(t);
        bindFace(next);
        faceRef.current = next;
        setThemeChoice(t);
        setThemeState(next);
        applyFaceRef.current(loadFace(next));
    }, [setWorkspaceTheme]);
    useEffect(() => { applyColorScheme(theme); }, [theme]);
    const [keyboardHints, setKeyboardHints] = useState(() => typeof window !== "undefined" &&
        window.matchMedia("(any-hover: hover) and (any-pointer: fine)").matches &&
        !window.matchMedia("(any-pointer: coarse)").matches);
    useEffect(() => {
        const root = document.documentElement;
        const desktopInput = window.matchMedia("(any-hover: hover) and (any-pointer: fine)");
        const touchInput = window.matchMedia("(any-pointer: coarse)");
        let keyboardUsed = false;
        const syncHints = () => setKeyboardHints(keyboardUsed || (desktopInput.matches && !touchInput.matches));
        const touched = (on: boolean) => {
            if (root.hasAttribute("data-ws-touch") !== on)
                root.toggleAttribute("data-ws-touch", on);
        };
        const pointer = (e: PointerEvent) => {
            if (root.dataset.wsInput !== "pointer")
                root.dataset.wsInput = "pointer";
            touched(e.pointerType !== "mouse");
        };
        const mouseMove = (e: PointerEvent) => {
            if (e.pointerType === "mouse") {
                touched(false);
                if (root.dataset.wsInput !== "pointer")
                    root.dataset.wsInput = "pointer";
            }
        };
        const key = (e: KeyboardEvent) => {
            if (e.key === "Tab")
                root.dataset.wsInput = "keyboard";
            if (!keyboardUsed && e.isTrusted && !e.isComposing &&
                (["Tab", "Escape", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key) || e.ctrlKey || e.metaKey || e.altKey)) {
                keyboardUsed = true;
                syncHints();
            }
        };
        syncHints();
        desktopInput.addEventListener("change", syncHints);
        touchInput.addEventListener("change", syncHints);
        window.addEventListener("pointerdown", pointer, true);
        window.addEventListener("pointermove", mouseMove, { capture: true, passive: true });
        window.addEventListener("keydown", key, true);
        return () => {
            desktopInput.removeEventListener("change", syncHints);
            touchInput.removeEventListener("change", syncHints);
            window.removeEventListener("pointerdown", pointer, true);
            window.removeEventListener("pointermove", mouseMove, true);
            window.removeEventListener("keydown", key, true);
            delete root.dataset.wsInput;
            root.removeAttribute("data-ws-touch");
        };
    }, []);
    useEffect(() => installTouchPress(), []);
    useEffect(() => {
        const mq = window.matchMedia("(prefers-color-scheme: dark)");
        const onSystem = (e: MediaQueryListEvent) => {
            if (loadTheme() === null) {
                const next: SpaceTheme = e.matches ? "dark" : "light";
                freezeThemeTransitions();
                bindFace(next);
                faceRef.current = next;
                setThemeState(next);
                applyFaceRef.current(loadFace(next));
            }
        };
        const onStorage = (e: StorageEvent) => {
            if (e.key === THEME_KEY) {
                const stored = loadTheme(), next = resolveTheme(stored);
                freezeThemeTransitions();
                bindFace(next);
                faceRef.current = next;
                setThemeChoice(stored);
                setThemeState(next);
                applyFaceRef.current(loadFace(next));
            }
        };
        mq.addEventListener("change", onSystem);
        window.addEventListener("storage", onStorage);
        return () => {
            mq.removeEventListener("change", onSystem);
            window.removeEventListener("storage", onStorage);
        };
    }, []);
    const [wall, setWallState] = useState<Wallpaper>(loadWallpaper);
    const setWall = useCallback((w: Wallpaper) => {
        setWallState(w);
        writeBothFaces(() => saveWallpaper(w));
        touchLook();
    }, [touchLook]);
    const [wallImages, setWallImages] = useState<WallImageItem[]>(() => wallLibraryCache ?? []);
    const [wallImage, setWallImageState] = useState<string | null>(loadWallImage);
    const [wallError, setWallError] = useState("");
    const shippedWall = defaultWallImage(wallImage, theme === "dark");
    const wallSrc = wall === "custom" ? shippedWall?.src
        ?? wallImages.find((i) => i.id === wallImage)?.url ?? "" : "";
    useEffect(() => {
        if (isPublicView())
            return;
        let dead = false;
        const syncList = (list: WallImageItem[]) => {
            if (dead)
                return;
            setWallImages(prev => prev === list ? prev : list);
            setWallImageState((cur) => {
                if (cur && (defaultWallImage(cur, false) || list.some((i) => i.id === cur)))
                    return cur;
                const legacy = loadWallpaper() === "custom" && list.some((i) => i.id === "current") ? "current" : null;
                if (loadOwnLook() || !hasGeneralLook(controls.userId))
                    saveWallImage(legacy);
                return legacy;
            });
        };
        const onChange = () => {
            if (!dead && wallLibraryCache)
                setWallImages(wallLibraryCache);
        };
        wallLibraryListeners.add(onChange);
        if (wallLibraryCache)
            syncList(wallLibraryCache);
        else
            void loadWallLibrary().then(syncList);
        return () => { dead = true; wallLibraryListeners.delete(onChange); };
    }, [controls.userId]);
    const pickWallImage = useCallback((id: string) => {
        const image = canonicalWallImage(id);
        setWallImageState(image);
        setWallState("custom");
        writeBothFaces(() => { saveWallImage(image); saveWallpaper("custom"); });
        touchLook();
    }, [touchLook]);
    const addWallImageToLibrary = useCallback(async (file: File) => {
        setWallError("");
        if (!file.type.startsWith("image/")) {
            setWallError("That file is not an image.");
            return;
        }
        if (file.size > WALLPAPER_MAX_BYTES) {
            setWallError(`Too large — keep it under ${Math.round(WALLPAPER_MAX_BYTES / 1024 / 1024)} MB.`);
            return;
        }
        let id: string;
        try {
            id = await addWallpaper(file);
        }
        catch (e) {
            setWallError(e instanceof Error && e.message === "full"
                ? `Library is full — ${WALLPAPER_LIMIT} images. Remove one first.`
                : "This browser would not store the image.");
            return;
        }
        const url = URL.createObjectURL(file);
        const next = [...(wallLibraryCache ?? []), { id, url, name: file.name, size: file.size, blob: file }];
        wallLibraryCache = next;
        emitWallLibrary();
        return id;
    }, []);
    const uploadWallImage = useCallback(async (file: File) => {
        const id = await addWallImageToLibrary(file);
        if (id)
            pickWallImage(id);
    }, [addWallImageToLibrary, pickWallImage]);
    const removeWallImage = useCallback(async (id: string) => {
        if (defaultWallImage(id, false))
            return;
        await removeWallpaper(id);
        const base = wallLibraryCache ?? [];
        const gone = base.find((i) => i.id === id);
        if (gone)
            URL.revokeObjectURL(gone.url);
        wallLibraryCache = base.filter((i) => i.id !== id);
        emitWallLibrary();
        setWallError("");
        let changed = false;
        writeBothFaces(() => {
            if (loadWallImage() !== id)
                return;
            saveWallImage(null);
            if (loadWallpaper() === "custom")
                saveWallpaper("none");
            changed = true;
        });
        if (changed) {
            setWallImageState(loadWallImage());
            setWallState(loadWallpaper());
            touchLook();
        }
    }, [touchLook]);
    const [sounds, setSounds] = useState<SoundClipItem[]>(() => soundLibraryCache ?? []);
    const [defaultSound, setSoundState] = useState<string | null>(loadSound);
    const sound = isPublicView() ? null : workspaceAppearancePreferences.sound === undefined ? defaultSound : workspaceAppearancePreferences.sound;
    const [soundError, setSoundError] = useState("");
    const soundSrc = sounds.find((i) => i.id === sound)?.url ?? "";
    const station = soundStation(sound);
    const stationRef = useRef(station);
    stationRef.current = station;
    const preparedWall = usePreparedWallpaper(wall, wall === "custom" ? wallSrc || undefined : wallPhoto(wall, theme === "dark"));
    const shownWall: Wallpaper = preparedWall.wall;
    const wallReady = shownWall !== "none";
    const [uploadTone, setUploadTone] = useState<WallTone | undefined>();
    useEffect(() => {
        if (shownWall !== "custom" || !wallSrc || shippedWall)
            return;
        let live = true;
        void wallToneOf(wallSrc).then((t) => {
            if (live)
                setUploadTone(t);
        });
        return () => { live = false; };
    }, [shownWall, wallSrc, shippedWall?.src]);
    useEffect(() => {
        if (isPublicView())
            return;
        let dead = false;
        const onChange = () => {
            if (!dead && soundLibraryCache)
                setSounds(soundLibraryCache);
        };
        soundLibraryListeners.add(onChange);
        if (soundLibraryCache)
            setSounds(prev => prev === soundLibraryCache ? prev : soundLibraryCache!);
        else
            void loadSoundLibrary().then((list) => {
                if (!dead)
                    setSounds(list);
            });
        return () => { dead = true; soundLibraryListeners.delete(onChange); };
    }, []);
    const [uploadStarted, setUploadStarted] = useState(() => uploadSoundStarted);
    const followPick = useCallback((id: string | null) => {
        followStation(id);
        if (id && !soundStation(id)) {
            uploadSoundStarted = true;
            setUploadStarted(true);
        }
    }, []);
    const pickSound = useCallback((id: string | null) => {
        followPick(id);
        setWorkspaceSound(undefined);
        setSoundState(id);
        saveSound(id);
    }, [followPick, setWorkspaceSound]);
    const pickWorkspaceSound = useCallback((id: string | null) => { followPick(id); setWorkspaceSound(id); }, [followPick, setWorkspaceSound]);
    useEffect(() => {
        if (isPublicView())
            return;
        const write = (id: string | null) => {
            if (workspaceAppearancePreferencesRef.current.sound !== undefined)
                setWorkspaceSound(id);
            else {
                setSoundState(id);
                saveSound(id);
            }
        };
        const offPicked = onStationPicked(choice => {
            if (stationRef.current !== choice)
                write(stationSoundId(choice));
        });
        const offStopped = onStationStopped(() => {
            if (stationRef.current)
                write(null);
        });
        return () => { offPicked(); offStopped(); };
    }, [setWorkspaceSound]);
    useEffect(() => {
        if (isPublicView())
            return;
        if (!station) {
            stopStation();
            return;
        }
        if (liveStation())
            switchStation(station);
    }, [station]);
    const addSoundToLibrary = useCallback(async (file: File) => {
        setSoundError("");
        if (!file.type.startsWith("audio/")) {
            setSoundError("That file is not audio.");
            return;
        }
        if (file.size > SOUND_MAX_BYTES) {
            setSoundError(`Too large — keep it under ${Math.round(SOUND_MAX_BYTES / 1024 / 1024)} MB.`);
            return;
        }
        let id: string;
        try {
            id = await addSound(file);
        }
        catch (e) {
            setSoundError(e instanceof Error && e.message === "full"
                ? `Library is full — ${SOUND_LIMIT} sounds. Remove one first.`
                : "This browser would not store the audio.");
            return;
        }
        const url = URL.createObjectURL(file);
        soundLibraryCache = [...(soundLibraryCache ?? []), { id, url, name: file.name, size: file.size }];
        emitSoundLibrary();
        return id;
    }, []);
    const uploadSound = useCallback(async (file: File) => {
        const id = await addSoundToLibrary(file);
        if (id)
            pickSound(id);
    }, [addSoundToLibrary, pickSound]);
    const removeSoundClip = useCallback(async (id: string) => {
        if (soundStation(id))
            return;
        await removeSound(id);
        if (workspaceAppearancePreferencesRef.current.sound === id)
            setWorkspaceSound(null);
        const base = soundLibraryCache ?? [];
        const gone = base.find((i) => i.id === id);
        if (gone)
            URL.revokeObjectURL(gone.url);
        soundLibraryCache = base.filter((i) => i.id !== id);
        emitSoundLibrary();
        setSoundError("");
        setSoundState((cur) => {
            if (cur !== id)
                return cur;
            saveSound(null);
            return null;
        });
    }, [setWorkspaceSound]);
    const soundElRef = useRef<HTMLAudioElement | null>(null);
    useEffect(() => {
        const el = soundElRef.current;
        if (!el)
            return;
        if (!soundSrc || !uploadStarted) {
            el.pause();
            el.removeAttribute("src");
            return;
        }
        el.src = soundSrc;
        el.loop = true;
        el.volume = 0.45;
        let disposed = false;
        const kick = () => {
            if (!disposed && !ambientSoundQuiet())
                void el.play().catch(() => { });
        };
        const releaseFocus = onAmbientFocusChange(() => {
            if (ambientSoundQuiet())
                el.pause();
            else
                kick();
        });
        (ambientSoundQuiet() ? Promise.resolve() : el.play()).catch(() => {
            if (disposed)
                return;
            window.addEventListener("pointerdown", kick, { once: true });
            window.addEventListener("keydown", kick, { once: true });
        });
        return () => {
            disposed = true;
            releaseFocus();
            window.removeEventListener("pointerdown", kick);
            window.removeEventListener("keydown", kick);
            el.pause();
            el.removeAttribute("src");
            el.load();
        };
    }, [soundSrc, uploadStarted]);
    const [opacity, setOpacityState] = useState(loadOpacity);
    const setOpacity = useCallback((n: number) => { let value = n; writeBothFaces(() => { value = saveOpacity(n); }); setOpacityState(value); touchLook(); }, [touchLook]);
    const [hero, setHeroState] = useState<string | null>(loadHero);
    const [hero2, setHero2State] = useState<string | null>(loadHero2);
    const [roles, setRolesState] = useState<SpaceRoles>(loadRoles);
    const setRole = useCallback((key: RoleKey, v: string | null) => {
        const next = sanitizeRoles({ ...roles, [key]: v });
        setRolesState(next);
        saveRoles(next);
        touchLook();
    }, [roles, touchLook]);
    const [radius, setRadiusState] = useState(loadRadius);
    const setRadius = useCallback((n: number) => { let value = n; writeBothFaces(() => { value = saveRadius(n); }); setRadiusState(value); touchLook(); }, [touchLook]);
    const [font, setFontState] = useState<SpaceFont>(loadFont);
    const setFont = useCallback((f: SpaceFont) => { setFontState(f); writeBothFaces(() => saveFont(f)); touchLook(); }, [touchLook]);
    const [fontSize, setFontSizeState] = useState(loadFontSize);
    const setFontSize = useCallback((value: number) => { let size = value; writeBothFaces(() => { size = saveFontSize(value); }); setFontSizeState(size); touchLook(); }, [touchLook]);
    const [weight, setWeightState] = useState<SpaceWeight>(loadWeight);
    const setWeight = useCallback((w: SpaceWeight) => { setWeightState(w); writeBothFaces(() => saveWeight(w)); touchLook(); }, [touchLook]);
    const [themeId, setThemeIdState] = useState<string>(loadThemeId);
    const [material, setMaterialState] = useState<ThemeMaterial | null>(loadMaterial);
    const [savedThemes, setSavedThemes] = useState<ThemeSpec[]>(loadThemes);
    const applyFace = useCallback((f: ThemeFace) => {
        setMaterialState(f.material);
        setHeroState(f.hero);
        setHero2State(f.hero2);
        setRolesState(f.roles);
        setWallState(f.wall);
        setWallImageState(f.wallImage);
        setOpacityState(f.opacity);
        setRadiusState(f.radius);
        setFontState(f.font);
        setFontSizeState(f.fontSize);
        setWeightState(f.weight);
        setThemeIdState(f.themeId);
        setLookTick(t => t + 1);
    }, []);
    applyFaceRef.current = applyFace;
    useEffect(() => {
        if (isPublicView())
            return;
        const repaint = () => {
            if (!loadOwnLook())
                applyFace(loadFace());
        };
        adoptGeneralLook(lookUser, repaint);
        const onShow = () => {
            if (document.visibilityState === "visible")
                adoptGeneralLook(lookUser, repaint, true);
        };
        document.addEventListener("visibilitychange", onShow);
        return () => document.removeEventListener("visibilitychange", onShow);
    }, [lookUser, applyFace]);
    useLayoutEffect(() => {
        if (faceRef.current === theme)
            return;
        freezeThemeTransitions();
        faceRef.current = theme;
        applyFace(loadFace());
    }, [theme, applyFace]);
    const settleFace = useCallback((f: ThemeFace): ThemeFace => {
        if (f.wall !== "custom")
            return f;
        const have = !!f.wallImage && (defaultWallImage(f.wallImage, false)
            || wallImages.some((i) => i.id === f.wallImage));
        return have ? f : { ...f, wall: "none", wallImage: null };
    }, [wallImages]);
    const saveThemeSpec = useCallback((spec: ThemeSpec) => setSavedThemes(prev => saveThemes([...prev, spec])), []);
    const onSaveTheme = useCallback((name: string) => {
        saveThemeSpec({ name, light: loadFace("light"), dark: loadFace("dark") });
    }, [saveThemeSpec]);
    const onRemoveTheme = useCallback((i: number) => {
        setSavedThemes((prev) => saveThemes(prev.filter((_, j) => j !== i)));
    }, []);
    const onApplyTheme = useCallback((t: ThemeSpec) => {
        freezeThemeTransitions();
        const light = { ...settleFace(t.light), baseTheme: t.name };
        const dark = { ...settleFace(t.dark), baseTheme: t.name };
        saveFace(light, "light");
        saveFace(dark, "dark");
        applyFace(theme === "dark" ? dark : light);
        touchLook();
    }, [applyFace, settleFace, theme, touchLook]);
    const applyPreset = useCallback((id: string) => {
        const t = THEME_PRESETS[id];
        if (!t)
            return;
        freezeThemeTransitions();
        const seed = t.hero === "#6d3ee0" ? null : t.hero;
        const auto = noRoles();
        writeBothFaces(() => {
            saveThemeId(id);
            saveHero(seed);
            saveHero2(t.hero2);
            saveRoles(auto);
        });
        setThemeIdState(id);
        setHeroState(seed);
        setHero2State(t.hero2);
        setRolesState(auto);
        touchLook();
    }, [touchLook]);
    const [compact, setCompactState] = useState(loadCompact);
    const [deckCompact, setDeckCompact] = useState(loadDeckCompact);
    const compactRef = useRef(compact);
    const dragHeaders = useRef(false);
    const sendHeaders = useCallback((on: boolean) => {
        markHeadersUnsent(true);
        savePreference(PANEL_HEADERS_KEY, !on).then(() => {
            if (loadCompact() === on)
                markHeadersUnsent(false);
        }, () => { });
    }, []);
    const setCompact = useCallback((on: boolean) => {
        compactRef.current = on;
        setCompactState(on);
        setDeckCompact(on);
        saveCompact(on);
        sendHeaders(on);
    }, [sendHeaders]);
    const viewer = controls.userId;
    useEffect(() => {
        if (isPublicView())
            return;
        const adopt = (e: Event) => {
            const seamless = !(e as CustomEvent<boolean>).detail;
            if (headersUnsent() || dragHeaders.current)
                return;
            setDeckCompact(seamless);
            if (compactRef.current === seamless)
                return;
            compactRef.current = seamless;
            setCompactState(seamless);
        };
        window.addEventListener(HEADERS_EVENT, adopt);
        if (headersUnsent())
            sendHeaders(loadCompact());
        else if (!headersRead.has(viewer)) {
            headersRead.add(viewer);
            freshPreferences(true).then((p) => {
                const show = p[PANEL_HEADERS_KEY];
                if (typeof show !== "boolean" || headersUnsent())
                    return;
                saveCompact(!show);
                window.dispatchEvent(new CustomEvent(HEADERS_EVENT, { detail: show }));
            }, () => { headersRead.delete(viewer); });
        }
        return () => window.removeEventListener(HEADERS_EVENT, adopt);
    }, [sendHeaders, viewer]);
    const navigationSpaces = useMemo(() => [...controls.spaces, ...(controls.pendingSpaces ?? [])], [controls.spaces, controls.pendingSpaces]);
    const spaceNavigation = useSpaceNavigation(controls.userId, navigationSpaces);
    const [mobileBp, setMobileBpState] = useState(() => isPublicView() ? MOBILE_BP_DEFAULT : loadMobileBp());
    const device = workspaceDevice();
    const deviceFloor = workspaceBreakpointFloor(device);
    const effectiveMobileBp = mobileBp;
    const mobileBpRef = useRef(effectiveMobileBp);
    mobileBpRef.current = effectiveMobileBp;
    const shellWRef = useRef(typeof window === "undefined" ? 0 : window.innerWidth);
    const [shellBucket, setShellBucket] = useState(() => readShellBucket(shellWRef.current, deviceFloor, effectiveMobileBp));
    useLayoutEffect(() => {
        const next = readShellBucket(shellWRef.current, deviceFloor, effectiveMobileBp);
        setShellBucket(prev => prev.measured === next.measured && prev.smallScreen === next.smallScreen && prev.belowBp === next.belowBp ? prev : next);
    }, [deviceFloor, effectiveMobileBp]);
    const preferredView = isPublicView() ? (publicLayout === "deck" ? "tabbed" : publicLayout)
        : spaceNavigation.spaceViews[controls.activeId] ?? spaceNavigation.defaultView ?? (!shellBucket.smallScreen && !shellBucket.belowBp ? DEFAULT_BOARD_VIEW : null);
    const [legacyMode, setLegacyMode] = useState<SpaceMode>(loadMode);
    const [mode, setModeState] = useState<SpaceMode>(() => preferredView === "tiled" || preferredView === "floating" ? preferredView : legacyMode);
    const modeRef = useRef<SpaceMode>(mode);
    const floatList = useMemo(() => floats ?? [], [floats]);
    useLayoutEffect(() => {
        publishSpacePreview(controls.userId, controls.activeId, { layout, floats, mode });
    }, [controls.userId, controls.activeId, layout, floats, mode]);
    const persistedArrangement = useRef(initialArrangement);
    const adoptedRef = useRef(0);
    useEffect(() => {
        if (isPublicView())
            return;
        const saved = persistedArrangement.current;
        if (layout === saved.layout && (seedOnlyRef.current || floats === saved.floats) && autoArrangeEnabled === saved.autoArrange)
            return;
        const adopted = adoptedRef.current;
        const timer = setTimeout(() => {
            if (adopted !== adoptedRef.current)
                return;
            saveLayout(layout);
            if (!seedOnlyRef.current)
                saveFloats(floats);
            saveAutoArrange(autoArrangeEnabled);
            persistedArrangement.current = { layout, floats: seedOnlyRef.current ? saved.floats : floats, autoArrange: autoArrangeEnabled };
            spaceSync.touch();
        }, 400);
        return () => clearTimeout(timer);
    }, [layout, floats, autoArrangeEnabled]);
    const seedArrangedFloats = useCallback(() => {
        const el = areaRef.current;
        if (!el || el.clientWidth <= 0 || el.clientHeight <= 0)
            return;
        const seeded = seedFloats(layoutRef.current, new Map(), el.clientWidth, el.clientHeight);
        seedOnlyRef.current = true;
        if (!setFloats((mobileRef.current ? arrangeWindows : arrangeAddedWindows)(seeded, el.clientWidth, el.clientHeight)))
            seedOnlyRef.current = false;
    }, [setFloats]);
    const setArrangementPolicy = useCallback((automatic: boolean) => {
        if (autoArrangeRef.current === automatic)
            return;
        autoArrangeRef.current = automatic;
        setAutoArrangeState(automatic);
        if (!isPublicView()) {
            adoptedRef.current++;
            const saved = persistedArrangement.current;
            saveLayout(layoutRef.current);
            if (!seedOnlyRef.current)
                saveFloats(floatsRef.current);
            saveAutoArrange(automatic);
            persistedArrangement.current = { layout: layoutRef.current, floats: seedOnlyRef.current ? saved.floats : floatsRef.current, autoArrange: automatic };
            spaceSync.touch();
        }
    }, []);
    const placeTiles = useCallback((next: LayoutNode | null, automatic: boolean) => {
        const ok = setLayout(next);
        if (ok)
            setArrangementPolicy(automatic);
        return ok;
    }, [setLayout, setArrangementPolicy]);
    const placeFloats = useCallback((next: FloatWin[], automatic?: boolean) => {
        const was = seedOnlyRef.current;
        seedOnlyRef.current = false;
        const ok = setFloats(next, automatic);
        if (!ok)
            seedOnlyRef.current = was;
        else if (automatic !== undefined)
            setArrangementPolicy(automatic);
        return ok;
    }, [setFloats, setArrangementPolicy]);
    useEffect(() => {
        if (floatsRef.current === null && modeRef.current === "floating")
            seedArrangedFloats();
    }, [seedArrangedFloats]);
    const bootedRef = useRef(false);
    useEffect(() => {
        let done = false;
        const clear = () => {
            if (done)
                return;
            done = true;
            bootedRef.current = true;
            rootRef.current?.classList.remove("tw-boot");
        };
        const r1 = requestAnimationFrame(() => requestAnimationFrame(clear));
        const t = setTimeout(clear, 400);
        return () => { cancelAnimationFrame(r1); clearTimeout(t); };
    }, []);
    const [drag, setDragState] = useState<Drag | null>(null);
    const dragRef = useRef<Drag | null>(null);
    const setDrag = useCallback((d: Drag | null) => {
        dragRef.current = d;
        setDragState(d);
    }, []);
    const [zone, setZoneState] = useState<Zone | null>(null);
    const zoneRef = useRef<Zone | null>(null);
    const setZone = useCallback((z: Zone | null) => {
        zoneRef.current = z;
        setZoneState(z);
    }, []);
    const [zoneMap, setZoneMapState] = useState<ZoneMapData | null>(null);
    const zoneMapRef = useRef<ZoneMapData | null>(null);
    const setZoneMap = useCallback((m: ZoneMapData | null) => {
        zoneMapRef.current = m;
        setZoneMapState(m);
    }, []);
    const [initialNavigation] = useState(() => readNavigation(controls.userId, controls.activeId));
    const [picker, setPicker] = useState(initialNavigation.picker);
    const [pickerWarm, setPickerWarm] = useState(initialNavigation.picker);
    const [coldPickerTab, setColdPickerTab] = useState<NonNullable<PickerProps["initialTab"]>>("browse");
    const [pickerMineRequest, setPickerMineRequest] = useState(0);
    const [pickerFor, setPickerFor] = useState<string | null>(initialNavigation.pickerFor);
    const [pquery, setPquery] = useState(initialNavigation.query);
    const [pcat, setPcat] = useState(initialNavigation.category);
    const drawerPage = useRef({ view: initialNavigation.drawer?.view ?? null, local_9dd409c651f8: initialNavigation.drawer?.local_9dd409c651f8 ?? "account" as Local_ccca0b6a0cc7 });
    const navigationSnapshot = useRef<NavigationSnapshot>(initialNavigation);
    const [drawerAccount, setDrawerAccount] = useState(!!accountView(initialNavigation.drawer?.view));
    const rememberDrawer = useCallback((view: MenuView, local_9dd409c651f8: Local_ccca0b6a0cc7) => {
        drawerPage.current = { view, local_9dd409c651f8 };
        setDrawerAccount(!!accountView(view));
        const snapshot = navigationSnapshot.current;
        if (snapshot.drawer) {
            navigationSnapshot.current = { ...snapshot, drawer: drawerPage.current };
            rememberNavigation(controls.userId, controls.activeId, navigationSnapshot.current);
        }
    }, [controls.userId, controls.activeId]);
    const [toolList, setToolList] = useState<ToolSummary[]>(tools);
    useEffect(() => subscribeTools(s => setToolList(s.tools)), []);
    useState(() => rememberRooms(local_e3c260f121aa));
    const [maxUid, setMaxUid] = useState<string | null>(null);
    const [peopleOpen, setPeopleOpen] = useState(initialNavigation.people);
    const [peek, setPeek] = useState<string | null>(null);
    useEffect(() => {
        if (!peek)
            return;
        const down = (e: PointerEvent) => {
            if (!(e.target as Element | null)?.closest?.(".tw-ps-people"))
                setPeek(null);
        };
        const key = (e: KeyboardEvent) => {
            if (e.key === "Escape")
                setPeek(null);
        };
        document.addEventListener("pointerdown", down, true);
        window.addEventListener("keydown", key);
        return () => { document.removeEventListener("pointerdown", down, true); window.removeEventListener("keydown", key); };
    }, [peek]);
    const [panelAppearance, setPanelAppearance] = useState<SettingsTarget | null>(null);
    const closePanelAppearance = useCallback(() => setPanelAppearance(null), []);
    const [assetsOpen, setAssetsOpen] = useState(!!initialNavigation.drawer);
    const [local_885ff65ec7d1, local_a9371eace3f7] = useState(["local_3e860f41a5ea", "local_e3c260f121aa", "support"].includes(initialNavigation.drawer?.view ?? ""));
    const [appearanceHost] = useState(() => createAppearanceHostStore(initialNavigation.drawer?.view === "appearance", initialNavigation.appearanceOnly ?? false));
    const requestedView = useSearchParams().get("view");
    const accountRoute = accountView(requestedView);
    const shownAccount = useRef<SpaceAccountView | null>(null);
    const initialAccountURL = useRef(true);
    const leaveAccount = useCallback((next: SpaceAccountView | null) => {
        if (shownAccount.current === "local_0c95c7ece1ce" && next !== "local_0c95c7ece1ce" && isDemoSignedIn())
            clearOnboardingCheckout(guestNetworkAccount());
        shownAccount.current = next;
    }, []);
    const closeAssets = useCallback(() => { leaveAccount(null); syncAccountURL(null, true); setAssetsOpen(false); }, [leaveAccount]);
    useEffect(() => {
        const open = (e: Event) => {
            const detail = (e as CustomEvent<{
                view?: string;
                fromURL?: boolean;
                workspaceOnly?: boolean;
                plans?: boolean;
                upgrade?: boolean;
            }>).detail;
            if (blockMenuView(detail?.view, menuGateReason(detail?.view))) {
                if (detail?.fromURL)
                    syncAccountURL(null, true);
                return;
            }
            const local_a0ea73150454 = detail?.view === "local_3e860f41a5ea" || detail?.view === "local_e3c260f121aa" || detail?.view === "support" ? detail.view : null;
            openNavigation(local_a0ea73150454 ? "local_31e06f7d89fe" : "menu", () => {
                const nextAccount = accountView(detail?.view);
                leaveAccount(nextAccount);
                if (!detail?.fromURL)
                    syncAccountURL(nextAccount, !nextAccount);
                appearanceHost.set(detail?.view === "appearance", detail?.view === "appearance" && detail?.workspaceOnly === true);
                local_a9371eace3f7(!!local_a0ea73150454);
                setAssetsOpen(true);
                const plans = detail?.plans && (detail.upgrade === true || isFreeAccount() || isDemoSignedIn() || isViewOnly()) &&
                    !(isDemoSignedIn() && unfinishedOnboarding(guestNetworkAccount()));
                window.dispatchEvent(new CustomEvent(MENU_VIEW, { detail: { ...detail, plans } }));
            });
        };
        const appearance = () => window.dispatchEvent(new CustomEvent("itsha-open-menu", { detail: { view: "appearance" } }));
        window.addEventListener("itsha-open-appearance", appearance);
        const panel = (e: Event) => {
            const outgoing = document.activeElement?.closest<HTMLElement>('.workspace-drawer-frame > .ms, .workspace-drawer-frame > .tw-picker');
            if (outgoing)
                handoffFocus(rootRef.current, outgoing);
            closeAssets();
            setMobileMenu(false);
            setPanelAppearance((e as CustomEvent<SettingsTarget>).detail);
        };
        window.addEventListener("itsha-open-menu", open);
        window.addEventListener(PANEL_APPEARANCE_EVENT, panel);
        const options = (e: Event) => {
            if (!(e as CustomEvent).detail)
                return;
            closeAssets();
            setPanelAppearance(null);
            setMobileMenu(false);
        };
        window.addEventListener(TOOL_OPTIONS_EVENT, options);
        return () => { window.removeEventListener("itsha-open-appearance", appearance); window.removeEventListener("itsha-open-menu", open); window.removeEventListener(PANEL_APPEARANCE_EVENT, panel); window.removeEventListener(TOOL_OPTIONS_EVENT, options); };
    }, [appearanceHost, closeAssets, leaveAccount]);
    useEffect(() => {
        if (isGuest() && !isDemoSignedIn())
            return;
        setAccountHost(true);
        const click = (e: MouseEvent) => {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
                return;
            const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
            if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download"))
                return;
            if (link.hasAttribute("data-account-checkout"))
                return;
            if (openAccountLink(link.href))
                e.preventDefault();
        };
        document.addEventListener("click", click, true);
        return () => { setAccountHost(false); document.removeEventListener("click", click, true); };
    }, []);
    useEffect(() => {
        const initial = initialAccountURL.current;
        initialAccountURL.current = false;
        if (accountRoute && shownAccount.current !== accountRoute)
            window.dispatchEvent(new CustomEvent("itsha-open-menu", { detail: { view: accountRoute, fromURL: true, plans: initial && accountRoute === "local_0c95c7ece1ce" } }));
        else if (!accountRoute && shownAccount.current) {
            leaveAccount(null);
            setAssetsOpen(false);
        }
    }, [accountRoute, leaveAccount]);
    useEffect(() => {
        if (requestedView === "support")
            window.dispatchEvent(new CustomEvent("itsha-open-menu", { detail: { view: "support", fromURL: true } }));
    }, [requestedView]);
    const [navbarHostStore] = useState(createElementHostStore);
    const [desktopNavbarPosition, setNavbarPositionState] = useState(loadNavbarPosition);
    const [initialNavbarHidden] = useState(() => loadNavbarHidden() && !initialNavigation.menu && !controls.sharedLayout && !accountRoute);
    const rootRef = useRef<HTMLDivElement | null>(null);
    useLayoutEffect(() => {
        const root = rootRef.current;
        if (root)
            return bindDrawerStyle(root);
    }, []);
    const navbarHidden = useRef(initialNavbarHidden);
    const navbarControls = useRef({ barHidden: initialNavbarHidden, reveal: initialNavbarHidden, reserveHidden: initialNavbarHidden });
    const navbarRevealRef = useRef<HTMLDivElement | null>(null);
    const navbarNoticeRef = useRef<HTMLDivElement | null>(null);
    const navbarNoticeTimer = useRef(0);
    const navbarSettleJobs = useRef<(() => void)[]>([]);
    const navbarFocusFrom = useRef<Element | null>(null);
    const navbarRoot = useCallback(() => rootRef.current, []);
    const syncNavbarControls = useCallback((atRest = false, part: "bar" | "reveal" | "both" = "both") => {
        const root = rootRef.current;
        const bar = root?.querySelector<HTMLElement>(":scope > .tw-workspace-navbar");
        const reveal = navbarRevealRef.current;
        const hidden = navbarHidden.current;
        const set = (el: HTMLElement, collapsed: boolean, inert: boolean) => {
            if (el.hasAttribute("data-navbar-hidden") !== collapsed)
                el.toggleAttribute("data-navbar-hidden", collapsed);
            if (el.inert !== inert)
                el.inert = inert;
            if (el.getAttribute("aria-hidden") !== String(inert))
                el.setAttribute("aria-hidden", String(inert));
        };
        const collapsed = hidden && (atRest || !navbarFlightPending(root));
        if (part !== "reveal") {
            navbarControls.current.barHidden = collapsed;
            if (bar)
                set(bar, collapsed, collapsed || root?.dataset.mobileMenu === "true");
        }
        if (part !== "bar") {
            navbarControls.current.reveal = hidden;
            if (reveal)
                set(reveal, hidden, !hidden);
        }
    }, []);
    const slideNavbar = useCallback((hidden: boolean, animate = true, restoreFocus = false) => {
        const root = rootRef.current;
        if (navbarHidden.current === hidden) {
            if (!animate)
                finishNavbarMotion(root);
            return;
        }
        const bar = root?.querySelector<HTMLElement>(":scope > .tw-workspace-navbar");
        const reveal = navbarRevealRef.current;
        const previousFocus = document.activeElement;
        navbarFocusFrom.current = restoreFocus && previousFocus && (hidden ? bar : reveal)?.contains(previousFocus)
            ? previousFocus : restoreFocus && previousFocus === document.body ? navbarFocusFrom.current : null;
        for (const cancel of navbarSettleJobs.current)
            cancel();
        navbarSettleJobs.current = [];
        navbarHidden.current = hidden;
        if (!root || !bar || !reveal) {
            saveNavbarHidden(hidden);
            return;
        }
        const moving = animate && !root.classList.contains("tw-boot");
        const modernBoard = !root.classList.contains("tw-mobile") && CSS.supports("opacity", "sign(1px)");
        let startFrame = 0;
        const cancelStart = () => { cancelAnimationFrame(startFrame); startFrame = 0; };
        navbarSettleJobs.current = [cancelStart];
        const start = () => {
            if (!modernBoard) {
                bar.setAttribute("data-navbar-transitioning", "");
                reveal.setAttribute("data-navbar-transitioning", "");
                syncNavbarControls();
                return;
            }
            syncNavbarControls(false, "reveal");
            if (!hidden)
                startFrame = requestAnimationFrame(() => {
                    startFrame = 0;
                    if (navbarHidden.current === hidden && navbarFlightPending(root))
                        syncNavbarControls(false, "bar");
                });
        };
        const prepareEnd = hidden && modernBoard ? () => syncNavbarControls(true, "bar") : undefined;
        const finish = () => {
            cancelStart();
            if (bar.hasAttribute("data-navbar-transitioning"))
                bar.removeAttribute("data-navbar-transitioning");
            if (reveal.hasAttribute("data-navbar-transitioning"))
                reveal.removeAttribute("data-navbar-transitioning");
            syncNavbarControls(true);
            const current = () => navbarHidden.current === hidden && !navbarFlightPending(root);
            const jobs: (() => void)[] = [];
            if (navbarFocusFrom.current)
                jobs.push(afterBoardMotion(root, () => {
                    if (!current())
                        return;
                    const from = navbarFocusFrom.current;
                    navbarFocusFrom.current = null;
                    if (from && (document.activeElement === document.body || document.activeElement === from)) {
                        (hidden ? reveal.querySelector<HTMLButtonElement>(".workspace-navbar-reveal")
                            : bar.querySelector<HTMLButtonElement>(".workspace-navbar-hide"))?.focus({ preventScroll: true });
                    }
                }, -10));
            if (navbarControls.current.reserveHidden !== hidden)
                jobs.push(afterBoardMotion(root, () => {
                    if (!current())
                        return;
                    navbarControls.current.reserveHidden = hidden;
                    bar.toggleAttribute("data-navbar-reserve-hidden", hidden);
                }, -8));
            if (hidden || navbarNoticeRef.current && !navbarNoticeRef.current.hidden)
                jobs.push(afterBoardMotion(root, () => {
                    if (navbarHidden.current !== hidden || navbarFlightPending(root))
                        return;
                    const notice = navbarNoticeRef.current;
                    window.clearTimeout(navbarNoticeTimer.current);
                    if (notice) {
                        if (notice.hidden === hidden)
                            notice.hidden = !hidden;
                        if (hidden)
                            navbarNoticeTimer.current = window.setTimeout(() => { notice.hidden = true; }, 3400);
                    }
                }, -7));
            navbarSettleJobs.current = jobs;
        };
        setNavbarExtent(root, hidden, moving, finish, start, prepareEnd);
        saveNavbarHidden(hidden);
    }, [syncNavbarControls]);
    useLayoutEffect(() => {
        const root = rootRef.current;
        if (!root || navbarFlightPending(root) || boardSettling(root))
            return;
        setNavbarExtent(root, navbarHidden.current, false);
        syncNavbarControls(true);
    });
    useEffect(() => {
        saveNavbarHidden(navbarHidden.current);
        const root = rootRef.current;
        const media = matchMedia("(prefers-reduced-motion: reduce)");
        const finish = () => finishNavbarMotion(root);
        const reduce = () => {
            if (media.matches)
                finish();
        };
        const coarse = matchMedia("(any-pointer:coarse)");
        const pointerGeometry = () => {
            if (!root || !navbarGeometryChanged(root))
                return;
            finish();
            setNavbarExtent(root, navbarHidden.current, false);
        };
        const input = new MutationObserver(pointerGeometry);
        input.observe(document.documentElement, { attributes: true, attributeFilter: ["data-ws-touch"] });
        coarse.addEventListener("change", pointerGeometry);
        media.addEventListener("change", reduce);
        window.addEventListener("resize", finish);
        window.visualViewport?.addEventListener("resize", finish);
        return () => {
            input.disconnect();
            coarse.removeEventListener("change", pointerGeometry);
            media.removeEventListener("change", reduce);
            window.removeEventListener("resize", finish);
            window.visualViewport?.removeEventListener("resize", finish);
            for (const cancel of navbarSettleJobs.current)
                cancel();
            navbarSettleJobs.current = [];
            if (root) {
                disposeNavbarExtent(root);
                disposeNavbarProjection(root);
            }
            saveNavbarHidden(navbarHidden.current);
            window.clearTimeout(navbarNoticeTimer.current);
        };
    }, []);
    useSpaceDragHover({ activeId: controls.activeId, spaceIds: spaceNavigation.spaces.map(space => space.id), onSwitch: controls.onSwitch,
        get disabled() { return navbarHidden.current || !!controls.busy; } });
    const [mobileTidState, setMobileTidState] = useState<string | null>(() => controls.mobileSelection);
    const rememberMobileTab = controls.rememberMobileTab;
    const setMobileTid = useCallback((tid: string) => {
        setMobileTidState(tid);
        rememberMobileTab(tid);
    }, [rememberMobileTab]);
    const [mobileMenu, setMobileMenu] = useState(initialNavigation.menu || !!controls.sharedLayout);
    const [mobileOrder, setMobileOrder] = useState<string[]>(loadMobileOrder);
    const [mobileArea, setMobileArea] = useState({ w: 0, h: 0, extent: 0, position: undefined as string | undefined });
    const smallScreen = shellBucket.smallScreen;
    const belowLayoutBreakpoint = shellBucket.belowBp;
    const desktopWidth = shellBucket.measured && !smallScreen && !belowLayoutBreakpoint;
    const fullAppTabbed = preferredView === "tabbed" || (preferredView === "deck" && spaceNavigation.defaultView === "tabbed");
    const shellMobile = smallScreen || fullAppTabbed || belowLayoutBreakpoint;
    const bootPhase = useSyncExternalStore(subscribeBoot, bootSnapshot, bootServerSnapshot).phase;
    const boardPainted = bootPhase !== "loading";
    const bootLayout = fullAppTabbed ? "tabbed" : "auto";
    const deck = preferredView === "deck" && desktopWidth && !shellMobile;
    const mobile = shellMobile || deck;
    useEffect(() => { setSpaceChromeHint(deck ? deckCompact : compact); }, [deck, deckCompact, compact]);
    const navbarPosition: NavbarPosition = shellMobile ? "top" : desktopNavbarPosition;
    useLayoutEffect(() => {
        const root = rootRef.current;
        finishNavbarMotion(root);
        if (root)
            setNavbarExtent(root, navbarHidden.current, false);
    }, [navbarPosition, shellMobile]);
    useLayoutEffect(() => {
        document.documentElement.dataset.spaceApp = "1";
        return () => { delete document.documentElement.dataset.spaceApp; };
    }, []);
    useLayoutEffect(() => {
        if (shellMobile)
            document.documentElement.dataset.spacePhone = "1";
        else
            delete document.documentElement.dataset.spacePhone;
        document.documentElement.dataset.spaceNavbarPosition = navbarPosition;
        document.documentElement.dataset.spaceSidebar = navbarPosition === "right" ? "right" : "left";
        try {
            localStorage.setItem(SPACE_LAYOUT_HINT_KEY, bootLayout);
        }
        catch { }
    }, [shellMobile, bootLayout, navbarPosition]);
    const sidebarSide = navbarPosition === "right" ? "right" : "left";
    const setNavbarPosition = useCallback((position: NavbarPosition) => {
        if (shellMobile || position === desktopNavbarPosition)
            return;
        openNavigation(null, () => { slideNavbar(false, false); setNavbarPositionState(position); saveNavbarPosition(position); });
    }, [shellMobile, desktopNavbarPosition, slideNavbar]);
    const deckRef = useRef(deck);
    deckRef.current = deck;
    const deckCompactRef = useRef(deckCompact);
    deckCompactRef.current = deckCompact;
    const deckDropApi = useRef<DeckDropApi | null>(null);
    mobileRef.current = mobile;
    useLayoutEffect(() => {
        const snapshot = { picker, pickerFor, query: pquery, category: pcat, menu: mobileMenu, people: peopleOpen, drawer: assetsOpen ? drawerPage.current : null, appearanceOnly: appearanceHost.get().only };
        navigationSnapshot.current = snapshot;
        rememberNavigation(controls.userId, controls.activeId, snapshot);
    }, [controls.userId, controls.activeId, picker, pickerFor, pquery, pcat, mobileMenu, peopleOpen, assetsOpen, appearanceHost]);
    useEffect(() => {
        const select = (e: Event) => {
            const section = (e as CustomEvent<NavigationSection>).detail;
            const outgoing = document.activeElement?.closest<HTMLElement>('.workspace-drawer-frame > .ms, .workspace-drawer-frame > .tw-picker, [data-space-menu-layer]');
            if (outgoing && !((section === "menu" || section === "local_31e06f7d89fe") && outgoing.matches(".assets-panel")) &&
                !(section === "add" && outgoing.matches(".tw-picker")) &&
                !(section === "spaces" && outgoing.hasAttribute("data-space-menu-layer")))
                handoffFocus(rootRef.current, outgoing);
            if (navbarHidden.current && section !== null && !(section === "add" && deck))
                slideNavbar(false);
            if (section !== "add") {
                setPicker(false);
                setPickerFor(null);
            }
            if (section !== "menu" && section !== "local_31e06f7d89fe")
                closeAssets();
            setPanelAppearance(null);
            setMobileMenu(shellMobile && (section === "spaces" || section === "account"));
            setPeopleOpen(false);
            setPeek(null);
        };
        window.addEventListener(NAVIGATION_CHANGED, select);
        return () => window.removeEventListener(NAVIGATION_CHANGED, select);
    }, [shellMobile, deck, closeAssets, slideNavbar]);
    useBack(shellMobile && mobileMenu, () => openNavigation(null, () => setMobileMenu(false)), BACK_LAYER.shell);
    useBack(shellMobile && peopleOpen, () => {
        if (peek)
            setPeek(null);
        else
            setPeopleOpen(false);
    }, BACK_LAYER.shell);
    useBack(shellMobile && assetsOpen && !accountRoute, closeAssets, BACK_LAYER.shell);
    useBack(shellMobile && picker, () => openNavigation(null), BACK_LAYER.shell);
    useBack(shellMobile && !!panelAppearance, closePanelAppearance, BACK_LAYER.shell);
    useLayoutEffect(() => {
        const el = areaRef.current;
        if (!mobile || !el)
            return;
        let measured: {
            w: number;
            h: number;
            extent: number;
            position: string | undefined;
        } | undefined;
        const read = () => {
            if (navbarFlightPending(rootRef.current))
                return;
            const { w, h, extent, position } = navbarRestingArea(rootRef.current, el);
            if (measured?.w === w && measured.h === h && measured.extent === extent && measured.position === position)
                return;
            measured = { w, h, extent, position };
            setMobileArea(previous => {
                const sameHorizontalEdge = position === previous.position && (position === "top" || position === "bottom");
                const navbarChange = sameHorizontalEdge && Number.isFinite(previous.extent) && Number.isFinite(extent) ? previous.extent - extent : 0;
                const heldHeight = previous.h + navbarChange;
                if (previous.w === w && h < heldHeight && (rootRef.current?.hasAttribute("data-keyboard") || keyboardShrink(heldHeight - h))) {
                    return navbarChange ? { w, h: heldHeight, extent, position } : previous;
                }
                return previous.w === w && previous.h === h && previous.extent === extent && previous.position === position ? previous : { w, h, extent, position };
            });
        };
        const keyboardShrink = (dh: number) => {
            const field = document.activeElement;
            return dh > 150 && matchMedia("(pointer: coarse)").matches && field instanceof HTMLElement && !!rootRef.current?.contains(field)
                && (field.isContentEditable || field instanceof HTMLTextAreaElement || (field instanceof HTMLInputElement && !["button", "checkbox", "radio", "range", "color", "file", "submit", "reset", "image"].includes(field.type)));
        };
        let raf = 0;
        let cancelDeferred = () => { };
        const schedule = () => {
            if (raf || navbarFlightPending(rootRef.current))
                return;
            raf = requestAnimationFrame(() => {
                raf = 0;
                cancelDeferred();
                cancelDeferred = afterBoardMotion(rootRef.current, read, -3);
            });
        };
        const observer = new ResizeObserver(() => {
            if (boardSettling(rootRef.current)) {
                cancelDeferred();
                read();
            }
            else
                schedule();
        });
        boardObserverPriority(observer, -3, true);
        observer.observe(el);
        read();
        return () => { cancelDeferred(); cancelAnimationFrame(raf); observer.disconnect(); };
    }, [mobile, peopleOpen, navbarPosition]);
    useLayoutEffect(() => {
        const root = rootRef.current;
        if (!root || !mobile)
            return;
        setNavbarProjectionBase(root, mobileArea.position === navbarPosition ? mobileArea.extent : undefined);
    }, [mobile, mobileArea.extent, mobileArea.position, navbarPosition]);
    useEffect(() => {
        const root = rootRef.current;
        const uploads = wallImages.filter(image => /image\/(gif|png|apng|webp|avif|svg\+xml|heif|heic)/i.test(image.blob.type));
        if (!root || !uploads.length)
            return;
        let dead = false, dispose: (() => void) | undefined;
        void import("./scene-fields/uploaded-wall.ts").then(({ watchUploadedWallpapers }) => {
            if (!dead)
                dispose = watchUploadedWallpapers(root, uploads);
        }).catch(() => { });
        return () => { dead = true; dispose?.(); };
    }, [wallImages]);
    useLayoutEffect(() => {
        const shell = rootRef.current;
        if (!shellMobile || isPublicView() || !shell)
            return;
        const selector = ":scope > :is(.tw-people-strip,.tw-offline-header,.tw-guest-banner)";
        const sync = () => {
            const height = Array.from(shell.querySelectorAll<HTMLElement>(selector))
                .reduce((sum, row) => sum + row.getBoundingClientRect().height, 0);
            const value = `${height}px`;
            if (shell.style.getPropertyValue("--tw-message-clear") !== value)
                shell.style.setProperty("--tw-message-clear", value);
        };
        const resize = new ResizeObserver(sync);
        const watch = () => {
            resize.disconnect();
            for (const row of shell.querySelectorAll<HTMLElement>(selector))
                resize.observe(row);
            sync();
        };
        const children = new MutationObserver(watch);
        children.observe(shell, { childList: true });
        watch();
        return () => { resize.disconnect(); children.disconnect(); shell.style.removeProperty("--tw-message-clear"); };
    }, [shellMobile]);
    useBrowserChrome(rootRef, theme);
    usePhoneViewport(rootRef, shellMobile || device === "phone");
    const boardFrontUid = useRef<string | null>(null);
    const analyticsFrontUid = useRef<string | null>(null);
    const boardWasMobile = useRef(mobile);
    useEffect(() => {
        const root = rootRef.current;
        if (!root)
            return;
        const mark = (event: Event) => {
            const target = event.target instanceof Element ? event.target : null;
            const element = target?.closest<HTMLElement>("[data-tw-uid]");
            const uid = element?.dataset.twUid;
            if (uid && element) {
                if (!mobile)
                    boardFrontUid.current = uid;
                analyticsFrontUid.current = uid;
                const activeTid = element.dataset.twActiveTid;
                const clickedTid = target?.closest<HTMLElement>("[data-tw-tab-tid]")?.dataset.twTabTid;
                if (clickedTid && clickedTid !== activeTid)
                    return;
                const tabs = [...flattenTabs(layoutRef.current), ...(floatsRef.current ?? []).flatMap(f => f.tabs)];
                const tab = tabs.find(t => t.tid === activeTid);
                if (tab)
                    trackAppOpen(tab.w);
            }
        };
        root.addEventListener("pointerdown", mark, true);
        root.addEventListener("focusin", mark, true);
        return () => { root.removeEventListener("pointerdown", mark, true); root.removeEventListener("focusin", mark, true); };
    }, [mobile]);
    useLayoutEffect(() => {
        const was = boardWasMobile.current;
        boardWasMobile.current = mobile;
        if (was || !mobile)
            return;
        const panels: Panel[] = modeRef.current === "floating" ? floatsRef.current ?? [] : layoutPanels(layoutRef.current);
        const shownTid = (p: Panel | undefined) => p?.tabs[Math.min(Math.max(p.active, 0), p.tabs.length - 1)]?.tid ?? null;
        const front = shownTid(panels.find(p => p.uid === boardFrontUid.current))
            ?? shownTid(panels.find(p => p.tabs.some(t => t.tid === mobileTidState)));
        if (front && front !== mobileTidState)
            setMobileTid(front);
    }, [mobile]);
    const swipeHost = useRef<SwipeHost | null>(null);
    swipeHost.current = {
        busy: () => !!dragRef.current || document.body.matches(".tw-dragging,.tw-resizing,.workspace-space-dragging"),
        commit: (kind, open) => {
            if (kind === "menu") {
                openNavigation(null, () => {
                    if (open) {
                        window.dispatchEvent(new CustomEvent(TOOL_OPTIONS_EVENT, { detail: null }));
                        setPanelAppearance(null);
                    }
                    setMobileMenu(open);
                });
            }
            else if (kind === "local_31e06f7d89fe" && open) {
                window.dispatchEvent(new CustomEvent("itsha-open-menu", { detail: { view: local_9c67b2d6160f() ? "support" : local_4ceb3d02289e() } }));
            }
            else if (open) {
                return;
            }
            else if (kind === "local_31e06f7d89fe" || kind === "assets")
                closeAssets();
            else if (kind === "panel")
                closePanelAppearance();
            else if (kind === "options")
                window.dispatchEvent(new CustomEvent(TOOL_OPTIONS_EVENT, { detail: null }));
            else
                openNavigation(null);
        },
    };
    useSwipeNav(shellMobile && !isPublicView(), rootRef, swipeHost);
    usePrefetch(!isPublicView() && boardPainted, controls.userId);
    const chipRef = useRef<HTMLDivElement | null>(null);
    const chipLabelRef = useRef<HTMLElement | null>(null);
    const posRef = useRef({ x: 0, y: 0 });
    const pendingRing = useRef<HoldRing | null>(null);
    useEffect(() => () => { pendingRing.current?.cancel(); }, []);
    const pendingRef = useRef<{
        payload: Drag;
        x: number;
        y: number;
    } | null>(null);
    const warmKeys = useMemo(() => JSON.stringify([...new Set([...flattenTabs(layout), ...floatList.flatMap(win => win.tabs)].map(tab => tab.w))]), [layout, floatList]);
    useEffect(() => {
        if (bootPhase !== "done" || isPublicView() || !window.requestIdleCallback)
            return;
        const connection = (navigator as Navigator & {
            connection?: {
                saveData?: boolean;
                effectiveType?: string;
            };
        }).connection;
        const codeAllowed = () => navigator.onLine !== false && !connection?.saveData && !/^(slow-)?2g$/.test(connection?.effectiveType ?? "");
        const namespace = currentNamespace(), actor = controls.userId;
        const jobs: (() => Promise<unknown>)[] = [
            () => codeAllowed() ? prepareAppearance() : Promise.resolve(),
            () => codeAllowed() ? Picker.preloadEarly() : Promise.resolve(),
            ...(JSON.parse(warmKeys) as string[]).filter(hasBody).map(key => () => {
                const creating = !!createTarget(key), legacy = LEGACY_KEYS[baseKey(key)], home = !!legacy;
                const id = instanceOf(key), kind = legacy?.kind;
                const ref = toolOf(key) ?? legacyRef(baseKey(key));
                const tool = id ? id : knownTools().find(t => t.kind === kind && ref === `preset:${t.preset}`)?.id;
                if (tool && kind && isDocKind(kind))
                    warmDocCopy(namespace, tool, kind);
                return Promise.all([codeAllowed() ? preloadWidgetBodies(creating || readyBody(key) ? [] : [key], home, true) : undefined,
                    !creating && tool && kind && !isGuest() ? kind === "timer" || kind === "tracker"
                        ? warmToolCopy(actor, kind, tool, ref) : warmListCopy(actor, kind, tool, ref) : undefined,
                    codeAllowed() && creating ? loadFamilyHome().catch(() => { }) : undefined,
                    codeAllowed() && ["root", "mine", "local_eea82f53ecae", "local_e3c260f121aa"].includes(navTarget(key) ?? "") ? local_53da257d2a71().catch(() => { }) : undefined]);
            })
        ];
        let idle = 0, running = false, stopped = false;
        const resume = () => schedule();
        const schedule = () => {
            if (stopped || running || idle || !jobs.length || document.hidden)
                return;
            idle = window.requestIdleCallback(() => {
                idle = 0;
                if (stopped || document.hidden || dragRef.current || pendingRef.current ||
                    rootRef.current?.querySelector('.workspace-drawer-frame:is([data-sliding],[data-open="true"])'))
                    return;
                const job = jobs.shift();
                if (!job)
                    return;
                running = true;
                void job().catch(() => { }).finally(() => { running = false; schedule(); });
            });
        };
        const visible = () => {
            if (document.hidden && idle) {
                window.cancelIdleCallback(idle);
                idle = 0;
            }
            else
                schedule();
        };
        document.addEventListener("visibilitychange", visible);
        window.addEventListener("online", schedule);
        window.addEventListener("pointerup", resume, { passive: true });
        window.addEventListener(NAVIGATION_CHANGED, resume);
        const root = rootRef.current;
        root?.addEventListener("itsha-drawer-settled", resume);
        schedule();
        return () => {
            stopped = true;
            if (idle)
                window.cancelIdleCallback(idle);
            document.removeEventListener("visibilitychange", visible);
            window.removeEventListener("online", schedule);
            window.removeEventListener("pointerup", resume);
            window.removeEventListener(NAVIGATION_CHANGED, resume);
            root?.removeEventListener("itsha-drawer-settled", resume);
        };
    }, [bootPhase, warmKeys]);
    const homeRef = useRef<{
        l: number;
        r: number;
        t: number;
        b: number;
        el: Element;
    } | null>(null);
    const atHome = useCallback((d: Drag, x: number, y: number) => {
        const h = homeRef.current;
        return !!h && !d.incoming && x >= h.l && x <= h.r && y >= h.t && y <= h.b;
    }, []);
    const chipTouchRef = useRef(false);
    const tiledStripRef = useRef<HTMLElement | null>(null);
    const tiledRaf = useRef(0);
    const noopMemo = useRef<{
        tid: string;
        layout: LayoutNode | null;
        d: Drag;
        group: HTMLElement | null;
        key: string;
        noops: (boolean | null)[];
    } | null>(null);
    const didDragRef = useRef(false);
    const clearDidDrag = useCallback(() => {
        pendingRing.current?.cancel();
        pendingRing.current = null;
        document.body.classList.remove("tw-dragging");
        spaceSync.resume();
        setTimeout(() => { didDragRef.current = false; }, 0);
    }, []);
    useEffect(() => {
        const el = rootRef.current;
        if (!el)
            return;
        const measure = (entries?: ResizeObserverEntry[]) => {
            const boxWidth = entries?.[0]?.borderBoxSize?.[0]?.inlineSize ?? entries?.[0]?.contentRect?.width;
            const width = Math.floor(boxWidth ?? el.getBoundingClientRect().width);
            if (width === shellWRef.current)
                return;
            shellWRef.current = width;
            const next = readShellBucket(width, deviceFloor, mobileBpRef.current);
            setShellBucket(prev => prev.measured === next.measured && prev.smallScreen === next.smallScreen && prev.belowBp === next.belowBp ? prev : next);
        };
        const ro = new ResizeObserver(entries => measure(entries));
        ro.observe(el, { box: "border-box" });
        queueMicrotask(() => measure());
        return () => ro.disconnect();
    }, [deviceFloor]);
    const closePanel = useCallback((id: string) => {
        stopClosedBackgroundMusic(flattenTabs(findByUid(layoutRef.current, id)));
        setLayout(removeByUid(layoutRef.current, id));
    }, [setLayout]);
    const closeTab = useCallback((panelUid: string, tid: string) => {
        stopClosedBackgroundMusic(flattenTabs(findByUid(layoutRef.current, panelUid)).filter(tab => tab.tid === tid));
        setLayout(removeTab(layoutRef.current, panelUid, tid));
    }, [setLayout]);
    const activateTab = useCallback((panelUid: string, idx: number) => setLayout(setActiveTab(layoutRef.current, panelUid, idx)), [setLayout]);
    const resizePair = useCallback((splitUid: string, i: number, a: number, b: number) => placeTiles(setSizes(layoutRef.current, splitUid, i, a, b), false), [placeTiles]);
    const toggleMax = useCallback((id: string) => setMaxUid((cur) => (cur === id ? null : id)), []);
    const switchMode = useCallback((next: SpaceMode, persist = true) => {
        setMaxUid(null);
        if (next === "floating" && floatsRef.current === null)
            seedArrangedFloats();
        modeRef.current = next;
        setModeState(next);
        if (persist) {
            saveMode(next);
            setLegacyMode(next);
            spaceNavigation.setSpaceView(controls.activeId, next);
            spaceSync.touch();
        }
    }, [seedArrangedFloats, spaceNavigation.setSpaceView, controls.activeId]);
    useLayoutEffect(() => {
        setMaxUid(null);
        const next = preferredView === "tabbed" || preferredView === "deck" ? modeRef.current : preferredView ?? loadMode();
        if (next !== modeRef.current)
            switchMode(next, false);
    }, [preferredView, switchMode]);
    const adoptInPlace = (fresh: Space): boolean => {
        if (isPublicView() || fresh.id !== controls.activeId || currentNamespace() !== spaceNamespace(controls.userId, fresh.id))
            return false;
        adoptedRef.current++;
        const next = savedArrangement((fresh.access ?? "owner") === "owner", fresh);
        const wasLayout = layoutRef.current, wasFloats = floatsRef.current;
        const nextLayout = sameJson(next.layout, wasLayout) ? wasLayout : next.layout;
        const keepSeed = seedOnlyRef.current && loadFloats() === null && !!wasFloats
            && samePanelIds(layoutPanels(wasLayout), layoutPanels(nextLayout));
        const nextFloats = keepSeed || sameJson(next.floats, wasFloats) ? wasFloats : next.floats;
        seedOnlyRef.current = keepSeed;
        persistedArrangement.current = { layout: nextLayout, floats: keepSeed ? next.floats : nextFloats, autoArrange: next.autoArrange };
        autoArrangeRef.current = next.autoArrange;
        setAutoArrangeState(next.autoArrange);
        if (nextLayout !== wasLayout) {
            layoutRef.current = nextLayout;
            setLayoutState(nextLayout);
        }
        if (nextFloats !== wasFloats) {
            floatsRef.current = nextFloats;
            setFloatsState(nextFloats);
        }
        const savedMode = loadMode();
        setLegacyMode(savedMode);
        const nextMode = preferredView === "tiled" || preferredView === "floating" ? preferredView : savedMode;
        if (nextMode !== modeRef.current)
            switchMode(nextMode, false);
        else if (floatsRef.current === null && nextMode === "floating")
            seedArrangedFloats();
        const order = loadMobileOrder();
        setMobileOrder(current => sameJson(current, order) ? current : order);
        applyFace(loadFace());
        setLookTick(tick => tick + 1);
        window.dispatchEvent(new CustomEvent(WIDGET_EVENT));
        return true;
    };
    const adoptInPlaceRef = useRef(adoptInPlace);
    adoptInPlaceRef.current = adoptInPlace;
    useEffect(() => isPublicView() ? undefined : spaceSync.onBoard(fresh => adoptInPlaceRef.current(fresh)), []);
    const cur = useCallback(() => floatsRef.current ?? [], []);
    const floatFocus = useCallback((uid: string) => setFloats(focusFloat(cur(), uid)), [cur, setFloats]);
    const floatRect = useCallback((uid: string, r: Rect) => placeFloats(setRect(cur(), uid, r), false), [cur, placeFloats]);
    const floatClose = useCallback((uid: string) => {
        const windows = cur();
        stopClosedBackgroundMusic(windows.find(window => window.uid === uid)?.tabs ?? []);
        setFloats(closeFloat(windows, uid));
    }, [cur, setFloats]);
    const floatCloseTab = useCallback((panelUid: string, tid: string) => {
        const windows = cur();
        stopClosedBackgroundMusic(windows.find(window => window.uid === panelUid)?.tabs.filter(tab => tab.tid === tid) ?? []);
        setFloats(mapFloat(windows, panelUid, (f) => removeTab(f, panelUid, tid)));
    }, [cur, setFloats]);
    const floatMoveTab = useCallback((fromUid: string, tid: string, toUid: string, index: number) => setFloats(moveTab(cur(), fromUid, tid, toUid, index)), [cur, setFloats]);
    const floatTearTab = useCallback((fromUid: string, tid: string, x: number, y: number, w: number, h: number) => {
        const el = areaRef.current;
        placeFloats(tearTab(cur(), fromUid, tid, { x, y, w, h }, el?.clientWidth ?? 0, el?.clientHeight ?? 0), false);
    }, [cur, placeFloats]);
    const floatActivate = useCallback((panelUid: string, idx: number) => setFloats(mapFloat(cur(), panelUid, (f) => setActiveTab(f, panelUid, idx))), [cur, setFloats]);
    const handoffPanelTab = useCallback((panelUid: string, tid: string) => {
        const panel = rootRef.current?.querySelector<HTMLElement>(`.tw-panel[data-tw-uid="${CSS.escape(panelUid)}"]`);
        const tab = panel?.querySelector<HTMLElement>(`[data-tw-tab-tid="${CSS.escape(tid)}"]`);
        handoffFocus(tab, panel);
    }, []);
    const floatActivateFromTab = useCallback((panelUid: string, idx: number) => {
        if (didDragRef.current)
            return;
        const win = cur().find(win => win.uid === panelUid);
        const tab = win?.tabs[idx];
        if (!tab || win?.active === idx)
            return;
        handoffPanelTab(panelUid, tab.tid);
        floatActivate(panelUid, idx);
    }, [cur, floatActivate, handoffPanelTab]);
    const markDragged = useCallback(() => {
        didDragRef.current = true;
        spaceSync.pause();
        if (document.activeElement instanceof HTMLElement)
            document.activeElement.blur();
    }, []);
    const activateFromTab = useCallback((panelUid: string, idx: number) => {
        if (didDragRef.current)
            return;
        const panel = findByUid(layoutRef.current, panelUid);
        const tab = panel && isPanel(panel) ? panel.tabs[idx] : undefined;
        if (!tab || !panel || !isPanel(panel) || panel.active === idx)
            return;
        handoffPanelTab(panelUid, tab.tid);
        activateTab(panelUid, idx);
    }, [activateTab, handoffPanelTab]);
    const pickerVisited = useRef(pickerWarm);
    pickerVisited.current = pickerWarm;
    const prewarmTimer = useRef(0);
    useEffect(() => () => window.clearTimeout(prewarmTimer.current), []);
    const preparePicker = useCallback(() => {
        if (!boardOwner)
            return;
        void Picker.preload();
        if (!pickerVisited.current || shellMobile)
            return;
        window.clearTimeout(prewarmTimer.current);
        prewarmDrawer("picker", true);
    }, [boardOwner, shellMobile]);
    const releasePickerPrewarm = useCallback(() => {
        if (shellMobile || !pickerVisited.current)
            return;
        window.clearTimeout(prewarmTimer.current);
        prewarmTimer.current = window.setTimeout(() => prewarmDrawer("picker", false), 300);
    }, [shellMobile]);
    const openPicker = useCallback((forUid: string | null = null, mine = false) => {
        if (!boardOwner) {
            showCapacityNotice("Only the owner can add apps to this space.");
            return;
        }
        openNavigation("add", () => {
            setPickerFor(forUid);
            setPquery("");
            setPickerWarm(true);
            setPicker(true);
            if (mine) {
                setPcat("All");
                setColdPickerTab("mine");
                setPickerMineRequest(n => n + 1);
            }
        });
    }, [boardOwner, showCapacityNotice]);
    useEffect(() => {
        const open = (event: Event) => openPicker(null, (event as CustomEvent<{
            tab?: string;
        }>).detail?.tab === "mine");
        window.addEventListener("itsha-open-widget-picker", open);
        return () => window.removeEventListener("itsha-open-widget-picker", open);
    }, [openPicker]);
    const closePicker = useCallback(() => { setPicker(false); setPickerFor(null); }, []);
    const leaveSeamless = useCallback(() => {
        if (!compactRef.current || dragHeaders.current)
            return;
        dragHeaders.current = true;
        compactRef.current = false;
        setCompactState(false);
        const done = () => {
            window.removeEventListener("pointerup", done, true);
            window.removeEventListener("pointercancel", done, true);
            requestAnimationFrame(() => { dragHeaders.current = false; const saved = loadCompact(); compactRef.current = saved; setCompactState(saved); });
        };
        window.addEventListener("pointerup", done, true);
        window.addEventListener("pointercancel", done, true);
    }, []);
    const floatDropWidget = useCallback((widget: string, to: {
        uid: string;
        index: number;
    } | {
        x: number;
        y: number;
    }) => {
        const el = areaRef.current, carry = getPanelSpaceDrag(controls.userId), incoming = dragRef.current?.incoming;
        if (incoming && carry) {
            if (!boardOwner || isViewOnly() || incoming.tabs.some(tab => widgetGate(tab.w)) || !canPlacePanelRef.current(carry))
                return false;
            let windows = cur();
            if (carry.source.id === controls.activeId) {
                const moving = new Set(carry.panel?.tabs.map(tab => tab.tid));
                windows = windows.flatMap(win => {
                    const tabs = win.tabs.filter(tab => !moving.has(tab.tid));
                    return tabs.length ? [{ ...win, tabs, active: Math.min(win.active, tabs.length - 1) }] : [];
                });
            }
            const present = new Set(windows.flatMap(win => win.tabs.map(tab => tab.tid)));
            if (incoming.tabs.some(tab => present.has(tab.tid)))
                return false;
            if ('uid' in to && !windows.some(win => win.uid === to.uid))
                return false;
            const next = 'uid' in to ? mapFloat(windows, to.uid, win => addTabs(win, to.uid, incoming.tabs, to.index))
                : [...windows, { ...incoming, x: to.x, y: to.y, w: 420, h: 320 }];
            if (!incoming.tabs.every(tab => next.some(win => win.tabs.some(item => item.tid === tab.tid))))
                return false;
            const accepted = 'uid' in to ? setFloats(next) : placeFloats(next, false);
            if (accepted)
                arrivalRef.current(carry, incoming);
            return accepted;
        }
        if (!boardOwner || isViewOnly() || blockWidget(widget))
            return false;
        const previous = new Set(flattenTabs(layoutRef.current).map(tab => tab.tid));
        const intent = dragRef.current ? appDragIntent(dragRef.current) : undefined;
        if (blockAppCreate(placementCreateKind(widget, !!intent), "app-limit"))
            return false;
        const accepted = "uid" in to ? setFloats(addTabAt(cur(), to.uid, to.index, widget))
            : placeFloats(newWindow(cur(), widget, { x: to.x, y: to.y, w: 420, h: 320 }, el?.clientWidth ?? 0, el?.clientHeight ?? 0), false);
        if (accepted && flattenTabs(layoutRef.current).some(tab => !previous.has(tab.tid)))
            trackEvent("app_add", { kind: appKind(widget) });
        if (accepted && intent) {
            for (const tab of flattenTabs(layoutRef.current))
                if (!previous.has(tab.tid))
                    beginNewApp(tab.tid, tab.w, intent);
            closePicker();
        }
        return accepted;
    }, [cur, setFloats, placeFloats, controls.userId, controls.activeId, boardOwner, closePicker]);
    const canPlacePanel = (carry: PanelSpaceDrag) => {
        if (carry.panel?.tabs.some(tab => contentKind(tab.w) && !cleanContent(tab.w, carry.widgets[tab.tid]))) {
            showCapacityNotice('This panel’s content is still loading. The original is kept; open it before moving it.');
            return false;
        }
        return true;
    };
    const canPlacePanelRef = useRef(canPlacePanel);
    canPlacePanelRef.current = canPlacePanel;
    const savePanelArrival = useCallback((carry: PanelSpaceDrag, incoming: Panel) => {
        if (!carry.panel || carry.source.id === controls.activeId)
            return;
        const widgets = loadWidgets();
        for (const [index, tab] of incoming.tabs.entries()) {
            const state = { ...carry.widgets[carry.panel.tabs[index].tid] };
            delete state.contentRef;
            widgets[tab.tid] = state;
        }
        saveWidgets(widgets);
        saveLayout(layoutRef.current);
        saveFloats(floatsRef.current);
        saveAutoArrange(autoArrangeRef.current);
        spaceSync.touch();
        const namespace = spaceNamespace(controls.userId, controls.activeId);
        const retained = () => {
            if (currentNamespace() !== namespace)
                return false;
            const stored = snapshotState(), tabs = [...flattenTabs(stored.layout), ...(stored.floats ?? []).flatMap(win => win.tabs)];
            return incoming.tabs.every(tab => tabs.some(item => item.tid === tab.tid && item.w === tab.w)
                && Object.entries(widgets[tab.tid]).every(([key, value]) => JSON.stringify(stored.widgets?.[tab.tid]?.[key as keyof WidgetState]) === JSON.stringify(value)));
        };
        if (!retained()) {
            showCapacityNotice('The move could not be saved here. The original panel is kept.');
            return;
        }
        void spaceSync.saved().then(saved => {
            if (saved && retained() && spaceSync.finishPanelTransfer(controls.userId, carry.source, carry.panel!.tabs, carry.widgets))
                return;
            if (currentNamespace() === namespace)
                showCapacityNotice('The panel was added here. Its original is kept until the move can be confirmed.');
        });
    }, [controls.userId, controls.activeId, showCapacityNotice]);
    const arrivalRef = useRef(savePanelArrival);
    arrivalRef.current = savePanelArrival;
    useEffect(() => {
        if (!picker)
            return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !dragRef.current)
                openNavigation(null, closePicker);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [picker, closePicker]);
    const effMaxUidRef = useRef<string | null>(null);
    const effMaxUid = !maxUid
        ? null
        : mode === "floating"
            ? (floatList.some((f) => f.uid === maxUid) ? maxUid : null)
            : (findByUid(layout, maxUid) ? maxUid : null);
    useLayoutEffect(() => { effMaxUidRef.current = effMaxUid; }, [effMaxUid]);
    useEffect(() => {
        if (!effMaxUid)
            return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape")
                setMaxUid(null);
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [effMaxUid]);
    const focusWidget = useCallback((tid: string, preferred?: SpaceMode, preserveFocus = false, highlight = true, explicit = false) => {
        const tiled = flattenTabs(layoutRef.current);
        const floating = (floatsRef.current ?? []).flatMap(f => flattenTabs(f));
        const first = preferred ?? modeRef.current;
        const target = (first === 'floating' ? floating : tiled).find(t => t.tid === tid)
            ?? (first === 'floating' ? tiled : floating).find(t => t.tid === tid);
        if (!target)
            return false;
        analyticsFrontUid.current = target.panelUid;
        trackAppOpen(target.w);
        const nextMode = (first === 'floating' ? floating : tiled).some(t => t.tid === tid) ? first : first === 'floating' ? 'tiled' : 'floating';
        setMobileTid(tid);
        setMobileMenu(false);
        if (nextMode !== modeRef.current)
            switchMode(nextMode);
        if (!mobile || explicit) {
            setMaxUid(null);
            if (nextMode === 'floating')
                setFloats(focusFloat(mapFloat(floatsRef.current ?? [], target.panelUid, f => setActiveTab(f, target.panelUid, target.idx) as typeof f), target.panelUid));
            else if ((layoutPanels(layoutRef.current).find(p => p.uid === target.panelUid)?.active ?? 0) !== target.idx)
                setLayout(setActiveTab(layoutRef.current, target.panelUid, target.idx));
        }
        if (highlight || !preserveFocus)
            requestAnimationFrame(() => {
                const el = Array.from(document.querySelectorAll<HTMLElement>('[data-tw-tid]')).find(e => e.dataset.twTid === tid);
                const panel = mobile ? el : el?.closest<HTMLElement>('.tw-panel');
                if (highlight) {
                    panel?.classList.remove('session-highlight');
                    if (panel) {
                        void panel.offsetWidth;
                        panel.classList.add('session-highlight');
                        panel.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                        window.setTimeout(() => panel.classList.remove('session-highlight'), 2400);
                    }
                }
                if (!preserveFocus)
                    el?.querySelector<HTMLElement>('input,textarea,button')?.focus({ preventScroll: true });
            });
        return true;
    }, [setFloats, setLayout, switchMode, setMobileTid, mobile]);
    const local_9de0aa9d6b52 = useCallback((tid: string) => focusWidget(tid, undefined, true, false), [focusWidget]);
    usePanelRuntimeBridge(controls.activeId, local_9de0aa9d6b52);
    const playbackTids = useMemo(() => [...flattenTabs(layout), ...floatList.flatMap(win => flattenTabs(win))].map(tab => tab.tid), [layout, floatList]);
    usePlaybackBoard(controls.activeId, activeSpace?.name ?? "", playbackTids, tid => focusWidget(tid, undefined, true, true, true));
    useEffect(() => {
        const raiseTool = (event: Event) => {
            const id = (event as CustomEvent<{
                id?: string;
            }>).detail?.id;
            if (!id || mobile || modeRef.current !== "floating")
                return;
            const windows = floatsRef.current ?? [];
            const target = windows.find(win => flattenTabs(win).some(tab => tab.tid === id));
            if (target && target.uid !== windows.at(-1)?.uid)
                setFloats(focusFloat(windows, target.uid));
        };
        window.addEventListener(TOOL_DRAG_FOCUS_EVENT, raiseTool);
        return () => window.removeEventListener(TOOL_DRAG_FOCUS_EVENT, raiseTool);
    }, [setFloats, mobile]);
    const existingWidget = useCallback((key: string) => {
        const tabs = [...flattenTabs(layoutRef.current), ...(floatsRef.current ?? []).flatMap(f => flattenTabs(f))];
        if (key === 'universal' || key === 'focusmusic')
            return tabs.find(t => t.w === key);
        if (key === "local_665b7ab379f3")
            return tabs.find(t => t.w === key || (false));
        if (isItshaKey(key)) {
            if (key === "local_31e06f7d89fe")
                return undefined;
            const id = key.slice(7), widgets = loadWidgets();
            return tabs.find(t => t.w === key || widgets[t.tid]?.sessionId === id);
        }
        return undefined;
    }, []);
    const [singletonNotice, setSingletonNotice] = useState<"universal" | "local_665b7ab379f3" | null>(null);
    const warnSingleton = useCallback((key: string) => {
        if ((key === "universal" || key === "local_665b7ab379f3") && existingWidget(key)) {
            setSingletonNotice(key);
            return true;
        }
        return false;
    }, [existingWidget]);
    const beginDrag = useCallback((e: ReactPointerEvent<HTMLElement>, payload: Drag) => {
        if (!payload.tid && !payload.movePanel && isItshaKey(payload.widget))
            return;
        if (!payload.tid && !payload.movePanel && blockWidget(payload.widget))
            return;
        if (!payload.tid && !payload.movePanel && !payload.moveUid && spaceAccess().access !== "owner")
            return;
        if (shellMobile)
            return;
        if (!payload.tid && !payload.movePanel && (isItshaKey(payload.widget) || payload.widget === 'focusmusic') && existingWidget(payload.widget))
            return;
        didDragRef.current = false;
        chipTouchRef.current = e.pointerType !== "mouse";
        pendingRing.current?.cancel();
        pendingRing.current = e.pointerType === "touch" && (payload.moveUid || payload.movePanel)
            ? holdRing(e.currentTarget, 420) : null;
        const pressed = (e.currentTarget ?? e.target) as Element | null;
        const row = pressed instanceof Element ? pressed.closest(".tw-picker-item") : null;
        const el = row ?? (pressed instanceof Element ? pressed : null);
        const box = el?.getBoundingClientRect();
        const reach = row ? Infinity : HOME_REACH;
        homeRef.current = el && box ? {
            l: Math.max(e.clientX - reach, box.left - 4), r: Math.min(e.clientX + reach, box.right + 4),
            t: Math.max(e.clientY - reach, box.top - 4), b: Math.min(e.clientY + reach, box.bottom + 4), el,
        } : null;
        pendingRef.current = { payload, x: e.clientX, y: e.clientY };
    }, [shellMobile, existingWidget]);
    const beginPanelDrag = useCallback((e: ReactPointerEvent<HTMLElement>, node: Panel) => {
        const i = Math.min(node.active ?? 0, node.tabs.length - 1);
        beginDrag(e, { movePanel: node.uid, widget: node.tabs[i].w, count: node.tabs.length });
    }, [beginDrag]);
    const placeChip = useCallback(() => {
        const { x, y } = posRef.current;
        placeDragChip(chipRef.current, x, y, chipTouchRef.current);
    }, []);
    const endDrag = useCallback(() => {
        if (tiledRaf.current) {
            cancelAnimationFrame(tiledRaf.current);
            tiledRaf.current = 0;
        }
        tiledStripRef.current = null;
        deckDropApi.current?.cancel();
        pendingRef.current = null;
        homeRef.current = null;
        clearPanelSpaceDrag();
        setDrag(null);
        setZone(null);
        setZoneMap(null);
        clearDidDrag();
        spaceSync.resume();
    }, [clearDidDrag, setDrag, setZone, setZoneMap]);
    const refuseSpaceDrag = useCallback((targetId: string): string | null => {
        if (isPublicView())
            return null;
        const source = getPanelSpaceDrag(controls.userId)?.source ?? controls.spaces.find(space => space.id === controls.activeId);
        if (source && source.access !== "owner" && targetId !== source.id)
            return "Only the owner can move apps out of this space";
        const target = controls.spaces.find(space => space.id === targetId);
        return target && target.access !== "owner" && targetId !== source?.id ? "Only the owner can add apps here" : null;
    }, [controls.userId, controls.activeId, controls.spaces]);
    const prepareSpaceDrag = useCallback((targetId: string, payload: Drag, point: SpaceDragPoint, touch: boolean, stop: () => void) => {
        if (refuseSpaceDrag(targetId))
            return false;
        let carry = getPanelSpaceDrag(controls.userId);
        if (!carry) {
            const source = controls.spaces.find(space => space.id === controls.activeId);
            if (!source || source.access !== "owner" || isViewOnly())
                return false;
            const node = payload.movePanel || payload.moveUid;
            const original = node ? (modeRef.current === 'floating'
                ? floatsRef.current?.find(win => win.uid === node) ?? findByUid(layoutRef.current, node)
                : findByUid(layoutRef.current, node) ?? floatsRef.current?.find(win => win.uid === node)) : null;
            let moving = original && isPanel(original)
                ? payload.movePanel ? original : panel(original.tabs.filter(tab => tab.tid === payload.tid))
                : null;
            if (payload.deckTabs) {
                const tiled = flattenTabs(layoutRef.current), floating = (floatsRef.current ?? []).flatMap(win => flattenTabs(win));
                const tabs = new Map((modeRef.current === "floating" ? [...tiled, ...floating] : [...floating, ...tiled]).map(tab => [tab.tid, tab]));
                const requested = payload.deckTabs;
                if (!requested.length || new Set(requested.map(tab => tab.tid)).size !== requested.length ||
                    !requested.some(tab => tab.tid === payload.tid && tab.w === payload.widget) ||
                    requested.some(tab => tabs.get(tab.tid)?.w !== tab.w)) {
                    showCapacityNotice("These Deck panels changed. Start the drag again.");
                    return false;
                }
                moving = { ...panel(requested.map(tab => ({ tid: tab.tid, w: tab.w }))), active: requested.findIndex(tab => tab.tid === payload.tid) };
            }
            if (node && (!moving || !moving.tabs.length))
                return false;
            carry = { userId: controls.userId, source, drag: payload, panel: moving, widgets: loadWidgets(), point: { x: point.x, y: point.y }, touch };
        }
        saveLayout(layoutRef.current);
        saveFloats(floatsRef.current);
        saveAutoArrange(autoArrangeRef.current);
        spaceSync.touch();
        stop();
        carry.point = { x: point.x, y: point.y };
        setPanelSpaceDrag(carry);
        return true;
    }, [controls.userId, controls.activeId, controls.spaces, showCapacityNotice, refuseSpaceDrag]);
    const registerFloatingSpaceDrag = useCallback((payload: Drag, touch: boolean, stop: () => void) => registerSpaceDrag({
        refuse: refuseSpaceDrag,
        beforeSwitch: (id, point) => prepareSpaceDrag(id, payload, point, touch, stop),
        onEnd: () => clearPanelSpaceDrag(),
    }), [prepareSpaceDrag, refuseSpaceDrag]);
    useLayoutEffect(() => {
        if (!drag)
            return;
        return registerSpaceDrag({ refuse: refuseSpaceDrag, beforeSwitch: (id, point) => prepareSpaceDrag(id, drag, point, chipTouchRef.current, endDrag), onEnd: reason => {
                if (reason === 'cancel')
                    endDrag();
                else
                    clearPanelSpaceDrag();
            } });
    }, [drag, prepareSpaceDrag, refuseSpaceDrag, endDrag]);
    useLayoutEffect(() => {
        const carry = getPanelSpaceDrag(controls.userId);
        if (!carry)
            return;
        const point = getSpaceDragPoint();
        if (!point) {
            clearPanelSpaceDrag(carry);
            return;
        }
        posRef.current = { x: point.x, y: point.y };
        chipTouchRef.current = carry.touch;
        didDragRef.current = true;
        document.body.classList.add('tw-dragging');
        spaceSync.pause();
        const atSource = carry.source.id === controls.activeId;
        const incoming = carry.panel ? { ...panel(carry.panel.tabs.map(tab => atSource ? tab : mkTab(tab.w))), active: carry.panel.active } : null;
        const payload = atSource && modeRef.current === 'tiled' ? carry.drag
            : incoming ? { widget: carry.drag.widget, count: incoming.tabs.length, incoming } : carry.drag;
        setDrag(payload);
        if (!deckRef.current)
            leaveSeamless();
    }, [controls.userId, controls.activeId, setDrag, leaveSeamless]);
    const chipLabelText = useRef("");
    const dragHint = useCallback((x: number, y: number, label: string) => {
        chipLabelText.current = label;
        if (chipLabelRef.current && chipLabelRef.current.textContent !== label)
            chipLabelRef.current.textContent = label;
        placeDragChip(chipRef.current, x, y, chipTouchRef.current);
    }, []);
    const floatPicker = useRef<PickerDrop | null>(null);
    const dragPresentation = useRef({ deck, shellMobile });
    useLayoutEffect(() => {
        const previous = dragPresentation.current;
        dragPresentation.current = { deck, shellMobile };
        if ((previous.deck !== deck || previous.shellMobile !== shellMobile) && (dragRef.current || pendingRef.current)) {
            floatPicker.current?.cancel();
            endDrag();
        }
    }, [deck, shellMobile, endDrag]);
    const isPickerDrag = (d: Drag | null) => !!d && !d.moveUid && !d.movePanel;
    const tiledHit = useCallback((d: Drag, x: number, y: number) => {
        tiledStripRef.current = null;
        const areaEl = areaRef.current;
        if (!areaEl)
            return;
        const ar = areaEl.getBoundingClientRect();
        const layoutNow = layoutRef.current;
        const putZone = (z: Zone | null) => {
            if (!sameZone(zoneRef.current, z))
                setZone(z);
        };
        const putMap = (m: ZoneMapData | null) => {
            if (!sameMap(zoneMapRef.current, m))
                setZoneMap(m);
        };
        const only = (z: Zone | null) => { putZone(z); putMap(null); };
        const atRoot = (side: Zone["side"]) => {
            putZone({ targetUid: "root", side, rect: ar });
            const now = shape(layoutNow);
            const zs = rootZones(ar);
            putMap({
                hit: zs.findIndex((q) => q.side === side),
                zones: zs.map((q) => {
                    const res = applyDrop(layoutNow, d, { targetUid: "root", side: q.side });
                    return { ...q, noop: !res || shape(res.layout) === now };
                }),
            });
        };
        if (atHome(d, x, y))
            return only({ targetUid: "home", side: "center", noop: true });
        if (x < ar.left || x > ar.right || y < ar.top || y > ar.bottom) {
            putZone(null);
            putMap(null);
            return;
        }
        if (!layoutNow)
            return only({ targetUid: "empty", side: "center", rect: ar });
        const under = document.elementsFromPoint(x, y)
            .find((q) => !q.closest(".tw-picker, .tw-drawer-veil, .assets-panel, .ms-scrim")) ?? null;
        const el = under?.closest?.("[data-tw-uid]") as HTMLElement | null;
        const tid = el?.getAttribute("data-tw-uid") ?? null;
        const r = el?.getBoundingClientRect();
        const src = d.moveUid ? findByUid(layoutNow, d.moveUid) : null;
        const ownSingleTab = !!d.moveUid && tid === d.moveUid
            && (src && isPanel(src) ? src.tabs.length : 1) <= 1;
        const selfPanel = (!!d.movePanel && tid === d.movePanel) || ownSingleTab;
        const headerEl = under?.closest?.(".tw-ph") as HTMLElement | null;
        if (!ownSingleTab && !selfPanel && headerEl && el && tid && r && headerEl.closest("[data-tw-uid]") === el) {
            const stripEl = headerEl.querySelector<HTMLElement>(".tw-tabs");
            tiledStripRef.current = stripEl;
            const tabEls = stripEl ? [...stripEl.querySelectorAll(".tw-tab")] : [];
            let index = tabEls.length;
            for (let i = 0; i < tabEls.length; i++) {
                const tr = tabEls[i].getBoundingClientRect();
                if (x < tr.left + tr.width / 2) {
                    index = i;
                    break;
                }
            }
            const hr = headerEl.getBoundingClientRect();
            let cx: number;
            if (!tabEls.length)
                cx = (stripEl?.getBoundingClientRect().left ?? hr.left) + 3;
            else if (index === tabEls.length)
                cx = tabEls[tabEls.length - 1].getBoundingClientRect().right + 1;
            else
                cx = tabEls[index].getBoundingClientRect().left - 1;
            const ref = (tabEls[Math.min(index, tabEls.length - 1)] || headerEl).getBoundingClientRect();
            const box = caretBox(tabEls.length ? ref.top : hr.top + 5, tabEls.length ? ref.height : hr.height - 10);
            const cy = box.top, ch = box.height;
            const from = d.tid && d.moveUid === tid && src && isPanel(src) ? src.tabs.findIndex((t) => t.tid === d.tid) : -1;
            return only({ targetUid: tid, side: "tab", index, rect: r,
                caret: { x: cx - ar.left, y: cy - ar.top, h: ch },
                ...(from > -1 && (index === from || index === from + 1) ? { noop: true } : null) });
        }
        if (selfPanel && headerEl && el && tid && headerEl.closest("[data-tw-uid]") === el) {
            return only({ targetUid: tid, side: "center", rect: r, self: true, noop: true });
        }
        if (effMaxUidRef.current)
            return only(null);
        const sole = !mobileRef.current && singlePanel(layoutNow);
        if (sole && x >= ar.left + ar.width / 2) {
            const z: Zone = { targetUid: sole.uid, side: "right", rect: ar };
            const next = applyDrop(layoutNow, d, z);
            return only({ ...z, noop: !next || shape(next.layout) === shape(layoutNow) });
        }
        const M = ROOT_EDGE;
        if (x - ar.left < M)
            return atRoot("left");
        if (ar.right - x < M)
            return atRoot("right");
        if (y - ar.top < M)
            return atRoot("top");
        if (ar.bottom - y < M)
            return atRoot("bottom");
        if (!el || !tid || !r)
            return only(null);
        let groupEl = el.closest(".tw-cell")?.parentElement?.closest(".tw-split") as HTMLElement | null;
        while (groupEl && groupEl.querySelectorAll(":scope > .tw-cell").length < 2) {
            groupEl = (groupEl.parentElement?.closest(".tw-split") ?? null) as HTMLElement | null;
        }
        const gr = groupEl?.getBoundingClientRect();
        const isRow = !!groupEl?.classList.contains("row");
        const headH = headerEl?.getBoundingClientRect().height
            ?? el.querySelector(".tw-ph")?.getBoundingClientRect().height ?? 0;
        if (selfPanel && !groupEl)
            return only(null);
        const zs = panelZones(r, gr, isRow, headH)
            .filter((q) => !(selfPanel && q.kind === "group"));
        const spansGroup = (q: (typeof zs)[number]) => q.kind === "edge" && (isRow ? q.side === "top" || q.side === "bottom"
            : q.side === "left" || q.side === "right");
        const deadSelf = (q: (typeof zs)[number]) => selfPanel && !spansGroup(q);
        const centreQ = zs.find((q) => q.kind === "tab");
        const tabDrag = !selfPanel && !!d.tid && !!d.moveUid && !!src && isPanel(src);
        const own = tabDrag && tid === d.moveUid ? (src as Panel) : null;
        const foreignT = tabDrag && tid !== d.moveUid ? findByUid(layoutNow, tid) : null;
        const stripPanel = own ?? (foreignT && isPanel(foreignT) ? foreignT : null);
        let selfSlot: {
            index: number;
            dir: "front" | "end" | "here";
            dead: boolean;
            caret?: Zone["caret"];
        } | null = null;
        let stripBand: {
            l: number;
            r: number;
            t: number;
            b: number;
        } | null = null;
        if (stripPanel && centreQ) {
            const n = stripPanel.tabs.length;
            const pills = ((): Element[] => {
                const els = [...document.querySelectorAll(`.tw-ghost [data-ghstrip="${tid}"] .ghp-chip`)];
                return els.length === n ? els : [];
            })();
            let index: number;
            if (pills.length) {
                const rects = pills.map((el) => el.getBoundingClientRect());
                const rows: {
                    top: number;
                    bottom: number;
                    start: number;
                    end: number;
                }[] = [];
                for (let i = 0; i < n; i++) {
                    const last = rows[rows.length - 1];
                    if (last && rects[i].top < last.bottom) {
                        last.end = i;
                        last.bottom = Math.max(last.bottom, rects[i].bottom);
                    }
                    else
                        rows.push({ top: rects[i].top, bottom: rects[i].bottom, start: i, end: i });
                }
                let row = rows[0];
                for (const q of rows)
                    if (y >= q.top)
                        row = q;
                index = row.end + 1;
                for (let i = row.start; i <= row.end; i++) {
                    if (x < rects[i].left + rects[i].width / 2) {
                        index = i;
                        break;
                    }
                }
                const ref = rects[Math.min(index, n - 1)];
                const box = caretBox(ref.top, ref.height);
                selfSlot = { index, dir: "here", dead: false, caret: {
                        x: (index === n ? ref.right + 1 : ref.left - 4) - ar.left, y: box.top - ar.top, h: box.height,
                    } };
                stripBand = {
                    l: Math.min(...rects.map((q) => q.left)) - 10, r: Math.max(...rects.map((q) => q.right)) + 10,
                    t: Math.min(...rects.map((q) => q.top)) - 8, b: Math.max(...rects.map((q) => q.bottom)) + 8,
                };
            }
            else {
                index = Math.max(0, Math.min(n, Math.floor(((x - centreQ.x) / centreQ.w) * (n + 1))));
                selfSlot = { index, dir: "here", dead: false };
            }
            selfSlot.dir = index === 0 ? "front" : index === n ? "end" : "here";
            const from = own ? own.tabs.findIndex((t) => t.tid === d.tid) : -1;
            selfSlot.dead = from > -1 && (index === from || index === from + 1);
        }
        const zoneFor = (q: (typeof zs)[number]): Zone => (q.kind === "group" || (selfPanel && spansGroup(q))) && groupEl
            ? { targetUid: groupEl.dataset.split!, side: q.side, rect: gr, group: isRow ? "row" : "column" }
            : {
                targetUid: tid, side: q.side, rect: r,
                ...(deadSelf(q) ? { self: true } : null),
                ...(q.kind === "tab" && selfSlot
                    ? { index: selfSlot.index, slot: selfSlot.dir, caret: selfSlot.caret }
                    : null),
            };
        const hit = hitZone(zs, x, y) || zs[zs.length - 1];
        const now = shape(layoutNow);
        const isNoop = (q: (typeof zs)[number]) => {
            if (deadSelf(q))
                return true;
            if (q.kind === "tab" && selfSlot?.dead)
                return true;
            const res = applyDrop(layoutNow, d, zoneFor(q));
            return !res || shape(res.layout) === now;
        };
        const memoKey = `${selfPanel}|${r.x},${r.y},${r.width},${r.height}|`
            + `${gr?.x ?? ""},${gr?.y ?? ""},${gr?.width ?? ""},${gr?.height ?? ""}|${headH}`;
        const mm = noopMemo.current;
        const kept = mm && mm.tid === tid && mm.layout === layoutNow && mm.d === d && mm.group === groupEl
            && mm.key === memoKey && mm.noops.length === zs.length ? mm.noops : null;
        const noops = zs.map((q, i) => (q.kind === "tab" || kept?.[i] == null) ? isNoop(q) : kept[i]!);
        noopMemo.current = {
            tid, layout: layoutNow, d, group: groupEl, key: memoKey,
            noops: noops.map((v, i) => (zs[i].kind === "tab" ? null : v)),
        };
        const centreI = centreQ ? zs.indexOf(centreQ) : -1;
        const centreLive = centreI >= 0 && !noops[centreI];
        const yieldsToCentre = (i: number) => i !== centreI && centreLive && noops[i];
        const overStrip = !!stripBand && centreI >= 0
            && x >= stripBand.l && x <= stripBand.r && y >= stripBand.t && y <= stripBand.b;
        const hitI = zs.indexOf(hit);
        putMap({
            hit: overStrip ? centreI : hitI,
            zones: zs.map((q, i) => ({
                ...q, x: q.x - ar.left, y: q.y - ar.top, noop: noops[i] && !yieldsToCentre(i),
            })),
        });
        const targetI = overStrip ? centreI : yieldsToCentre(hitI) ? centreI : hitI;
        const hitZoneNow = zoneFor(zs[targetI]);
        putZone(noops[targetI] ? { ...hitZoneNow, noop: true } : hitZoneNow);
    }, [atHome, setZone, setZoneMap]);
    const tiledSpin = useCallback(function spin() {
        tiledRaf.current = 0;
        const live = dragRef.current;
        const stripEl = tiledStripRef.current;
        if (!live || !stripEl || !edgeScroll(stripEl, posRef.current.x))
            return;
        if (homeRef.current && stripEl.contains(homeRef.current.el))
            homeRef.current = null;
        tiledHit(live, posRef.current.x, posRef.current.y);
        tiledRaf.current = requestAnimationFrame(spin);
    }, [tiledHit]);
    const tiledDrop = useCallback((d: Drag) => {
        const z = zoneRef.current;
        const cur = layoutRef.current;
        const carry = getPanelSpaceDrag(controls.userId);
        endDrag();
        if (!z || z.noop)
            return;
        if (d.incoming && (!boardOwner || isViewOnly() || d.incoming.tabs.some(tab => widgetGate(tab.w)) || !carry || !canPlacePanelRef.current(carry)))
            return;
        if (!d.moveUid && !d.movePanel && !d.incoming && (!boardOwner || isViewOnly() || blockWidget(d.widget)))
            return;
        if (!d.moveUid && !d.movePanel && !d.incoming && blockAppCreate(placementCreateKind(d.widget, !!appDragIntent(d)), "app-limit"))
            return;
        const next = applyDrop(cur, d, z);
        if (next && setLayout(next.layout)) {
            const defaultPlacement = !cur || (singlePanel(cur)?.uid === z.targetUid && z.side === "right");
            const movedPanel = !!d.movePanel || (!!d.moveUid && (z.side !== "tab" || layoutPanels(cur).length !== layoutPanels(next.layout).length));
            if (movedPanel || (z.side !== "tab" && !defaultPlacement))
                setArrangementPolicy(false);
            if (!d.tid && !d.moveUid && !d.movePanel && !d.incoming)
                trackEvent("app_add", { kind: appKind(d.widget) });
            if (d.incoming && carry)
                savePanelArrival(carry, d.incoming);
            const intent = appDragIntent(d);
            if (intent) {
                const previous = new Set(flattenTabs(cur).map(tab => tab.tid));
                for (const tab of flattenTabs(next.layout))
                    if (!previous.has(tab.tid))
                        beginNewApp(tab.tid, tab.w, intent);
                closePicker();
            }
        }
    }, [endDrag, setLayout, setArrangementPolicy, controls.userId, boardOwner, savePanelArrival, closePicker]);
    useEffect(() => {
        let moveRaf = 0;
        let movePending = false;
        function applyMove(live: Drag, cx: number, cy: number) {
            if (atHome(live, cx, cy) && (deckRef.current || modeRef.current === "floating" && isPickerDrag(live))) {
                if (deckRef.current)
                    deckDropApi.current?.cancel();
                else
                    floatPicker.current?.cancel();
                dragHint(cx, cy, homeLabel(live));
                return;
            }
            if (deckRef.current) {
                dragHint(cx, cy, deckDropApi.current?.move(cx, cy, live) ?? "Drag onto Deck or between its tabs");
                return;
            }
            if (modeRef.current === "floating") {
                if (!isPickerDrag(live))
                    return;
                const label = floatPicker.current?.move(cx, cy);
                if (label !== undefined)
                    dragHint(cx, cy, label);
                return;
            }
            tiledHit(live, cx, cy);
            placeChip();
            if (!tiledRaf.current)
                tiledRaf.current = requestAnimationFrame(tiledSpin);
        }
        function flushPendingMove() {
            if (moveRaf) {
                cancelAnimationFrame(moveRaf);
                moveRaf = 0;
            }
            if (!movePending)
                return;
            movePending = false;
            const live = dragRef.current;
            if (live)
                applyMove(live, posRef.current.x, posRef.current.y);
        }
        function onMove(e: PointerEvent) {
            posRef.current = { x: e.clientX, y: e.clientY };
            const pending = pendingRef.current;
            let promoted = false;
            if (pending && !dragRef.current
                && Math.hypot(e.clientX - pending.x, e.clientY - pending.y) > 6) {
                pendingRing.current?.lift();
                pendingRing.current = null;
                didDragRef.current = true;
                if (document.activeElement instanceof HTMLElement)
                    document.activeElement.blur();
                if (!deckRef.current)
                    leaveSeamless();
                document.body.classList.add("tw-dragging");
                spaceSync.pause();
                setDrag(pending.payload);
                promoted = true;
            }
            const live = dragRef.current;
            if (!live)
                return;
            if (promoted) {
                movePending = false;
                if (moveRaf) {
                    cancelAnimationFrame(moveRaf);
                    moveRaf = 0;
                }
                applyMove(live, e.clientX, e.clientY);
                return;
            }
            movePending = true;
            if (!moveRaf) {
                moveRaf = requestAnimationFrame(() => {
                    moveRaf = 0;
                    if (!movePending)
                        return;
                    movePending = false;
                    const cur = dragRef.current;
                    if (cur)
                        applyMove(cur, posRef.current.x, posRef.current.y);
                });
            }
        }
        function release(commit: boolean) {
            if (commit)
                flushPendingMove();
            else {
                if (moveRaf) {
                    cancelAnimationFrame(moveRaf);
                    moveRaf = 0;
                }
                movePending = false;
            }
            pendingRing.current?.cancel();
            pendingRing.current = null;
            document.body.classList.remove("tw-dragging");
            pendingRef.current = null;
            const d = dragRef.current;
            if (!d)
                return;
            if (commit && !d.moveUid && !d.movePanel && spaceAccess().access !== "owner" && !isPublicView()) {
                showCapacityNotice("Only the owner can add apps to this space.");
                endDrag();
                return;
            }
            if (commit && !d.tid && !d.moveUid && !d.movePanel && !d.incoming && warnSingleton(d.widget)) {
                endDrag();
                return;
            }
            if (deckRef.current) {
                if (commit)
                    deckDropApi.current?.drop(d);
                endDrag();
                return;
            }
            if (modeRef.current === "floating") {
                if (isPickerDrag(d)) {
                    if (commit)
                        floatPicker.current?.drop(d.widget);
                    else
                        floatPicker.current?.cancel();
                }
                endDrag();
                return;
            }
            if (commit)
                tiledDrop(d);
            else
                endDrag();
        }
        const onUp = (event: PointerEvent) => {
            if (dragRef.current && atHome(dragRef.current, event.clientX, event.clientY)) {
                release(false);
                return;
            }
            if (deckRef.current && dragRef.current)
                deckDropApi.current?.move(event.clientX, event.clientY, dragRef.current);
            release(true);
        };
        const onCancel = () => release(false);
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onCancel);
        window.addEventListener("blur", onCancel);
        return () => {
            if (moveRaf) {
                cancelAnimationFrame(moveRaf);
                moveRaf = 0;
            }
            movePending = false;
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("pointercancel", onCancel);
            window.removeEventListener("blur", onCancel);
        };
    }, [atHome, dragHint, endDrag, placeChip, setCompact, setDrag, tiledDrop, tiledHit, tiledSpin, warnSingleton, showCapacityNotice]);
    useLayoutEffect(() => {
        if (!drag)
            return;
        if ((deckRef.current || isPickerDrag(drag) && modeRef.current === "floating") && chipLabelRef.current && chipLabelText.current) {
            chipLabelRef.current.textContent = chipLabelText.current;
        }
        placeDragChip(chipRef.current, posRef.current.x, posRef.current.y, chipTouchRef.current);
    }, [drag, zone]);
    useEffect(() => {
        if (!drag)
            return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "Escape")
                return;
            pendingRef.current = null;
            floatPicker.current?.cancel();
            endDrag();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [drag, endDrag]);
    const addByClick = useCallback((wkey: string, into?: string, deckDrop = false, ownTab = false, named = false) => {
        if (isItshaKey(wkey)) {
            local_191911aaaab0(undefined);
            return false;
        }
        if (didDragRef.current && !deckDrop)
            return false;
        if (!existingWidget(wkey) && blockWidget(wkey))
            return false;
        const existing = existingWidget(wkey);
        if (existing) {
            if (warnSingleton(wkey))
                return false;
            focusWidget(existing.tid);
            return false;
        }
        if (spaceAccess().access !== "owner") {
            showCapacityNotice("Only the owner can add apps to this space.");
            return false;
        }
        if (blockAppCreate(placementCreateKind(wkey, named), "app-limit"))
            return false;
        const host = deckDrop || ownTab ? undefined : into ?? pickerFor;
        const panels = mode === "floating" ? floatsRef.current ?? [] : layoutPanels(layoutRef.current);
        const issue = additionIssue(panels, host);
        if (issue) {
            showCapacityNotice(issue);
            return false;
        }
        const target = additionPanel(panels, host);
        const measured = boardSize(mode);
        const size = mobile ? { width: Math.max(1200, measured?.width ?? 0), height: Math.max(800, measured?.height ?? 0) } : measured;
        const trackAdded = (accepted: boolean) => {
            if (accepted)
                trackEvent("app_add", { kind: appKind(wkey) });
            return accepted;
        };
        if (mode === "floating") {
            const now = floatsRef.current ?? [];
            if (target)
                return trackAdded(setFloats(mapFloat(now, target.uid, f => addTabs(f, target.uid, [mkTab(wkey)]))));
            const fresh = { ...panel([mkTab(wkey)]), ...cascade(now.length, size?.width ?? 0, size?.height ?? 0) };
            const windows = [...now, fresh];
            const next = size && autoArrangeRef.current
                ? (mobile ? arrangeWindows : arrangeAddedWindows)(windows, size.width, size.height) : windows;
            return trackAdded(placeFloats(next));
        }
        const current = layoutRef.current;
        if (target)
            return trackAdded(setLayout(addTabs(current, target.uid, [mkTab(wkey)])));
        const fresh = leaf(wkey);
        return trackAdded(setLayout(size && autoArrangeRef.current && panels.length >= 2 ? arrangeTiles([...panels, fresh], size.width, size.height)
            : current ? splitAt(current, rightmostPanel(current).uid, "right", fresh) : fresh));
    }, [mode, mobile, pickerFor, setFloats, placeFloats, setLayout, existingWidget, focusWidget, boardSize, showCapacityNotice, warnSingleton]);
    const addForPicker = useCallback((wkey: string, intent?: NewApp): string | boolean => {
        const previous = new Set(flattenTabs(layoutRef.current).map(tab => tab.tid));
        if (!addByClick(wkey, undefined, false, false, !!intent))
            return false;
        const added = flattenTabs(layoutRef.current).find(tab => !previous.has(tab.tid));
        if (added && intent) {
            beginNewApp(added.tid, added.w, intent);
            closePicker();
            focusWidget(added.tid, undefined, true, false);
        }
        return added?.tid ?? true;
    }, [addByClick, closePicker, focusWidget]);
    const local_89d9db25a492 = useCallback((wkey: string, into?: string, ownTab = false, preserveFocus = false) => {
        const tabs = () => [...flattenTabs(layoutRef.current), ...(floatsRef.current ?? []).flatMap(f => flattenTabs(f))];
        const before = new Set(tabs().map(tab => tab.tid));
        addByClick(wkey, into, false, ownTab);
        setAssetsOpen(false);
        const added = tabs().find(tab => !before.has(tab.tid));
        if (added)
            focusWidget(added.tid, undefined, preserveFocus, true, true);
    }, [addByClick, focusWidget]);
    const savedTabOf = useCallback((wkey: string) => {
        const instance = toolOf(wkey), saved = !!instance && /^t_[a-z0-9]{1,40}$/.test(instance), widgets = loadWidgets();
        const tabs = [...flattenTabs(layoutRef.current), ...(floatsRef.current ?? []).flatMap(f => flattenTabs(f))];
        const bound = tabs.find(tab => tab.w === wkey || saved && (toolOf(tab.w) === instance || widgets[tab.tid]?.toolId === instance));
        if (bound || !saved || !instance)
            return { saved, instance, tab: bound };
        const shows = (key: string) => {
            if (instanceOf(key))
                return null;
            const i = key.indexOf(":"), legacy = LEGACY_KEYS[i < 0 ? key : key.slice(0, i)], rest = i < 0 ? "" : key.slice(i + 1);
            const preset = !legacy ? null : !rest ? legacy.preset : rest.startsWith(PRESET_REF) ? rest.slice(PRESET_REF.length) : null;
            if (!legacy || !preset)
                return null;
            return knownTools().filter(t => t.kind === legacy.kind && t.preset === preset)
                .sort((a, b) => a.position - b.position || a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))[0]?.id ?? null;
        };
        return { saved, instance, tab: tabs.find(tab => shows(tab.w) === instance) };
    }, []);
    const openSavedWidget = useCallback((wkey: string, into?: string) => {
        if (isItshaKey(wkey)) {
            setAssetsOpen(false);
            local_191911aaaab0(undefined);
            return;
        }
        const { saved, instance, tab: existing } = savedTabOf(wkey), widgets = loadWidgets();
        if (existing) {
            const bound = widgets[existing.tid];
            if (saved && instance && (bound?.toolId !== instance || bound?.home !== false))
                updateWidget(existing.tid, { toolId: instance, home: false });
            focusWidget(existing.tid, undefined, true, true, true);
            setAssetsOpen(false);
            return;
        }
        const panels = modeRef.current === "floating" ? floatsRef.current ?? [] : layoutPanels(layoutRef.current);
        const tabs = [...flattenTabs(layoutRef.current), ...(floatsRef.current ?? []).flatMap(f => flattenTabs(f))];
        const selected = tabs.find(tab => tab.tid === mobileTidState)?.panelUid;
        const focused = document.activeElement?.closest<HTMLElement>("[data-tw-uid]")?.dataset.twUid;
        const requested = into ?? focused ?? effMaxUidRef.current ?? selected;
        const host = !belowLayoutBreakpoint && requested && !additionIssue(panels, requested) ? requested : undefined;
        local_89d9db25a492(wkey, host, belowLayoutBreakpoint || !host, true);
    }, [local_89d9db25a492, focusWidget, belowLayoutBreakpoint, mobileTidState, savedTabOf]);
    const openHistory = useCallback((row: HistoryRow) => {
        if (isItshaKey(conversationKey(row))) {
            setAssetsOpen(false);
            local_191911aaaab0(row.id);
            return;
        }
        const local = local_4826ceb68e43([{ id: controls.activeId, name: controls.spaces.find(s => s.id === controls.activeId)?.name ?? 'Space', state: snapshotState() }]).get(row.id);
        const location = local ?? row.location;
        if (location) {
            local_786885962d37({ id: row.id, location });
            if (location.spaceId !== controls.activeId) {
                controls.onSwitch(location.spaceId);
                return;
            }
            if (focusWidget(location.widgetId, location.mode)) {
                updateWidget(location.widgetId, { sessionId: row.id });
                window.dispatchEvent(new CustomEvent('itsha-load-session', { detail: { widgetId: location.widgetId, sessionId: row.id } }));
                local_786885962d37(null);
                setAssetsOpen(false);
                return;
            }
        }
        local_89d9db25a492(conversationKey(row));
    }, [controls, focusWidget, local_89d9db25a492]);
    useEffect(() => {
        if (!local_748da17df7ac || local_748da17df7ac.location.spaceId !== controls.activeId)
            return;
        const row = local_748da17df7ac;
        local_786885962d37(null);
        const frame = requestAnimationFrame(() => {
            if (focusWidget(row.location.widgetId, row.location.mode)) {
                updateWidget(row.location.widgetId, { sessionId: row.id });
                window.dispatchEvent(new CustomEvent('itsha-load-session', { detail: { widgetId: row.location.widgetId, sessionId: row.id } }));
            }
        });
        return () => cancelAnimationFrame(frame);
    }, [controls.activeId, focusWidget]);
    useEffect(() => {
        const open = (e: Event) => {
            const detail = (e as CustomEvent<{
                id: string;
                local_9372c470eead?: string;
                local_a39a7ffad4a3?: string;
            }>).detail;
            if (!detail || !/^[0-9a-f-]{36}$/.test(detail.id))
                return;
            if (detail.local_a39a7ffad4a3 && /^[pu]_[a-z0-9-]+$/i.test(detail.local_a39a7ffad4a3)) {
                addByClick(`local_ac7c16fba407:${detail.local_a39a7ffad4a3}~c_${detail.id}`);
                return;
            }
            const suffix = detail.local_9372c470eead && /^[a-z0-9-]+$/.test(detail.local_9372c470eead) ? `~${detail.local_9372c470eead}` : '';
            if (!suffix) {
                setAssetsOpen(false);
                local_191911aaaab0(detail.id);
                return;
            }
            addByClick(`local_31e06f7d89fe:c_${detail.id}${suffix}`);
        };
        window.addEventListener("local_a7671693cd7f", open);
        return () => window.removeEventListener("local_a7671693cd7f", open);
    }, [addByClick]);
    useEffect(() => {
        const bind = (e: Event) => {
            const d = (e as CustomEvent<{
                wkey: string;
                panel: string;
                tab: string;
            }>).detail;
            if (d && isItshaKey(d.wkey)) {
                local_191911aaaab0(undefined);
                return;
            }
            if (!d || !/^[a-z]+:(?:create:)?[A-Za-z0-9_-]{1,80}(?:~[A-Za-z0-9_-]{1,80})?$/.test(d.wkey))
                return;
            if (spaceAccess().access !== "owner" && !false) {
                showCapacityNotice("Only the owner can add apps to this space.");
                return;
            }
            if (modeRef.current === "floating") {
                const now = floatsRef.current ?? [];
                if (!now.some((f) => f.uid === d.panel))
                    return;
                setFloats(mapFloat(now, d.panel, (f) => retab(f, d.panel, d.tab, d.wkey) as typeof f));
                return;
            }
            const cur = layoutRef.current;
            if (cur)
                setLayout(retab(cur, d.panel, d.tab, d.wkey));
        };
        window.addEventListener(BIND_EVENT, bind);
        return () => window.removeEventListener(BIND_EVENT, bind);
    }, [setFloats, setLayout, showCapacityNotice]);
    useEffect(() => {
        const open = (e: Event) => {
            const detail = (e as CustomEvent<{
                id: string;
                from?: string;
            }>).detail;
            if (!detail || !/^c_[a-z0-9]{1,32}$/.test(detail.id))
                return;
            local_89d9db25a492(`room:${detail.id}`, detail.from);
        };
        window.addEventListener(ROOM_EVENT, open);
        return () => window.removeEventListener(ROOM_EVENT, open);
    }, [local_89d9db25a492]);
    useEffect(() => {
        const remove = (e: Event) => {
            const detail = (e as CustomEvent<{
                tids?: unknown;
                toolIds?: unknown;
                previousTools?: ToolSummary[];
                namespace?: string;
                demoMine?: boolean;
            }>).detail;
            if (!detail || spaceAccess().access !== "owner" || (detail.namespace !== undefined && detail.namespace !== currentNamespace()))
                return;
            const mine = detail.demoMine === true;
            if (mine && (!isGuest() || autoBotPage() || isViewOnly()))
                return;
            let tids = detail.tids;
            if (mine && Array.isArray(detail.toolIds) && detail.toolIds.every(id => typeof id === "string")) {
                const ids = new Set<string>(detail.toolIds), widgets = loadWidgets();
                const previousTools = Array.isArray(detail.previousTools) ? detail.previousTools : knownTools();
                const tabs = [...flattenTabs(layoutRef.current), ...(floatsRef.current ?? []).flatMap(win => win.tabs)];
                tids = tabs.filter(tab => {
                    const id = demoMineToolId(tab, widgets, previousTools);
                    return id !== undefined && ids.has(id);
                }).map(tab => tab.tid);
            }
            if (!Array.isArray(tids) || !tids.length || !tids.every((t) => typeof t === "string"))
                return;
            const removing = new Set<string>(tids);
            let layout = layoutRef.current;
            stopClosedBackgroundMusic([...flattenTabs(layout), ...(floatsRef.current ?? []).flatMap(win => win.tabs)].filter(tab => removing.has(tab.tid)));
            for (const t of flattenTabs(layout))
                if (removing.has(t.tid))
                    layout = removeTab(layout, t.panelUid, t.tid);
            if (layout !== layoutRef.current)
                setLayout(layout);
            const windows = floatsRef.current;
            if (windows) {
                let next = windows;
                for (const f of windows)
                    for (const t of f.tabs)
                        if (removing.has(t.tid))
                            next = mapFloat(next, f.uid, (w) => removeTab(w, f.uid, t.tid));
                if (next !== windows)
                    setFloats(next);
            }
            if (mine) {
                const saved = persistedArrangement.current;
                saveLayout(layoutRef.current);
                if (!seedOnlyRef.current)
                    saveFloats(floatsRef.current);
                saveAutoArrange(autoArrangeRef.current);
                persistedArrangement.current = { layout: layoutRef.current, floats: seedOnlyRef.current ? saved.floats : floatsRef.current, autoArrange: autoArrangeRef.current };
                spaceSync.touch();
                spaceSync.flush();
            }
        };
        window.addEventListener(REMOVE_TABS_EVENT, remove);
        const appLimit = (e: Event) => {
            const d = (e as CustomEvent<{
                limit?: AppLimit;
                tid?: string;
                key?: string;
                namespace?: string;
            }>).detail;
            if (!d || (d.namespace !== undefined && d.namespace !== currentNamespace()))
                return;
            if (d.tid) {
                const tab = flattenTabs(layoutRef.current).find(t => t.tid === d.tid && t.w === d.key);
                if (!tab || spaceAccess().access !== "owner" || loadWidgets()[tab.tid]?.toolId)
                    return;
                remove(new CustomEvent(REMOVE_TABS_EVENT, { detail: { tids: [tab.tid] } }));
            }
            if (d.limit && !d.limit.gated)
                openAppLimit(d.limit);
        };
        window.addEventListener(APP_LIMIT_EVENT, appLimit);
        return () => { window.removeEventListener(REMOVE_TABS_EVENT, remove); window.removeEventListener(APP_LIMIT_EVENT, appLimit); };
    }, [setLayout, setFloats]);
    useEffect(() => {
        const open = (e: Event) => {
            const detail = (e as CustomEvent<ToolOpenDetail>).detail;
            if (!detail)
                return;
            const dry = detail.dryRun === true;
            if (dry)
                detail.placement = "open";
            const rawTarget = detail.target;
            const target = rawTarget?.kind === "flowchart" && !rawTarget.panelId && rawTarget.id && !rawTarget.id.startsWith("t_")
                ? { ...rawTarget, panelId: rawTarget.id } : rawTarget;
            if (target?.kind === "space" && target.widgetKey === "space") {
                const id = target.spaceId ?? target.id;
                if (dry || !id || !/^[a-z0-9_-]{1,80}$/i.test(id))
                    return;
                if (controls.spaces.some(space => space.id === id)) {
                    controls.onSwitch(id);
                    setAssetsOpen(false);
                    return;
                }
                const request = { userId: controls.userId, target: { ...target, spaceId: id }, expires: Date.now() + 20000 };
                queueToolOpen(request);
                void (async () => {
                    await spaceSync.saved();
                    const rows = await apiListSpacesFresh();
                    if (pendingToolOpen !== request || spaceAccess().spaceId !== controls.activeId)
                        return;
                    if (!rows?.some(space => space.id === id))
                        throw new Error("Space inventory unavailable");
                    spaceSync.receiveList(controls.userId, rows);
                })().catch(() => {
                    if (pendingToolOpen !== request)
                        return;
                    queueToolOpen(null);
                    showCapacityNotice(`${target.name} was saved. Open it from Spaces when the space reconnects.`);
                });
                return;
            }
            const documentPanel = !!target && MAKERS.some(m => new RegExp(`^${m.base}:t_[a-z0-9]{1,40}$`).test(target.widgetKey));
            const utility = target?.kind === "utility" && isLocalUtility(target.widgetKey);
            if (target && (documentPanel || utility || target.kind === "flowchart" && (target.widgetKey === "flowchart" || /^flowcharts:t_[a-z0-9]{1,40}$/.test(target.widgetKey)))
                && typeof target.spaceId === "string" && /^[a-z0-9_-]{1,80}$/i.test(target.spaceId)
                && typeof target.panelId === "string" && /^[a-z0-9_-]{1,80}$/i.test(target.panelId)) {
                if (dry)
                    return;
                if (target.spaceId === controls.activeId && focusWidget(target.panelId, undefined, true, true, true)) {
                    setAssetsOpen(false);
                    return;
                }
                queueToolOpen({ userId: controls.userId, target, expires: Date.now() + 20000 });
                if (target.spaceId !== controls.activeId && controls.spaces.some(space => space.id === target.spaceId)) {
                    controls.onSwitch(target.spaceId);
                    return;
                }
                void (async () => {
                    await spaceSync.saved();
                    await spaceSync.refresh(false);
                })().catch(() => { queueToolOpen(null); showCapacityNotice(`${target.name} could not be opened. Try again when the space reconnects.`); });
                return;
            }
            if (target?.kind === "local_e6f0a1fbb43c" && target.widgetKey === "local_e6f0a1fbb43c") {
                if (dry) {
                    if (!savedTabOf("local_e6f0a1fbb43c").tab)
                        detail.placement = "add";
                    return;
                }
                openSavedWidget("local_e6f0a1fbb43c", detail.from);
                return;
            }
            if (target && utility) {
                if (dry) {
                    if (!savedTabOf(target.widgetKey).tab)
                        detail.placement = "add";
                    return;
                }
                openSavedWidget(target.widgetKey, detail.from);
                return;
            }
            if (target?.spaceId === controls.activeId && typeof target.panelId === "string"
                && [...flattenTabs(layoutRef.current), ...(floatsRef.current ?? []).flatMap(f => flattenTabs(f))].some(tab => tab.tid === target.panelId)) {
                if (dry)
                    return;
                if (focusWidget(target.panelId, undefined, true, true, true)) {
                    setAssetsOpen(false);
                    return;
                }
            }
            const wkey = detail.wkey ?? (target?.id && /^[a-z]+$/.test(target.widgetKey) ? `${target.widgetKey}:${target.id}` : target?.widgetKey);
            if (typeof wkey !== "string" || !/^[a-z]+:t_[a-z0-9]{1,40}(~w_[0-9a-f-]{36})?$/.test(wkey))
                return;
            if (dry) {
                if (!savedTabOf(wkey).tab)
                    detail.placement = "add";
                return;
            }
            openSavedWidget(wkey, detail.from);
        };
        window.addEventListener(TOOL_OPEN_EVENT, open);
        return () => window.removeEventListener(TOOL_OPEN_EVENT, open);
    }, [openSavedWidget, savedTabOf, controls.userId, controls.activeId, controls.spaces, controls.onSwitch, showCapacityNotice, focusWidget]);
    useEffect(() => {
        const open = (e: Event) => {
            const detail = (e as CustomEvent<Local_e9a8659a5be4>).detail;
            if (!detail || (!detail.probe && !detail.wkey.startsWith("local_98d4c9cb1e33:")))
                return;
            detail.handled = true;
            if (detail.probe)
                return;
            const tabs = [...flattenTabs(layoutRef.current), ...(floatsRef.current ?? []).flatMap(f => flattenTabs(f))];
            const existing = tabs.find(t => t.w === detail.wkey);
            if (existing)
                focusWidget(existing.tid, undefined, true, true, true);
            else
                addByClick(detail.wkey, detail.from);
        };
        window.addEventListener(Local_e7a12f4db85e, open);
        return () => window.removeEventListener(Local_e7a12f4db85e, open);
    }, [focusWidget, addByClick]);
    useEffect(() => {
        const request = pendingToolOpen;
        if (!request)
            return;
        if (request.userId !== controls.userId || request.expires < Date.now()) {
            queueToolOpen(null);
            return;
        }
        const target = request.target;
        if (!controls.spaces.some(space => space.id === target.spaceId))
            return;
        if (target.spaceId !== controls.activeId) {
            controls.onSwitch(target.spaceId!);
            return;
        }
        if (target.kind === "space") {
            queueToolOpen(null);
            setAssetsOpen(false);
            return;
        }
        if (target.panelId && focusWidget(target.panelId, undefined, true, true, true)) {
            queueToolOpen(null);
            setAssetsOpen(false);
        }
    }, [controls.userId, controls.activeId, controls.spaces, controls.onSwitch, focusWidget, layout, floatList]);
    useEffect(() => {
        const open = (e: Event) => {
            const detail = (e as CustomEvent<{
                id: string;
                from?: string;
                photo?: boolean;
            }>).detail;
            if (!detail || !local_0d9869654b15(detail.id))
                return;
            addByClick(`${detail.photo && isCustomId(detail.id) ? "img" : "local_ac7c16fba407"}:${detail.id}`, detail.from);
            setAssetsOpen(false);
        };
        window.addEventListener(Local_3f8fe9e8c03e, open);
        return () => window.removeEventListener(Local_3f8fe9e8c03e, open);
    }, [addByClick]);
    const createAndAdd = useCallback(async (input: {
        kind: ToolKind;
        preset?: string;
        name?: string;
        options?: ToolOptions;
    }) => {
        if (blockAppCreate(input.kind, "app-limit"))
            return false as const;
        const issue = additionIssue(modeRef.current === "floating" ? floatsRef.current ?? [] : layoutPanels(layoutRef.current), pickerFor);
        if (issue) {
            showCapacityNotice(issue);
            throw new Error(issue);
        }
        const placed = tabsIn(modeRef.current === "floating" ? floatsRef.current ?? [] : layoutPanels(layoutRef.current));
        if (blockFreeTabs(placed, placed + (countedFreeApp(BASE_KEY_OF[input.kind]) ? 1 : 0), "app-limit"))
            return false as const;
        const namespace = currentNamespace();
        const res = await fetch("/api/v1/tools", {
            method: "POST", headers: { "content-type": "application/json" }, credentials: "same-origin",
            body: JSON.stringify(input),
        });
        if (!res.ok) {
            const said = await res.json().catch(() => null);
            if (res.status === 402 && (said?.code === "free_limit" || said?.code === "plan_required"))
                return false as const;
            const limit = appLimitRefusal(res.status, said);
            if (limit) {
                if (namespace === currentNamespace()) {
                    if (!limit.gated)
                        openAppLimit(limit);
                    void refreshTools();
                }
                return false as const;
            }
            throw new Error(res.status === 402 ? said?.error ?? "An active plan is needed to create something new." : "Could not create this app. Try again.");
        }
        const { tool } = (await res.json()) as {
            tool: ToolSummary;
        };
        rememberTool(tool);
        noteTool(tool);
        const placedTab = addForPicker(toolKey(tool));
        if (!placedTab)
            throw new Error("This app was saved in My Apps. Close a tab to add it to this space.");
        return typeof placedTab === "string" ? placedTab : undefined;
    }, [addForPicker, pickerFor, showCapacityNotice]);
    const setFavourite = useCallback(async (id: string, favourite: boolean) => {
        setToolList((xs) => xs.map((t) => (t.id === id ? { ...t, favourite } : t)));
        try {
            const res = await fetch(`/api/v1/tools/${encodeURIComponent(id)}`, {
                method: "PATCH", headers: { "content-type": "application/json" }, credentials: "same-origin",
                body: JSON.stringify({ favourite }),
            });
            if (!res.ok)
                throw new Error(String(res.status));
        }
        catch {
            setToolList((xs) => xs.map((t) => (t.id === id ? { ...t, favourite: !favourite } : t)));
        }
    }, []);
    const setMobileBp = useCallback((n: number) => setMobileBpState(saveMobileBp(n)), []);
    const chooseWorkspaceView = (next: DefaultSpaceView, scope: "all" | "workspace" = "workspace") => {
        if (scope === "all")
            spaceNavigation.setDefaultView(next);
        else
            spaceNavigation.setSpaceView(controls.activeId, next === "tabbed" ? "deck" : next);
        return true;
    };
    const layoutForSpace = (id: string): {
        view: SpaceView;
        override: SpaceView | null;
    } => {
        const override = spaceNavigation.spaceViews[id] ?? null;
        const selected = override ?? spaceNavigation.defaultView;
        const tabbed = smallScreen || belowLayoutBreakpoint || selected === "tabbed" || (selected === "deck" && spaceNavigation.defaultView === "tabbed");
        return { override, view: tabbed ? "tabbed" : selected ?? DEFAULT_BOARD_VIEW };
    };
    const defaultLayoutView: DefaultSpaceView = spaceNavigation.defaultView ?? DEFAULT_BOARD_VIEW;
    const [entry] = useState(() => {
        const audience = onboardingAudience();
        const boardEmpty = !flattenTabs(layoutRef.current).length && !floatsRef.current?.some(f => f.tabs.length);
        if (isPublicView())
            return { audience, boardEmpty, onboarding: false, reminder: false };
        const onboarding = shouldOpenOnboarding({ audience, userId: controls.userId, boardOwner,
            boardEmpty });
        return { audience, boardEmpty, onboarding, reminder: !onboarding && shouldShowSignInReminder(audience) };
    });
    const [authOnLoad] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("auth"));
    const [resetOnLoad] = useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("onboarding") === "true");
    const resetHandled = useRef(false);
    const [wizardOpen, setWizardOpen] = useState(entry.onboarding && !authOnLoad && !resetOnLoad);
    const [reminderOpen, setReminderOpen] = useState(entry.reminder && !authOnLoad && !resetOnLoad);
    useEffect(() => {
        if (isPublicView())
            return;
        let live = true, authDeferred = authOnLoad;
        const decide = async () => {
            try {
                await syncOnboarding(entry.audience, controls.userId);
            }
            catch {
                return;
            }
            if (!live)
                return;
            if (resetOnLoad && !resetHandled.current) {
                resetHandled.current = true;
                if (!isViewOnly())
                    resetOnboarding(entry.audience, controls.userId);
                const url = new URL(window.location.href);
                url.searchParams.delete("onboarding");
                window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
                setReminderOpen(false);
                authDeferred = false;
            }
            if (authDeferred)
                return;
            const open = shouldOpenOnboarding({ audience: entry.audience, userId: controls.userId, boardOwner, boardEmpty: entry.boardEmpty });
            if (open)
                setReminderOpen(false);
            setWizardOpen(open);
        };
        const resume = () => { authDeferred = false; void decide(); };
        const retry = () => { void decide(); };
        const preferenceChanged = (event: Event) => {
            if ((event as CustomEvent).detail?.key === "onboarded")
                void decide();
        };
        void decide();
        window.addEventListener("itsha:auth-closed", resume);
        window.addEventListener("online", retry);
        window.addEventListener("itsha-preferences", preferenceChanged);
        return () => { live = false; window.removeEventListener("itsha:auth-closed", resume); window.removeEventListener("online", retry); window.removeEventListener("itsha-preferences", preferenceChanged); };
    }, [entry.audience, entry.boardEmpty, controls.userId, boardOwner, authOnLoad, resetOnLoad]);
    const closeWizard = useCallback(() => {
        finishOnboarding(entry.audience, controls.userId);
        setWizardOpen(false);
    }, [entry.audience, controls.userId]);
    const closeReminder = useCallback(() => setReminderOpen(false), []);
    const welcomeBoard = useRef("");
    const welcomeTabs = useRef<MobileGroup[] | null>(null);
    const boardTabIds = () => [...flattenTabs(layoutRef.current), ...(floatsRef.current ?? []).flatMap(f => f.tabs)].map(t => t.tid).sort().join(",");
    const applyWelcome = (draft: WelcomeArrangement) => {
        const width = shellWRef.current || rootRef.current?.clientWidth || window.innerWidth;
        const notesKey = presetKey("note", "pages");
        const placedKey = (key: string) => key === "notes" ? notesKey : key;
        const placeTabs = (tabs: {
            tid: string;
            w: string;
        }[]) => tabs.map(tab => ({ ...tab, w: placedKey(tab.w) }));
        const placeLayout = (node: LayoutNode): LayoutNode => node.t === "w"
            ? { ...node, tabs: placeTabs(node.tabs) } : { ...node, kids: node.kids.map(placeLayout) };
        const isNotesPick = (key: string) => key === "notes" || key === notesKey || key === "notes:preset:pages"
            || toolList.some(tool => tool.kind === "note" && tool.preset === "pages" && toolKey(tool) === key);
        const occupied = (flattenTabs(layoutRef.current).length > 0 || !!floatsRef.current?.some(f => f.tabs.length)) && boardTabIds() !== welcomeBoard.current;
        if (!occupied && draft.layout) {
            const keys = flattenTabs(draft.layout).map(t => t.w);
            if (!boardOwner || keys.length > PICK_COUNT || new Set(keys).size !== keys.length ||
                keys.some(k => !(ONBOARDING_TOOLS as readonly string[]).includes(k) || widgetGate(placedKey(k))))
                return false;
            const next = placeLayout(draft.layout);
            if (!setLayout(next))
                return false;
            if (draft.view === "floating") {
                const measured = boardSize("floating");
                const size = mobile ? { width: Math.max(320, width - 80), height: Math.max(300, window.innerHeight - 80) }
                    : measured ?? { width: 1200, height: 800 };
                const windows = layoutPanels(next).map(p => {
                    const pos = draft.positions[(isNotesPick(p.tabs[0].w) ? "notes" : p.tabs[0].w) as keyof typeof draft.positions];
                    const w = Math.min(size.width, Math.max(240, size.width * pos.w));
                    const h = Math.min(size.height, Math.max(150, size.height * pos.h));
                    return { ...p, x: pos.x * (size.width - w), y: pos.y * (size.height - h), w, h };
                });
                if (!placeFloats(windows))
                    return false;
            }
            saveLayout(layoutRef.current);
            if (floatsRef.current)
                saveFloats(floatsRef.current);
            welcomeBoard.current = boardTabIds();
        }
        if (draft.view === "tabbed" && draft.tabs?.length) {
            const cell = (t: {
                tid: string;
                w: string;
            }) => ({ t: "w" as const, uid: `mobile-preview-${t.tid}`, active: 0, tabs: [t] });
            const asGroups = (tabs: NonNullable<WelcomeArrangement["tabs"]>): MobileGroup[] => tabs.map(g => ({ id: `mobile-tab-${g.tabs[0].tid}`, labelTid: g.tabs[0].tid,
                layout: g.tabs.length > 1 ? { t: "s" as const, uid: `mobile-split-${g.tabs[0].tid}`, dir: g.dir, kids: g.tabs.map(cell), sizes: g.tabs.map(() => 1) } : cell(g.tabs[0]) }));
            if (!occupied && draft.layout)
                welcomeTabs.current = asGroups(draft.tabs.map(g => ({ ...g, tabs: placeTabs(g.tabs) })));
            else {
                const used = new Set<string>();
                const take = (w: string) => {
                    const t = mobileMembers.find(x => (w === "notes" ? isNotesPick(x.w) : x.w === w) && !used.has(x.tid));
                    if (t)
                        used.add(t.tid);
                    return t ? { tid: t.tid, w: t.w } : null;
                };
                const arranged = draft.tabs.map(g => ({ dir: g.dir, tabs: g.tabs.map(t => take(t.w)).filter(t => !!t) })).filter(g => g.tabs.length);
                if (arranged.length)
                    mobileLayout.onChange([...asGroups(arranged), ...reconcileMobileGroups(mobileLayout.groups, mobileMembers.filter(t => !used.has(t.tid)))], true);
            }
        }
        if (!chooseWorkspaceView(draft.view))
            return false;
        spaceSync.touch();
        return true;
    };
    const openKeys = useMemo(() => {
        const s = new Set<string>();
        const walk = (n: LayoutNode | null) => {
            if (!n)
                return;
            if (isPanel(n))
                n.tabs.forEach((t) => s.add(t.w));
            else
                n.kids.forEach(walk);
        };
        if (mode === "floating")
            floatList.forEach(walk);
        else
            walk(layout);
        const all = [...flattenTabs(layout), ...floatList.flatMap(f => flattenTabs(f))];
        if (mobile)
            all.forEach(t => s.add(t.w));
        if (all.some(t => t.w === "focusmusic"))
            s.add("focusmusic");
        if (all.some(t => isItshaKey(t.w)))
            s.add("local_31e06f7d89fe");
        return s;
    }, [floatList, layout, mode, mobile]);
    const tabLabelVersion = useToolLabels();
    const mobileTabs = useMemo(() => {
        const live = mode === "floating"
            ? floatList.reduce<FlatTab[]>((acc, f) => flattenTabs(f, acc), [])
            : flattenTabs(layout);
        void tabLabelVersion;
        const shown = (t: FlatTab) => widgetLabel(t.w, byKey(t.w)?.name || t.w, t.tid);
        const total = new Map<string, number>();
        for (const t of live)
            total.set(shown(t), (total.get(shown(t)) || 0) + 1);
        const seen = new Map<string, number>();
        for (const t of live) {
            const label = shown(t);
            if (t.w !== "focusmusic" && (total.get(label) || 0) > 1) {
                const n = (seen.get(label) || 0) + 1;
                seen.set(label, n);
                t.dup = n;
            }
            else
                t.dup = undefined;
        }
        const byTid = new Map(live.map((t) => [t.tid, t]));
        const out: FlatTab[] = [];
        for (const tid of mobileOrder) {
            const t = byTid.get(tid);
            if (t) {
                out.push(t);
                byTid.delete(tid);
            }
        }
        for (const t of live)
            if (byTid.has(t.tid))
                out.push(t);
        return out;
    }, [floatList, layout, mobileOrder, mode, tabLabelVersion]);
    const mobileMembers = useMemo(() => {
        const all = new Map(mobileTabs.map(t => [t.tid, t]));
        for (const tab of [...flattenTabs(layout), ...floatList.flatMap(f => flattenTabs(f))]) {
            if (!all.has(tab.tid))
                all.set(tab.tid, tab);
        }
        return [...all.values()];
    }, [mobileTabs, layout, floatList]);
    const inputTargets = useMemo(() => (mobile || deck ? mobileMembers : mobileTabs).map(tab => ({ tid: tab.tid, wkey: tab.w })), [mobile, deck, mobileMembers, mobileTabs]);
    const universalWidget = useWidgetOn("universal-input");
    const mobileLayout = useMobileLayout(mobileMembers, controls.userId, controls.activeId);
    const applyMobileLayout = mobileLayout.onChange;
    useEffect(() => {
        const groups = welcomeTabs.current;
        if (!groups)
            return;
        const open = new Set(mobileMembers.map(t => t.tid));
        if (!groups.every(g => flattenTabs(g.layout).every(t => open.has(t.tid))))
            return;
        welcomeTabs.current = null;
        applyMobileLayout(groups, true);
    }, [mobileMembers, applyMobileLayout]);
    const deckOrder = useDeckOrder(controls.userId, controls.activeId, mobileLayout.groups);
    const presentedGroups = deck ? deckOrder.groups : mobileLayout.groups;
    const mobileNav = useMemo(() => mobileGroupTabs(presentedGroups, mobileMembers), [presentedGroups, mobileMembers]);
    const deckDrop = useDeckDrop({
        enabled: deck, root: rootRef, content: areaRef,
        canDrop: d => !!(d.moveUid || d.movePanel) || boardOwner && !isViewOnly() && !(d.incoming?.tabs ?? [{ w: d.widget }]).some(tab => widgetGate(tab.w)),
        onDrop: (d, beforeId) => {
            if (d.moveUid || d.movePanel) {
                const source = d.deckTabs ? mobileMembers.filter(tab => d.deckTabs!.some(member => member.tid === tab.tid && member.w === tab.w))
                    : d.tid ? mobileMembers.filter(tab => tab.tid === d.tid) : mobileMembers.filter(tab => tab.panelUid === (d.movePanel ?? d.moveUid));
                if (source.length)
                    deckOrder.insert(source.map(tab => tab.tid), beforeId);
                return;
            }
            if (!boardOwner || isViewOnly())
                return;
            if (d.incoming) {
                const carry = getPanelSpaceDrag(controls.userId);
                if (!carry)
                    return;
                if (carry.source.id === controls.activeId) {
                    deckOrder.insert(d.incoming.tabs.map(tab => tab.tid), beforeId);
                    return;
                }
                if (d.incoming.tabs.some(tab => widgetGate(tab.w)) || !canPlacePanelRef.current(carry))
                    return;
                const incoming = d.incoming, measured = boardSize(mode);
                const size = { width: Math.max(1200, measured?.width ?? 0), height: Math.max(800, measured?.height ?? 0) };
                const accepted = mode === "floating"
                    ? setFloats([...(floatsRef.current ?? []), { ...incoming, ...cascade((floatsRef.current ?? []).length, size.width, size.height) }])
                    : setLayout(arrangeTiles([...layoutPanels(layoutRef.current), incoming], size.width, size.height));
                if (!accepted)
                    return;
                deckOrder.insert(incoming.tabs.map(tab => tab.tid), beforeId);
                setMobileTid(incoming.tabs[0].tid);
                savePanelArrival(carry, incoming);
                return;
            }
            const previous = new Set([...flattenTabs(layoutRef.current), ...(floatsRef.current ?? []).flatMap(win => win.tabs)].map(tab => tab.tid));
            if (!addByClick(d.widget, undefined, true, false, !!appDragIntent(d)))
                return;
            const added = [...new Set([...flattenTabs(layoutRef.current), ...(floatsRef.current ?? []).flatMap(win => win.tabs)].filter(tab => !previous.has(tab.tid)).map(tab => tab.tid))];
            if (added.length) {
                const intent = appDragIntent(d);
                for (const tid of added)
                    beginNewApp(tid, d.widget, intent);
                if (intent)
                    closePicker();
                deckOrder.insert(added, beforeId);
                setMobileTid(added[0]);
            }
        },
    });
    useLayoutEffect(() => { deckDropApi.current = deckDrop.api; return () => { deckDropApi.current = null; }; }, [deckDrop.api]);
    useEffect(() => {
        if (deck && deckOrder.saveFailed)
            showCapacityNotice("Deck order is kept for this session, but could not be saved on this device.");
    }, [deck, deckOrder.saveFailed, showCapacityNotice]);
    const lastMobileGroupId = useRef<string | null>(null);
    const activeMobileGroup = useMemo(() => presentedGroups.find(g => flattenTabs(g.layout).some(t => t.tid === mobileTidState))
        || presentedGroups.find(g => g.id === lastMobileGroupId.current)
        || presentedGroups[0], [presentedGroups, mobileTidState]);
    useLayoutEffect(() => { lastMobileGroupId.current = activeMobileGroup?.id ?? null; }, [activeMobileGroup]);
    const mobileTid = mobile ? activeMobileGroup?.labelTid ?? null : null;
    useEffect(() => {
        const report = () => {
            if (!boardPainted || (mobile && mobileMenu))
                return;
            const panels = mobile ? layoutPanels(activeMobileGroup?.layout ?? null) : mode === "floating" ? floats ?? [] : layoutPanels(layout);
            const panel = panels.find(p => p.uid === analyticsFrontUid.current)
                ?? (mobile ? panels.find(p => p.tabs.some(t => t.tid === mobileTidState))
                    ?? panels.find(p => p.tabs.some(t => t.tid === mobileTid)) : undefined);
            const tab = panel?.tabs[panel.active];
            if (tab)
                trackAppOpen(tab.w);
        };
        report();
        window.addEventListener(GA_CONSENT_CHANGED, report);
        return () => window.removeEventListener(GA_CONSENT_CHANGED, report);
    }, [boardPainted, mobile, mobileMenu, mobileTid, mobileTidState, activeMobileGroup, mode, layout, floats]);
    const liveWallpaper = wallReady && (["snow", "droplets", "rain", "galaxy", "custom"].includes(shownWall) || shownWall.startsWith("fm-") || isSceneWall(shownWall));
    const mobileFrames = useMemo(() => {
        if (!mobile)
            return null;
        const frames: Record<string, NavbarProjectedRect> = {};
        if (!activeMobileGroup)
            return frames;
        const boxes = layoutRects(activeMobileGroup.layout, mobileArea.w, mobileArea.h, MOBILE_PANEL_GAP);
        const slopes = layoutRects(activeMobileGroup.layout, 1, 1, 0);
        for (const tab of flattenTabs(activeMobileGroup.layout)) {
            const box = boxes.get(tab.panelUid);
            if (box)
                frames[tab.tid] = { ...box, navSlope: slopes.get(tab.panelUid) };
        }
        return frames;
    }, [mobile, activeMobileGroup, mobileArea]);
    const previewMobileSize = useCallback((next: LayoutNode | null) => {
        if (!mobile || !activeMobileGroup || !areaRef.current)
            return;
        const shown = next ?? activeMobileGroup.layout;
        const boxes = layoutRects(shown, mobileArea.w, mobileArea.h, MOBILE_PANEL_GAP);
        const slopes = layoutRects(shown, 1, 1, 0);
        const frames = new Map(flattenTabs(shown).map(tab => [tab.tid, { box: boxes.get(tab.panelUid), slope: slopes.get(tab.panelUid) }]));
        for (const pane of areaRef.current.querySelectorAll<HTMLElement>("[data-mobile-pane]")) {
            const frame = frames.get(pane.dataset.twTid || "");
            if (!frame?.box)
                continue;
            if (pane.hasAttribute("data-pane-parked"))
                continue;
            const style = navbarProjectedStyle({ ...frame.box, navSlope: frame.slope });
            for (const key of ["left", "top", "width", "height"] as const) {
                if (pane.style[key] !== style[key])
                    pane.style[key] = style[key];
            }
        }
    }, [mobile, activeMobileGroup, mobileArea]);
    const mobileSelect = useCallback((t: FlatTab) => {
        const group = presentedGroups.find(g => flattenTabs(g.layout).some(tab => tab.tid === t.tid));
        const live = [...flattenTabs(layoutRef.current), ...(floatsRef.current ?? []).flatMap(win => win.tabs)];
        if (!live.some(tab => tab.tid === t.tid && tab.w === t.w))
            return;
        openNavigation(null, () => {
            const root = rootRef.current;
            const selectedTab = () => root?.querySelector<HTMLElement>(`button[data-mtid="${CSS.escape(t.tid)}"], [data-mtid="${CSS.escape(t.tid)}"] > [role="tab"]`);
            const activePane = document.activeElement?.closest<HTMLElement>(".tw-pb-tab[data-tw-tid]");
            const stays = group && activePane && flattenTabs(group.layout).some(tab => tab.tid === activePane.dataset.twTid);
            if (activePane && !stays && activePane.dataset.twTid !== t.tid) {
                if (!handoffFocus(selectedTab(), activePane))
                    handoffFocus(root, activePane);
            }
            setMobileTid(t.tid);
            setMobileMenu(false);
            if (root && document.activeElement === root)
                requestAnimationFrame(() => requestAnimationFrame(() => {
                    const tab = selectedTab();
                    if (root.isConnected && document.activeElement === root && tab?.getAttribute("aria-selected") === "true")
                        handoffFocus(tab, root);
                }));
        });
    }, [setMobileTid, presentedGroups]);
    const local_d7ad2bf69d94 = useRef(focusWidget);
    useLayoutEffect(() => { local_d7ad2bf69d94.current = focusWidget; }, [focusWidget]);
    const local_4061dab86775 = useCallback((tid: string, selected: () => void) => {
        openNavigation(null, () => {
            if (local_d7ad2bf69d94.current(tid, undefined, true, false))
                selected();
        });
    }, []);
    const beginDeckPanelDrag = useCallback((event: ReactPointerEvent<HTMLElement>, tab: MobileGroupTab) => {
        if (!deck || !boardOwner || isViewOnly() || event.button !== 0 || !event.isPrimary)
            return;
        const current = mobileNav.find(group => group.groupId === tab.groupId);
        if (!current || current.tid !== tab.tid)
            return;
        beginDrag(event, { moveUid: current.panelUid, tid: current.tid, widget: current.w, count: current.members.length,
            deckTabs: current.members.map(member => ({ tid: member.tid, w: member.w })) });
    }, [deck, boardOwner, mobileNav, beginDrag]);
    const deckDragSelect = useCallback((tab: MobileGroupTab) => setMobileTid(tab.tid), [setMobileTid]);
    const deckPanelAppearance = useCallback((tab: MobileGroupTab) => {
        const deckTab = rootRef.current?.querySelector<HTMLElement>(`[data-mtid="${CSS.escape(tab.tid)}"]`);
        handoffFocus(deckTab?.querySelector<HTMLElement>('[role="tab"]'), deckTab);
        openNavigation(null, () => {
            setMobileTid(tab.tid);
            setMobileMenu(false);
            openPanelAppearance(tab.w, tab.tid);
        });
    }, [setMobileTid]);
    const closeDeckPanel = useCallback((tab: MobileGroupTab) => {
        if (!boardOwner || isViewOnly())
            return;
        openNavigation(null, () => {
            if (spaceAccess().access !== "owner" || isViewOnly())
                return;
            window.dispatchEvent(new CustomEvent(REMOVE_TABS_EVENT, {
                detail: { tids: tab.members.map(member => member.tid) },
            }));
        });
    }, [boardOwner]);
    const draggingTids = useMemo(() => {
        if (!drag)
            return NO_TIDS;
        if (drag.deckTabs)
            return drag.deckTabs.map(tab => tab.tid);
        if (drag.movePanel) {
            const p = findByUid(layout, drag.movePanel);
            return p && isPanel(p) ? p.tabs.map((t) => t.tid) : [];
        }
        return drag.tid ? [drag.tid] : [];
    }, [drag, layout]);
    const geometryHolds = useMemo(() => {
        if (!drag || !zone)
            return false;
        if (zone.side !== "tab" || zone.targetUid === "root" || zone.targetUid === "empty")
            return false;
        if (drag.movePanel)
            return false;
        if (!drag.moveUid)
            return true;
        if (drag.moveUid === zone.targetUid)
            return true;
        if (zone.slot)
            return true;
        const src = findByUid(layout, drag.moveUid);
        return (src && isPanel(src) ? src.tabs.length : 0) > 1;
    }, [drag, zone, layout]);
    const preview = useMemo(() => (drag && zone ? buildPreview(layout, drag, zone) : null), [drag, zone, layout]);
    const stripUp = preview?.strip?.uid ?? null;
    useLayoutEffect(() => {
        const live = dragRef.current;
        if (!stripUp || !live || modeRef.current === "floating")
            return;
        tiledHit(live, posRef.current.x, posRef.current.y);
    }, [stripUp, tiledHit]);
    const tree = useMemo(() => (layout ? (<Node node={layout} onClose={closePanel} onCloseTab={closeTab} onActivate={activateFromTab} onAdd={openPicker} onMove={beginDrag} onMovePanel={beginPanelDrag} onResize={resizePair} onMax={toggleMax} draggingTids={draggingTids} maxUid={mobile ? null : effMaxUid} mobileTid={mobile ? mobileTid : null} mobileFrames={mobileFrames}/>) : null), [layout, closePanel, closeTab, activateFromTab, openPicker, beginDrag, beginPanelDrag,
        resizePair, toggleMax, draggingTids, effMaxUid, mobile, mobileTid, mobileFrames]);
    const dragMeta = drag ? byKey(drag.widget) : null;
    const toggleWorkspacePeople = (id: string) => {
        const target = controls.spaces.find(space => space.id === id);
        if (!target || (target.access === "owner" && target.members.length === 0))
            return;
        if (id === controls.activeId && peopleOpen) {
            setPeek(null);
            setPeopleOpen(false);
            return;
        }
        openNavigation(null, () => {
            if (id !== controls.activeId) {
                requestWorkspacePeople(controls.userId, id);
                controls.onSwitch(id);
                return;
            }
            setPeek(null);
            setPeopleOpen(true);
        });
    };
    const navSpaces = useMemo(() => spaceNavigation.spaces.filter((space): space is import("./spaces.ts").Space => "state" in space), [spaceNavigation.spaces]);
    const navSpaceOrder = useMemo(() => spaceNavigation.spaces.map(space => space.id), [spaceNavigation.spaces]);
    const activeLayoutMemo = useMemo(() => ({ layout, floats, mode }), [layout, floats, mode]);
    const spaceMenuRefs = useRef({ activeSpace, toggleWorkspacePeople, controls, layoutForSpace, boardSize, autoArrange: () => { } });
    spaceMenuRefs.current.activeSpace = activeSpace;
    spaceMenuRefs.current.toggleWorkspacePeople = toggleWorkspacePeople;
    spaceMenuRefs.current.controls = controls;
    spaceMenuRefs.current.layoutForSpace = layoutForSpace;
    spaceMenuRefs.current.boardSize = boardSize;
    const onBackPeople = useCallback(() => { setMobileMenu(false); setPeek(null); setPeopleOpen(false); }, []);
    const onNavbarOpen = useCallback(() => setMobileMenu(false), []);
    const onSpacePeople = useCallback((id: string) => spaceMenuRefs.current.toggleWorkspacePeople(id), []);
    const onSpaceAppearance = useCallback((id: string) => {
        const c = spaceMenuRefs.current.controls;
        if (id === c.activeId) {
            window.dispatchEvent(new CustomEvent("itsha-open-menu", { detail: { view: "appearance", workspaceOnly: true } }));
            return;
        }
        openNavigation(null, () => { requestWorkspaceAppearance(c.userId, id); c.onSwitch(id); });
    }, []);
    const onSpaceArrange = useCallback((id: string) => {
        const r = spaceMenuRefs.current;
        if (id === r.controls.activeId) {
            r.autoArrange();
            return;
        }
        const target = r.controls.spaces.find(s => s.id === id);
        const view = r.layoutForSpace(id).view;
        const targetMode = view === "tiled" || view === "floating" ? view : target?.state.mode ?? "tiled";
        const size = target && r.boardSize(targetMode);
        if (size)
            r.controls.onArrangeSpace(id, size.width, size.height, targetMode);
    }, []);
    const spaceMenu = (<SpaceMenuHost store={navbarHostStore} tabbed={shellMobile} onBackPeople={onBackPeople} pendingSpaces={controls.pendingSpaces} inventoryState={controls.inventoryState} onRetryInventory={controls.onRetryInventory} spaces={navSpaces} spaceOrder={navSpaceOrder} navbarPosition={navbarPosition} navbarOnly onNavbarOpen={onNavbarOpen} onReorder={spaceNavigation.move} canChooseLayout={!shellMobile && desktopWidth} layoutForSpace={layoutForSpace} onSpaceView={spaceNavigation.setSpaceView} activeId={controls.activeId} activeLayout={activeLayoutMemo} busy={controls.busy} onSwitch={controls.onSwitch} onPeople={onSpacePeople} peopleOpen={peopleOpen} onAppearance={onSpaceAppearance} onCreate={controls.onCreate} onRename={controls.onRename} onDelete={controls.onDelete} onLeave={controls.onLeave} sharedLayout={controls.sharedLayout} onDismissShared={controls.onDismissShared} tools={tools} userId={controls.userId} onMembers={controls.onMembers} onArrange={onSpaceArrange}/>);
    const appearanceMenu = <AppearanceMenuButton host={appearanceHost} assetsOpen={assetsOpen} shellMobile={shellMobile} closeAssets={closeAssets}/>;
    const assetsMenu = <AssetsMenuButton host={appearanceHost} assetsOpen={assetsOpen} local_885ff65ec7d1={local_885ff65ec7d1} shellMobile={shellMobile} closeAssets={closeAssets}/>;
    const moreMenu = <button className="tw-grid tw-navigation-action" aria-label="More" data-nav-tooltip="Activity, notifications and assets" onClick={() => window.dispatchEvent(new CustomEvent("itsha-open-menu", { detail: { view: "menu" } }))}><WIcon d="M5 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2M12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2M19 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2"/><span>More</span></button>;
    const guestTab = isGuest();
    const userMenu = useMemo(() => userLabel ? <UserMenu label={userLabel} menuItem active={mobileMenu || assetsOpen}/> : null, [userLabel, mobileMenu, assetsOpen]);
    const accountPanel = useMemo(() => userLabel ? <UserMenu label={userLabel} panel/> : null, [userLabel]);
    const isShared = !!activeSpace && (activeSpace.access !== "owner" || activeSpace.members.length > 0);
    useEffect(() => {
        if (!isShared) {
            setPeopleOpen(false);
            setPeek(null);
        }
    }, [isShared]);
    const managePeople = () => { setPeopleOpen(false); window.dispatchEvent(new CustomEvent(OPEN_MEMBERS_EVENT, { detail: activeSpace?.id })); };
    const peopleStrip = isShared && peopleOpen && activeSpace ? (<div className="tw-people-strip" role="region" aria-label="People on this space">
      <div className="tw-ps-head">
        <b>{activeSpace.name}</b>
        <span>{activeSpace.access === "owner"
            ? `Shared with ${activeSpace.members.length} ${activeSpace.members.length === 1 ? "friend" : "local_2e4b9cc2428b"}`
            : `Shared with you by ${activeSpace.owner.name || (activeSpace.owner.username ? `@${activeSpace.owner.username}` : "a friend")}`}</span>
      </div>
      
      <div className="tw-ps-people">
        {(() => {
            const people = [activeSpace.owner, ...activeSpace.members].sort((a, b) => Number(b.id === controls.userId) - Number(a.id === controls.userId));
            const cap = shellMobile ? 4 : 12;
            const shown = people.length > cap ? people.slice(0, cap - 1) : people;
            const hidden = people.slice(shown.length);
            const initial = (p: {
                name: string;
                username: string;
            }) => (p.name || p.username || "?").trim().slice(0, 1).toUpperCase();
            const nameOf = (p: {
                id: string;
                name: string;
                username: string;
            }) => `${p.name || (p.username ? `@${p.username}` : "Someone")}${p.id === controls.userId ? " (you)" : ""}`;
            const accessOf = (p: {
                id: string;
                access?: string;
            }) => p.id === activeSpace.ownerId ? "Owner" : "Member";
            const coin = (p: typeof people[number], extra = "") => (<button type="button" className={`tw-person${p.id === activeSpace.ownerId ? " owner" : ""}${p.online ? " online" : ""}${peek === p.id ? " on" : ""}${extra}`} aria-label={`${nameOf(p)}, ${accessOf(p)}${p.online ? ", online" : ""}`} aria-expanded={peek === p.id} onClick={() => setPeek((v) => (v === p.id ? null : p.id))}>
              {initial(p)}
            </button>);
            return (<>
              {shown.map((p) => (<span key={p.id} className="tw-ps-slot">
                  {coin(p)}
                  {peek === p.id && (<span className="tw-ps-pop" role="status"><b>{nameOf(p)}</b><small>{accessOf(p)}{p.online ? " · Online" : ""}</small></span>)}
                </span>))}
              {hidden.length > 0 && (<span className="tw-ps-slot">
                  <button type="button" className={`tw-person more${peek === "more" ? " on" : ""}`} aria-label={`${hidden.length} more people`} aria-expanded={peek === "more"} onClick={() => setPeek((v) => (v === "more" ? null : "more"))}>
                    +{hidden.length}
                  </button>
                  {peek === "more" && (<span className="tw-ps-pop list" role="status">
                      {hidden.map((p) => (<span key={p.id}><i className={`tw-person${p.online ? " online" : ""}`}>{initial(p)}</i><b>{nameOf(p)}</b><small>{accessOf(p)}</small></span>))}
                    </span>)}
                </span>)}
            </>);
        })()}
      </div>
      {activeSpace.access === "owner" && (<button className="tw-ps-manage" onClick={managePeople}>
          Manage
        </button>)}
      <button type="button" className="tw-ps-close" aria-label="Close people" title="Close people" onClick={() => { setPeek(null); setPeopleOpen(false); }}><WIcon d={CHROME.close}/></button>
    </div>) : null;
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.code !== "KeyF" || !e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)
                return;
            const t = e.target as HTMLElement | null;
            if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable))
                return;
            e.preventDefault();
            setCompact(!(deckRef.current ? deckCompactRef.current : compactRef.current));
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [setCompact]);
    useEffect(() => {
        let live = true;
        const eligible = new WeakSet<KeyboardEvent>();
        const visible = (selector: string) => Array.from(document.querySelectorAll<HTMLElement>(selector)).some(el => !el.closest('[hidden],[inert],[aria-hidden="true"]') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden");
        const capture = (e: KeyboardEvent) => {
            if (!navbarHidden.current || e.key !== "Escape" || e.repeat || e.isComposing || e.defaultPrevented)
                return;
            if (picker || assetsOpen || panelAppearance || (shellMobile && mobileMenu) || peek || effMaxUid || wizardOpen || reminderOpen || dragRef.current || pendingRef.current)
                return;
            const target = e.target instanceof HTMLElement ? e.target : null;
            if (target?.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]'))
                return;
            if (document.body.matches('.tw-dragging,.tw-resizing,.workspace-space-dragging'))
                return;
            if (visible('dialog[open],[popover]:popover-open,[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"],[aria-modal="true"],.ms.open,.tw-menu,.ms-presetmenu,.drag-ghost-chip'))
                return;
            eligible.add(e);
        };
        const reveal = (e: KeyboardEvent) => {
            if (!eligible.delete(e))
                return;
            queueMicrotask(() => {
                if (live && !e.defaultPrevented)
                    slideNavbar(false, true, true);
            });
        };
        window.addEventListener("keydown", capture, true);
        window.addEventListener("keydown", reveal);
        return () => {
            live = false;
            window.removeEventListener("keydown", capture, true);
            window.removeEventListener("keydown", reveal);
        };
    }, [picker, assetsOpen, panelAppearance, shellMobile, mobileMenu, peek, effMaxUid, wizardOpen, reminderOpen, slideNavbar]);
    useEffect(() => {
        const root = rootRef.current;
        if (!root || !shellMobile || mobileMenu || assetsOpen || picker)
            return;
        let start: {
            id: number;
            x: number;
            y: number;
        } | null = null;
        const down = (event: PointerEvent) => {
            const target = event.target instanceof Element ? event.target : null;
            if (!navbarHidden.current || !event.isPrimary || event.button !== 0 || !target?.closest(".tf-bar,.tw-ph") || target.closest("button,a,input,textarea,select,[contenteditable]"))
                return;
            start = { id: event.pointerId, x: event.clientX, y: event.clientY };
        };
        const up = (event: PointerEvent) => {
            if (!start || start.id !== event.pointerId)
                return;
            const dx = event.clientX - start.x, dy = event.clientY - start.y;
            start = null;
            if (dy > 32 && dy > Math.abs(dx) * 1.5)
                slideNavbar(false);
        };
        const cancel = () => { start = null; };
        root.addEventListener("pointerdown", down);
        window.addEventListener("pointerup", up);
        window.addEventListener("pointercancel", cancel);
        return () => { root.removeEventListener("pointerdown", down); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", cancel); };
    }, [shellMobile, mobileMenu, assetsOpen, picker, slideNavbar]);
    const liveFace = useMemo<ThemeFace>(() => ({ material, hero, hero2, roles, wall, wallImage, opacity, radius, font, fontSize, weight, themeId, baseTheme: loadBaseTheme() }), [material, hero, hero2, roles, wall, wallImage, opacity, radius, font, fontSize, weight, themeId, theme, lookTick]);
    const inactiveFace = useMemo(() => loadFace(theme === "light" ? "dark" : "light"), [theme, lookTick]);
    const bothFaces = useMemo(() => (theme === "light" ? { light: liveFace, dark: inactiveFace } : { light: inactiveFace, dark: liveFace }), [theme, liveFace, inactiveFace]);
    const themeName = useMemo(() => themeNameFor(bothFaces, [...SHIPPED_THEMES, ...savedThemes], settleFace), [bothFaces, savedThemes, settleFace]);
    selectedBaseRef.current = liveFace.baseTheme ?? ([...SHIPPED_THEMES, ...savedThemes].some(t => t.name === themeName) ? themeName ?? undefined : undefined);
    const layoutBreakpoint = useMemo(() => ({ bp: mobileBp, shellW: 0, onBp: setMobileBp }), [mobileBp, setMobileBp]);
    const settingsProps = useMemo<BaseSettingsProps>(() => ({
        layoutBreakpoint,
        theme, themeChoice, onTheme: pickTheme, themeName,
        wall, onWall: setWall,
        wallImages, wallImage, wallError,
        onPickImage: pickWallImage, onUploadImage: uploadWallImage, onRemoveImage: removeWallImage,
        sounds, sound, soundError,
        onPickSound: pickSound, onUploadSound: uploadSound, onRemoveSound: removeSoundClip,
        opacity, onOpacity: setOpacity,
        themeId, onPreset: applyPreset,
        savedThemes, onSaveTheme, onRemoveTheme, onApplyTheme,
        hero, hero2,
        roles, onRole: setRole,
        radius, onRadius: setRadius,
        font, onFont: setFont,
        fontSize, onFontSize: setFontSize,
        weight, onWeight: setWeight,
    }), [
        layoutBreakpoint, theme, themeChoice, pickTheme, themeName,
        wall, setWall, wallImages, wallImage, wallError,
        pickWallImage, uploadWallImage, removeWallImage,
        sounds, sound, soundError, pickSound, uploadSound, removeSoundClip,
        opacity, setOpacity, themeId, applyPreset,
        savedThemes, onSaveTheme, onRemoveTheme, onApplyTheme,
        hero, hero2, roles, setRole, radius, setRadius,
        font, setFont, fontSize, setFontSize, weight, setWeight
    ]);
    const effectiveWall = shownWall === "custom" && !preparedWall.src ? "none" : shownWall;
    const effectiveWallTone = shownWall === "custom"
        ? (preparedWall.original === defaultWallImage(wallImage, true)?.src
            ? defaultWallImage(wallImage, true)?.tone
            : preparedWall.original === defaultWallImage(wallImage, false)?.src
                ? defaultWallImage(wallImage, false)?.tone
                : shippedWall?.tone)
        : undefined;
    const boardBackdrop = useMemo(() => glassBackdrop(effectiveWall, theme, effectiveWallTone ?? (shownWall === "custom" ? uploadTone : undefined)), [effectiveWall, theme, effectiveWallTone, shownWall, uploadTone]);
    const rootStyle = useMemo(() => ({
        ...appearanceLayoutStyle(liveFace, shownWall === "custom" ? preparedWall.src : ""),
        ...(preparedWall.src && shownWall !== "custom" ? { [`--ws-wall-${shownWall}`]: `url("${preparedWall.src}")` } : {}),
    }) as CSSProperties, [liveFace, shownWall, preparedWall.src]);
    const resolvedWallTone = effectiveWallTone ?? (shownWall === "custom" ? uploadTone : undefined);
    useLayoutEffect(() => {
        const root = rootRef.current;
        if (!root)
            return;
        syncAppearanceSheet(root, liveFace, {
            theme,
            wall: effectiveWall,
            wallTone: resolvedWallTone,
            backdrop: boardBackdrop,
            step: glassStep(opacity),
        });
    }, [liveFace, theme, effectiveWall, resolvedWallTone, boardBackdrop, opacity]);
    useLayoutEffect(() => () => {
        if (rootRef.current)
            releaseAppearanceSheet(rootRef.current);
    }, []);
    const wallMotionKey = `${shownWall}:${themeId}:${hero ?? ""}:${hero2 ?? ""}:${roles.board ?? ""}:${material ?? ""}`;
    const frostPicture = useRef<ReturnType<typeof mountFrostPicture> | null>(null);
    useLayoutEffect(() => {
        const root = rootRef.current;
        if (!root)
            return;
        const picture = mountFrostPicture(root);
        frostPicture.current = picture;
        return () => { picture.stop(); frostPicture.current = null; };
    }, []);
    useLayoutEffect(() => { frostPicture.current?.invalidate(); }, [wallMotionKey, preparedWall.src, theme, shellMobile]);
    const appearanceMedia = useMemo(() => ({
        wallImages, wallError, sounds, soundError,
        onRemoveImage: removeWallImage, onRemoveSound: removeSoundClip,
        uploadImage: addWallImageToLibrary, uploadSound: addSoundToLibrary,
    }), [wallImages, wallError, sounds, soundError, removeWallImage, removeSoundClip, addWallImageToLibrary, addSoundToLibrary]);
    const appearanceEnvironment = useMemo(() => ({
        ...appearanceMedia, theme, themeChoice, themeName, backdrop: boardBackdrop,
        faces: bothFaces,
        savedThemes, onRemoveTheme, saveTheme: saveThemeSpec,
    }), [appearanceMedia, theme, themeChoice, themeName, boardBackdrop, bothFaces, savedThemes, onRemoveTheme, saveThemeSpec]);
    const navigationHidden = isPublicView() || navbarControls.current.barHidden;
    const revealShown = !isPublicView() && navbarControls.current.reveal;
    const local_2fdeda0fdcf4: NavbarPosition | null = local_885ff65ec7d1 ? navbarPosition === "right" ? "right" : "left" : null;
    const prepareMenu = useCallback(() => {
        if (shellMobile)
            void preloadMobileMenu();
        else
            void preloadAssetsPanel();
        void SettingsPanel.preloadEarly();
        if (userLabel)
            void UserMenu.preload();
    }, [shellMobile, userLabel]);
    const hideArrow = navbarPosition === "left" ? CHROME.back : navbarPosition === "right" ? CHROME.forward : navbarPosition === "top" ? "m6 15 6-6 6 6" : "m6 9 6 6 6-6";
    const revealArrow = navbarPosition === "left" ? CHROME.forward : navbarPosition === "right" ? CHROME.back : navbarPosition === "top" ? "m6 9 6 6 6-6" : "m6 15 6-6 6 6";
    const hideNavbar = (event: ReactMouseEvent<HTMLButtonElement>) => {
        const keyboard = event.detail === 0;
        const hide = () => openNavigation(null, () => slideNavbar(true, true, keyboard));
        const spacePopup = rootRef.current?.querySelector(":scope > [data-space-menu-layer], :scope > .workspace-drawer-frame[data-open='true'] [data-space-menu-layer]");
        if (picker || assetsOpen || panelAppearance || mobileMenu || peopleOpen || peek || spacePopup)
            hide();
        else
            slideNavbar(true, true, keyboard);
    };
    const navbarReveal = <div ref={navbarRevealRef} className="workspace-navbar-reveal-area" data-navbar-hidden={revealShown ? "" : undefined} aria-hidden={!revealShown} inert={!revealShown} onClick={!shellMobile ? e => {
            if (e.target === e.currentTarget && navbarHidden.current)
                slideNavbar(false);
        } : undefined}>
    <button type="button" className="workspace-navbar-reveal" aria-label="Show navbar" aria-keyshortcuts={keyboardHints ? "Escape" : undefined} data-nav-tooltip="Show navbar" onClick={e => slideNavbar(false, true, e.detail === 0)}><span className="workspace-navbar-reveal-surface" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round"><path className="reveal-halo" d={revealArrow}/><path className="reveal-arrow" d={revealArrow} stroke="currentColor" strokeWidth="1.7"/></svg></span></button>
  </div>;
    const returnToMenu = useCallback(() => {
        if (shellMobile)
            openNavigation(null, () => { closePicker(); closeAssets(); setMobileMenu(true); });
        else
            window.dispatchEvent(new CustomEvent("itsha-open-menu", { detail: { view: "menu" } }));
    }, [shellMobile, closePicker, closeAssets]);
    const autoArrange = useCallback(() => {
        const size = boardSize(mode);
        if (!size)
            return;
        setMaxUid(null);
        if (mode === "floating")
            placeFloats(arrangeWindows(floatsRef.current ?? [], size.width, size.height), true);
        else
            placeTiles(arrangeTiles(layoutPanels(layoutRef.current), size.width, size.height), true);
    }, [boardSize, mode, placeFloats, placeTiles]);
    spaceMenuRefs.current.autoArrange = autoArrange;
    const onPanelHeaders = useCallback((show: boolean) => setCompact(!show), [setCompact]);
    const claimOwnLook = useCallback(() => {
        if (loadOwnLook())
            return;
        cancelTouchLook();
        if (hasGeneralLook(controls.userId))
            saveOwnFaces(loadGeneralLook(controls.userId));
        saveOwnLook(true);
        setLookTick(t => t + 1);
        spaceSync.touch();
    }, [cancelTouchLook, controls.userId]);
    const followGeneralLook = useCallback(() => {
        freezeThemeTransitions();
        cancelTouchLook();
        saveOwnLook(false);
        setLookTick(t => t + 1);
        applyFaceRef.current(loadFace());
        spaceSync.touch();
    }, [cancelTouchLook]);
    const pickWorkspaceTheme = useCallback((t: SpaceTheme | null) => {
        freezeThemeTransitions(rootRef.current);
        setWorkspaceTheme(t);
    }, [setWorkspaceTheme]);
    const resetWorkspaceMedia = useCallback(() => {
        freezeThemeTransitions(rootRef.current);
        resetWorkspaceAppearancePreferences();
    }, [resetWorkspaceAppearancePreferences]);
    const workspaceOnlySettings = useMemo<BaseSettingsProps>(() => {
        const ownFirst = <A extends unknown[], R>(fn: (...a: A) => R) => (...a: A): R => { claimOwnLook(); return fn(...a); };
        return {
            ...settingsProps,
            layoutBreakpoint: undefined,
            onTheme: pickWorkspaceTheme,
            onPickSound: pickWorkspaceSound,
            onWall: ownFirst(setWall),
            onPickImage: ownFirst(pickWallImage),
            onOpacity: ownFirst(setOpacity),
            onPreset: ownFirst(applyPreset),
            onApplyTheme: ownFirst(onApplyTheme),
            onRole: ownFirst(setRole),
            onRadius: ownFirst(setRadius),
            onFont: ownFirst(setFont),
            onFontSize: ownFirst(setFontSize),
            onWeight: ownFirst(setWeight),
            onUploadImage: async (file: File) => {
                const namespace = currentNamespace();
                const id = await addWallImageToLibrary(file);
                if (id && currentNamespace() === namespace) {
                    claimOwnLook();
                    pickWallImage(id);
                }
            },
            onUploadSound: async (file: File) => {
                const id = await addSoundToLibrary(file);
                if (id)
                    pickWorkspaceSound(id);
            },
        };
    }, [
        settingsProps, claimOwnLook, pickWorkspaceTheme, pickWorkspaceSound,
        setWall, pickWallImage, setOpacity, applyPreset, onApplyTheme,
        setRole, setRadius, setFont, setFontSize, setWeight,
        addWallImageToLibrary, addSoundToLibrary
    ]);
    const hasWorkspaceMediaChoices = workspaceAppearancePreferences.theme !== undefined || workspaceAppearancePreferences.sound !== undefined;
    const activeSpaceName = activeSpace?.name ?? "This space";
    const hasLayoutOverride = !!spaceNavigation.spaceViews[controls.activeId];
    const boardEmptyForLayout = mode === "floating" ? !floatList.length : !layout;
    const afterTheme = useMemo(() => (<WorkspaceLayoutSettings mode={mode} tabbed={shellMobile} contentTabbed={deck} currentViewLabel={deck ? "Deck" : undefined} smallScreen={smallScreen} canChooseTabs={true} onView={chooseWorkspaceView} defaultView={defaultLayoutView} hasDefaultLayout={spaceNavigation.defaultView !== null} workspaceName={activeSpaceName} hasLayoutOverride={hasLayoutOverride} position={navbarPosition} onPosition={setNavbarPosition} headers={!compact} onHeaders={onPanelHeaders} onArrange={autoArrange} empty={boardEmptyForLayout}/>), [mode, shellMobile, deck, smallScreen, chooseWorkspaceView, defaultLayoutView, spaceNavigation.defaultView, activeSpaceName, hasLayoutOverride, navbarPosition, setNavbarPosition, compact, onPanelHeaders, autoArrange, boardEmptyForLayout]);
    const workspaceAppearance = useMemo(() => (<WorkspaceAppearanceSlot host={appearanceHost} onClose={closeAssets} onBack={returnToMenu} settingsProps={settingsProps} workspaceOnlySettings={workspaceOnlySettings} spaceName={activeSpaceName} ownLook={ownLook} hasWorkspaceMediaChoices={hasWorkspaceMediaChoices} onFollowGeneralLook={followGeneralLook} onResetWorkspaceMedia={resetWorkspaceMedia} afterTheme={afterTheme}/>), [appearanceHost, closeAssets, returnToMenu, settingsProps, workspaceOnlySettings, activeSpaceName, ownLook, hasWorkspaceMediaChoices, followGeneralLook, resetWorkspaceMedia, afterTheme]);
    const didDrag = useCallback(() => didDragRef.current, []);
    const local_77f75c4d5189 = useCallback((wkey: string) => {
        if (spaceAccess().access !== "owner") {
            showCapacityNotice("Only the owner can add apps to this space.");
            return;
        }
        local_89d9db25a492(wkey);
    }, [showCapacityNotice, local_89d9db25a492]);
    const local_42e84b81c8fc = useCallback((e: ReactPointerEvent<HTMLElement>, wkey: string) => beginDrag(e, { widget: wkey }), [beginDrag]);
    const onStartWizardAction = useCallback(() => {
        openNavigation(null);
        resetOnboarding(entry.audience, controls.userId);
        setReminderOpen(false);
        setWizardOpen(shouldOpenOnboarding({ audience: entry.audience, userId: controls.userId, boardOwner, boardEmpty: false }));
    }, [entry.audience, controls.userId, boardOwner]);
    const onStartWizard = isViewOnly() ? undefined : onStartWizardAction;
    const boardPanels = useMemo(() => <>
        
        {mode === "floating" ? (<>
            
            {floatList.length === 0 && (<div className="tw-empty"><div className="tw-empty-card">
                <div className="tw-empty-art"><WIcon d={mobile ? CHROME.space : CHROME.empty}/></div>
                <h2>{mobile ? "Empty space" : "No windows"}</h2>
                {!isPublicView() && <><p>Add an app to open one</p>
                <button className="tw-btn tw-btn-primary" onPointerEnter={preparePicker} onPointerLeave={releasePickerPrewarm} onPointerDown={preparePicker} onClick={() => openPicker()}><WIcon d={CHROME.gridadd}/>Add app</button></>}
              </div></div>)}
            <FloatLayer floats={floatList} area={areaRef} mobile={mobile} mobileTid={mobile ? mobileTid : null} mobileFrames={mobileFrames} maxUid={mobile ? null : effMaxUid} onRect={floatRect} onFocus={floatFocus} onClose={floatClose} onCloseTab={floatCloseTab} onActivate={floatActivateFromTab} onAdd={openPicker} onMax={toggleMax} onMoveTab={floatMoveTab} onTearTab={floatTearTab} onRearrange={leaveSeamless} onSpaceDrag={registerFloatingSpaceDrag} pickerApi={floatPicker} onDropWidget={floatDropWidget} markDragged={markDragged} clearDragged={clearDidDrag}/>
          </>) : !layout ? (<div className="tw-empty"><div className="tw-empty-card">
            <div className="tw-empty-art"><WIcon d={mobile ? CHROME.space : CHROME.empty}/></div>
            <h2>{mobile ? "Empty space" : "Empty space"}</h2>
            {!isPublicView() && <><p>Add an app to start building your space</p>
            <button className="tw-btn tw-btn-primary" onPointerEnter={preparePicker} onPointerLeave={releasePickerPrewarm} onPointerDown={preparePicker} onClick={() => openPicker()}><WIcon d={CHROME.gridadd}/>Add app</button></>}
          </div></div>) : tree}
  </>, [mode, floatList, layout, tree, mobile, mobileTid, mobileFrames, effMaxUid,
        preparePicker, releasePickerPrewarm, openPicker, floatRect, floatFocus, floatClose, floatCloseTab,
        floatActivateFromTab, toggleMax, floatMoveTab, floatTearTab, leaveSeamless,
        registerFloatingSpaceDrag, floatDropWidget, markDragged, clearDidDrag]);
    return (<AppearanceMediaContext.Provider value={appearanceMedia}>
    <AppearanceContext.Provider value={appearanceEnvironment}>
    <BoardCompactTextContext.Provider value={fontSize >= 18}>
    <UniversalInputProvider targets={inputTargets} enabled={universalWidget || inputTargets.some(target => target.wkey === "universal")}>
    <div ref={rootRef} tabIndex={-1} data-nav-side={sidebarSide} data-navbar-position={navbarPosition} data-mobile-menu={shellMobile && mobileMenu || undefined} data-small-screen={belowLayoutBreakpoint || undefined} data-ws-theme={theme} data-ws-wall={effectiveWall} data-ws-wall-tone={effectiveWallTone} data-glass-step={String(glassStep(opacity))} data-glass-backdrop={boardBackdrop} data-ws-font={font !== "default" ? font : undefined} data-ws-material={material ?? undefined} style={rootStyle} className={`tw tw-unified-nav${isPublicView() ? " tw-public" : ""}${bootedRef.current ? "" : " tw-boot"}${opacity < 100 ? " tw-glass" : ""}${(isPublicView() ? publicStyle() === "seamless" : deck ? deckCompact : compact) ? " tw-compact" : ""}${mode === "floating" ? " tw-floating" : ""}${shellMobile ? " tw-mobile" : ""}${mobile ? " tw-mobile-groups" : ""}${deck ? " tw-content-tabbed" : ""}${effMaxUid && !mobile ? " tw-maxed" : ""}${geometryHolds ? " tabdrop" : ""}`}>
      <WallpaperCoverageBridge host={appearanceHost} assetsOpen={assetsOpen} panelAppearanceWidgetId={panelAppearance?.widgetId} shellMobile={shellMobile} dragging={!!drag} mobileMenu={mobileMenu} picker={picker} hasPanelAppearance={!!panelAppearance} mobile={mobile} hasActiveMobileGroup={!!activeMobileGroup} hasMaxUid={!!effMaxUid} liveWallpaper={liveWallpaper} mode={mode} opacity={opacity} layout={layout} floatList={floatList} rootRef={rootRef} areaRef={areaRef} userId={controls.userId} activeId={controls.activeId} navigationSnapshot={navigationSnapshot}/>
      {!isPublicView() && <>
      <div className="workspace-space-manager">{spaceMenu}</div>
      <nav ref={navbarHostStore.set} className="tw-workspace-navbar" data-navbar-reserve-hidden={navbarControls.current.reserveHidden ? "" : undefined} data-navbar-hidden={navigationHidden ? "" : undefined} aria-label="Space navigation" aria-hidden={navigationHidden || shellMobile && mobileMenu} inert={navigationHidden || shellMobile && mobileMenu}>
        {null}
        
        {!shellMobile && <button type="button" className="workspace-navbar-tools" data-nav-tooltip={boardOwner ? "Add app" : "Only the owner can add apps to this space."} aria-label="Add app" aria-expanded={picker} onPointerEnter={boardOwner ? preparePicker : undefined} onPointerLeave={boardOwner ? releasePickerPrewarm : undefined} onPointerDown={boardOwner ? preparePicker : undefined} onFocus={boardOwner ? preparePicker : undefined} onBlur={boardOwner ? releasePickerPrewarm : undefined} onClick={() => picker ? openNavigation(null) : openPicker()}><WIcon d={CHROME.gridadd}/></button>}
        <button type="button" className="workspace-navbar-hide" aria-label="Hide navbar" data-nav-tooltip="Hide navbar" onClick={hideNavbar}><WIcon d={hideArrow}/></button>
        <button type="button" className="workspace-navbar-menu" aria-label="Menu" data-nav-tooltip="Menu, appearance and account" aria-expanded={shellMobile ? mobileMenu : assetsOpen && !local_885ff65ec7d1} onPointerEnter={prepareMenu} onPointerDown={prepareMenu} onFocus={prepareMenu} onClick={() => {
                if (shellMobile) {
                    const next = !mobileMenu;
                    openNavigation(null, () => { window.dispatchEvent(new CustomEvent(TOOL_OPTIONS_EVENT, { detail: null })); setPanelAppearance(null); setMobileMenu(next); });
                }
                else if (assetsOpen && !local_885ff65ec7d1) {
                    closeAssets();
                }
                else {
                    window.dispatchEvent(new CustomEvent(TOOL_OPTIONS_EVENT, { detail: null }));
                    window.dispatchEvent(new CustomEvent("itsha-open-menu", { detail: { view: "menu" } }));
                }
            }}><WIcon d={CHROME.menu}/><span>Menu</span></button>
      </nav>
      
      {navbarReveal}
      <NavigationTooltip />
      {peopleStrip}
      <OfflineHeader />
      {(guestTab || isViewOnly() || isLapsedAccount()) && <GuestBanner />}
      
      <div ref={navbarNoticeRef} hidden className="workspace-navbar-notice" role="status"><span>Navbar hidden. Use the arrow to show it again.</span></div>
      </>}

      
      {wallReady && (shownWall === "snow" ? <Suspense fallback={null}><SnowField key={wallMotionKey}/></Suspense>
            : shownWall === "droplets" ? <Suspense fallback={null}><DropletsField key={wallMotionKey}/></Suspense>
                : shownWall === "rain" ? <Suspense fallback={null}><RainField key={wallMotionKey}/></Suspense>
                    : shownWall === "galaxy" ? <Suspense fallback={null}><GalaxyField key={wallMotionKey}/></Suspense>
                        : shownWall.startsWith("fm-") ? <Suspense fallback={null}><StationWall key={wallMotionKey} wall={shownWall}/></Suspense>
                            : isSceneWall(shownWall) ? <Suspense fallback={null}><SceneField key={wallMotionKey} wall={shownWall}/></Suspense>
                                : null)}
      
      {soundSrc && <audio ref={soundElRef} preload="auto" aria-hidden="true"/>}
      <div className="workspace-tabbed-content" inert={shellMobile && mobileMenu}>
      <div className="tw-area" ref={areaRef} data-single-tile={mode === "tiled" && !mobile && !effMaxUid && singlePanel(layout) ? "" : undefined}>
        {boardPanels}

        {!isPublicView() && mobile && (!shellMobile || !mobileMenu) && activeMobileGroup && <MobileLayoutDividers key={activeMobileGroup.id} live layout={activeMobileGroup.layout} width={mobileArea.w} height={mobileArea.h} onPreview={previewMobileSize} onCommit={next => mobileLayout.onChange(mobileLayout.groups.map(group => group.id === activeMobileGroup.id
                ? { ...group, layout: next } : group))}/>}

        
        {drag && zone && preview && (!zone.noop || preview.strip) && <Ghost preview={preview} singleTile={!mobile && !effMaxUid && !!singlePanel(preview.layout)}/>}
        
        {drag && zoneMap && <ZoneMap map={zoneMap}/>}
        
        {drag && zone?.caret && (<i className="tw-slot" style={{ left: zone.caret.x, top: zone.caret.y, height: zone.caret.h }}/>)}
        
        {drag && (<div className="tw-dragchip" ref={chipRef} aria-hidden="true">
            <WIcon d={dragMeta?.icon} className="tw-dragchip-ic"/>
            <span className="tw-dragchip-txt">
              
              <b>{(dragMeta?.name || drag.widget) + ((drag.count ?? 1) > 1 ? ` +${drag.count! - 1}` : "")}</b>
              {drag.templateName && <span className="tw-dragchip-template">Template: {drag.templateName}</span>}
              <small ref={chipLabelRef}>{zone ? dropLabel(drag, zone) : "Drag onto the space"}</small>
            </span>
          </div>)}
      </div>
        {deck && <MobileTabs embedded tabs={mobileNav} activeTid={mobileTid} onReorder={deckOrder.reorder} externalDrop={deckDrop.target} onBeginPanelDrag={boardOwner && !isViewOnly() ? beginDeckPanelDrag : undefined} onPanelAppearance={deckPanelAppearance} onClosePanel={boardOwner && !isViewOnly() ? closeDeckPanel : undefined} onDragSelect={drag ? undefined : deckDragSelect} menuOn={false} local_32b7a8c2140c={false} local_31e06f7d89fe={null} onSelect={tab => {
                if (!didDragRef.current)
                    mobileSelect(tab);
            }} onMenu={() => { }}/>}
      </div>

        
        {!isPublicView() && shellMobile && (<MobileMenu open={mobileMenu} tabs={mobileMembers} mobileLayout={mobileLayout} onSelect={mobileSelect} onRemove={(t) => (mode === "floating" ? floatCloseTab : closeTab)(t.panelUid, t.tid)} onClose={() => openNavigation(null, () => setMobileMenu(false))} onAdd={() => openPicker()} footer={<>{appearanceMenu}{assetsMenu}{moreMenu}</>} account={userMenu} owner={boardOwner}/>)}

      
      {!isPublicView() && <>
      {wizardOpen && <WelcomeWizard tabbed={shellMobile} smallScreen={smallScreen} suspended={!!accountRoute || assetsOpen && drawerAccount} getBoardSize={() => boardSize("tiled")} audience={entry.audience} userId={controls.userId} onClose={closeWizard} onApply={applyWelcome}/>}
      {reminderOpen && !wizardOpen && <SignInReminder tabbed={shellMobile} onClose={closeReminder}/>}
      <AssetsPanel navbarPosition={local_2fdeda0fdcf4 ?? navbarPosition} onPrepareAppearance={prepareAppearance} onPrepareWizard={WelcomeWizard.preload} onStartWizard={onStartWizard} initialView={initialNavigation.drawer?.view} local_1041ef6faffa={initialNavigation.drawer?.local_9dd409c651f8} onViewChange={rememberDrawer} tabbed={shellMobile} appearance={workspaceAppearance} accountTrigger={userMenu} account={accountPanel} onBackMenu={returnToMenu} onAppearanceChange={appearanceHost.setShown} open={assetsOpen} dragging={!!drag} didDrag={didDrag} onClose={closeAssets} local_0c73051abea3={openHistory} onAddWidget={local_77f75c4d5189} onDragWidget={local_42e84b81c8fc}/>
      <PanelAppearanceDrawer target={panelAppearance} onClose={closePanelAppearance}/>
      </>}


      
      
      {shellMobile && (<MobileTabs tabs={mobileNav} activeTid={mobileTid} menuOn={mobileMenu || (assetsOpen && !local_885ff65ec7d1)} local_32b7a8c2140c={assetsOpen && local_885ff65ec7d1} local_31e06f7d89fe={null} shellActions={false} adding={picker} onDragSelect={drag ? undefined : deckDragSelect} onAdd={boardOwner ? () => picker ? openNavigation(null) : openPicker() : undefined} onAddPrepare={boardOwner ? preparePicker : undefined} onAddRelease={boardOwner ? releasePickerPrewarm : undefined} onSelect={mobileSelect} onMenu={() => { const next = !(mobileMenu || (assetsOpen && !local_885ff65ec7d1)); openNavigation(null, () => { window.dispatchEvent(new CustomEvent(TOOL_OPTIONS_EVENT, { detail: null })); setPanelAppearance(null); setMobileMenu(next); }); }}/>)}

      
      
      {!isPublicView() && <>
      <DrawerSlide open={picker} side={navbarPosition === "left" ? "left" : "right"} kind="picker" retainOnClose={!pickerWarm}>
        {(picker || pickerWarm) && <Picker key={controls.userId} open={picker} initialTab={coldPickerTab} mineRequest={pickerMineRequest} onInitialTabChange={setColdPickerTab} dragging={!!drag} query={pquery} setQuery={setPquery} cat={pcat} setCat={setPcat} openKeys={openKeys} demoTabs={isGuest() && !autoBotPage() && boardOwner ? mobileMembers : undefined} tools={toolList} onCreate={createAndAdd} onFavourite={setFavourite} mobile={shellMobile} onClose={closePicker} onBack={shellMobile ? returnToMenu : undefined} onBeginDrag={beginDrag} onAdd={addForPicker} onOpenTab={tid => {
                    const tab = flattenTabs(layoutRef.current).find(item => item.tid === tid);
                    if (tab)
                        mobileSelect(tab);
                }} onOpenDemoTab={tid => openNavigation(null, () => { focusWidget(tid, undefined, true, false); })} onRemoveDemoTab={boardOwner ? tid => {
                    if (!isGuest() || autoBotPage() || isViewOnly())
                        return false;
                    window.dispatchEvent(new CustomEvent(REMOVE_TABS_EVENT, { detail: { tids: [tid], namespace: currentNamespace(), demoMine: true } }));
                    return ![...flattenTabs(layoutRef.current), ...(floatsRef.current ?? []).flatMap(win => win.tabs)].some(tab => tab.tid === tid);
                } : undefined} onRemove={boardOwner ? key => {
                    const target = mobileMembers.findLast(t => isItshaKey(key) ? isItshaKey(t.w) : t.w === key);
                    if (!target)
                        return false;
                    window.dispatchEvent(new CustomEvent(REMOVE_TABS_EVENT, { detail: { tids: [target.tid] } }));
                    return true;
                } : undefined} onArrange={autoArrange} arrangementMode={mode} arrangeEmpty={mode === "floating" ? !(floatsRef.current?.length) : !layout} onClear={() => {
                    stopClosedBackgroundMusic([...flattenTabs(layoutRef.current), ...(floatsRef.current ?? []).flatMap(win => win.tabs)]);
                    setLayout(null);
                    closePicker();
                }}/>}
      </DrawerSlide>

      {notice}
      {singletonNotice && <SingletonNotice kind={singletonNotice} onClose={() => setSingletonNotice(null)} onShow={() => {
                    const existing = existingWidget(singletonNotice);
                    setSingletonNotice(null);
                    closePicker();
                    if (existing)
                        focusWidget(existing.tid);
                }}/>}
      <UpgradePopup />
      <AuthSheetHost tabbed={shellMobile}/>
      <Local_667a59bfb711 />
      {capacityNotice && <div className={`tw-toast workspace-capacity-notice${capacityNotice.added ? " wc-widget-added" : ""}`} role="status">{capacityNotice.added ? <WIcon d={CHROME.check}/> : <b>{capacityNotice.title ?? "Space layout"}</b>}<span>{capacityNotice.message}</span></div>}
      <SyncToast />
      </>}
      {isPublicView() && publicFace}
    </div>
    </UniversalInputProvider></BoardCompactTextContext.Provider></AppearanceContext.Provider></AppearanceMediaContext.Provider>);
}
