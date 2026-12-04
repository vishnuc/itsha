"use client";
import type { ToolKind } from "./tools.ts";
export class DefaultNotSent extends Error {
}
const attempts = new Map<string, Promise<unknown>>();
export function automaticDefault<T>(account: string, kind: ToolKind, preset: string, resolve: (sent: () => void) => Promise<T>): Promise<T> {
    const key = JSON.stringify([account, kind, preset]);
    let flight = attempts.get(key);
    if (!flight) {
        flight = Promise.resolve().then(() => resolve(() => { }));
        attempts.set(key, flight);
        const forget = () => {
            if (attempts.get(key) === flight)
                attempts.delete(key);
        };
        void flight.then(forget, forget);
    }
    return flight as Promise<T>;
}
