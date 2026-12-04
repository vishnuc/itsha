export type WritingVersion = {
    id: string;
    date: string;
    label: string;
    data: string;
};
export type Versioned = {
    versions?: WritingVersion[];
};
export function versionData(doc: object): string {
    const { versions: _versions, ...content } = doc as Versioned;
    return JSON.stringify(content);
}
export function readVersions(raw: unknown): WritingVersion[] {
    if (!Array.isArray(raw))
        return [];
    const used = new Set<string>();
    return raw.slice(0, 5).flatMap(value => {
        if (!value || typeof value !== "object")
            return [];
        const v = value as Partial<WritingVersion>;
        if (typeof v.id !== "string" || !/^[\w-]{1,48}$/.test(v.id) || used.has(v.id) || typeof v.date !== "string" || !Number.isFinite(Date.parse(v.date)) || typeof v.data !== "string" || v.data.length > 100000)
            return [];
        try {
            const content: unknown = JSON.parse(v.data);
            if (!content || typeof content !== "object" || Array.isArray(content))
                return [];
            used.add(v.id);
            return [{ id: v.id, date: new Date(v.date).toISOString(), label: typeof v.label === "string" ? v.label.slice(0, 80) : "Version", data: versionData(content) }];
        }
        catch {
            return [];
        }
    });
}
