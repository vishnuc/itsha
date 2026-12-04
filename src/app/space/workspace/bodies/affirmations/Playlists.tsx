"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { Page } from "../../items.ts";
import { currentNamespace } from "../../persist.ts";
import { keepKeyboard } from "../../phone-viewport.ts";
import { ButtonRow, Btn, IconBtn } from "../studio/Studio.tsx";
export type ListeningList = {
    id: string;
    name: string;
    clips: string[];
};
const EVENT = "itsha-affirmation-lists";
const UP = "M6 14l6-6 6 6", DOWN = "M6 10l6 6 6-6";
const title = (page: Page) => page.text.split("\n")[0].trim() || "My affirmation";
function read(key: string): ListeningList[] {
    const raw: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(raw))
        throw Error("Invalid playlist storage");
    const ids = new Set<string>();
    return raw.slice(0, 40).flatMap(item => {
        if (!item || typeof item.id !== "string" || !item.id || ids.has(item.id) || typeof item.name !== "string" || !Array.isArray(item.clips))
            return [];
        ids.add(item.id);
        return [{ id: item.id, name: item.name.slice(0, 80), clips: [...new Set<string>(item.clips.filter((id: unknown): id is string => typeof id === "string"))].slice(0, 2000) }];
    });
}
export function useListeningLists(library: string, enabled: boolean) {
    const namespace = currentNamespace(), key = `itsha_affirmation_lists_v1:${JSON.stringify([namespace, library])}`;
    const [stored, setStored] = useState<{
        key: string;
        lists: ListeningList[];
    }>({ key, lists: [] });
    const [error, setError] = useState<string | null>(null);
    const [retry, setRetry] = useState(0);
    const [loadedKey, setLoadedKey] = useState<string | null>(null);
    const owner = useRef(key);
    owner.current = key;
    const value = useRef<ListeningList[]>([]);
    const readable = useRef(false);
    useEffect(() => {
        const load = () => {
            setLoadedKey(key);
            if (!enabled) {
                value.current = [];
                setStored({ key, lists: [] });
                setError(null);
                return;
            }
            try {
                value.current = read(key);
                readable.current = true;
                setStored({ key, lists: value.current });
                setError(null);
            }
            catch {
                value.current = [];
                readable.current = false;
                setStored({ key, lists: [] });
                setError("Playlists could not be read on this device. Your recordings are safe.");
            }
        };
        load();
        const changed = (event: Event) => {
            if (event instanceof StorageEvent ? event.key === key || event.key === null : (event as CustomEvent).detail === key)
                load();
        };
        window.addEventListener("storage", changed);
        window.addEventListener(EVENT, changed);
        return () => { window.removeEventListener("storage", changed); window.removeEventListener(EVENT, changed); };
    }, [key, enabled, retry]);
    const write = (next: ListeningList[]) => {
        if (!enabled || !readable.current || owner.current !== key || stored.key !== key || currentNamespace() !== namespace)
            return false;
        try {
            localStorage.setItem(key, JSON.stringify(next));
            value.current = next;
            setStored({ key, lists: next });
            setError(null);
            window.dispatchEvent(new CustomEvent(EVENT, { detail: key }));
            return true;
        }
        catch {
            setError("Couldn’t save the playlist on this device. Free browser storage and try again.");
            return false;
        }
    };
    return {
        lists: stored.key === key ? stored.lists : [], error, ready: loadedKey === key,
        retry: () => setRetry(previous => previous + 1),
        save: (list: ListeningList) => {
            if (list.clips.length > 2000) {
                setError("Choose up to 2,000 recordings for a playlist.");
                return false;
            }
            if (!value.current.some(item => item.id === list.id) && value.current.length >= 40) {
                setError("This library has 40 playlists. Remove one before adding another.");
                return false;
            }
            return write(value.current.some(item => item.id === list.id) ? value.current.map(item => item.id === list.id ? list : item) : [...value.current, list]);
        },
        remove: (id: string) => write(value.current.filter(item => item.id !== id)),
        replaceClip: (before: string, after: string) => write(value.current.map(list => ({ ...list, clips: list.clips.map(id => id === before ? after : id) }))),
    };
}
export function PlaylistEditor({ list, pages, onSave, onClose }: {
    list: ListeningList;
    pages: Page[];
    onSave: (list: ListeningList) => boolean;
    onClose: () => void;
}) {
    const [name, setName] = useState(list.name), [ids, setIds] = useState(list.clips);
    const [invalid, setInvalid] = useState(false), input = useRef<HTMLInputElement>(null);
    const errorId = useId();
    const available = new Map(pages.map(page => [page.id, page]));
    const included = ids.filter(id => available.has(id));
    const membership = new Set(ids), excluded = pages.filter(page => !membership.has(page.id));
    const move = (id: string, direction: number) => {
        const next = [...included], from = next.indexOf(id), to = from + direction;
        if (to < 0 || to >= next.length)
            return;
        [next[from], next[to]] = [next[to], next[from]];
        setIds(next);
    };
    return <section className="va-list-editor" aria-label="Edit playlist">
    <div className="va-section"><strong>{list.name ? "Edit playlist" : "New playlist"}</strong><span>On this device</span></div>
    <label className="va-setting"><span>Playlist name</span><input ref={input} type="text" maxLength={80} value={name} aria-invalid={invalid || undefined} aria-describedby={invalid ? errorId : undefined} placeholder="e.g. Morning" onChange={event => {
            setName(event.target.value);
            if (event.target.value.trim())
                setInvalid(false);
        }}/></label>
    {invalid && <p id={errorId} className="va-inline-error">Enter a playlist name.</p>}
    <p className="va-hint">Choose recordings, then set their listening order.</p>
    <ol className="va-edit-tracks" aria-label="Playlist order">
      {included.map((id, index) => <li key={id}>
        <span className="va-track-index">{index + 1}</span><span className="va-edit-title">{title(available.get(id)!)}</span>
        <IconBtn icon={UP} label={`Move ${title(available.get(id)!)} earlier`} disabled={index === 0} onClick={() => move(id, -1)} {...keepKeyboard}/>
        <IconBtn icon={DOWN} label={`Move ${title(available.get(id)!)} later`} disabled={index === included.length - 1} onClick={() => move(id, 1)} {...keepKeyboard}/>
        <IconBtn icon="M6 6l12 12M6 18L18 6" label={`Exclude ${title(available.get(id)!)}`} onClick={() => setIds(included.filter(item => item !== id))} {...keepKeyboard}/>
      </li>)}
    </ol>
    {!included.length && <p className="va-hint">No recordings chosen yet.</p>}
    {excluded.length > 0 && <div className="va-available" role="group" aria-label="Available recordings">{excluded.map(page => <button type="button" key={page.id} onClick={() => setIds([...included, page.id])} {...keepKeyboard}>
      <span>{title(page)}</span><span className="va-include">Include</span>
    </button>)}</div>}
    <ButtonRow align="end" className="va-editor-actions"><Btn onClick={onClose} {...keepKeyboard}>Cancel</Btn><Btn tone="primary" onClick={() => {
            if (!name.trim()) {
                setInvalid(true);
                input.current?.focus();
                input.current?.scrollIntoView({ block: "nearest" });
                return;
            }
            if (onSave({ id: list.id, name: name.trim(), clips: included }))
                onClose();
        }} {...keepKeyboard}>Save playlist</Btn></ButtonRow>
  </section>;
}
