import { realtimeShouldPoll, subscribeRealtime, subscribeRealtimeStatus } from "../../../local/adapters/unit_d91ca45af96f51d0.ts";
import { watchVisibleSurface } from "./visible-work.ts";
import { isPublicView } from "./public/public-mode.ts";
import { CONNECTION_RESTORED, connectionOffline } from "./connection-status.ts";
import { requestAccount } from "./request-backoff.ts";
const TAB_ID = Math.random().toString(36).slice(2) + Date.now().toString(36);
const CHANNEL = "itsha_lists_v1";
type Nudge = {
    src: string;
    key: string;
};
export const listKey = (kind: string, instance: string | null | undefined) => `${kind}:${instance ?? ""}`;
export const listKindKey = (kind: string) => `${kind}:*`;
const kindOf = (key: string) => key.slice(0, key.indexOf(":"));
const aliases = new Map<string, string>();
let aliasOwner = "";
const checkAliasOwner = () => {
    const owner = requestAccount();
    if (owner !== aliasOwner) {
        aliases.clear();
        aliasOwner = owner;
    }
};
const canonical = (key: string) => { checkAliasOwner(); return aliases.get(key) ?? key; };
export function registerListAlias(kind: string, ref: string, id: string) {
    checkAliasOwner();
    if (ref === id || !/^t_[a-z0-9]+$/.test(id))
        return;
    const key = listKey(kind, ref);
    aliases.delete(key);
    aliases.set(key, listKey(kind, id));
    for (const old of aliases.keys()) {
        if (aliases.size <= 256)
            break;
        if (![...subs.values()].some(sub => sub.key === old))
            aliases.delete(old);
    }
}
const matches = (watching: string, sent: string) => canonical(sent) === canonical(watching) || sent === listKindKey(kindOf(watching));
let sharedPoll = false;
export const SHARED_EVERY = 60000;
export const PERSONAL_EVERY = 75000;
export function setSharedPolling(on: boolean) { sharedPoll = on; }
let seq = 0;
type Sub = {
    key: string;
    fn: () => void;
};
const subs = new Map<string, Sub>();
let channel: BroadcastChannel | null = null;
let wired = false;
function chan(): BroadcastChannel | null {
    if (typeof BroadcastChannel === "undefined")
        return null;
    if (!channel) {
        try {
            channel = new BroadcastChannel(CHANNEL);
        }
        catch {
            return null;
        }
    }
    if (!wired && channel) {
        wired = true;
        channel.addEventListener("message", (e: MessageEvent<Nudge>) => {
            const m = e.data;
            if (!m || m.src === TAB_ID)
                return;
            fanOut(m.key, null);
        });
    }
    return channel;
}
function fanOut(key: string, origin: string | null) {
    for (const [id, s] of subs) {
        if (id === origin)
            continue;
        if (matches(s.key, key)) {
            try {
                s.fn();
            }
            catch { }
        }
    }
}
export function notifyList(key: string, origin?: string | null): void {
    key = canonical(key);
    fanOut(key, origin ?? null);
    const c = chan();
    if (!c)
        return;
    try {
        c.postMessage({ src: TAB_ID, key } satisfies Nudge);
    }
    catch { }
}
export function subscribeList(key: string, onChange: () => void, tid?: string): {
    origin: string;
    off: () => void;
} {
    const origin = `s${++seq}`;
    if (isPublicView())
        return { origin, off: () => { } };
    chan();
    let onScreen = !tid;
    let last = Date.now(), needsRefresh = false, localRefresh = false, timer = 0, stopped = false, queued = false;
    const online = () => !connectionOffline();
    const schedule = () => {
        window.clearTimeout(timer);
        timer = 0;
        if (stopped || document.hidden || !onScreen || !online() || !realtimeShouldPoll())
            return;
        const delay = Math.max(0, (sharedPoll ? SHARED_EVERY : PERSONAL_EVERY) - (Date.now() - last));
        timer = window.setTimeout(() => {
            if (realtimeShouldPoll() && online() && onScreen)
                onWake();
            else
                schedule();
        }, delay);
    };
    const flush = () => {
        queued = false;
        if (stopped)
            return;
        if (needsRefresh && !document.hidden && onScreen && (localRefresh || online())) {
            needsRefresh = localRefresh = false;
            last = Date.now();
            onChange();
        }
        schedule();
    };
    const onWake = () => {
        needsRefresh = true;
        if (!queued) {
            queued = true;
            queueMicrotask(flush);
        }
    };
    subs.set(origin, { key, fn: () => { localRefresh = true; onWake(); } });
    const offRealtime = subscribeRealtime(topics => {
        if (topics.includes("*") || topics.includes("tools") || topics.includes("spaces"))
            onWake();
    });
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    window.addEventListener("online", onWake);
    window.addEventListener(CONNECTION_RESTORED, onWake);
    const offStatus = subscribeRealtimeStatus(schedule);
    const offScreen = tid ? watchVisibleSurface(`[data-tw-tid="${CSS.escape(tid)}"]`, next => {
        onScreen = next;
        if (next && (needsRefresh || realtimeShouldPoll() && Date.now() - last >= (sharedPoll ? SHARED_EVERY : PERSONAL_EVERY)))
            onWake();
        else
            schedule();
    }, false) : () => { };
    schedule();
    return {
        origin,
        off: () => {
            stopped = true;
            subs.delete(origin);
            offRealtime();
            document.removeEventListener("visibilitychange", onWake);
            window.removeEventListener("focus", onWake);
            window.removeEventListener("online", onWake);
            window.removeEventListener(CONNECTION_RESTORED, onWake);
            window.clearTimeout(timer);
            offScreen();
            offStatus();
        },
    };
}
