export type DailyKind = "rows" | "imports" | "exports";
export async function claimAccountDaily(_userId: string, _kind: DailyKind, _amount = 1): Promise<{
    allowed: boolean;
    retryAfter: number;
}> {
    void _userId;
    void _kind;
    void _amount;
    return { allowed: true, retryAfter: 0 };
}
export class RowBudgetRefusal extends Error {
    constructor(public retryAfter: number) { super("row_budget"); }
}
export const ROW_BUDGET_TEXT = "That is more rows than one account may add in a day. The rest can be added tomorrow.";
