import type { NoteAudio, Page } from "../../app/space/workspace/items.ts";
import { clock } from "../../app/space/workspace/bodies/notes/clock.ts";
export type { NoteAudio };
export const AUDIO_MAX_MS: number = (0);
export { clock };
export const voiceLabel: (ms: number) => string = ((ms: number): string => { return ''; });
export const audioUrl: (id: string) => string = ((id: string): string => { return ''; });
export function recordType(): string | null { return null; }
export function uploadAudio(toolId: string, blob: Blob, ms: number): Promise<NoteAudio | string> { return Promise.resolve({} as NoteAudio); }
export function deleteAudio(id: string): Promise<boolean> { return Promise.resolve(false); }
export function restoreAudio(id: string): Promise<boolean> { return Promise.resolve(false); }
export function removeAudioPage(toolId: string, page: Page): Promise<boolean> { return Promise.resolve(false); }
export function restoreAudioPage(toolId: string, page: Page): Promise<Page | null> { return Promise.resolve(null); }
export type Playback = {
    id: string | null;
    playing: boolean;
    loading: boolean;
    error: string | null;
    clip: number;
    pos: number;
    startedAt: number;
};
export const subscribe: (l: () => void) => () => void = ((l: () => void): () => void => { return (): void => { return undefined; }; });
export const snapshot: () => Playback = ((): Playback => { return {} as Playback; });
export const serverSnapshot: () => Playback = ((): Playback => { return {} as Playback; });
export function position(s?: Playback): {
    at: number;
} { return { at: 0 }; }
export function play(audio: NoteAudio, opts?: {
    from?: number;
}): Promise<void> { return Promise.resolve(undefined); }
export function pause(): void { return undefined; }
export function stop(): void { return undefined; }
export function stopIf(ids: (string | undefined | null)[]): void { return undefined; }
export function seek(audio: NoteAudio, sec: number): void { return undefined; }
