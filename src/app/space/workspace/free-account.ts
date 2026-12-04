import config from "../../../local/adapters/unit_cd9adae733bcf7e7.ts";
import { isFreeWidget } from "../../../lib/free-tier.ts";
import { MAKERS, LEGACY_KEYS } from "./tools.ts";
import { LOCAL_UTILITIES } from "./local-utilities.ts";
export { isFreeWidget };
export const FREE_TIER = config.freeTier;
export { widgetKeysOf } from "../../../lib/free-tier.ts";
export function freeAccount() {
    const value = (config as unknown as {
        freeAccount?: {
            ownedWorkspaces?: number;
            appsMax?: number;
            itemsPerToolMax?: number;
            kinds?: readonly string[];
            uncountedKinds?: readonly string[];
        };
    }).freeAccount;
    return { ownedWorkspaces: value?.ownedWorkspaces ?? 1, appsMax: value?.appsMax ?? 6, itemsPerToolMax: value?.itemsPerToolMax ?? 100, kinds: value?.kinds, uncountedKinds: value?.uncountedKinds };
}
const FREE_KINDS = new Set(["todo", "reminder", "planner", "tracker", "note", "timer", "workout", "flowchart", "drawing", "youtube", "text"]);
export const freeAccountWidget = (key: string) => {
    const base = key.split(":")[0];
    if (["affirmations", "local_4e904c2bdd61", "musicplayer"].includes(base))
        return false;
    if (base === "embed")
        return key.includes("web") || key.includes("url") || key.includes("youtube");
    if ((freeAccount().kinds ?? [...FREE_KINDS]).includes(LEGACY_KEYS[base]?.kind))
        return true;
    return ["ready:webpage", "webpage", "flowchart", "drawing", "ready:youtube", "ready:text", "focusmusic", "nav", "universal", "local_31e06f7d89fe"].includes(key)
        || base === "nav" || MAKERS.some(m => m.free && (key === `ready:${m.kind}` || base === m.base))
        || LOCAL_UTILITIES.some(u => u.free && u.key === base);
};
export const countedFreeApp = (key: string) => !["local_31e06f7d89fe", "nav", "timer", "universal", "focusmusic", "youtube", "youtubes", "webpage", "embed"].includes(key.split(":")[0])
    && !["ready:youtube", "ready:webpage"].includes(key) && !LOCAL_UTILITIES.some(u => u.free && u.key === key.split(":")[0]);
