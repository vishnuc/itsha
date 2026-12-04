const self = globalThis as unknown as DedicatedWorkerGlobalScope;
self.onmessage = async ({ data }: MessageEvent<{
    name: string;
    blob: Blob;
}[]>) => {
    try {
        const { zipSync } = await import("fflate"), entries: Record<string, Uint8Array> = Object.create(null);
        for (const file of data)
            entries[file.name] = new Uint8Array(await file.blob.arrayBuffer());
        const bytes = zipSync(entries, { level: 0 });
        self.postMessage({ blob: new Blob([bytes], { type: "application/zip" }) });
    }
    catch (error) {
        self.postMessage({ error: error instanceof Error ? error.message : "The ZIP could not be created." });
    }
};
export {};
