import { cloneElement, isValidElement, memo, useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type PointerEvent, type ReactNode } from "react";
import { exportLocalBackup, importLocalBackup } from "./unit_100dedbde118171d.ts";
import type { Local_ccca0b6a0cc7, MenuView } from "../../app/space/workspace/navigation.ts";
import { MENU_VIEW } from "../../app/space/workspace/navigation.ts";
import type { HistoryRow } from "./unit_fd05d6c98196fd2b.ts";
import { WIcon } from "../../app/space/workspace/WIcon.tsx";
import { CHROME } from "../../app/space/workspace/icons.ts";
import DrawerSlide from "../../app/space/workspace/DrawerSlide.tsx";
import { handoffFocus } from "../../app/space/workspace/focus-handoff.ts";
export const preparePage = (_view: string): Promise<void> | undefined => undefined;
const CLOUD_ICON = "M7 19h10a4 4 0 0 0 .9-7.9A6 6 0 0 0 6.2 10.1 4.5 4.5 0 0 0 7 19Z";
const DOWNLOAD_ICON = "M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4";
const UPLOAD_ICON = "M12 15V3m-4 4 4-4 4 4M4 16v4h16v-4";
type Props = {
    initialView?: MenuView;
    local_1041ef6faffa?: Local_ccca0b6a0cc7;
    onViewChange?: (view: MenuView, local_9dd409c651f8: Local_ccca0b6a0cc7) => void;
    appearance: ReactNode;
    account?: ReactNode;
    accountTrigger?: ReactNode;
    onBackMenu?: () => void;
    tabbed?: boolean;
    navbarPosition?: "left" | "right" | "top" | "bottom";
    open: boolean;
    dragging?: boolean;
    didDrag?: () => boolean;
    onAppearanceChange?: (shown: boolean) => void;
    onStartWizard?: () => void;
    onPrepareWizard?: () => void;
    onPrepareAppearance?: () => Promise<void>;
    onClose: () => void;
    local_0c73051abea3: (row: HistoryRow) => void;
    onAddWidget: (wkey: string) => void;
    onDragWidget?: (e: PointerEvent<HTMLElement>, wkey: string) => void;
};
const AssetsPanel = memo(function AssetsPanel({ initialView, local_1041ef6faffa, onViewChange, appearance, tabbed = false, navbarPosition = "left", open, dragging = false, didDrag, onClose, onAppearanceChange, onPrepareAppearance, }: Props) {
    const [view, setView] = useState<MenuView>(initialView === "appearance" ? "appearance" : null);
    const [appearanceEverMounted, setAppearanceEverMounted] = useState(view === "appearance");
    const drawer = useRef<HTMLElement>(null);
    const fileInput = useRef<HTMLInputElement>(null);
    const local_9dd409c651f8: Local_ccca0b6a0cc7 = local_1041ef6faffa ?? "account";
    const changeView = (next: MenuView) => {
        const allowed: MenuView = next === "appearance" ? "appearance" : null;
        if (allowed !== view) {
            handoffFocus(drawer.current);
            if (allowed === "appearance")
                setAppearanceEverMounted(true);
            setView(allowed);
        }
    };
    useLayoutEffect(() => {
        onAppearanceChange?.(view === "appearance");
    }, [view, onAppearanceChange]);
    useEffect(() => {
        onViewChange?.(view, local_9dd409c651f8);
    }, [view, local_9dd409c651f8, onViewChange]);
    useLayoutEffect(() => {
        const selectView = (e: Event) => {
            const detail = (e as CustomEvent<{
                view?: string;
            }>).detail;
            const v = detail?.view;
            if (v === "menu") {
                changeView(null);
                return;
            }
            if (v === "appearance") {
                void onPrepareAppearance?.();
                changeView("appearance");
            }
        };
        window.addEventListener(MENU_VIEW, selectView);
        return () => window.removeEventListener(MENU_VIEW, selectView);
    }, [view, onPrepareAppearance]);
    const handleExport = async () => {
        const bytes = await exportLocalBackup();
        const url = URL.createObjectURL(new Blob([Uint8Array.from(bytes).buffer]));
        const link = document.createElement("a");
        link.href = url;
        link.download = "workspace.sqlite";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    const handleImport = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = "";
        if (!file)
            return;
        await importLocalBackup(new Uint8Array(await file.arrayBuffer()));
        location.reload();
    };
    return (<DrawerSlide open={open} side={navbarPosition === "left" ? "left" : "right"} kind="menu" identity={view ?? "menu"}>
      {(present) => (<>
          <div className={`ms-scrim${view !== "appearance" ? "" : " ms-scrim-clear"}${open ? " open" : ""}`} style={dragging ? { visibility: "hidden", pointerEvents: "none", transition: "none" } : undefined} onClick={onClose} aria-hidden="true"/>
          <aside ref={drawer} tabIndex={-1} className={`ms assets-panel${view ? " expanded" : ""}${open ? " open" : ""} workspace-menu${view === "appearance" ? " workspace-appearance-panel" : ""}${tabbed ? " mobile-nav-pane" : ""}`} style={dragging ? { visibility: "hidden", pointerEvents: "none", transition: "none" } : undefined} aria-hidden={!open || dragging} inert={!open || dragging} onClickCapture={(event) => {
                if (didDrag?.()) {
                    event.preventDefault();
                    event.stopPropagation();
                }
            }} aria-label={view === "appearance" ? "Space appearance" : "Menu"}>
            {!tabbed && view !== "appearance" && (<header className="workspace-menu-head">
                <h2>Menu</h2>
                <button className="workspace-menu-close" onClick={onClose} aria-label="Close menu" title="Close menu">
                  <WIcon d={CHROME.close}/>
                </button>
              </header>)}
            {!view && (<>
                <nav className="assets-rail workspace-menu-list" aria-label="Space menu">
                  <a href="https://itsha.com" target="_blank" rel="noopener" className="workspace-menu-link" style={{ textDecoration: "none" }}>
                    <span className="workspace-menu-icon"><WIcon d={CLOUD_ICON}/></span>
                    <span className="workspace-menu-copy"><strong>Get Itsha Cloud</strong><small>Sync across devices, mobile apps, AI and more tools</small></span>
                    <WIcon d={CHROME.forward} className="workspace-menu-chevron"/>
                  </a>
                  {!tabbed && (<button type="button" data-nav-tooltip="Theme, navbar and space layout" onPointerEnter={(event) => {
                        if (event.pointerType === "mouse")
                            void onPrepareAppearance?.();
                    }} onPointerDown={() => { void onPrepareAppearance?.(); }} onClick={() => {
                        void onPrepareAppearance?.();
                        window.dispatchEvent(new CustomEvent("itsha-open-appearance"));
                        changeView("appearance");
                    }}>
                      <span className="workspace-menu-icon"><WIcon d={CHROME.appearance}/></span>
                      <span className="workspace-menu-copy"><strong>Appearance</strong><small>Theme, navbar and space layout</small></span>
                      <WIcon d={CHROME.forward} className="workspace-menu-chevron"/>
                    </button>)}
                  <button type="button" data-nav-tooltip="Download local database" onClick={() => void handleExport()}>
                    <span className="workspace-menu-icon"><WIcon d={DOWNLOAD_ICON}/></span>
                    <span className="workspace-menu-copy"><strong>Export backup</strong><small>Download your local workspace database</small></span>
                    <WIcon d={CHROME.forward} className="workspace-menu-chevron"/>
                  </button>
                  <button type="button" data-nav-tooltip="Restore from a .sqlite file" onClick={() => fileInput.current?.click()}>
                    <span className="workspace-menu-icon"><WIcon d={UPLOAD_ICON}/></span>
                    <span className="workspace-menu-copy"><strong>Restore backup</strong><small>Load a saved .sqlite backup file</small></span>
                    <WIcon d={CHROME.forward} className="workspace-menu-chevron"/>
                  </button>
                  <input ref={fileInput} type="file" accept=".sqlite" hidden onChange={(e) => void handleImport(e)}/>
                </nav>
                <footer className="workspace-menu-account" aria-label="Itsha">
                  <a className="tw-userentry" href="https://itsha.com" target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>
                    <img src="/itsha-face.svg" alt="Itsha" width={28} height={28}/>
                    <span className="tw-userentry-copy">
                      <strong>Itsha Self-Hosted</strong>
                      <small>Want mobile apps &amp; sync? itsha.com</small>
                    </span>
                    <WIcon d={CHROME.forward} className="workspace-account-chevron"/>
                  </a>
                </footer>
              </>)}
            {appearanceEverMounted && (<div className="workspace-appearance-host" data-parked={view !== "appearance" || !present || undefined} aria-hidden={view !== "appearance" || !present} inert={view !== "appearance" || !present}>
                {isValidElement<{
                    open: boolean;
                }>(appearance) ? cloneElement(appearance, { open: open && view === "appearance" }) : appearance}
              </div>)}
          </aside>
        </>)}
    </DrawerSlide>);
});
export default AssetsPanel;
