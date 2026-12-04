import type { FocusChoice, FocusGenreId } from "./genres.ts";
export type FocusSong = {
    title: string;
    genre: FocusGenreId;
    key: string;
    bpm: number;
    seed: number;
};
export type FocusLive = {
    choice: FocusChoice;
    song: FocusSong | null;
    state: "loading" | "playing" | "paused";
    volume: number;
    elapsed: number;
    length: number;
};
export type FocusLevels = {
    level: number;
    low: number;
    mid: number;
    high: number;
    beat: number;
    onset: number;
};
export type FocusNotice = {
    kind: "error";
    message: string;
};
export interface FocusSessionApi {
    live: FocusLive;
    setChoice(choice: FocusChoice): void;
    setVolume(volume: number): void;
    levels(): FocusLevels;
    attach(listener: (notice: FocusNotice) => void): () => void;
}
