"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useLocalDraft } from "../../draft-store.ts";
import type { Item } from "../../items.ts";
import { WIcon } from "../../WIcon.tsx";
import { CHROME } from "../../icons.ts";
import { scrollport } from "../../compose-foot.ts";
import type { PlannerLookProps } from "./types.ts";
import { PlannerTray } from "./core/index.ts";
import { FULL_DAY as FULL } from "./shared.ts";
import "./core/core.css";
const shortMonth = (d: Date) => d.toLocaleDateString([], { month: "short" });
export function PaperWeek(p: PlannerLookProps) {
    const [picked, setPicked] = useState<string | null>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    const scrolledRef = useRef<string | null>(null);
    const slot = p.grid.cols[0];
    const narrow = p.width < 540;
    const cols = Math.min(7, Math.max(1, p.rows.length));
    const todayKey = p.rows.find((r) => r.today)?.key ?? null;
    const firstKey = p.rows[0]?.key ?? null;
    useEffect(() => {
        if (!narrow || !todayKey || todayKey === firstKey)
            return;
        const sig = `${todayKey}:${p.rows.length}`;
        if (scrolledRef.current === sig)
            return;
        const root = rootRef.current;
        const el = root?.querySelector<HTMLElement>(`[data-plan-day="${todayKey}"]`);
        const box = root?.closest(".pn")?.querySelector<HTMLElement>(".pn-scroll");
        if (!box || !el)
            return;
        scrolledRef.current = sig;
        const top = box.scrollTop + el.getBoundingClientRect().top - scrollport(box).top - 8;
        if (top > 0)
            box.scrollTo({ top, behavior: "instant" });
    }, [narrow, todayKey, firstKey, p.rows.length]);
    const jumpDays = narrow && (<div className="pq-days" role="group" aria-label="Jump to day">
      {p.rows.map((r) => {
            const hasPlans = p.linesIn(r, slot).length > 0;
            return (<button key={r.key} type="button" aria-pressed={picked === r.key} aria-current={r.today ? "date" : undefined} onClick={(e) => {
                    setPicked(r.key);
                    const box = e.currentTarget.closest(".pn")?.querySelector<HTMLElement>(".pn-scroll");
                    const el = box?.querySelector<HTMLElement>(`[data-plan-day="${r.key}"]`);
                    if (box && el) {
                        box.scrollTo({
                            top: Math.max(0, box.scrollTop + el.getBoundingClientRect().top - scrollport(box).top - 8),
                            behavior: "instant",
                        });
                    }
                }}>
            <span>{r.weekday}</span>
            <small>{p.dateOf(r).getDate()}</small>
            <i className={hasPlans ? "on" : undefined} aria-hidden="true"/>
          </button>);
        })}
    </div>);
    return p.renderPage(<>
      <div ref={rootRef} className={`pw${narrow ? " agenda" : ""}`} style={{ ["--pw-cols" as string]: cols } as CSSProperties}>
        {p.rows.map((row, idx) => {
            const d = p.dateOf(row);
            const full = FULL[row.weekday] ?? row.label;
            const lines = p.linesIn(row, slot);
            const pr = p.progress(row);
            const isWeekend = d.getDay() === 0 || d.getDay() === 6;
            const showMonth = narrow || idx === 0 || d.getDate() === 1;
            return (<section key={row.key} data-plan-day={row.key} className={`pw-day${row.today ? " today" : ""}${isWeekend ? " wkend" : ""}${!lines.length ? " empty" : ""}`} aria-label={full} {...p.laneProps(row, slot, full)}>
              <header className="pw-head">
                <div className="pw-date">
                  <span className="pw-wd">{narrow ? full : row.weekday}</span>
                  <span className="pw-num">{d.getDate()}</span>
                  {showMonth && <span className="pw-mon">{shortMonth(d)}</span>}
                </div>
                {pr && pr.total > 0 && (<span className={`pw-count${pr.done === pr.total ? " done" : ""}`} title="Done">
                    {pr.done}/{pr.total}
                  </span>)}
              </header>
              <div className="pw-lines">
                {lines.map((it) => p.renderLine(it, { variant: "plan", tick: "start" }))}
                {p.renderAdder(row, slot, full, { text: "Add", className: "pw-adder" })}
              </div>
            </section>);
        })}
      </div>
      {p.someday && (<PlannerTray title="Someday" count={p.someday.length} emptyHint="No day yet" className="pw-day pw-someday" laneProps={p.laneProps(null, slot, "Someday")} adder={p.renderAdder(null, slot, "Someday", { text: "Add an idea", className: "pw-adder" })}>
          {p.someday.map((it) => p.renderLine(it, { variant: "plan", tick: "start" }))}
        </PlannerTray>)}
    </>, jumpDays);
}
export function DinnerNights(p: PlannerLookProps) {
    const slot = p.grid.cols[0];
    const wide = p.width >= 720;
    const grocery = p.modules.has("grocery");
    const [open, setOpen] = useState(false);
    const nights = (<div className="pd-col">
      <div className="pd-nights">
        {p.rows.map((row) => {
            const d = p.dateOf(row);
            const full = FULL[row.weekday] ?? row.label;
            const dinners = p.linesIn(row, slot);
            return (<div key={row.key} className={`pd-night${row.today ? " today" : ""}${!dinners.length ? " empty" : ""}`} {...p.laneProps(row, slot, full)}>
              <span className="pd-wd">
                <span className="pd-wd-top">
                  <b>{row.weekday}</b>
                  <span className="pd-num">{d.getDate()}</span>
                </span>
                <small>{row.today ? "Tonight" : shortMonth(d)}</small>
              </span>
              <div className="pd-dishes">
                {dinners.map((it) => p.renderLine(it, { variant: "plan", tick: "end", className: "pd-dish" }))}
                {p.renderAdder(row, slot, full, dinners.length ? { text: "Add", className: "pd-ask" } : { text: "Add dinner", className: "pd-ask" })}
              </div>
            </div>);
        })}
      </div>
      {p.someday && (<PlannerTray title="Ideas" count={p.someday.length} emptyHint="No night yet" className="pd-ideas" laneProps={p.laneProps(null, slot, "Ideas")} adder={p.renderAdder(null, slot, "Ideas", { text: "Add an idea", className: "pd-ask" })}>
          {p.someday.map((it) => p.renderLine(it, { variant: "plan", tick: "end", className: "pd-dish" }))}
        </PlannerTray>)}
    </div>);
    if (!grocery)
        return p.renderPage(<div className="pd">{nights}</div>);
    const dinners = p.rows.flatMap((row) => p.linesIn(row, slot));
    const needsCount = shoppingOf(dinners).length;
    return p.renderPage(<div className={`pd${wide ? " wide" : ""}`}>
      {nights}
      {wide ? (<Shopping p={p} dinners={dinners}/>) : (<>
          <button type="button" className="pd-tile" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            <span>
              <b>Shopping</b>
              <small>
                {needsCount
                ? `${needsCount} ${needsCount === 1 ? "item" : "items"} from this week’s dinners`
                : "From this week’s dinners"}
              </small>
            </span>
            <WIcon d={CHROME.forward}/>
          </button>
          {open && <Shopping p={p} dinners={dinners}/>}
        </>)}
    </div>);
}
type Need = {
    key: string;
    text: string;
    dishes: string[];
};
export function shoppingOf(dinners: Item[]): Need[] {
    const out = new Map<string, Need>();
    for (const it of dinners) {
        for (const raw of (it.notes ?? "").split("\n")) {
            const text = raw.replace(/^[-•*\s]+|\s+$/g, "").replace(/^\[[ xX]\]\s*/, "");
            if (!text || /^https?:\/\//i.test(text))
                continue;
            const key = text.toLowerCase();
            const had = out.get(key);
            if (had) {
                if (!had.dishes.includes(it.text))
                    had.dishes.push(it.text);
            }
            else {
                out.set(key, { key, text, dishes: [it.text] });
            }
        }
    }
    return [...out.values()];
}
export function Shopping({ p, dinners }: {
    p: PlannerLookProps;
    dinners: Item[];
}) {
    const needs = useMemo(() => shoppingOf(dinners), [dinners]);
    const strings = (v: unknown) => (Array.isArray(v) && v.every((x) => typeof x === "string") ? (v as string[]) : null);
    const kept = useLocalDraft<string[]>(`${p.shopKey ?? "planner_shop"}:have`, [], strings);
    const sentKeys = useLocalDraft<string[]>(`${p.shopKey ?? "planner_shop"}:added`, [], strings);
    const have: ReadonlySet<string> = useMemo(() => new Set(kept.value), [kept.value]);
    const setHave = (f: (s: ReadonlySet<string>) => ReadonlySet<string>) => kept.change((v) => [...f(new Set(v))]);
    const grocery = p.lists.find((l) => l.preset === "grocery" || l.basedOn === "grocery") ?? p.lists[0] ?? null;
    const [chosen, setChosen] = useState<string>("");
    const listId = p.lists.some((l) => l.id === chosen) ? chosen : grocery?.id ?? "";
    const added: ReadonlySet<string> = useMemo(() => new Set(sentKeys.value.filter((k) => k.startsWith(`${listId}\n`)).map((k) => k.slice(listId.length + 1))), [sentKeys.value, listId]);
    const setAdded = (f: (s: ReadonlySet<string>) => ReadonlySet<string>) => sentKeys.change((v) => [...v.filter((k) => !k.startsWith(`${listId}\n`)), ...[...f(added)].map((k) => `${listId}\n${k}`)].slice(-400));
    const toSend = needs.filter((n) => !have.has(n.key) && !added.has(n.key));
    const [sending, setSending] = useState(false);
    const sendLock = useRef(false);
    const [sent, setSent] = useState<string | null>(null);
    return (<section className="pd-shop" aria-label="Shopping">
      <header className="pd-shophead">
        <b>Shopping</b>
        <span>{needs.length ? `${toSend.length} of ${needs.length} to add` : ""}</span>
      </header>
      {needs.length === 0 ? (<p className="pd-shopempty">
          Add ingredients to each meal’s notes, one per line. They collect here, ready for your shopping list.
        </p>) : (<ul className="pd-needs">
          {needs.map((n) => (<li key={n.key} className={have.has(n.key) || added.has(n.key) ? "have" : undefined}>
              <button type="button" className="pd-have" aria-pressed={have.has(n.key) || added.has(n.key)} aria-label={`${n.text}: ${added.has(n.key) ? "added to list; include again" : have.has(n.key) ? "have it" : "to buy"}`} onClick={() => {
                    if (added.has(n.key)) {
                        setAdded((s) => {
                            const next = new Set(s);
                            next.delete(n.key);
                            return next;
                        });
                    }
                    else {
                        setHave((s) => {
                            const next = new Set(s);
                            if (next.has(n.key))
                                next.delete(n.key);
                            else
                                next.add(n.key);
                            return next;
                        });
                    }
                }}>
                {(have.has(n.key) || added.has(n.key)) && <WIcon d={CHROME.check}/>}
              </button>
              <span className="pd-need">
                <span>{n.text}</span>
                <small>
                  {added.has(n.key)
                    ? "Added to list"
                    : `for ${n.dishes.length > 2 ? `${n.dishes.slice(0, 2).join(", ")} and ${n.dishes.length - 2} more` : n.dishes.join(" and ")}`}
                </small>
              </span>
            </li>))}
        </ul>)}
      {needs.length > 0 && p.canEdit && !p.lists.length && (<p className="pd-shopempty">To send these, add a Grocery app to this Space first.</p>)}
      {needs.length > 0 && p.canEdit && p.lists.length > 0 && (<div className="pd-send">
          {p.lists.length > 1 && (<span className="ws-select">
              <select aria-label="Send to list" value={listId} onChange={(e) => setChosen(e.target.value)}>
                {p.lists.map((l) => (<option key={l.id} value={l.id}>
                    {l.name}
                  </option>))}
              </select>
              <WIcon d={CHROME.chevron}/>
            </span>)}
          <button type="button" className="pd-sendbtn" disabled={!listId || !toSend.length} aria-busy={sending || undefined} onClick={async () => {
                if (sendLock.current)
                    return;
                sendLock.current = true;
                setSending(true);
                setSent(null);
                const sendingKeys = toSend.map((n) => n.key);
                try {
                    if (await p.sendShopping(listId, toSend.map((n) => n.text))) {
                        setAdded((h) => new Set([...h, ...sendingKeys]));
                        setSent(`Added ${sendingKeys.length} to your list.`);
                    }
                }
                finally {
                    sendLock.current = false;
                    setSending(false);
                }
            }}>
            {`Add ${toSend.length} to ${p.lists.find((l) => l.id === listId)?.name ?? "list"}`}
          </button>
        </div>)}
      {sent && (<p className="pd-shopempty" role="status">
          {sent}
        </p>)}
    </section>);
}
