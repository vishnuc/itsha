"use client";
import { startTransition, useCallback, useLayoutEffect, useOptimistic, useRef, type KeyboardEvent } from "react";
import { keepKeyboard } from "./phone-viewport.ts";
import { cancelChromeMeasure, flushChromeMeasures, queueChromeMeasure, type ChromeMeasure } from "./chrome-layout-batch.ts";
import { WIcon } from "./WIcon.tsx";
import "./picker-tab-bar.css";
export type PickerTabItem<T extends string> = {
    id: T;
    name: string;
    short?: string;
    icon: string;
};
export function PickerTabBar<T extends string>({ tabs, value, onChange, label, idPrefix, controls, holdFocus = false, className = "" }: {
    tabs: readonly PickerTabItem<T>[];
    value: T;
    onChange: (next: T) => void;
    label: string;
    idPrefix: string;
    controls: string;
    holdFocus?: boolean;
    className?: string;
}) {
    const bar = useRef<HTMLDivElement>(null);
    const [chosen, setChosen] = useOptimistic(value);
    const choose = (next: T) => {
        if (next !== chosen)
            startTransition(() => { setChosen(next); onChange(next); });
    };
    const selected = useRef(chosen);
    const geometry = useRef(new Map<string, {
        x: number;
        width: number;
    }>());
    const place = useCallback(() => {
        const el = bar.current, target = geometry.current.get(`${idPrefix}-${selected.current}`);
        if (!el || !target)
            return;
        const x = `${target.x}px`, width = `${target.width}px`;
        if (el.style.getPropertyValue("--tab-ind-x") !== x)
            el.style.setProperty("--tab-ind-x", x);
        if (el.style.getPropertyValue("--tab-ind-w") !== width)
            el.style.setProperty("--tab-ind-w", width);
    }, [idPrefix]);
    useLayoutEffect(() => { selected.current = chosen; place(); }, [chosen, place]);
    useLayoutEffect(() => {
        const el = bar.current;
        if (!el)
            return;
        let raf = 0, initial = true;
        const measure: ChromeMeasure = () => {
            const next = new Map<string, {
                x: number;
                width: number;
            }>();
            for (const tab of el.querySelectorAll<HTMLElement>('[role="tab"]')) {
                const words = tab.querySelector<HTMLElement>(".ws-ptab-label");
                if (words)
                    next.set(tab.id, { x: tab.offsetLeft + words.offsetLeft, width: words.offsetWidth });
            }
            if (!Array.from(next.values()).some(target => target.width > 0))
                return;
            return () => {
                initial = false;
                geometry.current = next;
                place();
                if (!raf && !el.hasAttribute("data-tab-ind"))
                    raf = requestAnimationFrame(() => { raf = 0; el.setAttribute("data-tab-ind", ""); });
            };
        };
        const resize = new ResizeObserver(() => {
            queueChromeMeasure(measure, initial);
            if (initial)
                flushChromeMeasures();
        });
        resize.observe(el);
        el.querySelectorAll(".ws-ptab-label").forEach(node => resize.observe(node));
        queueChromeMeasure(measure, true);
        return () => {
            if (raf)
                cancelAnimationFrame(raf);
            cancelChromeMeasure(measure);
            resize.disconnect();
        };
    }, [tabs, place]);
    const keys = (e: KeyboardEvent<HTMLDivElement>) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key))
            return;
        const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
        const at = buttons.indexOf(e.target as HTMLButtonElement);
        if (at < 0)
            return;
        e.preventDefault();
        e.stopPropagation();
        const next = e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : (at + (e.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
        buttons[next].focus({ preventScroll: true });
        choose(tabs[next].id);
    };
    return <div ref={bar} className={`ws-ptabs${className ? ` ${className}` : ""}`} role="tablist" aria-label={label} onKeyDown={keys}>
    {tabs.map(t => <button type="button" key={t.id} role="tab" id={`${idPrefix}-${t.id}`} aria-controls={controls} aria-selected={chosen === t.id} tabIndex={chosen === t.id ? 0 : -1} onPointerDown={keepKeyboard.onPointerDown} onMouseDown={holdFocus ? e => e.preventDefault() : keepKeyboard.onMouseDown} onClick={() => choose(t.id)}>
      <span className="ws-ptab-label"><WIcon d={t.icon}/><span className={`ws-twin${t.short ? " ws-ptab-long" : ""}`} data-label={t.name}><span>{t.name}</span></span>
        {t.short && <span className="ws-twin ws-ptab-short" data-label={t.short}><span>{t.short}</span></span>}</span>
    </button>)}
  </div>;
}
