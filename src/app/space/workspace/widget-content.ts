import { validSnippetContent } from "./bodies/web-snippet/model.ts";
import { contentMax, DOC_KINDS } from "./tools.ts";
import type { SpaceState } from "./space-state.ts";
import type { Tab, LayoutNode } from "./tree.ts";
import { CANVAS_MAX_BYTES, sanitize as sanitizeVector, type Doc as VectorDocument, type El as VectorElement } from "./canvas/doc.ts";
import { WIDGET_CONTENT_MAX } from "./widget-state.ts";
import appConfig from "../../../local/adapters/unit_cd9adae733bcf7e7.ts";
export const CONTENT_BODY_MAX = Math.max(2 * CANVAS_MAX_BYTES, 2 * appConfig.toolDataLimits.longContentCharacters * 6) + 16 * 1024;
export type WidgetContent = {
    canvas?: VectorDocument;
    content?: string;
};
export type ContentSnapshot = {
    value: WidgetContent;
    rev: number;
    canEdit: boolean;
    scope: string;
};
export const contentKind = (key: string): "canvas" | "content" | null => key === "flowchart" || key === "drawing" ? "canvas" : DOC_KINDS.some(kind => kind !== "flowchart" && kind !== "drawing" && key === `ready:${kind}`) ? "content" : null;
export async function initialWidgetContent(key: string, spaceId: string, tid: string, scope: string): Promise<WidgetContent> {
    if (contentKind(key) !== "canvas")
        return { content: "" };
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify([spaceId, tid, scope])));
    const id = Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, "0")).join("");
    return { canvas: { version: 2, id, title: key === "flowchart" ? "Untitled flowchart" : "Untitled drawing", bg: key === "flowchart" ? "dots" : "none", elements: [] } };
}
export function contentTabs(state: SpaceState): Tab[] {
    const tabs = new Map<string, Tab>();
    const walk = (n: LayoutNode | null) => {
        if (!n)
            return;
        if (n.t === "w") {
            for (const t of n.tabs)
                if (contentKind(t.w))
                    tabs.set(t.tid, t);
        }
        else
            for (const k of n.kids)
                walk(k);
    };
    walk(state.layout);
    for (const f of state.floats ?? [])
        walk(f);
    return [...tabs.values()];
}
export function cleanContent(key: string, raw: unknown): WidgetContent | null {
    if (!raw || typeof raw !== "object" || Array.isArray(raw))
        return null;
    const value = raw as WidgetContent;
    if (key === "ready:websnippet" && !validSnippetContent(value.content))
        return null;
    if (contentKind(key) === "canvas") {
        const canvas = sanitizeVector(value.canvas);
        return canvas ? { canvas } : null;
    }
    return contentKind(key) === "content" && typeof value.content === "string" && value.content.length <= contentMax(key)
        ? { content: value.content } : null;
}
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
class Collision extends Error {
}
function field(base: unknown, next: unknown, current: unknown): unknown {
    if (equal(next, base))
        return current;
    if (equal(current, base) || equal(current, next))
        return next;
    throw new Collision();
}
function object(base: Record<string, unknown>, next: Record<string, unknown>, current: Record<string, unknown>) {
    const out = { ...current };
    for (const key of new Set([...Object.keys(base), ...Object.keys(next)])) {
        if (["__proto__", "constructor", "prototype"].includes(key))
            continue;
        const value = field(base[key], next[key], current[key]);
        if (value === undefined)
            delete out[key];
        else
            out[key] = value;
    }
    return out;
}
function canvas(base: VectorDocument, next: VectorDocument, current: VectorDocument): VectorDocument {
    if (base.id !== next.id || base.id !== current.id)
        throw new Collision();
    const head = object({ ...base, elements: undefined }, { ...next, elements: undefined }, { ...current, elements: undefined });
    const before = new Map(base.elements.map(e => [e.id, e]));
    const after = new Map(next.elements.map(e => [e.id, e]));
    const now = new Map(current.elements.map(e => [e.id, e]));
    for (const id of new Set([...before.keys(), ...after.keys()])) {
        const b = before.get(id), n = after.get(id), c = now.get(id);
        if (equal(b, n))
            continue;
        if (b && n && c)
            now.set(id, object(b, n, c) as VectorElement);
        else {
            const value = field(b, n, c) as VectorElement | undefined;
            if (value)
                now.set(id, value);
            else
                now.delete(id);
        }
    }
    const common = base.elements.map(e => e.id).filter(id => after.has(id) && now.has(id));
    const onlyCommon = (elements: VectorElement[]) => elements.map(e => e.id).filter(id => common.includes(id));
    const reordered = !equal(onlyCommon(base.elements), onlyCommon(next.elements));
    if (reordered && !equal(onlyCommon(current.elements), onlyCommon(base.elements)) && !equal(onlyCommon(current.elements), onlyCommon(next.elements)))
        throw new Collision();
    const order = (reordered ? next.elements : current.elements).map(e => e.id);
    for (const e of next.elements)
        if (!order.includes(e.id))
            order.push(e.id);
    for (const e of current.elements)
        if (!order.includes(e.id))
            order.push(e.id);
    const removed = new Set(base.elements.filter(e => !after.has(e.id)).map(e => e.id));
    return { ...head, elements: order.map(id => now.get(id)).filter((e): e is VectorElement => !!e && !removed.has(e.from ?? "") && !removed.has(e.to ?? "")) } as VectorDocument;
}
function jsonObject(text: string): Record<string, unknown> | null {
    try {
        const value: unknown = JSON.parse(text);
        return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
    }
    catch {
        return null;
    }
}
export function mergeContent(base: WidgetContent, next: WidgetContent, current: WidgetContent, max = WIDGET_CONTENT_MAX): WidgetContent | null {
    try {
        if (base.canvas && next.canvas && current.canvas) {
            const value = sanitizeVector(canvas(base.canvas, next.canvas, current.canvas));
            return value ? { canvas: value } : null;
        }
        if (typeof base.content === "string" && typeof next.content === "string" && typeof current.content === "string") {
            const b = jsonObject(base.content), n = jsonObject(next.content), c = jsonObject(current.content);
            const content = b && n && c ? JSON.stringify(object(b, n, c)) : field(base.content, next.content, current.content) as string;
            return content.length <= max ? { content } : null;
        }
        return null;
    }
    catch {
        return null;
    }
}
export type WidgetDraft = {
    scope: string;
    base: WidgetContent;
    value: WidgetContent;
};
export function recoverContent(snapshot: ContentSnapshot, drafts: WidgetDraft[], max = WIDGET_CONTENT_MAX): {
    draft: WidgetDraft | null;
    ambiguous: boolean;
} {
    if (!drafts.length)
        return { draft: null, ambiguous: false };
    let value = snapshot.value;
    for (const draft of drafts) {
        const merged = draft.scope === snapshot.scope ? mergeContent(draft.base, draft.value, value, max) : null;
        if (!merged)
            return drafts.length === 1 ? { draft: drafts[0], ambiguous: false } : { draft: null, ambiguous: true };
        value = merged;
    }
    return { draft: { scope: snapshot.scope, base: snapshot.value, value }, ambiguous: false };
}
export const contentReference = (spaceId: string, tid: string, kind: string, scope: string) => JSON.stringify([spaceId, tid, kind, scope]);
export function arrangementState(state: SpaceState, spaceId: string, ownerId: string): SpaceState {
    const active = new Map<string, string>();
    const visit = (node: LayoutNode | null) => {
        if (!node)
            return;
        if (node.t === "w")
            for (const tab of node.tabs)
                active.set(tab.tid, tab.w);
        else
            for (const child of node.kids)
                visit(child);
    };
    visit(state.layout);
    for (const window of state.floats ?? [])
        visit(window);
    const widgets = { ...state.widgets };
    for (const [tid, widget] of Object.entries(widgets)) {
        if (!widget.contentRef)
            continue;
        let ref: unknown;
        try {
            ref = JSON.parse(widget.contentRef);
        }
        catch {
            continue;
        }
        if (!Array.isArray(ref) || ref.length !== 4 || typeof ref[2] !== "string" || !contentKind(ref[2]))
            continue;
        if (active.has(tid) && active.get(tid) !== ref[2])
            continue;
        if (widget.contentRef !== contentReference(spaceId, tid, ref[2], ownerId))
            continue;
        const next = { ...widget };
        delete next.canvas;
        delete next.content;
        widgets[tid] = next;
    }
    return { ...state, widgets };
}
