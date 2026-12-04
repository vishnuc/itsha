import { FONTS, PALETTES, choice, ids, record, text, type FontPair, type Palette } from "../layout-kit/model.ts";
export type BrochurePanel = {
    id: string;
    heading: string;
    body: string;
    contact: string;
};
export type BrochureDoc = {
    v: 1;
    title: string;
    fold: "tri" | "bi";
    size: "a4" | "letter";
    palette: Palette;
    font: FontPair;
    guides: boolean;
    panels: BrochurePanel[];
};
export const NOTES = "v:1; title<=80; fold:tri|bi; size:a4|letter (landscape); palette:ink|forest|clay|plum|midnight; font:modern|editorial|classic|technical; guides:boolean (fold guides printed). panels array<=6 of {id?:string<=48,heading:string<=100,body:string<=1400,contact:string<=240}; filled to six panels, unique ids computed. Panels in reading order: 1 front, 2-4 inside, 5 flap, 6 back for tri-fold; 1 front, 2-3 inside, 4 back for bi-fold. Hidden panels survive fold changes. Tri-fold outside [5,6,1], inside [2,3,4], left tuck flap slightly narrower; bi-fold outside [4,1], inside [2,3]. Both sides print; duplex short-edge, actual size. Photos are local panel-session attachments by id, never JSON. No image URLs or HTML. Total<=16384 characters.";
export function readBrochure(raw: unknown): BrochureDoc {
    const o = record(raw), id = ids(), panels = Array.isArray(o.panels) ? o.panels : [{ heading: "Your next chapter", body: "A little introduction to what you do and why it matters." }, { heading: "Our story" }, { heading: "What we offer" }, { heading: "Made for you" }, { heading: "Discover more" }, { heading: "Get in touch" }];
    return { v: 1, title: text(o.title, 80, "Brochure"), fold: choice(o.fold, ["tri", "bi"] as const, "tri"), size: choice(o.size, ["a4", "letter"] as const, "a4"),
        palette: choice(o.palette, PALETTES.map(p => p.value), "ink"), font: choice(o.font, FONTS.map(f => f.value), "editorial"), guides: typeof o.guides === "boolean" ? o.guides : false,
        panels: Array.from({ length: 6 }, (_, i) => { const panel = record(panels[i]); return { id: id(panel.id, i), heading: text(panel.heading, 100), body: text(panel.body, 1400), contact: text(panel.contact, 240) }; }), };
}
