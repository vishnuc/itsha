import { THEME_PRESETS, FONT_SIZE_DEFAULT, clampFontSize, type SpaceRoles, type ThemeFace } from "./appearance-state.ts";
import { readableColor } from "./color-contrast.ts";
import { computeGlassPaletteVars, resolveAppearanceColors } from "./color-engine.ts";
import { glassStep, type WallTone } from "./glass-step.ts";
const ROLE_VARS: Record<keyof SpaceRoles, string> = { board: '--ws-board', bar: '--ws-chrome', control: '--ws-control', control2: '--ws-control-2-named', button: '--ws-button-source', bubble: '--ws-bubble-named', bubble2: '--ws-bubble-2-named', card: '--ws-card', text: '--ws-card-ink', text2: '--ws-muted-named' };
export function roleVars(roles: SpaceRoles): Record<string, string> {
    return Object.fromEntries(Object.entries(ROLE_VARS).flatMap(([key, variable]) => {
        const value = roles[key as keyof SpaceRoles];
        return value ? [[variable, key === 'text2' ? readableColor(value, 'var(--ws-ink-seen)') : value], ...(key === 'text' ? [['--ws-card-text', readableColor(value, 'var(--ws-card-seen)')]] : [])] : [];
    }));
}
function band(name: string, white?: {
    l: number;
    c: number;
}): string {
    const l = `var(--ws-band-${name}-l)`, c = `min(c, var(--ws-band-${name}-c))`;
    if (!white)
        return `oklch(from var(--ws-hero) ${l} ${c} h)`;
    const light = `clamp(0, (${l} - .5) * 1000, 1)`;
    return `oklch(from var(--ws-hero) calc(${l} + (${white.l} - ${l}) * ${light}) calc(${c} + (min(c, ${white.c}) - ${c}) * ${light}) h)`;
}
export interface AppearanceStyleOptions {
    theme?: string;
    wall?: string;
    wallTone?: WallTone;
    backdrop?: string;
}
export function appearanceLayoutStyle(face: ThemeFace, wallSrc = ''): Record<string, string> {
    return {
        '--ws-opacity': `${face.opacity}%`, '--ws-alpha': `${face.opacity / 100}`, '--ws-weight': `${face.weight}`, '--ws-card-r': `${face.radius}px`,
        '--ws-font-scale': `${clampFontSize(face.fontSize) / FONT_SIZE_DEFAULT}`,
        ...(wallSrc ? { '--ws-wall-url': `url("${wallSrc}")` } : {}),
    };
}
export function appearanceColorVars(face: ThemeFace, opts: Required<Pick<AppearanceStyleOptions, 'theme'>> & Omit<AppearanceStyleOptions, 'theme'>): Record<string, string> {
    const resolved = resolveAppearanceColors(face, opts.theme, opts.wall ?? face.wall, opts.wallTone);
    const glass = opts.backdrop ? computeGlassPaletteVars(glassStep(face.opacity), opts.backdrop, resolved) : {};
    return {
        ...resolved.vars,
        ...(face.roles.control2 ? { '--ws-control-2-named': face.roles.control2 } : {}),
        ...(face.roles.text2 ? { '--ws-muted-named': resolved.vars['--ws-muted'] } : {}),
        ...glass,
    };
}
export function appearanceStyle(face: ThemeFace, wallSrc = '', opts?: AppearanceStyleOptions): Record<string, string> {
    const baseLayout = appearanceLayoutStyle(face, wallSrc);
    if (opts?.theme) {
        return {
            ...baseLayout,
            ...appearanceColorVars(face, { ...opts, theme: opts.theme }),
        };
    }
    const palette = THEME_PRESETS[face.themeId];
    const recolor = palette && (face.hero ?? '#6d3ee0') === palette.hero && face.hero2 === palette.hero2;
    return {
        ...baseLayout,
        ...(face.hero ? { '--ws-hero': face.hero } : {}), ...(face.hero2 ? { '--ws-hero-2': face.hero2 } : {}),
        ...(face.hero && face.hero !== palette?.hero ? { '--ws-primary': face.hero, '--ws-accent': readableColor(face.hero, 'var(--ws-card-seen)'),
            '--ws-on-accent': 'color(from var(--ws-accent) xyz-d65 calc(var(--ws-contrast-pole) * .950456) var(--ws-contrast-pole) calc(var(--ws-contrast-pole) * 1.089058))' } : {}),
        ...(face.hero2 && face.hero2 !== palette?.hero2 ? { '--ws-secondary': face.hero2 } : {}),
        ...(recolor ? {
            '--ws-board': band('board', palette.white ? { l: 1, c: 0 } : undefined),
            '--ws-card': band('card', palette.white ? { l: 1, c: 0 } : undefined),
            '--ws-chrome': band('frame', palette.white ? { l: .955, c: .03 } : undefined),
            '--ws-bubble-named': 'color-mix(in srgb, var(--ws-primary) 6%, var(--ws-card))',
            '--ws-bubble-2-named': `color-mix(in srgb, var(${palette.white ? '--ws-primary' : '--ws-secondary'}) 14%, var(--ws-card))`,
        } : {}),
        ...roleVars(face.roles), ...(wallSrc ? { '--ws-wall-url': `url("${wallSrc}")` } : {}),
    };
}
