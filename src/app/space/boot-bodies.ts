"use client";
import type { Space } from "./workspace/spaces.ts";
import { warmOpening } from "./boot-early-bodies.ts";
import { rememberBootChunks } from "./workspace/prefetch.ts";
import { bootSnapshot } from "./boot-state.ts";
export function preloadSpaceBodies(space: Space, owner: string) {
    const mobile = document.documentElement.hasAttribute("data-space-phone"), started = performance.now();
    const boot = window.__itshaBootReads;
    void warmOpening(space, owner, () => window.__itshaBootReads === boot && bootSnapshot().phase === "loading")
        .then(() => rememberBootChunks(owner, space.id, space.rev, mobile, started));
}
