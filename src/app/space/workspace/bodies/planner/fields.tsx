"use client";
import type { FieldDef, FieldValue } from "../../planner-fields.ts";
import { cleanFieldValue } from "../../planner-fields.ts";
import { DatePicker } from "../../DatePicker.tsx";
import type { FieldCheck } from "../../field-errors.tsx";
import { TimePicker } from "../../TimePicker.tsx";
import { WIcon } from "../../WIcon.tsx";
import { CHROME } from "../../icons.ts";
export const RSVP = "f_rsvpplan", PARTY = "f_partysize";
export const GUEST_FIELDS: FieldDef[] = [
    { id: RSVP, name: "RSVP", type: "choice", choices: [{ id: "c_pending", name: "Awaiting reply" }, { id: "c_yes", name: "Attending" }, { id: "c_no", name: "Declined" }], show: true },
    { id: PARTY, name: "Party size", type: "number", show: true }
];
export const PLANNED = "f_planamt", ACTUAL = "f_actualamt";
export const MONEY_FIELDS: FieldDef[] = [{ id: PLANNED, name: "Planned", type: "money", show: true }, { id: ACTUAL, name: "Actual", type: "money", show: true }];
export function fieldDraft(def: FieldDef, v: FieldValue | undefined): string {
    return v === undefined ? "" : def.type === "money" ? (Number(v) / 100).toFixed(2) : String(v);
}
export function parseField(def: FieldDef, raw: string): FieldValue | null {
    if (!raw.trim())
        return null;
    if (def.id === PARTY && (!Number.isInteger(Number(raw)) || Number(raw) < 1 || Number(raw) > 1000))
        throw Error("Use a whole party size from 1 to 1000.");
    if (def.type === "yesno")
        return cleanFieldValue(def, raw === "true");
    if (def.type === "money") {
        if (!/^-?\d+(?:[.,]\d{1,2})?$/.test(raw.trim()))
            throw Error("Use an amount with up to two decimal places.");
        return cleanFieldValue(def, Math.round(Number(raw.replace(",", ".")) * 100));
    }
    return cleanFieldValue(def, raw);
}
export function PlanField({ def, value, onChange, check }: {
    def: FieldDef;
    value: string;
    onChange: (s: string) => void;
    check?: FieldCheck<string>;
}) {
    if (def.type === "date")
        return <div className="pn-edfield"><span>{def.name}</span><DatePicker value={value} onChange={onChange} label={def.name} clearable className="pn-timepick"/></div>;
    if (def.type === "time")
        return <div className="pn-edfield"><span>{def.name}</span><TimePicker value={value} onChange={onChange} label={def.name} clearable className="pn-timepick"/></div>;
    const choices = def.type === "yesno" ? [{ id: "true", name: "Yes" }, { id: "false", name: "No" }] : def.type === "rating" ? [1, 2, 3, 4, 5].map(n => ({ id: String(n), name: `${n} of 5` })) : def.choices;
    return <label className="pn-edfull">{def.name}{choices ? <span className="ws-select"><select {...check?.field(def.id)} value={value} onChange={e => onChange(e.target.value)}><option value="">Not set</option>{choices.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select><WIcon d={CHROME.chevron}/></span>
            : <input {...check?.field(def.id)} value={value} inputMode={["number", "money"].includes(def.type) ? "decimal" : def.type === "length" ? "numeric" : def.type === "link" ? "url" : "text"} maxLength={def.type === "link" ? 500 : def.type === "person" ? 60 : 200} placeholder={def.type === "money" ? "0.00" : def.type === "length" ? "Minutes" : undefined} onChange={e => onChange(e.target.value)}/>}</label>;
}
