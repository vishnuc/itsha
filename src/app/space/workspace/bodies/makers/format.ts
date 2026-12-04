export const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export function currencyDigits(currency: string): number {
    try {
        return new Intl.NumberFormat(undefined, { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
    }
    catch {
        return 2;
    }
}
export function formatMoney(minor: bigint | number, currency: string, locale?: string): string {
    const formatter = new Intl.NumberFormat(locale, { style: "currency", currency }), digits = currencyDigits(currency), factor = BigInt(10) ** BigInt(digits);
    const amount = typeof minor === "bigint" ? minor : BigInt(Math.round(minor)), absolute = amount < BigInt(0) ? -amount : amount;
    const whole = amount < BigInt(0) ? -(absolute / factor) : absolute / factor;
    const fraction = digits ? new Intl.NumberFormat(locale, { useGrouping: false, minimumIntegerDigits: digits, maximumFractionDigits: 0 }).format(absolute % factor) : "";
    return formatter.formatToParts(amount < BigInt(0) && whole === BigInt(0) ? -0 : whole).map(p => p.type === "fraction" ? fraction : p.value).join("");
}
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function writtenDate(value: string, style: "long" | "medium" = "long"): string {
    const m = /^(\d{4})(?:-(0[1-9]|1[0-2])(?:-(\d{2}))?)?$/.exec(value.trim());
    if (!m || !m[2] || m[1] < "1000")
        return value;
    const iso = `${m[1]}-${m[2]}-${m[3] ?? "01"}`, at = new Date(`${iso}T00:00:00Z`);
    if (!Number.isFinite(at.getTime()) || at.toISOString().slice(0, 10) !== iso)
        return value;
    const month = style === "long" ? "long" : "short";
    try {
        return new Intl.DateTimeFormat(undefined, m[3] ? { dateStyle: style, timeZone: "UTC" } : { month, year: "numeric", timeZone: "UTC" }).format(at);
    }
    catch {
        const name = MONTH_NAMES[at.getUTCMonth()], shown = style === "long" ? name : name.slice(0, 3);
        return m[3] ? `${shown} ${at.getUTCDate()}, ${m[1]}` : `${shown} ${m[1]}`;
    }
}
export function writtenTime(value: string): string {
    const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value.trim());
    if (!m)
        return value;
    const hour = Number(m[1]);
    try {
        return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(Date.UTC(2000, 0, 1, hour, Number(m[2]))));
    }
    catch {
        return `${hour % 12 || 12}:${m[2]} ${hour < 12 ? "AM" : "PM"}`;
    }
}
export function shortText(value: string, max: number): string {
    const text = value.replace(/\s+/g, " ").trim();
    if (text.length <= max)
        return text;
    const room = text.slice(0, max - 1), space = room.lastIndexOf(" ");
    return `${(space > max * .5 ? room.slice(0, space) : room).replace(/[\s,.;:!?-]+$/, "")}…`;
}
