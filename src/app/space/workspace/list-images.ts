export const LIST_IMAGES_MAX = 8;
export type StoredListImage = {
    kind: "todo" | "reminder" | "planner";
    tool: string;
    id: string;
};
export function storedListImage(value: string): StoredListImage | null {
    try {
        const url = new URL(value, "https://itsha.invalid");
        if (url.pathname !== "/api/list-images")
            return null;
        const kind = url.searchParams.get("kind"), tool = url.searchParams.get("tool") ?? "", id = url.searchParams.get("id") ?? "";
        return (kind === "todo" || kind === "reminder" || kind === "planner") && /^t_[a-z0-9]{1,40}$/.test(tool) && /^a[tv]_[a-f0-9]{20}$/.test(id) ? { kind, tool, id } : null;
    }
    catch {
        return null;
    }
}
export const listImageURL = ({ kind, tool, id }: StoredListImage) => `/api/list-images?kind=${kind}&tool=${encodeURIComponent(tool)}&id=${id}`;
export function cleanListImages(value: unknown): string[] {
    if (!Array.isArray(value) || value.length > LIST_IMAGES_MAX)
        throw Error(`Attach up to ${LIST_IMAGES_MAX} images.`);
    return [...new Set(value.map(entry => {
            if (typeof entry !== "string" || entry.length > 2000)
                throw Error("Use complete HTTPS image links.");
            const text = entry.trim(), stored = storedListImage(text);
            if (stored) {
                if (!text.startsWith("/api/list-images?") && !/^https:\/\/(www\.)?itsha\.com\//.test(text))
                    throw Error("Use complete HTTPS image links.");
                return listImageURL(stored);
            }
            let url: URL;
            try {
                url = new URL(text);
            }
            catch {
                throw Error("Use complete HTTPS image links.");
            }
            if (url.protocol !== "https:" || url.username || url.password)
                throw Error("Use complete HTTPS image links.");
            return url.href;
        }))];
}
