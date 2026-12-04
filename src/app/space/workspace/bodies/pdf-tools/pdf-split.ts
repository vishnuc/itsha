import { MAX_BYTES, check, createWriteCache, fail, pause, writePdf, type WriteContext } from "./pdf-core.ts";
export async function splitZip(s: WriteContext, groups: number[][], signal: AbortSignal): Promise<Blob> {
    if (groups.reduce((n, g) => n + g.length, 0) > 3000)
        fail("These ranges repeat more than 3,000 pages. Use fewer overlapping ranges.");
    const { Zip, ZipPassThrough } = await import("fflate"), chunks: ArrayBuffer[] = [];
    let size = 0, failure: Error | null = null;
    const zip = new Zip((error, chunk) => {
        if (error) {
            failure = error;
            return;
        }
        size += chunk.length;
        if (size > MAX_BYTES) {
            failure = new Error("ZIP_TOO_LARGE");
            return;
        }
        chunks.push(new Uint8Array(chunk).buffer);
    });
    const documents = createWriteCache();
    try {
        for (let i = 0; i < groups.length; i++) {
            check(signal);
            const group = groups[i], bytes = await writePdf(s, group.map(n => s.pages[n]), signal, documents);
            check(signal);
            const file = new ZipPassThrough(`${String(i + 1).padStart(3, "0")}-pages-${group[0] + 1}-${group[group.length - 1] + 1}.pdf`);
            zip.add(file);
            file.push(bytes, true);
            if (failure)
                fail("The ZIP is too large for this device. Split a smaller batch.");
            s.onProgress?.(`Preparing file ${i + 1} of ${groups.length}`, i + 1, groups.length);
            await pause();
        }
        zip.end();
        check(signal);
        if (failure)
            fail("The ZIP could not be prepared. Split a smaller batch.");
        return new Blob(chunks, { type: "application/zip" });
    }
    finally {
        zip.terminate();
    }
}
