import type { ToolOptions } from "../tools.ts";
export function parseLogNumber(input: string): number | null {
    let text = input.trim().replace(/\u2212/g, '-').replace(/[\u200e\u200f\u061c]/g, '');
    const nf = new Intl.NumberFormat();
    const plain = new Intl.NumberFormat(undefined, { useGrouping: false });
    const digits = Array.from({ length: 10 }, (_, n) => plain.format(n));
    const normalize = (value: string) => digits.reduce((s, digit, n) => s.split(digit).join(String(n)), value);
    text = normalize(text);
    const parts = nf.formatToParts(12345.6);
    const group = parts.find(p => p.type === 'group')?.value;
    const decimal = parts.find(p => p.type === 'decimal')?.value ?? '.';
    const grouped = (integer: string) => {
        const unsigned = integer.replace(/^[+-]/, '');
        if (!group || !unsigned.includes(group))
            return /^\d+$/.test(unsigned);
        const digits = unsigned.split(group).join('');
        if (!/^\d+$/.test(digits))
            return false;
        const expected = nf.formatToParts(Number(digits)).filter(p => p.type === 'integer' || p.type === 'group').map(p => p.value).join('');
        return normalize(expected) === unsigned;
    };
    if (group && /[\s\u00a0\u202f]/u.test(group))
        text = text.replace(/[ \u00a0\u202f]/g, group);
    const halves = text.split(decimal);
    if (halves.length === 2 && /^[+-]?$/.test(halves[0]) && /^\d+$/.test(halves[1]))
        halves[0] += '0';
    if (halves.length <= 2 && grouped(halves[0]) && (halves.length === 1 || /^\d+$/.test(halves[1]))) {
        text = halves[0].split(group ?? '\u0000').join('') + (halves.length === 2 ? `.${halves[1]}` : '');
    }
    else if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text))
        return null;
    const value = Number(text);
    return text && Number.isFinite(value) ? value : null;
}
export const logInputNumber = (value: number) => value.toLocaleString(undefined, { useGrouping: false, maximumFractionDigits: 20 });
export function logValueError(value: number | null, opts: ToolOptions): string | null {
    if (value === null || !Number.isFinite(value) || Math.abs(value) > 1e9)
        return 'Enter a number between −1,000,000,000 and 1,000,000,000.';
    if (opts.value === 'scale' && (!Number.isInteger(value) || value < 1 || value > 5))
        return 'Choose a whole number from 1 to 5.';
    if (opts.value === 'yesno' && value !== 1)
        return 'Use 1 to mark a day.';
    if (['ml', 'kg', 'cm', 'minutes', 'km', 'pages'].includes(opts.value ?? '') && value < 0)
        return 'Enter zero or a positive number.';
    return null;
}
export const logDateError = (at: number, now = Date.now() / 1000) => !Number.isFinite(at) || at < 946684800 || at > now ? 'Choose a date from 2000 through now.' : null;
