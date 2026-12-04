'use client';
import { useEffect, useRef, useState } from "react";
import type { HeroProps } from "./types.ts";
type Mark = {
    on: boolean;
    saved: boolean;
    read: object;
};
export const markKey = (day: string, tag: string | null) => JSON.stringify([day, tag]);
export function useHealthMarks(observed: ReadonlyMap<string, boolean>, save: HeroProps['onToggle'], read: object) {
    const [pending, setPending] = useState<ReadonlyMap<string, Mark>>(new Map());
    const current = useRef(pending);
    const change = (next: ReadonlyMap<string, Mark>) => { current.current = next; setPending(next); };
    useEffect(() => {
        const next = new Map(current.current);
        for (const [key, mark] of next)
            if (mark.saved && ((observed.get(key) ?? false) === mark.on || read !== mark.read))
                next.delete(key);
        if (next.size !== current.current.size)
            change(next);
    }, [observed, pending, read]);
    const isOn = (key: string) => pending.get(key)?.on ?? observed.get(key) ?? false;
    const toggle = (key: string, tag: string | null, daysAgo: number) => {
        if (!save || current.current.has(key))
            return;
        const was = observed.get(key) ?? false;
        change(new Map(current.current).set(key, { on: !was, saved: false, read }));
        const settle = (ok: boolean | void) => {
            const next = new Map(current.current);
            if (ok === false)
                next.delete(key);
            else
                next.set(key, { on: !was, saved: true, read });
            change(next);
        };
        void Promise.resolve().then<boolean | void>(() => save(tag, daysAgo, was)).then(settle, () => settle(false));
    };
    return { isOn, toggle, pending };
}
