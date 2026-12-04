type WebLinkMode = "me" | "live" | "snapshot";
type PublicPanelMode = "show" | "placeholder" | "leave";
export const PUBLIC_LIMIT_PANEL: string = "public:limit";
export function publicPanelMode(kind: string): PublicPanelMode { return {} as PublicPanelMode; }
export type WebLinkSummary = {
    mode: WebLinkMode;
    slug: string;
    url: string;
    paused: boolean;
};
export type WebLinkLook = {
    v: 1;
    faces: {
        light: Record<string, string>;
        dark: Record<string, string>;
    };
    gap: number;
    view: "tiled" | "floating" | "deck";
    headers?: boolean;
    extra?: Record<string, unknown>;
};
