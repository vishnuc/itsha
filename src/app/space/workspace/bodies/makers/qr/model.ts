export type QrType = "link" | "text" | "wifi" | "contact" | "email" | "phone" | "sms";
export type Code = {
    id: string;
    name: string;
    type: QrType;
    value: string;
    network: string;
    password: string;
    security: "WPA" | "WEP" | "none";
    hidden: boolean;
    person: string;
    organisation: string;
    job: string;
    phones: string;
    email: string;
    website: string;
    address: string;
    subject: string;
    body: string;
    foreground: string;
    background: string;
    ecc: "L" | "M" | "Q" | "H";
    border: "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8";
    shape: "square" | "rounded";
    caption: string;
};
export type QrDoc = {
    v: 1;
    title: string;
    codes: Code[];
    pngSize: "256" | "512" | "1024" | "2048";
    printSize: "40" | "60" | "80" | "100";
    printMode: "one" | "sheet";
    page: "a4" | "letter";
};
const obj = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const str = (v: unknown, n: number) => typeof v === "string" ? v.slice(0, n).replace(/[\uD800-\uDFFF]/gu, "�") : "";
const choice = <T extends string>(v: unknown, options: readonly T[], fallback: T): T => options.includes(v as T) ? v as T : fallback;
const color = (v: unknown, fallback: string) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : fallback;
export function blankCode(id: string): Code { return { id, name: "QR code", type: "link", value: "", network: "", password: "", security: "WPA", hidden: false, person: "", organisation: "", job: "", phones: "", email: "", website: "", address: "", subject: "", body: "", foreground: "#000000", background: "#ffffff", ecc: "M", border: "4", shape: "square", caption: "" }; }
export function readQr(raw: unknown): QrDoc {
    const o = obj(raw), used = new Set<string>();
    const values = Array.isArray(o.codes) ? o.codes.slice(0, 24) : [{}];
    const codes = (values.length ? values : [{}]).map((v, i) => {
        const c = obj(v), proposed = str(c.id, 48);
        let id = /^[\w-]{1,48}$/.test(proposed) ? proposed : `code-${i}`;
        for (let n = i; used.has(id); n++)
            id = `code-${n}`;
        used.add(id);
        return { ...blankCode(id), name: typeof c.name === "string" ? str(c.name, 80) : "QR code", type: choice(c.type, ["link", "text", "wifi", "contact", "email", "phone", "sms"] as const, "link"), value: str(c.value, 1000), network: str(c.network, 120), password: str(c.password, 120), security: choice(c.security, ["WPA", "WEP", "none"] as const, "WPA"), hidden: c.hidden === true, person: str(c.person, 120), organisation: str(c.organisation, 120), job: str(c.job, 120), phones: str(c.phones, 200), email: str(c.email, 160), website: str(c.website, 300), address: str(c.address, 300), subject: str(c.subject, 200), body: str(c.body, 800), foreground: color(c.foreground, "#000000"), background: color(c.background, "#ffffff"), ecc: choice(c.ecc, ["L", "M", "Q", "H"] as const, "M"), border: choice(c.border, ["0", "1", "2", "3", "4", "5", "6", "7", "8"] as const, "4"), shape: choice(c.shape, ["square", "rounded"] as const, "square"), caption: str(c.caption, 120) };
    });
    return { v: 1, title: codes[0].name || "QR code", codes, pngSize: choice(o.pngSize, ["256", "512", "1024", "2048"] as const, "512"), printSize: choice(o.printSize, ["40", "60", "80", "100"] as const, "60"), printMode: choice(o.printMode, ["one", "sheet"] as const, "one"), page: choice(o.page, ["a4", "letter"] as const, "a4") };
}
const wifiEscape = (s: string) => s.replace(/[\\;,:\"]/g, "\\$&");
const vcardEscape = (s: string) => s.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/[,;]/g, "\\$&");
const foldVcard = (line: string) => {
    const encoder = new TextEncoder();
    let result = "", width = 0;
    for (const char of line) {
        const bytes = encoder.encode(char).length;
        if (width + bytes > 75) {
            result += "\r\n ";
            width = 1;
        }
        result += char;
        width += bytes;
    }
    return result;
};
const emailValid = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const phoneValid = (s: string) => /^\+?[0-9 ()-]{3,40}$/.test(s) && (s.match(/\d/g)?.length ?? 0) >= 3;
const websiteValid = (s: string) => {
    try {
        const u = new URL(s);
        return (u.protocol === "https:" || u.protocol === "http:") && !!u.hostname;
    }
    catch {
        return false;
    }
};
export function payload(c: Code): {
    text: string;
    error: string;
} {
    const fail = (error: string) => ({ text: "", error });
    const ok = (text: string) => ({ text, error: "" });
    switch (c.type) {
        case "link": return websiteValid(c.value.trim()) ? ok(c.value.trim()) : fail("Enter a complete http or https link.");
        case "text": return c.value.trim() ? ok(c.value) : fail("Enter text for the code.");
        case "wifi":
            if (!c.network.trim())
                return fail("Enter a network name.");
            if (c.security !== "none" && !c.password)
                return fail("Enter the Wi-Fi password.");
            return ok(`WIFI:T:${c.security === "none" ? "nopass" : c.security};S:${wifiEscape(c.network)};${c.security === "none" ? "" : `P:${wifiEscape(c.password)};`}H:${c.hidden ? "true" : "false"};;`);
        case "contact": {
            if (!c.person.trim())
                return fail("Enter the contact name.");
            if (c.email && !emailValid(c.email.trim()))
                return fail("Enter a valid contact email.");
            if (c.website && !websiteValid(c.website.trim()))
                return fail("Enter a complete contact website link.");
            const phones = c.phones.split(/\n|,/).map(s => s.trim()).filter(Boolean);
            if (phones.some(p => !phoneValid(p)))
                return fail("Enter valid contact phone numbers, one per line.");
            const fields = [`FN:${vcardEscape(c.person)}`, `N:${vcardEscape(c.person)};;;;`, c.organisation && `ORG:${vcardEscape(c.organisation)}`, c.job && `TITLE:${vcardEscape(c.job)}`, ...phones.map(p => `TEL:${vcardEscape(p)}`), c.email && `EMAIL:${vcardEscape(c.email)}`, c.website && `URL:${vcardEscape(c.website)}`, c.address && `ADR:;;${vcardEscape(c.address)};;;;`].filter(Boolean);
            return ok(["BEGIN:VCARD", "VERSION:3.0", ...fields, "END:VCARD"].map(foldVcard).join("\r\n"));
        }
        case "email":
            if (!emailValid(c.email.trim()))
                return fail("Enter a valid email address.");
            return ok(`mailto:${encodeURIComponent(c.email.trim()).replace(/%40/g, "@")}${c.subject || c.body ? `?${[c.subject && `subject=${encodeURIComponent(c.subject)}`, c.body && `body=${encodeURIComponent(c.body)}`].filter(Boolean).join("&")}` : ""}`);
        case "phone": return phoneValid(c.value.trim()) ? ok(`tel:${c.value.trim().replace(/[ ()-]/g, "")}`) : fail("Enter a valid phone number.");
        case "sms": return phoneValid(c.value.trim()) ? ok(`SMSTO:${c.value.trim().replace(/[ ()-]/g, "")}:${c.body}`) : fail("Enter a valid phone number.");
    }
}
function luminance(hex: string) { const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2]; }
export function contrastWarning(c: Code) { const fg = luminance(c.foreground), bg = luminance(c.background), ratio = (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05); return fg >= bg ? "Foreground is lighter than the background; scanners may not read it." : ratio < 4.5 ? "Low contrast may make this code hard to scan." : c.border !== "4" && Number(c.border) < 4 ? "A quiet zone of at least four modules is recommended for scanning." : ""; }
export function svg(c: Code, matrix: boolean[][]) { const n = matrix.length, extra = c.caption ? Math.ceil(Math.max(5, n * .16)) : 0, cells = matrix.flatMap((row, y) => row.map((on, x) => on ? `<rect x="${x}" y="${y}" width="1" height="1"${c.shape === "rounded" ? ' rx="0.22"' : ""}/>` : "").filter(Boolean)).join(""); const caption = c.caption.replace(/[&<>"']/g, x => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[x]!); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n + extra}" width="${n}" height="${n + extra}"><rect width="${n}" height="${n + extra}" fill="${c.background}"/><g fill="${c.foreground}"${c.shape === "square" ? ' shape-rendering="crispEdges"' : ""}>${cells}${caption ? `<text x="${n / 2}" y="${n + extra * .65}" text-anchor="middle" font-family="sans-serif" font-size="${Math.max(2, n * .045)}"${[...c.caption].length * Math.max(2, n * .045) * .6 > n * .9 ? ` textLength="${n * .9}" lengthAdjust="spacingAndGlyphs"` : ""}>${caption}</text>` : ""}</g></svg>`; }
