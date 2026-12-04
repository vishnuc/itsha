"use client";
import { useEffect, useRef, useState } from "react";
import type { Asset, Assets } from "./engine.ts";
async function filmstrip(asset: Asset, signal: AbortSignal) {
    const urls: string[] = [];
    const m = await import("mediabunny");
    if (signal.aborted)
        return urls;
    const input = new m.Input({ source: new m.BlobSource(asset.file), formats: m.ALL_FORMATS });
    const abort = () => {
        if (!input.disposed)
            input.dispose();
    };
    signal.addEventListener("abort", abort, { once: true });
    try {
        const track = await input.getPrimaryVideoTrack();
        if (!track || signal.aborted)
            return urls;
        const sink = new m.CanvasSink(track, { width: 144, height: 82, fit: "cover", poolSize: 1 });
        const span = Math.max(0, Math.min(asset.duration, asset.videoEnd - asset.origin));
        for (let i = 0; i < 7; i++) {
            if (signal.aborted)
                throw new Error("Cancelled");
            const frame = await sink.getCanvas(asset.origin + span * (i + .5) / 7);
            if (!frame)
                continue;
            const canvas = frame.canvas;
            const blob = "convertToBlob" in canvas ? await canvas.convertToBlob({ type: "image/jpeg", quality: .65 }) : await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", .65));
            if (signal.aborted)
                throw new Error("Cancelled");
            if (blob)
                urls.push(URL.createObjectURL(blob));
            await new Promise<void>(resolve => setTimeout(resolve, 0));
        }
        return urls;
    }
    catch {
        urls.forEach(url => URL.revokeObjectURL(url));
        return [];
    }
    finally {
        signal.removeEventListener("abort", abort);
        abort();
    }
}
export function useThumbnails(assets: Assets, enabled: boolean) {
    const cache = useRef(new Map<File, string[]>()), [images, setImages] = useState(new Map<File, string[]>());
    const [visible, setVisible] = useState(true);
    useEffect(() => {
        const update = () => setVisible(!document.hidden);
        update();
        document.addEventListener("visibilitychange", update);
        return () => document.removeEventListener("visibilitychange", update);
    }, []);
    useEffect(() => {
        const retained = new Set([...assets.values()].map(asset => asset.file));
        let pruned = false;
        for (const [file, urls] of cache.current)
            if (!retained.has(file)) {
                urls.forEach(url => URL.revokeObjectURL(url));
                cache.current.delete(file);
                pruned = true;
            }
        if (pruned)
            setImages(new Map(cache.current));
        if (!enabled || !visible)
            return;
        const controller = new AbortController();
        void (async () => {
            for (const asset of assets.values()) {
                if (controller.signal.aborted)
                    return;
                if (asset.kind !== "video" || cache.current.has(asset.file))
                    continue;
                const urls = await filmstrip(asset, controller.signal).catch(() => []);
                if (controller.signal.aborted) {
                    urls.forEach(url => URL.revokeObjectURL(url));
                    return;
                }
                cache.current.set(asset.file, urls);
                setImages(new Map(cache.current));
            }
        })();
        return () => controller.abort();
    }, [assets, enabled, visible]);
    useEffect(() => () => {
        for (const urls of cache.current.values())
            urls.forEach(url => URL.revokeObjectURL(url));
        cache.current.clear();
    }, []);
    return images;
}
