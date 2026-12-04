"use client";
import { useEffect, useState } from "react";
import { MakerField, NumberField, currencyDigits } from "../kit.tsx";
import { tripTime } from "./model.ts";
export function TimeField({ value = "", onChange }: {
    value?: string;
    onChange: (time: string) => void;
}) {
    return <MakerField label="Time" type="time" maxLength={5} value={tripTime(value)} onChange={time => onChange(tripTime(time))}/>;
}
export function CostField({ label, value, currency, onChange }: {
    label: string;
    value?: number;
    currency: string;
    onChange: (cost: number | undefined) => void;
}) {
    const [draft, setDraft] = useState(value === undefined ? "" : String(value)), [error, setError] = useState(false);
    useEffect(() => { setDraft(value === undefined ? "" : String(value)); setError(false); }, [value, currency]);
    return <NumberField label={label} value={draft} decimals={currencyDigits(currency)} maxLength={16} placeholder="Not entered" hint={error ? "Enter an amount between 0 and 999,999,999, or leave it empty." : undefined} onChange={v => { setDraft(v); setError(false); }} onBlur={() => {
            if (!draft) {
                onChange(undefined);
                return;
            }
            const amount = Number(draft);
            if (!Number.isFinite(amount) || amount < 0 || amount > 999999999)
                setError(true);
            else
                onChange(amount);
        }}/>;
}
