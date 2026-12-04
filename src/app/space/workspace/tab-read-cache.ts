"use client";
import { me, local_3a41ba3771cc } from "../../../local/adapters/unit_4be34e7efb0605ac.ts";
import { prepareLocalRead } from "../../../local/adapters/unit_065824c864489c5c.ts";
import { isPublicView } from "./public/public-mode.ts";
import { isGuest } from "../../../local/adapters/unit_ea991d43e61385a6.ts";
type Kind = "timer" | "tracker";
type Copy = {
    epoch: number;
    data: Record<string, unknown>;
    range?: string;
};
const copies = new Map<string, Copy>();
const key = (account: string, kind: Kind, ref: string) => JSON.stringify([account, kind, ref]);
export function shownToolCopy(kind: Kind, ref: string) {
    if (isGuest() || isPublicView())
        return null;
    const copy = copies.get(key(me(), kind, ref));
    return copy?.epoch === local_3a41ba3771cc() ? copy : null;
}
export function rememberToolCopy(kind: Kind, ref: string, data: Record<string, unknown>, range?: string) {
    if (!me() || isGuest() || isPublicView())
        return;
    const id = key(me(), kind, ref);
    copies.delete(id);
    if (JSON.stringify(data).length > 200000)
        return;
    copies.set(id, { epoch: local_3a41ba3771cc(), data, range });
    while (copies.size > 12)
        copies.delete(copies.keys().next().value!);
}
export async function warmToolCopy(account: string, kind: Kind, id: string, ref: string) {
    if (!account || me() !== account || isGuest() || document.hidden || shownToolCopy(kind, ref))
        return;
    const epoch = local_3a41ba3771cc(), range = kind === "tracker" ? "30d" : undefined;
    try {
        const data = await prepareLocalRead(account, kind, id, range ? { range, insights: true, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone } : {});
        if (data && me() === account && local_3a41ba3771cc() === epoch && !document.hidden &&
            (kind === "tracker" ? Array.isArray(data.entries) : Array.isArray(data.sessions)))
            rememberToolCopy(kind, ref, data, range);
    }
    catch { }
}
