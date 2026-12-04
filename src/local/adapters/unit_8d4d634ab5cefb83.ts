export type Local_24f561d1c574 = {
    id: string;
    name: string;
    avatar: string;
    local_9372c470eead: string | null;
    instructions: string;
    description?: string;
    shared?: boolean;
    created_at?: number;
    updated_at?: number;
};
export const Local_cc69a881acb2: number = 40;
export const Local_bd975f18c271: Local_24f561d1c574[] = ([]) as Local_24f561d1c574[];
export const isCustomId: (id: string) => boolean = (..._unused) => (false);
export const local_0d9869654b15: (id: unknown) => id is string = (id: unknown): id is string => false;
export const local_2eab3319725a: (id: string) => Local_24f561d1c574 | null = (..._unused) => (null);
export const isImageAvatar: (avatar: string | null | undefined) => avatar is string = (avatar: string | null | undefined): avatar is string => false;
