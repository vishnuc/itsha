export const ACCENTS = [{ value: "navy", label: "Navy", color: "#244b73" }, { value: "teal", label: "Teal", color: "#217169" }, { value: "plum", label: "Plum", color: "#684d7b" }, { value: "slate", label: "Slate", color: "#394957" }] as const;
export const SECTION_NAMES = { contact: "Contact", summary: "Summary", experience: "Experience", education: "Education", skills: "Skills", projects: "Projects", certifications: "Certifications", languages: "Languages", custom: "Custom section" } as const;
export type SectionKind = keyof typeof SECTION_NAMES;
export type MonthDate = {
    year: string;
    month: string;
};
export type Bullet = {
    id: string;
    text: string;
};
export type ResumeSection = {
    id: string;
    kind: SectionKind;
    visible: boolean;
    heading: string;
    bullets: Bullet[];
};
export type ResumeLink = {
    id: string;
    label: string;
    url: string;
};
export type ResumePeriod = {
    start: MonthDate;
    end: MonthDate;
    present: boolean;
};
export type Experience = ResumePeriod & {
    id: string;
    role: string;
    organisation: string;
    location: string;
    bullets: Bullet[];
};
export type Education = ResumePeriod & {
    id: string;
    school: string;
    qualification: string;
    field: string;
    grade: string;
    details: string;
};
export type SkillGroup = {
    id: string;
    name: string;
    skills: string;
};
export type Project = ResumePeriod & {
    id: string;
    name: string;
    link: string;
    bullets: Bullet[];
};
export type Certification = {
    id: string;
    name: string;
    issuer: string;
    date: MonthDate;
    link: string;
};
export type Language = {
    id: string;
    name: string;
    level: string;
};
export type ResumeDoc = {
    v: 1;
    title: string;
    contact: {
        name: string;
        headline: string;
        email: string;
        phone: string;
        location: string;
        links: ResumeLink[];
    };
    summary: string;
    sections: ResumeSection[];
    experience: Experience[];
    education: Education[];
    skills: SkillGroup[];
    projects: Project[];
    certifications: Certification[];
    languages: Language[];
    template: "classic" | "modern" | "compact";
    accent: typeof ACCENTS[number]["value"];
    fontSize: "small" | "medium" | "large";
    page: "a4" | "letter";
    dateFormat: "short" | "numeric" | "year";
};
const record = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const text = (v: unknown, cap: number) => typeof v === "string" ? v.slice(0, cap) : "";
const array = (v: unknown, cap: number): unknown[] => Array.isArray(v) ? v.slice(0, cap) : [];
const oneOf = <T extends string>(v: unknown, values: readonly T[], fallback: T): T => values.includes(v as T) ? v as T : fallback;
export const emptyMonth = (): MonthDate => ({ year: "", month: "" });
export const emptyPeriod = (): ResumePeriod => ({ start: emptyMonth(), end: emptyMonth(), present: false });
const monthDate = (v: unknown): MonthDate => {
    const o = record(v), year = text(o.year, 4), month = text(o.month, 2);
    return { year: /^\d{0,4}$/.test(year) && year !== "0000" ? year : "", month: /^(0[1-9]|1[0-2])$/.test(month) ? month : "" };
};
export function readResume(raw: unknown): ResumeDoc {
    const o = record(raw), contact = record(o.contact), used = new Set<string>();
    const id = (value: unknown, prefix: string, i: number) => {
        const proposed = text(value, 48), base = prefix.slice(0, 36);
        let key = /^[a-zA-Z0-9_-]{1,48}$/.test(proposed) ? proposed : `${base}-${i}`;
        for (let n = i; used.has(key); n++)
            key = `${base}-${n}`;
        used.add(key);
        return key;
    };
    const bullets = (v: unknown, prefix: string): Bullet[] => array(v, 8).map((v, i) => { const b = record(v); return { id: id(b.id, prefix, i), text: text(b.text, 400) }; });
    const period = (v: Record<string, unknown>): ResumePeriod => ({ start: monthDate(v.start), end: monthDate(v.end), present: v.present === true });
    const kinds = Object.keys(SECTION_NAMES) as SectionKind[], seen = new Set<SectionKind>();
    let customs = 0;
    const sections: ResumeSection[] = [];
    for (const value of array(o.sections, 11)) {
        const s = record(value);
        if (!kinds.includes(s.kind as SectionKind))
            continue;
        const kind = s.kind as SectionKind;
        if (kind === "custom" ? ++customs > 3 : seen.has(kind))
            continue;
        seen.add(kind);
        const key = id(s.id, "section", sections.length);
        sections.push({ id: key, kind, visible: s.visible !== false, heading: kind === "custom" ? text(s.heading, 70) : SECTION_NAMES[kind], bullets: kind === "custom" ? bullets(s.bullets, key) : [] });
    }
    for (const kind of kinds.filter(k => k !== "custom"))
        if (!seen.has(kind))
            sections.push({ id: id(null, "section", sections.length), kind, visible: true, heading: SECTION_NAMES[kind], bullets: [] });
    const name = text(contact.name, 100), headline = text(contact.headline, 120);
    return {
        v: 1, title: [name.trim(), headline.trim()].filter(Boolean).join(" — ") || "Resume",
        contact: { name, headline, email: text(contact.email, 160), phone: text(contact.phone, 50), location: text(contact.location, 120), links: array(contact.links, 4).map((v, i) => { const l = record(v); return { id: id(l.id, "link", i), label: text(l.label, 40), url: text(l.url, 240) }; }) },
        summary: text(o.summary, 1000), sections,
        experience: array(o.experience, 12).map((v, i) => { const e = record(v), key = id(e.id, "experience", i); return { id: key, role: text(e.role, 100), organisation: text(e.organisation, 120), location: text(e.location, 100), ...period(e), bullets: bullets(e.bullets, key) }; }),
        education: array(o.education, 8).map((v, i) => { const e = record(v); return { id: id(e.id, "education", i), school: text(e.school, 140), qualification: text(e.qualification, 120), field: text(e.field, 120), grade: text(e.grade, 60), details: text(e.details, 500), ...period(e) }; }),
        skills: array(o.skills, 12).map((v, i) => { const s = record(v); return { id: id(s.id, "skills", i), name: text(s.name, 70), skills: text(s.skills, 400) }; }),
        projects: array(o.projects, 12).map((v, i) => { const p = record(v), key = id(p.id, "project", i); return { id: key, name: text(p.name, 120), link: text(p.link, 240), ...period(p), bullets: bullets(p.bullets, key) }; }),
        certifications: array(o.certifications, 16).map((v, i) => { const c = record(v); return { id: id(c.id, "certification", i), name: text(c.name, 140), issuer: text(c.issuer, 120), date: monthDate(c.date), link: text(c.link, 240) }; }),
        languages: array(o.languages, 12).map((v, i) => { const l = record(v); return { id: id(l.id, "language", i), name: text(l.name, 60), level: text(l.level, 70) }; }),
        template: oneOf(o.template, ["classic", "modern", "compact"] as const, "classic"), accent: oneOf(o.accent, ACCENTS.map(a => a.value), "navy"),
        fontSize: oneOf(o.fontSize, ["small", "medium", "large"] as const, "medium"), page: oneOf(o.page, ["a4", "letter"] as const, "a4"), dateFormat: oneOf(o.dateFormat, ["short", "numeric", "year"] as const, "short"),
    };
}
export function resumeChecks(doc: ResumeDoc): string[] {
    const checks: string[] = [], visible = new Set(doc.sections.filter(s => s.visible).map(s => s.kind));
    if (!doc.contact.name.trim() || !visible.has("contact"))
        checks.push("Add a visible name at the top of your resume.");
    if (doc.contact.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(doc.contact.email))
        checks.push("Check the email address for typing errors.");
    const reversed = (p: ResumePeriod) => !p.present && /^\d{4}$/.test(p.start.year) && /^\d{4}$/.test(p.end.year) && `${p.start.year}-${p.start.month || "01"}` > `${p.end.year}-${p.end.month || "12"}`;
    if ([...(visible.has("experience") ? doc.experience : []), ...(visible.has("education") ? doc.education : []), ...(visible.has("projects") ? doc.projects : [])].some(reversed))
        checks.push("An end date is earlier than its start date.");
    if (!doc.contact.email.trim() || !visible.has("contact"))
        checks.push("Add a visible email so employers can reach you.");
    const complete = (d: MonthDate) => /^\d{4}$/.test(d.year) && d.year !== "0000";
    const missing = (p: ResumePeriod) => !complete(p.start) || !p.present && !complete(p.end);
    if (visible.has("experience") && doc.experience.some(e => (e.role || e.organisation || e.bullets.some(b => b.text)) && missing(e)) || visible.has("education") && doc.education.some(e => (e.school || e.qualification || e.field) && missing(e)) || visible.has("projects") && doc.projects.some(p => (p.name || p.link || p.bullets.some(b => b.text)) && missing(p)) || visible.has("certifications") && doc.certifications.some(c => (c.name || c.issuer) && !complete(c.date)))
        checks.push("An entry is missing dates. Add them if relevant.");
    const bullets = [...(visible.has("experience") ? doc.experience.flatMap(e => e.bullets) : []), ...(visible.has("projects") ? doc.projects.flatMap(p => p.bullets) : []), ...doc.sections.filter(s => s.visible).flatMap(s => s.bullets)];
    if (bullets.some(b => b.text.length > 300))
        checks.push("A bullet is over 300 characters. A shorter point may be easier to scan.");
    if (visible.has("summary") && doc.summary.length > 600)
        checks.push("Your summary is over 600 characters. Consider making it shorter.");
    return checks;
}
