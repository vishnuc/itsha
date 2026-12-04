import { currentNamespace, loadTileGap, saveTileGap, subscribeNamespace } from "./persist.ts";
export const TILE_GAP_DEFAULT = 8;
export const TILE_GAP_MIN = 1;
export const TILE_GAP_MAX = 24;
const listeners = new Set<() => void>();
let draft: {
    namespace: string;
    value: number;
} | null = null;
const clamp = (px: number) => Number.isFinite(px)
    ? Math.min(TILE_GAP_MAX, Math.max(TILE_GAP_MIN, Math.round(px))) : TILE_GAP_DEFAULT;
export function readTileGap(): number {
    return draft?.namespace === currentNamespace() ? draft.value : loadTileGap();
}
function paint(value: number) {
    if (typeof document !== "undefined")
        document.documentElement.style.setProperty("--ws-tile-gap", `${value}px`);
}
function emit() { listeners.forEach(listener => listener()); }
function saveHint(value: number) {
    try {
        localStorage.setItem("itsha_space_tile_gap_hint", String(value));
    }
    catch { }
}
subscribeNamespace(() => {
    if (draft && draft.namespace !== currentNamespace())
        draft = null;
    const value = readTileGap();
    paint(value);
    saveHint(loadTileGap());
    emit();
});
if (typeof window !== "undefined")
    window.addEventListener("storage", event => {
        if (event.key !== null && event.key !== `${currentNamespace()}tile_gap`)
            return;
        paint(readTileGap());
        saveHint(loadTileGap());
        emit();
    });
export function previewTileGap(px: number) {
    draft = { namespace: currentNamespace(), value: clamp(px) };
    paint(draft.value);
    emit();
}
export function cancelTileGapPreview() {
    draft = null;
    paint(loadTileGap());
    emit();
}
export function setTileGap(px: number): void {
    const value = clamp(px);
    draft = null;
    saveTileGap(value);
    saveHint(value);
    paint(value);
    emit();
}
export const subscribeTileGap = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const tileGapSnapshot = () => `${currentNamespace()}|${readTileGap()}`;
