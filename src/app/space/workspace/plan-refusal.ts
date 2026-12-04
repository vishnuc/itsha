"use client";
let last: {
    text: string;
    at: number;
} | null = null;
export function noteRefusal(text: unknown) {
    if (typeof text === "string" && text)
        last = { text, at: Date.now() };
}
export function recentRefusal(): string {
    const r = last;
    last = null;
    return r && Date.now() - r.at < 5000 ? r.text : "";
}
