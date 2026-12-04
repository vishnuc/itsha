export async function transferTodo(_actor: string, _source: unknown, _data: Record<string, unknown>): Promise<{
    error?: string;
    http?: number;
    pending?: boolean;
    ids?: Record<string, string>;
}> {
    void _actor;
    void _source;
    void _data;
    return { error: "Moving tasks between tools needs an account. Create an account to use this.", http: 402 };
}
