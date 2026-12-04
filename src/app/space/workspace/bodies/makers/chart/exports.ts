export async function svgPng(svg: string, width: number, height: number, scale = 2): Promise<Blob> {
    const w = Math.ceil(width * scale), h = Math.ceil(height * scale);
    if (w > 32760 || h > 32760 || w * h > 32000000)
        throw new Error("This image is too large for PNG. Export SVG or print the paginated document.");
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }));
    const canvas = document.createElement("canvas"), image = new Image();
    try {
        await new Promise<void>((resolve, reject) => { const timeout = window.setTimeout(() => reject(new Error("This browser could not read the SVG image. Export SVG instead.")), 15000); image.onload = () => { clearTimeout(timeout); resolve(); }; image.onerror = () => { clearTimeout(timeout); reject(new Error("This browser could not read the SVG image. Export SVG instead.")); }; image.src = url; });
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx)
            throw new Error("This browser cannot create PNG images. Export SVG instead.");
        ctx.drawImage(image, 0, 0, w, h);
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
        if (!blob || blob.type !== "image/png")
            throw new Error("This browser cannot write PNG images. Export SVG instead.");
        return blob;
    }
    finally {
        URL.revokeObjectURL(url);
        canvas.width = 1;
        canvas.height = 1;
    }
}
