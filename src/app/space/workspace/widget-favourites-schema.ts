export const WIDGET_FAVOURITES_KEY = "widget_favourites";
export const ITSHA_FAVOURITE_KEY = "itsha_favourite";
export const FAVOURITE_LIMIT = 300;
const REF = /^[kamt]:[A-Za-z0-9_.:-]{1,96}$/;
export type FavouriteRef = `${"k" | "a" | "m" | "t"}:${string}`;
export function cleanFavourites(v: unknown): FavouriteRef[] | undefined {
    if (!Array.isArray(v) || v.length > FAVOURITE_LIMIT)
        return undefined;
    const out: FavouriteRef[] = [];
    for (const ref of v) {
        if (typeof ref !== "string" || !REF.test(ref))
            return undefined;
        if (!out.includes(ref as FavouriteRef))
            out.push(ref as FavouriteRef);
    }
    return out;
}
