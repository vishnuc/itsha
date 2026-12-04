"use client";
import { useCallback, useRef, useState } from "react";
import type { MakerDocState } from "../kit.tsx";
import { IconBtn, SK } from "../../studio/Studio.tsx";
import { EditorNotice } from "../../EditorNotice.tsx";
import "./design.css";
export function useDesignHistory<T>(maker: MakerDocState<T>) {
    const live = useRef(maker);
    live.current = maker;
    const history = useRef<{
        past: T[];
        future: T[];
        expected: string;
        at: number;
    }>({ past: [], future: [], expected: JSON.stringify(maker.doc), at: 0 });
    const [, render] = useState(0), serialized = JSON.stringify(maker.doc);
    if (serialized !== history.current.expected)
        history.current = { past: [], future: [], expected: serialized, at: 0 };
    const set = useCallback<MakerDocState<T>["set"]>((next, wait = 600) => {
        if (!live.current.canEdit)
            return false;
        return live.current.set(previous => {
            const value = typeof next === "function" ? (next as (p: T) => T)(previous) : next;
            if (JSON.stringify(value) === JSON.stringify(previous))
                return previous;
            const h = history.current, now = Date.now();
            if (!wait || now - h.at > 800 || h.future.length)
                h.past = [...h.past.slice(-19), previous];
            h.future = [];
            h.at = wait ? now : 0;
            h.expected = JSON.stringify(value);
            render(n => n + 1);
            return value;
        }, wait);
    }, []);
    const step = (redo: boolean) => {
        if (!live.current.canEdit)
            return;
        const h = history.current, source = redo ? h.future : h.past, value = source.at(-1);
        if (value === undefined)
            return;
        if (redo) {
            h.future = h.future.slice(0, -1);
            h.past = [...h.past.slice(-19), live.current.doc];
        }
        else {
            h.past = h.past.slice(0, -1);
            h.future = [...h.future.slice(-19), live.current.doc];
        }
        h.expected = JSON.stringify(value);
        h.at = 0;
        live.current.set(value, 0);
        render(n => n + 1);
    };
    return { ...maker, set, undo: () => step(false), redo: () => step(true), canUndo: maker.canEdit && !!history.current.past.length, canRedo: maker.canEdit && !!history.current.future.length };
}
export type DesignHistory = {
    undo: () => void;
    redo: () => void;
    canUndo: boolean;
    canRedo: boolean;
    canEdit: boolean;
};
export function DesignToolbar({ history, guides, onGuides, detail }: {
    history?: DesignHistory;
    guides?: boolean;
    onGuides?: () => void;
    detail?: string;
}) {
    return <div className="design-toolbar">
    {history?.canEdit && <><IconBtn icon={SK.undo} label="Undo" disabled={!history.canUndo} onClick={history.undo}/><IconBtn icon={SK.redo} label="Redo" disabled={!history.canRedo} onClick={history.redo}/></>}
    {onGuides && <IconBtn icon={SK.grid} label="Alignment guides" pressed={guides} onClick={onGuides}/>}
    {detail && <EditorNotice><span>{detail}</span></EditorNotice>}
  </div>;
}
export function GuideOverlay({ width, height, inset = 58, columns = 3 }: {
    width: number;
    height: number;
    inset?: number;
    columns?: number;
}) {
    return <svg className="design-guides" viewBox={`0 0 ${width} ${height}`} aria-hidden="true"><rect x={inset} y={inset} width={width - 2 * inset} height={height - 2 * inset}/>
    {Array.from({ length: columns - 1 }, (_, i) => <path key={i} d={`M${inset + (width - 2 * inset) * (i + 1) / columns} ${inset}V${height - inset}`}/>)}
    <path d={`M${width / 2} 0V${height}M0 ${height / 2}H${width}`}/>
  </svg>;
}
