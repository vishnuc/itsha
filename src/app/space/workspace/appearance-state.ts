export const STATION_WALLPAPERS = [
    "fm-study", "fm-focus", "fm-work", "fm-workout", "fm-meditate", "fm-moonlight", "fm-rings", "fm-code"
] as const;
export const SCENE_WALLPAPERS = [
    "blossom", "leaves", "mist", "lotus", "starfall", "aurora", "fireflies", "lanterns", "clouds", "reef"
] as const;
export const WALLPAPERS = [
    "none", "mesh", "snow", "rain", "droplets", "galaxy", "grid", "dots", "rays", "custom", ...STATION_WALLPAPERS,
    ...SCENE_WALLPAPERS
] as const;
export type Wallpaper = (typeof WALLPAPERS)[number];
export type StationWallpaper = (typeof STATION_WALLPAPERS)[number];
export type SceneWallpaper = (typeof SCENE_WALLPAPERS)[number];
export const LIVE_WALLPAPERS: readonly Wallpaper[] = ["snow", "droplets", "rain", "galaxy"];
export const PICKER_WALLPAPERS: readonly Wallpaper[] = ["mesh", "grid", "dots", "rays"];
export const isStationWall = (v: unknown): v is StationWallpaper => typeof v === "string" && (STATION_WALLPAPERS as readonly string[]).includes(v);
export const isSceneWall = (v: unknown): v is SceneWallpaper => typeof v === "string" && (SCENE_WALLPAPERS as readonly string[]).includes(v);
export const WALL_NAMES: Record<Wallpaper, string> = {
    none: "None", mesh: "Gradient", snow: "Snow", rain: "Rain", droplets: "Droplets", galaxy: "Galaxy",
    grid: "Grid", dots: "Dots", rays: "Rays", custom: "Image",
    "fm-study": "Sunlit", "fm-focus": "Pine mist", "fm-work": "Work", "fm-workout": "Workout",
    "fm-meditate": "Meditate", "fm-moonlight": "Moonlight", "fm-rings": "Rain rings", "fm-code": "Code",
    blossom: "Cherry Blossom", leaves: "Autumn Leaves", mist: "Misty Forest", lotus: "Lotus Pond", starfall: "Starfall",
    aurora: "Aurora", fireflies: "Fireflies", lanterns: "Lanterns", clouds: "Clouds", reef: "Reef",
};
export const OPACITY_MIN = 10;
export const OPACITY_MAX = 100;
export const OPACITY_DEFAULT = 70;
export const HERO_PRESETS = [
    "#6d3ee0", "#2563eb", "#0891b2", "#16a34a", "#d97706", "#e11d48", "#db2777", "#475569"
] as const;
export const isHero = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
export const ROLE_KEYS = [
    "board", "card", "bar", "control", "control2", "button", "bubble", "bubble2", "text", "text2"
] as const;
export type RoleKey = (typeof ROLE_KEYS)[number];
export type SpaceRoles = Record<RoleKey, string | null>;
export const noRoles = (): SpaceRoles => ({
    board: null, card: null, bar: null, control: null, control2: null, button: null,
    bubble: null, bubble2: null, text: null, text2: null,
});
export const hasRoles = (r: SpaceRoles): boolean => ROLE_KEYS.some((k) => r[k] !== null);
export function sanitizeRoles(v: unknown): SpaceRoles {
    const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
    const out = noRoles();
    for (const k of ROLE_KEYS) {
        const c = o[k];
        if (isHero(c))
            out[k] = c.toLowerCase();
    }
    return out;
}
export const RADIUS_MIN = 0;
export const RADIUS_MAX = 14;
export const RADIUS_DEFAULT = 7;
export const clampRadius = (n: unknown): number => {
    const v = typeof n === "number" ? n : parseInt(String(n ?? ""), 10);
    if (!Number.isFinite(v))
        return RADIUS_DEFAULT;
    return Math.min(RADIUS_MAX, Math.max(RADIUS_MIN, Math.round(v)));
};
export const FONTS = [
    "default", "system", "serif", "mono",
    "inter", "manrope", "jakarta", "figtree", "rubik",
    "outfit", "nunito", "quicksand", "sourceserif", "jetbrains", "kalam"
] as const;
export type SpaceFont = (typeof FONTS)[number];
export const isFont = (v: unknown): v is SpaceFont => typeof v === "string" && (FONTS as readonly string[]).includes(v);
export const FONT_SIZE_MIN = 12;
export const FONT_SIZE_MAX = 20;
export const FONT_SIZE_DEFAULT = 14;
export function clampFontSize(value: unknown): number {
    const number = typeof value === "number" ? value
        : typeof value === "string" && value.trim() ? Number(value) : NaN;
    return Number.isFinite(number)
        ? Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, Math.round(number)))
        : FONT_SIZE_DEFAULT;
}
export const WEIGHTS = [300, 400, 500, 600] as const;
export type SpaceWeight = (typeof WEIGHTS)[number];
export const WEIGHT_DEFAULT: SpaceWeight = 400;
export const isWeight = (v: unknown): v is SpaceWeight => typeof v === "number" && (WEIGHTS as readonly number[]).includes(v);
const WEIGHT_GAPS: Partial<Record<SpaceFont, Partial<Record<SpaceWeight, SpaceWeight>>>> = {
    kalam: { 500: 400 },
};
export const drawnWeight = (font: SpaceFont, weight: SpaceWeight): SpaceWeight => WEIGHT_GAPS[font]?.[weight] ?? weight;
export const MATERIALS = [
    "ruled", "soft", "vivid",
    "glass", "nocturne", "terminal", "carbon", "sticker", "doodle", "notebook"
] as const;
export type ThemeMaterial = (typeof MATERIALS)[number];
export const isMaterial = (v: unknown): v is ThemeMaterial => typeof v === "string" && (MATERIALS as readonly string[]).includes(v);
export type ThemePreset = {
    name: string;
    hero: string;
    hero2: string | null;
    radius: number;
    font: SpaceFont;
    material: ThemeMaterial | null;
    white?: boolean;
};
export const THEME_PRESETS: Record<string, ThemePreset> = {
    itsha: { name: "Itsha", hero: "#6d3ee0", hero2: null, radius: 7, font: "default", material: null },
    ocean: { name: "Ocean", hero: "#2563eb", hero2: null, radius: 10, font: "default", material: null },
    forest: { name: "Forest", hero: "#16a34a", hero2: "#d97706", radius: 8, font: "default", material: null },
    sunset: { name: "Sunset", hero: "#e11d48", hero2: "#d97706", radius: 12, font: "default", material: null },
    orchid: { name: "Orchid", hero: "#db2777", hero2: "#7c3aed", radius: 14, font: "default", material: "soft" },
    citrus: { name: "Citrus", hero: "#d97706", hero2: "#16a34a", radius: 10, font: "default", material: null },
    lagoon: { name: "Lagoon", hero: "#0891b2", hero2: "#db2777", radius: 12, font: "default", material: "vivid" },
    graphite: { name: "Graphite", hero: "#475569", hero2: null, radius: 4, font: "system", material: "ruled" },
    paper: { name: "Paper", hero: "#8a6d3b", hero2: "#5b6d51", radius: 2, font: "serif", material: "ruled" },
    terminal: { name: "Terminal", hero: "#22c55e", hero2: "#eab308", radius: 0, font: "mono", material: "vivid" },
    azure: { name: "Azure", hero: "#255fe4", hero2: "#0a1f4f", radius: 10, font: "default", material: null, white: true },
};
export const isThemeId = (v: unknown): v is string => typeof v === "string" && v in THEME_PRESETS;
export type DefaultWallImage = {
    id: string;
    name: string;
    src: string;
    tone: "light" | "dark";
};
export const SILK_IMAGE_ID = "d-silk";
export const canonicalWallImage = (id: string | null): string | null => id === "d-light" || id === "d-dark" ? SILK_IMAGE_ID : id;
export const DEFAULT_WALL_IMAGES = [{ id: SILK_IMAGE_ID, name: "Silk" }] as const;
export function defaultWallImage(id: string | null | undefined, dark: boolean): DefaultWallImage | undefined {
    if (canonicalWallImage(id ?? null) !== SILK_IMAGE_ID)
        return;
    const tone = dark ? "dark" : "light";
    return { ...DEFAULT_WALL_IMAGES[0], src: `/media/space/wall-default-${tone}.webp`, tone };
}
export type SoundIcon = "rain" | "galaxy" | "forest" | "ocean" | "fire";
export type DefaultSound = {
    id: string;
    name: string;
    src: string;
    icon: SoundIcon;
};
export const DEFAULT_SOUNDS: DefaultSound[] = [
    { id: "d-rain", name: "Rain", src: "/placeholder.svg", icon: "rain" },
    { id: "d-galaxy", name: "Galaxy", src: "/placeholder.svg", icon: "galaxy" },
    { id: "d-forest", name: "Forest", src: "/placeholder.svg", icon: "forest" },
    { id: "d-ocean", name: "Ocean", src: "/placeholder.svg", icon: "ocean" },
    { id: "d-fire", name: "Fire", src: "/placeholder.svg", icon: "fire" }
];
export const THEMES_MAX = 12;
export const THEME_NAME_MAX = 24;
export const FACES = ["light", "dark"] as const;
export type FaceKey = (typeof FACES)[number];
export const isFace = (v: unknown): v is FaceKey => v === "light" || v === "dark";
export type ThemeFace = {
    material: ThemeMaterial | null;
    hero: string | null;
    hero2: string | null;
    roles: SpaceRoles;
    wall: Wallpaper;
    wallImage: string | null;
    opacity: number;
    radius: number;
    font: SpaceFont;
    fontSize: number;
    weight: SpaceWeight;
    themeId: string;
    baseTheme?: string;
};
const isImageId = (v: unknown): v is string => typeof v === "string" && /^[a-z0-9-]{1,64}$/i.test(v);
export const plainFace = (): ThemeFace => ({
    material: null,
    hero: null,
    hero2: null,
    roles: noRoles(),
    wall: "mesh",
    wallImage: null,
    opacity: OPACITY_DEFAULT,
    radius: RADIUS_DEFAULT,
    font: "default",
    fontSize: FONT_SIZE_DEFAULT,
    weight: WEIGHT_DEFAULT,
    themeId: "itsha",
});
export const sameFace = (a: ThemeFace, b: ThemeFace): boolean => {
    const fa = sanitizeFace(a), fb = sanitizeFace(b);
    if (fa.material !== fb.material ||
        fa.hero !== fb.hero ||
        fa.hero2 !== fb.hero2 ||
        fa.wall !== fb.wall ||
        (fa.wall === "custom" ? fa.wallImage : null) !== (fb.wall === "custom" ? fb.wallImage : null) ||
        fa.opacity !== fb.opacity ||
        fa.radius !== fb.radius ||
        fa.font !== fb.font ||
        fa.fontSize !== fb.fontSize ||
        fa.weight !== fb.weight ||
        fa.themeId !== fb.themeId)
        return false;
    for (const k of ROLE_KEYS)
        if (fa.roles[k] !== fb.roles[k])
            return false;
    return true;
};
export const cleanBaseTheme = (v: unknown): string | undefined => typeof v === "string" && v.trim() && v.trim().length <= THEME_NAME_MAX ? v.trim() : undefined;
export function themeNameFor(faces: {
    light: ThemeFace;
    dark: ThemeFace;
}, themes: readonly ThemeSpec[], settle: (f: ThemeFace) => ThemeFace = f => f): string | null {
    const matches = (t: ThemeSpec) => sameFace(settle(t.light), faces.light) && sameFace(settle(t.dark), faces.dark);
    const base = faces.light.baseTheme ?? faces.dark.baseTheme;
    if (base) {
        const selected = themes.find(t => t.name === base && matches(t));
        return selected ? base : `${base} · Custom`;
    }
    const hit = themes.find(matches);
    if (hit)
        return hit.name;
    return sameFace(faces.light, plainFace()) && sameFace(faces.dark, plainFace()) ? null : "Custom";
}
export function sanitizeFace(v: unknown, mode?: FaceKey): ThemeFace {
    const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
    return migrateRainLook({
        material: isMaterial(o.material) ? o.material : null,
        hero: isHero(o.hero) ? o.hero.toLowerCase() : null,
        hero2: isHero(o.hero2) ? o.hero2.toLowerCase() : null,
        roles: sanitizeRoles(o.roles),
        wall: asWall(o.wall) ?? "none",
        wallImage: isImageId(o.wallImage) ? canonicalWallImage(o.wallImage) : null,
        opacity: clampOpacity(o.opacity),
        radius: clampRadius(o.radius),
        font: isFont(o.font) ? o.font : "default",
        fontSize: clampFontSize(o.fontSize),
        weight: isWeight(o.weight) ? o.weight : WEIGHT_DEFAULT,
        themeId: isThemeId(o.themeId) ? o.themeId : "itsha",
        ...(cleanBaseTheme(o.baseTheme) ? { baseTheme: cleanBaseTheme(o.baseTheme) } : {}),
    }, mode);
}
export const GENERAL_LOOK_KEY = "space_look";
export function cleanGeneralLook(v: unknown): {
    light: ThemeFace;
    dark: ThemeFace;
} | undefined {
    if (!v || typeof v !== "object" || Array.isArray(v))
        return undefined;
    const o = v as Record<string, unknown>;
    if (!o.light || typeof o.light !== "object" || !o.dark || typeof o.dark !== "object")
        return undefined;
    return { light: sanitizeFace(o.light, "light"), dark: sanitizeFace(o.dark, "dark") };
}
export type ThemeSpec = {
    name: string;
    light: ThemeFace;
    dark: ThemeFace;
};
const face = (f: Partial<ThemeFace>): ThemeFace => ({ ...plainFace(), wall: "none", opacity: OPACITY_MAX, ...f });
export const SHIPPED_THEMES: ThemeSpec[] = [
    {
        name: "Glass",
        light: face({ material: "glass", hero: "#2563eb", wall: "mesh", wallImage: null,
            opacity: 48, radius: 14 }),
        dark: face({ material: "glass", hero: "#6ea8fe", wall: "mesh", wallImage: null,
            opacity: 52, radius: 14 }),
    },
    {
        name: "Terminal",
        light: face({ material: "terminal", hero: "#15803d", hero2: "#a16207",
            opacity: 100, radius: 0, font: "jetbrains" }),
        dark: face({ material: "terminal", hero: "#22c55e", hero2: "#eab308",
            opacity: 100, radius: 0, font: "jetbrains" }),
    },
    {
        name: "Carbon",
        light: face({ material: "carbon", hero: "#b8402a", opacity: 100, radius: 10,
            font: "jetbrains" }),
        dark: face({ material: "carbon", hero: "#e2572f", opacity: 100, radius: 10,
            font: "jetbrains" }),
    },
    {
        name: "Sticker",
        light: face({ material: "sticker", hero: "#e8455f", hero2: "#fbc54a", opacity: 100,
            radius: 14, font: "outfit", weight: 500 }),
        dark: face({ material: "sticker", hero: "#ff6b81", hero2: "#ffd166", opacity: 100,
            radius: 14, font: "outfit", weight: 500 }),
    },
    {
        name: "Doodle",
        light: face({ material: "doodle", hero: "#3f3f46", hero2: "#2563eb", opacity: 100,
            radius: 10, font: "quicksand", weight: 500 }),
        dark: face({ material: "doodle", hero: "#d4d4d8", hero2: "#93c5fd", opacity: 100,
            radius: 10, font: "quicksand", weight: 500 }),
    },
    {
        name: "Pen & Paper",
        light: face({ material: "notebook", hero: "#c2512f", hero2: "#2f58a8", opacity: 100,
            radius: 4, font: "kalam", weight: 300 }),
        dark: face({ material: "notebook", hero: "#f08a5d", hero2: "#8fb0f5", opacity: 100,
            radius: 4, font: "kalam", weight: 300 }),
    }
];
export function migrateRainLook(saved: ThemeFace, mode?: FaceKey): ThemeFace {
    const rainBase = saved.baseTheme === "Rain" || saved.baseTheme === "Rainy night";
    if (saved.material !== "nocturne" && !rainBase)
        return saved;
    const retiredMode: FaceKey = saved.hero === "#38bdf8" ? "dark" : "light";
    const retired = face({ material: "nocturne", hero: retiredMode === "dark" ? "#38bdf8" : "#0e7490",
        wall: "rain", opacity: retiredMode === "dark" ? 66 : 76, radius: 12 });
    const unchanged = (Object.keys(retired) as (keyof ThemeFace)[]).every(key => key === "wallImage" || JSON.stringify(saved[key]) === JSON.stringify(retired[key]));
    if (unchanged)
        return { ...SHIPPED_THEMES[0][mode ?? retiredMode], baseTheme: "Glass" };
    return { ...saved, material: "glass", baseTheme: rainBase || !saved.baseTheme ? "Glass" : saved.baseTheme };
}
export const clampOpacity = (n: unknown): number => {
    const v = typeof n === "number" ? n : parseInt(String(n ?? ""), 10);
    if (!Number.isFinite(v))
        return OPACITY_MAX;
    return Math.min(OPACITY_MAX, Math.max(OPACITY_MIN, Math.round(v)));
};
export const isWall = (v: unknown): v is Wallpaper => typeof v === "string" && (WALLPAPERS as readonly string[]).includes(v);
const RETIRED_WALLS: Readonly<Record<string, Wallpaper>> = { tide: "mist" };
export const asWall = (v: unknown): Wallpaper | null => isWall(v) ? v : typeof v === "string" && Object.hasOwn(RETIRED_WALLS, v) ? RETIRED_WALLS[v] : null;
