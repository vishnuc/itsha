import { escapeHtml as esc } from "../kit-render.ts";
import { completeSource, type CitationDoc, type CitationStyle, type Contributor, type PublicationDate, type Source, type StoredSource } from "./model.ts";
type Rich = {
    html: string;
    plain: string;
};
export type FormattedCitation = Rich & {
    id: string;
    inText: string;
    inTextLabel: string;
};
const t = (value: string): Rich => ({ html: esc(value.trim()), plain: value.trim() });
const italic = (value: string): Rich => ({ html: `<i>${esc(value.trim())}</i>`, plain: value.trim() });
const join = (values: (Rich | null | undefined)[], separator = " "): Rich => {
    const parts = values.filter((v): v is Rich => !!v?.plain);
    return { html: parts.map(v => v.html).join(esc(separator)), plain: parts.map(v => v.plain).join(separator) };
};
const sentence = (r: Rich): Rich => !r.plain || /[.!?][”’"']?$/.test(r.plain) ? r : { html: `${r.html}.`, plain: `${r.plain}.` };
const sentences = (values: (Rich | null | undefined)[]) => join(values.filter((v): v is Rich => !!v?.plain).map(sentence));
const quoted = (value: string, single = false): Rich => {
    const title = value.trim() || "[Untitled]", left = single ? "‘" : "“", right = single ? "’" : "”";
    return t(`${left}${single || /[.!?]$/.test(title) ? title : `${title}.`}${right}`);
};
const named = (p: Contributor) => (p.kind === "organisation" ? p.organisation : p.family || p.given).trim();
const people = (list: Contributor[]) => list.filter(p => named(p));
const initials = (value: string) => value.trim().split(/\s+|\.(?=\p{L})/u).filter(Boolean).map(word => word.split("-").filter(Boolean).map(part => `${Array.from(part)[0].toUpperCase()}.`).join("-")).join(" ");
const natural = (p: Contributor, abbreviated = false) => p.kind === "organisation" ? p.organisation.trim() : [abbreviated ? initials(p.given) : p.given.trim(), p.family.trim()].filter(Boolean).join(" ");
const inverted = (p: Contributor, abbreviated = false) => p.kind === "organisation" ? p.organisation.trim() : [p.family.trim(), abbreviated ? initials(p.given) : p.given.trim()].filter(Boolean).join(", ");
const conjunction = (names: string[], word: string, oxford = true): string => names.length < 2 ? names[0] || "" : names.length === 2 ? names.join(` ${word} `) : `${names.slice(0, -1).join(", ")}${oxford ? "," : ""} ${word} ${names[names.length - 1]}`;
function mlaNames(list: Contributor[], editors = false): string {
    const p = people(list), first = p[0] && (editors ? natural(p[0]) : inverted(p[0]));
    return !first ? "" : p.length > 2 ? `${first}, et al.` : p.length === 2 ? `${first}${editors ? " and " : ", and "}${natural(p[1])}` : first;
}
function apaNames(list: Contributor[], editors = false): string {
    const p = people(list), names = p.map(person => editors ? natural(person, true) : inverted(person, true));
    return names.length > 20 ? `${names.slice(0, 19).join(", ")}, … ${names[names.length - 1]}` : names.length === 2 ? names.join(editors ? " & " : ", & ") : conjunction(names, "&");
}
function chicagoNames(list: Contributor[], editors = false): string {
    const p = people(list), names = p.map((person, i) => i === 0 && !editors ? inverted(person) : natural(person));
    if (names.length === 2 && !editors && p[0].kind === "person" && p[0].family.trim() && p[0].given.trim())
        return `${names[0]}, and ${names[1]}`;
    return names.length > 10 ? `${names.slice(0, 7).join(", ")}, et al.` : conjunction(names, "and");
}
function harvardNames(list: Contributor[]): string {
    const p = people(list), names = p.map(person => inverted(person, true));
    return names.length > 3 ? `${names[0]} et al.` : conjunction(names, "and", false);
}
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MLA_MONTHS = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."];
const yearOf = (date: PublicationDate) => /^\d{4}$/.test(date.year) && date.year !== "0000" ? date.year : "n.d.";
const labelledYear = (s: Source, suffix: string) => `${yearOf(s.published)}${suffix && yearOf(s.published) === "n.d." ? "-" : ""}${suffix}`;
function dateText(date: PublicationDate, style: "mla" | "apa" | "chicago" | "harvard"): string {
    const year = yearOf(date);
    if (year === "n.d." || !date.month)
        return year;
    const index = Number(date.month) - 1, day = Number(date.day) > 0 ? String(Number(date.day)) : "";
    if (style === "mla")
        return [day, MLA_MONTHS[index], year].filter(Boolean).join(" ");
    if (style === "harvard")
        return [day, MONTHS[index], year].filter(Boolean).join(" ");
    return `${MONTHS[index]}${day ? ` ${day}` : ""}, ${year}`;
}
const accessedText = (s: Source, style: "mla" | "harvard" | "chicago") => {
    if (!s.accessed)
        return "";
    const [year, month, day] = s.accessed.split("-");
    return dateText({ year, month, day }, style);
};
export function doiUrl(value: string): string {
    const doi = value.trim().replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i, "");
    return /^10\.\d{4,9}\/[^\s<>]+$/i.test(doi) ? `https://doi.org/${doi}` : "";
}
const webUrl = (value: string) => {
    try {
        const u = new URL(value.trim());
        return ["http:", "https:"].includes(u.protocol) && !u.username && !u.password ? u.href : "";
    }
    catch {
        return "";
    }
};
const linked = (url: string, display = url): Rich => ({ html: `<a href="${esc(url)}" rel="noreferrer">${esc(display)}</a>`, plain: display });
const location = (s: Source): Rich | null => { const url = doiUrl(s.doi) || webUrl(s.url); return url ? linked(url) : null; };
const titleOf = (s: Source) => s.title.trim() || "[Untitled]";
const same = (a: string, b: string) => a.trim().toLocaleLowerCase("en") === b.trim().toLocaleLowerCase("en");
const authorIsPublisher = (s: Source) => { const p = people(s.authors); return p.length === 1 && p[0].kind === "organisation" && same(p[0].organisation, s.publisher); };
function edition(value: string, harvard = false): string {
    let e = value.trim().replace(/(?:^|\s+)(?:edition|edn?\.?)$/i, "").trim();
    if (!e)
        return "";
    if (/^\d+$/.test(e)) {
        const n = Number(e), suffix = n % 100 >= 11 && n % 100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] || "th";
        e = `${e}${suffix}`;
    }
    return `${e} ${harvard ? "edn." : "ed."}`;
}
const pages = (value: string) => value.trim().replace(/^pp?\.?(?:\s+|(?=\d))/i, "").replace(/(\d)\s*-\s*(?=[A-Za-z]?\d)/g, "$1–");
const pageLabel = (value: string) => `${/[–,\-]/.test(pages(value)) ? "pp." : "p."} ${pages(value)}`;
function mla(s: Source): Rich {
    const author = authorIsPublisher(s) && ["book", "report", "web"].includes(s.type) ? "" : mlaNames(s.authors) || (["book", "report"].includes(s.type) && people(s.editors).length ? `${mlaNames(s.editors)}, ${people(s.editors).length === 1 ? "editor" : "editors"}` : ""), standalone = s.type === "book" || s.type === "report";
    const title = standalone ? italic(titleOf(s)) : quoted(titleOf(s));
    const details: Rich[] = [];
    if (s.container && !standalone)
        details.push(italic(s.container));
    if (s.type === "chapter" && mlaNames(s.editors, true))
        details.push(t(`edited by ${mlaNames(s.editors, true)}`));
    if (["book", "chapter"].includes(s.type) && s.edition)
        details.push(t(edition(s.edition)));
    if (["journal", "newspaper"].includes(s.type)) {
        if (s.volume)
            details.push(t(`vol. ${s.volume}`));
        if (s.issue)
            details.push(t(`no. ${s.issue}`));
    }
    if (s.type === "report" && s.reportNumber)
        details.push(t(`Report no. ${s.reportNumber}`));
    if (["book", "chapter", "report", "web", "video"].includes(s.type) && s.publisher && !same(s.publisher, s.container))
        details.push(t(s.publisher));
    if (yearOf(s.published) !== "n.d.")
        details.push(t(dateText(s.published, "mla")));
    if (["chapter", "journal", "newspaper"].includes(s.type) && s.pages)
        details.push(t(pageLabel(s.pages)));
    const url = doiUrl(s.doi) || webUrl(s.url);
    if (url)
        details.push(linked(url, doiUrl(s.doi) ? url : url.replace(/^https?:\/\//, "")));
    return sentences([author ? t(author) : null, title, join(details, ", "), url && s.accessed ? t(`Accessed ${accessedText(s, "mla")}`) : null]);
}
function apa(s: Source, suffix: string): Rich {
    const author = apaNames(s.authors) || (["book", "report"].includes(s.type) && people(s.editors).length ? `${apaNames(s.editors)} (${people(s.editors).length === 1 ? "Ed." : "Eds."})` : ""), standalone = ["book", "report", "web", "video"].includes(s.type);
    let main = standalone ? italic(titleOf(s)) : t(titleOf(s));
    if (s.type === "book" && s.edition)
        main = join([main, t(`(${edition(s.edition)})`)]);
    if (s.type === "report" && s.reportNumber)
        main = join([main, t(`(Report No. ${s.reportNumber})`)]);
    if (s.type === "video")
        main = join([main, t("[Video]")]);
    const date = ["web", "video", "newspaper", "report"].includes(s.type) && s.published.month && yearOf(s.published) !== "n.d." ? `${labelledYear(s, suffix)}, ${MONTHS[Number(s.published.month) - 1]}${Number(s.published.day) > 0 ? ` ${Number(s.published.day)}` : ""}` : labelledYear(s, suffix);
    const lead = author ? [join([sentence(t(author)), t(`(${date})`)]), main] : [main, t(`(${date})`)];
    const details: Rich[] = [];
    if (s.type === "chapter") {
        const editors = apaNames(s.editors, true), parts = [s.edition ? edition(s.edition) : "", s.pages ? `pp. ${pages(s.pages)}` : ""].filter(Boolean);
        details.push(join([t(editors ? `In ${editors} (${people(s.editors).length === 1 ? "Ed." : "Eds."}),` : "In"), s.container ? italic(s.container) : null, parts.length ? t(`(${parts.join(", ")})`) : null]));
    }
    if (["journal", "newspaper"].includes(s.type)) {
        const periodical = italic([s.container, s.volume].filter(Boolean).join(", "));
        const issue = s.issue ? t(`(${s.issue})`) : null;
        const volumeIssue = join([periodical, issue], s.volume ? "" : " ");
        details.push(join([volumeIssue, s.pages ? t(pages(s.pages)) : null], ", "));
    }
    if (["book", "chapter", "report"].includes(s.type) && s.publisher && !authorIsPublisher(s))
        details.push(t(s.publisher));
    if (["web", "video"].includes(s.type) && s.container && !people(s.authors).some(p => same(natural(p), s.container)))
        details.push(t(s.container));
    return join([sentences([...lead, ...details]), location(s)]);
}
function chicago(s: Source, notes: boolean, suffix: string): Rich {
    const author = chicagoNames(s.authors) || (["book", "report"].includes(s.type) && people(s.editors).length ? `${chicagoNames(s.editors)}, ${people(s.editors).length === 1 ? "ed." : "eds."}` : ""), main = ["book", "report"].includes(s.type) ? italic(titleOf(s)) : quoted(titleOf(s));
    const lead: Rich[] = author ? [t(author)] : [];
    if (!notes && author)
        lead.push(t(labelledYear(s, suffix)));
    lead.push(main);
    if (!notes && !author)
        lead.push(t(labelledYear(s, suffix)));
    const details: Rich[] = [], imprint = [s.place.trim(), s.publisher.trim()].filter(Boolean).join(": ");
    if (s.type === "chapter") {
        const book = join([t("In"), s.container ? italic(s.container) : null]);
        details.push(join([book, chicagoNames(s.editors, true) ? t(`edited by ${chicagoNames(s.editors, true)}`) : null, s.pages ? t(pages(s.pages)) : null], ", "));
    }
    if (["journal", "newspaper"].includes(s.type)) {
        if (s.type === "journal") {
            let periodical = join([s.container ? italic(s.container) : null, s.volume ? t(s.volume) : null]);
            if (s.issue)
                periodical = join([periodical, t(`${notes ? "no. " : ""}${s.issue}`)], notes ? ", " : " (");
            if (s.issue && !notes)
                periodical = { html: `${periodical.html})`, plain: `${periodical.plain})` };
            if (notes)
                periodical = join([periodical, t(`(${yearOf(s.published)})`)]);
            if (s.pages)
                periodical = join([periodical, t(pages(s.pages))], ": ");
            details.push(periodical);
        }
        else
            details.push(join([s.container ? italic(s.container) : null, t(dateText(s.published, "chicago"))], ", "));
    }
    if (["book", "chapter"].includes(s.type) && s.edition)
        details.push(t(edition(s.edition)));
    if (s.type === "report" && s.reportNumber)
        details.push(t(`Report no. ${s.reportNumber}`));
    if (["book", "chapter", "report"].includes(s.type))
        details.push(t([imprint, notes ? yearOf(s.published) : ""].filter(Boolean).join(", ")));
    if (["web", "video"].includes(s.type)) {
        if (s.container || s.type === "video")
            details.push(t(s.type === "video" ? `${s.container ? `${s.container} video` : "Online video"}` : s.container));
        if (s.publisher && !same(s.publisher, s.container))
            details.push(t(s.publisher));
        if (notes || yearOf(s.published) !== "n.d.")
            details.push(t(dateText(s.published, "chicago")));
    }
    return sentences([...lead, ...details, s.accessed && webUrl(s.url) && yearOf(s.published) === "n.d." ? t(`Accessed ${accessedText(s, "chicago")}`) : null, location(s)]);
}
function harvard(s: Source, suffix: string): Rich {
    const author = harvardNames(s.authors), article = ["chapter", "journal", "newspaper"].includes(s.type);
    let main = article ? quoted(titleOf(s), true) : italic(titleOf(s));
    if (s.type === "video")
        main = join([main, t("[Online video]")]);
    if (s.type === "report" && s.reportNumber)
        main = join([main, t(`(${s.reportNumber})`)]);
    const date = t(`(${labelledYear(s, suffix)})`), prefix = author ? join([t(author), date, main]) : join([main, date]);
    const details: Rich[] = [];
    if (s.type === "chapter") {
        const editors = harvardNames(s.editors);
        details.push(join([t(editors ? `in ${editors} (${people(s.editors).length === 1 ? "ed." : "eds."})` : "in"), s.container ? italic(s.container) : null]));
    }
    if (["journal", "newspaper"].includes(s.type)) {
        const volume = `${s.volume}${s.issue ? `(${s.issue})` : ""}`;
        details.push(join([s.container ? italic(s.container) : null, t(volume), s.type === "newspaper" && s.published.month ? t([Number(s.published.day) > 0 ? String(Number(s.published.day)) : "", MONTHS[Number(s.published.month) - 1]].filter(Boolean).join(" ")) : null, s.pages ? t(pageLabel(s.pages)) : null], ", "));
    }
    const first = article && details.length ? join([prefix, details.shift()], ", ") : prefix;
    if (["book", "chapter"].includes(s.type) && s.edition)
        details.push(t(edition(s.edition, true)));
    if (["book", "chapter", "report"].includes(s.type)) {
        const imprint = [s.place.trim(), s.publisher.trim()].filter(Boolean).join(": ");
        const publication = [imprint, s.type === "chapter" && s.pages ? pageLabel(s.pages) : ""].filter(Boolean).join(", ");
        if (publication)
            details.push(t(publication));
    }
    const url = location(s);
    return sentences([first, ...details, url ? join([t("Available at:"), url, !doiUrl(s.doi) && s.accessed ? t(`(Accessed: ${accessedText(s, "harvard")})`) : null]) : null]);
}
function inText(s: Source, style: CitationStyle, suffix: string): string {
    const contributors = people(s.authors).length ? s.authors : ["book", "report"].includes(s.type) ? s.editors : [];
    const p = style === "mla9" && authorIsPublisher(s) && ["book", "report", "web"].includes(s.type) ? [] : people(contributors), names = p.map(named), noAuthor = titleOf(s);
    let author: string;
    if (!names.length)
        author = ["book", "report", "video"].includes(s.type) ? noAuthor : `“${noAuthor}”`;
    else if (style === "mla9")
        author = names.length > 2 ? `${names[0]} et al.` : conjunction(names, "and", false);
    else if (style === "apa7")
        author = names.length > 2 ? `${names[0]} et al.` : conjunction(names, "&", false);
    else
        author = names.length > 3 ? `${names[0]} et al.` : conjunction(names, "and", style !== "harvard");
    const page = pages(s.locator), year = labelledYear(s, suffix);
    if (style === "mla9")
        return `(${author}${page ? ` ${page}` : ""})`;
    if (style === "chicago-nb") {
        const title = ["book", "report"].includes(s.type) ? titleOf(s) : `“${titleOf(s)}”`;
        return sentence(t([names.length ? author : "", title, page].filter(Boolean).join(", "))).plain;
    }
    if (style === "chicago-ad")
        return `(${author} ${year}${page ? `, ${page}` : ""})`;
    return `(${author}, ${year}${page ? `, ${pageLabel(page)}` : ""})`;
}
export function formatSource(input: StoredSource, style: CitationStyle, suffix = ""): FormattedCitation {
    const source = completeSource(input);
    const rich = style === "mla9" ? mla(source) : style === "apa7" ? apa(source, suffix) : style === "harvard" ? harvard(source, suffix) : chicago(source, style === "chicago-nb", suffix);
    return { ...rich, id: source.id, inText: inText(source, style, suffix), inTextLabel: style === "chicago-nb" ? "Short note" : "In-text citation" };
}
const sortTitle = (value: string) => value.trim().replace(/^(?:a|an|the)\s+/i, "");
export function sortSources(sources: StoredSource[], style: CitationStyle = "apa7"): StoredSource[] {
    const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true });
    const contributors = (s: StoredSource) => people(s.authors ?? []).length ? people(s.authors ?? []) : ["book", "report"].includes(s.type) ? people(s.editors ?? []) : [];
    const authorKey = (s: StoredSource) => (style === "mla9" && ["book", "report", "web"].includes(s.type) && authorIsPublisher(completeSource(s)) ? [] : contributors(s)).map(p => `${named(p)} ${p.kind === "person" ? p.given : ""}`);
    const year = (s: StoredSource) => yearOf(s.published ?? { year: "", month: "", day: "" });
    return [...sources].sort((a, b) => {
        const ak = authorKey(a), bk = authorKey(b);
        if (!ak.length || !bk.length) {
            const order = collator.compare(ak[0] || sortTitle(a.title), bk[0] || sortTitle(b.title));
            if (order)
                return order;
        }
        for (let i = 0; i < Math.min(ak.length, bk.length); i++) {
            const order = collator.compare(ak[i], bk[i]);
            if (order)
                return order;
        }
        return ak.length - bk.length || (style === "mla9" || style === "chicago-nb" ? 0 : (year(a) === "n.d." ? year(b) === "n.d." ? 0 : -1 : year(b) === "n.d." ? 1 : collator.compare(year(a), year(b)))) || collator.compare(sortTitle(a.title), sortTitle(b.title)) || collator.compare(a.id, b.id);
    });
}
const alphabeticSuffix = (index: number): string => {
    let n = index + 1, suffix = "";
    while (n > 0) {
        n--;
        suffix = String.fromCharCode(97 + n % 26) + suffix;
        n = Math.floor(n / 26);
    }
    return suffix;
};
export function formatCitations(doc: CitationDoc): FormattedCitation[] {
    const sorted = sortSources(doc.sources, doc.style).map(completeSource), groups = new Map<string, Source[]>();
    const key = (s: Source) => { const names = people(s.authors).length ? people(s.authors) : ["book", "report"].includes(s.type) ? people(s.editors) : []; return JSON.stringify([names.map(p => p.kind === "organisation" ? [p.kind, p.organisation.trim().toLocaleLowerCase("en")] : [p.kind, p.given.trim().toLocaleLowerCase("en"), p.family.trim().toLocaleLowerCase("en")]), names.length ? "" : sortTitle(s.title), yearOf(s.published)]); };
    for (const s of sorted) {
        const k = key(s);
        groups.set(k, [...(groups.get(k) ?? []), s]);
    }
    for (const peers of groups.values())
        peers.sort((a, b) => sortTitle(a.title).localeCompare(sortTitle(b.title), "en", { sensitivity: "base" }) || a.id.localeCompare(b.id));
    return sorted.map(s => { const peers = groups.get(key(s))!; return formatSource(s, doc.style, doc.style !== "mla9" && doc.style !== "chicago-nb" && peers.length > 1 ? alphabeticSuffix(peers.indexOf(s)) : ""); });
}
