"use client";
import { pngDensity } from "../layout-kit/art.ts";
import { escapeHtml, type MakerDocument } from "../kit-render.ts";
import { slideImage, type SlidesDoc } from "./model.ts";
import { slideScene, slideSvg, type SlideScene, type TextBox } from "./scene.ts";
function loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const image = new Image();
        const timer = window.setTimeout(() => { image.src = ""; reject(new Error("This browser could not read the image.")); }, 15000);
        image.onload = () => {
            clearTimeout(timer);
            if (image.naturalWidth && image.naturalHeight)
                resolve(image);
            else
                reject(new Error("This image is empty."));
        };
        image.onerror = () => { clearTimeout(timer); reject(new Error("This browser could not read the image. Try JPEG or PNG.")); };
        image.src = src;
    });
}
function encode(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob && blob.type === type ? resolve(blob) : reject(new Error(`This browser cannot write ${type === "image/png" ? "PNG" : "JPEG"} images.`)), type, quality));
}
function dataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error("The image could not be read.")); reader.readAsDataURL(blob); });
}
async function imageDimensions(file: File): Promise<{
    width: number;
    height: number;
}> {
    const view = new DataView(await file.slice(0, 1024 * 1024).arrayBuffer()), length = view.byteLength;
    const ascii = (at: number, count: number) => at + count <= length ? Array.from({ length: count }, (_, i) => String.fromCharCode(view.getUint8(at + i))).join("") : "";
    if (length >= 24 && view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a)
        return { width: view.getUint32(16), height: view.getUint32(20) };
    if (length >= 4 && view.getUint16(0) === 0xffd8) {
        let at = 2;
        while (at + 4 <= length && view.getUint8(at) === 0xff) {
            while (at < length && view.getUint8(at) === 0xff)
                at++;
            if (at + 3 > length)
                break;
            const marker = view.getUint8(at++);
            if (marker === 0xda || marker === 0xd9)
                break;
            if (marker === 0x01 || marker >= 0xd0 && marker <= 0xd8)
                continue;
            const size = view.getUint16(at);
            if (size < 2 || at + size > length)
                break;
            if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker) && size >= 7)
                return { width: view.getUint16(at + 5), height: view.getUint16(at + 3) };
            at += size;
        }
    }
    if (length >= 30 && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") {
        const chunk = ascii(12, 4), uint24 = (at: number) => view.getUint8(at) + view.getUint8(at + 1) * 256 + view.getUint8(at + 2) * 65536;
        if (chunk === "VP8X")
            return { width: uint24(24) + 1, height: uint24(27) + 1 };
        if (chunk === "VP8L" && view.getUint8(20) === 0x2f)
            return { width: (view.getUint8(21) | (view.getUint8(22) & 0x3f) << 8) + 1, height: ((view.getUint8(22) >> 6) | view.getUint8(23) << 2 | (view.getUint8(24) & 0xf) << 10) + 1 };
        if (chunk === "VP8 " && ascii(23, 3) === "\x9d\x01\x2a")
            return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
    }
    throw new Error("The image header could not be read. Try saving a fresh JPEG or PNG.");
}
export const SLIDE_IMAGE_CHARACTERS = 40000;
export async function importSlideImage(file: File, maxCharacters: number): Promise<string> {
    if (!/\.(jpe?g|png|webp)$/i.test(file.name) && !["image/jpeg", "image/png", "image/webp"].includes(file.type))
        throw new Error("Choose a JPEG, PNG or WebP image.");
    if (!file.size || file.size > 12 * 1024 * 1024)
        throw new Error("Choose an image smaller than 12 MB.");
    if (maxCharacters < 1200)
        throw new Error("There is not enough room in this deck for an image. Shorten the deck or remove another image first.");
    const dimensions = await imageDimensions(file);
    if (!dimensions.width || !dimensions.height || dimensions.width * dimensions.height > 40000000)
        throw new Error("Choose an image under 40 megapixels.");
    const url = URL.createObjectURL(file);
    try {
        const image = await loadImage(url);
        if (image.naturalWidth * image.naturalHeight > 40000000)
            throw new Error("Choose an image under 40 megapixels.");
        const canvas = document.createElement("canvas"), context = canvas.getContext("2d");
        if (!context)
            throw new Error("This browser cannot prepare images.");
        let edge = 1600;
        for (let attempt = 0; attempt < 16; attempt++) {
            const scale = Math.min(1, edge / Math.max(image.naturalWidth, image.naturalHeight));
            canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
            canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
            context.fillStyle = "#FFFFFF";
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            const blob = await encode(canvas, "image/jpeg", attempt < 4 ? .8 : .68);
            const src = await dataUrl(blob);
            if (src.length <= maxCharacters && slideImage(src)) {
                canvas.width = canvas.height = 1;
                return src;
            }
            if (scale === 1 && edge > Math.max(image.naturalWidth, image.naturalHeight))
                edge = Math.max(image.naturalWidth, image.naturalHeight);
            edge *= .85;
        }
        throw new Error("This image cannot fit in the saved deck. Try a simpler image or remove some slide content.");
    }
    finally {
        URL.revokeObjectURL(url);
    }
}
export async function slidePng(scene: SlideScene, dpi = 300): Promise<Blob> {
    const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
    if (!ctx)
        throw new Error("This browser cannot export PNG images.");
    const image = scene.image?.src ? await loadImage(scene.image.src) : null;
    const scale = dpi / 96;
    canvas.width = Math.round(scene.width * scale);
    canvas.height = Math.round(scene.height * scale);
    ctx.scale(scale, scale);
    ctx.fillStyle = scene.background;
    ctx.fillRect(0, 0, scene.width, scene.height);
    if (scene.rule) {
        ctx.fillStyle = scene.accent;
        ctx.fillRect(72, 32, 64, 5);
    }
    if (image && scene.image) {
        const b = fitImage(scene.image, image);
        ctx.drawImage(image, b.x, b.y, b.w, b.h);
    }
    for (const box of scene.texts) {
        ctx.font = `${box.bold ? "bold " : ""}${box.size}px "${box.font}"`;
        ctx.fillStyle = box.color;
        ctx.textAlign = box.align === "center" ? "center" : "left";
        ctx.textBaseline = "alphabetic";
        let y = box.y + box.size;
        for (const p of box.paragraphs) {
            p.lines.forEach((line, i) => {
                if (p.bullet && i === 0)
                    ctx.fillText("•", box.x, y);
                ctx.fillText(line, box.align === "center" ? box.x + box.w / 2 : box.x + (p.bullet ? box.size : 0), y);
                y += box.lineHeight;
            });
            if (p.bullet)
                y += box.size * .38;
        }
    }
    const blob = await encode(canvas, "image/png");
    canvas.width = canvas.height = 1;
    return pngDensity(blob, dpi);
}
function fitImage(box: {
    x: number;
    y: number;
    w: number;
    h: number;
}, image: HTMLImageElement) {
    const scale = Math.min(box.w / image.naturalWidth, box.h / image.naturalHeight), w = image.naturalWidth * scale, h = image.naturalHeight * scale;
    return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}
export async function slidesPrintDocument(doc: SlidesDoc): Promise<MakerDocument> {
    for (const s of doc.slides)
        if (s.layout === "image" && s.image)
            await loadImage(s.image);
    const w = doc.ratio === "16:9" ? 1280 : 960;
    return { title: doc.title, page: { size: "a4", margin: 5 },
        html: doc.slides.map((s, i) => `<section class="sld-print">${s.layout === "image" && s.image ? `<img class="sld-preload" src="${esc(s.image)}" alt="">` : ""}${slideSvg(slideScene(doc, s), `${doc.title} — ${i + 1}`)}</section>`).join(""),
        css: `@page{size:${w / 96}in 7.5in;margin:0}html,body{width:${w}px;margin:0!important;padding:0!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}#mk-source{width:${w}px}.sld-print{width:${w}px;height:720px;overflow:hidden;break-inside:avoid;break-after:page;page-break-after:always;line-height:0}.sld-print:last-child{break-after:auto;page-break-after:auto}.sld-print svg{display:block;width:100%;height:100%}.sld-preload{display:none}` };
}
const NS_A = "http://schemas.openxmlformats.org/drawingml/2006/main", NS_P = "http://schemas.openxmlformats.org/presentationml/2006/main", NS_R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const rootNs = `xmlns:a="${NS_A}" xmlns:r="${NS_R}" xmlns:p="${NS_P}"`;
const xml = (s: string) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>${s}`;
const esc = (value: string) => escapeHtml(value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, ""));
const emu = (value: number) => Math.round(value * 9525);
const color = (hex: string) => `<a:solidFill><a:srgbClr val="${hex.slice(1)}"/></a:solidFill>`;
const transform = (b: {
    x: number;
    y: number;
    w: number;
    h: number;
}) => `<a:xfrm><a:off x="${emu(b.x)}" y="${emu(b.y)}"/><a:ext cx="${emu(b.w)}" cy="${emu(b.h)}"/></a:xfrm>`;
const group = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
const clrMap = '<p:clrMap accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" bg1="lt1" bg2="lt2" folHlink="folHlink" hlink="hlink" tx1="dk1" tx2="dk2"/>';
const rels = (items: {
    id: string;
    type: string;
    target: string;
}[]) => xml(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items.map(r => `<Relationship Id="${r.id}" Type="${NS_R}/${r.type}" Target="${esc(r.target)}"/>`).join("")}</Relationships>`);
function textShape(box: TextBox, id: number): string {
    const runProps = `lang="en-US" sz="${Math.round(box.size * 75)}" b="${box.bold ? 1 : 0}"`;
    const style = `${color(box.color)}<a:latin typeface="${box.font}"/><a:ea typeface="${box.font}"/><a:cs typeface="${box.font}"/>`;
    const paragraphs = box.paragraphs.map(p => `<a:p><a:pPr algn="${box.align === "center" ? "ctr" : "l"}" marL="${p.bullet ? emu(box.size) : 0}" indent="${p.bullet ? -emu(box.size) : 0}"><a:lnSpc><a:spcPts val="${Math.round(box.lineHeight * 75)}"/></a:lnSpc><a:spcAft><a:spcPts val="${p.bullet ? Math.round(box.size * .38 * 75) : 0}"/></a:spcAft>${p.bullet ? '<a:buFont typeface="Arial"/><a:buChar char="•"/>' : '<a:buNone/>'}</a:pPr>${p.lines.map((line, i) => `${i ? `<a:br><a:rPr ${runProps}>${style}</a:rPr></a:br>` : ""}<a:r><a:rPr ${runProps}>${style}</a:rPr><a:t xml:space="preserve">${esc(line)}</a:t></a:r>`).join("")}<a:endParaRPr ${runProps}>${style}</a:endParaRPr></a:p>`).join("");
    return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${esc(box.key)}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr>${transform(box)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln></p:spPr><p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t"><a:noAutofit/></a:bodyPr><a:lstStyle/>${paragraphs}</p:txBody></p:sp>`;
}
function themeXml(): string {
    const scheme = [["dk1", "17212B"], ["lt1", "FFFFFF"], ["dk2", "394957"], ["lt2", "F5F7FA"], ["accent1", "286B80"], ["accent2", "75BDB4"], ["accent3", "975124"], ["accent4", "71604C"], ["accent5", "684D7B"], ["accent6", "526372"], ["hlink", "0563C1"], ["folHlink", "954F72"]];
    const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
    const line = `<a:ln w="9525" cap="flat" cmpd="sng" algn="ctr">${fill}<a:prstDash val="solid"/><a:miter lim="800000"/></a:ln>`;
    return xml(`<a:theme xmlns:a="${NS_A}" name="Itsha"><a:themeElements><a:clrScheme name="Itsha">${scheme.map(([key, value]) => `<a:${key}><a:srgbClr val="${value}"/></a:${key}>`).join("")}</a:clrScheme><a:fontScheme name="Itsha"><a:majorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="Itsha"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${line.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`);
}
function notesXml(notes: string): string {
    const paragraphs = notes.split("\n").map(line => `<a:p><a:r><a:rPr lang="en-US" sz="1200"/><a:t xml:space="preserve">${esc(line)}</a:t></a:r><a:endParaRPr lang="en-US"/></a:p>`).join("");
    return xml(`<p:notes ${rootNs}><p:cSld><p:spTree>${group}<p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide image"/><p:cNvSpPr/><p:nvPr><p:ph type="sldImg" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/></p:sp><p:sp><p:nvSpPr><p:cNvPr id="3" name="Speaker notes"/><p:cNvSpPr txBox="1"/><p:nvPr><p:ph type="body" idx="2"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>${paragraphs}</p:txBody></p:sp></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`);
}
export async function slidesPptx(doc: SlidesDoc): Promise<Blob> {
    if (!doc.slides.length)
        throw new Error("Add a slide before exporting.");
    const { zipSync, strToU8 } = await import("fflate");
    const files: Record<string, Uint8Array> = {}, put = (path: string, body: string) => { files[path] = strToU8(body); };
    const overrides: [
        string,
        string
    ][] = [["/ppt/presentation.xml", "presentation.main"], ["/ppt/slideMasters/slideMaster1.xml", "slideMaster"], ["/ppt/slideLayouts/slideLayout1.xml", "slideLayout"], ["/ppt/notesMasters/notesMaster1.xml", "notesMaster"]];
    const w = doc.ratio === "16:9" ? 1280 : 960;
    put("_rels/.rels", xml(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${NS_R}/officeDocument" Target="ppt/presentation.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${NS_R}/extended-properties" Target="docProps/app.xml"/></Relationships>`));
    put("docProps/core.xml", xml(`<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(doc.title)}</dc:title><dc:creator>Itsha</dc:creator></cp:coreProperties>`));
    put("docProps/app.xml", xml(`<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Itsha</Application><PresentationFormat>${doc.ratio === "16:9" ? "Widescreen" : "On-screen Show (4:3)"}</PresentationFormat><Slides>${doc.slides.length}</Slides><Notes>${doc.slides.length}</Notes></Properties>`));
    put("ppt/presentation.xml", xml(`<p:presentation ${rootNs}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:notesMasterIdLst><p:notesMasterId r:id="rId2"/></p:notesMasterIdLst><p:sldIdLst>${doc.slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 3}"/>`).join("")}</p:sldIdLst><p:sldSz cx="${emu(w)}" cy="${emu(720)}" type="${doc.ratio === "16:9" ? "screen16x9" : "screen4x3"}"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle/></p:presentation>`));
    put("ppt/_rels/presentation.xml.rels", rels([{ id: "rId1", type: "slideMaster", target: "slideMasters/slideMaster1.xml" }, { id: "rId2", type: "notesMaster", target: "notesMasters/notesMaster1.xml" }, ...doc.slides.map((_, i) => ({ id: `rId${i + 3}`, type: "slide", target: `slides/slide${i + 1}.xml` }))]));
    put("ppt/slideMasters/slideMaster1.xml", xml(`<p:sldMaster ${rootNs}><p:cSld name="Itsha"><p:spTree>${group}</p:spTree></p:cSld>${clrMap}<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>`));
    put("ppt/slideMasters/_rels/slideMaster1.xml.rels", rels([{ id: "rId1", type: "slideLayout", target: "../slideLayouts/slideLayout1.xml" }, { id: "rId2", type: "theme", target: "../theme/theme1.xml" }]));
    put("ppt/slideLayouts/slideLayout1.xml", xml(`<p:sldLayout ${rootNs} type="blank" preserve="1"><p:cSld name="Blank"><p:spTree>${group}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`));
    put("ppt/slideLayouts/_rels/slideLayout1.xml.rels", rels([{ id: "rId1", type: "slideMaster", target: "../slideMasters/slideMaster1.xml" }]));
    put("ppt/theme/theme1.xml", themeXml());
    put("ppt/notesMasters/notesMaster1.xml", xml(`<p:notesMaster ${rootNs}><p:cSld><p:spTree>${group}<p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide image"/><p:cNvSpPr/><p:nvPr><p:ph type="sldImg" idx="1"/></p:nvPr></p:nvSpPr><p:spPr>${transform({ x: 72, y: 72, w: 576, h: 324 })}</p:spPr></p:sp><p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes"/><p:cNvSpPr txBox="1"/><p:nvPr><p:ph type="body" idx="2"/></p:nvPr></p:nvSpPr><p:spPr>${transform({ x: 72, y: 440, w: 576, h: 440 })}</p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-US" sz="1200"/></a:p></p:txBody></p:sp></p:spTree></p:cSld>${clrMap}<p:hf hdr="0" ftr="0" dt="0" sldNum="0"/><p:notesStyle/></p:notesMaster>`));
    put("ppt/notesMasters/_rels/notesMaster1.xml.rels", rels([{ id: "rId1", type: "theme", target: "../theme/theme1.xml" }]));
    for (let i = 0; i < doc.slides.length; i++) {
        const s = doc.slides[i], scene = slideScene(doc, s), n = i + 1;
        let shapes = scene.rule ? `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Accent"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${transform({ x: 72, y: 32, w: 64, h: 5 })}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${color(scene.accent)}<a:ln><a:noFill/></a:ln></p:spPr></p:sp>` : "";
        shapes += scene.texts.map((box, j) => textShape(box, j + 3)).join("");
        const relationships = [{ id: "rId1", type: "slideLayout", target: "../slideLayouts/slideLayout1.xml" }, { id: "rId2", type: "notesSlide", target: `../notesSlides/notesSlide${n}.xml` }];
        if (scene.image?.src) {
            const image = await loadImage(scene.image.src), box = fitImage(scene.image, image), ext = scene.image.src.startsWith("data:image/png;") ? "png" : "jpeg";
            const binary = atob(scene.image.src.split(",")[1]);
            files[`ppt/media/image${n}.${ext}`] = Uint8Array.from(binary, c => c.charCodeAt(0));
            relationships.push({ id: "rId3", type: "image", target: `../media/image${n}.${ext}` });
            shapes += `<p:pic><p:nvPicPr><p:cNvPr id="20" name="Slide image"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId3"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr>${transform(box)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
        }
        put(`ppt/slides/slide${n}.xml`, xml(`<p:sld ${rootNs}><p:cSld name="${esc(s.title)}"><p:bg><p:bgPr>${color(scene.background)}<a:effectLst/></p:bgPr></p:bg><p:spTree>${group}${shapes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`));
        put(`ppt/slides/_rels/slide${n}.xml.rels`, rels(relationships));
        put(`ppt/notesSlides/notesSlide${n}.xml`, notesXml(s.notes));
        put(`ppt/notesSlides/_rels/notesSlide${n}.xml.rels`, rels([{ id: "rId1", type: "notesMaster", target: "../notesMasters/notesMaster1.xml" }, { id: "rId2", type: "slide", target: `../slides/slide${n}.xml` }]));
        overrides.push([`/ppt/slides/slide${n}.xml`, "slide"], [`/ppt/notesSlides/notesSlide${n}.xml`, "notesSlide"]);
    }
    put("[Content_Types].xml", xml(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>${overrides.map(([part, type]) => `<Override PartName="${part}" ContentType="application/vnd.openxmlformats-officedocument.presentationml.${type}+xml"/>`).join("")}<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`));
    return new Blob([zipSync(files, { level: 6 })], { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" });
}
