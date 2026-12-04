"use client";
import { PanelMaximise, usePanelMaximiseItem } from "../PanelMaximise.tsx";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { loadNavbarPosition } from "../../../../lib/space-chrome-hint.ts";
import { NAVIGATION_CHANGED } from "../navigation.ts";
import { BASE_KEY_OF, KIND_LABEL, PARENT_LABEL, saysParent, TOOL_NAME_MAX, CUSTOM_PRESET, type ToolKind } from "../tools.ts";
import { widgetLabel, useToolLabels } from "../tool-names.ts";
import RenameTool, { renameTool, renameToolCopy } from "./RenameTool.tsx";
import { RenameDialog } from "./PanelRename.tsx";
import { ToolMoreMenu, type ToolMoreItem } from "./ToolMoreMenu.tsx";
import { WIcon } from "../WIcon.tsx";
import { CHROME } from "../icons.ts";
import { openSettings, PANEL_APPEARANCE_EVENT, TOOL_OPTIONS_EVENT, useWidget } from "../widget-context.tsx";
import { ToolOptionsPanel } from "../ToolOptionsPanel.tsx";
import { useIsBoardOwner, useOwnBoard } from "../space-access.ts";
import { createTool, knownTool } from "../tools-store.ts";
import { BACK_LAYER, useBack } from "../back-stack.ts";
import { BodyShareTag } from "../../../../local/adapters/unit_befc00792236243c.ts";
import { isPublicView } from "../public/public-mode.ts";
import { warmFamilyHome } from "./family-home-module.ts";
const COPY_ICON = "M9 9h11v11H9zM5 15H4V4h11v1";
export function ToolFrame({ kind, toolId, renameId, title, icon, hideParent = false, creation = false, settings, children, aside, mobilePrimary, mobileItems = [], mobileSearch, onBack, onHome, backLabel, listLayout, calendarLayout, todoViews }: {
    kind: ToolKind;
    toolId: string | null;
    listLayout?: boolean;
    calendarLayout?: boolean;
    todoViews?: boolean;
    renameId?: string;
    title?: string;
    hideParent?: boolean;
    settings?: ReactNode;
    children: ReactNode;
    aside?: ReactNode;
    mobilePrimary?: ReactNode;
    mobileItems?: ToolMoreItem[];
    mobileSearch?: ReactNode;
    onBack?: () => void;
    onHome?: () => void;
    creation?: boolean;
    backLabel?: string;
    icon?: string;
}) {
    useToolLabels();
    const widget = useWidget();
    const foreign = !!widget?.foreign;
    const viewOnly = widget ? !widget.canEdit : false;
    const owner = useIsBoardOwner(), ownBoard = useOwnBoard();
    const [copy, setCopy] = useState<"idle" | "saving" | "saved" | "error">("idle");
    async function copyToMine() {
        if (!toolId || copy === "saving")
            return;
        setCopy("saving");
        try {
            const r = await fetch("/api/v1/do", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ do: "read", tool: kind, in: toolId, data: {} }) });
            const t = (await r.json().catch(() => null))?.data?.tool as {
                name: string;
                preset: string;
                options: Record<string, unknown>;
            } | undefined;
            if (!r.ok || !t)
                throw new Error("read");
            const { run: _run, weekStart: _week, ...options } = t.options ?? {};
            void _run;
            void _week;
            if (kind === "note" && (t.preset === "affirmations" || t.preset === "local_4e904c2bdd61" || t.preset === "musicplayer" || t.preset === "voice"))
                options.basedOn = t.preset;
            const made = await createTool({ kind, preset: kind === "reminder" ? t.preset : CUSTOM_PRESET, name: t.name, options: options as never });
            const own = Object.fromEntries(Object.entries(options).filter(([k]) => k === "defaultRepeat" || k === "defaultLead"));
            if (made && kind === "reminder" && t.preset !== CUSTOM_PRESET && Object.keys(own).length)
                await fetch("/api/v1/do", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ do: "update", tool: kind, in: made.id, data: { options: own } }) }).catch(() => null);
            setCopy(made ? "saved" : "error");
        }
        catch {
            setCopy("error");
        }
    }
    const [open, setOpen] = useState(false);
    const [renaming, setRenaming] = useState(false);
    const [optionsSide, setOptionsSide] = useState<"left" | "right">("left");
    const [host, setHost] = useState<HTMLElement | null>(null);
    const frame = useRef<HTMLDivElement>(null);
    const optionsId = useId();
    const renameTarget = [renameId, toolId].find(id => !!id && /^t_[a-z0-9]{1,40}$/.test(id)) ?? null;
    const label = title ?? (toolId ? widgetLabel(`${BASE_KEY_OF[kind]}:${toolId}`, KIND_LABEL[kind]) : KIND_LABEL[kind]);
    const phone = !!widget?.mobile && !!widget.active;
    const goHome = () => {
        if (!widget || !toolId || !ownBoard || foreign || !(widget.visible ?? widget.active))
            return;
        if (widget.backToHome)
            widget.backToHome();
        else
            widget.update({ home: true });
    };
    const backIntent = toolId && ownBoard && !foreign ? { onPointerEnter: warmFamilyHome, onPointerDown: warmFamilyHome, onFocus: warmFamilyHome } : {};
    useBack(phone && !!toolId && !foreign && ownBoard, goHome, BACK_LAYER.tool);
    useBack(phone && !!onBack, () => onBack?.(), BACK_LAYER.page);
    useBack(phone && open, () => setOpen(false), BACK_LAYER.options);
    useEffect(() => {
        const select = (e: Event) => setOpen((e as CustomEvent<string | null>).detail === optionsId);
        const close = () => setOpen(false);
        window.addEventListener(TOOL_OPTIONS_EVENT, select);
        window.addEventListener(NAVIGATION_CHANGED, close);
        window.addEventListener('itsha-open-menu', close);
        window.addEventListener(PANEL_APPEARANCE_EVENT, close);
        return () => { window.removeEventListener(TOOL_OPTIONS_EVENT, select); window.removeEventListener(NAVIGATION_CHANGED, close); window.removeEventListener('itsha-open-menu', close); window.removeEventListener(PANEL_APPEARANCE_EVENT, close); };
    }, [optionsId]);
    const compact = !!(widget?.compact ?? widget?.mobile) && !isPublicView();
    const maximise = usePanelMaximiseItem();
    const wasSearch = useRef(false);
    useLayoutEffect(() => {
        if (wasSearch.current && !mobileSearch && compact && document.activeElement === document.body)
            frame.current?.querySelector<HTMLButtonElement>(".tf-more")?.focus({ preventScroll: true });
        wasSearch.current = !!mobileSearch && compact;
    }, [compact, mobileSearch]);
    const canRename = owner && !foreign && !viewOnly && !!renameTarget;
    const canOptions = !!settings && owner && !foreign;
    const generalOptions = !creation && !toolId && !foreign;
    const showOptions = () => {
        const nextHost = frame.current?.closest<HTMLElement>('.tw') ?? null;
        setHost(nextHost);
        setOptionsSide(nextHost?.classList.contains('tw-mobile') || loadNavbarPosition() !== "left" ? "right" : "left");
        window.dispatchEvent(new CustomEvent(TOOL_OPTIONS_EVENT, { detail: optionsId }));
    };
    const hasAppItems = mobileItems.length > 0 || !!onHome;
    const canCopy = !owner && !!toolId;
    const hasCommonItems = canRename || canCopy || canOptions || generalOptions || !!maximise;
    const appItems: ToolMoreItem[] = [
        ...mobileItems,
        ...(onHome ? [{ label: "Home", icon: CHROME.home, onSelect: onHome }] : [])
    ];
    const commonItems: ToolMoreItem[] = [
        ...(canRename ? [{ label: "Rename", icon: CHROME.pencil, separator: hasAppItems, onSelect: () => setRenaming(true) }] : []),
        ...(canCopy ? [{ separator: hasAppItems && !canRename, label: copy === "saved" ? "Saved to My Apps" : copy === "error" ? "Copy to my account again" : "Copy to my account", icon: copy === "saved" ? CHROME.check : COPY_ICON, disabled: copy === "saving" || copy === "saved", onSelect: () => void copyToMine() }] : []),
        ...(canOptions ? [{ label: "Options", icon: CHROME.sliders, separator: hasAppItems && !canRename && !canCopy, onSelect: showOptions }] : generalOptions ? [{ label: "General app settings", icon: CHROME.settings, separator: hasAppItems && !canRename && !canCopy, onSelect: () => openSettings({ area: 'tools', tool: kind }) }] : []),
        ...(maximise ? [{ ...maximise, separator: !canRename && !canCopy && !canOptions && !generalOptions && hasAppItems }] : [])
    ];
    if (isPublicView())
        return <div className="tf tf-ro public-tool-frame" ref={frame}><div className="tf-main" data-list-layout={listLayout || undefined}>
    <div className="tf-bar public-tool-bar">
      {onBack && <button type="button" className="tf-menu" aria-label={`Back to ${backLabel ?? label}`} onClick={onBack}><WIcon d={CHROME.back}/></button>}
      {onHome && <button type="button" className="tf-menu" aria-label={`${label} home`} onClick={onHome}><WIcon d={CHROME.home}/></button>}
      <span className="tf-aside">{aside}</span>
    </div>
    <div className="tf-content" data-calendar-layout={calendarLayout || undefined}>{children}</div>
  </div></div>;
    return <div className={`tf${viewOnly ? ' tf-ro' : ''}`} ref={frame}>
    <div className="tf-main" data-list-layout={listLayout || undefined}>
      {compact ? <div className="tf-bar tf-mobile-bar" data-bar-glass="">
        {mobileSearch ?? <>
          {onBack ? <button className="tf-menu" title={`Back to ${backLabel ?? label}`} aria-label={`Back to ${backLabel ?? label}`} {...backIntent} onClick={onBack}><WIcon d={CHROME.back}/></button>
                    : toolId && !foreign && ownBoard && <button className="tf-menu" title="Back to app home" aria-label="Back to app home" {...backIntent} onClick={goHome}><WIcon d={CHROME.back}/></button>}
          <span className="tf-title" title={label}>{label}</span>
          <span className="tf-aside">{mobilePrimary}</span>
          {(hasAppItems || hasCommonItems) && <ToolMoreMenu title={label} items={[...appItems, ...commonItems]}/>}
          {!widget?.mobile && <BodyShareTag />}
        </>}
      </div> : <div className="tf-bar" data-todo-views={todoViews || undefined} data-bar-glass="">
        {onBack ? <button className="tf-menu" title={`Back to ${backLabel ?? label}`} aria-label={`Back to ${backLabel ?? label}`} {...backIntent} onClick={onBack}><WIcon d={CHROME.back}/></button>
                : toolId && !foreign && ownBoard && <button className="tf-menu" title="Back to app home" aria-label="Back to app home" {...backIntent} onClick={goHome}><WIcon d={CHROME.back}/></button>}
        {onHome && <button className="tf-menu tf-home" title={`${label} home`} aria-label={`${label} home`} onClick={onHome}><WIcon d={CHROME.home}/></button>}
        {icon && <WIcon d={icon} className="tf-title-icon"/>}
        <span className="tf-title" data-kind={hideParent || saysParent(kind, label) ? undefined : PARENT_LABEL[kind]}>{label}</span><span className="tf-aside">{aside}</span>
        
        {owner && !foreign && !viewOnly && renameTarget && <RenameTool kind={kind} toolId={renameTarget} name={label}/>}
        {!owner && toolId && <button type="button" className={`tf-tool tf-copy${copy === "saved" ? " done" : ""}`} disabled={copy === "saving" || copy === "saved"} title={copy === "saved" ? "Saved to My Apps" : copy === "error" ? "Couldn't copy. Try again." : "Copy to my account"} aria-label={copy === "saved" ? "Saved to My Apps" : "Copy to my account"} onClick={() => void copyToMine()}>
          <WIcon d={copy === "saved" ? CHROME.check : COPY_ICON}/>{copy === "saved" && <span>Saved to My Apps</span>}</button>}
        <PanelMaximise />
        {settings && owner && !foreign ? <button className="tf-gear" title={`${label} options`} aria-label={`${label} options`} aria-expanded={open} onClick={showOptions}><WIcon d={CHROME.sliders}/></button> : !creation && !toolId && !foreign && <button className="tf-gear" title="General tool settings" aria-label="General tool settings" onClick={() => openSettings({ area: 'tools', tool: kind })}><WIcon d={CHROME.settings}/></button>}
        
        <BodyShareTag />
      </div>}
      <div className="tf-content" data-calendar-layout={calendarLayout || undefined}>{children}</div>
    </div>
    {renaming && renameTarget && canRename && <RenameDialog {...renameToolCopy(kind, knownTool(renameTarget))} name={label} max={TOOL_NAME_MAX} onSave={next => renameTool(kind, renameTarget, next)} onClose={() => setRenaming(false)}/>}
    {settings && owner && !foreign && host && createPortal(<ToolOptionsPanel open={open} side={optionsSide} kind={kind} toolId={toolId} title={label} onClose={() => setOpen(false)}>{settings}</ToolOptionsPanel>, host)}
  </div>;
}
