import { isFace, sanitizeFace, type FaceKey, type SpaceRoles, type ThemeFace } from "./appearance-state.ts";
export type PanelFace = Partial<Omit<ThemeFace, 'roles'>> & {
    roles?: Partial<SpaceRoles>;
};
export type PanelAppearanceState = {
    theme?: FaceKey | null;
    light?: PanelFace;
    dark?: PanelFace;
    sound?: string | null;
};
export function sanitizePanelAppearance(value: unknown): PanelAppearanceState | undefined {
    if (!value || typeof value !== 'object' || Array.isArray(value))
        return;
    const raw = value as Record<string, unknown>, out: PanelAppearanceState = {};
    if (raw.theme === null || isFace(raw.theme))
        out.theme = raw.theme;
    for (const mode of ['light', 'dark'] as const) {
        const input = raw[mode];
        if (!input || typeof input !== 'object' || Array.isArray(input))
            continue;
        const source = input as Record<string, unknown>, clean = sanitizeFace(source), face: Record<string, unknown> = {};
        for (const key of Object.keys(clean) as (keyof ThemeFace)[]) {
            if (!Object.hasOwn(source, key))
                continue;
            if (key === 'roles') {
                if (!source.roles || typeof source.roles !== 'object' || Array.isArray(source.roles))
                    continue;
                const roles: Partial<SpaceRoles> = {};
                for (const role of Object.keys(clean.roles) as (keyof SpaceRoles)[])
                    if (Object.hasOwn(source.roles, role))
                        roles[role] = clean.roles[role];
                face.roles = roles;
            }
            else if (key === 'opacity' && typeof source.opacity === 'number' && Number.isFinite(source.opacity)) {
                face.opacity = Math.max(0, Math.min(100, source.opacity));
            }
            else
                face[key] = clean[key];
        }
        if (Object.keys(face).length)
            out[mode] = face;
    }
    if (raw.sound === null || (typeof raw.sound === 'string' && /^[a-z0-9-]{1,64}$/i.test(raw.sound)))
        out.sound = raw.sound;
    return Object.keys(out).length ? out : undefined;
}
export function panelAppearance(state: {
    appearance?: PanelAppearanceState;
    opacity?: number;
    background?: string;
}): PanelAppearanceState {
    const legacy: PanelFace = { ...(state.opacity !== undefined ? { opacity: state.opacity } : {}), ...(state.background ? { roles: { card: state.background } } : {}) };
    const current = state.appearance ?? {};
    return { ...current, light: { ...legacy, ...current.light, roles: { ...legacy.roles, ...current.light?.roles } }, dark: { ...legacy, ...current.dark, roles: { ...legacy.roles, ...current.dark?.roles } } };
}
export function resolvePanelFace(appearance: PanelAppearanceState, mode: FaceKey, base: ThemeFace): ThemeFace {
    const own = appearance[mode];
    return { ...base, wall: 'none', wallImage: null, ...own, roles: { ...base.roles, ...own?.roles } };
}
export const panelOwnsFace = (appearance: PanelAppearanceState): boolean => (['light', 'dark'] as const).some(mode => {
    const own = appearance[mode];
    return !!own && Object.keys(own).some(key => key !== 'roles' || Object.keys(own.roles ?? {}).length > 0);
});
export function patchPanelFace(appearance: PanelAppearanceState, mode: FaceKey, patch: PanelFace): PanelAppearanceState {
    return { ...appearance, [mode]: { ...appearance[mode], ...patch, ...(patch.roles ? { roles: { ...appearance[mode]?.roles, ...patch.roles } } : {}) } };
}
