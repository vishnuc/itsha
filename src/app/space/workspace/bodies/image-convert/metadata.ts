import type { MetadataTags } from "mediabunny";
export function descriptiveTags(tags: MetadataTags): MetadataTags {
    const result: MetadataTags = {};
    for (const key of ["title", "description", "artist", "album", "albumArtist", "genre", "comment"] as const) {
        if (typeof tags[key] === "string")
            result[key] = tags[key].slice(0, 4096);
    }
    for (const key of ["trackNumber", "tracksTotal", "discNumber", "discsTotal", "beatsPerMinute"] as const) {
        if (typeof tags[key] === "number" && Number.isFinite(tags[key]))
            result[key] = tags[key];
    }
    if (tags.date instanceof Date && Number.isFinite(tags.date.getTime()))
        result.date = tags.date;
    return result;
}
