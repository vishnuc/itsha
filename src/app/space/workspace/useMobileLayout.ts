"use client";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { loadMobileGroups, saveMobileGroups, type MobileGroup } from "./mobile-layout-memory.ts";
import { reconcileMobileGroups } from "./mobile-layout-model.ts";
import type { FlatTab } from "./tree.ts";
export type MobileLayoutState = {
    groups: MobileGroup[];
    canUndo: boolean;
    saveFailed: boolean;
    onChange: (next: MobileGroup[], resetHistory?: boolean) => void;
    onUndo: () => void;
};
type StoredState = {
    raw: MobileGroup[];
    undo: MobileGroup[][];
    saveFailed: boolean;
};
export function useMobileLayout(tabs: FlatTab[], userId: string, spaceId: string): MobileLayoutState {
    const [state, setState] = useState<StoredState>(() => ({
        raw: loadMobileGroups(userId, spaceId) ?? [],
        undo: [],
        saveFailed: false,
    }));
    const latest = useRef(state);
    const groups = useMemo(() => reconcileMobileGroups(state.raw, tabs), [state.raw, tabs]);
    useLayoutEffect(() => {
        const previous = latest.current;
        const raw = previous.raw === state.raw ? groups : reconcileMobileGroups(previous.raw, tabs);
        if (raw === previous.raw)
            return;
        const updated = { ...previous, raw };
        latest.current = updated;
        setState(updated);
    }, [groups, state.raw, tabs]);
    const onChange = useCallback((next: MobileGroup[], resetHistory = false) => {
        const previous = latest.current;
        const raw = reconcileMobileGroups(next, tabs);
        const current = reconcileMobileGroups(previous.raw, tabs);
        const saved = saveMobileGroups(userId, spaceId, raw);
        const updated: StoredState = {
            raw,
            undo: resetHistory ? [] : [...previous.undo.slice(-29), current],
            saveFailed: !saved,
        };
        latest.current = updated;
        setState(updated);
    }, [tabs, userId, spaceId]);
    const onUndo = useCallback(() => {
        const previous = latest.current;
        if (!previous.undo.length)
            return;
        const raw = reconcileMobileGroups(previous.undo[previous.undo.length - 1], tabs);
        const saved = saveMobileGroups(userId, spaceId, raw);
        const updated: StoredState = { raw, undo: previous.undo.slice(0, -1), saveFailed: !saved };
        latest.current = updated;
        setState(updated);
    }, [tabs, userId, spaceId]);
    return { groups, canUndo: state.undo.length > 0, saveFailed: state.saveFailed, onChange, onUndo };
}
