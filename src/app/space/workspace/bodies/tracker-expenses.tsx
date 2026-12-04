"use client";
import { useMemo, useRef, useState } from "react";
import type { ToolOptions } from "../tools.ts";
import { localDay } from "../tracker-format.ts";
import { formatMoney as money, MONEY_CURRENCIES, moneySum, moneyUnit, parseMoney } from "./tracker-money.ts";
import { MoneyChart } from "./tracker-money-chart.tsx";
import { csvText, downloadText } from "../tool-experience.ts";
import { keepKeyboard } from "../phone-viewport.ts";
import { Icon, MenuHead, Pop, Row, Rows, SwitchRow, Toast, Tool, useToast } from "./others/ui.tsx";
import { EntryList, tagHue, type Entry, type Summary } from "./tracker-views.tsx";
import { Card, Headline, Legend, LineChart, Seg, useScrub } from "./tracker-kit.tsx";
import { RANGES, type RangeId } from "./tracker-history.tsx";
import { WIcon } from "../WIcon.tsx";
import { CHROME } from "../icons.ts";
import "./tracker-expenses.css";
import { ButtonRow } from "./studio/Studio.tsx";
type Configure = (patch: Record<string, unknown>) => Promise<boolean>;
const dateLabel = (at: number) => new Date(at * 1000).toLocaleDateString();
const monthLabel = (key: string) => new Date(`${key}-01T12:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" });
const COLUMNS = ["Date", "Description", "Category", "Amount", "Paid by", "Note", "Currency"];
function Choice({ label, value, choices, onChange, disabled = false }: {
    label: string;
    value: string;
    choices: {
        value: string;
        label: string;
    }[];
    onChange: (value: string) => void;
    disabled?: boolean;
}) {
    const [anchor, setAnchor] = useState<DOMRect | null>(null);
    return <div className="txe-choice">
    <button type="button" className="txe-choice-button" data-view-control {...keepKeyboard} disabled={disabled} aria-label={`${label}: ${choices.find(c => c.value === value)?.label ?? value}`} aria-expanded={!!anchor} onClick={e => setAnchor(e.currentTarget.getBoundingClientRect())}><span>{label}</span><b>{choices.find(c => c.value === value)?.label ?? value}</b><Icon name="right"/></button>
    {anchor && <Pop anchor={anchor} label={label} onClose={() => setAnchor(null)}><MenuHead>{label}</MenuHead><Rows>{choices.map(c => <Row key={c.value} label={c.label} check={c.value === value} onClick={() => { setAnchor(null); onChange(c.value); }}/>)}</Rows></Pop>}
  </div>;
}
function MoneySearch({ query, setQuery }: {
    query: string;
    setQuery: (value: string) => void;
}) {
    const input = useRef<HTMLInputElement>(null);
    return <div className="txe-search"><WIcon d={CHROME.search}/><input ref={input} type="search" data-view-control aria-label="Search money entries" placeholder="Search entries…" value={query} maxLength={200} onChange={e => setQuery(e.target.value)} onKeyDown={e => {
            if (e.key === "Escape" && query) {
                e.preventDefault();
                e.stopPropagation();
                setQuery("");
            }
        }}/>
    {!!query && <button type="button" data-view-control {...keepKeyboard} className="txe-arrow" aria-label="Clear search" onClick={() => { setQuery(""); input.current?.focus({ preventScroll: true }); }}><WIcon d={CHROME.close}/></button>}</div>;
}
function PeopleEditor({ opts, busy, onOptions, onClose }: {
    opts: ToolOptions;
    busy: boolean;
    onOptions: Configure;
    onClose?: () => void;
}) {
    const [text, setText] = useState((opts.payers ?? []).join("\n")), [error, setError] = useState(""), [saving, setSaving] = useState(false);
    async function save() {
        if (busy || saving)
            return;
        const names = [...new Set(text.split("\n").map(s => s.replace(/\s+/g, " ").trim()).filter(Boolean))];
        if (names.length > 20 || names.some(s => s.length > 40)) {
            setError("Use up to 20 names, each 40 characters or fewer.");
            return;
        }
        setSaving(true);
        try {
            if (await onOptions({ payers: names })) {
                setError("");
                onClose?.();
            }
            else
                setError("Couldn’t save the names. Try again.");
        }
        finally {
            setSaving(false);
        }
    }
    return <div className="txe-people">
    <label>People<textarea aria-label="People, one name per line" value={text} maxLength={2000} rows={4} placeholder={"One name per line"} onChange={e => { setText(e.target.value); setError(""); }}/></label>
    <p>Up to 20 names. You can also type a name when adding an expense.</p>
    {error && <p role="alert">{error}</p>}
    <ButtonRow align="end" className="txe-actions">{onClose && <button type="button" {...keepKeyboard} disabled={saving} onClick={onClose}>Cancel</button>}<button type="button" {...keepKeyboard} disabled={busy || saving} onClick={() => void save()}>{saving ? "Saving…" : "Save people"}</button></ButtonRow>
  </div>;
}
export function ExpenseSettings({ opts, canEdit, busy, onOptions }: {
    opts: ToolOptions;
    canEdit: boolean;
    busy: boolean;
    onOptions: Configure;
}) {
    const [people, setPeople] = useState(false);
    const [currency, setCurrency] = useState<string | null>(null), [saving, setSaving] = useState(false);
    const [target, setTarget] = useState<string | null>(null), [targetError, setTargetError] = useState("");
    const unit = moneyUnit(opts);
    return <div className="txe-settings"><Rows label="Money">
    <Row label="Currency" value={unit} chevron disabled={!canEdit || busy} onClick={() => { setPeople(false); setTarget(null); setCurrency(unit); }}/>
    {opts.goal && <Row label={opts.goal.kind === "max" ? "Budget limit" : "Savings target"} value={money(opts.goal.target, opts)} chevron disabled={!canEdit || busy} onClick={() => { setPeople(false); setCurrency(null); setTargetError(""); setTarget(String(opts.goal!.target)); }}/>}
    <SwitchRow label="Month history" sub="Calendar months, entries and category totals." on={opts.layout !== "standard"} disabled={!canEdit || busy} onChange={on => void onOptions({ layout: on ? "table" : "standard" })}/>
    <Row label="People" value={`${opts.payers?.length ?? 0}`} chevron disabled={!canEdit || busy} onClick={() => { setCurrency(null); setTarget(null); setPeople(p => !p); }}/>
  </Rows>{target !== null && opts.goal && <div className="txe-currency">
    <label>{opts.goal.kind === "max" ? "Limit" : "Target"}<input aria-label="Money goal amount" inputMode="decimal" maxLength={40} value={target} aria-invalid={!!targetError} onChange={e => { setTarget(e.target.value); setTargetError(""); }}/></label>
    <p>{opts.goal.per === "month" ? "Repeats each month. Changes apply to the current limit; historical limits are not saved." : "Changes the target. Your entries stay saved."}</p>
    {targetError && <p role="alert">{targetError}</p>}
    <ButtonRow align="end" className="txe-actions"><button type="button" {...keepKeyboard} disabled={saving} onClick={() => setTarget(null)}>Cancel</button>
      <button type="button" {...keepKeyboard} disabled={saving || busy} onClick={async () => {
                const n = parseMoney(target);
                if (n === null || n <= 0) {
                    setTargetError("Enter an amount above zero, up to two decimal places.");
                    return;
                }
                setSaving(true);
                try {
                    if (await onOptions({ goal: { ...opts.goal!, target: n } }))
                        setTarget(null);
                    else
                        setTargetError("Couldn’t save the target. Try again.");
                }
                finally {
                    setSaving(false);
                }
            }}>Save {opts.goal.kind === "max" ? "limit" : "target"}</button></ButtonRow>
  </div>}{currency !== null && <div className="txe-currency">
    <label>Currency<select aria-label="Money currency" value={currency} onChange={e => setCurrency(e.target.value)}>
      {!MONEY_CURRENCIES.includes(unit) && <option value={unit}>{unit} (current)</option>}
      {MONEY_CURRENCIES.map(code => <option key={code} value={code}>{code}</option>)}
    </select></label>
    <p>Changes the label on every entry. Amounts are not converted. Use one currency per tracker.</p>
    <ButtonRow align="end" className="txe-actions"><button type="button" {...keepKeyboard} disabled={saving} onClick={() => setCurrency(null)}>Cancel</button>
      <button type="button" {...keepKeyboard} disabled={saving || busy || currency === unit} onClick={async () => {
                setSaving(true);
                try {
                    if (await onOptions({ unit: currency }))
                        setCurrency(null);
                }
                finally {
                    setSaving(false);
                }
            }}>Apply currency</button></ButtonRow>
  </div>}{people && <PeopleEditor key={(opts.payers ?? []).join("\n")} opts={opts} busy={busy} onOptions={onOptions} onClose={() => setPeople(false)}/>}</div>;
}
function groups(entries: Entry[], key: "tag" | "payer") {
    const sums = new Map<string, number>();
    for (const e of entries) {
        const name = e[key] || (key === "tag" ? "Uncategorized" : "Unassigned");
        sums.set(name, (sums.get(name) ?? 0) + Math.round((e.value ?? 0) * 100));
    }
    return [...sums].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name, cents]): [
        string,
        number
    ] => [name, cents / 100]);
}
export default function ExpenseHistory({ entries, opts, today, onEdit, onDrop, onReuse }: {
    entries: Entry[];
    opts: ToolOptions;
    today: string;
    onEdit?: (entry: Entry) => void;
    onDrop?: (entry: Entry) => Promise<boolean>;
    onReuse?: (entry: Entry) => void;
}) {
    const toast = useToast();
    const currentMonth = today.slice(0, 7);
    const [month, setMonth] = useState(currentMonth), [allTime, setAllTime] = useState(false);
    const [category, setCategory] = useState("all"), [payer, setPayer] = useState("all"), [query, setQuery] = useState(""), [sort, setSort] = useState("date");
    const [menu, setMenu] = useState<DOMRect | null>(null), [visible, setVisible] = useState(100);
    const savings = !!opts.goal && opts.goal.kind !== "max";
    const title = savings ? "Savings" : opts.goal?.kind === "max" ? "Budget" : "Expenses";
    const selectedMonth = allTime ? null : month;
    const categories = useMemo(() => [...new Set([...(opts.tags ?? []), ...entries.flatMap(e => e.tag ? [e.tag] : [])])], [opts.tags, entries]);
    const catOn = categories.length > 0;
    const people = useMemo(() => [...new Set([...(opts.payers ?? []), ...entries.flatMap(e => e.payer ? [e.payer] : [])])], [opts.payers, entries]);
    const periodEntries = useMemo(() => entries.filter(e => !selectedMonth || localDay(e.at).startsWith(selectedMonth)), [entries, selectedMonth]);
    const filtered = useMemo(() => {
        const needle = query.trim().toLocaleLowerCase();
        return periodEntries.filter(e => (category === "all" || (category === "none" ? !e.tag : e.tag === category.slice(4)))
            && (payer === "all" || (payer === "none" ? !e.payer : e.payer === payer.slice(4)))
            && (!needle || [e.description, e.payer, e.tag, e.text, e.value, localDay(e.at)].some(v => String(v ?? "").toLocaleLowerCase().includes(needle))))
            .sort((a, b) => (sort === "amount" ? (b.value ?? 0) - (a.value ?? 0) : sort === "amount-low" ? (a.value ?? 0) - (b.value ?? 0) : sort === "oldest" ? a.at - b.at : b.at - a.at) || (sort === "oldest" ? a.at - b.at : b.at - a.at) || a.id.localeCompare(b.id));
    }, [periodEntries, category, payer, query, sort]);
    const totals = useMemo(() => ({ net: moneySum(filtered.map(e => e.value)), positive: moneySum(filtered.filter(e => (e.value ?? 0) > 0).map(e => e.value)),
        negative: -moneySum(filtered.filter(e => (e.value ?? 0) < 0).map(e => e.value)) }), [filtered]);
    const byCategory = useMemo(() => groups(filtered, "tag"), [filtered]);
    const byPerson = useMemo(() => groups(filtered, "payer"), [filtered]);
    const reusable = useMemo(() => {
        const seen = new Set<string>();
        return [...entries].sort((a, b) => b.at - a.at).filter(e => {
            if (e.value === null || (!e.description && !e.tag && !e.payer))
                return false;
            const key = JSON.stringify([e.description, e.tag, e.payer, e.value, e.text]);
            if (seen.has(key))
                return false;
            seen.add(key);
            return true;
        }).slice(0, 6);
    }, [entries]);
    const period = selectedMonth ? monthLabel(selectedMonth) : "All time";
    const visibleRows = filtered.slice(0, visible), hasFilters = category !== "all" || payer !== "all" || !!query;
    const reset = () => { setCategory("all"); setPayer("all"); setQuery(""); setVisible(100); };
    function moveMonth(delta: number) {
        const date = new Date(`${month}-01T12:00:00`);
        date.setMonth(date.getMonth() + delta);
        setMonth(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`);
        setVisible(100);
    }
    function exportCsv() {
        downloadText(`${title.toLowerCase()}-${selectedMonth ?? "all"}.csv`, csvText([COLUMNS,
            ...filtered.map(e => [localDay(e.at), e.description ?? "", e.tag ?? "", e.value, e.payer ?? "", e.text ?? "", moneyUnit(opts)])]), "text/csv;charset=utf-8");
        toast.show("CSV downloaded.");
    }
    async function print() {
        try {
            const { printDocument, escapeHtml } = await import("./makers/kit.tsx");
            const escape = (s: unknown) => escapeHtml(String(s ?? ""));
            const summary = (label: string, rows: [
                string,
                number
            ][]) => `<h2>${label}</h2><table>${rows.map(([name, amount]) => `<tr><td>${escape(name)}</td><td class="amount">${escape(money(amount, opts))}</td></tr>`).join("")}</table>`;
            await printDocument({ title, page: { size: "a4", margin: 12 },
                html: `<h1>${title}</h1><p>${escape(period)} · ${filtered.length} ${filtered.length === 1 ? "entry" : "entries"} · ${escape(moneyUnit(opts))}</p><p>${escape(category === "all" ? "All categories" : category === "none" ? "Uncategorized" : category.slice(4))} · ${escape(payer === "all" ? "All people" : payer === "none" ? "Unassigned" : payer.slice(4))}${query ? ` · Search: ${escape(query)}` : ""}</p><h2>Net ${escape(money(totals.net, opts))}</h2><table><thead><tr>${COLUMNS.slice(0, 6).map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody>${filtered.map(e => `<tr>${[dateLabel(e.at), e.description, e.tag, e.value === null ? "—" : money(e.value, opts), e.payer, e.text].map((v, i) => `<td${i === 3 ? ' class="amount"' : ""}>${escape(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>${summary("By category", byCategory)}${people.length ? summary("By person", byPerson) : ""}`,
                css: "h1{font-size:24px}h2{font-size:15px;margin-top:20px}th,td{text-align:left;padding:7px 4px;border-bottom:1px solid #ddd;vertical-align:top;overflow-wrap:anywhere}th{font-size:10px}.amount{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}table{table-layout:fixed}th:first-child{width:16%}th:nth-child(4){width:18%}" });
        }
        catch (e) {
            toast.show(e instanceof Error ? e.message : "This browser could not open printing.");
        }
    }
    const breakdown = (heading: string, rows: [
        string,
        number
    ][]) => <Card title={heading}>
    {!rows.length ? <p className="tkp-empty">No entries in this view.</p> : <Legend rows={rows.map(([name, amount]) => ({ key: name, label: name, value: money(amount, opts),
                hue: heading === "By category" ? tagHue(name, opts.tags ?? []) : "var(--tk-accent)" }))}/>}
  </Card>;
    return <div className="txe tkp">
    <div className="txe-toolbar"><span>{title} · {moneyUnit(opts)}</span><Tool icon="more" label="Money history options" menu on={!!menu} onClick={e => setMenu(e.currentTarget.getBoundingClientRect())}/></div>
    <div className="txe-period">
      {!allTime && <button type="button" className="txe-arrow" aria-label="Previous month" disabled={month <= "2000-01"} onClick={() => moveMonth(-1)}><WIcon d={CHROME.back}/></button>}
      {allTime ? <b>All time</b> : <label className="txe-month"><span className="txe-sr">Month</span><input type="month" aria-label="History month" value={month} min="2000-01" max={currentMonth} onChange={e => {
                if (/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value) && e.target.value >= "2000-01" && e.target.value <= currentMonth) {
                    setMonth(e.target.value);
                    setVisible(100);
                }
            }}/></label>}
      {!allTime && <button type="button" className="txe-arrow txe-next" aria-label="Next month" disabled={month >= currentMonth} onClick={() => moveMonth(1)}><WIcon d={CHROME.back}/></button>}
      <button type="button" className="txe-link" onClick={() => { setAllTime(v => !v); setVisible(100); }}>{allTime ? "By month" : "All time"}</button>
    </div>
    <MoneySearch query={query} setQuery={value => { setQuery(value); setVisible(100); }}/>
    <div className="txe-filters" role="group" aria-label="Money filters">
      {catOn && <Choice label="Category" value={category} choices={[{ value: "all", label: "All categories" }, { value: "none", label: "Uncategorized" }, ...categories.map(t => ({ value: `tag:${t}`, label: t }))]} onChange={v => { setCategory(v); setVisible(100); }}/>}
      {people.length > 0 && <Choice label="Paid by" value={payer} choices={[{ value: "all", label: "Anyone" }, { value: "none", label: "Unassigned" }, ...people.map(t => ({ value: `who:${t}`, label: t }))]} onChange={v => { setPayer(v); setVisible(100); }}/>}
      <Choice label="Sort" value={sort} choices={[{ value: "date", label: "Newest first" }, { value: "oldest", label: "Oldest first" }, { value: "amount", label: "Largest first" }, { value: "amount-low", label: "Smallest first" }]} onChange={v => { setSort(v); setVisible(100); }}/>
      {hasFilters && <button type="button" {...keepKeyboard} className="txe-link" onClick={reset}>Clear filters</button>}
    </div>
    <div className="tkk-tiles txe-totals">
      <div className="tkk-tile"><small>{savings ? "Deposited" : "Spent"}</small><b title={money(totals.positive, opts)}>{money(totals.positive, opts)}</b></div>
      <div className="tkk-tile"><small>{savings ? "Withdrawn" : "Refunded"}</small><b title={money(totals.negative, opts)}>{money(totals.negative, opts)}</b></div>
      <div className="tkk-tile"><small>{hasFilters ? "Filtered net" : "Net"}</small><b title={money(totals.net, opts)}>{money(totals.net, opts)}</b><span className="tkk-tilesub">{filtered.length.toLocaleString()} {filtered.length === 1 ? "entry" : "entries"}</span></div>
    </div>
    <MoneyChart key={`${selectedMonth}:${category}:${payer}:${query}`} entries={filtered} opts={opts} month={selectedMonth} today={today} savings={savings}/>
    <Card title="Entries" action={<span className="txe-count">{period}</span>}>
      <div className="txe-sheet"><table aria-label={`${title} history`}><thead><tr>{COLUMNS.slice(0, 6).filter(c => catOn || c !== "Category").map(c => <th key={c} scope="col" className={c === "Amount" ? "txe-amount" : undefined}>{c}</th>)}{onEdit && <th scope="col"><span className="txe-sr">Actions</span></th>}</tr></thead><tbody>
        {visibleRows.map(e => <tr key={e.id} className="txe-entry">
          <td><time dateTime={localDay(e.at)}>{dateLabel(e.at)}</time></td><td data-empty={!e.description?.trim() || undefined}>{e.description || "—"}</td>
          {catOn && <td><span className="txe-category" style={{ color: tagHue(e.tag ?? "", opts.tags ?? []) }}>{e.tag || "Uncategorized"}</span></td>}
          <td className="txe-amount" data-empty={e.value === null || undefined}>{e.value === null ? "—" : money(e.value, opts)}</td>
          <td data-empty={!e.payer?.trim() || undefined}>{e.payer ? `Paid by ${e.payer}` : "—"}</td><td data-empty={!e.text?.trim() || undefined}>{e.text || "—"}</td>
          {onEdit && <td className="txe-row-actions"><button type="button" className="tk-ex" aria-label={`Edit ${e.description || "entry"} on ${dateLabel(e.at)}`} onClick={() => onEdit(e)}><WIcon d={CHROME.pencil}/></button>
            {onDrop && <button type="button" className="tk-ex" aria-label={`Remove ${e.description || "entry"} on ${dateLabel(e.at)}`} onClick={() => void onDrop(e)}><WIcon d={CHROME.close}/></button>}</td>}
        </tr>)}
        {!filtered.length && <tr><td colSpan={(onEdit ? 7 : 6) - (catOn ? 0 : 1)} className="txe-empty">{hasFilters ? "No entries match these filters." : periodEntries.length ? "No numbered entries." : `No entries ${selectedMonth ? "this month" : "yet"}.`}{!entries.length && onEdit ? " Add your first entry from the tracker." : ""}</td></tr>}
      </tbody></table></div>
      {filtered.length > visible && <button type="button" className="txe-more" onClick={() => setVisible(n => n + 100)}>Show next {Math.min(100, filtered.length - visible)} {Math.min(100, filtered.length - visible) === 1 ? "entry" : "entries"}</button>}
    </Card>
    {catOn && breakdown("By category", byCategory)}{people.length > 0 && breakdown("Paid by", byPerson)}
    {onReuse && reusable.length > 0 && <Card title="Use again"><p className="txe-hint">Regular entries, ready to review before adding.</p><div className="txe-reusable">{reusable.map(e => <button key={e.id} type="button" onClick={() => onReuse(e)}>
      <span><b>{e.description || e.tag || "Entry"}</b><small>{[e.payer, e.tag !== e.description ? e.tag : null].filter(Boolean).join(" · ") || dateLabel(e.at)}</small></span><strong>{money(e.value ?? 0, opts)}</strong><WIcon d={CHROME.plus}/>
    </button>)}</div></Card>}
    <Toast toast={toast.toast} hide={toast.hide}/>
    {menu && <Pop anchor={menu} label="Money history options" onClose={() => setMenu(null)}><Rows>
      <Row icon="download" label="Export CSV" onClick={() => { setMenu(null); exportCsv(); }}/>
      <Row icon="page" label="Print or save PDF" onClick={() => { setMenu(null); void print(); }}/>
    </Rows></Pop>}
  </div>;
}
export function MoneySignedHistory({ sum, opts, range, onRange, hideRange, today, entries, query, onQuery, onExport, onEdit, onDrop }: {
    sum: Summary;
    opts: ToolOptions;
    range: RangeId;
    onRange: (range: RangeId) => void;
    today: string;
    hideRange?: boolean;
    entries: Entry[];
    query: string;
    onQuery: (query: string) => void;
    onExport: () => void;
    onEdit?: (entry: Entry) => void;
    onDrop?: (entry: Entry) => void;
}) {
    const scrub = useScrub(sum.series.length);
    const savings = !!opts.goal && opts.goal.kind !== "max";
    const points = useMemo(() => {
        let cents = 0;
        return sum.series.map(day => { cents += Math.round(day.total * 100); return savings ? cents / 100 : day.total; });
    }, [sum.series, savings]);
    const lower = Math.min(0, ...points), upper = Math.max(1, ...points);
    const picked = scrub.sel, day = picked === null ? null : sum.series[picked];
    const value = picked === null ? moneySum(sum.series.map(d => d.total)) : points[picked];
    return <div className="txe tkp">
    {!hideRange && <Seg value={range} options={RANGES} label="Range" onChange={onRange}/>}
    <Card title={savings ? "Net added in this range" : "Daily net spending"}>
      <Headline value={money(value, opts)} caption={day ? day.day : savings ? "Deposits less withdrawals in this range." : "Spending less refunds in this range."}/>
      <LineChart points={points} labels={sum.series.map((d, i) => i === 0 || i === sum.series.length - 1 ? d.day.slice(5) : null)} axis={{ min: lower, max: upper, fmt: n => money(n, opts) }} scrub={scrub} label={savings ? "Cumulative net deposits" : "Daily spending less refunds"} area={false} dots={false}/>
    </Card>
    <Card title="Entries" action={<button type="button" className="txe-link" onClick={onExport}>Export CSV</button>}>
      <MoneySearch query={query} setQuery={onQuery}/>
      <EntryList entries={entries} o={opts} tags={opts.tags ?? []} today={today} onEdit={onEdit} onDrop={onDrop}/>
    </Card>
  </div>;
}
