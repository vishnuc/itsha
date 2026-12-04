import { type Moderation } from "../../app/space/workspace/bodies/ModerationNotice.tsx";
export type Local_7b3e70e9f0ea = "local_538527a8c4aa" | "plan_required" | "too_long" | "refused" | "offline" | "consent_required" | "stopped" | "read_only" | "busy" | "rate_limit" | "unavailable" | "invalid_input";
export class Local_19801b3f83d2 extends Error {
    code: Local_7b3e70e9f0ea;
    status?: number | undefined;
    retryAfter?: string | undefined;
    moderation?: (Moderation | null) | undefined;
    constructor(message: string, code: Local_7b3e70e9f0ea, status?: number | undefined, retryAfter?: string | undefined, moderation?: (Moderation | null) | undefined) { super('Not available in this edition'); this.code = code; }
}
export function local_2338395dda89(status: number, body: unknown, retryAfter?: string | null): Local_19801b3f83d2 { return {} as Local_19801b3f83d2; }
