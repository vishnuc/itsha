import { escapeHtml as esc, type MakerDocument } from "../kit-render.ts";
import { ACCENTS, type MonthDate, type ResumeDoc } from "./model.ts";
export function resumeDate(date: MonthDate, format: ResumeDoc["dateFormat"]): string {
    if (!/^\d{4}$/.test(date.year) || date.year === "0000")
        return "";
    if (!date.month || format === "year")
        return date.year;
    return format === "numeric" ? `${date.month}/${date.year}` : `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(date.month) - 1]} ${date.year}`;
}
const safeLink = (value: string) => {
    try {
        const u = new URL(value);
        return ["https:", "http:"].includes(u.protocol) && !u.username && !u.password ? u.href : "";
    }
    catch {
        return "";
    }
};
const link = (value: string, label = value) => { const url = safeLink(value); return url ? `<a href="${esc(url)}" rel="noreferrer">${esc(label)}</a>` : esc(label); };
type Block = {
    html: string;
    plain: string;
};
function blocks(doc: ResumeDoc): Block[] {
    const result: Block[] = [], dates = (p: {
        start: MonthDate;
        end: MonthDate;
        present: boolean;
    }) => [resumeDate(p.start, doc.dateFormat), p.present ? "Present" : resumeDate(p.end, doc.dateFormat)].filter(Boolean).join(" – ");
    const paragraph = (value: string) => esc(value).replace(/\n/g, "<br>");
    const bullets = (items: {
        text: string;
    }[]) => items.filter(b => b.text.trim()).map(b => b.text);
    const entry = (heading: string, detail: string[], points: string[] = [], extra = ""): Block => {
        const plain = [heading, ...detail.filter(Boolean), ...points.map(p => `• ${p}`)].filter(Boolean).join("\n");
        return { plain, html: `<article class="rs-entry">${heading ? `<h3>${esc(heading)}</h3>` : ""}${detail.filter(Boolean).map(d => `<p>${paragraph(d)}</p>`).join("")}${extra}${points.length ? `<ul>${points.map(p => `<li>${paragraph(p)}</li>`).join("")}</ul>` : ""}</article>` };
    };
    for (const section of doc.sections) {
        if (!section.visible)
            continue;
        const rows: Block[] = [];
        switch (section.kind) {
            case "contact": {
                const c = doc.contact, contact = [c.email, c.phone, c.location].filter(Boolean), links = c.links.filter(l => l.url.trim());
                result.push({ plain: [c.name, c.headline, contact.join(" | "), ...links.map(l => l.label ? `${l.label}: ${l.url}` : l.url)].filter(Boolean).join("\n"), html: `<header class="rs-contact">${c.name ? `<h1>${esc(c.name)}</h1>` : ""}${c.headline ? `<p class="rs-headline">${esc(c.headline)}</p>` : ""}${contact.length ? `<p>${contact.map(esc).join(" · ")}</p>` : ""}${links.length ? `<p>${links.map(l => link(l.url, l.label ? `${l.label}: ${l.url}` : l.url)).join(" · ")}</p>` : ""}</header>` });
                continue;
            }
            case "summary":
                if (doc.summary.trim())
                    rows.push(entry("", [doc.summary]));
                break;
            case "experience":
                for (const e of doc.experience.filter(e => e.role.trim() || e.organisation.trim() || e.bullets.some(b => b.text.trim())))
                    rows.push(entry(e.role, [[e.organisation, e.location].filter(Boolean).join(" · "), dates(e)], bullets(e.bullets)));
                break;
            case "education":
                for (const e of doc.education.filter(e => e.school.trim() || e.qualification.trim() || e.field.trim() || e.details.trim()))
                    rows.push(entry(e.school, [[e.qualification, e.field].filter(Boolean).join(", "), dates(e), e.grade ? `Grade: ${e.grade}` : "", e.details]));
                break;
            case "skills":
                for (const s of doc.skills.filter(s => s.skills.trim()))
                    rows.push(entry(s.name, [s.skills]));
                break;
            case "projects":
                for (const p of doc.projects.filter(p => p.name.trim() || p.link.trim() || p.bullets.some(b => b.text.trim()))) {
                    const row = entry(p.name, [dates(p)], bullets(p.bullets), p.link ? `<p>${link(p.link)}</p>` : "");
                    row.plain = [p.name, dates(p), p.link, ...bullets(p.bullets).map(b => `• ${b}`)].filter(Boolean).join("\n");
                    rows.push(row);
                }
                break;
            case "certifications":
                for (const c of doc.certifications.filter(c => c.name.trim() || c.issuer.trim())) {
                    const row = entry(c.name, [c.issuer, resumeDate(c.date, doc.dateFormat)], [], c.link ? `<p>${link(c.link)}</p>` : "");
                    row.plain = [row.plain, c.link].filter(Boolean).join("\n");
                    rows.push(row);
                }
                break;
            case "languages":
                for (const l of doc.languages.filter(l => l.name.trim()))
                    rows.push(entry(l.name, [l.level]));
                break;
            case "custom":
                if (bullets(section.bullets).length)
                    rows.push(entry("", [], bullets(section.bullets)));
                break;
        }
        const nonempty = rows.filter(r => r.plain.trim());
        if (!nonempty.length)
            continue;
        const heading = section.heading || "Additional information";
        result.push({ html: `<section class="rs-first"><h2>${esc(heading)}</h2>${nonempty[0].html}</section>`, plain: `${heading}\n${nonempty[0].plain}` }, ...nonempty.slice(1));
    }
    return result;
}
export function resumePlainText(doc: ResumeDoc): string { return blocks(doc).map(b => b.plain).filter(Boolean).join("\n\n"); }
export function resumeDocument(doc: ResumeDoc): MakerDocument {
    const accent = ACCENTS.find(a => a.value === doc.accent)!.color, size = { small: 10, medium: 11, large: 12 }[doc.fontSize];
    return { title: doc.title, html: blocks(doc).map(b => b.html).join(""), page: { size: doc.page, margin: doc.template === "compact" ? 12 : 16 }, css: `
    body{font-family:${doc.template === "classic" ? 'Georgia,"Times New Roman",serif' : 'Arial,Helvetica,sans-serif'};font-size:${size}pt;line-height:${doc.template === "compact" ? 1.25 : 1.45};color:#17212b}h1,h2,h3,p,ul{margin:0}p,li,h1,h2,h3{overflow-wrap:anywhere}a{text-decoration:none}h1{font-size:${size * 2.2}pt;line-height:1.2;font-weight:700}h2{font-size:${size + 1}pt;letter-spacing:.035em;color:${accent};margin:15pt 0 6pt;${doc.template === "modern" ? `border-bottom:1px solid ${accent};padding-bottom:4pt;` : ""}}h3{font-size:inherit;font-weight:700;margin-bottom:2pt}.rs-contact{break-inside:avoid;margin-bottom:12pt}.rs-contact p{margin-top:4pt}.rs-headline{font-size:${size + 2}pt}.rs-entry{break-inside:avoid;margin-bottom:${doc.template === "compact" ? 6 : 9}pt}.rs-first{break-inside:avoid}ul{padding-left:16pt;margin-top:4pt}li{margin:2pt 0;break-inside:avoid}p{white-space:normal}h2{break-after:avoid}
  ` };
}
