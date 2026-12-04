import { WALL_STORE, addMedia, listMedia, removeMedia } from "./space-db.ts";
import type { StoredMedia, StoredMediaWithId } from "./space-db.ts";
export const WALLPAPER_MAX_BYTES = 12 * 1024 * 1024;
export const WALLPAPER_LIMIT = 10;
export type WallpaperRecord = StoredMedia;
export type WallpaperImage = StoredMediaWithId;
export const listWallpapers = () => listMedia(WALL_STORE);
export const addWallpaper = (file: File) => addMedia(WALL_STORE, file, WALLPAPER_LIMIT);
export const removeWallpaper = (id: string) => removeMedia(WALL_STORE, id);
