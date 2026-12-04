"use client";
import { useLayoutEffect, useRef } from "react";
import { Grid, type CellFocus } from "./Grid.tsx";
import { joinSegments, segments, type Segment } from "./table.ts";
import { LiveText } from "./LiveText.tsx";
import type { NoteField, NoteKeyEvent } from "./field.ts";
export type SegFocus = {
    seg: number;
    start: number;
    end: number;
};
export type Active = {
    el: NoteField;
    set: (v: string) => void;
    seg: number;
};
export function BodyFlow({ body, onBody, keysFor, onActive, cellFocus, onCellFocused, segFocus, readOnly, max, spreadsheet, onUndo, onLimit, title, scrollDocument }: {
    title?: string;
    body: string;
    onBody: (v: string, discrete?: boolean) => void;
    keysFor: (set: (v: string) => void) => (e: NoteKeyEvent) => void;
    onUndo: (redo: boolean) => void;
    onLimit: () => void;
    onActive: (a: Active) => void;
    cellFocus?: CellFocus | null;
    onCellFocused?: () => void;
    segFocus?: SegFocus | null;
    readOnly?: boolean;
    max?: number;
    spreadsheet?: boolean;
    scrollDocument?: boolean;
}) {
    const root = useRef<HTMLDivElement>(null);
    const segs = segments(body);
    const latest = useRef({ segs, onBody });
    const activeIndex = useRef(0);
    latest.current = { segs, onBody };
    const setSeg = (i: number, text: string, discrete?: boolean) => {
        const next: Segment[] = latest.current.segs.slice();
        if (next[i]?.kind !== "text")
            return;
        const between = i > 0 && i < next.length - 1;
        next[i] = { kind: "text", text: text === "" && !between ? null : text };
        latest.current.onBody(joinSegments(next), discrete);
    };
    useLayoutEffect(() => {
        const el = root.current?.querySelector<NoteField>(`.wn-seg[data-seg="${activeIndex.current}"]`)
            ?? root.current?.querySelector<NoteField>(".wn-seg");
        if (el) {
            const i = Number(el.dataset.seg);
            onActive({ el, set: value => setSeg(i, value), seg: i });
        }
    });
    const setTable = (i: number, raw: string, discrete?: boolean) => {
        const next: Segment[] = segs.slice();
        const s = next[i];
        if (s.kind === "table")
            next[i] = { ...s, raw };
        onBody(joinSegments(next), discrete);
    };
    const delTable = (i: number) => {
        const editor = root.current?.closest<HTMLElement>(".wn-ed");
        const before = segs[i - 1], after = segs[i + 1];
        const a = before?.kind === "text" ? before.text : null, b = after?.kind === "text" ? after.text : null;
        const merged = a === null && b === null ? null : [a, b].filter((x): x is string => x !== null).join("\n");
        const next: Segment[] = [...segs.slice(0, i - 1), { kind: "text", text: merged }, ...segs.slice(i + 2)];
        onBody(joinSegments(next), true);
        requestAnimationFrame(() => {
            const el = root.current?.querySelector<NoteField>(`[data-seg="${i - 1}"]`) ?? editor?.querySelector<NoteField>(".wn-ed-body");
            el?.focus();
            el?.setSelectionRange((a ?? "").length, (a ?? "").length);
        });
    };
    const exit = (i: number, where: "before" | "after") => {
        const k = where === "before" ? i - 1 : i + 1;
        const el = root.current?.querySelector<NoteField>(`[data-seg="${k}"]`);
        if (!el)
            return;
        el.focus();
        const p = where === "before" ? el.value.length : 0;
        el.setSelectionRange(p, p);
    };
    const handed = useRef(segFocus);
    useLayoutEffect(() => {
        const f = handed.current;
        if (!f)
            return;
        const el = root.current?.querySelector<NoteField>(`[data-seg="${f.seg}"]`);
        el?.focus({ preventScroll: true });
        el?.setSelectionRange(f.start, f.end);
    }, []);
    useLayoutEffect(() => {
        if (typeof CSS !== "undefined" && CSS.supports?.("field-sizing", "content"))
            return;
        root.current?.querySelectorAll<HTMLTextAreaElement>("textarea").forEach((t) => { t.style.height = "0px"; t.style.height = `${t.scrollHeight}px`; });
    });
    const tableAt = segs.map((_, i) => segs.slice(0, i).filter((x) => x.kind === "table").length);
    return (<div ref={root} className="wn-flow" data-bar-scroll={scrollDocument ? "full" : undefined}>
      {segs.map((s, i) => {
            if (s.kind === "table") {
                return <Grid key={`g${i}`} index={tableAt[i]} table={s.table} raw={s.raw} onChange={(raw, discrete) => setTable(i, raw, discrete)} onDelete={() => delTable(i)} onExit={(w) => exit(i, w)} focusReq={cellFocus} onFocused={onCellFocused} readOnly={readOnly} spreadsheet={spreadsheet} title={title} room={max === undefined ? undefined : max - (body.length - s.raw.length)}/>;
            }
            const set = (v: string, discrete?: boolean) => setSeg(i, v, discrete);
            return <LiveText key={`t${i}`} segment={i} value={s.text ?? ""} readOnly={readOnly} maxLength={max === undefined ? undefined : Math.max(0, max - (body.length - (s.text?.length ?? 0)))} label={i === 0 ? "Note text" : "Note text, after a table"} placeholder={segs.length === 1 ? "Note" : ""} onField={el => {
                    if (document.activeElement === el || activeIndex.current === i) {
                        activeIndex.current = i;
                        onActive({ el, set, seg: i });
                    }
                }} onChange={set} onKeyDown={keysFor(set)} onUndo={onUndo} onLimit={onLimit}/>;
        })}
    </div>);
}
