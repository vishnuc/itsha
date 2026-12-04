import { escapeHtml as esc, writtenDate } from "../format.ts";
import { sortedEvents, timelineStamp, type TimelineDoc, type TimelineEvent } from "./model.ts";
export type TimelineArt = {
    svg: string;
    width: number;
    height: number;
    pageHeight: number;
    count: number;
};
const PAGE = 1100, n = (v: number) => Number(v.toFixed(2));
const text = (x: number, y: number, value: string, attrs = "") => `<text x="${n(x)}" y="${n(y)}" ${attrs}>${esc(value)}</text>`;
const unit = (c: string) => /[^\u0000-\u024F]/.test(c) ? 2 : 1;
const measure = (s: string) => Array.from(s).reduce((sum, c) => sum + unit(c), 0);
function wrap(value: string, size: number): string[] {
    const result: string[] = [];
    for (const paragraph of [value.replace(/\s+/g, " ").trim()]) {
        let line = "";
        for (const word of paragraph.split(/\s+/).filter(Boolean)) {
            let rest = "";
            if (line && measure(line) + measure(word) + 1 > size) {
                result.push(line);
                line = "";
            }
            for (const c of word) {
                if (measure(rest) + unit(c) > size) {
                    result.push(rest);
                    rest = "";
                }
                rest += c;
            }
            if (rest)
                line += `${line ? " " : ""}${rest}`;
        }
        result.push(line);
    }
    return result;
}
function headingText(value: string, width: number): string {
    const lines = wrap(value, Math.max(35, Math.floor((width - 64) / 10)));
    return lines.map((line, i) => text(32, 32 + i * 23, line, 'font-size="20" font-weight="600"')).join("");
}
const label = (e: TimelineEvent) => `${writtenDate(e.date, "medium")}${e.end ? ` — ${writtenDate(e.end, "medium")}` : ""}`;
function card(e: TimelineEvent, x: number, y: number, width: number, titleLines: string[], noteLines: string[]): string {
    const color = esc(e.color || "#276A93");
    return `<g>${text(x, y + 16, label(e), 'font-size="13" fill="#596775"')}${titleLines.map((s, i) => text(x, y + 43 + i * 23, s, 'font-size="18" font-weight="600"')).join("")}${noteLines.map((s, i) => text(x, y + 49 + titleLines.length * 23 + i * 20, s, 'font-size="14" fill="#425364"')).join("")}<rect x="${n(x)}" y="${n(y + 25)}" width="${Math.min(40, width)}" height="3" fill="${color}"/></g>`;
}
export function timelineSvg(doc: TimelineDoc, paginated = false): TimelineArt {
    const events = sortedEvents(doc), horizontal = doc.orientation === "horizontal" && !paginated;
    const points = Array.from(new Set(events.flatMap(e => [timelineStamp(e.date), ...(e.end ? [timelineStamp(e.end)] : [])]))).sort((a, b) => a - b);
    const first = points[0] ?? 0, last = points[points.length - 1] ?? first;
    const fraction = (stamp: number) => points.length <= 1 ? .5 : doc.scale === "even" ? points.indexOf(stamp) / (points.length - 1) : (stamp - first) / Math.max(1, last - first);
    let width = horizontal ? Math.max(960, Math.min(8000, events.length * 180)) : 960, height = 360, body = "";
    if (events.length && horizontal) {
        const left = 70, right = width - 70, rangeEnds: number[] = [], rangeLane = new Map<string, number>();
        events.filter(e => e.end).forEach(e => {
            const start = timelineStamp(e.date);
            let lane = rangeEnds.findIndex(end => end < start);
            if (lane < 0)
                lane = rangeEnds.length;
            rangeEnds[lane] = timelineStamp(e.end!);
            rangeLane.set(e.id, lane);
        });
        const axis = 125 + rangeEnds.length * 10, position = (stamp: number) => left + fraction(stamp) * (right - left);
        const lanes: number[] = [], laneHeights: number[] = [];
        const cards = events.map(e => {
            const anchor = position(timelineStamp(e.date)), end = e.end ? position(timelineStamp(e.end)) : anchor, x = Math.max(30, Math.min(width - 300, anchor - 100));
            const title = wrap(e.title || "Untitled event", 27), notes = e.note ? wrap(e.note, 37) : [], cardHeight = 72 + title.length * 23 + notes.length * 20;
            let lane = lanes.findIndex(edge => edge + 26 <= x);
            if (lane < 0)
                lane = lanes.length;
            lanes[lane] = x + 270;
            laneHeights[lane] = Math.max(laneHeights[lane] ?? 0, cardHeight);
            return { e, anchor, end, x, lane, title, notes };
        });
        const laneY = laneHeights.map((_, i) => axis + 55 + laneHeights.slice(0, i).reduce((s, v) => s + v + 28, 0));
        height = Math.max(420, axis + 95 + laneHeights.reduce((s, h) => s + h + 28, 0));
        body += `<line x1="${left}" y1="${axis}" x2="${right}" y2="${axis}" stroke="#C8D2DA" stroke-width="2"/>`;
        cards.forEach(c => {
            const y = laneY[c.lane], color = esc(c.e.color || "#276A93");
            if (c.e.end)
                body += `<rect x="${n(c.anchor)}" y="${n(axis - 16 - rangeLane.get(c.e.id)! * 10)}" width="${n(Math.max(4, c.end - c.anchor))}" height="8" rx="4" fill="${color}" fill-opacity=".8"><title>${esc(label(c.e))}</title></rect>`;
            body += `<path d="M${n(c.anchor)},${axis} L${n(c.anchor)},${y - 12} L${n(c.x + 10)},${y - 12}" fill="none" stroke="#C8D2DA"/><circle cx="${n(c.anchor)}" cy="${axis}" r="5" fill="${color}"/>${card(c.e, c.x, y, 270, c.title, c.notes)}`;
        });
        body += text(left, 92, writtenDate(events[0].date, "medium"), 'font-size="13" fill="#596775"');
        if (points.length > 1)
            body += text(right, 92, writtenDate(new Date(last).toISOString().slice(0, 10), "medium"), 'text-anchor="end" font-size="13" fill="#596775"');
    }
    else if (events.length) {
        const rangeEnds: number[] = [], rangeLane = new Map<string, number>();
        events.filter(e => e.end).forEach(e => {
            const start = timelineStamp(e.date), end = timelineStamp(e.end!);
            let lane = rangeEnds.findIndex(v => v < start);
            if (lane < 0)
                lane = rangeEnds.length;
            rangeEnds[lane] = end;
            rangeLane.set(e.id, lane);
        });
        const axis = 72 + rangeEnds.length * 10, cardX = axis + 58;
        width = Math.max(960, cardX + 670);
        const span = Math.max(620, events.length * 115), top = 130, position = (stamp: number) => top + fraction(stamp) * span;
        let bottom = 90;
        const cards = events.map(e => {
            const title = wrap(e.title || "Untitled event", 55), notes = e.note ? wrap(e.note, 76) : [], cardHeight = 78 + title.length * 23 + notes.length * 20;
            const anchor = position(timelineStamp(e.date)), end = e.end ? position(timelineStamp(e.end)) : anchor;
            let y = Math.max(anchor - 22, bottom + 24);
            if (paginated) {
                const offset = y % PAGE;
                if (offset < 36)
                    y += 36 - offset;
                if (y % PAGE + cardHeight > PAGE - 24)
                    y = (Math.floor(y / PAGE) + 1) * PAGE + 36;
            }
            bottom = y + cardHeight;
            return { e, anchor, end, y, title, notes };
        });
        height = Math.max(420, bottom + 40, top + span + 40);
        if (paginated)
            height = Math.ceil(height / PAGE) * PAGE;
        body += `<line x1="${axis}" y1="${top - 20}" x2="${axis}" y2="${n(top + span + 15)}" stroke="#C8D2DA" stroke-width="2"/>`;
        cards.forEach(c => {
            const color = esc(c.e.color || "#276A93");
            if (c.e.end) {
                const x = 40 + rangeLane.get(c.e.id)! * 10;
                body += `<rect x="${x}" y="${n(c.anchor)}" width="6" height="${n(Math.max(5, c.end - c.anchor))}" rx="3" fill="${color}"><title>${esc(`${c.e.title}: ${label(c.e)}`)}</title></rect><path d="M${x + 6},${n(c.anchor)} H${axis}" stroke="${color}" stroke-opacity=".5"/>`;
            }
            body += `<path d="M${axis},${n(c.anchor)} H${axis + 18} L${cardX - 15},${n(c.y + 12)} H${cardX - 4}" fill="none" stroke="#C8D2DA"/><circle cx="${axis}" cy="${n(c.anchor)}" r="5" fill="${color}"/>${card(c.e, cardX, c.y, width - cardX - 30, c.title, c.notes)}`;
        });
    }
    else
        body = text(width / 2, 190, "Add dated events to draw your timeline", 'text-anchor="middle" font-size="18" fill="#596775"');
    const heading = !paginated ? headingText(doc.title || "Timeline", width) : "";
    return { width, height, pageHeight: PAGE, count: events.length, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(doc.title || "Timeline")}" style="font-family:system-ui,sans-serif;fill:#17212B"><title>${esc(doc.title || "Timeline")}</title><desc>${events.length} ${events.length === 1 ? "event" : "events"}, sorted by date. ${doc.scale === "proportional" ? "Axis positions use elapsed calendar time; text is moved to avoid overlap." : "Distinct start and end dates are equally spaced."} Ranges appear as bars. Partial dates anchor to the first day of their year or month.</desc><rect width="${width}" height="${height}" fill="#FFFFFF"/>${heading}${body}</svg>` };
}
export function timelinePages(doc: TimelineDoc): {
    svg: string;
    width: number;
    height: number;
}[] {
    const art = timelineSvg({ ...doc, orientation: "vertical" }, true), pages = Math.max(1, Math.ceil(art.height / art.pageHeight));
    return Array.from({ length: pages }, (_, i) => ({ width: art.width, height: art.pageHeight, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${art.width}" height="${art.pageHeight}" viewBox="0 ${i * art.pageHeight} ${art.width} ${art.pageHeight}" role="img" aria-label="${esc(`${doc.title || "Timeline"}, page ${i + 1}`)}"><rect x="0" y="${i * art.pageHeight}" width="${art.width}" height="${art.pageHeight}" fill="#FFFFFF"/>${art.svg}</svg>` }));
}
export function timelineDocument(doc: TimelineDoc) {
    const pages = timelinePages(doc);
    return { title: doc.title || "Timeline", page: { size: "a4" as const, margin: 10 }, html: pages.map((page, i) => `<section class="tlm-page"><header><strong>${esc(doc.title || "Timeline")}</strong><span>${i + 1} / ${pages.length}</span></header>${page.svg}</section>`).join(""), css: ".tlm-page{break-after:page;break-inside:avoid}.tlm-page:last-child{break-after:auto}.tlm-page header{display:flex;justify-content:space-between;gap:12px;font-size:12px;overflow-wrap:anywhere;margin-bottom:10px}.tlm-page>svg{display:block;width:100%;height:auto}" };
}
export function timelineTextDocument(doc: TimelineDoc) {
    const events = sortedEvents(doc), lines = (value: string) => esc(value).replace(/\n/g, "<br>");
    return { title: doc.title || "Timeline", page: { size: "a4" as const, margin: 20 }, html: `<h1>${esc(doc.title || "Timeline")}</h1>${events.map(event => `<h2>${esc(label(event))}</h2><p><strong>${esc(event.title || "Untitled event")}</strong></p>${event.note ? event.note.split(/\n\s*\n/).filter(p => p.trim()).map(p => `<p>${lines(p)}</p>`).join("") : ""}`).join("")}`, css: "body{font:11pt/1.5 Arial,sans-serif;color:#17212b}h1{font-size:24pt;line-height:1.2;margin:0 0 18pt;overflow-wrap:anywhere}h2{font-size:10pt;color:#596775;margin:18pt 0 5pt;break-after:avoid}p{margin:0 0 8pt;overflow-wrap:anywhere;orphans:3;widows:3}" };
}
