"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CUSTOM_PRESET, kindLine, toolIcon, type ToolSummary, type ToolKind } from "./tools.ts";
import { subscribeTools } from "./tools-store.ts";
import { familyOf } from "./panel-nav.ts";
import { openSettings } from "./widget-context.tsx";
import { CHROME } from "./icons.ts";
import { WIcon } from "./WIcon.tsx";
import DrawerSlide from "./DrawerSlide.tsx";
import { hasNestedOverlay } from "./panel-popover.ts";
export function ToolOptionsPanel({ open, side, kind, toolId, title, onClose, children }: {
    open: boolean;
    side: "left" | "right";
    kind: ToolKind;
    toolId: string | null;
    title: string;
    onClose: () => void;
    children: ReactNode;
}) {
    const [tool, setTool] = useState<ToolSummary>();
    const optionsTitle = `${title} options`;
    const family = familyOf(kind, tool?.basedOn ?? tool?.preset);
    const description = family.preset ? family.name : kindLine(kind, tool?.preset ?? CUSTOM_PRESET);
    const close = useRef<HTMLButtonElement>(null);
    const panel = useRef<HTMLElement>(null);
    const dismiss = useRef(onClose);
    useEffect(() => { dismiss.current = onClose; }, [onClose]);
    useEffect(() => subscribeTools(s => setTool(s.tools.find(t => t.id === toolId))), [toolId]);
    useEffect(() => {
        if (!open)
            return;
        const previous = document.activeElement as HTMLElement | null;
        close.current?.focus({ preventScroll: true });
        const key = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !e.defaultPrevented && !hasNestedOverlay(panel.current)) {
                e.preventDefault();
                e.stopPropagation();
                dismiss.current();
            }
        };
        window.addEventListener('keydown', key, true);
        return () => {
            window.removeEventListener('keydown', key, true);
            if (previous?.isConnected)
                previous.focus({ preventScroll: true });
        };
    }, [open]);
    return <DrawerSlide open={open} side={side} kind="menu" identity={`${kind}:${toolId ?? "new"}`}>
    {present => <>
    <div className={`ms-scrim ms-scrim-clear${open ? ' open' : ''}`} onClick={onClose} aria-hidden/>
    <aside ref={panel} className={`ms tool-options-panel${open ? ' open' : ''}`} aria-label={optionsTitle} aria-hidden={!open} inert={!open}>
      <header className="to-head"><div><h2>{optionsTitle}</h2><p>Make this app work for you</p></div><button ref={close} className="to-close" aria-label={`Close ${optionsTitle}`} onClick={onClose}><WIcon d={CHROME.close}/></button></header>
      <div className="to-scroll">
        <div className="to-tool"><span className="to-tool-icon"><WIcon d={toolIcon(kind, tool?.options, tool?.preset)}/></span><div><small>{description}</small><h3>{title}</h3><span>Editing this saved app</span></div></div>
        <div className="to-editor">{present && children}</div>
      </div>
      <footer className="to-footer"><button className="to-general" onClick={() => openSettings({ area: 'tools', tool: kind })}><WIcon d={CHROME.settings}/>App defaults</button><button className="to-done" onClick={onClose}>Done</button></footer>
    </aside>
    </>}
  </DrawerSlide>;
}
