export const STYLES = [{ value: "mla9", label: "MLA 9" }, { value: "apa7", label: "APA 7" }, { value: "chicago-ad", label: "Chicago 17 · Author-date" }, { value: "chicago-nb", label: "Chicago 17 · Notes and bibliography" }, { value: "harvard", label: "Harvard · Cite Them Right" }] as const;
export type CitationStyle = typeof STYLES[number]["value"];
export const SOURCE_TYPES = [{ value: "book", label: "Book" }, { value: "chapter", label: "Chapter in an edited book" }, { value: "journal", label: "Journal article" }, { value: "newspaper", label: "Newspaper or magazine article" }, { value: "web", label: "Web page" }, { value: "video", label: "Online video" }, { value: "report", label: "Report" }] as const;
export type SourceType = typeof SOURCE_TYPES[number]["value"];
export type Contributor = {
    id: string;
    kind: "person" | "organisation";
    given: string;
    family: string;
    organisation: string;
};
export type PublicationDate = {
    year: string;
    month: string;
    day: string;
};
export type Source = {
    id: string;
    type: SourceType;
    authors: Contributor[];
    editors: Contributor[];
    title: string;
    container: string;
    edition: string;
    volume: string;
    issue: string;
    pages: string;
    publisher: string;
    place: string;
    published: PublicationDate;
    url: string;
    doi: string;
    accessed: string;
    reportNumber: string;
    locator: string;
};
export type StoredSource = Pick<Source, "id" | "type" | "title"> & Partial<Omit<Source, "id" | "type" | "title">>;
export type CitationDoc = {
    v: 1;
    title: string;
    name: string;
    style: CitationStyle;
    page: "a4" | "letter";
    sources: StoredSource[];
};
export const PEOPLE_MAX = 256;
export const headingFor = (style: CitationStyle): string => style === "mla9" ? "Works Cited" : style === "chicago-nb" ? "Bibliography" : "References";
export function emptySource(id: string): Source {
    return { id, type: "book", authors: [], editors: [], title: "", container: "", edition: "", volume: "", issue: "", pages: "", publisher: "", place: "", published: { year: "", month: "", day: "" }, url: "", doi: "", accessed: "", reportNumber: "", locator: "" };
}
export function completeSource(source: StoredSource): Source { return { ...emptySource(source.id), ...source }; }
const TEXT_FIELDS = ["container", "edition", "volume", "issue", "pages", "publisher", "place", "url", "doi", "accessed", "reportNumber", "locator"] as const;
function compactSource(source: Source): StoredSource {
    const stored: StoredSource = { id: source.id, type: source.type, title: source.title };
    for (const key of TEXT_FIELDS)
        if (source[key])
            stored[key] = source[key];
    if (source.authors.length)
        stored.authors = source.authors;
    if (source.editors.length)
        stored.editors = source.editors;
    if (source.published.year || source.published.month || source.published.day)
        stored.published = source.published;
    return stored;
}
const record = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const text = (v: unknown, cap: number) => typeof v === "string" ? v.slice(0, cap) : "";
const array = (v: unknown, cap: number): unknown[] => Array.isArray(v) ? v.slice(0, cap) : [];
const oneOf = <T extends string>(v: unknown, values: readonly T[], fallback: T): T => values.includes(v as T) ? v as T : fallback;
const fullDate = (v: unknown): string => {
    if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v) || v.startsWith("0000"))
        return "";
    const stamp = Date.parse(`${v}T00:00:00Z`);
    return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === v ? v : "";
};
function publication(v: unknown): PublicationDate {
    const p = record(v), y = text(p.year, 4), m = text(p.month, 2), d = text(p.day, 2);
    const year = /^\d{0,4}$/.test(y) && y !== "0000" ? y : "", month = /^(0[1-9]|1[0-2])$/.test(m) ? m : "";
    const day = /^\d{0,2}$/.test(d) && Number(d) <= 31 && d !== "00" ? d : "";
    if (year.length === 4 && month && day && Number(day) > 0 && !fullDate(`${year}-${month}-${day.padStart(2, "0")}`))
        return { year, month, day: "" };
    return { year, month, day };
}
export function readCitations(raw: unknown): CitationDoc {
    const o = record(raw), used = new Set<string>();
    const id = (v: unknown, prefix: string, index: number) => {
        const proposed = text(v, 48), base = prefix.slice(0, 36);
        let key = /^[a-zA-Z0-9_-]{1,48}$/.test(proposed) ? proposed : `${base}-${index}`;
        for (let n = index; used.has(key); n++)
            key = `${base}-${n}`;
        used.add(key);
        return key;
    };
    const people = (v: unknown, prefix: string): Contributor[] => array(v, PEOPLE_MAX).map((value, i) => {
        const p = record(value), kind = oneOf(p.kind, ["person", "organisation"] as const, "person");
        return { id: id(p.id, prefix, i), kind, given: text(p.given, 70), family: text(p.family, 80), organisation: text(p.organisation, 140) };
    });
    const style = oneOf(o.style, STYLES.map(s => s.value), "mla9"), name = text(o.name, 120);
    return {
        v: 1, title: [name.trim(), headingFor(style)].filter(Boolean).join(" — "), name, style, page: oneOf(o.page, ["a4", "letter"] as const, "a4"),
        sources: array(o.sources, 80).map((v, i) => {
            const s = record(v), key = id(s.id, "source", i);
            return compactSource({ id: key, type: oneOf(s.type, SOURCE_TYPES.map(t => t.value), "book"), authors: people(s.authors, `${key}-a`), editors: people(s.editors, `${key}-e`), title: text(s.title, 260), container: text(s.container, 180), edition: text(s.edition, 40), volume: text(s.volume, 30), issue: text(s.issue, 30), pages: text(s.pages, 60), publisher: text(s.publisher, 140), place: text(s.place, 100), published: publication(s.published), url: text(s.url, 700), doi: text(s.doi, 240), accessed: fullDate(s.accessed), reportNumber: text(s.reportNumber, 70), locator: text(s.locator, 40) });
        }),
    };
}
export const SOURCE_FIELDS: Record<SourceType, readonly string[]> = {
    book: ["edition", "publisher", "place"],
    chapter: ["container", "editors", "edition", "pages", "publisher", "place"],
    journal: ["container", "volume", "issue", "pages"],
    newspaper: ["container", "volume", "issue", "pages"],
    web: ["container", "publisher"],
    video: ["container", "publisher"],
    report: ["publisher", "place", "reportNumber"],
};
export function sourceChecks(source: Source): string[] {
    const checks: string[] = [];
    if (!source.title.trim())
        checks.push("Add the source title.");
    if (["chapter", "journal", "newspaper"].includes(source.type) && !source.container.trim())
        checks.push(source.type === "chapter" ? "Add the containing book title." : "Add the publication title.");
    if (["book", "chapter", "report"].includes(source.type) && !source.publisher.trim())
        checks.push("Publisher is missing; add it if known.");
    if (!source.authors.some(p => (p.kind === "organisation" ? p.organisation : p.family || p.given).trim()) && !source.editors.length)
        checks.push("No author recorded; the reference starts with its title.");
    if (!source.published.year)
        checks.push("No publication year recorded. MLA leaves it out; other styles use n.d.");
    if (source.url && !/^https?:\/\/[^\s]+$/i.test(source.url.trim()))
        checks.push("Check the source URL; use a complete http or https address.");
    return checks;
}
export function duplicateSourceIds(sources: StoredSource[]): Set<string> {
    const seen = new Map<string, string>(), duplicates = new Set<string>();
    for (const stored of sources) {
        const s = completeSource(stored), doi = s.doi.trim().replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i, "").toLowerCase();
        const key = doi ? `doi:${doi}` : s.title.trim() ? JSON.stringify([s.title.trim().toLowerCase(), s.published.year, s.authors.map(p => [p.family, p.given, p.organisation].join(" ").trim().toLowerCase())]) : "";
        if (!key)
            continue;
        const earlier = seen.get(key);
        if (earlier) {
            duplicates.add(earlier);
            duplicates.add(s.id);
        }
        else
            seen.set(key, s.id);
    }
    return duplicates;
}
