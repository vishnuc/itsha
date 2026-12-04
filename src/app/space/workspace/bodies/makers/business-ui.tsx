"use client";
import { useEffect, useState } from "react";
import { printDocument, type MakerDocument } from "./kit.tsx";
import { SkIcon, SK } from "../studio/Studio.tsx";
import { EditorNotice } from "../EditorNotice.tsx";
import "./business.css";
export function BusinessReview({ issues }: {
    issues: string[];
}) {
    if (!issues.length)
        return null;
    return <EditorNotice><aside className="business-review" aria-label="Document review"><SkIcon d={SK.info}/><div><strong>Before sharing</strong><ul>{issues.map(issue => <li key={issue}>{issue}</li>)}</ul></div></aside></EditorNotice>;
}
export async function prepareBusinessLogo(file: File): Promise<string> {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type))
        throw new Error("Choose a PNG, JPEG or WebP logo.");
    if (file.size > 12 * 1024 * 1024)
        throw new Error("Choose a logo smaller than 12 MB.");
    const url = URL.createObjectURL(file);
    try {
        const image = new Image();
        image.src = url;
        await image.decode();
        if (!image.naturalWidth || !image.naturalHeight)
            throw new Error("The logo could not be read.");
        const canvas = document.createElement("canvas"), context = canvas.getContext("2d");
        if (!context)
            throw new Error("Logo resizing is unavailable here.");
        for (const size of [256, 192, 128, 96, 64, 48, 32]) {
            const scale = Math.min(1, size / Math.max(image.naturalWidth, image.naturalHeight));
            canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
            context.clearRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            for (const [format, quality] of [["image/png", 1], ["image/webp", .85], ["image/webp", .65]] as const) {
                const data = canvas.toDataURL(format, quality);
                if (data.length <= 8000)
                    return data;
            }
        }
        throw new Error("This logo has too much detail to save. Choose a simpler image.");
    }
    finally {
        URL.revokeObjectURL(url);
    }
}
export function useBusinessPreview<T>(value: T): T {
    const [preview, setPreview] = useState(value);
    useEffect(() => { const timer = window.setTimeout(() => setPreview(value), 220); return () => window.clearTimeout(timer); }, [value]);
    return preview;
}
export async function printBusinessDocument(paper: MakerDocument): Promise<void> {
    const parsed = new DOMParser().parseFromString(paper.html, "text/html");
    await Promise.all(Array.from(parsed.images, img => new Promise<void>((resolve, reject) => {
        const image = new Image(), done = (error?: Error) => { window.clearTimeout(timer); image.onload = null; image.onerror = null; error ? reject(error) : resolve(); };
        const timer = window.setTimeout(() => done(new Error("The logo is taking too long to load. Check its link or remove it before printing.")), 8000);
        image.referrerPolicy = "no-referrer";
        image.onload = () => done();
        image.onerror = () => done(new Error("The logo could not load. Check its link or remove it before printing."));
        image.src = img.src;
    })));
    await printDocument(paper);
}
