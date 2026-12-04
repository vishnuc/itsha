import { migrateSoundId } from "./audio/focus-music/genres.ts";
import { bumpBoard } from "./board-signal.ts";
import { sanitizeWidgets } from "./widget-state.ts";
import type { FloatWin } from "./floats.ts";
import type { LayoutNode } from "./tree.ts";
import { spaceNamespace } from "./space-namespace.ts";
export { spaceNamespace } from "./space-namespace.ts";
import { MOBILE_BP_DEFAULT, MOBILE_BP_KEY, MOBILE_BP_EXPLICIT_KEY, MOBILE_BP_MAX, workspaceDevice, workspaceBreakpoint, workspaceBreakpointFloor } from "../../../lib/space-chrome-hint.ts";
import { OPACITY_MAX, OPACITY_MIN, OPACITY_DEFAULT, RADIUS_DEFAULT, ROLE_KEYS, WEIGHT_DEFAULT, clampOpacity, clampRadius, FONT_SIZE_DEFAULT, clampFontSize, THEME_PRESETS, asWall, canonicalWallImage, cleanBaseTheme, hasRoles, isMaterial, isFont, isHero, isThemeId, isWeight, noRoles, sanitize, sanitizeFloat, sanitizeRoles, sanitizeThemes, sanitizeState, starterLayout, FACES, type FaceKey, type ThemeFace, type ThemeSpec, type SpaceRoles, type SpaceWeight, type ThemeMaterial, type SpaceFont, type SpaceMode, type SpaceState, type Wallpaper } from "./space-state.ts";
export { FONTS, FONT_SIZE_DEFAULT, FONT_SIZE_MIN, FONT_SIZE_MAX, HERO_PRESETS, OPACITY_MAX, OPACITY_MIN, RADIUS_DEFAULT, RADIUS_MAX, RADIUS_MIN, SHIPPED_THEMES, DEFAULT_SOUNDS, DEFAULT_WALL_IMAGES, THEMES_MAX, THEME_PRESETS, LIVE_WALLPAPERS, WALLPAPERS, starterLayout, starterState, plainFace, sanitizeFace, FACES, isFace, type DefaultWallImage, type FaceKey, type ThemeFace, type ThemeSpec, type SpaceFont, type SpaceMode, type SpaceState, type ThemeMaterial, type ThemePreset, type Wallpaper, ROLE_KEYS, hasRoles, noRoles, sanitizeRoles, type RoleKey, type SpaceRoles, WEIGHTS, WEIGHT_DEFAULT, type SpaceWeight, } from "./space-state.ts";
export const LEGACY_NS = "itsha_space_";
let NS = LEGACY_NS;
let ACCOUNT = "";
const namespaceListeners = new Set<() => void>();
let namespaceNoticeQueued = false;
function notifyNamespace() {
    if (typeof window === "undefined" || namespaceNoticeQueued)
        return;
    namespaceNoticeQueued = true;
    queueMicrotask(() => { namespaceNoticeQueued = false; namespaceListeners.forEach(listener => listener()); });
}
export function subscribeNamespace(listener: () => void) {
    namespaceListeners.add(listener);
    return () => { namespaceListeners.delete(listener); };
}
export function bindSpace(userId: string, spaceId: string) {
    const next = spaceNamespace(userId, spaceId);
    if (NS !== next) {
        NS = next;
        notifyNamespace();
    }
    ACCOUNT = userId;
}
export function bindLegacy() {
    if (NS !== LEGACY_NS) {
        NS = LEGACY_NS;
        notifyNamespace();
    }
}
export const currentNamespace = () => NS;
export function restoreNamespace(ns: string) {
    if (NS !== ns) {
        NS = ns;
        notifyNamespace();
    }
}
const LAYOUT_KEY = "layout_v1";
const FLOATS_KEY = "floats_v1";
const AUTO_ARRANGE_KEY = "auto_arrange";
const MODE_KEY = "mode";
const COMPACT_KEY = "compact";
const MOBILE_ORDER_KEY = "mobile_order";
const TILE_GAP_KEY = "tile_gap";
const WALL_KEY = "wall";
const WALL_IMAGE_KEY = "wall_image";
const OPACITY_KEY = "opacity";
const HERO_KEY = "hero";
const HERO2_KEY = "hero2";
const ROLES_KEY = "roles";
const THEMEID_KEY = "themeid";
const BASE_THEME_KEY = "base_theme";
const MATERIAL_KEY = "material";
const RADIUS_KEY = "radius";
const FONT_KEY = "font";
const FONT_SIZE_KEY = "font_size";
const WEIGHT_KEY = "weight";
const k = (tail: string) => NS + tail;
let FACE: FaceKey = "light";
export function bindFace(f: FaceKey) { FACE = f; }
export const currentFace = () => FACE;
const OWN_LOOK_KEY = "own_look";
export const generalNamespace = (userId: string) => `itsha_look_${userId}_`;
let GENERAL_ON = false;
let RAW = false;
export function bindGeneralLook(on: boolean) { GENERAL_ON = on; }
const faceNs = (): string => {
    if (RAW || !GENERAL_ON || !ACCOUNT || NS === LEGACY_NS)
        return NS;
    try {
        return localStorage.getItem(NS + OWN_LOOK_KEY) === "1" || !hasGeneralLook(ACCOUNT) ? NS : generalNamespace(ACCOUNT);
    }
    catch {
        return NS;
    }
};
export function loadOwnLook(): boolean {
    try {
        return localStorage.getItem(k(OWN_LOOK_KEY)) === "1";
    }
    catch {
        return false;
    }
}
export function saveOwnLook(on: boolean) {
    try {
        if (on)
            localStorage.setItem(k(OWN_LOOK_KEY), "1");
        else
            localStorage.removeItem(k(OWN_LOOK_KEY));
    }
    catch { }
}
export function hasGeneralLook(userId: string): boolean {
    try {
        return localStorage.getItem(generalNamespace(userId) + "light_" + THEMEID_KEY) !== null;
    }
    catch {
        return false;
    }
}
function atPrefix<T>(prefix: string, fn: () => T): T {
    const prevNs = NS, prevRaw = RAW;
    NS = prefix;
    RAW = true;
    try {
        return fn();
    }
    finally {
        NS = prevNs;
        RAW = prevRaw;
    }
}
export function loadGeneralLook(userId: string): {
    light: ThemeFace;
    dark: ThemeFace;
} {
    return atPrefix(generalNamespace(userId), () => ({ light: loadFace("light"), dark: loadFace("dark") }));
}
export function saveGeneralLook(userId: string, look: {
    light: ThemeFace;
    dark: ThemeFace;
}) {
    atPrefix(generalNamespace(userId), () => { saveFace(look.light, "light"); saveFace(look.dark, "dark"); });
}
export function saveOwnFaces(look: {
    light: ThemeFace;
    dark: ThemeFace;
}) {
    const prev = RAW;
    RAW = true;
    try {
        saveFace(look.light, "light");
        saveFace(look.dark, "dark");
    }
    finally {
        RAW = prev;
    }
}
const fk = (tail: string, f: FaceKey = FACE) => `${faceNs()}${f}_${tail}`;
function readFace(tail: string, f: FaceKey = FACE): string | null {
    const v = localStorage.getItem(fk(tail, f));
    return v !== null ? v : localStorage.getItem(faceNs() + tail);
}
export function writeBothFaces(write: () => void) {
    const prev = FACE;
    try {
        for (const f of FACES) {
            FACE = f;
            write();
        }
    }
    finally {
        FACE = prev;
    }
}
function hasStoredAppearance(): boolean {
    return FACE_KEYS.some(key => FACES.some(f => readFace(key, f) !== null));
}
export function loadBaseTheme(): string | undefined {
    try {
        return cleanBaseTheme(readFace(BASE_THEME_KEY));
    }
    catch {
        return;
    }
}
export function saveBaseTheme(name: string | undefined) {
    try {
        const valid = cleanBaseTheme(name);
        if (valid)
            localStorage.setItem(fk(BASE_THEME_KEY), valid);
        else
            localStorage.removeItem(fk(BASE_THEME_KEY));
    }
    catch { }
}
const NONE = "none";
const LEGACY_WALL_IMAGE_KEY = "itsha_space_wall_image";
const SHARED_KEYS = [LAYOUT_KEY, FLOATS_KEY, AUTO_ARRANGE_KEY, MODE_KEY, COMPACT_KEY, MOBILE_ORDER_KEY, "widgets_v1", OWN_LOOK_KEY] as const;
const FACE_KEYS = [
    WALL_KEY, WALL_IMAGE_KEY, OPACITY_KEY, HERO_KEY, HERO2_KEY, ROLES_KEY, RADIUS_KEY, FONT_KEY,
    FONT_SIZE_KEY, WEIGHT_KEY, THEMEID_KEY, MATERIAL_KEY, BASE_THEME_KEY
] as const;
export const SPACE_KEYS = [
    ...SHARED_KEYS,
    TILE_GAP_KEY,
    "mobile_tab_groups_v2",
    ...FACE_KEYS,
    ...FACES.flatMap((f) => FACE_KEYS.map((t) => `${f}_${t}`))
] as const;
export function loadTileGap(): number {
    try {
        const raw = localStorage.getItem(k(TILE_GAP_KEY));
        if (raw !== null && raw.trim() !== "") {
            const value = Number(raw);
            if (Number.isFinite(value))
                return Math.min(24, Math.max(1, Math.round(value)));
        }
    }
    catch { }
    return 8;
}
export function saveTileGap(value: number) {
    try {
        localStorage.setItem(k(TILE_GAP_KEY), String(value));
    }
    catch { }
}
export { MOBILE_BP_DEFAULT, MOBILE_BP_MIN, MOBILE_BP_MAX } from "../../../lib/space-chrome-hint.ts";
export function loadLayout(): LayoutNode | null {
    try {
        const raw = localStorage.getItem(k(LAYOUT_KEY));
        if (raw === null)
            return starterLayout();
        if (raw === "null")
            return null;
        return sanitize(JSON.parse(raw)) ?? starterLayout();
    }
    catch {
        return starterLayout();
    }
}
export function saveLayout(layout: LayoutNode | null) {
    try {
        localStorage.setItem(k(LAYOUT_KEY), JSON.stringify(layout));
    }
    catch { }
}
const headersKey = (tail = "") => `itsha_ws_${ACCOUNT}_panel_headers${tail}`;
export function loadCompact(account: string = ACCOUNT): boolean {
    try {
        return localStorage.getItem(`itsha_ws_${account}_panel_headers`) === "0";
    }
    catch {
        return false;
    }
}
export function loadDeckCompact(): boolean {
    try {
        return localStorage.getItem(headersKey()) !== "1";
    }
    catch {
        return true;
    }
}
export function saveCompact(on: boolean) {
    try {
        localStorage.setItem(headersKey(), on ? "0" : "1");
    }
    catch { }
}
export function headersUnsent(): boolean {
    try {
        return localStorage.getItem(headersKey("_unsent")) === "1";
    }
    catch {
        return false;
    }
}
export function markHeadersUnsent(unsent: boolean) {
    try {
        if (unsent)
            localStorage.setItem(headersKey("_unsent"), "1");
        else
            localStorage.removeItem(headersKey("_unsent"));
    }
    catch { }
}
export function loadMobileBp(): number {
    const device = workspaceDevice();
    const minimum = workspaceBreakpointFloor(device);
    try {
        const n = parseInt(localStorage.getItem(MOBILE_BP_KEY) || "", 10);
        if (Number.isFinite(n))
            return workspaceBreakpoint(Math.min(MOBILE_BP_MAX, Math.max(minimum, n)), device);
    }
    catch { }
    return workspaceBreakpoint(MOBILE_BP_DEFAULT, device);
}
export function saveMobileBp(n: number): number {
    const minimum = workspaceBreakpointFloor(workspaceDevice());
    const v = Math.min(MOBILE_BP_MAX, Math.max(minimum, Math.round(n) || minimum));
    try {
        localStorage.setItem(MOBILE_BP_KEY, String(v));
        localStorage.setItem(MOBILE_BP_EXPLICIT_KEY, "1");
    }
    catch { }
    return v;
}
export function loadMobileOrder(): string[] {
    try {
        const v = JSON.parse(localStorage.getItem(k(MOBILE_ORDER_KEY)) || "[]");
        return Array.isArray(v) ? v.filter((t): t is string => typeof t === "string") : [];
    }
    catch {
        return [];
    }
}
export function saveMobileOrder(tids: string[]) {
    try {
        localStorage.setItem(k(MOBILE_ORDER_KEY), JSON.stringify(tids));
    }
    catch { }
}
export function loadFloats(): FloatWin[] | null {
    try {
        const raw = localStorage.getItem(k(FLOATS_KEY));
        if (raw === null)
            return null;
        const v = JSON.parse(raw);
        if (!Array.isArray(v))
            return null;
        return v.map(sanitizeFloat).filter(Boolean) as FloatWin[];
    }
    catch {
        return null;
    }
}
export function saveFloats(floats: FloatWin[] | null) {
    try {
        localStorage.setItem(k(FLOATS_KEY), JSON.stringify(floats));
    }
    catch { }
}
export function loadAutoArrange(): boolean {
    try {
        return localStorage.getItem(k(AUTO_ARRANGE_KEY)) !== "0";
    }
    catch {
        return true;
    }
}
export function saveAutoArrange(enabled: boolean) {
    try {
        if (enabled)
            localStorage.removeItem(k(AUTO_ARRANGE_KEY));
        else
            localStorage.setItem(k(AUTO_ARRANGE_KEY), "0");
    }
    catch { }
}
export function loadMode(): SpaceMode {
    try {
        return localStorage.getItem(k(MODE_KEY)) === "floating" ? "floating" : "tiled";
    }
    catch {
        return "tiled";
    }
}
export function saveMode(m: SpaceMode) {
    try {
        localStorage.setItem(k(MODE_KEY), m);
    }
    catch { }
}
export function loadWallpaper(): Wallpaper {
    try {
        const v = readFace(WALL_KEY);
        return asWall(v) ?? (v === null && !hasStoredAppearance() ? "mesh" : "none");
    }
    catch {
        return "none";
    }
}
export function saveWallpaper(w: Wallpaper) {
    try {
        localStorage.setItem(fk(WALL_KEY), w);
    }
    catch { }
}
export function loadOpacity(): number {
    try {
        const n = parseInt(readFace(OPACITY_KEY) || "", 10);
        if (Number.isFinite(n))
            return Math.min(OPACITY_MAX, Math.max(OPACITY_MIN, n));
    }
    catch { }
    try {
        if (!hasStoredAppearance())
            return OPACITY_DEFAULT;
    }
    catch { }
    return OPACITY_MAX;
}
export function saveOpacity(n: number): number {
    const v = clampOpacity(n || OPACITY_MAX);
    try {
        localStorage.setItem(fk(OPACITY_KEY), String(v));
    }
    catch { }
    return v;
}
export function loadHero(): string | null {
    try {
        const v = readFace(HERO_KEY);
        return isHero(v) ? v.toLowerCase() : null;
    }
    catch {
        return null;
    }
}
export function saveHero(h: string | null) {
    try {
        if (h !== null && isHero(h))
            localStorage.setItem(fk(HERO_KEY), h.toLowerCase());
        else
            localStorage.setItem(fk(HERO_KEY), NONE);
    }
    catch { }
}
export function loadHero2(): string | null {
    try {
        const v = readFace(HERO2_KEY);
        return isHero(v) ? v.toLowerCase() : null;
    }
    catch {
        return null;
    }
}
export function saveHero2(h: string | null) {
    try {
        if (h !== null && isHero(h))
            localStorage.setItem(fk(HERO2_KEY), h.toLowerCase());
        else
            localStorage.setItem(fk(HERO2_KEY), NONE);
    }
    catch { }
}
export function loadRoles(): SpaceRoles {
    try {
        const raw = readFace(ROLES_KEY);
        return sanitizeRoles(raw && raw !== NONE ? JSON.parse(raw) : null);
    }
    catch {
        return noRoles();
    }
}
export function saveRoles(r: SpaceRoles) {
    try {
        const clean = sanitizeRoles(r);
        if (!hasRoles(clean)) {
            localStorage.setItem(fk(ROLES_KEY), NONE);
            return;
        }
        const set: Partial<Record<(typeof ROLE_KEYS)[number], string>> = {};
        for (const key of ROLE_KEYS)
            if (clean[key])
                set[key] = clean[key]!;
        localStorage.setItem(fk(ROLES_KEY), JSON.stringify(set));
    }
    catch { }
}
const SAVED_THEMES_KEY = "itsha_space_saved_presets";
const SOUND_KEY = "itsha_space_sound";
export function loadWallImage(): string | null {
    try {
        const v = readFace(WALL_IMAGE_KEY);
        if (v === NONE)
            return null;
        if (v !== null)
            return canonicalWallImage(v);
        return canonicalWallImage(localStorage.getItem(LEGACY_WALL_IMAGE_KEY));
    }
    catch {
        return null;
    }
}
export function saveWallImage(id: string | null) {
    try {
        localStorage.setItem(fk(WALL_IMAGE_KEY), canonicalWallImage(id) ?? NONE);
    }
    catch { }
}
export function loadSound(): string | null {
    try {
        return migrateSoundId(localStorage.getItem(SOUND_KEY));
    }
    catch {
        return null;
    }
}
export function saveSound(id: string | null) {
    try {
        if (id === null)
            localStorage.removeItem(SOUND_KEY);
        else
            localStorage.setItem(SOUND_KEY, id);
    }
    catch { }
}
export function loadThemes(): ThemeSpec[] {
    try {
        return sanitizeThemes(JSON.parse(localStorage.getItem(SAVED_THEMES_KEY) || "[]"));
    }
    catch {
        return [];
    }
}
export function saveThemes(list: ThemeSpec[]): ThemeSpec[] {
    const v = sanitizeThemes(list);
    try {
        localStorage.setItem(SAVED_THEMES_KEY, JSON.stringify(v));
    }
    catch { }
    return v;
}
export function loadThemeId(): string {
    try {
        const v = readFace(THEMEID_KEY);
        return isThemeId(v) ? v : "itsha";
    }
    catch {
        return "itsha";
    }
}
export function saveThemeId(id: string) {
    try {
        if (isThemeId(id))
            localStorage.setItem(fk(THEMEID_KEY), id);
    }
    catch { }
}
export function loadMaterial(): ThemeMaterial | null {
    try {
        const v = readFace(MATERIAL_KEY);
        if (v === NONE)
            return null;
        if (isMaterial(v))
            return v;
        return THEME_PRESETS[loadThemeId()]?.material ?? null;
    }
    catch {
        return null;
    }
}
export function saveMaterial(f: ThemeMaterial | null) {
    try {
        localStorage.setItem(fk(MATERIAL_KEY), f ?? NONE);
    }
    catch { }
}
export function loadRadius(): number {
    try {
        const raw = readFace(RADIUS_KEY);
        if (raw !== null)
            return clampRadius(raw);
    }
    catch { }
    return RADIUS_DEFAULT;
}
export function saveRadius(n: number): number {
    const v = clampRadius(n);
    try {
        localStorage.setItem(fk(RADIUS_KEY), String(v));
    }
    catch { }
    return v;
}
export function loadFont(): SpaceFont {
    try {
        const v = readFace(FONT_KEY);
        return isFont(v) ? v : "default";
    }
    catch {
        return "default";
    }
}
export function saveFont(f: SpaceFont) {
    try {
        localStorage.setItem(fk(FONT_KEY), f);
    }
    catch { }
}
export function loadFontSize(): number {
    try {
        return clampFontSize(readFace(FONT_SIZE_KEY));
    }
    catch {
        return FONT_SIZE_DEFAULT;
    }
}
export function saveFontSize(value: number): number {
    const size = clampFontSize(value);
    try {
        localStorage.setItem(fk(FONT_SIZE_KEY), String(size));
    }
    catch { }
    return size;
}
export function loadWeight(): SpaceWeight {
    try {
        const v = parseInt(readFace(WEIGHT_KEY) ?? "", 10);
        return isWeight(v) ? v : WEIGHT_DEFAULT;
    }
    catch {
        return WEIGHT_DEFAULT;
    }
}
export function saveWeight(w: SpaceWeight) {
    try {
        localStorage.setItem(fk(WEIGHT_KEY), String(w));
    }
    catch { }
}
export function loadFace(f: FaceKey = FACE): ThemeFace {
    const prev = FACE;
    FACE = f;
    try {
        return {
            material: loadMaterial(),
            hero: loadHero(),
            hero2: loadHero2(),
            roles: loadRoles(),
            wall: loadWallpaper(),
            wallImage: loadWallImage(),
            opacity: loadOpacity(),
            radius: loadRadius(),
            font: loadFont(),
            fontSize: loadFontSize(),
            weight: loadWeight(),
            themeId: loadThemeId(),
            baseTheme: loadBaseTheme(),
        };
    }
    finally {
        FACE = prev;
    }
}
export function saveFace(face: ThemeFace, f: FaceKey = FACE) {
    const prev = FACE;
    FACE = f;
    try {
        saveMaterial(face.material);
        saveHero(face.hero);
        saveHero2(face.hero2);
        saveRoles(face.roles);
        saveWallpaper(face.wall);
        saveWallImage(face.wallImage);
        saveOpacity(face.opacity);
        saveRadius(face.radius);
        saveFont(face.font);
        saveFontSize(face.fontSize);
        saveWeight(face.weight);
        saveThemeId(face.themeId);
        saveBaseTheme(face.baseTheme);
    }
    finally {
        FACE = prev;
    }
}
export function spaceLook(userId: string, spaceId: string): {
    light: ThemeFace;
    dark: ThemeFace;
} {
    const prev = NS;
    const prevRaw = RAW;
    NS = spaceNamespace(userId, spaceId);
    RAW = true;
    try {
        return { light: loadFace("light"), dark: loadFace("dark") };
    }
    finally {
        NS = prev;
        RAW = prevRaw;
    }
}
let widgetsCacheKey = "";
let widgetsCacheRaw: string | null = null;
let widgetsCacheVal: import("./widget-state.ts").WidgetStates | null = null;
export function loadWidgets(): import("./widget-state.ts").WidgetStates {
    try {
        const key = NS + "widgets_v1";
        const raw = localStorage.getItem(key);
        if (widgetsCacheVal && widgetsCacheKey === key && widgetsCacheRaw === raw)
            return { ...widgetsCacheVal };
        const parsed = sanitizeWidgets(JSON.parse(raw || "{}"));
        widgetsCacheKey = key;
        widgetsCacheRaw = raw;
        widgetsCacheVal = parsed;
        return { ...parsed };
    }
    catch {
        return {};
    }
}
export function saveWidgets(widgets: import("./widget-state.ts").WidgetStates) {
    try {
        const key = NS + "widgets_v1";
        const clean = sanitizeWidgets(widgets);
        const raw = JSON.stringify(clean);
        localStorage.setItem(key, raw);
        widgetsCacheKey = key;
        widgetsCacheRaw = raw;
        widgetsCacheVal = clean;
    }
    catch { }
    bumpBoard();
}
export function cacheHoldsBoard(): boolean {
    try {
        return [LAYOUT_KEY, FLOATS_KEY, "widgets_v1"].every((tail) => localStorage.getItem(k(tail)) !== null);
    }
    catch {
        return false;
    }
}
export function snapshotState(): SpaceState {
    const prev = RAW;
    RAW = true;
    try {
        return snapshotRaw();
    }
    finally {
        RAW = prev;
    }
}
function snapshotRaw(): SpaceState {
    return {
        widgets: loadWidgets(),
        layout: loadLayout(),
        floats: loadFloats(),
        ...(loadAutoArrange() ? {} : { autoArrange: false }),
        mode: loadMode(),
        compact: loadCompact(),
        mobileOrder: loadMobileOrder(),
        light: loadFace("light"),
        dark: loadFace("dark"),
        ...(loadOwnLook() ? { ownLook: true as const } : {}),
    };
}
export function applyState(s: SpaceState) {
    const st = sanitizeState(s);
    saveWidgets(st.widgets ?? {});
    saveLayout(st.layout);
    saveFloats(st.floats);
    saveAutoArrange(st.autoArrange !== false);
    saveMode(st.mode);
    saveMobileOrder(st.mobileOrder);
    saveOwnLook(st.ownLook === true);
    const prev = RAW;
    RAW = true;
    try {
        saveFace(st.light, "light");
        saveFace(st.dark, "dark");
    }
    finally {
        RAW = prev;
    }
}
export function clearNamespace(ns: string) {
    if (widgetsCacheKey.startsWith(ns)) {
        widgetsCacheKey = "";
        widgetsCacheRaw = null;
        widgetsCacheVal = null;
    }
    try {
        for (const tail of SPACE_KEYS)
            localStorage.removeItem(ns + tail);
    }
    catch { }
}
