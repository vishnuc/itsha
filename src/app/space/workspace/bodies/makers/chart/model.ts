export const KINDS = ["bar", "column", "line", "area", "pie", "donut", "scatter"] as const;
export type ChartKind = typeof KINDS[number];
export type ChartDoc = {
    v: 1;
    title: string;
    subtitle: string;
    source: string;
    kind: ChartKind;
    columns: string[];
    rows: (string | number)[][];
    labelColumn: number;
    series: number[];
    options: {
        stacked: boolean;
        showValues: boolean;
        legend: "top" | "right" | "bottom" | "none";
        palette: "default" | "mono" | "warm" | "cool";
        axisMin?: number;
        axisMax?: number;
        numberFormat: string;
    };
};
const CURRENCIES = new Set("AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP CNY COP CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD UYU UZS VES VND VUV WST XAF XCD XOF XPF YER ZAR ZMW ZWG".split(" "));
const record = (v: unknown): Record<string, unknown> => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : {};
const str = (v: unknown, cap: number, fallback = "") => typeof v === "string" ? v.slice(0, cap).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "") : fallback;
const one = <T extends string>(v: unknown, options: readonly T[], fallback: T): T => options.includes(v as T) ? v as T : fallback;
const finite = (v: unknown): number | undefined => typeof v === "number" && Number.isFinite(v) ? Math.max(-1e12, Math.min(1e12, v)) : undefined;
export function validNumberFormat(v: string): boolean { return v === "plain" || v === "percent" || v.startsWith("currency:") && CURRENCIES.has(v.slice(9)); }
export function readChart(raw: unknown): ChartDoc {
    const o = record(raw), opt = record(o.options);
    const columns = Array.from((Array.isArray(o.columns) && o.columns.length ? o.columns : ["Category", "Value"]).slice(0, 12), (v, i) => str(v, 60, `Column ${i + 1}`));
    const labelColumn = typeof o.labelColumn === "number" && Number.isInteger(o.labelColumn) ? Math.max(0, Math.min(columns.length - 1, o.labelColumn)) : 0;
    const defaultSeries = columns.map((_, i) => i).filter(i => i !== labelColumn).slice(0, 1);
    const series = Array.from(new Set((Array.isArray(o.series) ? o.series : defaultSeries).slice(0, 12).filter((i): i is number => typeof i === "number" && Number.isInteger(i) && i >= 0 && i < columns.length && i !== labelColumn)));
    let axisMin = finite(opt.axisMin), axisMax = finite(opt.axisMax);
    if (axisMin !== undefined && axisMax !== undefined && axisMin >= axisMax) {
        axisMin = undefined;
        axisMax = undefined;
    }
    return {
        v: 1, title: str(o.title, 80, "Data chart"), subtitle: str(o.subtitle, 160), source: str(o.source, 200), kind: one(o.kind, KINDS, "column"), columns, labelColumn, series,
        rows: Array.from((Array.isArray(o.rows) ? o.rows : []).slice(0, 500), row => columns.map((_, i) => { const v: unknown = Array.isArray(row) ? row[i] : undefined; return finite(v) ?? str(v, 240); })),
        options: { stacked: opt.stacked === true, showValues: opt.showValues === true, legend: one(opt.legend, ["top", "right", "bottom", "none"], "bottom"), palette: one(opt.palette, ["default", "mono", "warm", "cool"], "default"), ...(axisMin !== undefined ? { axisMin } : {}), ...(axisMax !== undefined ? { axisMax } : {}), numberFormat: typeof opt.numberFormat === "string" && validNumberFormat(opt.numberFormat) ? opt.numberFormat : "plain" },
    };
}
export function chartNumber(value: string | number | undefined): number | null {
    if (typeof value === "number")
        return Number.isFinite(value) ? value : null;
    if (typeof value !== "string" || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim()))
        return null;
    const n = Number(value);
    return Number.isFinite(n) && Math.abs(n) <= 1e12 ? n : null;
}
export const NOTES = "Data chart: {v:1,title:string<=80,subtitle?:string<=160,source?:string<=200,kind:bar|column|line|area|pie|donut|scatter,columns:string[1..12] (names<=60),rows:(string|number)[][]<=500 (cells<=240 chars or finite numbers +/-1e12; rows padded to columns),labelColumn:zero-based column index,series:unique column indexes excluding labelColumn,options:{stacked:boolean,showValues:boolean,legend:top|right|bottom|none,palette:default|mono|warm|cool,axisMin?:number,axisMax?:number,numberFormat:plain|percent|currency:<ISO uppercase code>}}. Defaults: column chart, Category/Value columns, no rows, first non-label series. Blank/non-numeric cells are gaps; decimal numeric text allowed. Percent uses fractions (0.25=25%). Scatter uses numeric labelColumn as X. Pie/donut use first series, positive values only, one slice per row. Stacking applies to bar/column/area; positive and negative values stack separately. Axis bounds require min<max. Render computes axes/labels; saved document cap 16384 chars, even below row limits.";
