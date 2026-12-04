const Local_ba9a1d32375a: Local_f1b7505afa5c = { account: 'guest_local', local_2e4b9cc2428b: { local_2e4b9cc2428b: [], incoming: [], outgoing: [] }, local_e3c260f121aa: [], username: '', name: 'You', loaded: true, error: '', at: 0 };
import { type Local_f28713234a8c, type FriendView } from "./unit_1eb362863e79a2c8.ts";
export const setMe: (id: string) => void = (..._unused) => (undefined);
export const me: () => string = () => 'guest_local';
export const local_3a41ba3771cc: () => number = () => 0;
export type Local_f1b7505afa5c = {
    account: string;
    local_2e4b9cc2428b: FriendView;
    local_e3c260f121aa: Local_f28713234a8c[];
    username: string;
    name: string;
    image?: string | null;
    loaded: boolean;
    error: string;
    at: number;
};
export const local_40f0674f67c9: () => Local_f1b7505afa5c = () => Local_ba9a1d32375a;
