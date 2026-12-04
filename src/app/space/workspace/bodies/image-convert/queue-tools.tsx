"use client";
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { Btn, IconBtn, Modes, Notice, SK, bytes } from "../studio/Studio.tsx";
import "./queue-tools.css";
const kept = new Map<string, Record<string, unknown>>(), releases = new Map<string, ReturnType<typeof setTimeout>>(), disposers = new Map<string, Record<string, (value: never) => void>>();
export function useKeptState<T>(id: string, slot: string, initial: T, revive?: (value: T) => T, dispose?: (value: T) => void): [
    T,
    Dispatch<SetStateAction<T>>
] {
    const [value, setValue] = useState<T>(() => { const bag = kept.get(id); return bag && slot in bag ? revive ? revive(bag[slot] as T) : bag[slot] as T : initial; });
    useEffect(() => { const bag = kept.get(id) ?? {}; bag[slot] = value; kept.set(id, bag); }, [id, slot, value]);
    useEffect(() => {
        if (!dispose)
            return;
        const bag = disposers.get(id) ?? {};
        bag[slot] = dispose as (value: never) => void;
        disposers.set(id, bag);
    }, [id, slot, dispose]);
    useEffect(() => {
        clearTimeout(releases.get(id));
        releases.delete(id);
        return () => {
            releases.set(id, setTimeout(() => {
                releases.delete(id);
                if ([...document.querySelectorAll("[data-tw-tid]")].some(el => el.getAttribute("data-tw-tid") === id))
                    return;
                const bag = kept.get(id), drop = disposers.get(id);
                kept.delete(id);
                disposers.delete(id);
                if (bag && drop)
                    for (const key of Object.keys(drop))
                        if (key in bag)
                            try {
                                drop[key](bag[key] as never);
                            }
                            catch { }
            }, 4000));
        };
    }, [id]);
    return [value, setValue];
}
export function useQueueUndo<T>(items: T[], setItems: Dispatch<SetStateAction<T[]>>) {
    const [snapshot, setSnapshot] = useState<T[] | null>(null);
    return { snapshot, forget: () => setSnapshot(null),
        remove: (keep: (item: T) => boolean) => { setSnapshot(items); setItems(items.filter(keep)); },
        clear: () => { setSnapshot(items); setItems([]); },
        restore: () => {
            if (snapshot) {
                setItems(snapshot);
                setSnapshot(null);
            }
        }, };
}
export function QueueUndo({ onUndo, onDismiss, disabled }: {
    onUndo: () => void;
    onDismiss: () => void;
    disabled: boolean;
}) {
    return <div className="cq-undo" role="status"><span>Files removed</span><Btn tone="ghost" icon={SK.undo} disabled={disabled} onClick={onUndo}>Undo</Btn><IconBtn icon={SK.close} label="Dismiss undo" onClick={onDismiss}/></div>;
}
export function OutputPreview({ source, result, name, kind, sourceKind = kind, detail }: {
    source: File;
    result: Blob;
    name: string;
    kind: "image" | "video" | "audio";
    sourceKind?: "image" | "video" | "audio";
    detail?: string;
}) {
    const [mode, setMode] = useState<"source" | "result">("result"), [resource, setResource] = useState<{
        blob: Blob;
        url: string;
    }>(), [failed, setFailed] = useState(false);
    const blob = mode === "source" ? source : result;
    const displayKind = mode === "source" ? sourceKind : kind;
    const url = resource?.blob === blob ? resource.url : "";
    useEffect(() => { const next = URL.createObjectURL(blob); setResource({ blob, url: next }); setFailed(false); return () => URL.revokeObjectURL(next); }, [blob]);
    return <section className="cq-preview" aria-label={`Preview ${name}`}>
    <div className="cq-preview-title"><strong title={name}>{name}</strong><span>{bytes(blob.size)}</span></div>
    <Modes<"source" | "result"> label="Compare files" value={mode} onChange={setMode} options={[{ value: "source", label: "Original", icon: SK.compare }, { value: "result", label: "Converted", icon: SK.check }]}/>
    {failed ? <Notice>Preview is unavailable here. Download the file to open it in another app.</Notice> : url && (displayKind === "image" ? <img key={url} src={url} alt={mode === "source" ? "Original image" : "Converted image"} onError={() => setFailed(true)}/>
            : displayKind === "audio" ? <audio key={url} src={url} controls preload="metadata" onError={() => setFailed(true)}/> : <video key={url} src={url} controls playsInline preload="metadata" onError={() => setFailed(true)}/>)}
    {detail && <p className="stu-note">{detail}</p>}
  </section>;
}
