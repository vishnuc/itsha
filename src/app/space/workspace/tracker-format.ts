import { logValueOf, type ToolOptions } from "./tools.ts";
export type TrackerShape = 'habits' | 'check' | 'faces' | 'tally' | 'budget' | 'reach' | 'ring' | 'measure' | 'sum';
export function trackerShape(o: ToolOptions): TrackerShape {
    const m = new Set(o.modules ?? []);
    if (o.value === 'yesno')
        return m.has('categories') && o.tags?.length ? 'habits' : 'check';
    if (o.value === 'scale' && m.has('faces'))
        return 'faces';
    if (o.value === 'count' && m.has('tally'))
        return 'tally';
    if (o.goal?.kind === 'max')
        return 'budget';
    if (o.goal?.kind === 'reach')
        return 'reach';
    if (o.goal)
        return 'ring';
    return logValueOf(o.value).sums ? 'sum' : 'measure';
}
export type TrackerLook = 'tally' | 'limit' | 'budget' | 'savings' | 'spend' | 'collection' | 'fill' | 'total' | 'focus' | 'sleep' | 'measure' | 'sites' | 'mood' | 'habits' | 'log' | 'days';
export function trackerLook(o: ToolOptions): TrackerLook {
    const m = new Set(o.modules ?? []), named = m.has('categories') && !!o.tags?.length, goal = o.goal ?? null;
    if (o.value === 'yesno')
        return named ? (m.has('streaks') ? 'habits' : 'log') : 'days';
    if (o.value === 'scale')
        return 'mood';
    if (o.value === 'count' && m.has('tally'))
        return 'tally';
    if (o.value === 'minutes' && m.has('duration'))
        return 'sleep';
    if (!logValueOf(o.value).sums)
        return named ? 'sites' : 'measure';
    if (o.value === 'amount')
        return goal?.kind === 'max' ? 'budget' : goal ? 'savings' : 'spend';
    if (goal?.kind === 'max')
        return 'limit';
    if (o.value === 'minutes' && named)
        return 'focus';
    if (goal && o.value === 'count' && (goal.per === 'month' || goal.per === 'year' || goal.per === 'total'))
        return 'collection';
    if (goal)
        return 'fill';
    return 'total';
}
export type FillKind = 'water' | 'distance' | 'time' | 'pages' | 'count';
export const fillKind = (o: ToolOptions): FillKind => o.value === 'ml' ? 'water' : o.value === 'km' ? 'distance' : o.value === 'minutes' ? 'time' : o.value === 'pages' ? 'pages' : 'count';
export function lookHue(look: TrackerLook, o: ToolOptions): string {
    if (look === 'fill')
        return ({ water: 'sky', distance: 'mint', time: 'teal', pages: 'orange', count: 'violet' } as const)[fillKind(o)];
    if (look === 'total')
        return o.value === 'pages' ? 'orange' : o.value === 'km' ? 'mint' : o.value === 'ml' ? 'sky' : 'violet';
    return ({ tally: 'mint', limit: 'amber', budget: 'mint', savings: 'mint', spend: 'teal', collection: 'amber', focus: 'orange',
        sleep: 'violet', measure: 'pink', sites: 'violet', mood: 'amber', habits: 'violet', log: 'rose', days: 'orange' } as const)[look];
}
const CURRENCY = /^(£|\$|€|₹|¥|₩|₺|₽|₫|₱|₦|₴|R|R\$|A\$|C\$|NZ\$|HK\$|S\$|Rs\.?|CHF|kr|zł|AED|SAR)$/i;
export const isCurrency = (unit: string) => CURRENCY.test(unit.trim());
export function fmtNum(n: number, dp: number): string {
    if (!Number.isFinite(n))
        return '–';
    return dp === 0 ? Math.round(n).toLocaleString() : n.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: dp });
}
const unitFor = (unit: string, n: number) => {
    const m = /^(.*?)([a-z]{3,})$/i.exec(unit);
    if (Math.abs(n) !== 1 || !m || !/s$/i.test(m[2]) || /(?:ss|us|is|os|ies)$/i.test(m[2]))
        return unit;
    return m[1] + (/(?:ch|sh|x|ss)es$/i.test(m[2]) ? m[2].slice(0, -2) : m[2].slice(0, -1));
};
export function fmtMinutes(total: number): string {
    const sign = total < 0 ? '−' : '';
    const secs = Math.round(Math.abs(total) * 60);
    if (secs < 600 && secs % 60)
        return `${sign}${secs < 60 ? `${secs}s` : `${Math.floor(secs / 60)}m ${secs % 60}s`}`;
    const m = Math.round(Math.abs(total));
    if (m < 60)
        return `${sign}${m} min`;
    return `${sign}${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`;
}
export function fmtValue(n: number, o: ToolOptions, bare = false): string {
    const spec = logValueOf(o.value), unit = (o.unit ?? spec.unit ?? '').trim();
    if (o.value === 'minutes' && (unit === 'min' || unit === 'mins' || unit === '') && !bare)
        return fmtMinutes(n);
    const money = (v: number) => Math.abs(v).toLocaleString(undefined, Number.isInteger(v) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (isCurrency(unit))
        return `${n < 0 ? '−' : ''}${bare ? '' : unit}${money(n)}`;
    const fraction = spec.dp === 0 && !Number.isInteger(n) && (spec.id === 'count' || spec.id === 'scale' || spec.id === 'yesno');
    const s = o.value === 'amount' ? `${n < 0 ? '−' : ''}${money(n)}` : fmtNum(n, fraction ? 2 : spec.dp);
    return bare || !unit ? s : `${s} ${unitFor(unit, Number(s.replace(/[^\d.]/g, '')))}`;
}
export function fmtChange(n: number | null, o: ToolOptions): string {
    if (n === null)
        return '';
    if (n === 0)
        return 'level';
    return `${n > 0 ? '↑' : '↓'} ${fmtValue(Math.abs(n), o)}`;
}
export const FACES = [
    { n: 1, face: '😣', name: 'Awful', hue: 'rose' },
    { n: 2, face: '🙁', name: 'Bad', hue: 'orange' },
    { n: 3, face: '😐', name: 'Okay', hue: 'amber' },
    { n: 4, face: '🙂', name: 'Good', hue: 'mint' },
    { n: 5, face: '😄', name: 'Great', hue: 'teal' }
] as const;
export const faceOf = (n: number | null | undefined) => FACES.find((f) => f.n === Math.round(n ?? 0)) ?? null;
export function dayName(day: string, today: string): string {
    if (day === today)
        return 'Today';
    const d = new Date(`${day}T12:00:00`), t = new Date(`${today}T12:00:00`);
    if (Math.round((t.getTime() - d.getTime()) / 86400000) === 1)
        return 'Yesterday';
    return d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}
export function localDay(ts: number): string {
    const d = new Date(ts * 1000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const clock = (ts: number) => new Date(ts * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
export function averageClock(times: number[]): number | null {
    if (!times.length)
        return null;
    const fromNoon = times.map((ts) => { const d = new Date(ts * 1000); return (d.getHours() * 60 + d.getMinutes() + 12 * 60) % 1440; });
    const mean = fromNoon.reduce((a, b) => a + b, 0) / fromNoon.length;
    return (Math.round(mean) + 12 * 60) % 1440;
}
export const minutesClock = (m: number) => { const d = new Date(); d.setHours(Math.floor(m / 60), m % 60, 0, 0); return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
const REGION_SYMBOL: Record<string, string> = {
    GB: '£', US: '$', CA: '$', AU: '$', NZ: '$', SG: '$', HK: '$', IN: '₹', JP: '¥', CN: '¥', KR: '₩', TR: '₺', RU: '₽',
    VN: '₫', PH: '₱', NG: '₦', UA: '₴', BR: 'R$', ZA: 'R', IE: '€', DE: '€', FR: '€', ES: '€', IT: '€', NL: '€', BE: '€',
    AT: '€', PT: '€', FI: '€', GR: '€', SK: '€', SI: '€', EE: '€', LV: '€', LT: '€', LU: '€', MT: '€', CY: '€', HR: '€',
};
export function localCurrency(locale?: string): string {
    const tag = locale ?? (typeof navigator !== 'undefined' ? navigator.language : '');
    const region = tag.split(/[-_]/)[1]?.toUpperCase() ?? '';
    return REGION_SYMBOL[region] ?? '';
}
