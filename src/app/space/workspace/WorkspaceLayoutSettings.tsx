"use client";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { NavbarPosition } from "../../../lib/space-chrome-hint.ts";
import { currentNamespace, type SpaceMode } from "./persist.ts";
import { cancelTileGapPreview, previewTileGap, setTileGap, TILE_GAP_MAX, TILE_GAP_MIN } from "./appearance-gap.ts";
import { useTileGap } from "./use-tile-gap.ts";
import { WIcon } from "./WIcon.tsx";
import { InfoTip } from "./InfoTip.tsx";
import { Slider } from "./bodies/studio/Studio.tsx";
import { BACK_LAYER, useBack } from "./back-stack.ts";
import type { DefaultSpaceView } from "./space-navigation.ts";
import "./workspace-layout-settings.css";
const TILED = "M3 3h18v18H3zM12 3v18M3 12h9";
const RESET = "M3 10a9 9 0 1 1 2.5 8M3 4v6h6";
const VIEW_LABELS: Record<DefaultSpaceView, string> = { tiled: "Tiled", floating: "Floating", tabbed: "Tabbed" };
type LayoutScope = "all" | "workspace";
const cancelFocus = (button: HTMLButtonElement | null) => { button?.setAttribute("autofocus", ""); };
export function WorkspaceLayoutSettings({ mode, tabbed, contentTabbed = false, currentViewLabel, smallScreen, canChooseTabs, defaultView, hasDefaultLayout = true, workspaceName, hasLayoutOverride, onView, position, onPosition, headers, onHeaders, onArrange, empty }: {
    mode: SpaceMode;
    tabbed: boolean;
    contentTabbed?: boolean;
    currentViewLabel?: string;
    smallScreen: boolean;
    canChooseTabs: boolean;
    defaultView: DefaultSpaceView;
    hasDefaultLayout?: boolean;
    workspaceName: string;
    hasLayoutOverride: boolean;
    onView: (view: DefaultSpaceView, scope: LayoutScope) => void;
    position: NavbarPosition;
    onPosition: (position: NavbarPosition) => void;
    headers: boolean;
    onHeaders: (show: boolean) => void;
    onArrange: () => void;
    empty: boolean;
}) {
    const dialog = useRef<HTMLDialogElement>(null);
    const title = useId(), description = useId(), scopeName = useId(), hint = useId();
    const [pending, setPending] = useState<DefaultSpaceView | null>(null);
    const [scope, setScope] = useState<LayoutScope>("all");
    const close = useCallback(() => { dialog.current?.close(); setPending(null); }, []);
    useLayoutEffect(() => {
        if (pending && dialog.current && !dialog.current.open)
            dialog.current.showModal();
    }, [pending]);
    useBack(tabbed && pending !== null, close, BACK_LAYER.shell + 2);
    const choose = (view: DefaultSpaceView) => { setScope("all"); setPending(view); };
    const globalLabel = VIEW_LABELS[pending ?? defaultView];
    const workspaceLabel = pending === "tabbed" ? "Deck" : globalLabel;
    const selectedLabel = scope === "workspace" ? workspaceLabel : globalLabel;
    const currentLabel = currentViewLabel ?? (contentTabbed ? "Deck" : VIEW_LABELS[tabbed ? "tabbed" : mode]);
    return <section className="notch-layout-settings" aria-label="Space layout">
    <h3>Space</h3>
    
    <div className="pl-group workspace-layout-group">
    {!tabbed && <div className="workspace-layout-row"><span className="workspace-setting-label">Navbar position<InfoTip label="Navbar position">{() => "Place the navbar at any edge of this device. This moves navigation without changing the space layout or panel arrangement."}</InfoTip></span>
      <div className="workspace-layout-actions">
        <span className="workspace-layout-select-wrap"><select className="workspace-layout-select" aria-label="Navbar position" value={position} onChange={e => onPosition(e.target.value as NavbarPosition)}>
          {(["top", "left", "right", "bottom"] as const).map(value => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}
        </select><svg viewBox="0 0 12 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m1 1 5 5 5-5"/></svg></span>
      </div>
    </div>}
    <div className="workspace-layout-row"><span className="workspace-setting-label">Default layout<InfoTip label="Default layout">{() => "Tiled is the default for wider screens. The first panel sits on the left half and the second beside it. Floating windows move freely. Tabbed uses the app’s tab navigation with the navbar at the top. Applying Tabbed only to this space uses Deck, a separate content view above the Tab layout width that keeps the unified navbar at your chosen edge. Choose a default for all spaces on this device, or apply a layout only to this space. Your saved arrangements, apps and content stay. Small screens always use Tabbed."}</InfoTip></span>
      <div className="workspace-layout-actions">
      {!tabbed && !contentTabbed && <AutoArrangeButton mode={mode} onArrange={onArrange} empty={empty} label="Auto arrange" iconOnly/>}
      <span className="workspace-layout-select-wrap"><select className="workspace-layout-select" aria-label="Default space layout" aria-describedby={hint} value={smallScreen ? "tabbed" : defaultView} disabled={smallScreen} onChange={e => choose(e.target.value as DefaultSpaceView)}>
        {!smallScreen && <><option value="tiled">Tiled</option><option value="floating">Floating</option></>}
        <option value="tabbed" disabled={!canChooseTabs}>Tabbed</option>
      </select><svg viewBox="0 0 12 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m1 1 5 5 5-5"/></svg></span>
      </div>
    </div>
    {!tabbed && !contentTabbed && <div className="workspace-layout-row"><span className="workspace-setting-label">Panel headers<InfoTip label="Panel headers">{() => "Show the tab strip and window controls above each panel. Hide them for more space; dragging an app shows them again."}</InfoTip></span>
      <label className="pl-switch"><input aria-label="Panel headers" type="checkbox" role="switch" checked={headers} onChange={e => onHeaders(e.target.checked)}/><i aria-hidden="true"/></label>
    </div>}
    {!smallScreen && !tabbed && !contentTabbed && mode === "tiled" && <PanelGapRow />}
    </div>
    <p id={hint} className="workspace-layout-hint pl-footer">
      {!hasDefaultLayout ? <>{smallScreen && <>Small screens always use Tabbed. </>}{VIEW_LABELS[defaultView]} is the default for wider screens on this device.{hasLayoutOverride && <> {workspaceName} uses {currentLabel}.</>}</>
            : smallScreen ? <>Small screens always use Tabbed. {VIEW_LABELS[defaultView]} is the default for wider screens on this device.{hasLayoutOverride && <> {workspaceName} has its own layout choice for wider screens.</>}</>
                : hasLayoutOverride ? <>Default on this device: {VIEW_LABELS[defaultView]}. {workspaceName} uses {currentLabel} instead.</>
                    : <>{VIEW_LABELS[defaultView]} is the default for existing and new spaces on this device.</>}
    </p>
    {pending !== null && <dialog ref={dialog} className="workspace-layout-dialog" aria-labelledby={title} aria-describedby={description} onCancel={event => { event.preventDefault(); close(); }} onClose={() => setPending(null)} onKeyDown={event => event.stopPropagation()} onClick={event => {
                if (event.target !== event.currentTarget)
                    return;
                const rect = event.currentTarget.getBoundingClientRect();
                if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)
                    close();
            }}>
      <h2 id={title}>Apply {selectedLabel} layout?</h2>
      <p id={description}>{scope === "all"
                ? <>{pending === "tabbed" && <>Tabbed uses the app’s tab navigation with the navbar at the top. </>}Applies to all spaces on this device, replacing individual layout choices. Your apps, content and saved arrangements stay.</>
                : pending === "tabbed" ? <>Deck shows tools and groups in a bottom strip on wider screens. Your navbar position, other spaces, default layout and saved content stay.</>
                    : <>Applies only to {workspaceName} on this device. Other spaces, your apps and saved arrangements stay.</>}</p>
      <fieldset>
        <legend>Apply to</legend>
        <label className="workspace-layout-scope"><input type="radio" name={scopeName} value="all" checked={scope === "all"} onChange={() => setScope("all")}/>
          <span><strong>All spaces</strong><small>Make {globalLabel} the default for existing and new spaces.</small></span>
        </label>
        <label className="workspace-layout-scope"><input type="radio" name={scopeName} value="workspace" checked={scope === "workspace"} onChange={() => setScope("workspace")}/>
          <span><strong>Only this space</strong><small>{workspaceName} will use {workspaceLabel}{pending === "tabbed" ? " on desktop above the Tab layout width" : ""}. {hasDefaultLayout ? <>The default stays {VIEW_LABELS[defaultView]}.</> : <>Other spaces keep their current layout choices.</>}</small></span>
        </label>
      </fieldset>
      <div className="workspace-layout-dialog-actions">
        <button type="button" className="tw-btn workspace-layout-cancel" ref={cancelFocus} onClick={close}>Cancel</button>
        <button type="button" className="tw-btn tw-btn-primary" onClick={() => {
                if (!pending)
                    return;
                const view = pending;
                close();
                onView(view, scope);
            }}>Apply</button>
      </div>
    </dialog>}
  </section>;
}
function PanelGapRow() {
    const gap = useTileGap(), id = useId();
    const drag = useRef<{
        pointerId: number;
        namespace: string;
    } | null>(null);
    const cancel = () => {
        if (!drag.current)
            return;
        drag.current = null;
        cancelTileGapPreview();
    };
    useEffect(() => () => {
        if (drag.current) {
            drag.current = null;
            cancelTileGapPreview();
        }
    }, []);
    return <div className="workspace-layout-row workspace-gap-row">
    <label className="workspace-setting-label" htmlFor={id}>Panel gap</label>
    <div className="set-range workspace-gap-control">
      <Slider bare label="Panel gap" min={TILE_GAP_MIN} max={TILE_GAP_MAX} value={gap} onChange={value => {
            if (drag.current) {
                if (drag.current.namespace === currentNamespace())
                    previewTileGap(value);
            }
            else
                setTileGap(value);
        }} inputProps={{ id,
            onPointerDown: event => {
                if (drag.current)
                    return;
                drag.current = { pointerId: event.pointerId, namespace: currentNamespace() };
                event.currentTarget.setPointerCapture(event.pointerId);
            },
            onPointerUp: event => {
                if (drag.current?.pointerId !== event.pointerId)
                    return;
                const same = drag.current.namespace === currentNamespace();
                drag.current = null;
                if (same)
                    setTileGap(Number(event.currentTarget.value));
                else
                    cancelTileGapPreview();
            },
            onPointerCancel: event => {
                if (drag.current?.pointerId === event.pointerId)
                    cancel();
            },
            onLostPointerCapture: event => {
                if (drag.current?.pointerId === event.pointerId)
                    cancel();
            },
            onBlur: event => {
                if (!drag.current)
                    return;
                const same = drag.current.namespace === currentNamespace();
                drag.current = null;
                if (same)
                    setTileGap(Number(event.currentTarget.value));
                else
                    cancelTileGapPreview();
            } }}/>
      <em>{gap} px</em>
    </div>
  </div>;
}
export function autoArrangeHelp(mode: SpaceMode) {
    const items = mode === "floating" ? "windows" : "panels";
    return `Automatically resize and arrange your ${items} to fit the screen. Your apps and content stay. New ${items} keep arranging automatically until you move or resize one.`;
}
export function AutoArrangeButton({ mode, onArrange, empty, label = "Auto arrange", iconOnly = false }: {
    mode: SpaceMode;
    onArrange: () => void;
    empty: boolean;
    label?: string;
    iconOnly?: boolean;
}) {
    const dialog = useRef<HTMLDialogElement>(null), title = useId(), description = useId();
    const [confirm, setConfirm] = useState(false);
    useLayoutEffect(() => {
        if (confirm && dialog.current && !dialog.current.open)
            dialog.current.showModal();
    }, [confirm]);
    return <>
    <button type="button" className={`workspace-arrange${iconOnly ? " workspace-arrange-icon" : ""}`} aria-label={iconOnly ? label : undefined} aria-description={iconOnly ? undefined : autoArrangeHelp(mode)} data-nav-tooltip={iconOnly ? label : autoArrangeHelp(mode)} disabled={empty} onClick={() => setConfirm(true)}><WIcon d={iconOnly ? RESET : TILED}/>{!iconOnly && label}</button>
    {confirm && <dialog ref={dialog} className="workspace-arrange-dialog" aria-labelledby={title} aria-describedby={description} onClose={() => setConfirm(false)} onKeyDown={e => e.stopPropagation()} onClick={e => {
                if (e.target !== e.currentTarget)
                    return;
                const r = e.currentTarget.getBoundingClientRect();
                if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
                    e.currentTarget.close();
            }}>
      <h2 id={title}>Auto arrange {mode === "floating" ? "windows" : "tiles"}?</h2>
      <p id={description}>Your current {mode === "floating" ? "window positions and sizes" : "tiled layout"} will be replaced. We’ll resize and arrange your panels for this screen. New apps will arrange automatically until you move or resize a panel. Your apps, tab groups and content stay.</p>
      <div><button type="button" className="tw-btn workspace-arrange-cancel" ref={cancelFocus} onClick={() => dialog.current?.close()}>Cancel</button><button className="tw-btn tw-btn-primary" onClick={() => { onArrange(); dialog.current?.close(); }}>Auto arrange</button></div>
    </dialog>}
  </>;
}
