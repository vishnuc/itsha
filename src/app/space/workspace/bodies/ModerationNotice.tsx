import { MODERATION_CATEGORIES, MODERATION_WAITING } from "../../../../local/adapters/unit_6701d37aee1f683b.ts";
export { MODERATION_WAITING };
export type Moderation = {
    error: string;
    code?: string;
    category?: string;
    category_label?: string;
    message: string;
};
export function savedRefusal(text: string): Moderation | null {
    for (const [category, { label }] of Object.entries(MODERATION_CATEGORIES)) {
        const prefix = `Category: ${label}. `;
        if (text.startsWith(prefix))
            return { error: text, category, category_label: label, message: text.slice(prefix.length) };
    }
    return null;
}
export function moderationOf(body: unknown): Moderation | null {
    if (!body || typeof body !== "object")
        return null;
    const b = body as Record<string, unknown>;
    const error = typeof b.error === "string" ? b.error : typeof b.response === "string" ? b.response : "";
    const code = typeof b.code === "string" ? b.code : undefined;
    if (!error && typeof b.message !== "string")
        return null;
    if (b.daily === true || code === "screen_unavailable")
        return { error, code, message: error };
    const saved = savedRefusal(error);
    const category = typeof b.category === "string" && Object.hasOwn(MODERATION_CATEGORIES, b.category) ? b.category as keyof typeof MODERATION_CATEGORIES : undefined;
    const label = category ? (typeof b.category_label === "string" ? b.category_label : MODERATION_CATEGORIES[category].label) : undefined;
    return { error: error || (label ? `Category: ${label}. ${b.message}` : String(b.message)), code, category: category ?? saved?.category,
        category_label: label ?? saved?.category_label,
        message: typeof b.message === "string" ? b.message : saved?.message ?? error };
}
export function ModerationShield() {
    return <svg className="moderation-shield" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z"/></svg>;
}
export function ModerationWaiting() {
    return <span className="moderation-waiting" role="status" aria-live="polite"><ModerationShield /><span>{MODERATION_WAITING}</span><i className="wc-dots" aria-hidden="true"><span /><span /><span /></i></span>;
}
export function ModerationNotice({ notice }: {
    notice: Moderation | string;
}) {
    const value = typeof notice === "string" ? savedRefusal(notice) ?? { message: notice } : notice;
    return <span className="moderation-notice" role="alert"><ModerationShield /><span className="moderation-copy">
    {"category_label" in value && value.category_label && <strong>Category: {value.category_label}</strong>}
    <span>{value.message}</span>
  </span></span>;
}
