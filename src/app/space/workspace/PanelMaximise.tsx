"use client";
import { createContext, useContext } from "react";
import { WIcon } from "./WIcon.tsx";
import { CHROME } from "./icons.ts";
export const PanelMaximiseContext = createContext<{
    maximised: boolean;
    toggle: () => void;
} | null>(null);
export function usePanelMaximiseItem() {
    const panel = useContext(PanelMaximiseContext);
    return panel ? {
        label: panel.maximised ? "Restore panel" : "Maximize panel",
        icon: panel.maximised ? CHROME.shrink : CHROME.expand,
        onSelect: panel.toggle,
    } : null;
}
export function PanelMaximise() {
    const panel = useContext(PanelMaximiseContext);
    if (!panel)
        return null;
    const label = panel.maximised ? "Restore panel" : "Maximize panel";
    return <button type="button" className="panel-body-max" title={label} aria-label={label} aria-pressed={panel.maximised} onPointerDown={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); panel.toggle(); }}>
    <WIcon d={panel.maximised ? CHROME.shrink : CHROME.expand}/>
  </button>;
}
