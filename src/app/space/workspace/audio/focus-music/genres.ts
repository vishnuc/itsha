import { WALL_NAMES, type Wallpaper } from "../../appearance-state.ts";
export const FOCUS_MUSIC_ICON = "M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v6H5a1 1 0 0 1-1-1zM20 15h-3v6h2a1 1 0 0 0 1-1z";
export type FocusGenreId = "study" | "focus" | "work" | "workout" | "meditate" | "sleep" | "rain" | "code";
export type FocusChoice = FocusGenreId;
export type FocusSceneId = "study" | "focus" | "work" | "workout" | "meditate" | "moonlight" | "rings" | "code";
export const PHOTO_FOCUS_SCENES: readonly FocusSceneId[] = ["study", "focus", "work", "workout", "meditate", "code"];
export const isPhotoFocusScene = (id: FocusSceneId): boolean => PHOTO_FOCUS_SCENES.includes(id);
export const FOCUS_SCENES: readonly {
    id: FocusSceneId;
    name: string;
    genre: FocusGenreId;
}[] = [
    { id: "study", name: WALL_NAMES["fm-study"], genre: "study" },
    { id: "focus", name: WALL_NAMES["fm-focus"], genre: "focus" },
    { id: "work", name: WALL_NAMES["fm-work"], genre: "work" },
    { id: "workout", name: WALL_NAMES["fm-workout"], genre: "workout" },
    { id: "meditate", name: WALL_NAMES["fm-meditate"], genre: "meditate" },
    { id: "moonlight", name: WALL_NAMES["fm-moonlight"], genre: "sleep" },
    { id: "rings", name: WALL_NAMES["fm-rings"], genre: "rain" },
    { id: "code", name: WALL_NAMES["fm-code"], genre: "code" }
];
export type FocusGenre = {
    id: FocusGenreId;
    name: string;
    line: string;
    icon: string;
};
export const FOCUS_GENRES: readonly FocusGenre[] = [
    { id: "study", name: "Study", line: "Cinema lo-fi beats",
        icon: "M2 5h6a4 4 0 0 1 4 4v11a3 3 0 0 0-3-3H2zM22 5h-6a4 4 0 0 0-4 4v11a3 3 0 0 1 3-3h7z" },
    { id: "focus", name: "Focus", line: "Cinematic & galaxy flow",
        icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8M12 12h.01" },
    { id: "work", name: "Work", line: "Café jazz & neo-soul",
        icon: "M17 8h1a4 4 0 0 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4zM6 2v3M10 2v3M14 2v3" },
    { id: "workout", name: "Workout", line: "Melodic house & cinema",
        icon: "M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11" },
    { id: "meditate", name: "Meditate", line: "432 Hz galaxy sanctuary",
        icon: "M12 4c2.5 2.5 2.5 9.5 0 12-2.5-2.5-2.5-9.5 0-12ZM12 16c-3-1-6-4-6-8 3 0 5 2 6 4M12 16c3-1 6-4 6-8-3 0-5 2-6 4M4 20h16" },
    { id: "sleep", name: "Sleep", line: "Slow reverb galaxy",
        icon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" },
    { id: "rain", name: "Rain", line: "Rain, waves and fire",
        icon: "M5 16h12.5a3.5 3.5 0 0 0 .5-7 6 6 0 0 0-11-2A4.5 4.5 0 0 0 5 16M8 19l-1 2M12 19l-1 3M16 19l-1 2" },
    { id: "code", name: "Code", line: "Night synthwave",
        icon: "M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14" }
];
const STATION_DEFAULT_WALL: Record<FocusGenreId, Wallpaper> = {
    study: "blossom", focus: "starfall", work: "leaves", workout: "mist",
    meditate: "lotus", sleep: "snow", rain: "droplets", code: "aurora",
};
export const focusWallOf = (id: FocusGenreId): string => STATION_DEFAULT_WALL[id] ?? STATION_DEFAULT_WALL.study;
export const focusSceneOfWall = (wall: string): FocusSceneId | null => wall.startsWith("fm-") ? FOCUS_SCENES.find(s => `fm-${s.id}` === wall)?.id ?? null : null;
export const focusScene = (id: FocusSceneId) => FOCUS_SCENES.find(s => s.id === id) ?? FOCUS_SCENES[0];
const LEGACY: Record<string, FocusGenreId> = {
    lofi: "study", ambient: "focus", piano: "sleep", synthwave: "code", minimal: "focus", mix: "study",
};
export function focusChoice(value: unknown): FocusChoice | null {
    if (typeof value !== "string")
        return null;
    if (FOCUS_GENRES.some(genre => genre.id === value))
        return value as FocusGenreId;
    return LEGACY[value] ?? null;
}
export const isFocusChoice = (value: unknown): value is FocusChoice => FOCUS_GENRES.some(genre => genre.id === value);
export const focusGenre = (id: FocusGenreId): FocusGenre => FOCUS_GENRES.find(genre => genre.id === id) ?? FOCUS_GENRES[0];
export const stationSoundId = (id: FocusGenreId) => `fm-${id}`;
const LEGACY_SOUNDS: Record<string, FocusGenreId> = { "d-rain": "rain", "d-ocean": "rain", "d-forest": "rain", "d-fire": "rain", "d-galaxy": "focus" };
export const migrateSoundId = (id: string | null): string | null => id && LEGACY_SOUNDS[id] ? stationSoundId(LEGACY_SOUNDS[id]) : id;
export function soundStation(id: string | null | undefined): FocusGenreId | null {
    if (!id)
        return null;
    if (LEGACY_SOUNDS[id])
        return LEGACY_SOUNDS[id];
    if (!id.startsWith("fm-"))
        return null;
    return isFocusChoice(id.slice(3)) ? id.slice(3) as FocusGenreId : null;
}
