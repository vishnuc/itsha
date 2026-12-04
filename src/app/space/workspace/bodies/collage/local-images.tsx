"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pop, Row, Rows } from "../others/ui.tsx";
import { Card, ColorRow, Section, Slider } from "../studio/Studio.tsx";
import { openImage, download } from "../image-convert/jobs.ts";
import { ACCEPT, canvasBlob, checkSize } from "../image-convert/codecs.ts";
import { useKeptState } from "../image-convert/queue-tools.tsx";
export { ACCEPT, download };
export const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
export const reason = (error: unknown) => error instanceof Error ? error.message : "This file could not be processed. Try a smaller JPG or PNG.";
export const pause = () => new Promise<void>(resolve => setTimeout(resolve, 0));
export const check = (signal?: AbortSignal) => {
    if (signal?.aborted)
        throw new DOMException("Cancelled", "AbortError");
};
export type LocalImage = {
    id: string;
    name: string;
    canvas: HTMLCanvasElement;
    url: string;
    bytes: number;
};
export function surface(width: number, height: number) {
    checkSize(width, height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
}
export function context(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx)
        throw new Error("This browser cannot create image pixels. Try a smaller image.");
    return ctx;
}
function dispose(image: LocalImage) { URL.revokeObjectURL(image.url); image.canvas.width = image.canvas.height = 1; }
type Held = {
    owned: LocalImage[];
    trash: LocalImage | null;
};
const releaseHeld = (held: Held) => {
    held.owned.forEach(dispose);
    if (held.trash)
        dispose(held.trash);
    held.owned = [];
    held.trash = null;
};
export function useLocalImages(limit: number, edge = 1600, keep?: string) {
    const [own] = useState(() => `local-images:${crypto.randomUUID()}`);
    const [held] = useKeptState<Held>(keep ?? own, "localImages", { owned: [], trash: null }, undefined, releaseHeld);
    const [images, setImages] = useState<LocalImage[]>(held.owned), [opening, setOpening] = useState(false), [error, setError] = useState("");
    const [removed, setRemoved] = useState<LocalImage | null>(held.trash);
    const job = useRef<AbortController | null>(null);
    useEffect(() => () => { job.current?.abort(); }, []);
    async function add(files: File[], replace = false) {
        if (job.current || !files.length)
            return;
        const controller = new AbortController();
        job.current = controller;
        setOpening(true);
        setError("");
        try {
            if (files.length + (replace ? 0 : held.owned.length) > limit)
                throw new Error(`Choose up to ${limit} photos in this panel.`);
            if (files.reduce((sum, file) => sum + file.size, 0) + (replace ? 0 : held.owned.reduce((sum, image) => sum + image.bytes, 0)) > 120 * 1024 * 1024)
                throw new Error("Choose photos totaling less than 120 MB.");
            for (const file of files) {
                check(controller.signal);
                const bitmap = await openImage(file, controller.signal);
                let canvas: HTMLCanvasElement | undefined;
                try {
                    check(controller.signal);
                    const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
                    const width = Math.max(1, Math.round(bitmap.width * scale)), height = Math.max(1, Math.round(bitmap.height * scale));
                    const heldPixels = replace ? 0 : [...held.owned, ...(held.trash ? [held.trash] : [])].reduce((sum, image) => sum + image.canvas.width * image.canvas.height, 0);
                    if (heldPixels + width * height > 32000000)
                        throw new Error("These photos exceed the decoded image limit. Remove some photos or choose smaller images.");
                    canvas = surface(width, height);
                    context(canvas).drawImage(bitmap, 0, 0, canvas.width, canvas.height);
                    const blob = await canvasBlob(canvas, "png");
                    check(controller.signal);
                    const image: LocalImage = { id: crypto.randomUUID(), name: file.name.slice(0, 180), canvas, url: URL.createObjectURL(blob), bytes: file.size };
                    if (replace) {
                        if (held.trash)
                            dispose(held.trash);
                        held.trash = held.owned[0] ?? null;
                        held.owned.slice(1).forEach(dispose);
                        held.owned = [];
                        setRemoved(held.trash);
                    }
                    held.owned = [...held.owned, image];
                    canvas = undefined;
                    setImages(held.owned);
                }
                finally {
                    bitmap.close();
                    if (canvas)
                        canvas.width = canvas.height = 1;
                }
            }
        }
        catch (error) {
            if (!controller.signal.aborted)
                setError(reason(error));
        }
        finally {
            if (job.current === controller)
                job.current = null;
            if (!controller.signal.aborted)
                setOpening(false);
        }
    }
    function remove(id?: string) {
        if (job.current)
            return;
        if (held.trash)
            dispose(held.trash);
        const removedImages = held.owned.filter(image => id === undefined || image.id === id);
        held.trash = removedImages[0] ?? null;
        removedImages.slice(1).forEach(dispose);
        setRemoved(held.trash);
        held.owned = held.owned.filter(image => !removedImages.includes(image));
        setImages(held.owned);
    }
    function restore() {
        if (!held.trash || job.current)
            return;
        if (limit === 1) {
            const previous = held.trash;
            held.trash = held.owned[0] ?? null;
            held.owned = [previous];
            setRemoved(held.trash);
        }
        else {
            if (held.owned.length >= limit)
                return;
            held.owned = [...held.owned, held.trash];
            held.trash = null;
            setRemoved(null);
        }
        setImages(held.owned);
    }
    return { images, opening, error, setError, add, remove, restore, removed, snapshot: () => held.owned };
}
export function Group({ title, children }: {
    title: string;
    children: ReactNode;
}) {
    return <Section title={title}><Card><Rows label={title}>{children}</Rows></Card></Section>;
}
export function Choice<T extends string>({ label, value, options, onChange }: {
    label: string;
    value: T;
    options: readonly T[];
    onChange: (value: T) => void;
}) {
    const [anchor, setAnchor] = useState<DOMRect | null>(null), root = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!anchor)
            return;
        const observer = new MutationObserver(() => {
            if (root.current?.closest("fieldset:disabled"))
                setAnchor(null);
        });
        const fieldset = root.current?.closest("fieldset");
        if (fieldset)
            observer.observe(fieldset, { attributes: true, attributeFilter: ["disabled"] });
        return () => observer.disconnect();
    }, [anchor]);
    return <div className="li-choice" ref={root}><Row label={label} value={value} chevron onClick={() => {
            if (!root.current?.closest("fieldset:disabled"))
                setAnchor(root.current?.getBoundingClientRect() ?? null);
        }}/>{anchor && <Pop anchor={anchor} label={label} onClose={() => setAnchor(null)}><Rows label={label}>{options.map(option => <Row key={option} label={option} check={option === value} onClick={() => {
                    if (!root.current?.closest("fieldset:disabled"))
                        onChange(option);
                    setAnchor(null);
                }}/>)}</Rows></Pop>}</div>;
}
export function Range({ label, value, min, max, step = 1, onChange }: {
    label: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    onChange: (value: number) => void;
}) {
    return <Slider label={label} value={value} min={min} max={max} step={step} onChange={onChange}/>;
}
export function NumberRow({ label, value, min, max, step = 1, onChange }: {
    label: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    onChange: (value: number) => void;
}) {
    const [draft, setDraft] = useState(String(value)), focused = useRef(false);
    useEffect(() => {
        if (!focused.current)
            setDraft(String(value));
    }, [value]);
    const commit = () => { const n = draft.trim() ? Number(draft) : value; const next = Number.isFinite(n) ? clamp(n, min, max) : value; setDraft(String(next)); onChange(next); };
    return <label className="li-field"><span>{label}</span><input type="number" inputMode="decimal" min={min} max={max} step={step} value={draft} onFocus={() => { focused.current = true; }} onBlur={event => {
            focused.current = false;
            if (event.currentTarget.matches(":disabled"))
                setDraft(String(value));
            else
                commit();
        }} onKeyDown={event => {
            if (event.key === "Enter") {
                event.preventDefault();
                commit();
            }
        }} onChange={event => {
            setDraft(event.target.value);
            const n = event.target.valueAsNumber;
            if (Number.isFinite(n) && n >= min && n <= max)
                onChange(n);
        }}/></label>;
}
export function Colour({ label, value, onChange }: {
    label: string;
    value: string;
    onChange: (value: string) => void;
}) {
    return <ColorRow label={label} value={value} onChange={onChange}/>;
}
export type Placement = {
    x: number;
    y: number;
    zoom: number;
};
export const CENTER: Placement = { x: 0, y: 0, zoom: 1 };
export function cover(ctx: CanvasRenderingContext2D, image: HTMLCanvasElement, width: number, height: number, placement: Placement) {
    const scale = Math.max(width / image.width, height / image.height) * placement.zoom, w = image.width * scale, h = image.height * scale;
    ctx.drawImage(image, -(w - width) * (1 - placement.x) / 2, -(h - height) * (1 - placement.y) / 2, w, h);
}
export async function imageBlob(canvas: HTMLCanvasElement, format: "JPG" | "PNG") { return canvasBlob(canvas, format === "JPG" ? "jpeg" : "png", 94); }
