"use client";
import { widgetAccess, type SpaceAccess, type SpaceMember, type ShareMode } from "../../../local/adapters/unit_463180917e0dd516.ts";
import { bumpBoard } from "./board-signal.ts";
import { useSyncExternalStore } from "react";
import type { Person } from "../../../local/adapters/unit_1eb362863e79a2c8.ts";
import { isViewOnly } from "./view-only.ts";
export type SpaceAccessInfo = {
    spaceId: string;
    ownerId: string;
    owner: Person | null;
    access: SpaceAccess;
    members: SpaceMember[];
};
let current: SpaceAccessInfo = { spaceId: "", ownerId: "", owner: null, access: "owner", members: [] };
let shape = "";
let accessVersion = 0;
const accessListeners = new Set<() => void>();
export function setSpaceAccess(info: SpaceAccessInfo) {
    current = info;
    const next = `${info.spaceId}|${info.access}|${info.members.map((m) => `${m.id}:${m.access}:${m.name}`).join(",")}`;
    if (next !== shape) {
        shape = next;
        bumpBoard();
        accessVersion++;
        queueMicrotask(() => {
            for (const fn of accessListeners)
                fn();
        });
    }
}
export function useIsBoardOwner(): boolean {
    useSyncExternalStore(subscribeAccess, () => accessVersion, () => 0);
    return current.access === "owner" && !isViewOnly();
}
export function useOwnBoard(): boolean {
    useSyncExternalStore(subscribeAccess, () => accessVersion, () => 0);
    return current.access === "owner";
}
function subscribeAccess(fn: () => void) { accessListeners.add(fn); return () => { accessListeners.delete(fn); }; }
export const spaceAccess = (): SpaceAccessInfo => current;
export const isSharedSpace = (): boolean => current.access !== "owner" || current.members.length > 0;
export const canEditWidget = (share: ShareMode | undefined): boolean => !isViewOnly() && widgetAccess(current.access, share ?? "shared") === "edit";
export function peopleOn(): Person[] {
    return current.owner ? [current.owner, ...current.members] : [...current.members];
}
export function whoIs(id: string | null | undefined): {
    initial: string;
    name: string;
} | null {
    if (!id)
        return null;
    const p = peopleOn().find((x) => x.id === id);
    if (!p)
        return null;
    const name = p.name || (p.username ? `@${p.username}` : "Someone");
    return { initial: name.replace(/^@/, "").slice(0, 1).toUpperCase(), name };
}
