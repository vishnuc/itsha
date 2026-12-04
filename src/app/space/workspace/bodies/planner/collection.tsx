"use client";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type MutableRefObject } from "react";
import type { Item } from "../../items.ts";
import type { ToolOptions } from "../../tools.ts";
import type { LineOptions, PlannerPageLayout } from "./types.ts";
import { toYmd, dayLabel, DatePicker } from "../../DatePicker.tsx";
import { finishedStage, type PlannerLook } from "../../planner-format.ts";
import { WIcon } from "../../WIcon.tsx";
import { CHROME } from "../../icons.ts";
import { ToolComposer, ToolComposerOptions } from "../ToolComposer.tsx";
import { Btn, IconBtn, Progress, SK } from "../studio/Studio.tsx";
import { fieldText } from "../../planner-fields.ts";
import { useFieldErrors } from "../../field-errors.tsx";
import { keepKeyboard } from "../../phone-viewport.ts";
import { ACTUAL, MONEY_FIELDS, PLANNED, GUEST_FIELDS, RSVP, PARTY } from "./fields.tsx";
import BusyLabel from "../../BusyLabel.tsx";
import { printPlan } from "./print.ts";
import { ToolHeaderSearch, type ToolMoreItem } from "../ToolMoreMenu.tsx";
import { CalendarPlanner } from "./core/CalendarPlanner.tsx";
import { Local_bab8caa3010d } from "./social/SocialCalendar.tsx";
const dateText = (at: number) => dayLabel(toYmd(new Date(at * 1000)));
const amount = (n: number) => (n / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (it: Item, id: string) => typeof it.f?.[id] === "number" ? it.f[id] as number : 0;
const moneyReady = (o: ToolOptions) => MONEY_FIELDS.every(d => o.fields?.some(f => f.id === d.id && f.type === "money"));
const localAt = (day: string) => Math.floor(new Date(`${day}T23:59:00`).getTime() / 1000);
export type CollectionHeader = {
    items: ToolMoreItem[];
    search?: ReactNode;
};
type Props = {
    mobileHeader?: boolean;
    onHeader?: (header: CollectionHeader | null) => void;
    tabbed: boolean;
    renderPage: PlannerPageLayout;
    editing: boolean;
    toolId?: string | null;
    lines: Item[];
    children: Item[];
    opts: ToolOptions;
    look: string;
    wedding: boolean;
    contentPlan?: boolean;
    title: string;
    today: string;
    width: number;
    canEdit: boolean;
    canConfigure: boolean;
    draft: string;
    setDraft: (text: string) => void;
    renderLine: (it: Item, o?: LineOptions) => ReactNode;
    add: (text: string, extra: Record<string, unknown>) => Promise<boolean>;
    onUpdate?: (it: Item, patch: Record<string, unknown>) => Promise<boolean>;
    onRemove?: (it: Item) => Promise<void>;
    onToggle?: (it: Item) => Promise<void>;
    onEdit?: (it: Item) => void;
    configure: (patch: Partial<ToolOptions>) => void;
    sendRef: MutableRefObject<(() => Promise<boolean>) | null>;
};
export function PlanCollection(p: Props) {
    if (p.look === "content") {
        return (<Local_bab8caa3010d mobileHeader={p.mobileHeader} onHeader={p.onHeader} tabbed={p.tabbed} renderPage={p.renderPage} toolId={p.toolId ?? null} lines={p.lines} opts={p.opts} title={p.title} today={p.today} width={p.width} canEdit={p.canEdit} draft={p.draft} setDraft={p.setDraft} add={p.add} onUpdate={p.onUpdate ?? (async () => false)} onRemove={p.onRemove ?? (async () => { })} sendRef={p.sendRef}/>);
    }
    if (p.look === "calendar") {
        return (<CalendarPlanner mobileHeader={p.mobileHeader} onHeader={p.onHeader} tabbed={p.tabbed} renderPage={p.renderPage} lines={p.lines} opts={p.opts} title={p.title} today={p.today} width={p.width} canEdit={p.canEdit} draft={p.draft} setDraft={p.setDraft} add={p.add} onUpdate={p.onUpdate ?? (async () => false)} onToggle={p.onToggle ?? (async () => { })} onEdit={p.onEdit ?? (() => { })} sendRef={p.sendRef}/>);
    }
    return <PlanCollectionList {...p}/>;
}
function PlanCollectionList(p: Props) {
    const calendar = p.look === "calendar" || p.look === "content", content = p.look === "content", board = p.look === "board", budget = p.look === "budget";
    const [month, setMonth] = useState(() => p.today.slice(0, 7));
    const [chosenDay, setChosenDay] = useState(p.today);
    const [stage, setStage] = useState("");
    const [query, setQuery] = useState("");
    const [searchOpen, setSearchOpen] = useState(false);
    const [weddingView, setWeddingView] = useState("Checklist");
    const [section, setSection] = useState("");
    const [due, setDue] = useState(""), [addDay, setAddDay] = useState<string | null>(null);
    const [open, setOpen] = useState(false), [sending, setSending] = useState(false);
    useEffect(() => {
        if (p.tabbed && p.editing)
            setOpen(false);
    }, [p.tabbed, p.editing]);
    const [failure, setFailure] = useState("");
    const submitLock = useRef(false);
    const sections = useMemo(() => p.opts.sections?.length ? p.opts.sections : board || (p.opts.features ?? []).includes("sections") ? ["To do", "Doing", "Done"] : ["Plan"], [p.opts.sections, p.opts.features, board]);
    const bySection = (it: Item) => sections.includes(it.section ?? "") ? it.section! : sections[0];
    const weddingSections = useMemo(() => p.wedding ? sections.filter(s => weddingView === "Budget" ? s === "Budget" : weddingView === "Guests" ? s === "Guest list" : s !== "Budget" && s !== "Guest list") : sections, [p.wedding, sections, weddingView]);
    const selectedSection = weddingSections.includes(section) ? section : weddingSections[0] ?? sections[0];
    const selectedDay = chosenDay.startsWith(month) ? chosenDay : `${month}-01`;
    const wip = board ? p.opts.wip ?? 0 : 0;
    const dateOn = calendar || (p.opts.features ?? []).includes("due");
    const amountView = budget || (p.wedding && weddingView === "Budget");
    const ready = moneyReady(p.opts);
    const check = useFieldErrors({ text: !p.draft.trim() && "Enter a plan." });
    const filtered = useMemo(() => {
        const needle = query.trim().toLocaleLowerCase();
        return p.lines.filter(it => (!needle || [it.text, it.notes, it.place, it.who, ...(p.opts.fields ?? []).map(f => it.f?.[f.id] === undefined ? "" : fieldText(f, it.f[f.id]))].join(" ").toLocaleLowerCase().includes(needle))
            && (!stage || bySection(it) === stage) && (!p.wedding || weddingSections.includes(bySection(it)))).sort((a, b) => a.position - b.position);
    }, [p.lines, p.opts.fields, query, stage, p.wedding, weddingSections, sections]);
    const dueDay = (it: Item) => it.dueAt ? toYmd(new Date(it.dueAt * 1000)) : "";
    const monthLines = calendar ? filtered.filter(it => dueDay(it).startsWith(month)) : filtered;
    const counts = new Map<string, number>();
    for (const it of monthLines) {
        const d = dueDay(it);
        counts.set(d, (counts.get(d) ?? 0) + 1);
    }
    const lastStage = finishedStage({ ...p.opts, sections }, p.look as PlannerLook);
    const finished = (it: Item) => lastStage !== null && bySection(it) === lastStage;
    const late = (it: Item) => !!it.dueAt && !it.done && dueDay(it) < p.today && !finished(it);
    const active = filtered.filter(it => !it.done), overdue = active.filter(late);
    const heading = calendar ? new Date(`${month}-01T12:00:00`).toLocaleDateString([], { month: "long", year: "numeric" }) : p.wedding ? weddingView === "Guests" ? "Guest list" : weddingView : budget ? "Monthly plan" : board ? p.contentPlan ? "Content board" : "Project board" : "Your plan";
    const moveMonth = (n: number) => { const d = new Date(`${month}-01T12:00:00`); d.setMonth(d.getMonth() + n); setMonth(toYmd(d).slice(0, 7)); };
    const childMap = useMemo(() => {
        const map = new Map<string, Item[]>();
        for (const c of p.children) {
            const key = c.parentId!;
            const bucket = map.get(key);
            if (bucket)
                bucket.push(c);
            else
                map.set(key, [c]);
        }
        for (const bucket of map.values())
            bucket.sort((a, b) => a.position - b.position);
        return map;
    }, [p.children]);
    const childRows = (it: Item, depth = 0): ReactNode => depth >= 3 ? null : (childMap.get(it.id) ?? []).map(c => <div className="pq-child" key={c.id}>{p.renderLine(c, { tick: "start" })}{childRows(c, depth + 1)}</div>);
    const row = (it: Item) => <div key={it.id} className="pq-item">{p.renderLine(it, {
            tick: "start", className: board ? "pq-projectcard" : undefined,
            sub: [it.dueAt ? `${late(it) ? "Overdue · " : ""}${dateText(it.dueAt)}` : calendar ? "No date" : "", (content || board) ? bySection(it) : "", it.priority ? `${it.priority === 3 ? "High" : it.priority === 2 ? "Medium" : "Low"} priority` : "", it.place, it.who].filter(Boolean).join(" · ") || null,
            aside: amountView && ready ? <span className="pq-lineamount"><b>{it.f?.[PLANNED] === undefined ? "—" : amount(money(it, PLANNED))}</b><small>{it.f?.[ACTUAL] === undefined ? "No actual" : `${amount(money(it, ACTUAL))} actual`}</small></span> : undefined,
        })}{childRows(it)}</div>;
    const lane = (s: string, lines: Item[], day?: string) => <section key={s} className="pq-group" data-list-lane={`${s}|${day ?? ""}`} data-lane-label={s} data-placement={JSON.stringify({ ...(sections.includes(s) ? { section: s } : {}), ...(calendar ? { at: day ? localAt(day) : null } : {}) })}>
    <header><h3>{s}</h3><span data-over={wip && !day && lines.length > wip ? "" : undefined}>{lines.length}{wip && !day ? ` / ${wip}` : ""}</span>{amountView && ready && <small>{amount(lines.reduce((n, it) => n + money(it, PLANNED), 0))} planned · {amount(lines.reduce((n, it) => n + money(it, ACTUAL), 0))} actual</small>}</header>
    {lines.length ? lines.map(row) : <p className="pq-empty">{p.canEdit ? p.wedding && weddingView === "Guests" ? "Add a guest below." : "Add your first item below." : "No items here."}</p>}
  </section>;
    const printLines = (parents: Item[]) => parents.flatMap(it => [it, ...(childMap.get(it.id) ?? [])]);
    const print = () => printPlan(p.title, `${heading}${stage ? ` · ${stage}` : ""}${amountView && ready ? ` · Planned ${amount(planned)} · Actual ${amount(actual)} · Actual − planned ${amount(actual - planned)}` : ""}`, printLines(calendar ? [...monthLines, ...filtered.filter(it => !it.dueAt)] : filtered), p.opts.fields, it => calendar ? (it.dueAt ? new Date(it.dueAt * 1000).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" }) : "No date") : bySection(it));
    const submit = async () => {
        if (submitLock.current || check.stop())
            return false;
        submitLock.current = true;
        setSending(true);
        setFailure("");
        const text = p.draft;
        try {
            const ok = await p.add(text, { ...(sections[0] !== "Plan" || p.opts.features?.includes("sections") || board ? { section: selectedSection } : {}), ...(dateOn ? { at: calendar ? (addDay ?? selectedDay) ? localAt(addDay ?? selectedDay) : null : due ? localAt(due) : null } : {}) });
            if (!ok)
                setFailure("Couldn’t add this. Your words are kept; try again.");
            else {
                setDue("");
                if (board)
                    setSection("");
            }
            return ok;
        }
        finally {
            submitLock.current = false;
            setSending(false);
        }
    };
    useEffect(() => { p.sendRef.current = submit; return () => { p.sendRef.current = null; }; });
    const allocations = budget ? filtered.filter(it => bySection(it) !== sections[0]) : filtered;
    const planned = allocations.reduce((n, it) => n + money(it, PLANNED), 0), actual = allocations.reduce((n, it) => n + money(it, ACTUAL), 0);
    const unpriced = allocations.filter(it => it.f?.[PLANNED] === undefined).length, noActual = allocations.filter(it => it.f?.[ACTUAL] === undefined).length;
    const balance = (id: string) => filtered.reduce((n, it) => n + (bySection(it) === sections[0] ? 1 : -1) * money(it, id), 0);
    const setupBlocked = (p.opts.fields?.length ?? 0) + MONEY_FIELDS.filter(d => !p.opts.fields?.some(f => f.id === d.id)).length > 12 || MONEY_FIELDS.some(d => p.opts.fields?.some(f => f.id === d.id && f.type !== d.type));
    const latestPrint = useRef(print);
    useLayoutEffect(() => { latestPrint.current = print; });
    const sectionKey = JSON.stringify(sections);
    const onHeader = p.onHeader;
    useLayoutEffect(() => {
        if (!p.mobileHeader || !onHeader)
            return;
        const items: ToolMoreItem[] = [
            { label: "Search", icon: CHROME.search, onSelect: () => setSearchOpen(true) },
            ...(p.wedding ? [{ label: "Wedding view", submenu: ["Checklist", "Budget", "Guests"].map(v => ({
                        label: v, checked: weddingView === v, onSelect: () => { setWeddingView(v); setStage(""); },
                    })) }] : []),
            ...(content || board ? [{ label: "Stage", submenu: ["", ...JSON.parse(sectionKey) as string[]].map(v => ({
                        label: v || "All", checked: stage === v, onSelect: () => setStage(v),
                    })) }] : []),
            ...(calendar ? [
                { label: "Previous month", icon: CHROME.back, onSelect: () => moveMonth(-1) },
                { label: "Today", onSelect: () => { setMonth(p.today.slice(0, 7)); setChosenDay(p.today); setAddDay(null); } },
                { label: "Next month", icon: CHROME.forward, onSelect: () => moveMonth(1) }
            ] : []),
            { label: "Print this plan", icon: SK.doc, onSelect: () => latestPrint.current() }
        ];
        onHeader({ items, search: searchOpen || !!query ? <ToolHeaderSearch autoFocus={searchOpen} label="Search this plan" value={query} onChange={setQuery} count={filtered.length} onClose={() => { setSearchOpen(false); setQuery(""); }}/> : undefined });
    }, [p.mobileHeader, onHeader, p.wedding, weddingView, content, board, calendar, sectionKey, stage, month, p.today, searchOpen, query, filtered.length]);
    useEffect(() => () => onHeader?.(null), [onHeader]);
    const head = <>
    <div className="pq-top"><div><h2>{heading}</h2><small>{calendar ? `${monthLines.length} planned` : p.wedding && weddingView !== "Checklist" ? (weddingView === "Guests" ? `${filtered.length} ${filtered.length === 1 ? "guest" : "guests"}` : `${filtered.length} ${filtered.length === 1 ? "line" : "lines"}`) : `${active.length} remaining${overdue.length ? ` · ${overdue.length} overdue` : ""}`}</small></div>{!p.mobileHeader && <IconBtn icon={SK.doc} label="Print this plan" onClick={print}/>}</div>
    {!p.mobileHeader && p.wedding && <div className="pq-tabs" role="group" aria-label="Wedding view">{["Checklist", "Budget", "Guests"].map(v => <button type="button" key={v} aria-pressed={weddingView === v} onClick={() => { setWeddingView(v); setStage(""); }}>{v}</button>)}</div>}
    {!p.mobileHeader && <label className="pq-search"><WIcon d={CHROME.search}/><input aria-label="Search this plan" placeholder="Search this plan" value={query} onChange={e => setQuery(e.target.value)}/></label>}
    {!p.mobileHeader && (content || board) && <div className="pq-tabs" role="group" aria-label="Stage">{["", ...sections].map(s => <button type="button" key={s} aria-pressed={stage === s} onClick={() => setStage(s)}><span>{s || "All"}</span><small>{s ? p.lines.filter(it => bySection(it) === s).length : p.lines.length}</small></button>)}</div>}
  </>;
    const monthNav = !p.mobileHeader && calendar && <div className="pq-monthnav"><IconBtn icon={SK.left} label="Previous month" onClick={() => moveMonth(-1)}/><Btn onClick={() => { setMonth(p.today.slice(0, 7)); setChosenDay(p.today); setAddDay(null); }}>Today</Btn><IconBtn icon={SK.right} label="Next month" onClick={() => moveMonth(1)}/></div>;
    const progress = !calendar && filtered.some(it => it.done) && <Progress value={filtered.filter(it => it.done).length / filtered.length} label="Plan completed"/>;
    const composer = p.canEdit && !(p.tabbed && p.editing) && <ToolComposer dock={p.tabbed ? "bottom" : "inline"} className="pq-compose" data-bar-glass={p.tabbed ? "" : undefined} noValidate onComposingChange={setOpen} onSubmit={e => { e.preventDefault(); void submit(); }}>
      <div className="pq-entry"><input aria-label={p.wedding && weddingView === "Guests" ? "Guest name" : "New plan"} placeholder={p.wedding && weddingView === "Guests" ? "Guest name" : content || p.contentPlan ? "Post title or idea" : budget ? "Income or expense" : "Add a plan"} maxLength={200} value={p.draft} onChange={e => p.setDraft(e.target.value)} {...check.field("text")}/><Btn type="submit" tone="primary" aria-busy={sending || undefined} {...keepKeyboard}><BusyLabel busy={sending} label="Add" busyLabel="Adding…"/></Btn></div>
      {check.message("text")}
      <ToolComposerOptions open={open}><div className="pq-compose-options">{sections.length > 1 && <label>Section<span className="ws-select"><select value={selectedSection} onChange={e => setSection(e.target.value)}>{weddingSections.map(s => <option key={s}>{s}</option>)}</select><WIcon d={CHROME.chevron}/></span></label>}{dateOn && <div className="pn-edfield"><span>{calendar ? "Add on" : "Due date"}</span><DatePicker value={calendar ? addDay ?? selectedDay : due} onChange={calendar ? day => {
                setAddDay(day);
                if (day) {
                    setChosenDay(day);
                    setMonth(day.slice(0, 7));
                }
            } : setDue} label="Plan date" className="pn-timepick"/></div>}</div></ToolComposerOptions>
      {failure && <small className="pq-error" role="alert">{failure}</small>}
    </ToolComposer>;
    return p.renderPage(<div className="pq-collection">
    {(!p.tabbed || p.mobileHeader) && head}
    {amountView && <section className="pq-money" aria-label="Budget summary">
      {ready ? <><div><small>{budget ? "Planned allocations" : "Planned"}</small><b>{amount(planned)}</b></div><div><small>Actual</small><b>{amount(actual)}</b></div><div><small>Actual − planned</small><b>{amount(actual - planned)}</b></div>
        <p>Amounts in one currency{unpriced ? ` · ${unpriced} without planned amounts` : ""}{noActual ? ` · ${noActual} without actual amounts` : ""}. {budget ? `${sections[0]} less other groups: ${amount(balance(PLANNED))} planned · ${amount(balance(ACTUAL))} actual.` : ""}</p></>
                : <><p>Add planned and actual amounts to each item. Existing notes stay available.</p>{p.canConfigure && !setupBlocked ? <Btn onClick={() => p.configure({ fields: [...(p.opts.fields ?? []), ...MONEY_FIELDS.filter(d => !p.opts.fields?.some(f => f.id === d.id))] })}>Enable amounts</Btn> : <small>{setupBlocked ? "Make room in custom fields to enable amounts." : "The owner can enable amounts."}</small>}</>}
    </section>}
    {p.wedding && weddingView === "Guests" && <section className="pq-money" aria-label="Guest replies">
      {GUEST_FIELDS.every(d => p.opts.fields?.some(f => f.id === d.id && f.type === d.type)) ? <><div><small>Attending</small><b>{filtered.filter(it => it.f?.[RSVP] === "c_yes").length}</b></div><div><small>Awaiting reply</small><b>{filtered.filter(it => !it.f?.[RSVP] || it.f[RSVP] === "c_pending").length}</b></div><div><small>Declined</small><b>{filtered.filter(it => it.f?.[RSVP] === "c_no").length}</b></div><p>{filtered.filter(it => it.f?.[RSVP] === "c_yes").reduce((n, it) => n + (typeof it.f?.[PARTY] === "number" ? Number(it.f[PARTY]) : 0), 0)} attending people with a recorded party size. Edit a guest to record their reply and party size.</p></>
                : <><p>Track replies and party sizes alongside each guest’s notes.</p>{p.canConfigure && (p.opts.fields?.length ?? 0) + GUEST_FIELDS.filter(d => !p.opts.fields?.some(f => f.id === d.id)).length <= 12 && !GUEST_FIELDS.some(d => p.opts.fields?.some(f => f.id === d.id && f.type !== d.type)) ? <Btn onClick={() => p.configure({ fields: [...(p.opts.fields ?? []), ...GUEST_FIELDS.filter(d => !p.opts.fields?.some(f => f.id === d.id))] })}>Enable guest details</Btn> : <small>The owner can enable guest details in custom fields.</small>}</>}
    </section>}
    {(!p.tabbed || p.mobileHeader) && progress}
    {calendar && <>{!p.tabbed && monthNav}
      <div className="pq-month" role="group" aria-label={`${heading}: choose a day`}>
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => <small key={d}>{d}</small>)}
        {Array.from({ length: (new Date(`${month}-01T12:00:00`).getDay() + 6) % 7 }, (_, i) => <span key={`blank${i}`}/>)}
        {Array.from({ length: new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate() }, (_, i) => {
                const day = `${month}-${String(i + 1).padStart(2, "0")}`, n = counts.get(day) ?? 0;
                return <button type="button" key={day} aria-pressed={day === selectedDay} aria-current={day === p.today ? "date" : undefined} aria-label={`${new Date(`${day}T12:00:00`).toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })}, ${n} ${n === 1 ? "plan" : "plans"}`} onClick={() => { setChosenDay(day); setAddDay(null); }}><span>{i + 1}</span><i data-filled={n > 0 || undefined}/></button>;
            })}
      </div>
      {lane(new Date(`${selectedDay}T12:00:00`).toLocaleDateString([], { weekday: "long", day: "numeric", month: "short" }), monthLines.filter(it => dueDay(it) === selectedDay), selectedDay)}
      <details className="pq-agenda"><summary>Month agenda · {monthLines.length}</summary>{[...counts.keys()].sort().map(day => <section key={day}><h3>{new Date(`${day}T12:00:00`).toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })}</h3>{monthLines.filter(it => dueDay(it) === day).map(row)}</section>)}</details>
      {filtered.some(it => !it.dueAt) && lane(content ? "Unscheduled ideas" : "No date", filtered.filter(it => !it.dueAt))}
    </>}
    {!calendar && <div className={`pq-groups${board && p.width >= 650 && !stage ? " pq-board" : ""}`}>{weddingSections.filter(s => !stage || stage === s).map(s => lane(s, filtered.filter(it => bySection(it) === s)))}</div>}
    {!p.tabbed && composer}
  </div>, p.tabbed && !p.mobileHeader ? <div className="pq-collection">{head}{progress}{monthNav}</div> : null, p.tabbed ? composer : null);
}
