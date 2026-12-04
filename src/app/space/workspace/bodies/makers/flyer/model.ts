import { LAYOUT_NOTES, readLayout, type LayoutDoc } from "../layout-kit/model.ts";
export type FlyerDoc = LayoutDoc;
export const NOTES = `${LAYOUT_NOTES} size:a5|a4|a3|letter|tabloid, portrait.`;
export function readFlyer(raw: unknown): FlyerDoc { return readLayout(raw, "flyer"); }
