"use client";
import { useLayoutEffect, useRef } from "react";
import { useMakerDoc, type MakerDocState } from "../kit.tsx";
export function useEditorDoc<T>(read: (raw: unknown) => T, notify: (message: string) => void) {
    const maker = useMakerDoc(read), latest = useRef(maker.doc);
    useLayoutEffect(() => { latest.current = maker.doc; }, [maker.doc]);
    const set: MakerDocState<T>["set"] = (value, wait) => maker.set(current => {
        const next = read(typeof value === "function" ? (value as (prev: T) => T)(current) : value);
        latest.current = next;
        return next;
    }, wait);
    const undo = (before: T) => {
        const expected = JSON.stringify(latest.current);
        return () => {
            if (JSON.stringify(latest.current) !== expected) {
                notify("Newer edits are kept. Restore a saved version if you need an earlier draft.");
                return;
            }
            set(before, 0);
        };
    };
    return { ...maker, set, undo };
}
