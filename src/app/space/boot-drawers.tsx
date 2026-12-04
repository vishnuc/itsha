"use client";
import { memo, useEffect, useLayoutEffect, useRef, type ComponentProps } from "react";
import { PresentationSession } from "./workspace/presentation.tsx";
import { onDemand } from "./workspace/on-demand.tsx";
import { withSharedChromeStyles } from "./workspace/bodies/shared-style-loaders.ts";
import PanelLoader from "./workspace/PanelLoader.tsx";
import DrawerSlide from "./workspace/DrawerSlide.tsx";
import { WIcon } from "./workspace/WIcon.tsx";
import { CHROME } from "./workspace/icons.ts";
const MENU_VERSION = process.env.ITSHA_APP_VERSION ? `Itsha v${process.env.ITSHA_APP_VERSION}` : "";
import { MENU_VIEW, type Local_ee4c2b86bba8, type MenuView } from "./workspace/navigation.ts";
type AssetsProps = ComponentProps<typeof import("../../local/adapters/unit_9789696d98b9fd24.tsx").default>;
type MenuRequest = {
    view?: string;
    room?: unknown;
};
type DeferredProps = AssetsProps & {
    pending: {
        current: MenuRequest | null;
    };
    loaded: {
        current: boolean;
    };
};
function local_a0ea73150454(view: unknown): Local_ee4c2b86bba8 | null {
    return view === "support" || view === "local_3e860f41a5ea" || view === "local_e3c260f121aa" ? view : null;
}
const Assets = onDemand<DeferredProps>(() => withSharedChromeStyles(() => import("../../local/adapters/unit_9789696d98b9fd24.tsx")).then(module => ({ default: function Loaded({ pending, loaded, ...props }: DeferredProps) {
        const firstRequest = useRef(pending.current);
        const requested = firstRequest.current?.view;
        const initialView: MenuView | undefined = props.open && requested
            ? requested === "menu" ? null : ["profile", "local_0c95c7ece1ce", "account", "appearance", "assets", "local_e3c260f121aa", "activity", "settings", "local_3e860f41a5ea", "notifications", "support", "help"].includes(requested) ? requested as MenuView : props.initialView
            : props.initialView;
        useLayoutEffect(() => {
            loaded.current = true;
            const request = pending.current;
            if (props.open && request && (request !== firstRequest.current || !local_a0ea73150454(request.view) || request.room)) {
                window.dispatchEvent(new CustomEvent(MENU_VIEW, { detail: request }));
            }
            pending.current = null;
            return () => { loaded.current = false; };
        }, [pending, loaded]);
        return <module.default {...props} initialView={initialView}/>;
    } })), p => p.open, (p, failed, retry) => {
    const local_31e06f7d89fe = local_a0ea73150454(p.pending.current ? p.pending.current.view : p.initialView);
    const title = local_31e06f7d89fe ? "Local_460b3a7da007" : "Menu";
    return <DrawerSlide open={p.open} side={(p.navbarPosition ?? "left") === "left" ? "left" : "right"} kind={local_31e06f7d89fe ? "local_31e06f7d89fe" : "menu"}>
      <div className="ms-scrim open" onClick={p.onClose} aria-hidden="true"/>
      <aside className={`ms assets-panel open ${local_31e06f7d89fe ? "local_cf610a68b128" : "workspace-menu"}${p.tabbed && !local_31e06f7d89fe ? " mobile-nav-pane" : ""}`} aria-label={title} aria-busy={!failed}>
        
        {local_31e06f7d89fe ? null : <header className="workspace-menu-head"><h2>{p.tabbed ? "More" : "Menu"}</h2>{MENU_VERSION && <span className="menu-version">{MENU_VERSION}</span>}
          <button className="workspace-menu-close" onClick={p.onClose} aria-label={p.tabbed ? "Close more" : "Close menu"} title={p.tabbed ? "Close more" : "Close menu"}><WIcon d={CHROME.close}/></button>
        </header>}
        <div className="ms-inner">{failed ? <button className="tw-btn" onClick={retry}>Try again</button> : <PanelLoader name={local_31e06f7d89fe ? "local_31e06f7d89fe" : "menu"}/>}</div>
      </aside>
    </DrawerSlide>;
}, undefined, false, true);
function AssetsPanelImpl(props: AssetsProps) {
    const pending = useRef<MenuRequest | null>(null), loaded = useRef(false);
    useEffect(() => {
        const remember = (event: Event) => {
            if (!loaded.current)
                pending.current = (event as CustomEvent).detail;
        };
        window.addEventListener(MENU_VIEW, remember);
        return () => window.removeEventListener(MENU_VIEW, remember);
    }, []);
    return <PresentationSession><Assets {...props} pending={pending} loaded={loaded}/></PresentationSession>;
}
export const AssetsPanel = memo(AssetsPanelImpl, (prev, next) => !prev.open && !next.open && prev.navbarPosition === next.navbarPosition && prev.tabbed === next.tabbed && prev.initialView === next.initialView);
export const preloadAssetsPanel = Assets.preload;
export const preloadAssetsPanelEarly = Assets.preloadEarly;
export function local_de281005f2bf(tab: Local_ee4c2b86bba8) {
    void Assets.preload();
    return withSharedChromeStyles(() => import("../../local/adapters/unit_9789696d98b9fd24.tsx")).then(module => module.preparePage(tab)).catch(() => { });
}
export const UserMenu = onDemand<ComponentProps<typeof import("../../local/adapters/unit_5f46b505486f8291.ts").UserMenu>>(() => import("../../local/adapters/unit_5f46b505486f8291.ts").then(module => ({ default: module.UserMenu })), () => true, (props, failed, retry) => failed ? <button onClick={retry}>Try again</button> : <span>{props.label}</span>, undefined, true);
