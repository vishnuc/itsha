import type { Item } from "../../items.ts";
import type { FieldDef } from "../../planner-fields.ts";
import { fieldText } from "../../planner-fields.ts";
const escape = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
export function printPlan(title: string, subtitle: string, lines: Item[], fields: FieldDef[] = [], group: (it: Item) => string = it => it.section ?? it.day ?? "Plan") {
    const groups = new Map<string, Item[]>();
    for (const it of lines) {
        const key = group(it);
        groups.set(key, [...(groups.get(key) ?? []), it]);
    }
    const frame = document.createElement("iframe");
    frame.title = "Planner print preview";
    frame.style.cssText = "position:fixed;width:1px;height:1px;bottom:0;left:0;border:0;opacity:0;pointer-events:none";
    frame.onload = () => {
        const win = frame.contentWindow;
        if (!win) {
            frame.remove();
            return;
        }
        win.addEventListener("afterprint", () => frame.remove(), { once: true });
        window.setTimeout(() => { win.focus(); win.print(); }, 100);
        window.setTimeout(() => frame.remove(), 300000);
    };
    frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><title>${escape(title)}</title><style>
    @page{size:auto;margin:16mm}*{box-sizing:border-box}body{font:11pt/1.5 system-ui,sans-serif;color:#171717;background:#fff;margin:0}h1{font-size:23pt;line-height:1.15;margin:0 0 5mm;overflow-wrap:anywhere}p{color:#555;margin:0 0 8mm}h2{font-size:12pt;margin:7mm 0 2mm;break-after:avoid}article{display:flex;gap:3mm;padding:3mm 0;border-bottom:.2mm solid #ddd;break-inside:avoid}.box{width:4mm;flex:none}.words{flex:1;min-width:0;overflow-wrap:anywhere}b{font-weight:600}small{display:block;font-size:9pt;color:#555;white-space:pre-wrap}.done b{text-decoration:line-through}footer{font-size:8pt;margin-top:8mm;color:#666}
    </style></head><body><h1>${escape(title)}</h1><p>${escape(subtitle)}</p>${[...groups].map(([name, rows]) => `<section><h2>${escape(name)}</h2>${rows.map(it => {
        const detail = [it.dueAt ? new Date(it.dueAt * 1000).toLocaleDateString() : "", it.time, it.mins ? `${it.mins} min` : "", it.place, it.who, it.qty, it.priority ? `Priority ${it.priority}` : "", ...fields.flatMap(f => it.f?.[f.id] !== undefined ? [`${f.name}: ${fieldText(f, it.f[f.id])}`] : [])].filter(Boolean).join(" · ");
        return `<article class="${it.done ? "done" : ""}"><span class="box">${it.done ? "&#9745;" : "&#9744;"}</span><div class="words"><b>${escape(it.text)}</b>${detail ? `<small>${escape(detail)}</small>` : ""}${it.notes ? `<small>${escape(it.notes)}</small>` : ""}</div></article>`;
    }).join("")}</section>`).join("")}<footer>${lines.length} ${lines.length === 1 ? "item" : "items"} · Itsha</footer></body></html>`;
    document.body.append(frame);
}
