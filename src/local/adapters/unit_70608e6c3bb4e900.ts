export type SyncStatement = {
    sql: string;
    params: unknown[];
};
export type SyncExecution = {
    id: string;
    at: number;
    sequence: number;
    target?: {
        kind: 'space' | 'tool';
        id: string;
        owner: string;
    };
    execute?: (kind: 'space' | 'tool', id: string, owner: string, statements: SyncStatement[]) => Promise<unknown[]>;
};
