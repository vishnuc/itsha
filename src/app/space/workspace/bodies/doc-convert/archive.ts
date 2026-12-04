export async function readZip(bytes: Uint8Array): Promise<Record<string, Uint8Array>> {
    const { Unzip, UnzipInflate } = await import("fflate");
    const files: Record<string, Uint8Array> = Object.create(null);
    const seen = new Set<string>();
    const limit = 200 * 1024 * 1024;
    let count = 0, completed = 0, total = 0, declared = 0, failure: Error | null = null;
    const unzip = new Unzip(file => {
        if (failure)
            return;
        if (++count > 2000 || (declared += file.originalSize ?? 0) > limit) {
            failure = new Error("This Office archive exceeds 2,000 entries or 200 MB expanded.");
            return;
        }
        if (seen.has(file.name) || file.name.startsWith("/") || file.name.includes("\\") || file.name.split("/").includes("..")) {
            failure = new Error("This Office archive has unsafe or duplicate paths.");
            return;
        }
        seen.add(file.name);
        const chunks: Uint8Array[] = [];
        let size = 0;
        file.ondata = (err, chunk, final) => {
            if (failure)
                return;
            if (err) {
                failure = err;
                return;
            }
            total += chunk.length;
            size += chunk.length;
            if (total > limit) {
                failure = new Error("This Office archive exceeds 200 MB expanded.");
                file.terminate();
                return;
            }
            chunks.push(chunk);
            if (final) {
                const out = new Uint8Array(size);
                let offset = 0;
                for (const c of chunks) {
                    out.set(c, offset);
                    offset += c.length;
                }
                files[file.name] = out;
                completed++;
            }
        };
        file.start();
    });
    unzip.register(UnzipInflate);
    for (let i = 0; i < bytes.length; i += 16384) {
        unzip.push(bytes.subarray(i, i + 16384), i + 16384 >= bytes.length);
        if (failure)
            throw failure;
        if (i % (1024 * 1024) === 0)
            await new Promise<void>(r => setTimeout(r, 0));
    }
    if (!count || completed !== count)
        throw new Error("This Office archive is incomplete or unreadable.");
    return files;
}
export const decode = (bytes?: Uint8Array) => bytes ? new TextDecoder("utf-8", { fatal: true }).decode(bytes) : "";
export async function writeZip(files: Record<string, Uint8Array | string>): Promise<Uint8Array<ArrayBuffer>> {
    const { zipSync, strToU8 } = await import("fflate");
    const entries = Object.entries(files);
    let total = 0;
    if (entries.length > 2000)
        throw new Error("This export exceeds 2,000 archive entries.");
    const encoded = entries.map(([name, data]) => {
        const bytes = typeof data === "string" ? strToU8(data) : data;
        total += bytes.length;
        if (total > 200 * 1024 * 1024)
            throw new Error("This export exceeds 200 MB. Convert fewer files or lower the image resolution.");
        return [name, bytes] as const;
    });
    return zipSync(Object.fromEntries(encoded), { level: 6 });
}
export async function bundleFiles(files: {
    name: string;
    blob: Blob;
}[]): Promise<Blob> {
    const { Zip, ZipPassThrough } = await import("fflate"), parts: BlobPart[] = [], used = new Set<string>();
    let total = 0, failure: Error | undefined;
    const zip = new Zip((error, data) => {
        if (error)
            failure = error;
        else {
            total += data.length;
            if (total > 180 * 1024 * 1024) {
                failure = new Error("The ZIP exceeds 180 MB. Download files separately.");
                return;
            }
            parts.push(new Blob([new Uint8Array(data).buffer]));
        }
    });
    try {
        for (const file of files) {
            let name = file.name.replace(/[\\/\u0000-\u001f]/g, "_"), suffix = 2;
            const base = name;
            while (used.has(name))
                name = base.replace(/(\.[^.]+)?$/, `-${suffix++}$1`);
            used.add(name);
            const entry = new ZipPassThrough(name);
            zip.add(entry);
            for (let offset = 0; offset < file.blob.size; offset += 1024 * 1024) {
                const bytes = new Uint8Array(await file.blob.slice(offset, offset + 1024 * 1024).arrayBuffer());
                entry.push(bytes, offset + bytes.length >= file.blob.size);
                if (failure)
                    throw failure;
            }
            if (!file.blob.size)
                entry.push(new Uint8Array(), true);
        }
        zip.end();
        if (failure)
            throw failure;
        return new Blob(parts, { type: "application/zip" });
    }
    finally {
        zip.terminate();
    }
}
