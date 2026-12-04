import { context, cover, imageBlob, surface, type Placement } from "../collage/local-images.tsx";
export const PRESETS = {
    "US · 2 × 2 in": { width: 50.8, height: 50.8, min: 25.4, max: 34.925, source: "https://travel.state.gov/content/travel/en/passports/how-apply/photos.html", note: "Printed applications only. Online renewal uses the original digital photo. White or off-white background; no filters or retouching." },
    "UK · 35 × 45 mm": { width: 35, height: 45, min: 29, max: 34, source: "https://www.gov.uk/photos-for-passports/photo-requirements", note: "Paper applications only. Use a properly framed original; do not cut down a larger photograph. For online applications, upload the uncropped original." },
    "Germany · 35 × 45 mm": { width: 35, height: 45, min: 32, max: 36, source: "https://uk.diplo.de/uk-de/02/reisepass-und-personalausweis/passfotos-2455552", note: "Paper photo reference for consular applications. Domestic German applications can require secure digital submission from an approved provider." },
    "India · 2 × 2 in (consular print)": { width: 50.8, height: 50.8, min: 0, max: 0, source: "https://www.indembarg.gov.in/page/photo-guidelines-for-india-passport/", note: "Consular printed photo, not the Passport Seva digital upload. Follow your consulate's face-coverage instructions; no crown-to-chin range is asserted here." },
    "Australia · 35 × 45 mm": { width: 35, height: 45, min: 32, max: 36, source: "https://www.passports.gov.au/PhotoGuidelines", note: "This size is within the permitted 35–40 × 45–50 mm range. Use a recent, unaltered photo on white or light gray." },
    "Canada · 50 × 70 mm": { width: 50, height: 70, min: 31, max: 36, source: "https://www.canada.ca/en/immigration-refugees-citizenship/services/canadian-passports/photos.html", note: "Printed photo reference only. Photos must be taken by a commercial photographer; one needs the required details on its back. Do not digitally alter the photo." },
    "China · 33 × 48 mm": { width: 33, height: 48, min: 0, max: 0, source: "https://gjzwfw.www.gov.cn/fwmh/item/v3/item_1110000000001301271001002002000.do", note: "Printed passport photo size. Check the official diagram for head width, head height and margins; no automatic biometric check is provided." },
    "Japan · 35 × 45 mm": { width: 35, height: 45, min: 32, max: 36, source: "https://www.mofa.go.jp/mofaj/toko/passport/ic_photo.html", note: "Printed applications only. Crown-to-chin is 34 ± 2 mm, with 4 ± 2 mm above the crown. Online uploads use different pixel specifications." },
    Custom: { width: 35, height: 45, min: 29, max: 34, source: "", note: "Custom dimensions are not an official passport preset. Check the receiving authority's requirements." },
};
export type PhotoOptions = Placement & {
    width: number;
    height: number;
    dpi: number;
    brightness: number;
    contrast: number;
    background: string;
};
export function photoPixels(options: PhotoOptions) { return { width: Math.round(options.width / 25.4 * options.dpi), height: Math.round(options.height / 25.4 * options.dpi) }; }
export function drawPassport(canvas: HTMLCanvasElement, image: HTMLCanvasElement, options: PhotoOptions, edge?: number) {
    const pixels = photoPixels(options), scale = edge ? Math.min(1, edge / Math.max(pixels.width, pixels.height)) : 1;
    canvas.width = Math.max(1, Math.round(pixels.width * scale));
    canvas.height = Math.max(1, Math.round(pixels.height * scale));
    const ctx = context(canvas);
    ctx.fillStyle = options.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    cover(ctx, image, canvas.width, canvas.height, options);
    if (options.brightness || options.contrast) {
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height), data = pixels.data, contrast = (100 + options.contrast) / (100 - options.contrast), light = options.brightness * 2.55;
        for (let i = 0; i < data.length; i += 4)
            for (let c = 0; c < 3; c++)
                data[i + c] = (data[i + c] - 128) * contrast + 128 + light;
        ctx.putImageData(pixels, 0, 0);
    }
    return canvas;
}
export const SHEETS = { "4 × 6 in": { width: 101.6, height: 152.4 }, "10 × 15 cm": { width: 100, height: 150 } };
export function sheetPlan(options: PhotoOptions, sheet: keyof typeof SHEETS) {
    const mm = SHEETS[sheet];
    const grid = (gap: number, margin: number) => {
        const columns = Math.max(0, Math.floor((mm.width - margin * 2 + gap) / (options.width + gap) + 1e-9)), rows = Math.max(0, Math.floor((mm.height - margin * 2 + gap) / (options.height + gap) + 1e-9));
        return { mm, columns, rows, count: columns * rows, gap };
    };
    const spaced = grid(2, 3), packed = grid(0, 0);
    return packed.count > spaced.count ? packed : spaced;
}
export function drawSheet(photo: HTMLCanvasElement, options: PhotoOptions, sheet: keyof typeof SHEETS) {
    const plan = sheetPlan(options, sheet);
    if (!plan.count)
        throw new Error("This photo is too large for the sheet. Choose a smaller size or export one photo.");
    const unit = options.dpi / 25.4, canvas = surface(Math.round(plan.mm.width * unit), Math.round(plan.mm.height * unit)), ctx = context(canvas);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const width = options.width * unit, height = options.height * unit, gap = plan.gap * unit;
    const left = (canvas.width - plan.columns * width - (plan.columns - 1) * gap) / 2, top = (canvas.height - plan.rows * height - (plan.rows - 1) * gap) / 2;
    for (let row = 0; row < plan.rows; row++)
        for (let col = 0; col < plan.columns; col++)
            ctx.drawImage(photo, left + col * (width + gap), top + row * (height + gap), width, height);
    return canvas;
}
function crc32(bytes: Uint8Array) {
    let crc = 0xffffffff;
    for (const byte of bytes) {
        crc ^= byte;
        for (let i = 0; i < 8; i++)
            crc = crc >>> 1 ^ (crc & 1 ? 0xedb88320 : 0);
    }
    return (crc ^ 0xffffffff) >>> 0;
}
export async function printBlob(canvas: HTMLCanvasElement, format: "JPG" | "PNG", dpi: number) {
    const blob = await imageBlob(canvas, format), bytes = new Uint8Array(await blob.arrayBuffer());
    if (format === "JPG") {
        const data = new DataView(bytes.buffer);
        let at = 2;
        while (at + 18 <= bytes.length && bytes[at] === 0xff) {
            const marker = bytes[at + 1];
            if (marker === 0xda || marker === 0xd9)
                break;
            const length = data.getUint16(at + 2);
            if (length < 2 || at + 2 + length > bytes.length)
                break;
            if (marker === 0xe0 && length >= 16 && String.fromCharCode(...bytes.slice(at + 4, at + 9)) === "JFIF\0") {
                bytes[at + 11] = 1;
                data.setUint16(at + 12, dpi);
                data.setUint16(at + 14, dpi);
                return new Blob([bytes], { type: blob.type });
            }
            at += length + 2;
        }
        const header = new Uint8Array([255, 224, 0, 16, 74, 70, 73, 70, 0, 1, 2, 1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255, 0, 0]);
        return new Blob([bytes.slice(0, 2), header, bytes.slice(2)], { type: blob.type });
    }
    const chunk = new Uint8Array(21), data = new DataView(chunk.buffer);
    data.setUint32(0, 9);
    chunk.set([112, 72, 89, 115], 4);
    const ppm = Math.round(dpi / .0254);
    data.setUint32(8, ppm);
    data.setUint32(12, ppm);
    chunk[16] = 1;
    data.setUint32(17, crc32(chunk.slice(4, 17)));
    const parts: BlobPart[] = [bytes.slice(0, 33), chunk];
    let at = 33;
    while (at + 12 <= bytes.length) {
        const length = new DataView(bytes.buffer).getUint32(at), end = at + length + 12;
        if (end > bytes.length)
            throw new Error("The PNG encoder returned incomplete data.");
        if (String.fromCharCode(...bytes.slice(at + 4, at + 8)) !== "pHYs")
            parts.push(bytes.slice(at, end));
        at = end;
    }
    return new Blob(parts, { type: blob.type });
}
