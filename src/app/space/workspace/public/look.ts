"use client";
import type { WebLinkLook } from "../../../../local/adapters/unit_035c6a1d628ace41.ts";
import { currentNamespace, restoreNamespace, loadFace, loadFloats, loadMobileOrder, loadMode, type ThemeFace } from "../persist.ts";
import { readTileGap, TILE_GAP_DEFAULT, TILE_GAP_MIN, TILE_GAP_MAX } from "../appearance-gap.ts";
import { loadMobileGroups } from "../mobile-layout-memory.ts";
import { spaceAccess } from "../space-access.ts";
import { appearanceLayoutStyle } from "../appearance-style.ts";
import { releaseAppearanceSheet, syncAppearanceSheet } from "../color-engine.ts";
import { glassBackdrop, glassStep } from "../glass-step.ts";
import { isSceneWall, migrateRainLook, sanitizeFace } from "../appearance-state.ts";
import { publicStyle } from "./public-mode.ts";
export function publicGap(look: WebLinkLook | null): number {
    if (publicStyle() === "seamless")
        return 0;
    const gap = look?.gap;
    return typeof gap === "number" && Number.isFinite(gap)
        ? Math.min(TILE_GAP_MAX, Math.max(TILE_GAP_MIN, Math.round(gap))) : TILE_GAP_DEFAULT;
}
export function faceValues(saved: ThemeFace): Record<string, string> {
    const face = migrateRainLook(saved);
    return { material: face.material ?? "none", hero: face.hero ?? "none", hero2: face.hero2 ?? "none",
        roles: JSON.stringify(face.roles), wall: face.wall,
        wall_image: face.wallImage ?? "none", opacity: String(face.opacity), radius: String(face.radius), font: face.font,
        font_size: String(face.fontSize), weight: String(face.weight), themeid: face.themeId };
}
export function lookFace(raw: Record<string, string> = {}): ThemeFace {
    let roles: unknown = {};
    try {
        roles = JSON.parse(raw.roles ?? "{}");
    }
    catch { }
    const face = sanitizeFace({ material: raw.material, hero: raw.hero, hero2: raw.hero2, roles,
        wall: raw.wall, wallImage: null, opacity: Number(raw.opacity), radius: Number(raw.radius),
        font: raw.font, fontSize: Number(raw.font_size), weight: Number(raw.weight), themeId: raw.themeid });
    if (isPrivateWall(face.wall))
        face.wall = "none";
    face.wallImage = null;
    return face;
}
export const isPrivateWall = (wall: string) => ["custom", "snow", "rain", "droplets", "galaxy"].includes(wall) || isSceneWall(wall);
export function captureLook(spaceId: string): WebLinkLook {
    const namespace = currentNamespace(), activeId = spaceAccess().spaceId;
    const suffix = `${activeId}_`;
    const prefix = activeId && namespace.endsWith(suffix) ? namespace.slice(0, -suffix.length) : namespace;
    const userId = prefix.startsWith("itsha_ws_") ? prefix.slice("itsha_ws_".length, -1) : "";
    restoreNamespace(`${prefix}${spaceId}_`);
    try {
        let view: WebLinkLook["view"] = document.documentElement.hasAttribute("data-space-phone") ? loadMode() : "tiled";
        try {
            const nav = JSON.parse(localStorage.getItem(`itsha_space_navigation_v1_${userId}`) ?? "{}");
            const preferred = nav.spaceViews?.[spaceId] ?? nav.defaultView;
            if (preferred === "deck" || preferred === "tabbed")
                view = "deck";
            else if (preferred === "tiled" || preferred === "floating")
                view = preferred;
        }
        catch { }
        const look: WebLinkLook = { v: 1, faces: { light: faceValues(loadFace("light")), dark: faceValues(loadFace("dark")) },
            gap: readTileGap(), view, headers: false };
        const extra: Record<string, unknown> = {};
        for (const [key, value] of Object.entries({ floats: loadFloats(), mobileOrder: loadMobileOrder(), mobileGroups: loadMobileGroups(userId, spaceId) })) {
            if (value !== null && new TextEncoder().encode(JSON.stringify({ ...look, extra: { ...extra, [key]: value } })).length < 64 * 1024)
                extra[key] = value;
        }
        if (Object.keys(extra).length)
            look.extra = extra;
        return look;
    }
    finally {
        restoreNamespace(namespace);
    }
}
const applied = new WeakMap<HTMLElement, () => void>();
export function applyLook(root: HTMLElement, look: WebLinkLook | null): void {
    applied.get(root)?.();
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    let previous: string[] = [];
    const paint = () => {
        const mode = mq.matches ? "dark" : "light", face = lookFace(look?.faces[mode]);
        for (const key of previous)
            root.style.removeProperty(key);
        const style = appearanceLayoutStyle(face);
        for (const [key, value] of Object.entries(style))
            root.style.setProperty(key, value);
        previous = Object.keys(style);
        syncAppearanceSheet(root, face, { theme: mode, wall: face.wall, backdrop: glassBackdrop(face.wall, mode), step: glassStep(face.opacity) });
        root.dataset.wsTheme = mode;
        root.dataset.wsWall = face.wall;
        root.dataset.wsFont = face.font;
        root.dataset.wsMaterial = face.material ?? "";
        root.classList.toggle("tw-compact", publicStyle() === "seamless");
        root.style.setProperty("--ws-tile-gap", `${publicGap(look)}px`);
        root.style.colorScheme = mode;
    };
    paint();
    mq.addEventListener("change", paint);
    applied.set(root, () => mq.removeEventListener("change", paint));
}
export function releaseLook(root: HTMLElement): void { applied.get(root)?.(); applied.delete(root); releaseAppearanceSheet(root); }
