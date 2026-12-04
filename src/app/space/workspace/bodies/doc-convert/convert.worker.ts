const self = globalThis as unknown as DedicatedWorkerGlobalScope;
import { combinePrintResults, convertInputsLocal, disposeInputsLocal, loadInputLocal, validateFiles, type Result } from "./convert.ts";
import type { Job } from "./worker-client.ts";
const scope = globalThis as unknown as {
    onmessage: ((event: MessageEvent<Job>) => void) | null;
    postMessage: (data: unknown) => void;
};
scope.onmessage = async (event) => {
    const signal = new AbortController().signal, progress = (label: string) => scope.postMessage({ type: "progress", label });
    try {
        const job = event.data;
        if (job.action === "bundle") {
            scope.postMessage({ type: "done", result: await (await import("./archive.ts")).bundleFiles(job.files) });
            return;
        }
        if (job.action === "self-check") {
            if (process.env.NODE_ENV !== "development")
                throw new Error("Self-check is available in development only.");
            scope.postMessage({ type: "done", result: await (await import("./self-check.ts")).selfCheck(signal, progress) });
            return;
        }
        if (job.action === "inspect") {
            validateFiles([job.file]);
            const input = await loadInputLocal(job.file, signal);
            try {
                scope.postMessage({ type: "done", result: { file: input.file, kind: input.kind, pageCount: input.pageCount, sheets: input.sheets?.map(s => ({ name: s.name, rows: [], rowCount: s.rows.length, widths: s.widths })) } });
            }
            finally {
                disposeInputsLocal([input]);
            }
            return;
        }
        validateFiles(job.inputs.map(i => i.file));
        let results: Result[] = [], total = 0;
        if (/\.(jpg|jpeg|png|webp)$/i.test(job.inputs[0].file.name)) {
            results = await convertInputsLocal(job.inputs.map(i => ({ file: i.file, kind: "image" as const })), job.target, job.options, signal, progress);
        }
        else
            for (const [index, item] of job.inputs.entries()) {
                progress(`Opening file ${index + 1} of ${job.inputs.length}`);
                const input = await loadInputLocal(item.file, signal);
                input.sheetIndex = item.sheetIndex;
                try {
                    const next = await convertInputsLocal([input], job.target, job.options, signal, label => progress(`File ${index + 1} of ${job.inputs.length} · ${label}`));
                    for (const r of next) {
                        total += r.blob?.size ?? r.print?.html.length ?? 0;
                        if (total > 180 * 1024 * 1024)
                            throw new Error("The converted files exceed 180 MB. Convert fewer files.");
                    }
                    results.push(...next);
                }
                finally {
                    disposeInputsLocal([input]);
                }
            }
        results = combinePrintResults(results);
        scope.postMessage({ type: "done", result: results });
    }
    catch (error) {
        scope.postMessage({ type: "error", message: error instanceof Error ? error.message : "Document conversion failed." });
    }
};
