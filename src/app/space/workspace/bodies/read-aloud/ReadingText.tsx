"use client";
import { memo, useEffect, useRef } from "react";
import { keepKeyboard } from "../../phone-viewport.ts";
import type { Phrase, Word } from "./text.ts";
const Passage = memo(function Passage({ part, index, current, word }: {
    part: Phrase;
    index: number;
    current: boolean;
    word?: Word | null;
}) {
    const start = word ? Math.max(0, word.start - part.start) : 0;
    const end = word ? Math.min(part.text.length, word.end - part.start) : 0;
    return <span data-sentence={index} data-current={current || undefined} role="button" tabIndex={current ? 0 : -1} aria-current={current ? "step" : undefined}>
    {word && end > start ? <>{part.text.slice(0, start)}<mark>{part.text.slice(start, end)}</mark>{part.text.slice(end)}</> : part.text}
  </span>;
});
export const ReadingText = memo(function ReadingText({ parts, index, word, follow, language, onSeek }: {
    parts: Phrase[];
    index: number;
    word: Word | null;
    follow: boolean;
    language: string;
    onSeek: (index: number) => void;
}) {
    const view = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!follow)
            return;
        const host = view.current, part = host?.querySelector<HTMLElement>(`[data-sentence="${index}"]`);
        const item = part?.querySelector("mark") ?? part;
        if (!host || !item)
            return;
        const selection = window.getSelection();
        if (selection && !selection.isCollapsed && host.contains(selection.anchorNode))
            return;
        const bounds = host.getBoundingClientRect(), rect = item.getBoundingClientRect();
        if (rect.top < bounds.top + 16 || rect.bottom > bounds.bottom - 16)
            host.scrollTop += rect.top - bounds.top - 24;
    }, [index, word, follow]);
    return <div className="ra-reading" ref={view} aria-label="Reading text. Select a passage to move the listening position." dir="auto" lang={language || undefined} {...keepKeyboard} onClick={event => {
            if (!window.getSelection()?.isCollapsed)
                return;
            const part = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-sentence]") : null;
            if (part)
                onSeek(Number(part.dataset.sentence));
        }} onKeyDown={event => {
            if (!["Enter", " ", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
                return;
            event.preventDefault();
            event.stopPropagation();
            const next = event.key === "Home" ? 0 : event.key === "End" ? parts.length - 1
                : event.key === "ArrowLeft" ? Math.max(0, index - 1) : event.key === "ArrowRight" ? Math.min(parts.length - 1, index + 1) : index;
            onSeek(next);
            requestAnimationFrame(() => view.current?.querySelector<HTMLElement>(`[data-sentence="${next}"]`)?.focus({ preventScroll: true }));
        }}>
    {parts.map((part, i) => <Passage key={i} part={part} index={i} current={i === index} word={i === index ? word : undefined}/>)}
  </div>;
});
