import { PAPER, photoSvg, svgRoot, svgText, wrapText, type Photos, type Sheet } from "../layout-kit/art.ts";
import { calendarMonths, type PrintCalendarDoc } from "./model.ts";
export function calendarSheets(doc: PrintCalendarDoc, photos: Photos): Sheet[] {
    const base = PAPER[doc.size], width = doc.orientation === "portrait" ? base[0] : base[1], height = doc.orientation === "portrait" ? base[1] : base[0];
    const h = 800 * height / width, pad = 36, gridWidth = 800 - pad * 2, cw = gridWidth / 7, ink = "#17212B", muted = "#52616E", accent = "#244B73", hair = "#D8DFE6", font = "system-ui, sans-serif";
    return calendarMonths(doc).map(month => {
        const photo = photos[month.key], originalPhotoHeight = photo ? (doc.orientation === "portrait" ? 190 : 110) : 0;
        const savedNote = doc.notes.find(n => n.month === month.key)?.text ?? "";
        let scale = 1, noteLines: string[] = [], notesHeight = 0, gridTop = 0;
        for (let n = 0; n < 100; n++) {
            noteLines = savedNote ? wrapText(savedNote, gridWidth, 15 * scale) : [];
            notesHeight = (doc.notesLines * 24 + noteLines.length * 20 + (doc.notesLines || savedNote ? 50 : 0)) * scale;
            gridTop = (126 + originalPhotoHeight + (photo ? 16 : 0)) * scale;
            if (gridTop + 6 * 70 * scale + notesHeight + pad <= h)
                break;
            scale *= .94;
        }
        const photoHeight = originalPhotoHeight * scale, gridBottom = h - pad - notesHeight, rowHeight = (gridBottom - gridTop) / 6;
        let smallText = scale < .6;
        const photoArt = photo ? photoSvg(photo, pad, 88 * scale, gridWidth, photoHeight) : "";
        const weekdays = doc.weekStart === "mon" ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const weekHeader = weekdays.map((day, i) => svgText([day], pad + i * cw + 8, gridTop - 12 * scale, 14 * scale, muted, font, 600)).join("");
        const first = new Date(Date.UTC(month.year, month.month - 1, 1)).getUTCDay(), offset = doc.weekStart === "mon" ? (first + 6) % 7 : first;
        const days = new Date(Date.UTC(month.year, month.month, 0)).getUTCDate();
        const dates = Array.from({ length: 42 }, (_, i) => {
            const day = i - offset + 1, x = pad + i % 7 * cw, y = gridTop + Math.floor(i / 7) * rowHeight;
            const border = `<rect x="${x}" y="${y}" width="${cw}" height="${rowHeight}" fill="#FFFFFF" stroke="${hair}" stroke-width=".8"/>`;
            if (day < 1 || day > days)
                return border;
            const date = `${month.key}-${String(day).padStart(2, "0")}`, holidays = doc.holidays.filter(v => v.date === date && v.label).map(v => v.label);
            let size = 12 * scale, lines = holidays.flatMap(value => wrapText(value, cw - 16, size));
            for (let n = 0; n < 100 && lines.length * size * 1.25 > rowHeight - 40 * scale; n++) {
                size *= .9;
                lines = holidays.flatMap(value => wrapText(value, cw - 16, size));
            }
            if (size < 9 * scale)
                smallText = true;
            return `${border}${svgText([String(day)], x + 8, y + 22 * scale, 18 * scale, ink, font, 600)}${svgText(lines, x + 8, y + 40 * scale, size, accent, font, 400, 1.25)}`;
        }).join("");
        let notes = "";
        if (notesHeight) {
            let y = gridBottom + 27 * scale;
            notes += svgText(["Notes"], pad, y, 14 * scale, muted, font, 600);
            y += 22 * scale;
            notes += svgText(noteLines, pad, y, 15 * scale, ink, font);
            y += (noteLines.length * 20 + 8) * scale;
            notes += Array.from({ length: doc.notesLines }, (_, i) => `<path d="M${pad} ${y + i * 24 * scale}H${800 - pad}" stroke="${hair}" stroke-width="1"/>`).join("");
        }
        return { label: month.label, width, height, smallText, svg: svgRoot(`${doc.title} · ${month.label}`, width, height, `<rect width="800" height="${h}" fill="#FFFFFF"/>${svgText([month.label], pad, 60 * scale, 34 * scale, ink, font, 600)}${photoArt}${weekHeader}${dates}${notes}`) };
    });
}
