"use client";
import { withSharedDateStyles } from "./shared-style-loaders.ts";
type FamilyModule = typeof import("./FamilyHome.tsx");
let ready: FamilyModule | undefined;
let flight: Promise<FamilyModule> | undefined;
export const readyFamilyHome = () => ready;
export function loadFamilyHome(): Promise<FamilyModule> {
    if (ready)
        return Promise.resolve(ready);
    return flight ??= withSharedDateStyles(() => import("./FamilyHome.tsx"))
        .then(module => { ready = module; return module; })
        .finally(() => { flight = undefined; });
}
export const warmFamilyHome = () => { void loadFamilyHome().catch(() => { }); };
