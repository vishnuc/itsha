"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { WIcon } from "../../WIcon.tsx";
import { TOOL_HUES } from "../../tool-palette.ts";
import { NI } from "./icons.ts";
import { moveMenuFocus, positionPanelPopover } from "../../panel-popover.ts";
import { noteField, type NoteField } from "./field.ts";
function place(pop: HTMLElement, trigger: HTMLElement) {
    positionPanelPopover(pop, trigger, { place: "above" });
}
export function Pop({ icon, label, className = "", pressed, children }: {
    icon: string;
    label: string;
    className?: string;
    pressed?: boolean;
    children: ReactNode;
}) {
    const id = useId();
    const trigger = useRef<HTMLButtonElement>(null);
    const pop = useRef<HTMLDivElement>(null);
    const field = useRef<HTMLInputElement | NoteField | null>(null);
    const [open, setOpen] = useState(false);
    useEffect(() => {
        if (!open)
            return;
        const dismiss = () => pop.current?.hidePopover();
        const reposition = () => {
            if (pop.current && trigger.current)
                place(pop.current, trigger.current);
        };
        const observer = new ResizeObserver(reposition);
        if (pop.current)
            observer.observe(pop.current);
        window.addEventListener("resize", dismiss);
        window.visualViewport?.addEventListener("resize", reposition);
        window.visualViewport?.addEventListener("scroll", reposition);
        return () => { observer.disconnect(); window.removeEventListener("resize", dismiss); window.visualViewport?.removeEventListener("resize", reposition); window.visualViewport?.removeEventListener("scroll", reposition); };
    }, [open]);
    return <>
    <button ref={trigger} type="button" data-view-control className={`wn-tool ${className}`} aria-label={label} title={label} aria-haspopup="true" aria-expanded={open} aria-controls={id} aria-pressed={pressed} onPointerDown={() => {
            const active = document.activeElement;
            field.current = active instanceof HTMLInputElement ? active : noteField(active);
        }} onMouseDown={e => e.preventDefault()} onClick={e => {
            const p = pop.current, t = trigger.current;
            if (!p || !t)
                return;
            if (p.matches(":popover-open")) {
                p.hidePopover();
                return;
            }
            p.showPopover();
            place(p, t);
            if (e.detail === 0)
                p.querySelector<HTMLButtonElement>("[data-autofocus], button[aria-checked=true], button")?.focus({ preventScroll: true });
            else if (field.current?.isConnected)
                field.current.focus({ preventScroll: true });
        }}><WIcon d={icon}/></button>
    <div ref={pop} id={id} popover="auto" className="wn-pop" role="dialog" aria-label={label} onToggle={(e) => setOpen((e as unknown as {
            newState: string;
        }).newState === "open")} onKeyDown={(e) => {
            if (!(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement))
                moveMenuFocus(e.currentTarget, e);
            e.stopPropagation();
        }} onMouseDown={e => {
            if ((e.target as Element).closest("button, summary"))
                e.preventDefault();
        }} onClick={(e) => {
            const b = (e.target as Element).closest("button");
            if (b && !b.hasAttribute("data-keep")) {
                pop.current?.hidePopover();
                if (field.current?.isConnected)
                    field.current.focus({ preventScroll: true });
                else if (!(noteField(document.activeElement) || document.activeElement instanceof HTMLInputElement))
                    trigger.current?.focus({ preventScroll: true });
            }
        }}>
      {children}
    </div>
  </>;
}
export function Swatches({ value, onPick }: {
    value: string | null;
    onPick: (id: string | null) => void;
}) {
    const rows: {
        id: string | null;
        name: string;
        hex: string | null;
    }[] = [{ id: null, name: "Default", hex: null }, ...TOOL_HUES.map((h) => ({ id: h.id, name: h.name, hex: h.hex }))];
    const current = rows.some((r) => r.id === value) ? value : null;
    return <div className="wn-swatches" role="radiogroup" aria-label="Color">
    {rows.map((r) => (<button key={r.id ?? "default"} type="button" role="radio" aria-checked={current === r.id} className="wn-swatch" onClick={() => onPick(r.id)} title={r.name}>
        <span className="wn-swatch-dot" data-default={r.hex ? undefined : ""} style={r.hex ? { ["--wn-hue" as string]: r.hex } : undefined}>
          {current === r.id && <WIcon d={NI.check}/>}
        </span>
        <span className="wn-swatch-name">{r.name}</span>
      </button>))}
  </div>;
}
export function MenuItems({ items }: {
    items: {
        label: string;
        icon: string;
        run: () => void;
        className?: string;
    }[];
}) {
    return <div className="wn-menu" role="menu">
    {items.map((it) => <button key={it.label} type="button" data-view-control role="menuitem" className={it.className} onClick={it.run}><WIcon d={it.icon}/>{it.label}</button>)}
  </div>;
}
