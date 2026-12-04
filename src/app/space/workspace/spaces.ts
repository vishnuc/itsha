import { applyState, bindLegacy, bindSpace, cacheHoldsBoard, clearNamespace, currentNamespace, loadCompact, loadWidgets, restoreNamespace, saveWidgets, snapshotState, spaceNamespace, type SpaceState } from "./persist.ts";
export { clearNamespace, spaceNamespace } from "./persist.ts";
import { sanitizeState, sanitize, sanitizeFloat } from "./space-state.ts";
import { readSync, syncLock, writeSync, mergeSync, type StoredSync } from "./sync-store.ts";
import { rebaseResource } from "../../../local/adapters/unit_38c48e03b9b255e9.ts";
import { syncEnabled } from "../../../local/adapters/unit_065824c864489c5c.ts";
import { arrangementState } from "./widget-content.ts";
import type { WidgetStates } from "./widget-state.ts";
import { spaceMembersVersion, type SpaceAccess, type SpaceMember } from "../../../local/adapters/unit_463180917e0dd516.ts";
import type { Person } from "../../../local/adapters/unit_1eb362863e79a2c8.ts";
import { isViewOnly } from "./view-only.ts";
import type { GateReason } from "../../../local/adapters/unit_ea991d43e61385a6.ts";
import { publishSpacePreview, type SpacePreview } from "./space-preview.ts";
import { findByUid, flattenTabs, type LayoutNode, type Tab } from "./tree.ts";
import { floatTabs, regroupFloats, regroupTree } from "./floats.ts";
import type { WebLinkSummary } from "../../../local/adapters/unit_035c6a1d628ace41.ts";
export type Space = {
    id: string;
    name: string;
    position: number;
    rev: number;
    updatedAt: number;
    state: SpaceState;
    ownerId: string;
    owner: Person;
    access: SpaceAccess;
    members: SpaceMember[];
    tools?: {
        id: string;
        name: string;
        kind: string;
        preset: string;
    }[];
    webLink?: WebLinkSummary | null;
};
export type SpaceSummary = Omit<Space, "state" | "rev" | "tools">;
export const ownsSpace = (s: Pick<Space, "access">) => s.access === "owner";
export const WEB_LINK_CHANGED = "itsha-web-link-changed";
export type WebLinkChange = {
    userId: string;
    spaceId: string;
    name: string;
    webLink: WebLinkSummary | null;
};
export async function publishWebLink(change: WebLinkChange) {
    invalidateInventory();
    const stamp = (value: {
        space?: Space;
        spaces?: Space[];
    } | undefined) => {
        const row = (space: Space) => {
            if (space.id === change.spaceId) {
                space.name = change.name;
                space.webLink = change.webLink;
            }
        };
        if (value?.space)
            row(value.space);
        value?.spaces?.forEach(row);
    };
    try {
        for (const resource of [`http:/api/space/${change.spaceId}`, "http:/api/space"]) {
            await syncLock(change.userId, resource, async () => {
                const record = await readSync(change.userId, resource);
                if (!record)
                    return;
                stamp(record.confirmed);
                stamp(record.projected);
                for (const job of record.jobs)
                    stamp(job.after);
                await writeSync(record);
            });
        }
    }
    catch { }
    invalidateInventory();
    window.dispatchEvent(new CustomEvent<WebLinkChange>(WEB_LINK_CHANGED, { detail: change }));
}
const touchListeners = new Set<() => void>();
let touchNoticeQueued = false;
function notifySpaceTouch() {
    if (touchNoticeQueued || !touchListeners.size)
        return;
    touchNoticeQueued = true;
    queueMicrotask(() => {
        touchNoticeQueued = false;
        touchListeners.forEach(listener => {
            try {
                listener();
            }
            catch { }
        });
    });
}
export function subscribeSpaceTouch(listener: () => void) { touchListeners.add(listener); return () => { touchListeners.delete(listener); }; }
const ACTIVE_KEY = (userId: string) => `itsha_ws_${userId}_active`;
const META_KEY = (userId: string, spaceId: string) => `${spaceNamespace(userId, spaceId)}meta`;
const MIGRATED_KEY = "itsha_space_migrated_v2";
const LEGACY_LAYOUT_KEY = "itsha_space_layout_v1";
type Meta = {
    rev: number;
    dirty: boolean;
    sent?: string[];
};
const UNSURE_MAX = 16;
const capUnsure = (sent: string[]) => (sent.length <= UNSURE_MAX ? sent : [sent[0], ...sent.slice(1 - UNSURE_MAX)]);
function readMeta(userId: string, spaceId: string): Meta | null {
    try {
        const raw = localStorage.getItem(META_KEY(userId, spaceId));
        if (!raw)
            return null;
        const v = JSON.parse(raw);
        if (!v || typeof v.rev !== "number")
            return null;
        const sent = Array.isArray(v.sent) ? capUnsure((v.sent as unknown[]).filter((h): h is string => typeof h === "string")) : [];
        return { rev: v.rev, dirty: !!v.dirty, ...(sent.length ? { sent } : {}) };
    }
    catch {
        return null;
    }
}
function writeMeta(userId: string, spaceId: string, meta: Meta) {
    try {
        const { rev, dirty, sent } = meta;
        localStorage.setItem(META_KEY(userId, spaceId), JSON.stringify(sent?.length ? { rev, dirty, sent } : { rev, dirty }));
        return true;
    }
    catch {
        return false;
    }
}
function canonical(state: unknown, spaceId: string, ownerId: string): string {
    return JSON.stringify(arrangementState(sanitizeState(state), spaceId, ownerId));
}
function retainSplitWeights(previous: LayoutNode | null, next: LayoutNode | null): LayoutNode | null {
    if (!next || next.t === "w")
        return next;
    const kids = next.kids.map(child => retainSplitWeights(previous, child)!);
    const before = findByUid(previous, next.uid);
    let sizes = next.sizes;
    if (before?.t === "s") {
        const indices = kids.map(child => before.kids.findIndex(branch => !!findByUid(branch, child.uid)));
        if (indices.every(index => index >= 0)) {
            const weights = indices.map(index => before.sizes[index]);
            const total = weights.reduce((sum, weight) => sum + weight, 0);
            if (weights.every(weight => Number.isFinite(weight) && weight > 0) && total > 0) {
                sizes = indices.length === before.kids.length ? weights : weights.map(weight => weight * 100 / total);
            }
        }
    }
    return { ...next, kids, sizes };
}
function fingerprint(s: string): string {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i);
        h1 = Math.imul(h1 ^ c, 2654435761);
        h2 = Math.imul(h2 ^ c, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return `${s.length.toString(36)}.${(4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)}`;
}
export function hydrate(userId: string, spaces: Space[], directory: readonly {
    id: string;
}[] = spaces, deferEviction = false) {
    for (const s of spaces) {
        const meta = readMeta(userId, s.id);
        if (meta?.dirty && meta.sent && s.rev > meta.rev && meta.sent.includes(fingerprint(canonical(s.state, s.id, userId)))) {
            writeMeta(userId, s.id, { rev: s.rev, dirty: true });
            continue;
        }
        if (!meta || meta.rev !== s.rev)
            cacheSpace(userId, s);
    }
    if (!deferEviction || typeof requestAnimationFrame !== "function") {
        evictStale(userId, directory);
        return;
    }
    const generation = listGeneration, lastList = listedAt;
    requestAnimationFrame(() => setTimeout(() => {
        if (generation === listGeneration && lastList === listedAt && currentNamespace().startsWith(`itsha_ws_${userId}_`))
            evictStale(userId, directory);
    }, 0));
}
export function cacheSpace(userId: string, space: Space) {
    bindSpace(userId, space.id);
    applyState(space.state);
    writeMeta(userId, space.id, { rev: space.rev, dirty: false });
    publishSpacePreview(userId, space.id, space.state);
}
function evictStale(userId: string, spaces: readonly {
    id: string;
}[]) {
    try {
        const live = spaces.map((s) => spaceNamespace(userId, s.id));
        const mine = `itsha_ws_${userId}_`;
        const doomed: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (!key || !key.startsWith(mine) || key === ACTIVE_KEY(userId))
                continue;
            if (!live.some((ns) => key.startsWith(ns)))
                doomed.push(key);
        }
        for (const key of doomed)
            localStorage.removeItem(key);
    }
    catch { }
}
export function activeSpaceId(userId: string, spaces: readonly {
    id: string;
    access?: string;
    webLink?: WebLinkSummary | null;
}[]): string {
    if (typeof window !== "undefined") {
        const params = new URLSearchParams(location.search), id = params.get("space") ?? params.get("only"), slug = params.get("weblink");
        const linked = slug ? spaces.find(space => space.access === "owner" && space.webLink?.slug === slug) : null;
        if (linked)
            return linked.id;
        if (id && spaces.some(space => space.id === id))
            return id;
    }
    let stored: string | null = null;
    try {
        stored = localStorage.getItem(ACTIVE_KEY(userId));
    }
    catch { }
    if (stored && spaces.some((s) => s.id === stored))
        return stored;
    return spaces[0]?.id ?? "";
}
export function setActiveSpaceId(userId: string, id: string) {
    try {
        localStorage.setItem(ACTIVE_KEY(userId), id);
    }
    catch { }
}
export function cachedOwnedSpace(userId: string, summary: SpaceSummary): Space | null {
    if (summary.ownerId !== userId || summary.access !== "owner")
        return null;
    const restore = currentNamespace();
    try {
        const meta = readMeta(userId, summary.id);
        if (!meta || !Number.isSafeInteger(meta.rev) || meta.rev < 1)
            return null;
        const ns = spaceNamespace(userId, summary.id);
        const rawLayout = localStorage.getItem(ns + "layout_v1");
        const rawFloats = localStorage.getItem(ns + "floats_v1");
        const mode = localStorage.getItem(ns + "mode");
        if (rawLayout === null || rawFloats === null || (mode !== "tiled" && mode !== "floating"))
            return null;
        const layout = JSON.parse(rawLayout), floats = JSON.parse(rawFloats);
        if (layout !== null && !sanitize(layout))
            return null;
        if (floats !== null && (!Array.isArray(floats) || floats.some(f => !sanitizeFloat(f))))
            return null;
        bindSpace(userId, summary.id);
        return { ...summary, rev: meta.rev, state: sanitizeState(snapshotState()) };
    }
    catch {
        return null;
    }
    finally {
        restoreNamespace(restore);
    }
}
export function pendingLegacyState(userId: string, spaces: Space[]): SpaceState | null {
    try {
        if (localStorage.getItem(MIGRATED_KEY))
            return null;
        if (spaces.length !== 1 || spaces[0].rev !== 1)
            return null;
        if (localStorage.getItem(LEGACY_LAYOUT_KEY) === null)
            return null;
        const restore = currentNamespace();
        bindLegacy();
        const state = snapshotState();
        restoreNamespace(restore);
        return state;
    }
    catch {
        return null;
    }
}
export function completeMigration() {
    try {
        localStorage.setItem(MIGRATED_KEY, "1");
        clearNamespace("itsha_space_");
    }
    catch { }
}
const DEBOUNCE_MS = 900;
const REQUEST_TIMEOUT_MS = 15000;
type Adopt = (space: Space, inPlace?: boolean) => void;
type Board = (space: Space) => boolean;
type Metadata = (space: Space) => void;
type Listed = (spaces: Space[], goneId: string | null) => void;
type Conflict = (info: {
    spaceId: string;
    lost: boolean;
    reason?: "limit" | "layout_limit" | "storage";
    gateReason?: GateReason;
    retry?: () => void;
}) => void;
type Job = {
    uid: string;
    sid: string;
    body: string;
};
const CATCH_UP_FRESH_MS = 10000;
class SpaceSync {
    private local_fc382fc660ed = 0;
    private landing: Promise<void> = Promise.resolve();
    private local_0deaeadd3e0c: {
        base: SpaceState;
        synced: string;
    } | null = null;
    async local_893298a97364(userId: string) {
        if (userId !== this.userId)
            throw Error("Your account changed.");
        this.local_fc382fc660ed++;
        try {
            await this.landing;
        }
        catch (error) {
            this.local_fc382fc660ed--;
            throw error;
        }
        return () => {
            this.local_fc382fc660ed = Math.max(0, this.local_fc382fc660ed - 1);
            if (!this.local_fc382fc660ed && !this.local_0deaeadd3e0c && userId === this.userId)
                this.touch();
        };
    }
    async local_399ad10f2b81(userId: string, changes: {
        before?: Space;
        after: Space;
        own?: boolean;
    }[], current: () => boolean) {
        for (const change of changes) {
            const { after, before } = change, sid = after.id, resource = `http:/api/space/${sid}`;
            if (!current() || userId !== this.userId)
                throw Error("Your account changed.");
            await syncLock(userId, resource, async () => {
                if (!current())
                    throw Error("Your account changed.");
                const record = await readSync(userId, resource);
                if (!current() || record?.choice || record?.deleted)
                    return;
                if (record?.confirmed.space?.rev > after.rev)
                    return;
                const arrangement = (state: SpaceState) => arrangementState(sanitizeState(state), sid, userId);
                const baseRow = record?.confirmed.space ?? before ?? after;
                const base = { ...baseRow, state: arrangement(baseRow.state) };
                const restore = currentNamespace();
                let local: SpaceState | undefined;
                try {
                    bindSpace(userId, sid);
                    if (readMeta(userId, sid) && cacheHoldsBoard())
                        local = arrangement(snapshotState());
                }
                finally {
                    restoreNamespace(restore);
                }
                const own = change.own === true && !!before && after.rev === before.rev + 1 && base.rev <= before.rev;
                let board = mergeSync(base.state, local ?? base.state, (own ? before : after)!.state);
                if (!board.ok)
                    return;
                if (own)
                    board = mergeSync(before!.state, after.state, board.value, true);
                if (!board.ok)
                    return;
                const next: StoredSync = record ? structuredClone(record) : { account: userId, resource, confirmed: { space: base }, projected: { space: base }, jobs: [], rejected: [] };
                for (const value of [next.confirmed, next.projected, ...next.jobs.flatMap(job => [job.before, job.after])])
                    if (value?.space)
                        value.space.state = arrangement(value.space.state);
                if (own) {
                    if (!await rebaseResource(next, { space: before }))
                        return;
                    const apply = (value: {
                        space: Space;
                    }) => {
                        const state = mergeSync(before!.state, after.state, value.space.state, true);
                        return { ...value, space: { ...value.space, ...(before!.name !== after.name ? { name: after.name } : {}), state: state.ok ? state.value : value.space.state } };
                    };
                    for (const job of next.jobs) {
                        job.before = apply(job.before);
                        job.after = apply(job.after);
                    }
                }
                if (!await rebaseResource(next, { space: after }))
                    return;
                next.bases = { ...next.bases, [String(base.rev)]: { space: base }, ...(record?.projected.space ? { [String(record.projected.space.rev)]: record.projected } : {}) };
                for (const key of Object.keys(next.bases).slice(0, -32))
                    delete next.bases[key];
                if (!current())
                    throw Error("Your account changed.");
                await writeSync(next);
                if (!current())
                    return;
                const ns = currentNamespace();
                try {
                    bindSpace(userId, sid);
                    if (readMeta(userId, sid) && cacheHoldsBoard())
                        local = arrangement(snapshotState());
                }
                finally {
                    restoreNamespace(ns);
                }
                board = mergeSync(base.state, local ?? base.state, (own ? before : after)!.state);
                if (board.ok && own)
                    board = mergeSync(before!.state, after.state, board.value, true);
                if (!board.ok)
                    return;
                invalidateInventory();
                const projected = next.projected.space as Space;
                const displayed = { ...projected, state: sanitizeState(board.value) };
                if (sid === this.spaceId) {
                    if (this.paused)
                        this.local_0deaeadd3e0c = { base: local ?? base.state, synced: canonical(projected.state, sid, userId) };
                    this.take(displayed);
                    if (!this.paused) {
                        this.synced = canonical(projected.state, sid, userId);
                        this.touch();
                    }
                }
                else {
                    const ns = currentNamespace();
                    cacheSpace(userId, displayed);
                    restoreNamespace(ns);
                    writeMeta(userId, sid, { rev: projected.rev, dirty: canonical(displayed.state, sid, userId) !== canonical(projected.state, sid, userId) });
                    this.metadata?.(displayed);
                }
                window.dispatchEvent(new CustomEvent("itsha:sync-resource", { detail: { path: `/api/space/${sid}`, settled: !next.jobs.length, source: "local_31e06f7d89fe" } }));
            });
        }
    }
    private reconcileTimer: ReturnType<typeof setTimeout> | undefined;
    async reconcileOffline(path: string) {
        if (path !== `/api/space/${this.spaceId}`)
            return;
        {
            const owner = this.userId, sid = this.spaceId, record = await readSync(owner, `http:${path}`).catch(() => undefined);
            if (record?.deleted && record.confirmed?.localNew) {
                if (owner === this.userId && sid === this.spaceId)
                    void this.refresh(false);
                return;
            }
        }
        if (this.sending || this.timer || readMeta(this.userId, this.spaceId)?.dirty) {
            clearTimeout(this.reconcileTimer);
            this.reconcileTimer = setTimeout(() => void this.reconcileOffline(path), 250);
            return;
        }
        const owner = this.userId, sid = this.spaceId, record = await readSync(owner, `http:${path}`);
        if (owner !== this.userId || sid !== this.spaceId || !record || record.jobs.length || record.choice || !record.projected.space)
            return;
        this.take({ ...record.projected.space, state: sanitizeState(record.projected.space.state) });
    }
    private userId = "";
    private spaceId = "";
    private rev = 0;
    private synced = "";
    private timer: ReturnType<typeof setTimeout> | null = null;
    private sending: Job | null = null;
    private queued = new Map<string, Job>();
    private adopt: Adopt | null = null;
    private board: Board | null = null;
    private metadata: Metadata | null = null;
    private conflict: Conflict | null = null;
    private listed: Listed | null = null;
    private readOnly = false;
    private identity: Pick<Space, "ownerId" | "owner" | "access" | "members"> | null = null;
    private paused = false;
    private held: Space | null = null;
    private memberVersion = "";
    private lastRows: Space[] | null = null;
    private healing = false;
    private unhealable = "";
    private unsure = new Map<string, string[]>();
    onAdopt(cb: Adopt | null) {
        this.adopt = cb;
    }
    onBoard(cb: Board) {
        this.board = cb;
        return () => {
            if (this.board === cb)
                this.board = null;
        };
    }
    private baseline(state: SpaceState, spaceId: string) {
        return JSON.stringify(arrangementState({ ...state, compact: loadCompact(this.userId) }, spaceId, this.userId));
    }
    onMetadata(cb: Metadata | null) {
        this.metadata = cb;
    }
    async refreshWebLinkMetadata(spaceId: string) {
        const userId = this.userId;
        const data = await call<{
            space: Space;
        }>(`/api/space/${encodeURIComponent(spaceId)}?rev=-1`, { method: "GET", cache: "no-store", headers: { "X-Local-Fresh": "1" } });
        if (!data?.space || data.space.id !== spaceId || userId !== this.userId)
            return;
        const fresh = { ...data.space, state: sanitizeState(data.space.state) }, resource = `http:/api/space/${spaceId}`;
        try {
            const accepted = await syncLock(userId, resource, async () => {
                const record = await readSync(userId, resource), meta = readMeta(userId, spaceId);
                if (userId !== this.userId || meta?.dirty || record?.jobs.length || record?.choice || record?.deleted || (record?.projected.space?.rev ?? 0) > fresh.rev || meta && meta.rev > fresh.rev)
                    return false;
                if (spaceId === this.spaceId && (this.sending || this.timer))
                    return false;
                await writeSync({ ...record, account: userId, resource, confirmed: { space: fresh }, projected: { space: fresh }, jobs: [], rejected: record?.rejected ?? [], complete: true });
                return true;
            });
            if (!accepted || userId !== this.userId || readMeta(userId, spaceId)?.dirty)
                return;
            if (spaceId === this.spaceId) {
                if (!this.sending && !this.timer)
                    this.take(fresh);
            }
            else {
                const restore = currentNamespace();
                cacheSpace(userId, fresh);
                restoreNamespace(restore);
                this.metadata?.(fresh);
            }
        }
        catch { }
    }
    onConflict(cb: Conflict | null) {
        this.conflict = cb;
    }
    onList(cb: Listed | null) {
        this.listed = cb;
    }
    pause() {
        this.paused = true;
    }
    resume() {
        this.paused = false;
        const held = this.held;
        this.held = null;
        const local_31e06f7d89fe = this.local_0deaeadd3e0c;
        this.local_0deaeadd3e0c = null;
        if (held && local_31e06f7d89fe) {
            const merged = mergeSync(local_31e06f7d89fe.base, sanitizeState(snapshotState()), held.state, true);
            this.take({ ...held, state: merged.ok ? merged.value : held.state });
            this.synced = local_31e06f7d89fe.synced;
            this.touch();
        }
        else if (held)
            this.take(held);
    }
    private take(fresh: Space) {
        if (this.paused) {
            this.held = fresh;
            return;
        }
        const restore = currentNamespace();
        const next = this.baseline(fresh.state, fresh.id);
        const same = fresh.id === this.spaceId && next === this.synced && next === JSON.stringify(arrangementState(sanitizeState(snapshotState()), fresh.id, this.userId));
        const shown = fresh.id === this.spaceId && restore === spaceNamespace(this.userId, fresh.id) ? loadWidgets() : null;
        cacheSpace(this.userId, fresh);
        if (shown) {
            const all = loadWidgets();
            let kept = false;
            for (const [tid, was] of Object.entries(shown)) {
                const now = all[tid];
                if (!now || !was.contentRef)
                    continue;
                if (now.contentRef === was.contentRef && now.content === was.content && JSON.stringify(now.canvas) === JSON.stringify(was.canvas))
                    continue;
                const next = { ...now, contentRef: was.contentRef };
                if (was.canvas === undefined)
                    delete next.canvas;
                else
                    next.canvas = was.canvas;
                if (was.content === undefined)
                    delete next.content;
                else
                    next.content = was.content;
                all[tid] = next;
                kept = true;
            }
            if (kept)
                saveWidgets(all);
        }
        restoreNamespace(restore);
        this.settle(this.userId, fresh.id);
        if (fresh.id !== this.spaceId)
            return;
        this.rev = fresh.rev;
        this.synced = next;
        if (same) {
            this.metadata?.(fresh);
            return;
        }
        let inPlace = false;
        try {
            inPlace = this.board?.(fresh) === true;
        }
        catch {
            inPlace = false;
        }
        this.adopt?.(fresh, inPlace);
    }
    bind(userId: string, space: Space) {
        if (this.userId === userId && this.spaceId === space.id) {
            if (space.rev > this.rev)
                this.rev = space.rev;
            return;
        }
        this.flush();
        const meta = readMeta(userId, space.id);
        const base = (meta && !meta.dirty && meta.rev > space.rev ? cachedOwnedSpace(userId, space) : null) ?? space;
        this.userId = userId;
        this.spaceId = space.id;
        this.local_0deaeadd3e0c = null;
        this.rev = base.rev;
        this.unhealable = "";
        this.readOnly = isViewOnly() || (!!space.access && space.access !== "owner");
        this.identity = { ownerId: space.ownerId ?? userId, owner: space.owner ?? { id: userId, name: "", username: "" }, access: space.access ?? "owner", members: space.members ?? [] };
        this.memberVersion = spaceMembersVersion(space.members ?? []);
        this.synced = this.baseline(base.state, space.id);
        if (meta?.dirty && meta.rev === space.rev)
            this.synced = "";
    }
    markDirty() {
        this.synced = "";
    }
    release(spaceId: string) {
        if (this.spaceId !== spaceId)
            return;
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
        this.queued.delete(`${this.userId}/${spaceId}`);
        this.unsure.delete(`${this.userId}/${spaceId}`);
        this.spaceId = "";
        this.synced = "";
    }
    touch() {
        if (!this.spaceId || this.readOnly)
            return;
        notifySpaceTouch();
        const uid = this.userId, sid = this.spaceId;
        const now = JSON.stringify(arrangementState(snapshotState(), sid, uid));
        if (now === this.synced && !this.owes(uid, sid, now))
            return;
        const sent = this.unsureOf(uid, sid);
        writeMeta(uid, sid, { rev: this.rev, dirty: true, sent });
        if (this.timer)
            clearTimeout(this.timer);
        this.timer = setTimeout(() => this.push(false), DEBOUNCE_MS);
    }
    private owes(uid: string, sid: string, body: string): boolean {
        if (this.unsureOf(uid, sid).length)
            return true;
        return !!this.sending && this.sending.sid === sid && this.sending.body !== body;
    }
    private unsureOf(uid: string, sid: string): string[] {
        return this.unsure.get(`${uid}/${sid}`) ?? readMeta(uid, sid)?.sent ?? [];
    }
    private doubt(uid: string, sid: string, body: string) {
        let print: string;
        try {
            print = fingerprint(canonical(JSON.parse(body), sid, uid));
        }
        catch {
            return false;
        }
        const prev = this.unsureOf(uid, sid);
        const sent = prev.includes(print) ? prev : capUnsure([...prev, print]);
        this.unsure.set(`${uid}/${sid}`, sent);
        return writeMeta(uid, sid, { rev: this.revFor(uid, sid), dirty: true, sent });
    }
    private settle(uid: string, sid: string) {
        this.unsure.set(`${uid}/${sid}`, []);
    }
    private confirm(uid: string, sid: string, row: Space): boolean {
        if (row.rev <= this.revFor(uid, sid))
            return false;
        const winner = canonical(row.state, sid, uid);
        if (!this.unsureOf(uid, sid).includes(fingerprint(winner)))
            return false;
        this.settle(uid, sid);
        const live = uid === this.userId && sid === this.spaceId;
        if (live) {
            this.rev = row.rev;
            this.synced = winner;
        }
        const board = live ? canonical(snapshotState(), sid, uid) : "";
        writeMeta(uid, sid, { rev: row.rev, dirty: !live || board !== winner || !!this.timer });
        return true;
    }
    flush() {
        const hadTimer = !!this.timer;
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
        if (!hadTimer && !this.sending && this.spaceId && !this.readOnly && this.synced &&
            !readMeta(this.userId, this.spaceId)?.dirty && !this.unsureOf(this.userId, this.spaceId).length) {
            return;
        }
        void this.push(true);
    }
    async saved(timeoutMs = 10000): Promise<boolean> {
        const uid = this.userId, sid = this.spaceId;
        if (!sid || this.readOnly)
            return false;
        if (this.timer) {
            clearTimeout(this.timer);
            this.timer = null;
        }
        const deadline = Date.now() + timeoutMs;
        for (;;) {
            if (uid !== this.userId || sid !== this.spaceId)
                return false;
            const confirmed = () => JSON.stringify(arrangementState(snapshotState(), sid, uid)) === this.synced && !this.unsureOf(uid, sid).length;
            if (!this.sending && confirmed())
                return true;
            if (Date.now() > deadline)
                return false;
            if (this.sending)
                await new Promise((r) => setTimeout(r, 80));
            else {
                await this.push(false);
                if (!this.sending && !confirmed())
                    await new Promise((r) => setTimeout(r, 250));
            }
        }
    }
    async savedOnServer(timeoutMs = 10000): Promise<boolean> {
        const uid = this.userId, sid = this.spaceId, key = `http:/api/space/${sid}`, deadline = Date.now() + timeoutMs;
        const refusedAt = (record?: {
            rejected: {
                at?: number;
            }[];
        }) => record?.rejected.at(-1)?.at ?? 0;
        const before = refusedAt(await readSync(uid, key).catch(() => undefined));
        if (!(await this.saved(timeoutMs)))
            return false;
        for (;;) {
            if (uid !== this.userId || sid !== this.spaceId)
                return false;
            const record = await readSync(uid, key).catch(() => undefined);
            if (record?.choice || record?.deleted)
                return false;
            if (!record?.jobs.length && !record?.confirmed?.localNew)
                return refusedAt(record) <= before;
            if (Date.now() > deadline)
                return false;
            await new Promise((r) => setTimeout(r, 80));
        }
    }
    finishPanelTransfer(userId: string, source: Space, moved: Tab[], expectedWidgets: WidgetStates): boolean {
        if (!userId || userId !== this.userId || !this.spaceId || this.spaceId === source.id
            || this.readOnly || isViewOnly() || source.ownerId !== userId || source.access !== "owner"
            || !moved.length || currentNamespace() !== spaceNamespace(userId, this.spaceId))
            return false;
        const expected = new Map(moved.map(tab => [tab.tid, tab.w]));
        if (expected.size !== moved.length || moved.some(tab => !tab.tid || !tab.w))
            return false;
        const restore = currentNamespace();
        let job: Job | null = null;
        let preview: SpacePreview | null = null;
        try {
            const cached = cachedOwnedSpace(userId, source);
            if (!cached)
                return false;
            bindSpace(userId, source.id);
            if (!cacheHoldsBoard())
                return false;
            const meta = readMeta(userId, source.id);
            if (!meta || meta.rev !== cached.rev)
                return false;
            const state = cached.state;
            const tiled = flattenTabs(state.layout), floating = floatTabs(state.floats ?? []);
            const all = [...tiled, ...floating];
            if (moved.some(tab => !all.some(current => current.tid === tab.tid && current.w === tab.w))
                || all.some(tab => expected.has(tab.tid) && expected.get(tab.tid) !== tab.w))
                return false;
            if (moved.some(tab => JSON.stringify(state.widgets?.[tab.tid] ?? null)
                !== JSON.stringify(expectedWidgets[tab.tid] ?? null)))
                return false;
            const next: SpaceState = {
                ...state,
                layout: retainSplitWeights(state.layout, regroupTree(state.layout, tiled.filter(tab => !expected.has(tab.tid)))),
                floats: state.floats === null ? null : regroupFloats(state.floats, floating.filter(tab => !expected.has(tab.tid))),
                mobileOrder: state.mobileOrder.filter(tid => !expected.has(tid)),
            };
            const body = JSON.stringify(arrangementState(next, source.id, userId));
            const ns = spaceNamespace(userId, source.id);
            const writes: [
                string,
                string
            ][] = [
                [ns + "layout_v1", JSON.stringify(next.layout)],
                [ns + "floats_v1", JSON.stringify(next.floats)],
                [ns + "mobile_order", JSON.stringify(next.mobileOrder)]
            ];
            const before = [...writes.map(([key]) => [key, localStorage.getItem(key)] as const),
                [META_KEY(userId, source.id), localStorage.getItem(META_KEY(userId, source.id))] as const];
            try {
                for (const [key, value] of writes)
                    localStorage.setItem(key, value);
                if (writes.some(([key, value]) => localStorage.getItem(key) !== value))
                    throw new Error("Incomplete transfer cache");
                if (!writeMeta(userId, source.id, { rev: meta.rev, dirty: true, sent: this.unsureOf(userId, source.id) })) {
                    throw new Error("Transfer metadata could not be stored");
                }
            }
            catch {
                for (const [key, value] of before) {
                    try {
                        if (value === null)
                            localStorage.removeItem(key);
                        else
                            localStorage.setItem(key, value);
                    }
                    catch { }
                }
                return false;
            }
            job = { uid: userId, sid: source.id, body };
            preview = next;
        }
        catch {
            return false;
        }
        finally {
            restoreNamespace(restore);
        }
        if (!job)
            return false;
        if (preview)
            publishSpacePreview(userId, source.id, preview);
        if (this.sending)
            this.queued.set(`${userId}/${source.id}`, job);
        else
            void this.drain(job, false);
        return true;
    }
    remoteWrite(key: string) {
        if (!this.spaceId || key !== META_KEY(this.userId, this.spaceId))
            return;
        const meta = readMeta(this.userId, this.spaceId);
        if (!meta || meta.dirty || meta.rev <= this.rev)
            return;
        const restore = currentNamespace();
        bindSpace(this.userId, this.spaceId);
        const state = sanitizeState(snapshotState());
        restoreNamespace(restore);
        const who = this.identity ?? { ownerId: this.userId, owner: { id: this.userId, name: "", username: "" }, access: "owner" as const, members: [] };
        this.take({ id: this.spaceId, name: "", position: 0, rev: meta.rev, updatedAt: Date.now(), state, ...who });
    }
    async refresh(activeOnly = false) {
        const uid = this.userId, sid = this.spaceId;
        if (!sid)
            return;
        if (activeOnly) {
            if (this.sending || this.timer)
                return;
            const doubt = this.unsureOf(uid, sid).length > 0;
            if (readMeta(uid, sid)?.dirty && !doubt)
                return;
            const update = await apiRefreshSpace(sid, this.rev, this.memberVersion);
            if (!update)
                return;
            if (uid !== this.userId || sid !== this.spaceId)
                return;
            if (this.sending || this.timer)
                return;
            const doubtNow = this.unsureOf(uid, sid).length > 0;
            if (!doubtNow && readMeta(uid, sid)?.dirty)
                return;
            if (doubtNow && update.status !== "gone") {
                this.settleFrom(uid, sid, update.status === "ok" ? update.space : undefined);
                return;
            }
            if (update.status === "same")
                return;
            if (update.status === "ok") {
                const row = update.space;
                this.memberVersion = spaceMembersVersion(row.members ?? []);
                this.identity = { ownerId: row.ownerId, owner: row.owner, access: row.access, members: row.members };
                if (row.rev > this.rev)
                    this.take(row);
                else
                    this.metadata?.(row);
                return;
            }
        }
        const rows = await apiListSpacesNow() ?? await apiListSpaces();
        if (!rows)
            return;
        if (uid !== this.userId || sid !== this.spaceId)
            return;
        this.receiveList(uid, rows);
    }
    receiveList(userId: string, rows: Space[]) {
        if (userId !== this.userId || !this.spaceId)
            return;
        if (rows === this.lastRows)
            return;
        this.lastRows = rows;
        const sid = this.spaceId;
        this.listed?.(rows, null);
        if (!rows.some(r => r.id === sid))
            void this.confirmGone(userId, sid, rows);
        if (this.sending || this.timer)
            return;
        if (this.unsureOf(userId, sid).length) {
            this.settleFrom(userId, sid, rows.find(r => r.id === sid));
            return;
        }
        if (readMeta(userId, sid)?.dirty)
            return;
        const row = rows.find(r => r.id === sid);
        if (row)
            this.memberVersion = spaceMembersVersion(row.members ?? []);
        if (!row || row.rev <= this.rev)
            return;
        this.take({ ...row, state: sanitizeState(row.state) });
    }
    private async confirmGone(uid: string, sid: string, rows: Space[]) {
        const generation = listGeneration;
        const fresh = await apiListSpacesFresh();
        if (!fresh || fresh.some(r => r.id === sid))
            return;
        const still = () => uid === this.userId && sid === this.spaceId && rows === this.lastRows && generation === listGeneration;
        if (!still())
            return;
        const record = await readSync(uid, `http:/api/space/${sid}`).catch(() => undefined);
        if (record?.jobs.length || record?.choice || record?.confirmed?.localNew && !record.deleted || !still())
            return;
        this.listed?.(rows, sid);
    }
    cacheListed(userId: string, row: Space) {
        const meta = readMeta(userId, row.id);
        if (meta?.dirty && row.rev > meta.rev && this.unsureOf(userId, row.id).includes(fingerprint(canonical(row.state, row.id, userId)))) {
            this.settle(userId, row.id);
            writeMeta(userId, row.id, { rev: row.rev, dirty: true });
            return;
        }
        if (meta && (meta.dirty ? meta.rev >= row.rev : meta.rev > row.rev))
            return;
        const restore = currentNamespace();
        cacheSpace(userId, row);
        restoreNamespace(restore);
        this.settle(userId, row.id);
    }
    async catchUp() {
        const owner = this.userId, id = this.spaceId;
        const pending = listFlight;
        if (pending && pending.gen === listGeneration) {
            const rows = await pending.promise;
            if (owner !== this.userId || id !== this.spaceId)
                return;
            if (rows)
                this.receiveList(owner, rows);
        }
        return this.refresh(inventoryAge() < CATCH_UP_FRESH_MS);
    }
    private settleFrom(uid: string, sid: string, row: Space | undefined) {
        if (uid !== this.userId || sid !== this.spaceId)
            return;
        if (row)
            this.confirm(uid, sid, row);
        this.touch();
    }
    private heal(uid: string, sid: string) {
        if (this.healing || this.unhealable === sid)
            return;
        this.healing = true;
        void apiRefreshSpace(sid, -1, "").then((update) => {
            if (update?.status !== "ok" || uid !== this.userId || sid !== this.spaceId)
                return;
            this.take(update.space);
            if (!cacheHoldsBoard())
                this.unhealable = sid;
        }).finally(() => { this.healing = false; });
    }
    private revFor(uid: string, sid: string): number {
        if (uid === this.userId && sid === this.spaceId)
            return this.rev;
        return readMeta(uid, sid)?.rev ?? 0;
    }
    private async push(keepalive: boolean) {
        this.timer = null;
        if (this.local_fc382fc660ed || this.local_0deaeadd3e0c)
            return;
        const uid = this.userId;
        const sid = this.spaceId;
        if (!sid || this.readOnly)
            return;
        if (!cacheHoldsBoard()) {
            this.heal(uid, sid);
            return;
        }
        const body = JSON.stringify(arrangementState(snapshotState(), sid, uid));
        const owed = body !== this.synced || this.unsureOf(uid, sid).length > 0;
        if (this.sending) {
            const key = `${uid}/${sid}`;
            if (this.sending.uid === uid && this.sending.sid === sid) {
                if (this.sending.body !== body)
                    this.queued.set(key, { uid, sid, body });
                else
                    this.queued.delete(key);
            }
            else if (owed)
                this.queued.set(key, { uid, sid, body });
            else
                this.queued.delete(key);
            return;
        }
        if (!owed)
            return;
        this.landing = this.drain({ uid, sid, body }, keepalive);
        await this.landing;
    }
    private async drain(first: Job, keepalive: boolean) {
        try {
            let job: Job | null = first;
            let ka = keepalive;
            while (job) {
                this.sending = job;
                await this.send(job, ka);
                const next = this.queued.entries().next().value;
                job = next?.[1] ?? null;
                if (next)
                    this.queued.delete(next[0]);
                ka = false;
            }
        }
        finally {
            this.sending = null;
        }
    }
    private retryStorage(uid: string, sid: string) {
        if (uid !== this.userId)
            return;
        const restore = currentNamespace();
        let job: Job;
        try {
            bindSpace(uid, sid);
            if (!cacheHoldsBoard())
                return;
            job = { uid, sid, body: JSON.stringify(arrangementState(snapshotState(), sid, uid)) };
        }
        finally {
            restoreNamespace(restore);
        }
        if (this.sending)
            this.queued.set(`${uid}/${sid}`, job);
        else
            void this.drain(job, false);
    }
    private async send(job: Job, keepalive: boolean) {
        const { uid, sid, body } = job;
        if (uid !== this.userId)
            return;
        const rev = this.revFor(uid, sid);
        const live = () => uid === this.userId && sid === this.spaceId;
        const earlierDoubt = this.unsureOf(uid, sid);
        if (!this.doubt(uid, sid, body)) {
            this.unsure.set(`${uid}/${sid}`, earlierDoubt);
            this.conflict?.({ spaceId: sid, lost: false, reason: "storage", retry: () => this.retryStorage(uid, sid) });
            return;
        }
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
        try {
            const res = await fetch(`/api/space/${encodeURIComponent(sid)}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: `{"rev":${rev},"state":${body}}`,
                keepalive: keepalive && new TextEncoder().encode(body).length < 60000,
                signal: controller.signal,
            });
            if (process.env.NODE_ENV !== "production" && res.ok) {
                const w = window as unknown as {
                    __itshaDropSpaceSaveReply?: number | boolean;
                };
                if (w.__itshaDropSpaceSaveReply) {
                    w.__itshaDropSpaceSaveReply = Number(w.__itshaDropSpaceSaveReply) - 1;
                    console.info(`[space] dev fault: dropped the reply of a committed save (${sid})`);
                    throw new Error("dev fault: reply dropped");
                }
            }
            if (res.ok) {
                const data = (await res.json()) as {
                    rev: number;
                };
                if (!Number.isSafeInteger(data.rev) || data.rev <= rev)
                    throw new Error("Invalid save receipt");
                const restore = currentNamespace();
                let dirty = true;
                try {
                    bindSpace(uid, sid);
                    dirty = !cacheHoldsBoard() || canonical(snapshotState(), sid, uid) !== canonical(JSON.parse(body), sid, uid);
                }
                finally {
                    restoreNamespace(restore);
                }
                writeMeta(uid, sid, { rev: data.rev, dirty });
                this.settle(uid, sid);
                if (live()) {
                    this.rev = data.rev;
                    this.synced = body;
                }
                return;
            }
            if (res.status === 409) {
                const data = (await res.json()) as {
                    space?: Space;
                    error?: string;
                    gateReason?: GateReason;
                };
                if (!data.space)
                    return;
                const fresh: Space = { ...data.space, id: sid, state: sanitizeState(data.space.state) };
                if (data.error === "conflict" && this.confirm(uid, sid, fresh)) {
                    let again = true;
                    try {
                        again = canonical(JSON.parse(body), sid, uid) !== canonical(fresh.state, sid, uid);
                    }
                    catch { }
                    if (again && !this.queued.has(`${uid}/${sid}`))
                        await this.send(job, keepalive);
                    return;
                }
                this.queued.delete(`${uid}/${sid}`);
                const lost = body !== JSON.stringify(arrangementState(fresh.state, sid, uid));
                const visible = live();
                if (visible) {
                    this.take(fresh);
                }
                else {
                    const restore = currentNamespace();
                    cacheSpace(uid, fresh);
                    restoreNamespace(restore);
                    this.settle(uid, sid);
                }
                if (lost)
                    this.conflict?.({ spaceId: sid, lost, ...((data.error === "limit" || data.error === "layout_limit") ? { reason: data.error } : {}),
                        ...(visible && data.gateReason ? { gateReason: data.gateReason } : {}) });
                return;
            }
            if (res.status === 0 || res.status >= 500)
                this.doubt(uid, sid, body);
            else {
                this.unsure.set(`${uid}/${sid}`, earlierDoubt);
                writeMeta(uid, sid, { rev: this.revFor(uid, sid), dirty: true, sent: earlierDoubt });
            }
        }
        catch {
            this.doubt(uid, sid, body);
        }
        finally {
            clearTimeout(timeout);
        }
    }
}
export const spaceSync = new SpaceSync();
export async function local_b8d043f34d9b<T>(userId: string, run: () => Promise<T>): Promise<T> {
    const release = await spaceSync.local_893298a97364(userId);
    try {
        return await (syncEnabled() ? syncLock(userId, "outbox-drain", run) : run());
    }
    finally {
        release();
    }
}
if (typeof window !== "undefined")
    window.addEventListener("itsha:sync-resource", (event: Event) => {
        const detail = (event as CustomEvent).detail;
        if (detail?.settled)
            void spaceSync.reconcileOffline(detail.path);
    });
async function call<T>(url: string, init: RequestInit): Promise<T | null> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
        const res = await fetch(url, {
            headers: { "Content-Type": "application/json" },
            ...init,
            signal: controller.signal,
        });
        if (!res.ok)
            return null;
        return (await res.json()) as T;
    }
    catch {
        return null;
    }
    finally {
        clearTimeout(timeout);
    }
}
type ActiveRefresh = {
    status: "same";
} | {
    status: "gone";
} | {
    status: "ok";
    space: Space;
};
async function apiRefreshSpace(id: string, rev: number, members: string): Promise<ActiveRefresh | null> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
        const query = new URLSearchParams({ rev: String(rev), members });
        const response = await fetch(`/api/space/${encodeURIComponent(id)}?${query}`, { cache: "no-store", signal: controller.signal });
        if (response.status === 204)
            return { status: "same" };
        if (response.status === 404)
            return { status: "gone" };
        if (!response.ok)
            return null;
        const data = await response.json() as {
            space: Space;
        };
        return { status: "ok", space: { ...data.space, state: sanitizeState(data.space.state) } };
    }
    catch {
        return null;
    }
    finally {
        clearTimeout(timeout);
    }
}
let spaceCreation: Promise<Space | null> | undefined;
type Look = {
    light: import("./appearance-state.ts").ThemeFace;
    dark: import("./appearance-state.ts").ThemeFace;
};
export async function apiCreateSpace(name: string, template?: import("./space-templates.ts").SpaceTemplateId, shared?: string, look?: Look): Promise<Space | null> {
    if (spaceCreation)
        return null;
    const flight = createSpaceOnce(name, template, shared, look);
    spaceCreation = flight;
    try {
        return await flight;
    }
    finally {
        if (spaceCreation === flight)
            spaceCreation = undefined;
    }
}
async function createSpaceOnce(name: string, template?: import("./space-templates.ts").SpaceTemplateId, shared?: string, look?: Look): Promise<Space | null> {
    invalidateInventory();
    const data = await call<{
        space: Space;
    }>("/api/space", {
        method: "POST",
        body: JSON.stringify({ name, template, shared, ...(look ? { light: look.light, dark: look.dark } : {}) }),
    });
    invalidateInventory();
    return data ? { ...data.space, state: sanitizeState(data.space.state) } : null;
}
export async function apiRenameSpace(id: string, name: string, rev: number): Promise<number | null> {
    invalidateInventory();
    const data = await call<{
        rev: number;
    }>(`/api/space/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ name, rev }),
    });
    invalidateInventory();
    return data ? data.rev : null;
}
export async function apiDeleteSpace(id: string): Promise<boolean> {
    invalidateInventory();
    const data = await call<{
        ok: true;
    }>(`/api/space/${encodeURIComponent(id)}`, { method: "DELETE" });
    invalidateInventory();
    return !!data;
}
let listGeneration = 0;
let listFlight: {
    gen: number;
    promise: Promise<Space[] | null>;
} | null = null;
let listedAt = 0;
export function apiListSpaces(): Promise<Space[] | null> {
    if (listFlight && listFlight.gen === listGeneration)
        return listFlight.promise;
    const gen = listGeneration;
    const promise = (async () => {
        const data = await call<{
            spaces: Space[];
        }>("/api/space", { method: "GET" });
        if (data && gen === listGeneration)
            listedAt = Date.now();
        return data && gen === listGeneration ? data.spaces.map((s) => ({ ...s, state: sanitizeState(s.state) })) : null;
    })();
    const flight = { gen, promise };
    listFlight = flight;
    promise.finally(() => {
        if (listFlight === flight)
            listFlight = null;
    }).catch(() => { });
    return promise;
}
function apiListSpacesNow(): Promise<Space[] | null> {
    if (!syncEnabled())
        return apiListSpaces();
    const gen = listGeneration;
    return call<{
        spaces: Space[];
    }>("/api/space?authoritative=1", { method: "GET", cache: "no-store" }).then((data) => {
        if (!data || gen !== listGeneration)
            return null;
        listedAt = Date.now();
        return data.spaces.map((s) => ({ ...s, state: sanitizeState(s.state) }));
    });
}
let freshFlight: {
    gen: number;
    promise: Promise<Space[] | null>;
} | null = null;
export function apiListSpacesFresh(): Promise<Space[] | null> {
    if (freshFlight && freshFlight.gen === listGeneration)
        return freshFlight.promise;
    const gen = listGeneration;
    const promise = (async () => {
        const data = await call<{
            spaces: Space[];
        }>("/api/space", { method: "GET", cache: "no-store", headers: { "Content-Type": "application/json", "X-Local-Fresh": "1" } });
        return data && gen === listGeneration ? data.spaces.map((s) => ({ ...s, state: sanitizeState(s.state) })) : null;
    })();
    const flight = { gen: listGeneration, promise };
    freshFlight = flight;
    promise.finally(() => {
        if (freshFlight === flight)
            freshFlight = null;
    }).catch(() => { });
    return promise;
}
export const inventoryAge = () => (listedAt ? Date.now() - listedAt : Infinity);
export function invalidateInventory() { listGeneration++; listedAt = 0; }
export async function apiSetMode(id: string, mode: SpaceState["mode"]): Promise<number | null> {
    const data = await call<{
        rev: number;
    }>(`/api/space/${encodeURIComponent(id)}/mode`, {
        method: "POST",
        body: JSON.stringify({ mode }),
    });
    return data ? data.rev : null;
}
export async function apiPutState(id: string, rev: number, state: SpaceState, ownerId: string): Promise<number | null> {
    const data = await call<{
        rev: number;
    }>(`/api/space/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ rev, state: arrangementState(state, id, ownerId) }),
    });
    return data ? data.rev : null;
}
