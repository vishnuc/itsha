import type { SpaceFont, Wallpaper } from "./space-state.ts";
export const WALL_PHOTO: Partial<Record<Wallpaper, string>> = {};
export const WALL_PHOTO_LIGHT: Partial<Record<Wallpaper, string>> = {};
export const wallPhoto = (wall: Wallpaper, dark: boolean): string | undefined => (dark ? WALL_PHOTO : WALL_PHOTO_LIGHT)[wall];
export const WEBFONT_FILE: Partial<Record<SpaceFont, string>> = {
    inter: "/fonts/inter-v1.woff2",
    manrope: "/fonts/manrope-v1.woff2",
    jakarta: "/fonts/jakarta-v1.woff2",
    figtree: "/fonts/figtree-v1.woff2",
    rubik: "/fonts/rubik-v1.woff2",
    outfit: "/fonts/outfit-v1.woff2",
    nunito: "/fonts/nunito-v1.woff2",
    quicksand: "/fonts/quicksand-v1.woff2",
    sourceserif: "/fonts/sourceserif-v1.woff2",
    jetbrains: "/fonts/jetbrains-v1.woff2",
    kalam: "/fonts/kalam-400-v1.woff2",
};
export const thumbOf = (src: string) => src.replace(/\.(?:jpg|webp)$/, "-thumb.jpg");
