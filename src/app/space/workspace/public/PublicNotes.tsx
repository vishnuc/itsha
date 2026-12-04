"use client";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { Preview } from "../bodies/notes/Preview.tsx";
import { displayTitle, hasTitle, type Page } from "../bodies/notes/format.ts";
import ToolSearch from "../bodies/ToolSearch.tsx";
export function PublicNotes({ pages, query, onQuery }: {
    pages: Page[];
    query: string;
    onQuery: (value: string) => void;
}) {
    return <div className="public-notes">
    <ToolSearch value={query} onChange={onQuery} label="Search notes" count={pages.length}/>
    <div className="public-notes-grid">
      {pages.map(page => <PublicNote key={page.id} page={page}/>)}
      {!pages.length && <p className="public-output-empty" role="status">{query.trim() ? "No matching notes." : "No notes yet."}</p>}
    </div>
  </div>;
}
function PublicNote({ page }: {
    page: Page;
}) {
    const id = useId(), clip = useRef<HTMLDivElement>(null), content = useRef<HTMLDivElement>(null);
    const [expanded, setExpanded] = useState(false), [clipped, setClipped] = useState(false);
    const excerpt = page.text.slice(0, 4000), titled = hasTitle(page.text);
    useLayoutEffect(() => {
        const box = clip.current, inner = content.current;
        if (!box || !inner || expanded)
            return;
        const measure = () => setClipped(page.text.length > excerpt.length || box.scrollHeight > box.clientHeight + 1);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(box);
        observer.observe(inner);
        return () => observer.disconnect();
    }, [page.text, excerpt.length, expanded]);
    return <article className="public-note" data-expanded={expanded || undefined}>
    {titled && <h2>{displayTitle(page)}</h2>}
    <div ref={clip} id={id} className="public-note-clip" data-faded={!expanded && clipped || undefined}>
      <div ref={content}><Preview text={expanded ? page.text : excerpt} from={titled ? 1 : 0} full/></div>
    </div>
    {clipped && <button type="button" data-view-control className="public-note-more" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(value => !value)}>{expanded ? "Show less" : "Show more"}</button>}
  </article>;
}
