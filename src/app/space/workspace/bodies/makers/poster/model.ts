import { LAYOUT_NOTES, readLayout, type LayoutDoc } from "../layout-kit/model.ts";
export type PosterDoc = LayoutDoc;
export const NOTES = `${LAYOUT_NOTES} size:a4|a3|letter|tabloid, portrait.`;
export function readPoster(raw: unknown): PosterDoc { return readLayout(raw, "poster"); }
