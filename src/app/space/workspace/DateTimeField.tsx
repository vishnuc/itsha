"use client";
import type { RefObject } from "react";
import { DatePicker } from "./DatePicker.tsx";
import { TimePicker } from "./TimePicker.tsx";
const pad = (n: number) => String(n).padStart(2, "0");
const DAY_TIMES = ["09:00", "12:00", "15:00", "18:00"] as const;
export function DateTimeField({ value, onChange, label, clearable = false, past = false, defaultTime = "09:00", placeholder = "No date", className = "dp-field", refocus }: {
    value: string;
    onChange: (value: string) => void;
    label: string;
    clearable?: boolean;
    past?: boolean;
    defaultTime?: string;
    placeholder?: string;
    className?: string;
    refocus?: RefObject<HTMLInputElement | null>;
}) {
    const day = value.slice(0, 10), time = value.slice(11, 16);
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
    return <span className="dtf">
    <DatePicker value={day} onChange={(d) => onChange(d ? `${d}T${time || defaultTime}` : "")} label={label} placeholder={placeholder} clearable={clearable} past={past} ahead={!past} className={className} refocus={refocus}/>
    <TimePicker value={time} onChange={(t) => onChange(t ? `${day || today()}T${t}` : "")} label={`${label}, time`} placeholder="Time" past={past} presets={past ? [] : DAY_TIMES} className={className} refocus={refocus}/>
  </span>;
}
