export type Day = {
    pairs: {
        in: string;
        out: string;
    }[];
    break: string;
    note: string;
};
export type Week = {
    start: string;
    days: Day[];
};
export type TimeCard = {
    v: 1;
    title: string;
    name: string;
    client: string;
    project: string;
    startDay: "monday" | "sunday";
    rounding: "0" | "5" | "6" | "15";
    daily: string;
    weekly: string;
    rate: string;
    multiplier: string;
    page: "a4" | "letter";
    week: Week;
    history: Week[];
};
const obj = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const str = (v: unknown, cap: number) => typeof v === "string" ? v.slice(0, cap) : "";
const decimal = (v: unknown, max: number, places: number) => { const s = str(v, 12); return new RegExp(`^\\d{0,${max}}(?:\\.\\d{0,${places}})?$`).test(s) ? s : ""; };
const choice = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => list.includes(v as T) ? v as T : fallback;
export const validDate = (v: unknown) => { const s = str(v, 10); const t = Date.parse(`${s}T00:00:00Z`), year = Number(s.slice(0, 4)); return typeof v === "string" && v.length === 10 && /^\d{4}-\d{2}-\d{2}$/.test(s) && year >= 1900 && year <= 9998 && Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s ? s : ""; };
export function addDays(date: string, days: number) { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); }
export function weekStart(date: string, start: TimeCard["startDay"]) { const d = new Date(`${date}T00:00:00Z`).getUTCDay(); return addDays(date, -((d - (start === "monday" ? 1 : 0) + 7) % 7)); }
function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
export const emptyDay = (): Day => ({ pairs: [{ in: "", out: "" }], break: "", note: "" });
export const emptyWeek = (start: string): Week => ({ start, days: Array.from({ length: 7 }, emptyDay) });
const time = (v: unknown) => { const s = str(v, 5); return /^([01]\d|2[0-3]):[0-5]\d$/.test(s) ? s : ""; };
function readWeek(value: unknown, fallback: string): Week { const w = obj(value); const days = Array.isArray(w.days) ? w.days : []; return { start: validDate(w.start) || fallback, days: Array.from({ length: 7 }, (_, i) => { const d = obj(days[i]); const pairs = Array.isArray(d.pairs) ? d.pairs.slice(0, 3) : []; return { pairs: pairs.length ? pairs.map(p => { const x = obj(p); return { in: time(x.in), out: time(x.out) }; }) : [{ in: "", out: "" }], break: decimal(d.break, 4, 0), note: str(d.note, 100) }; }) }; }
export function readTimeCard(raw: unknown): TimeCard { const o = obj(raw), startDay = choice(o.startDay, ["monday", "sunday"] as const, "monday"), fallback = weekStart(today(), startDay); const week = readWeek(o.week, fallback); const history = (Array.isArray(o.history) ? o.history : []).slice(-26).map(w => readWeek(w, fallback)); return { v: 1, title: `Week of ${week.start}`, name: str(o.name, 100), client: str(o.client, 100), project: str(o.project, 100), startDay, rounding: choice(o.rounding, ["0", "5", "6", "15"] as const, "0"), daily: decimal(o.daily, 3, 2), weekly: decimal(o.weekly, 3, 2), rate: decimal(o.rate, 7, 2), multiplier: decimal(o.multiplier, 2, 2) || (typeof o.multiplier === "string" ? "" : "1.5"), page: choice(o.page, ["a4", "letter"] as const, "a4"), week, history }; }
const hundredths = (s: string) => { const [a = "0", b = ""] = s.split("."); return Number(a || 0) * 100 + Number(b.padEnd(2, "0")); };
const threshold = (s: string) => s === "" ? null : Math.round(hundredths(s) * 60 / 100);
function shiftIntervals(day: Day, rounding: TimeCard["rounding"]): [
    number,
    number
][] {
    const step = Number(rounding), parse = (s: string) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
    const round = (n: number) => step ? Math.round(n / step) * step : n;
    return day.pairs.filter(p => p.in && p.out).map(p => {
        const start = parse(p.in), end = parse(p.out);
        return [round(start), round(end + (end < start ? 1440 : 0))] as [
            number,
            number
        ];
    }).sort((a, b) => a[0] - b[0]);
}
export function dayReview(day: Day, rounding: TimeCard["rounding"]): string[] {
    const issues: string[] = [], intervals = shiftIntervals(day, rounding);
    if (day.pairs.some(p => !!p.in !== !!p.out))
        issues.push("Complete both times in each shift; incomplete shifts are excluded.");
    if (day.pairs.some(p => p.in && p.in === p.out))
        issues.push("Equal in and out times count as zero, not 24 hours.");
    let end = -1, duration = 0;
    for (const [a, z] of intervals) {
        if (a < end)
            issues.push("Shifts overlap. Overlapping minutes are counted once.");
        duration += Math.max(0, z - Math.max(a, end));
        end = Math.max(end, z);
    }
    if (Number(day.break || 0) > duration)
        issues.push("The unpaid break exceeds the recorded shift time.");
    return [...new Set(issues)];
}
export function minutes(day: Day, rounding: TimeCard["rounding"]) {
    let end = -1, duration = 0;
    for (const [a, z] of shiftIntervals(day, rounding)) {
        duration += Math.max(0, z - Math.max(a, end));
        end = Math.max(end, z);
    }
    return Math.max(0, duration - Number(day.break || 0));
}
export function totals(doc: TimeCard) { const dailyLimit = threshold(doc.daily), weeklyLimit = threshold(doc.weekly); let cumulative = 0, credited = 0; const days = doc.week.days.map(day => { const total = minutes(day, doc.rounding), dailyOver = dailyLimit === null ? 0 : Math.max(0, total - dailyLimit); cumulative += total; const weeklyNeeded = weeklyLimit === null ? 0 : Math.max(0, cumulative - weeklyLimit - credited); const overtime = Math.min(total, Math.max(dailyOver, weeklyNeeded)); credited += overtime; return { total, overtime }; }); const total = days.reduce((n, d) => n + d.total, 0), overtime = days.reduce((n, d) => n + d.overtime, 0); const rate = BigInt(hundredths(doc.rate)), multiplier = BigInt(hundredths(doc.multiplier)); const cents = (BigInt(total - overtime) * rate * BigInt(100) + BigInt(overtime) * rate * multiplier + BigInt(3000)) / BigInt(6000); return { days, total, overtime, cents }; }
export const estimate = (cents: bigint) => `${cents / BigInt(100)}.${String(cents % BigInt(100)).padStart(2, "0")}`;
export const hours = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
export const decimalHours = (n: number) => (Math.round(n * 100 / 60) / 100).toFixed(2);
