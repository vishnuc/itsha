const self = globalThis as unknown as DedicatedWorkerGlobalScope;
const scope = globalThis as unknown as {
    onmessage: ((event: MessageEvent<{
        name: string;
        blob: Blob;
    }[]>) => void) | null;
    postMessage: (message: {
        blob?: Blob;
        error?: string;
    }) => void;
};
scope.onmessage = async ({ data }) => {
    try {
        const { zipSync } = await import("fflate"), entries: Record<string, Uint8Array> = Object.create(null);
        for (const file of data)
            entries[file.name] = new Uint8Array(await file.blob.arrayBuffer());
        const bytes = zipSync(entries, { level: 0 });
        scope.postMessage({ blob: new Blob([bytes], { type: "application/zip" }) });
    }
    catch (error) {
        scope.postMessage({ error: error instanceof Error ? error.message : "The ZIP could not be prepared." });
    }
};
export {};
