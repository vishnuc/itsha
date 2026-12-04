import type { Input, Options, Result, Target } from "./convert.ts";
export type Job = {
    action: "inspect";
    file: File;
} | {
    action: "convert";
    inputs: {
        file: File;
        sheetIndex?: string;
    }[];
    target: Target;
    options: Options;
} | {
    action: "self-check";
} | {
    action: "bundle";
    files: {
        name: string;
        blob: Blob;
    }[];
};
export function runJob<T>(job: Job, signal: AbortSignal, progress?: (s: string) => void): Promise<T> {
    if (signal.aborted)
        return Promise.reject(new DOMException("Cancelled", "AbortError"));
    if (typeof Worker === "undefined")
        return Promise.reject(new Error("This browser cannot convert documents privately because workers are unavailable."));
    return new Promise((resolve, reject) => {
        const worker = new Worker(new URL("/workers/7f5080c76723c45d.js", import.meta.url), { type: "module", name: "itsha-document-converter" });
        const cleanup = () => { signal.removeEventListener("abort", abort); worker.terminate(); };
        const abort = () => { cleanup(); reject(new DOMException("Cancelled", "AbortError")); };
        signal.addEventListener("abort", abort, { once: true });
        worker.onmessage = event => {
            const message = event.data;
            if (message.type === "progress")
                progress?.(message.label);
            else if (message.type === "error") {
                cleanup();
                reject(new Error(message.message));
            }
            else if (message.type === "done") {
                cleanup();
                resolve(message.result as T);
            }
        };
        worker.onerror = event => { event.preventDefault(); cleanup(); reject(new Error(event.message || "The document worker could not start. Reload and try again.")); };
        worker.onmessageerror = () => { cleanup(); reject(new Error("The converted document could not be transferred. Try a smaller file.")); };
        try {
            worker.postMessage(job);
        }
        catch (error) {
            cleanup();
            reject(error);
        }
    });
}
export async function loadInput(file: File, signal: AbortSignal): Promise<Input> {
    return runJob<Input>({ action: "inspect", file }, signal);
}
export function disposeInputs(_inputs: Input[]) { }
export async function convertInputs(inputs: Input[], target: Target, options: Options, signal: AbortSignal, progress: (s: string) => void): Promise<Result[]> {
    return runJob<Result[]>({ action: "convert", inputs: inputs.map(i => ({ file: i.file, sheetIndex: i.sheetIndex })), target, options }, signal, progress);
}
