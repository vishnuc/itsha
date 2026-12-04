export type PublicLinkInfo = {
    username: string;
    slug: string;
    name: string;
    allowClone: boolean;
    ownerId: string;
    ownerName: string;
    ownerUsername: string;
    ownerImage: string | null;
    spaceName: string;
};
let info: PublicLinkInfo | null = null;
let titles: Record<string, boolean> = {};
export type PublicStyle = "framed" | "seamless";
let style: PublicStyle = "framed";
export const isPublicView = (): boolean => info !== null;
export const publicLink = (): PublicLinkInfo | null => info;
export const publicStyle = (): PublicStyle => style;
export const setPublicStyle = (next: unknown): void => { style = next === "seamless" ? "seamless" : "framed"; };
export const publicPanelTitle = (tid: string): boolean => style === "framed" || titles[tid] === true;
export function setPublicView(next: PublicLinkInfo | null, panelTitles: Record<string, boolean> = {}) {
    info = next;
    titles = next ? panelTitles : {};
    style = "framed";
}
