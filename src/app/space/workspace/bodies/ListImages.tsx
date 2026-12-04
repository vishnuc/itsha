"use client";
import { claimStyleFlag } from "../style-state.ts";
import { useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState, type ClipboardEvent, type DragEvent, type Ref } from "react";
import BusyLabel from "../BusyLabel.tsx";
import { Btn, IconBtn, Notice, SK } from "./studio/Studio.tsx";
import { LIST_IMAGES_MAX, cleanListImages, listImageURL, storedListImage } from "../list-images.ts";
import { me } from "../../../../local/adapters/unit_4be34e7efb0605ac.ts";
import { isGuest } from "../../../../local/adapters/unit_ea991d43e61385a6.ts";
import "./list-images.css";
import appConfig from "../../../../local/adapters/unit_cd9adae733bcf7e7.ts";
const PICTURE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const PICTURE_TYPE_ERROR = "Only PNG, JPEG, WebP and GIF images can be attached.";
export async function uploadListPicture(kind: "todo" | "reminder" | "planner", tool: string, picture: File, onProgress?: (fraction: number) => void): Promise<string> {
    if (!PICTURE_TYPES.includes(picture.type))
        throw Error(PICTURE_TYPE_ERROR);
    return uploadListMedia(kind, tool, picture, onProgress);
}
export async function uploadListMedia(kind: "todo" | "reminder" | "planner", tool: string, picture: File, onProgress?: (fraction: number) => void): Promise<string> {
    if (isGuest())
        throw Error("Create an account to attach media.");
    const video = ["video/mp4", "video/webm", "video/quicktime"].includes(picture.type);
    if (video && kind !== "planner")
        throw Error("Videos can only be attached to planners.");
    if (!video && !PICTURE_TYPES.includes(picture.type))
        throw Error("Choose a PNG, JPEG, WebP, GIF, MP4, WebM or MOV file.");
    if (!picture.size || picture.size > (video ? appConfig.storage.plannerVideoMaxBytes : appConfig.storage.local_42937d5c6dd7))
        throw Error(video ? "Choose a video up to 50 MB." : "Choose an image up to 8 MB.");
    const url = `/api/list-images?kind=${kind}&tool=${encodeURIComponent(tool)}`;
    if (!onProgress || typeof XMLHttpRequest === "undefined") {
        const response = await fetch(url, { method: "POST", headers: { "content-type": picture.type }, body: picture });
        const data = await response.json();
        if (!response.ok || !data.image)
            throw Error(data.error || "The picture could not be uploaded.");
        return data.image as string;
    }
    const sent = await new Promise<{
        status: number;
        body: string;
    }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", url);
        xhr.setRequestHeader("content-type", picture.type);
        xhr.upload.onprogress = event => {
            if (event.lengthComputable && event.total > 0)
                onProgress(event.loaded / event.total);
        };
        xhr.onload = () => resolve({ status: xhr.status, body: xhr.responseText });
        xhr.onerror = () => reject(Error("The picture could not be uploaded. Check your connection and try again."));
        xhr.onabort = () => reject(Error("The upload was stopped."));
        xhr.send(picture);
    });
    let data: {
        image?: string;
        error?: string;
    } = {};
    try {
        data = JSON.parse(sent.body);
    }
    catch { }
    if (sent.status < 200 || sent.status >= 300 || !data.image)
        throw Error(data.error || "The picture could not be uploaded.");
    return data.image;
}
export type ListImagesHandle = {
    upload: (files: readonly File[]) => void;
};
type Pending = {
    key: string;
    url: string;
    progress: number;
};
const RING_R = 15, RING_C = 2 * Math.PI * RING_R;
function PendingThumb({ item }: {
    item: Pending;
}) {
    const pct = Math.min(99, Math.max(0, Math.round(item.progress * 100)));
    return <span className="list-image-thumb list-image-pending" role="progressbar" aria-label="Uploading picture" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
    <img src={item.url} alt="" draggable={false}/>
    <svg className="list-image-ring" viewBox="0 0 36 36" aria-hidden="true">
      <circle className="list-image-ring-track" cx="18" cy="18" r={RING_R}/>
      <circle className="list-image-ring-fill" cx="18" cy="18" r={RING_R} strokeDasharray={RING_C} strokeDashoffset={RING_C * (1 - pct / 100)}/>
    </svg>
    <span className="list-image-pct" aria-hidden="true">{pct}%</span>
  </span>;
}
const takesDrag = (event: DragEvent) => [...event.dataTransfer.types].some(type => type === "Files" || type === "text/uri-list");
export default function ListImages({ kind, tool, images = [], editing = false, compact = false, onChange, onClose, onBusy, ref }: {
    kind: "todo" | "reminder";
    tool: string;
    images?: string[];
    editing?: boolean;
    compact?: boolean;
    onChange?: (images: string[]) => Promise<boolean> | boolean;
    onClose?: () => void;
    onBusy?: (busy: boolean) => void;
    ref?: Ref<ListImagesHandle>;
}) {
    const [index, setIndex] = useState<number | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(""), [link, setLink] = useState(""), [over, setOver] = useState(false);
    const [pending, setPending] = useState<Pending[]>([]);
    const pendingUrls = useRef(new Set<string>());
    useEffect(() => () => {
        for (const url of pendingUrls.current)
            URL.revokeObjectURL(url);
        pendingUrls.current.clear();
    }, []);
    const busySink = useRef(onBusy);
    busySink.current = onBusy;
    useEffect(() => { busySink.current?.(busy); }, [busy]);
    const file = useRef<HTMLInputElement>(null), dialog = useRef<HTMLDialogElement>(null), id = useId(), running = useRef(false), alive = useRef(true);
    const swipe = useRef<{
        x: number;
        y: number;
        at: number;
    } | null>(null);
    const canManage = !!onChange && !isGuest(), editable = editing && canManage;
    const activeIndex = index === null || !images.length ? null : Math.min(index, images.length - 1);
    const galleryOpen = activeIndex !== null;
    const src = (image: string) => { const saved = storedListImage(image); return saved ? listImageURL({ ...saved, kind, tool }) : image; };
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    useEffect(() => {
        if (!galleryOpen)
            return;
        const el = dialog.current;
        el?.showModal();
        return () => el?.close();
    }, [galleryOpen]);
    useEffect(() => {
        if (index !== null && index >= images.length)
            setIndex(images.length ? images.length - 1 : null);
    }, [images.length, index]);
    const discard = async (image: string) => {
        const stored = storedListImage(image);
        if (stored)
            await fetch(listImageURL({ ...stored, kind, tool }), { method: "DELETE" }).catch(() => null);
    };
    const change = async (next: string[]) => {
        if (running.current || !onChange)
            return;
        running.current = true;
        setBusy(true);
        setError("");
        try {
            if (!await onChange(cleanListImages(next)))
                throw Error("The images could not be saved. Try again.");
            setLink("");
        }
        catch (e) {
            if (alive.current)
                setError(e instanceof Error ? e.message : "The images could not be saved.");
        }
        finally {
            running.current = false;
            if (alive.current)
                setBusy(false);
        }
    };
    const upload = async (files: readonly File[]) => {
        if (!files.length || !onChange)
            return;
        if (running.current) {
            setError("Wait for the pictures being attached, then add more.");
            return;
        }
        const pictures = files.filter(picture => PICTURE_TYPES.includes(picture.type)), skipped = pictures.length < files.length;
        if (!pictures.length) {
            setError(PICTURE_TYPE_ERROR);
            return;
        }
        if (pictures.length + images.length > LIST_IMAGES_MAX) {
            setError(`Attach up to ${LIST_IMAGES_MAX} images.`);
            return;
        }
        const account = me(), uploaded: string[] = [];
        let saveStarted = false;
        running.current = true;
        setBusy(true);
        setError("");
        const queued: Pending[] = pictures.map((picture, i) => { const url = URL.createObjectURL(picture); pendingUrls.current.add(url); return { key: `${Date.now()}:${i}:${picture.name}`, url, progress: 0 }; });
        setPending(queued);
        try {
            for (const [i, picture] of pictures.entries()) {
                if (!alive.current || me() !== account)
                    throw Error("Your account changed. Choose the pictures again.");
                const key = queued[i].key;
                uploaded.push(await uploadListPicture(kind, tool, picture, fraction => {
                    if (alive.current)
                        setPending(rows => rows.map(row => row.key === key ? { ...row, progress: fraction } : row));
                }));
                if (alive.current)
                    setPending(rows => rows.map(row => row.key === key ? { ...row, progress: 1 } : row));
            }
            if (!alive.current || me() !== account)
                throw Error("Your account changed. Choose the pictures again.");
            saveStarted = true;
            if (!await onChange([...images, ...uploaded]))
                throw Error("The images could not be saved. Try again.");
            if (skipped && alive.current)
                setError(PICTURE_TYPE_ERROR);
        }
        catch (e) {
            if (!saveStarted && me() === account)
                for (const image of uploaded)
                    void discard(image);
            if (alive.current)
                setError(e instanceof Error ? e.message : "The images could not be attached.");
        }
        finally {
            running.current = false;
            for (const row of queued) {
                URL.revokeObjectURL(row.url);
                pendingUrls.current.delete(row.url);
            }
            if (alive.current) {
                setBusy(false);
                setPending([]);
            }
            if (file.current)
                file.current.value = "";
        }
    };
    const uploadNow = useRef(upload);
    uploadNow.current = upload;
    useImperativeHandle(ref, () => ({ upload: files => {
            if (isGuest())
                return;
            void uploadNow.current(files);
        } }), []);
    const full = () => {
        if (images.length < LIST_IMAGES_MAX)
            return false;
        setError(`Attach up to ${LIST_IMAGES_MAX} images.`);
        return true;
    };
    const pasted = (event: ClipboardEvent<HTMLDivElement>) => {
        if (!editable || galleryOpen)
            return;
        const data = event.clipboardData, files = [...data.files].filter(picture => picture.type.startsWith("image/"));
        if (!files.length)
            for (const item of Array.from(data.items))
                if (item.kind === "file" && item.type.startsWith("image/")) {
                    const picture = item.getAsFile();
                    if (picture)
                        files.push(picture);
                }
        if (!files.length)
            return;
        event.preventDefault();
        event.stopPropagation();
        if (!running.current && !full())
            void upload(files);
    };
    const dragging = (event: DragEvent<HTMLDivElement>) => {
        if (!editable || galleryOpen || !takesDrag(event))
            return;
        event.preventDefault();
        event.stopPropagation();
        const allowed = event.dataTransfer.effectAllowed;
        event.dataTransfer.dropEffect = /copy|all|uninitialized/i.test(allowed) ? "copy" : /link/i.test(allowed) ? "link" : "move";
        if (!over)
            setOver(true);
    };
    const dropped = (event: DragEvent<HTMLDivElement>) => {
        if (!editable || galleryOpen || !takesDrag(event))
            return;
        event.preventDefault();
        event.stopPropagation();
        setOver(false);
        if (running.current || full())
            return;
        const files = [...event.dataTransfer.files];
        if (files.length) {
            void upload(files);
            return;
        }
        const dragged = event.dataTransfer.getData("text/uri-list").split(/\r?\n/).map(line => line.trim()).find(line => line && !line.startsWith("#"));
        if (dragged)
            void change([...images, dragged]);
    };
    const strip = useRef<HTMLDivElement>(null);
    const shown = !!(images.length || pending.length || editable && !compact || error);
    useLayoutEffect(() => {
        const parent = strip.current?.parentElement;
        if (shown && parent?.matches(".todo-compose"))
            return claimStyleFlag(parent, "data-compose-images");
    }, [shown]);
    if (!shown)
        return null;
    return <div ref={strip} className={`list-images stu${compact ? " list-images-compact" : ""}`} data-no-drag="" data-over={over ? "" : undefined} onPointerDown={event => event.stopPropagation()} onClick={event => event.stopPropagation()} onPaste={pasted} onDragEnter={dragging} onDragOver={dragging} onDrop={dropped} onDragLeave={event => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                setOver(false);
        }}>
    <div className="list-image-thumbs">{images.map((image, i) => <span key={`${image}:${i}`} className="list-image-thumb">
      <button type="button" aria-label={`Open attached image ${i + 1} of ${images.length}`} onClick={() => setIndex(i)}>
        <img src={src(image)} alt={`Attachment ${i + 1}`} loading="lazy" referrerPolicy="no-referrer" draggable={false}/>
      </button>{editable && <IconBtn className="list-image-remove" icon={SK.close} label={`Remove image ${i + 1}`} disabled={busy} onClick={() => void change(images.filter((_, n) => n !== i))}/>}
    </span>)}
    {pending.map(item => <PendingThumb key={item.key} item={item}/>)}
    {editable && !compact && images.length < LIST_IMAGES_MAX && <Btn tone="ghost" icon={SK.image} className="list-image-add" disabled={busy} onClick={() => file.current?.click()} aria-label="Attach pictures"><span>{busy ? "Attaching…" : over ? "Drop to attach" : "Attach images"}</span></Btn>}{editable && !compact && onClose && <Btn tone="ghost" icon={SK.check} className="list-image-done" disabled={busy} onClick={onClose}>Done</Btn>}</div>
    {editable && <><input ref={file} type="file" accept={PICTURE_TYPES.join(",")} multiple hidden disabled={busy} onChange={event => void upload(Array.from(event.target.files ?? []))}/>
      {!compact && images.length < LIST_IMAGES_MAX && <div className="list-image-link"><input type="url" aria-label="Image link" placeholder="Or paste an image or an HTTPS link" value={link} disabled={busy} onChange={event => setLink(event.target.value)} onKeyDown={event => {
                    if (event.key === "Enter") {
                        event.preventDefault();
                        event.stopPropagation();
                        if (link.trim())
                            void change([...images, link]);
                    }
                }}/><Btn tone="ghost" disabled={busy || !link.trim()} onClick={() => void change([...images, link])}>Add link</Btn></div>}</>}
    {error && <Notice tone="error">{error}</Notice>}
    {activeIndex !== null && <dialog ref={dialog} className="list-image-gallery stu" aria-label="Attached images" onCancel={event => { event.preventDefault(); event.stopPropagation(); setIndex(null); }} onKeyDown={event => {
                event.stopPropagation();
                if (event.key === "ArrowLeft") {
                    event.preventDefault();
                    setIndex((activeIndex + images.length - 1) % images.length);
                }
                if (event.key === "ArrowRight") {
                    event.preventDefault();
                    setIndex((activeIndex + 1) % images.length);
                }
            }}>
      <header><span id={id}>{activeIndex + 1} / {images.length}</span><IconBtn icon={SK.close} label="Close images" autoFocus onClick={() => setIndex(null)}/></header>
      <div className="list-image-stage" data-swipe={images.length > 1 ? "" : undefined} onTouchStart={event => { const t = event.touches[0]; swipe.current = event.touches.length === 1 && t ? { x: t.clientX, y: t.clientY, at: performance.now() } : null; }} onTouchCancel={() => { swipe.current = null; }} onTouchEnd={event => {
                const start = swipe.current, t = event.changedTouches[0];
                swipe.current = null;
                if (!start || !t || images.length < 2)
                    return;
                const dx = t.clientX - start.x, dy = t.clientY - start.y;
                if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.2 || performance.now() - start.at > 900)
                    return;
                event.preventDefault();
                setIndex((activeIndex + (dx < 0 ? 1 : images.length - 1)) % images.length);
            }}>{images.length > 1 && <IconBtn icon={SK.left} label="Previous image" onClick={() => setIndex((activeIndex + images.length - 1) % images.length)}/>}
        <img className="list-image-full" src={src(images[activeIndex])} alt={`Attachment ${activeIndex + 1} of ${images.length}`} referrerPolicy="no-referrer"/>
        {images.length > 1 && <IconBtn icon={SK.right} label="Next image" onClick={() => setIndex((activeIndex + 1) % images.length)}/>}
      </div>
      {error && <p className="list-image-gallery-error" role="alert">{error}</p>}
      {canManage && <footer><Btn tone="danger" icon={SK.trash} className="list-image-gallery-remove" disabled={busy} onClick={() => void change(images.filter((_, i) => i !== activeIndex))}><BusyLabel busy={busy} label="Remove image" busyLabel="Saving…" align="start"/></Btn></footer>}
    </dialog>}
  </div>;
}
