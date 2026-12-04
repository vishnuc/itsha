export async function mediaArchive(files: {
    name: string;
    blob: Blob;
}[], signal: AbortSignal): Promise<Blob> {
    if (signal.aborted)
        throw new DOMException("Cancelled", "AbortError");
    const used = new Set<string>();
    const entries = files.map(file => {
        const safe = file.name.replace(/[\\/\u0000-\u001f:*?"<>|]/g, "").replace(/^\.+/, "").trim() || "converted";
        let name = safe, n = 2;
        while (used.has(name.toLowerCase())) {
            const dot = safe.lastIndexOf(".");
            name = dot > 0 ? `${safe.slice(0, dot)}-${n++}${safe.slice(dot)}` : `${safe}-${n++}`;
        }
        used.add(name.toLowerCase());
        return { name, blob: file.blob };
    });
    let worker: Worker;
    try {
        worker = new Worker(new URL("/workers/915b0b8861e8763c.js", import.meta.url), { type: "module" });
    }
    catch {
        throw new Error("This browser cannot prepare an archive. Download each file individually.");
    }
    return new Promise((resolve, reject) => {
        const cleanup = () => { worker.terminate(); signal.removeEventListener("abort", abort); };
        const abort = () => { cleanup(); reject(new DOMException("Cancelled", "AbortError")); };
        worker.onmessage = ({ data }: MessageEvent<{
            blob?: Blob;
            error?: string;
        }>) => {
            cleanup();
            if (data.blob)
                resolve(data.blob);
            else
                reject(new Error(data.error || "The ZIP could not be prepared."));
        };
        worker.onerror = event => { event.preventDefault(); cleanup(); reject(new Error("The ZIP could not be prepared. Download each file individually.")); };
        worker.onmessageerror = () => { cleanup(); reject(new Error("The ZIP could not be returned. Download each file individually.")); };
        signal.addEventListener("abort", abort, { once: true });
        try {
            worker.postMessage(entries);
        }
        catch (error) {
            cleanup();
            reject(error);
        }
        if (signal.aborted)
            abort();
    });
}
