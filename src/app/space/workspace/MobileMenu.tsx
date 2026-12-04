"use client";
import { memo, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { CHROME } from "./icons.ts";
import { WIcon } from "./WIcon.tsx";
import { useToolLabels } from "./tool-names.ts";
import type { FlatTab } from "./tree.ts";
import { onDemand } from "./on-demand.tsx";
import PanelLoader from "./PanelLoader.tsx";
import DrawerSlide from "./DrawerSlide.tsx";
import { whenPresented } from "./presentation.tsx";
const MobileLayoutEditor = onDemand<ComponentProps<typeof import("./MobileLayoutEditor.tsx").MobileLayoutEditor>>(() => import("./MobileLayoutEditor.tsx").then(m => ({ default: m.MobileLayoutEditor })), p => p.open, (p, failed, retry) => failed ? <div className="twe"><p>Could not load space layouts.</p><button className="tw-btn" onClick={retry}>Try again</button></div>
    : <PanelLoader name="tab order" delay/>);
export const preloadMobileMenu = MobileLayoutEditor.preload;
import type { MobileLayoutState } from "./useMobileLayout.ts";
export const MobileMenu = memo(function MobileMenu({ open, tabs, mobileLayout, footer, account, onAdd, onSelect, onRemove, onClose, owner = true, }: {
    owner?: boolean;
    open: boolean;
    tabs: FlatTab[];
    mobileLayout: MobileLayoutState;
    onSelect: (t: FlatTab) => void;
    footer?: ReactNode;
    account?: ReactNode;
    onAdd?: () => void;
    onRemove: (t: FlatTab) => void;
    onClose: () => void;
}) {
    useToolLabels();
    const [editorReady, setEditorReady] = useState(open);
    if (open && !editorReady)
        setEditorReady(true);
    const sheet = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const surface = sheet.current, previous = document.activeElement;
        if (!open || !surface || !previous?.matches(".tw.tw-unified-nav"))
            return;
        let frame = 0;
        const stop = whenPresented(surface, () => {
            frame = requestAnimationFrame(() => {
                frame = requestAnimationFrame(() => {
                    if (surface.isConnected && !surface.closest('[inert],[data-preparing]') &&
                        (document.activeElement === previous || document.activeElement === document.body))
                        (surface.querySelector<HTMLElement>(".mobile-menu-full-head button") ?? surface).focus({ preventScroll: true });
                });
            });
        });
        return () => { stop(); cancelAnimationFrame(frame); };
    }, [open]);
    return (<DrawerSlide open={open} side="right" kind="menu" bounded>
      <div className={`ms-scrim${open ? " open" : ""}`} onClick={onClose} aria-hidden="true"/>
      <div ref={sheet} tabIndex={-1} className={`ms mobile-workspace-menu${open ? " open" : ""}`} role="dialog" aria-label="Menu" aria-hidden={!open} inert={!open}>
        <header className="mobile-menu-full-head"><h2>Menu</h2><button type="button" aria-label="Close menu" onClick={onClose}><WIcon d={CHROME.close}/></button></header>
        {owner && onAdd && <nav className="mobile-menu-navigation" aria-label="Space navigation">
          <button className="mobile-menu-add" onClick={onAdd}><WIcon d={CHROME.plus}/><span>Add apps</span></button>
        </nav>}
        <div className="ms-inner">
          {editorReady ? <MobileLayoutEditor tabs={tabs} open={open} mobileLayout={mobileLayout} onSelect={onSelect} onRemove={owner ? onRemove : undefined} onClose={onClose}/>
            : null}
        </div>
        {footer && <nav className="mobile-menu-footer" aria-label="Settings and more">{footer}</nav>}
        {account && <footer className="workspace-menu-account" aria-label="Account">{account}</footer>}
      </div>
    </DrawerSlide>);
}, (prev, next) => !prev.open && !next.open);
