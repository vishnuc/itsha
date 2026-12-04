"use client";
import { useLayoutEffect, type RefObject } from "react";
export function styleFlag(element: HTMLElement, name: string, value: boolean) {
    if (element.hasAttribute(name) !== value)
        element.toggleAttribute(name, value);
}
const obstructedRoots = new WeakMap<Document, Set<HTMLElement>>();
export function bindDrawerStyle(root: HTMLElement) {
    const doc = root.ownerDocument;
    const obstructed = obstructedRoots.get(doc) ?? new Set<HTMLElement>();
    obstructedRoots.set(doc, obstructed);
    const updateObstruction = (value: boolean) => {
        if (value)
            obstructed.add(root);
        else
            obstructed.delete(root);
        styleFlag(doc.documentElement, "data-ws-obstructed", obstructed.size > 0);
    };
    const frames = new Map<HTMLElement, MutationObserver>();
    const sync = () => {
        const access = !!root.querySelector(":scope > .space-access-veil");
        let open = false, local_31e06f7d89fe = false, picker = false, present = false, dim = access;
        for (const frame of frames.keys()) {
            const kind = frame.dataset.drawerKind;
            const shown = frame.dataset.open === "true";
            open ||= shown;
            local_31e06f7d89fe ||= shown && kind === "local_31e06f7d89fe";
            present ||= kind !== "local_31e06f7d89fe" && frame.dataset.present === "true";
            if (!shown || frame.hasAttribute("data-preparing"))
                continue;
            picker ||= kind === "picker";
            const veil = frame.querySelector<HTMLElement>(":scope > :is(.ms-scrim:not(.ms-scrim-clear),.tw-drawer-veil)");
            dim ||= kind === "sharing" || !!veil && veil.style.visibility !== "hidden";
        }
        styleFlag(root, "data-drawer-open", open);
        styleFlag(root, "local_565653a3133d", local_31e06f7d89fe);
        styleFlag(root, "data-picker-shown", picker);
        styleFlag(root, "local_c68dc5e1b7d5", present);
        styleFlag(root, "data-drawer-dim", dim);
        styleFlag(root, "data-access-veil", access);
        syncAnalytics();
    };
    const bindFrame = (frame: HTMLElement, observer: MutationObserver) => {
        observer.disconnect();
        observer.observe(frame, { childList: true, attributes: true, attributeFilter: ["data-open", "data-present", "data-preparing", "data-drawer-kind"] });
        for (const veil of frame.querySelectorAll(":scope > :is(.ms-scrim,.tw-drawer-veil)"))
            observer.observe(veil, { attributes: true, attributeFilter: ["class", "style"] });
    };
    const connect = () => {
        for (const [frame, observer] of frames)
            if (frame.parentElement !== root) {
                observer.disconnect();
                frames.delete(frame);
            }
        for (const frame of root.querySelectorAll<HTMLElement>(":scope > .workspace-drawer-frame")) {
            if (frames.has(frame))
                continue;
            const observer = new MutationObserver(records => {
                if (records.some(r => r.type === "childList"))
                    bindFrame(frame, observer);
                sync();
            });
            frames.set(frame, observer);
            bindFrame(frame, observer);
        }
        sync();
    };
    const modalSelector = '[aria-modal="true"],dialog[open]';
    const modals = new Set<Element>(root.querySelectorAll(modalSelector));
    function syncAnalytics() {
        updateObstruction(modals.size > 0 || !!root.querySelector(':scope > .workspace-drawer-frame[data-drawer-kind="picker"][data-open="true"] > .tw-picker, :scope > .tw-picker'));
    }
    const modalChanges = new MutationObserver(records => {
        let changed = false;
        const update = (node: Element) => {
            if (node.matches(modalSelector) && root.contains(node)) {
                if (!modals.has(node)) {
                    modals.add(node);
                    changed = true;
                }
            }
            else if (modals.delete(node))
                changed = true;
        };
        for (const record of records) {
            if (record.type === "attributes") {
                update(record.target as Element);
                continue;
            }
            for (const node of record.addedNodes)
                if (node instanceof HTMLElement) {
                    update(node);
                    for (const modal of node.querySelectorAll(modalSelector))
                        update(modal);
                }
        }
        for (const modal of modals)
            if (!root.contains(modal)) {
                modals.delete(modal);
                changed = true;
            }
        if (changed)
            syncAnalytics();
    });
    modalChanges.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-modal", "open"] });
    const shellChildren = new MutationObserver(connect);
    shellChildren.observe(root, { childList: true });
    connect();
    return () => {
        shellChildren.disconnect();
        modalChanges.disconnect();
        frames.forEach(observer => observer.disconnect());
        updateObstruction(false);
    };
}
const noAttributes: readonly string[] = [];
export function useLocalStyleFlags(ref: RefObject<HTMLElement | null>, active: boolean, flags: Readonly<Record<string, string>>, attributes: readonly string[] = noAttributes, watch?: string) {
    useLayoutEffect(() => {
        const root = ref.current;
        if (!root || !active)
            return;
        const entries = Object.entries(flags);
        const update = () => {
            for (const [name, selector] of entries)
                styleFlag(root, name, !!root.querySelector(selector));
        };
        update();
        const selector = watch ?? entries.map(([, query]) => query.replace(/:scope\s*>\s*/g, "")).join(", ");
        const relevant = (node: Node) => node instanceof HTMLElement && (node.matches(selector) || !!node.querySelector(selector));
        const observer = new MutationObserver(records => {
            if (records.some(record => record.type === "attributes"
                ? !watch || record.target instanceof HTMLElement && record.target.matches(watch)
                : [...record.addedNodes, ...record.removedNodes].some(relevant)))
                update();
        });
        observer.observe(root, { childList: true, subtree: true, ...(attributes.length ? { attributes: true, attributeFilter: [...attributes] } : {}) });
        return () => observer.disconnect();
    }, [ref, active, flags, attributes, watch]);
}
const claims = new WeakMap<HTMLElement, Map<string, number>>();
export function claimStyleFlag(element: HTMLElement | null | undefined, name: string) {
    if (!element)
        return () => { };
    const counts = claims.get(element) ?? new Map<string, number>();
    claims.set(element, counts);
    counts.set(name, (counts.get(name) ?? 0) + 1);
    styleFlag(element, name, true);
    return () => {
        const count = (counts.get(name) ?? 1) - 1;
        if (count > 0)
            counts.set(name, count);
        else {
            counts.delete(name);
            styleFlag(element, name, false);
        }
        if (!counts.size)
            claims.delete(element);
    };
}
export const local_7d5c8e390a51 = {
    "local_46bd1330e90b": ".wc-tree-go:not(:disabled)",
    "local_6e4b80af3040": ".wc-need-option.confirm:not(:disabled)",
    "local_757216c1f738": ".wc-plan-go",
    "local_94f8418dff84": ":scope > .lc-strip",
    "local_c4f162b953fd": ":scope > .wc-compose > .mention-menu[data-short]",
};
export const local_05229848327c = ["disabled", "class", "data-short"];
export const local_927f7289aec4 = ".wc-tree-go,.wc-need-option,.wc-plan-go,.lc-strip,.mention-menu,.wc-compose";
