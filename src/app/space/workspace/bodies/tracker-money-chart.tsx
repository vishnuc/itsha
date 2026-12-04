"use client";
import { useMemo } from "react";
import type { ToolOptions } from "../tools.ts";
import { localDay } from "../tracker-format.ts";
import type { Entry } from "./tracker-views.tsx";
import { Card, Headline, LineChart, useScrub } from "./tracker-kit.tsx";
import { formatMoney } from "./tracker-money.ts";
export function MoneyChart({ entries, opts, month, today, savings }: {
    entries: Entry[];
    opts: ToolOptions;
    month: string | null;
    today: string;
    savings: boolean;
}) {
    const data = useMemo(() => {
        const sums = new Map<string, number>();
        for (const e of entries) {
            const key = localDay(e.at).slice(0, month ? 10 : 7);
            sums.set(key, (sums.get(key) ?? 0) + Math.round((e.value ?? 0) * 100));
        }
        const points: number[] = [], keys: string[] = [], labels: (string | null)[] = [];
        if (month) {
            const start = new Date(`${month}-01T12:00:00`);
            const count = month === today.slice(0, 7) ? Number(today.slice(8)) : new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
            let cents = 0;
            for (let i = 1; i <= count; i++) {
                const key = `${month}-${String(i).padStart(2, "0")}`;
                cents += sums.get(key) ?? 0;
                points.push(cents / 100);
                keys.push(key);
                labels.push(i === 1 || i === count || i % 7 === 0 ? String(i) : null);
            }
        }
        else {
            const start = new Date(`${today.slice(0, 7)}-01T12:00:00`);
            start.setMonth(start.getMonth() - 11);
            for (let i = 0; i < 12; i++) {
                const key = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`;
                keys.push(key);
                points.push((sums.get(key) ?? 0) / 100);
                labels.push(start.toLocaleDateString(undefined, { month: "short" }));
                start.setMonth(start.getMonth() + 1);
            }
        }
        return { points, keys, labels };
    }, [entries, month, today]);
    const scrub = useScrub(data.points.length);
    const picked = scrub.sel ?? data.points.length - 1;
    const min = Math.min(0, ...data.points), max = Math.max(0, ...data.points);
    const step = 10 ** Math.floor(Math.log10(Math.max(max - min, 1)));
    const lower = Math.floor(min / step) * step, upper = Math.max(lower + step, Math.ceil(max / step) * step);
    const date = new Date(`${data.keys[picked]}${month ? "" : "-01"}T12:00:00`);
    const caption = date.toLocaleDateString(undefined, month ? { day: "numeric", month: "short", year: "numeric" } : { month: "long", year: "numeric" });
    return <Card title={month ? (savings ? "Cumulative savings" : "Cumulative spending") : "Monthly net · last 12 months"}>
    <Headline value={formatMoney(data.points[picked] ?? 0, opts)} caption={`${month ? "Net through " : "Net in "}${caption}`}/>
    <LineChart points={data.points} labels={data.labels} axis={{ min: lower, max: upper, fmt: n => formatMoney(n, opts) }} scrub={scrub} label={`${savings ? "Savings" : "Spending"} by ${month ? "day" : "month"}`} area={false} dots={false}/>
    <p className="txe-hint">{savings ? "Deposits less withdrawals." : "Spending less refunds."}{opts.goal?.kind === "max" && month !== today.slice(0, 7) ? " Historical limits are not saved." : ""}</p>
  </Card>;
}
