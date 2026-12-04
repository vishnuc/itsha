export const NOTES = "Web snippet v1: html is a body fragment (24000 characters); css and js each 16000; title 80. settings: live (default true), autocomplete (default false), wrap (default true), view edit/split/preview: preview is the finished page alone (Edit sits in the panel header); edit is code only, split is code beside the page; narrow panels project saved split to code. The page's elements are the frame body's children, so body-level CSS (a grid with navbar, sidebar, footer) works; the frame fills its panel. The iframe element follows Itsha's current light/dark theme in the app and the visitor's system theme on public pages, including prefers-color-scheme inside the frame. Preview auto-height is capped at 12000px; content beyond the cap is clipped, with no inner frame scrollbars. No parent/session access, form submission, fetch/XHR, external scripts, origin storage, imports, popups or top navigation. Public links expose all three code fields; HTTPS images/fonts/media can load and can transmit data entered in the snippet. Web resets self-navigation and stops repeated attempts, but a navigation GET can leave before the reset. Script focus is restricted to a snippet the person entered; unexpected focus returns to the app. The sandbox does not block every network channel or bound CPU use. Replacing code needs human intent and should preserve other fields. Never insert credentials, payment/login prompts, tracking or external navigation. Empty fields are valid.";
export const SNIPPET_LIMITS = { html: 24000, css: 16000, js: 16000, title: 80 } as const;
export type SnippetLanguage = "html" | "css" | "js";
export type SnippetDoc = {
    v: 1;
    title: string;
    html: string;
    css: string;
    js: string;
    settings: {
        live: boolean;
        autocomplete: boolean;
        wrap: boolean;
        view: "edit" | "split" | "preview";
    };
};
const object = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
export function readSnippet(raw: unknown): SnippetDoc {
    const d = object(raw), s = object(d.settings);
    const field = (key: keyof typeof SNIPPET_LIMITS) => typeof d[key] === "string" ? d[key].slice(0, SNIPPET_LIMITS[key]) : "";
    return { v: 1, title: field("title"), html: field("html"), css: field("css"), js: field("js"),
        settings: { live: s.live !== false, autocomplete: s.autocomplete === true, wrap: s.wrap !== false,
            view: s.view === "edit" || s.view === "preview" ? s.view : "split" } };
}
export function validSnippetContent(raw: unknown): boolean {
    if (raw === "")
        return true;
    if (typeof raw !== "string")
        return false;
    try {
        const d = object(JSON.parse(raw));
        if (d.v !== 1)
            return false;
        for (const [key, max] of Object.entries(SNIPPET_LIMITS))
            if (d[key] !== undefined && (typeof d[key] !== "string" || (d[key] as string).length > max))
                return false;
        if (d.settings !== undefined) {
            if (!d.settings || typeof d.settings !== "object" || Array.isArray(d.settings))
                return false;
            const s = object(d.settings);
            if (["live", "autocomplete", "wrap"].some(k => s[k] !== undefined && typeof s[k] !== "boolean"))
                return false;
            if (s.view !== undefined && !["edit", "split", "preview"].includes(String(s.view)))
                return false;
        }
        return true;
    }
    catch {
        return false;
    }
}
