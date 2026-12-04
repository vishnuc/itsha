import type { ToolOptions } from "../tools.ts";
import { fmtValue, localCurrency } from "../tracker-format.ts";
export const MONEY_CURRENCIES = ["USD", "EUR", "GBP", "INR", "CAD", "AUD", "NZD", "SGD", "HKD", "JPY", "CHF", "CNY", "KRW", "BRL", "MXN", "ZAR", "AED", "SAR", "SEK", "NOK", "DKK", "PLN", "TRY", "PHP"];
const formatters = new Map<string, Intl.NumberFormat>();
export const moneyUnit = (opts: ToolOptions) => opts.unit?.trim() || localCurrency();
export function formatMoney(n: number, opts: ToolOptions): string {
    if (!Number.isFinite(n))
        return "–";
    const unit = moneyUnit(opts);
    if (!MONEY_CURRENCIES.includes(unit))
        return `\u2066${fmtValue(n, { ...opts, unit })}\u2069`;
    const key = `${unit}:${Number.isInteger(n) ? 0 : 2}`;
    let fmt = formatters.get(key);
    if (!fmt) {
        fmt = new Intl.NumberFormat(undefined, { style: "currency", currency: unit, currencyDisplay: "code", minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
        formatters.set(key, fmt);
    }
    return `\u2068${fmt.format(n)}\u2069`;
}
export function parseMoney(raw: string): number | null {
    const parts = new Intl.NumberFormat().formatToParts(12345.6);
    const decimal = parts.find(p => p.type === "decimal")?.value ?? ".";
    const group = parts.find(p => p.type === "group")?.value ?? ",";
    let value = raw.trim().replace(/−/g, "-");
    const normalizedGroup = /\s/.test(group) ? " " : group;
    if (normalizedGroup === " ")
        value = value.replace(/[\u00a0\u202f]/g, " ");
    const separator = decimal === "," && value.includes(",") ? "," : ".";
    const [integer, fraction, extra] = value.split(separator);
    if (extra !== undefined || (fraction !== undefined && !/^\d{1,2}$/.test(fraction)))
        return null;
    let whole = integer;
    const grouping = normalizedGroup === separator ? "" : normalizedGroup;
    if (grouping && whole.includes(grouping)) {
        const groups = whole.replace(/^[+-]/, "").split(grouping);
        const western = /^\d{1,3}$/.test(groups[0]) && groups.slice(1).every(g => /^\d{3}$/.test(g));
        const indian = groups.length >= 2 && /^\d{1,2}$/.test(groups[0]) && groups.slice(1, -1).every(g => /^\d{2}$/.test(g)) && /^\d{3}$/.test(groups.at(-1)!);
        if (!western && !indian)
            return null;
        whole = whole.split(grouping).join("");
    }
    if (!/^[+-]?\d*$/.test(whole) || !/\d/.test(whole + (fraction ?? "")))
        return null;
    value = whole + (fraction !== undefined ? `.${fraction}` : "");
    const n = Number(value);
    return Number.isFinite(n) && Math.abs(n) <= 1e9 ? Math.round(n * 100) / 100 : null;
}
export const moneySum = (values: (number | null)[]) => values.reduce<number>((n, v) => n + Math.round((v ?? 0) * 100), 0) / 100;
