export const Local_311e60ccb34c = [
    { id: "general", name: "General" },
    { id: "instagram", name: "Instagram" },
    { id: "facebook", name: "Facebook" },
    { id: "x", name: "X" },
    { id: "youtube", name: "YouTube" },
    { id: "tiktok", name: "TikTok" },
    { id: "linkedin", name: "LinkedIn" },
    { id: "threads", name: "Threads" },
    { id: "pinterest", name: "Pinterest" }
] as const;
export type Local_5f6be95edb3d = (typeof Local_311e60ccb34c)[number]["id"];
export const local_0f2d3fce2703 = (v: unknown): v is Local_5f6be95edb3d => Local_311e60ccb34c.some(p => p.id === v);
export const Local_140f892fcb2b = 5000, Local_f12d08376aa4 = 150, Local_ac1b39789a9d = 500;
export const Local_a0873aef42ce: Partial<Record<Local_5f6be95edb3d, number>> = {
    instagram: 2200, facebook: 5000, x: 280, youtube: 5000, tiktok: 2200, linkedin: 3000, threads: 500, pinterest: 500,
};
export type Local_f58c2bdf21f2 = {
    caption?: string;
    title?: string;
    link?: string;
    postedAt?: number;
};
export type Local_0e42875736f9 = {
    platforms: Local_5f6be95edb3d[];
    posts?: Partial<Record<Local_5f6be95edb3d, Local_f58c2bdf21f2>>;
    remind?: {
        tool: string;
        item: string;
        at: number;
    };
};
export const isVideoMedia = (url: string) => /[?&]id=av_[a-f0-9]{20}\b/.test(url) || /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(url);
const str = (v: unknown, max: number) => typeof v === "string" ? v.replace(/\r\n?/g, "\n").trim().slice(0, max) : "";
function httpsLink(v: unknown): string {
    const s = str(v, Local_ac1b39789a9d);
    if (!s)
        return "";
    try {
        const u = new URL(s);
        return u.protocol === "https:" && !u.username && !u.password ? u.href : "";
    }
    catch {
        return "";
    }
}
export function local_fcc8bc927d55(value: unknown): Local_0e42875736f9 | null {
    if (value === null || value === undefined)
        return null;
    if (typeof value !== "object" || Array.isArray(value))
        throw Error("Social details come as {platforms, posts}.");
    const v = value as Record<string, unknown>;
    const platforms = [...new Set(Array.isArray(v.platforms) ? v.platforms.filter(local_0f2d3fce2703) : [])];
    if (!platforms.length)
        throw Error("Choose at least one network.");
    const posts: Partial<Record<Local_5f6be95edb3d, Local_f58c2bdf21f2>> = {};
    if (v.posts && typeof v.posts === "object" && !Array.isArray(v.posts)) {
        for (const [id, raw] of Object.entries(v.posts as Record<string, unknown>)) {
            if (!local_0f2d3fce2703(id) || !raw || typeof raw !== "object")
                continue;
            const r = raw as Record<string, unknown>, post: Local_f58c2bdf21f2 = {};
            const caption = str(r.caption, Local_140f892fcb2b), title = str(r.title, Local_f12d08376aa4), link = httpsLink(r.link);
            if (typeof r.link === "string" && r.link.trim() && !link)
                throw Error("Use a full https link for the post.");
            if (caption)
                post.caption = caption;
            if (title)
                post.title = title;
            if (link)
                post.link = link;
            if (typeof r.postedAt === "number" && Number.isInteger(r.postedAt) && r.postedAt > 0)
                post.postedAt = r.postedAt;
            if (Object.keys(post).length)
                posts[id] = post;
        }
    }
    const out: Local_0e42875736f9 = { platforms };
    if (Object.keys(posts).length)
        out.posts = posts;
    const rm = v.remind as Record<string, unknown> | undefined;
    if (rm && typeof rm === "object" && typeof rm.tool === "string" && /^t_[a-z0-9]{1,40}$/.test(rm.tool)
        && typeof rm.item === "string" && rm.item.length <= 64 && typeof rm.at === "number" && Number.isInteger(rm.at) && rm.at > 0)
        out.remind = { tool: rm.tool, item: rm.item, at: rm.at };
    return out;
}
export function plannerImagesOn(options: {
    look?: string | null;
    modules?: readonly string[];
}): boolean {
    return options.look === "content" || !!options.modules?.includes("images");
}
