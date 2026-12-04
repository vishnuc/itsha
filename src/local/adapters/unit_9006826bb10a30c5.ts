export type ShareTag = "shared" | "private" | "readonly";
export const REMOVE_TABS_EVENT: string = "itsha-remove-tabs";
export const SHARE_TAG_NAME: Record<ShareTag, string> = ({}) as Record<ShareTag, string>;
export type PanelAccessPerson = {
    id: string;
    name: string;
    handle: string;
    tag: ShareTag;
    owner: boolean;
    me: boolean;
};
