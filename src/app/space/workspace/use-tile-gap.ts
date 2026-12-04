"use client";
import { useSyncExternalStore } from "react";
import { subscribeTileGap, tileGapSnapshot, TILE_GAP_DEFAULT } from "./appearance-gap.ts";
export function useTileGap(): number {
    const value = useSyncExternalStore(subscribeTileGap, tileGapSnapshot, () => `server|${TILE_GAP_DEFAULT}`);
    return Number(value.slice(value.lastIndexOf("|") + 1));
}
