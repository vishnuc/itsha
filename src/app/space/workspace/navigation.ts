export type NavigationSection = "spaces" | "add" | "local_31e06f7d89fe" | "menu" | "account" | null;
export const NAVIGATION_REQUEST = "itsha-navigation-request";
export const NAVIGATION_CHANGED = "itsha-navigation-changed";
export const MENU_VIEW = "itsha-menu-view";
export type NavigationRequest = {
    section: NavigationSection;
    select: () => void;
};
let selectingNavigation = 0;
export function openNavigation(section: NavigationSection, open: () => void = () => { }) {
    const select = () => {
        selectingNavigation++;
        try {
            window.dispatchEvent(new CustomEvent<NavigationSection>(NAVIGATION_CHANGED, { detail: section }));
            open();
        }
        finally {
            selectingNavigation--;
        }
    };
    if (selectingNavigation) {
        select();
        return;
    }
    const request = new CustomEvent<NavigationRequest>(NAVIGATION_REQUEST, { cancelable: true, detail: { section, select } });
    if (window.dispatchEvent(request))
        select();
}
export type MenuView = "profile" | "local_0c95c7ece1ce" | "account" | "appearance" | "assets" | "local_e3c260f121aa" | "activity" | "settings" | "local_3e860f41a5ea" | "notifications" | "support" | "help" | "apps" | null;
export type Local_ee4c2b86bba8 = "local_3e860f41a5ea" | "local_e3c260f121aa" | "support";
const Local_713fafdd0073 = "local_695ff242d4b3";
const local_3be5b9a3603f = (value: unknown): value is Local_ee4c2b86bba8 => value === "local_3e860f41a5ea" || value === "local_e3c260f121aa" || value === "support";
export function local_4ceb3d02289e(): Local_ee4c2b86bba8 {
    try {
        const saved = localStorage.getItem(Local_713fafdd0073);
        if (local_3be5b9a3603f(saved))
            return saved;
    }
    catch { }
    return "local_3e860f41a5ea";
}
export function local_ed200e658eef(view: unknown) {
    if (!local_3be5b9a3603f(view))
        return;
    try {
        localStorage.setItem(Local_713fafdd0073, view);
    }
    catch { }
}
export type Local_ccca0b6a0cc7 = "account" | "profile";
export type NavigationSnapshot = {
    picker: boolean;
    pickerFor: string | null;
    query: string;
    category: string;
    menu: boolean;
    people: boolean;
    drawer: {
        view: MenuView;
        local_9dd409c651f8?: Local_ccca0b6a0cc7;
    } | null;
    appearanceOnly?: boolean;
};
let liveNavigationSnapshot: NavigationSnapshot | null = null;
const navigationScope = (user: string, space: string) => JSON.stringify([user, space]);
const closedNavigation = (): NavigationSnapshot => ({ picker: false, pickerFor: null, query: "", category: "All", menu: false, people: false, drawer: null, appearanceOnly: false });
let liveNavigationScope: string | null = null;
let requestedWorkspaceNavigation: {
    scope: string;
    view: "appearance" | "people";
} | null = null;
export function requestWorkspaceAppearance(user: string, space: string) {
    requestedWorkspaceNavigation = { scope: navigationScope(user, space), view: "appearance" };
}
export function requestWorkspacePeople(user: string, space: string) {
    requestedWorkspaceNavigation = { scope: navigationScope(user, space), view: "people" };
}
export function readNavigation(user: string, space: string): NavigationSnapshot {
    const scope = navigationScope(user, space);
    const destination = requestedWorkspaceNavigation;
    if (destination && scope === destination.scope)
        return destination.view === "people"
            ? { ...closedNavigation(), people: true }
            : { ...closedNavigation(), drawer: { view: "appearance" }, appearanceOnly: true };
    return scope === liveNavigationScope ? liveNavigationSnapshot ?? closedNavigation() : closedNavigation();
}
export function rememberNavigation(user: string, space: string, snapshot: NavigationSnapshot) {
    const scope = navigationScope(user, space);
    if (requestedWorkspaceNavigation?.scope === scope || scope !== liveNavigationScope)
        requestedWorkspaceNavigation = null;
    liveNavigationScope = scope;
    liveNavigationSnapshot = snapshot;
}
