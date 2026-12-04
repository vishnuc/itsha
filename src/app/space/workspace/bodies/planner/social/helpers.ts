"use client";
import type { Item } from "../../../items.ts";
import { listImageURL, storedListImage } from "../../../list-images.ts";
import { isVideoMedia, type Local_0e42875736f9, type Local_5f6be95edb3d } from "../../../social-content.ts";
import { dayKeyOf, extractHm, fromYmd, isAnytime, toDueAt } from "../core/dates.ts";
export type RemindPreset = "off" | "at" | "15m" | "1h" | "1d" | "custom";
export const REMIND_OPTIONS: readonly {
    id: RemindPreset;
    label: string;
}[] = [
    { id: "off", label: "Off" },
    { id: "at", label: "At post time" },
    { id: "15m", label: "15 min before" },
    { id: "1h", label: "1 hour before" },
    { id: "1d", label: "1 day before" },
    { id: "custom", label: "Custom" }
];
export function postPlatforms(item: Item): Local_5f6be95edb3d[] {
    const list = item.local_3e860f41a5ea?.platforms;
    return list?.length ? [...list] : ["general"];
}
export function supportsPlatformTitle(p: Local_5f6be95edb3d): boolean {
    return p === "youtube" || p === "pinterest";
}
export function resolvedCaption(item: Item, platform: Local_5f6be95edb3d): {
    text: string;
    inherited: boolean;
} {
    const own = item.local_3e860f41a5ea?.posts?.[platform]?.caption ?? "";
    if (own)
        return { text: own, inherited: false };
    if (platform !== "general") {
        const general = item.local_3e860f41a5ea?.posts?.general?.caption ?? "";
        if (general)
            return { text: general, inherited: true };
    }
    if (!item.local_3e860f41a5ea?.posts && item.notes)
        return { text: item.notes, inherited: false };
    return { text: "", inherited: false };
}
export function allNetworksPosted(local_3e860f41a5ea: Local_0e42875736f9 | undefined): boolean {
    const platforms = local_3e860f41a5ea?.platforms;
    if (!platforms?.length)
        return false;
    return platforms.every((p) => !!local_3e860f41a5ea?.posts?.[p]?.postedAt);
}
export function plannerMediaSrc(url: string, toolId: string | null): string {
    const saved = storedListImage(url);
    if (saved && toolId)
        return listImageURL({ ...saved, kind: "planner", tool: toolId });
    return url;
}
export function postBaseTime(dueAt: number | null | undefined, day?: string, hm?: string): number | null {
    if (day) {
        const d = fromYmd(day);
        if (!d)
            return null;
        if (hm)
            return toDueAt(day, hm);
        d.setHours(9, 0, 0, 0);
        return Math.floor(d.getTime() / 1000);
    }
    if (!dueAt)
        return null;
    if (!isAnytime(dueAt))
        return dueAt;
    const key = dayKeyOf(dueAt);
    const d = fromYmd(key);
    if (!d)
        return dueAt;
    d.setHours(9, 0, 0, 0);
    return Math.floor(d.getTime() / 1000);
}
export function computeReminderAt(preset: RemindPreset, baseAt: number | null, customDay: string, customHm: string): number | null {
    if (preset === "off")
        return null;
    if (preset === "custom") {
        if (!customDay)
            return null;
        return toDueAt(customDay, customHm || "09:00");
    }
    if (!baseAt)
        return null;
    if (preset === "at")
        return baseAt;
    if (preset === "15m")
        return baseAt - 15 * 60;
    if (preset === "1h")
        return baseAt - 60 * 60;
    if (preset === "1d")
        return baseAt - 86400;
    return null;
}
export function detectRemindPreset(remindAt: number | undefined, baseAt: number | null): RemindPreset {
    if (!remindAt)
        return "off";
    if (baseAt) {
        const diff = baseAt - remindAt;
        if (Math.abs(diff) <= 60)
            return "at";
        if (Math.abs(diff - 900) <= 60)
            return "15m";
        if (Math.abs(diff - 3600) <= 60)
            return "1h";
        if (Math.abs(diff - 86400) <= 60)
            return "1d";
    }
    return "custom";
}
export function stageDotColor(stage: string, sections: readonly string[]): string | undefined {
    const idx = sections.indexOf(stage);
    if (idx < 0 || sections.length < 2)
        return undefined;
    if (idx === sections.length - 1)
        return "color-mix(in srgb, var(--ws-success, #15803d) 75%, var(--ws-text))";
    if (idx === sections.length - 2)
        return "var(--ws-primary)";
    if (idx === 1)
        return "color-mix(in srgb, var(--ws-primary) 45%, var(--ws-muted))";
    return "var(--ws-faint)";
}
export async function downloadMediaFiles(urls: readonly string[], title: string, toolId: string | null): Promise<void> {
    const safeBase = title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "post-media";
    for (let i = 0; i < urls.length; i++) {
        const src = plannerMediaSrc(urls[i], toolId);
        const ext = isVideoMedia(urls[i]) ? "mp4" : "png";
        const filename = urls.length > 1 ? `${safeBase}-${i + 1}.${ext}` : `${safeBase}.${ext}`;
        try {
            const res = await fetch(src);
            if (!res.ok)
                throw new Error("fetch");
            const blob = await res.blob();
            const mimeExt = blob.type.split("/")[1]?.replace("jpeg", "jpg").replace("quicktime", "mov") || ext;
            const objUrl = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = objUrl;
            a.download = urls.length > 1 ? `${safeBase}-${i + 1}.${mimeExt}` : `${safeBase}.${mimeExt}`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.setTimeout(() => URL.revokeObjectURL(objUrl), 4000);
        }
        catch {
            const a = document.createElement("a");
            a.href = src;
            a.download = filename;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            document.body.appendChild(a);
            a.click();
            a.remove();
        }
    }
}
export function remindParts(remindAt: number | undefined, fallbackDay: string): {
    day: string;
    hm: string;
} {
    if (!remindAt)
        return { day: fallbackDay, hm: "09:00" };
    return {
        day: dayKeyOf(remindAt) || fallbackDay,
        hm: extractHm(remindAt) || "09:00",
    };
}
