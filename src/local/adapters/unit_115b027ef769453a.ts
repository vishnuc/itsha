import type { ClientTool } from "../../app/space/workspace/tools.ts";
export async function grantedTool(_actor: unknown, _kind: unknown, _id: unknown): Promise<{
    owner: string;
    access: 'view' | 'edit';
    tool: ClientTool;
} | null> { return null; }
export async function isPrivateCopy(..._args: unknown[]): Promise<boolean> { return false; }
