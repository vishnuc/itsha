"use client";
import { startTransition, useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
type Mount = () => void;
type Viewport = {
    add: (element: HTMLElement, mount: Mount) => () => void;
    mount: (elements: HTMLElement[], immediate: boolean) => void;
};
const viewports = new WeakMap<HTMLElement, Viewport>();
const exactCommits: Mount[] = [];
let exactRaf = 0;
function commitAfterDelivery(commit: Mount) {
    exactCommits.push(commit);
    if (exactRaf)
        return;
    exactRaf = requestAnimationFrame(() => {
        exactRaf = 0;
        const pending = exactCommits.splice(0);
        startTransition(() => pending.forEach(run => run()));
    });
}
function viewportFor(root: HTMLElement, horizontal: boolean): Viewport {
    const existing = viewports.get(root);
    if (existing)
        return existing;
    const slots = new Map<HTMLElement, Mount>();
    const available = () => root.isConnected && !root.closest('[inert],[hidden]') && !document.hidden;
    const mount = (elements: HTMLElement[], immediate: boolean) => {
        if (!available())
            return;
        const pending = elements.flatMap(element => {
            const show = slots.get(element);
            if (!show)
                return [];
            slots.delete(element);
            near.unobserve(element);
            return [show];
        });
        if (!pending.length)
            return;
        const apply = () => pending.forEach(show => show());
        if (immediate)
            flushSync(apply);
        else
            startTransition(apply);
    };
    const near = new IntersectionObserver(entries => {
        if (!available())
            return;
        const elements = entries.filter(entry => entry.isIntersecting && entry.intersectionRect.width > 0 && entry.intersectionRect.height > 0)
            .map(entry => entry.target as HTMLElement);
        if (elements.length)
            commitAfterDelivery(() => mount(elements, false));
    }, { root, rootMargin: horizontal ? '0px 184px' : '180px 0px' });
    const onVisible = () => {
        if (!available())
            return;
        for (const element of slots.keys()) {
            near.unobserve(element);
            near.observe(element);
        }
    };
    document.addEventListener('visibilitychange', onVisible);
    let users = 0;
    const controller: Viewport = {
        mount,
        add(element, show) {
            users++;
            slots.set(element, show);
            near.observe(element);
            return () => {
                slots.delete(element);
                near.unobserve(element);
                if (--users)
                    return;
                near.disconnect();
                document.removeEventListener('visibilitychange', onVisible);
                if (viewports.get(root) === controller)
                    viewports.delete(root);
            };
        },
    };
    viewports.set(root, controller);
    return controller;
}
export function prepareDeferredTiles(root: HTMLElement, elements: HTMLElement[]) {
    viewports.get(root)?.mount(elements, false);
}
type BlockEntry = {
    mount: Mount;
    cost: number;
};
type BlockQueue = {
    add: (element: HTMLElement, entry: BlockEntry) => () => void;
};
const blockQueues = new WeakMap<HTMLElement, BlockQueue>();
function blockQueueFor(root: HTMLElement): BlockQueue {
    const existing = blockQueues.get(root);
    if (existing)
        return existing;
    const slots = new Map<HTMLElement, BlockEntry>();
    const queued = new Set<HTMLElement>();
    let raf = 0, users = 0;
    const pump = () => {
        raf = 0;
        if (!root.isConnected || document.hidden || !queued.size)
            return;
        let budget = 2;
        const run: Mount[] = [];
        for (const [el, entry] of slots) {
            if (!queued.has(el))
                continue;
            queued.delete(el);
            slots.delete(el);
            near.unobserve(el);
            run.push(entry.mount);
            budget -= entry.cost;
            if (budget <= 0)
                break;
        }
        if (run.length)
            startTransition(() => {
                for (const show of run)
                    show();
            });
        if (queued.size && !document.hidden)
            raf = requestAnimationFrame(pump);
    };
    const schedule = () => {
        if (!raf && queued.size && root.isConnected && !document.hidden)
            raf = requestAnimationFrame(pump);
    };
    const near = new IntersectionObserver(entries => {
        if (!root.isConnected || document.hidden)
            return;
        let added = false;
        for (const entry of entries) {
            const el = entry.target as HTMLElement;
            if (!slots.has(el))
                continue;
            if (entry.isIntersecting && entry.intersectionRect.width > 0 && entry.intersectionRect.height > 0) {
                if (!queued.has(el)) {
                    queued.add(el);
                    added = true;
                }
            }
        }
        if (added)
            schedule();
    }, { root, rootMargin: '160px 0px' });
    const onVisible = () => {
        if (document.hidden) {
            if (raf) {
                cancelAnimationFrame(raf);
                raf = 0;
            }
            return;
        }
        if (queued.size)
            schedule();
        for (const el of slots.keys()) {
            near.unobserve(el);
            near.observe(el);
        }
    };
    document.addEventListener('visibilitychange', onVisible);
    const controller: BlockQueue = {
        add(element, entry) {
            users++;
            slots.set(element, entry);
            near.observe(element);
            return () => {
                slots.delete(element);
                queued.delete(element);
                near.unobserve(element);
                if (--users)
                    return;
                if (raf) {
                    cancelAnimationFrame(raf);
                    raf = 0;
                }
                near.disconnect();
                document.removeEventListener('visibilitychange', onVisible);
                if (blockQueues.get(root) === controller)
                    blockQueues.delete(root);
            };
        },
    };
    blockQueues.set(root, controller);
    return controller;
}
export function useDeferredMount<T extends HTMLElement>(active: boolean, rootSelector: string, eager = false, horizontal = false) {
    const ref = useRef<T>(null);
    const [mounted, setMounted] = useState(eager);
    if (eager && !mounted)
        setMounted(true);
    const ready = mounted || eager;
    useLayoutEffect(() => {
        if (ready || !active)
            return;
        const element = ref.current;
        const root = element?.closest<HTMLElement>(rootSelector);
        if (!element)
            return;
        if (!root) {
            setMounted(true);
            return;
        }
        return viewportFor(root, horizontal).add(element, () => setMounted(true));
    }, [ready, active, rootSelector, horizontal]);
    return { ref, ready, reveal: () => {
            if (!ready)
                flushSync(() => setMounted(true));
        } };
}
const controls = 'button:not(:disabled),input:not(:disabled):not([type="hidden"]),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex]:not([tabindex="-1"])';
export function revealOnFocus(event: FocusEvent<HTMLElement>, reveal: Mount, resolveHolder?: () => HTMLElement | null) {
    const holder = event.currentTarget;
    if (event.target !== holder)
        return;
    const reverse = !!event.relatedTarget && !!(holder.compareDocumentPosition(event.relatedTarget) & Node.DOCUMENT_POSITION_FOLLOWING);
    reveal();
    const candidates = [...(resolveHolder?.() ?? holder).querySelectorAll<HTMLElement>(controls)].filter(el => el.tabIndex >= 0 && !el.closest('[hidden],[inert],[aria-hidden="true"],dialog:not([open]),[popover]:not(:popover-open)') &&
        getComputedStyle(el).visibility === 'visible' && el.getClientRects().length > 0);
    const target = reverse ? candidates.at(-1) : candidates[0];
    target?.focus();
}
export function DeferredBlock({ active, label, size, children, className = '', eager = false }: {
    active: boolean;
    label: string;
    size: string;
    children: () => ReactNode;
    className?: string;
    eager?: boolean;
}) {
    const ref = useRef<HTMLDivElement>(null);
    const [visited, setVisited] = useState(eager && active);
    if (eager && active && !visited)
        setVisited(true);
    useEffect(() => {
        if (visited || !active)
            return;
        const element = ref.current;
        if (!element)
            return;
        const root = element.closest<HTMLElement>('.ms-inner');
        if (!root) {
            const id = requestAnimationFrame(() => startTransition(() => setVisited(true)));
            return () => cancelAnimationFrame(id);
        }
        const cost = size === 'strip' || size === 'layout' || size === 'breakpoint' ? 2 : 1;
        return blockQueueFor(root).add(element, { cost, mount: () => setVisited(true) });
    }, [visited, active, size]);
    const reveal = () => {
        if (!visited)
            flushSync(() => setVisited(true));
    };
    return <div ref={ref} className={`set-deferred ${className}`} data-deferred-size={size} data-deferred={!visited || undefined} tabIndex={!visited && active ? 0 : undefined} aria-label={!visited ? label : undefined} onFocus={!visited && active ? e => revealOnFocus(e, reveal) : undefined}>
    {visited && children()}
  </div>;
}
