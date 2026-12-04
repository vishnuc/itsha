import { escapeHtml as esc } from "../format.ts";
import { chartNumber, type ChartDoc } from "./model.ts";
export type ChartArt = {
    svg: string;
    width: number;
    height: number;
    notices: string[];
};
const PALETTES = {
    default: ["#276A93", "#B65D35", "#3D8060", "#85599B", "#967021", "#B44969", "#417F89", "#716050", "#565AB0", "#7A8035", "#9C507F", "#50739D"],
    mono: ["#244B73", "#35648C", "#4B7AA1", "#648EAD", "#7CA3BB", "#345969", "#527781", "#73949A", "#355A80", "#597DA0", "#789AB7", "#426D88"],
    warm: ["#A44A32", "#C77835", "#99651C", "#B44861", "#874B33", "#B68C34", "#9B445B", "#C5694C", "#886A3A", "#A26476", "#AA793A", "#8B4F4A"],
    cool: ["#286F8F", "#3F7E63", "#665DA2", "#327A81", "#526BA1", "#79719A", "#43765B", "#537D94", "#426A83", "#6A819E", "#4E7D79", "#706299"],
};
const n = (v: number) => Number(v.toFixed(3));
const short = (v: string, cap = 20) => {
    let units = 0, result = "";
    for (const c of v) {
        units += /[^\u0000-\u024F]/.test(c) ? 2 : 1;
        if (units > cap)
            return `${result}…`;
        result += c;
    }
    return result;
};
const text = (x: number, y: number, value: string, extra = "") => `<text x="${n(x)}" y="${n(y)}" ${extra}>${esc(value)}</text>`;
const line = (x1: number, y1: number, x2: number, y2: number, extra = "") => `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" ${extra}/>`;
function copyLines(value: string, width: number, size: number): string[] {
    if (!value.trim())
        return [];
    const lines: string[] = [];
    for (const paragraph of value.replace(/\s+/g, " ").trim().split("\n")) {
        let line = "", used = 0;
        for (const word of paragraph.split(/(\s+)/)) {
            const measure = (c: string) => (/\s/.test(c) ? .34 : /[ilI.,:;'!]/.test(c) ? .3 : /[MW@%]/.test(c) || c.codePointAt(0)! > 0x2ff ? 1 : .65) * size;
            const advance = Array.from(word).reduce((n, c) => n + measure(c), 0);
            if (line && used + advance > width) {
                lines.push(line.trimEnd());
                line = "";
                used = 0;
            }
            for (const c of word) {
                if (!line && /\s/.test(c))
                    continue;
                if (line && used + measure(c) > width) {
                    lines.push(line);
                    line = "";
                    used = 0;
                }
                line += c;
                used += measure(c);
            }
        }
        lines.push(line.trimEnd());
    }
    return lines;
}
export function chartFormat(value: number, format: string, compact = false): string {
    const options: Intl.NumberFormatOptions = { maximumSignificantDigits: 6, ...(compact && Math.abs(value) >= 1e6 ? { notation: "compact" } : {}) };
    if (format === "percent") {
        options.style = "percent";
        options.maximumFractionDigits = 2;
        delete options.maximumSignificantDigits;
    }
    if (format.startsWith("currency:")) {
        options.style = "currency";
        options.currency = format.slice(9);
        delete options.maximumSignificantDigits;
    }
    return new Intl.NumberFormat("en-US", options).format(value);
}
function niceDomain(low: number, high: number): [
    number,
    number,
    number
] {
    const raw = (high - low) / 5, power = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(m => m * power).find(m => m >= raw * .999) ?? 10 * power;
    const from = Math.floor(low / step + 1e-9) * step, to = Math.ceil(high / step - 1e-9) * step;
    return [from, to > from ? to : from + step, step];
}
function domain(values: number[], min?: number, max?: number, zero = false): [
    number,
    number
] {
    let low = values.length ? Math.min(...values) : 0, high = values.length ? Math.max(...values) : 1;
    if (zero) {
        low = Math.min(0, low);
        high = Math.max(0, high);
    }
    if (low === high) {
        const pad = Math.max(1, Math.abs(low) * .1);
        low -= pad;
        high += pad;
    }
    if (min !== undefined)
        low = min;
    if (max !== undefined)
        high = max;
    if (low >= high) {
        if (min !== undefined)
            high = low + Math.max(1, Math.abs(low) * .1);
        else
            low = high - Math.max(1, Math.abs(high) * .1);
    }
    return [low, high];
}
export function chartSvg(doc: ChartDoc): ChartArt {
    const width = 960, height = 620, notices: string[] = [], pie = doc.kind === "pie" || doc.kind === "donut", bar = doc.kind === "bar";
    const colors = PALETTES[doc.options.palette], color = (i: number) => colors[i % colors.length];
    const labels = doc.rows.map((r, i) => String(r[doc.labelColumn] || (r[doc.labelColumn] === 0 ? "0" : `Row ${i + 1}`)));
    const series = pie ? doc.series.slice(0, 1) : doc.series, names = series.map(i => doc.columns[i] || `Column ${i + 1}`);
    const values = doc.rows.map(row => series.map(i => chartNumber(row[i]))), fmt = (v: number) => chartFormat(v, doc.options.numberFormat);
    if (pie && doc.series.length > 1)
        notices.push("Pie and donut charts use the first selected series.");
    if (doc.options.stacked && !["bar", "column", "area"].includes(doc.kind))
        notices.push("Stacking applies to bar, column and area charts.");
    const missing = values.reduce((s, row) => s + row.filter(v => v === null).length, 0);
    if (missing)
        notices.push(`${missing} blank or non-numeric values are shown as gaps.`);
    const slices = values.map((r, i) => ({ value: r[0] ?? 0, label: labels[i], index: i })).filter(v => v.value > 0);
    if (pie && values.some(r => r[0] !== null && (r[0] ?? 0) < 0))
        notices.push("Pie and donut charts omit negative values.");
    const legend = pie ? slices.map(s => ({ label: s.label, color: color(s.index) })) : names.map((label, i) => ({ label, color: color(i) }));
    const entries = legend.slice(0, 24), legendRows = Math.ceil(entries.length / 4), hasLegend = doc.options.legend !== "none" && !!entries.length;
    if (hasLegend && legend.length > entries.length)
        notices.push(`Legend shows the first ${entries.length} categories; all rows are in the data table.`);
    const legendHeight = hasLegend && doc.options.legend !== "right" ? legendRows * 24 + 20 : 0;
    const titleLines = copyLines(doc.title.trim() || "Data chart", 896, 24), subtitleLines = copyLines(doc.subtitle || "", 896, 14), sourceLines = copyLines(doc.source || "", 896, 11);
    const left = bar ? 144 : 115, headerExtra = (titleLines.length - 1) * 28 + (subtitleLines.length ? 12 + subtitleLines.length * 18 : 0), sourceExtra = sourceLines.length ? 12 + sourceLines.length * 14 : 0, top = 82 + headerExtra + (doc.options.legend === "top" ? legendHeight : 0), right = hasLegend && doc.options.legend === "right" ? 230 : 42;
    const bottom = 96 + sourceExtra + (doc.options.legend === "bottom" ? legendHeight : 0), pw = width - left - right, ph = height - top - bottom;
    let parts = `<rect width="${width}" height="${height}" fill="#FFFFFF"/>`;
    titleLines.forEach((value, i) => { parts += text(32, 38 + i * 28, value, 'font-size="24" font-weight="600"'); });
    subtitleLines.forEach((value, i) => { parts += text(32, 38 + (titleLines.length - 1) * 28 + 26 + i * 18, value, 'font-size="14" fill="#596775"'); });
    sourceLines.forEach((value, i) => { parts += text(32, height - 14 - (sourceLines.length - 1 - i) * 14, value, 'font-size="11" fill="#596775"'); });
    const legendX = doc.options.legend === "right" ? width - 210 : 32, legendY = doc.options.legend === "top" ? 68 + headerExtra : doc.options.legend === "right" ? top + 8 : height - legendHeight + 16 - sourceExtra;
    if (hasLegend)
        parts += entries.map((e, i) => { const x = legendX + (doc.options.legend === "right" ? 0 : i % 4 * 232), y = legendY + (doc.options.legend === "right" ? i : Math.floor(i / 4)) * (doc.options.legend === "right" ? Math.min(22, 500 / entries.length) : 24); return `<rect x="${x}" y="${n(y - 9)}" width="10" height="10" rx="2" fill="${e.color}"/>${text(x + 17, y, short(e.label, doc.options.legend === "right" ? 24 : 28), 'font-size="12"')}`; }).join("");
    const hasValues = pie ? slices.length > 0 : values.some(r => r.some(v => v !== null));
    if (!doc.rows.length || !series.length || !hasValues) {
        const message = !series.length ? "Select a value series" : !doc.rows.length ? "Add data to draw your chart" : pie ? "Add positive values to draw slices" : "Add numeric values to draw your chart";
        parts += text(width / 2, height / 2, message, 'text-anchor="middle" fill="#596775" font-size="18"');
    }
    else if (pie) {
        const total = slices.reduce((sum, s) => sum + s.value, 0), cx = left + pw / 2, cy = top + ph / 2, radius = Math.min(pw, ph) / 2 - 28;
        let angle = -Math.PI / 2;
        for (const s of slices) {
            const sweep = s.value / total * Math.PI * 2, end = angle + sweep, x1 = cx + radius * Math.cos(angle), y1 = cy + radius * Math.sin(angle), x2 = cx + radius * Math.cos(end), y2 = cy + radius * Math.sin(end);
            const title = `<title>${esc(`${s.label}: ${fmt(s.value)} (${(s.value / total * 100).toFixed(1)}%)`)}</title>`;
            parts += sweep >= Math.PI * 2 - 1e-9 ? `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(radius)}" fill="${color(s.index)}">${title}</circle>` : `<path d="M${n(cx)},${n(cy)} L${n(x1)},${n(y1)} A${n(radius)},${n(radius)} 0 ${sweep > Math.PI ? 1 : 0} 1 ${n(x2)},${n(y2)} Z" fill="${color(s.index)}">${title}</path>`;
            angle = end;
        }
        if (doc.kind === "donut")
            parts += `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(radius * .57)}" fill="#FFFFFF"/>`;
        if (doc.options.showValues) {
            angle = -Math.PI / 2;
            for (const s of slices) {
                const sweep = s.value / total * Math.PI * 2, mid = angle + sweep / 2, r = radius * (doc.kind === "donut" ? .78 : .65);
                if (sweep > .16)
                    parts += text(cx + r * Math.cos(mid), cy + r * Math.sin(mid) + 4, fmt(s.value), 'text-anchor="middle" fill="#FFFFFF" font-size="12" font-weight="600" stroke="#17212B" stroke-width="2" paint-order="stroke"');
                angle += sweep;
            }
            if (slices.some(s => s.value / total * Math.PI * 2 <= .16))
                notices.push("Values on tiny slices are available in the data table.");
        }
    }
    else {
        const stacked = doc.options.stacked && ["bar", "column", "area"].includes(doc.kind), low: number[][] = [], high: number[][] = [];
        values.forEach((row, r) => {
            let pos = 0, neg = 0;
            low[r] = [];
            high[r] = [];
            row.forEach((value, s) => {
                const v = value ?? 0, start = stacked ? v >= 0 ? pos : neg : 0;
                low[r][s] = start;
                high[r][s] = start + v;
                if (v >= 0)
                    pos += v;
                else
                    neg += v;
            });
        });
        const all = values.flatMap((row, r) => row.flatMap((v, s) => v === null ? [] : stacked ? [low[r][s], high[r][s]] : [v]));
        const auto = doc.options.axisMin === undefined && doc.options.axisMax === undefined;
        const [vmin, vmax] = (([low, high]) => auto ? niceDomain(low, high) : [low, high, (high - low) / 5])(domain(all, doc.options.axisMin, doc.options.axisMax, ["bar", "column", "area"].includes(doc.kind)));
        const tickStep = auto ? niceDomain(vmin, vmax)[2] : (vmax - vmin) / 5;
        const clipped = all.filter(v => v < vmin || v > vmax).length;
        if (clipped)
            notices.push("Custom axis bounds clip this chart. Check the full values in the data table.");
        const valuePos = (v: number) => { const ratio = Math.max(-1000, Math.min(1000, (v - vmin) / (vmax - vmin))); return bar ? left + ratio * pw : top + ph - ratio * ph; };
        const xValues = doc.rows.map(r => chartNumber(r[doc.labelColumn])), [xmin, xmax] = domain(xValues.filter((v): v is number => v !== null));
        const xPos = (v: number) => left + (v - xmin) / (xmax - xmin) * pw, count = doc.rows.length, step = (bar ? ph : pw) / count;
        const categoryPos = (r: number) => (bar ? top : left) + step * (r + .5);
        for (let tick = 0, ticks = Math.round((vmax - vmin) / tickStep); tick <= ticks; tick++) {
            const v = vmin + tickStep * tick, p = valuePos(v);
            parts += bar ? line(p, top, p, top + ph, 'stroke="#E1E6EA"') + text(p, top + ph + 24, chartFormat(v, doc.options.numberFormat, true), 'text-anchor="middle" font-size="11"') : line(left, p, left + pw, p, 'stroke="#E1E6EA"') + text(left - 10, p + 4, chartFormat(v, doc.options.numberFormat, true), 'text-anchor="end" font-size="11"');
        }
        if (doc.kind === "scatter") {
            for (let i = 0; i <= 5; i++) {
                const v = xmin + (xmax - xmin) * i / 5, x = xPos(v);
                parts += text(x, top + ph + 24, chartFormat(v, "plain", true), 'text-anchor="middle" font-size="11"');
            }
            const invalidX = xValues.filter(v => v === null).length;
            if (invalidX)
                notices.push(`${invalidX} rows have no numeric X value and are omitted.`);
        }
        else {
            const labelWidth = Math.max(0, ...labels.map(label => Array.from(short(label, 12)).reduce((n, c) => n + (/[MW@%]/.test(c) || c.codePointAt(0)! > 0x2ff ? 9 : 6), 0)));
            const every = Math.max(1, Math.ceil((bar ? 16 : labelWidth + 10) / step));
            labels.forEach((label, r) => {
                if (r % every === 0)
                    parts += bar ? text(left - 12, categoryPos(r) + 4, short(label, 18), 'text-anchor="end" font-size="11"') : text(categoryPos(r), top + ph + 24, short(label, 12), 'text-anchor="middle" font-size="11"');
            });
            if (every > 1)
                notices.push("Some category labels are spaced out for readability; the table contains every row.");
        }
        const valueTitle = names.length === 1 ? names[0] : `Values · ${names.join(", ")}`;
        parts += text(left + pw / 2, height - (doc.options.legend === "bottom" ? legendHeight : 0) - 20 - sourceExtra, short(bar ? valueTitle : doc.columns[doc.labelColumn] || "Category", 85), 'text-anchor="middle" font-size="13"');
        parts += `<text transform="translate(20 ${n(top + ph / 2)}) rotate(-90)" text-anchor="middle" font-size="13">${esc(short(bar ? doc.columns[doc.labelColumn] || "Category" : valueTitle, 52))}</text>`;
        const labelStride = Math.max(1, Math.ceil(doc.rows.length * series.length / (bar ? 16 : 24)));
        if (doc.options.showValues && labelStride > 1)
            notices.push("Some value labels are hidden to prevent overlap; the data table contains every value.");
        let marks = "", valueLabels = "", hiddenLabels = 0;
        const occupied: {
            x: number;
            y: number;
            w: number;
            h: number;
        }[] = [];
        const valueText = (x: number, y: number, value: string, extra: string) => {
            const w = Array.from(value).reduce((n, c) => n + (/[MW@%]/.test(c) || c.codePointAt(0)! > 0x2ff ? 10 : 6.5), 0), start = extra.includes('text-anchor="end"') ? x - w : extra.includes('text-anchor="middle"') ? x - w / 2 : x;
            const box = { x: start - 3, y: y - 12, w: w + 6, h: 18 };
            if (box.x < left || box.x + box.w > left + pw || occupied.some(b => box.x < b.x + b.w && box.x + box.w > b.x && box.y < b.y + b.h && box.y + box.h > b.y)) {
                hiddenLabels++;
                return "";
            }
            occupied.push(box);
            return text(x, y, value, extra);
        };
        series.forEach((_, s) => {
            if (doc.kind === "line" || doc.kind === "area") {
                let segment: number[] = [];
                const flush = () => {
                    if (!segment.length)
                        return;
                    const points = segment.map(r => `${n(categoryPos(r))},${n(valuePos(high[r][s]))}`);
                    if (doc.kind === "area") {
                        const base = [...segment].reverse().map(r => `${n(categoryPos(r))},${n(valuePos(low[r][s]))}`);
                        marks += `<path d="M${points.join(" L")} L${base.join(" L")} Z" fill="${color(s)}" fill-opacity=".35"/>`;
                    }
                    marks += `<path d="M${points.join(" L")}" fill="none" stroke="${color(s)}" stroke-width="2.5"/>`;
                    segment = [];
                };
                values.forEach((row, r) => {
                    if (row[s] === null)
                        flush();
                    else
                        segment.push(r);
                });
                flush();
            }
            values.forEach((row, r) => {
                const v = row[s];
                if (v === null || doc.kind === "scatter" && xValues[r] === null)
                    return;
                const title = `<title>${esc(`${labels[r]} · ${names[s]}: ${fmt(v)}`)}</title>`, x = doc.kind === "scatter" ? xPos(xValues[r]!) : categoryPos(r), p = valuePos(high[r][s]);
                if (bar || doc.kind === "column") {
                    const size = step * .78 / (stacked ? 1 : series.length), c = categoryPos(r) - step * .39 + (stacked ? 0 : s * size), zero = valuePos(Math.max(vmin, Math.min(vmax, low[r][s])));
                    marks += bar ? `<rect x="${n(Math.min(p, zero))}" y="${n(c)}" width="${n(Math.abs(p - zero))}" height="${n(Math.max(.2, size - 1))}" fill="${color(s)}">${title}</rect>` : `<rect x="${n(c)}" y="${n(Math.min(p, zero))}" width="${n(Math.max(.2, size - 1))}" height="${n(Math.abs(p - zero))}" fill="${color(s)}">${title}</rect>`;
                    if (doc.options.showValues && (r * series.length + s) % labelStride === 0 && high[r][s] >= vmin && high[r][s] <= vmax)
                        valueLabels += bar ? valueText(Math.max(left + 4, Math.min(left + pw - 4, p + (v < 0 ? -4 : 4))), c + size / 2 + 4, fmt(v), `font-size="10" text-anchor="${p > left + pw - 70 || v < 0 && p > left + 70 ? "end" : "start"}"`) : valueText(c + size / 2, p + (v < 0 ? 13 : -5), fmt(v), 'font-size="10" text-anchor="middle"');
                }
                else {
                    marks += `<circle cx="${n(x)}" cy="${n(p)}" r="${doc.kind === "scatter" ? 4 : 2.5}" fill="${color(s)}">${title}</circle>`;
                    if (doc.options.showValues && (r * series.length + s) % labelStride === 0 && high[r][s] >= vmin && high[r][s] <= vmax)
                        valueLabels += valueText(x + 5, p - 7, fmt(v), 'font-size="10"');
                }
            });
        });
        if (hiddenLabels && labelStride === 1)
            notices.push("Some value labels are hidden to prevent overlap; the data table contains every value.");
        parts += `<svg x="${left}" y="${top}" width="${pw}" height="${ph}" viewBox="${left} ${top} ${pw} ${ph}" overflow="hidden">${marks}</svg>${valueLabels}`;
    }
    const description = `${doc.subtitle || ""} ${doc.source || ""} ${doc.kind} chart. ${pie ? "Slices use the first selected series." : `Label axis: ${doc.columns[doc.labelColumn]}. Value series: ${names.join(", ")}.`} ${doc.rows.length} data rows. ${notices.join(" ")}`;
    return { width, height, notices, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(doc.title || "Data chart")}" style="font-family:system-ui,sans-serif;fill:#17212B"><title>${esc(doc.title || "Data chart")}</title><desc>${esc(description)}</desc>${parts}</svg>` };
}
export function chartDocument(doc: ChartDoc): import("../kit-render.ts").MakerDocument {
    const art = chartSvg(doc), escapeHtml = esc;
    return { title: doc.title || "Data chart", page: { size: "a4", margin: 12 }, html: `<div class="dch-print-art">${art.svg}</div><h2>Data</h2><table><thead><tr>${doc.columns.map(c => `<th>${escapeHtml(c)}</th>`).join("")}</tr></thead><tbody>${doc.rows.map(row => `<tr>${row.map(v => `<td>${escapeHtml(String(v))}</td>`).join("")}</tr>`).join("")}</tbody></table>`, css: ".dch-print-art>svg{display:block;width:100%;height:auto}.dch-print-art{break-inside:avoid}th,td{text-align:left;padding:6px;border-bottom:1px solid #dce1e5;overflow-wrap:anywhere}table{table-layout:fixed;font-size:10px}h2{font-size:15px}" };
}
