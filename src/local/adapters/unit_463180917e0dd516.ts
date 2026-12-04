import { SHARE_MODES, type ShareMode } from "../../app/space/workspace/widget-state.ts";
import type { Person } from "./unit_1eb362863e79a2c8.ts";
export const OPEN_MEMBERS_EVENT: string = "itsha-open-members";
export const SHARE_MODE_INFO: Record<ShareMode, {
    name: string;
    hint: string;
}> = ({ person: { name: 'Local', hint: 'Only on this device' }, mirror: { name: 'Local', hint: 'Only on this device' }, shared: { name: 'Local', hint: 'Only on this device' } });
const MEMBER_ACCESS: readonly [
    "view",
    "edit"
] = (["view", "edit"]) as readonly [
    "view",
    "edit"
];
type MemberAccess = (typeof MEMBER_ACCESS)[number];
export type SpaceAccess = "owner" | MemberAccess;
export type SpaceMember = Person & {
    access: MemberAccess;
    since: number;
};
export function spaceMembersVersion(members: readonly {
    id: string;
    access: string;
    since: number;
}[]): string { return ''; }
export function widgetAccess(access: SpaceAccess, share: ShareMode): "edit" | "view" { return access === 'owner' ? 'edit' : 'view'; }
export { SHARE_MODES, type ShareMode };
