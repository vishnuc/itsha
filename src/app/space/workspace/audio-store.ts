import { AUDIO_STORE, addMedia, listMedia, removeMedia } from "./space-db.ts";
import type { StoredMediaWithId } from "./space-db.ts";
export const SOUND_MAX_BYTES = 15 * 1024 * 1024;
export const SOUND_LIMIT = 10;
export type SoundClip = StoredMediaWithId;
export const listSounds = () => listMedia(AUDIO_STORE);
export const addSound = (file: File) => addMedia(AUDIO_STORE, file, SOUND_LIMIT);
export const removeSound = (id: string) => removeMedia(AUDIO_STORE, id);
