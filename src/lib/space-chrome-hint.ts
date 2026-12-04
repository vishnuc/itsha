export const SPACE_CHROME_HINT_KEY = "itsha_space_chrome_hint";
export const SPACE_LAYOUT_HINT_KEY = "itsha_space_layout_hint";
export type SpaceChrome = "bar" | "seamless";
export const MOBILE_BP_KEY = "itsha_space_mobile_bp";
export const MOBILE_BP_EXPLICIT_KEY = "itsha_space_mobile_bp_explicit";
export const MOBILE_BP_DEFAULT = 860;
export const MOBILE_BP_MIN = MOBILE_BP_DEFAULT;
export const MOBILE_BP_MAX = 4096;
export const TABLET_COMPACT_WIDTH = 600;
export type WorkspaceDevice = "phone" | "tablet" | "desktop";
export function workspaceDevice(): WorkspaceDevice {
    if (typeof navigator === "undefined")
        return "desktop";
    const ua = navigator.userAgent;
    if (/iPhone|iPod|Android.*Mobile/i.test(ua))
        return "phone";
    if (/iPad|Android/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1))
        return "tablet";
    return "desktop";
}
export function workspaceBreakpointFloor(device: WorkspaceDevice): number {
    return device === "desktop" ? MOBILE_BP_MIN : TABLET_COMPACT_WIDTH;
}
export function workspaceBreakpoint(value: number, device: WorkspaceDevice): number {
    let explicit = false;
    try {
        explicit = localStorage.getItem(MOBILE_BP_EXPLICIT_KEY) === "1";
    }
    catch { }
    return device !== "desktop" && value === MOBILE_BP_DEFAULT && !explicit ? TABLET_COMPACT_WIDTH : value;
}
export function setSpaceChromeHint(seamless: boolean) {
    const value: SpaceChrome = seamless ? "seamless" : "bar";
    document.documentElement.dataset.spaceChrome = value;
    try {
        localStorage.setItem(SPACE_CHROME_HINT_KEY, value);
    }
    catch { }
}
export const NAVBAR_POSITION_KEY = "itsha_space_navbar_position";
export type NavbarPosition = "top" | "left" | "right" | "bottom";
export const SIDEBAR_SIDE_KEY = "itsha_space_sidebar_side";
export type SidebarSide = "left" | "right";
const isNavbarPosition = (value: unknown): value is NavbarPosition => value === "top" || value === "left" || value === "right" || value === "bottom";
export function loadNavbarPosition(): NavbarPosition {
    try {
        const saved = localStorage.getItem(NAVBAR_POSITION_KEY);
        if (isNavbarPosition(saved))
            return saved;
        return localStorage.getItem(SIDEBAR_SIDE_KEY) === "right" ? "right" : "bottom";
    }
    catch {
        return "bottom";
    }
}
export function saveNavbarPosition(position: NavbarPosition) {
    if (!isNavbarPosition(position))
        return;
    document.documentElement.dataset.spaceNavbarPosition = position;
    document.documentElement.dataset.spaceSidebar = position === "right" ? "right" : "left";
    try {
        localStorage.setItem(NAVBAR_POSITION_KEY, position);
        if (position === "left" || position === "right")
            localStorage.setItem(SIDEBAR_SIDE_KEY, position);
    }
    catch { }
}
export const NAVBAR_HIDDEN_KEY = "itsha_space_navbar_hidden";
let pendingNavbarHidden: boolean | undefined;
let navbarSaveTimer = 0;
export function loadNavbarHidden(): boolean {
    if (pendingNavbarHidden !== undefined)
        return pendingNavbarHidden;
    try {
        return localStorage.getItem(NAVBAR_HIDDEN_KEY) === "1";
    }
    catch {
        return false;
    }
}
function flushNavbarHidden() {
    window.clearTimeout(navbarSaveTimer);
    window.removeEventListener("pagehide", flushNavbarHidden);
    if (pendingNavbarHidden === undefined)
        return;
    const hidden = pendingNavbarHidden;
    pendingNavbarHidden = undefined;
    if (hidden)
        document.documentElement.dataset.spaceNavbarHidden = "1";
    else
        delete document.documentElement.dataset.spaceNavbarHidden;
    try {
        if (hidden)
            localStorage.setItem(NAVBAR_HIDDEN_KEY, "1");
        else
            localStorage.removeItem(NAVBAR_HIDDEN_KEY);
    }
    catch { }
}
export function saveNavbarHidden(hidden: boolean) {
    if (pendingNavbarHidden === hidden)
        return;
    pendingNavbarHidden = hidden;
    window.clearTimeout(navbarSaveTimer);
    navbarSaveTimer = window.setTimeout(flushNavbarHidden, 560);
    window.addEventListener("pagehide", flushNavbarHidden);
}
export function loadSidebarSide(): SidebarSide {
    return loadNavbarPosition() === "right" ? "right" : "left";
}
export function saveSidebarSide(side: SidebarSide) { saveNavbarPosition(side); }
