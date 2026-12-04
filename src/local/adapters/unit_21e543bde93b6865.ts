import type { TaskId, TaskInputs, TaskOutputs, Local_6e585e65e27c } from "./unit_ddee2b2071a36c20.ts";
import { Local_19801b3f83d2 } from "./unit_f661156981095c1b.ts";
export { Local_19801b3f83d2 } from "./unit_f661156981095c1b.ts";
export type { TaskId, TaskInputs, TaskOutputs, Local_6e585e65e27c } from "./unit_ddee2b2071a36c20.ts";
export function local_35d18ee9cee4(): {
    run: <T extends TaskId>(task: T, input: TaskInputs[T], options?: {
        onText?: (delta: string) => void;
    }) => Promise<TaskOutputs[T]>;
    estimate: <T extends TaskId>(task: T, input: TaskInputs[T], signal?: AbortSignal) => Promise<Local_6e585e65e27c>;
    stop: () => void;
    busy: boolean;
    moderating: boolean;
    error: Local_19801b3f83d2 | null;
    clearError: () => void;
} { return { run: async () => { throw Error('Not available in this edition'); }, estimate: async () => { throw Error('Not available in this edition'); }, stop: () => { }, busy: false, moderating: false, error: null, clearError: () => { } }; }
export type Local_0c834478581e = ReturnType<typeof local_35d18ee9cee4>;
