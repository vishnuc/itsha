import { escapeHtml as e } from "../kit-render.ts";
import { cardWebsite } from "../business-card/model.ts";
import type { EmailSignatureDoc } from "./model.ts";
export function signaturePlain(d: EmailSignatureDoc): string { return [d.name, d.job, d.company, d.phone, d.email, d.website, d.address, d.local_3e860f41a5ea, d.disclaimer].filter(Boolean).join("\n"); }
export function signatureHtml(d: EmailSignatureDoc): string {
    const line = (s: string) => e(s).replace(/\r\n|\r|\n/g, "<br>");
    const link = (label: string, url: string) => `<a href="${e(url)}" style="color:${d.accent};text-decoration:none;overflow-wrap:anywhere;word-break:break-word">${line(label)}</a>`;
    const website = cardWebsite(d.website), email = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(d.email) ? `mailto:${encodeURIComponent(d.email).replace(/%40/g, "@")}` : "", phone = /^\+?[\d ()-]{3,40}$/.test(d.phone) ? `tel:${d.phone.replace(/[ ()-]/g, "")}` : "";
    const contact = [d.phone && (phone ? link(d.phone, phone) : line(d.phone)), d.email && (email ? link(d.email, email) : line(d.email)), d.website && (website ? link(d.website, website) : line(d.website)), d.address && line(d.address)].filter(Boolean);
    const local_3e860f41a5ea = d.local_3e860f41a5ea.split(/\r?\n/).map(s => s.trim()).filter(Boolean).map(s => { const url = cardWebsite(s); return url ? link(s, url) : line(s); });
    const name = d.name ? `<strong style="font-size:17px;line-height:1.35;font-weight:600;color:${d.color}">${line(d.name)}</strong>` : "";
    const role = [d.job, d.company].filter(Boolean).map(line).join(d.template === "stacked" ? "<br>" : " · ");
    const logo = d.logo ? `<img src="${e(d.logo)}" alt="Business logo" width="72" style="display:block;width:72px;max-width:100%;height:auto;max-height:72px;object-fit:contain;border:0" referrerpolicy="no-referrer">` : "";
    const details = [name, role, ...contact, ...local_3e860f41a5ea].filter(Boolean).join("<br>");
    const side = d.template === "side-by-side" && !!logo;
    const disclaimer = d.disclaimer ? `<tr><td colspan="${side ? 2 : 1}" style="padding-top:14px;font-size:10px;line-height:1.5;overflow-wrap:anywhere;word-break:break-word;color:${d.color}">${line(d.disclaimer)}</td></tr>` : "";
    const cellStyle = `padding:0;overflow-wrap:anywhere;word-break:break-word`;
    const cells = side ? `<td class="es-logo-cell" width="88" valign="top" style="width:88px;padding:2px 16px 0 0">${logo}</td><td valign="top" style="${cellStyle}">${details}</td>` : `<td valign="top" style="${cellStyle}">${logo && d.template !== "minimal" ? `${logo}<br>` : ""}${details}</td>`;
    return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;table-layout:fixed;width:100%;max-width:600px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.65;color:${d.color}"><tbody><tr>${cells}</tr>${disclaimer}</tbody></table>`;
}
