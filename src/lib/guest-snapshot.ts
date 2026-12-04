function canonical(value: unknown, depth = 0): unknown {
    if (depth > 32)
        throw Error("Demo snapshot is too deeply nested");
    if (Array.isArray(value))
        return value.map(item => canonical(item, depth + 1));
    if (value && typeof value === "object")
        return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
            .map(([key, item]) => [key, canonical(item, depth + 1)]));
    return value;
}
export async function snapshotFingerprint(body: Record<string, unknown>): Promise<string> {
    const bytes = new TextEncoder().encode(JSON.stringify(canonical({
        v: body.v, importId: body.importId, tools: body.tools, space: body.space ?? null,
    })));
    return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), byte => byte.toString(16).padStart(2, "0")).join("");
}
