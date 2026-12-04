import { summarize } from "./model.ts";
export async function selfCheck(signal: AbortSignal, progress: (s: string) => void) {
    const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib"), pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const paint = (page: ReturnType<typeof pdf.addPage>, text: string, x: number, y: number, size = 11) => page.drawText(text, { x, y, size, font, color: rgb(.1, .15, .2) });
    const one = pdf.addPage([612, 792]);
    one.drawText("Conversion sample", { x: 48, y: 730, size: 24, font: bold });
    paint(one, "A flowing paragraph with two consecutive lines.", 48, 690);
    paint(one, "Its second line belongs to the same paragraph.", 48, 675);
    paint(one, "1. First numbered item", 48, 640);
    paint(one, "2. Second numbered item", 48, 623);
    const xs = [48, 210, 390], ys = [580, 552, 524, 496];
    for (const y of ys)
        one.drawLine({ start: { x: 48, y }, end: { x: 390, y }, thickness: .6 });
    for (const x of xs)
        one.drawLine({ start: { x, y: 496 }, end: { x, y: 580 }, thickness: .6 });
    [["Name", "Value"], ["Alpha", "12"], ["Beta", "24"]].forEach((row, i) => row.forEach((text, j) => paint(one, text, xs[j] + 6, ys[i] - 18)));
    const { makeCanvas } = await import("./surfaces.ts"), canvas = makeCanvas(48, 32);
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#28445b";
    ctx.fillRect(0, 0, 48, 32);
    const image = await pdf.embedPng(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer());
    canvas.width = canvas.height = 1;
    one.drawImage(image, { x: 48, y: 400, width: 96, height: 64 });
    const two = pdf.addPage([612, 792]);
    two.drawText("Two columns", { x: 48, y: 730, size: 20, font: bold });
    for (let i = 0; i < 12; i++) {
        paint(two, `Left column line ${i + 1} for reading.`, 48, 680 - i * 15);
        paint(two, `Right column line ${i + 1} continues.`, 330, 680 - i * 15);
    }
    for (const [i, p] of pdf.getPages().entries()) {
        paint(p, "Sample header", 48, 765, 9);
        paint(p, `Page ${i + 1}`, 285, 25, 9);
    }
    const { openPdf } = await import("./pdf.ts"), handle = await openPdf(await pdf.save(), signal);
    try {
        const { extractPdf } = await import("./pdf-layout.ts"), doc = await extractPdf(handle, "editable", signal, progress), { readDocx, writeDocx } = await import("./docx.ts"), bytes = await writeDocx(doc), roundTrip = await readDocx(bytes);
        return { detected: summarize(doc), roundTrip: summarize(roundTrip), bytes: bytes.length, expected: { pages: 2, headings: "at least 2", tables: "at least 1", images: "at least 1", columns: 2 }, warnings: doc.warnings ?? [], note: "Diagnostic only; layout still needs verification in Word, Pages, Google Docs and LibreOffice." };
    }
    finally {
        handle.dispose();
    }
}
