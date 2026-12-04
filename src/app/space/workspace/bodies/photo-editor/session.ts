import { freshEdit, type Edit } from "./model.ts";
export type Photo = {
    bitmap: ImageBitmap;
    file: File;
    name: string;
    width: number;
    height: number;
};
type Revision = {
    label: string;
    edit: Edit;
};
export type Session = {
    photo: Photo | null;
    history: Revision[];
    cursor: number;
    draft: Edit | null;
};
type PreviousPhoto = {
    photo: Omit<Photo, "bitmap">;
    history: Revision[];
    cursor: number;
};
const previousPhotos = new Map<string, PreviousPhoto>();
function retainPhoto(photo: Photo): Omit<Photo, "bitmap"> {
    photo.bitmap.close();
    return { file: photo.file, name: photo.name, width: photo.width, height: photo.height };
}
const EMPTY: Session = { photo: null, history: [{ label: "Original", edit: freshEdit() }], cursor: 0, draft: null };
const sessions = new Map<string, Session>();
const listeners = new Map<string, Set<() => void>>();
export const serverSession = () => EMPTY;
export const sessionOf = (id: string) => sessions.get(id) ?? EMPTY;
export const editOf = (session: Session) => session.draft ?? session.history[session.cursor].edit;
const downloads = new Map<string, string>();
export const markDownloaded = (id: string, edit: Edit) => { downloads.set(id, JSON.stringify(edit)); };
export const isDownloaded = (id: string) => downloads.get(id) === JSON.stringify(editOf(sessionOf(id)));
export function subscribe(id: string, listener: () => void) {
    const set = listeners.get(id) ?? new Set<() => void>();
    listeners.set(id, set);
    set.add(listener);
    return () => {
        set.delete(listener);
        if (!set.size)
            listeners.delete(id);
    };
}
function publish(id: string, session: Session) { sessions.set(id, session); listeners.get(id)?.forEach(listener => listener()); }
export function openPhoto(id: string, photo: Photo) {
    finishDraft(id, "Adjustment");
    const old = sessionOf(id);
    if (old.photo)
        previousPhotos.set(id, { photo: retainPhoto(old.photo), history: old.history, cursor: old.cursor });
    downloads.delete(id);
    publish(id, { photo, history: [{ label: "Original", edit: freshEdit() }], cursor: 0, draft: null });
}
export const previousPhotoOf = (id: string) => previousPhotos.get(id)?.photo;
export function restorePhoto(id: string, bitmap: ImageBitmap) {
    const previous = previousPhotos.get(id);
    if (!previous) {
        bitmap.close();
        return;
    }
    finishDraft(id, "Adjustment");
    const current = sessionOf(id);
    if (current.photo)
        previousPhotos.set(id, { photo: retainPhoto(current.photo), history: current.history, cursor: current.cursor });
    else
        previousPhotos.delete(id);
    downloads.delete(id);
    publish(id, { ...previous, photo: { ...previous.photo, bitmap }, draft: null });
}
export function draftEdit(id: string, edit: Edit) { publish(id, { ...sessionOf(id), draft: edit }); }
export function commitEdit(id: string, edit: Edit, label: string) {
    const session = sessionOf(id);
    if (JSON.stringify(edit) === JSON.stringify(session.history[session.cursor].edit)) {
        if (session.draft)
            publish(id, { ...session, draft: null });
        return;
    }
    const history = [...session.history.slice(0, session.cursor + 1), { edit, label }];
    if (history.length > 200)
        history.splice(1, history.length - 200);
    publish(id, { ...session, history, cursor: history.length - 1, draft: null });
}
export function finishDraft(id: string, label: string) {
    const session = sessionOf(id);
    if (session.draft)
        commitEdit(id, session.draft, label);
}
export function stepHistory(id: string, delta: number) {
    const session = sessionOf(id), cursor = Math.max(0, Math.min(session.history.length - 1, session.cursor + delta));
    publish(id, { ...session, cursor, draft: null });
}
export function selectHistory(id: string, cursor: number) {
    const session = sessionOf(id);
    publish(id, { ...session, cursor: Math.max(0, Math.min(session.history.length - 1, cursor)), draft: null });
}
