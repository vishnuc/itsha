'use client';
import { useId, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { faceOf } from "../tracker-format.ts";
import { hueHex } from "../tool-palette.ts";
import "./tracker-kit.css";
export function useScrub(n: number) {
    const [sel, setSel] = useState<number | null>(null);
    const [pinned, setPinned] = useState(false);
    const at = (e: PointerEvent<HTMLElement>) => {
        const r = e.currentTarget.getBoundingClientRect();
        return r.width ? Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n))) : null;
    };
    const shown = sel !== null && sel < n ? sel : null;
    return {
        sel: shown,
        clear: () => { setSel(null); setPinned(false); },
        bind: {
            tabIndex: 0,
            onPointerMove: (e: PointerEvent<HTMLElement>) => {
                if (e.pointerType === 'mouse' && !pinned)
                    setSel(at(e));
            },
            onPointerLeave: () => {
                if (!pinned)
                    setSel(null);
            },
            onPointerUp: (e: PointerEvent<HTMLElement>) => {
                const i = at(e);
                if (pinned && i === shown) {
                    setPinned(false);
                    setSel(null);
                }
                else {
                    setPinned(true);
                    setSel(i);
                }
            },
            onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
                if (e.key === 'Escape') {
                    setSel(null);
                    setPinned(false);
                    return;
                }
                const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'End' ? n : e.key === 'Home' ? -n : 0;
                if (!step || !n)
                    return;
                e.preventDefault();
                setPinned(true);
                setSel((s) => Math.max(0, Math.min(n - 1, (s ?? (step > 0 ? -1 : n)) + step)));
            },
            onBlur: () => {
                if (pinned) {
                    setPinned(false);
                    setSel(null);
                }
            },
        },
    };
}
export type Scrub = ReturnType<typeof useScrub>;
export function Val({ text, className }: {
    text: string;
    className?: string;
}) {
    if (!/\d/.test(text))
        return <span className={`tkk-val${className ? ` ${className}` : ''}`}>{text}</span>;
    const parts = text.match(/[+\-−±₹$€£¥]*\d[\d,.:]*|[^\d+\-−±₹$€£¥]+|./g) ?? [text];
    return <span className={`tkk-val${className ? ` ${className}` : ''}`}>
    {parts.map((p, i) => /\d/.test(p) || !p.trim() ? p : <small key={i}>{p}</small>)}
  </span>;
}
export function Card({ title, action, children, className, flush, style }: {
    title?: ReactNode;
    action?: ReactNode;
    children: ReactNode;
    className?: string;
    flush?: boolean;
    style?: CSSProperties;
}) {
    return <section className={`tkk-card${flush ? ' flush' : ''}${className ? ` ${className}` : ''}`} style={style}>
    {(title || action) && <header className="tkk-cardhead">{title && <h3>{title}</h3>}{action}</header>}
    {children}
  </section>;
}
export function Seg<T extends string>({ value, options, onChange, label }: {
    value: T;
    options: readonly {
        id: T;
        name: string;
    }[];
    onChange: (v: T) => void;
    label: string;
}) {
    return <div className="tkk-seg" role="radiogroup" aria-label={label}>
    {options.map((o) => <button key={o.id} type="button" role="radio" data-view-control aria-checked={o.id === value} className={o.id === value ? 'on' : undefined} onClick={() => onChange(o.id)}>{o.name}</button>)}
  </div>;
}
export function Headline({ value, unit, caption, chip, tone }: {
    value: ReactNode;
    unit?: ReactNode;
    caption: ReactNode;
    chip?: ReactNode;
    tone?: 'good' | 'bad' | 'warn';
}) {
    return <div className="tkk-head" aria-live="polite">
    <div className="tkk-headnum" data-tone={tone}><b>{typeof value === 'string' ? <Val text={value}/> : value}</b>{unit && <span>{unit}</span>}{chip}</div>
    <p>{caption}</p>
  </div>;
}
export function Delta({ text, dir, good }: {
    text: string;
    dir: 'up' | 'down' | 'flat';
    good?: 'up' | 'down';
}) {
    const tone = dir === 'flat' || !good ? 'flat' : dir === good ? 'good' : 'bad';
    return <em className="tkk-delta" data-tone={tone}><span aria-hidden="true">{dir === 'up' ? '↑' : dir === 'down' ? '↓' : '→'}</span>{text}</em>;
}
export function Tile({ label, value, sub }: {
    label: string;
    value: ReactNode;
    sub?: ReactNode;
}) {
    return <div className="tkk-tile">
    <small>{label}</small>
    <b>{typeof value === 'string' ? <Val text={value}/> : value}</b>
    {sub && <span className="tkk-tilesub">{sub}</span>}
  </div>;
}
export type Bar = {
    key: string;
    value: number | null;
    stack?: {
        hue: string;
        value: number;
    }[];
    tone?: 'met' | 'over' | 'muted';
};
type Axis = {
    max: number;
    fmt: (v: number) => string;
    goal?: number | null;
    goalLabel?: string;
    min?: number;
    render?: (v: number) => ReactNode;
};
function Grid({ max, min = 0, fmt, goal, goalLabel, render }: Axis) {
    const ticks = [min, min + (max - min) / 2, max];
    const y = (v: number) => ((v - min) / (max - min || 1)) * 100;
    return <>
    <div className="tkk-grid" aria-hidden="true">{ticks.map((t, i) => <i key={i} style={{ bottom: `${y(t)}%` }}><span>{render ? render(t) : fmt(t)}</span></i>)}</div>
    {goal !== null && goal !== undefined && goal >= min && goal <= max && <div className="tkk-goal" aria-hidden="true" style={{ bottom: `${y(goal)}%` }}><span>{goalLabel ?? fmt(goal)}</span></div>}
  </>;
}
export function BarChart({ bars, labels, axis, scrub, today, label }: {
    bars: Bar[];
    labels: (string | null)[];
    axis: Axis;
    scrub: Scrub;
    today?: number;
    label: string;
}) {
    const h = (v: number | null) => (v === null || axis.max <= 0 ? 0 : Math.max(0, Math.min(100, (v / axis.max) * 100)));
    const picked = scrub.sel;
    return <div className="tkk-chart">
    <div className="tkk-plot" role="slider" aria-label={label} aria-valuemin={0} aria-valuemax={Math.max(0, bars.length - 1)} aria-valuenow={picked ?? bars.length - 1} {...scrub.bind}>
      <Grid {...axis}/>
      <div className={`tkk-bars${picked !== null ? ' picking' : ''}`} data-n={bars.length > 40 ? 'many' : bars.length > 14 ? 'some' : 'few'}>
        {bars.map((b, i) => <span key={b.key} className={`tkk-col${i === picked ? ' sel' : ''}${i === today ? ' today' : ''}`} data-tone={b.tone}>
          {b.stack?.length
                ? <span className="tkk-stack" style={{ height: `${h(b.value)}%` }}>{b.stack.map((s, j) => <i key={j} style={{ flexGrow: s.value, background: s.hue }}/>)}</span>
                : <i style={{ height: `${h(b.value)}%` }}/>}
        </span>)}
      </div>
    </div>
    <Xaxis labels={labels} today={today} picked={picked}/>
  </div>;
}
function Xaxis({ labels, today, picked }: {
    labels: (string | null)[];
    today?: number;
    picked: number | null;
}) {
    return <div className="tkk-x" aria-hidden="true">{labels.map((l, i) => <span key={i} className={`${i === today ? 'today' : ''}${i === picked ? ' sel' : ''}`}>{l ?? ''}</span>)}</div>;
}
export function LineChart({ points, trend, guide, labels, axis, scrub, label, area = true, dots = true, dotHue }: {
    points: (number | null)[];
    trend?: (number | null)[];
    labels: (string | null)[];
    axis: Axis & {
        min: number;
    };
    scrub: Scrub;
    label: string;
    area?: boolean;
    guide?: (number | null)[];
    dots?: boolean;
    dotHue?: (v: number) => string | null;
}) {
    const n = points.length, gid = useId();
    const x = (i: number) => (n <= 1 ? 50 : ((i + 0.5) / n) * 100);
    const y = (v: number) => 100 - ((v - axis.min) / (axis.max - axis.min || 1)) * 100;
    const path = (vs: (number | null)[]) => vs.map((v, i) => (v === null ? null : [x(i), y(v)] as const))
        .filter((pt): pt is readonly [
        number,
        number
    ] => !!pt).map(([px, py], j) => `${j ? 'L' : 'M'}${px.toFixed(2)},${py.toFixed(2)}`).join(' ');
    const real = points.map((v, i) => (v === null ? null : { i, v })).filter((p): p is {
        i: number;
        v: number;
    } => !!p);
    const main = trend ?? points;
    const line = path(main);
    const drawn = main.map((v, i) => (v === null ? null : i)).filter((i): i is number => i !== null);
    const first = drawn[0], lastAt = drawn.at(-1);
    const fill = area && first !== undefined && lastAt !== undefined ? `${line} L${x(lastAt).toFixed(2)},100 L${x(first).toFixed(2)},100 Z` : '';
    const last = real.at(-1);
    const picked = scrub.sel;
    const pickedPoint = picked !== null ? points[picked] : null;
    return <div className="tkk-chart">
    <div className="tkk-plot" role="slider" aria-label={label} aria-valuemin={0} aria-valuemax={Math.max(0, n - 1)} aria-valuenow={picked ?? n - 1} {...scrub.bind}>
      <Grid {...axis}/>
      <svg className="tkk-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id={gid} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--tk-accent)" stopOpacity=".28"/><stop offset="1" stopColor="var(--tk-accent)" stopOpacity="0"/></linearGradient></defs>
        {fill && <path d={fill} fill={`url(#${gid})`}/>}
        {guide && <path d={path(guide)} className="tkk-guide" vectorEffect="non-scaling-stroke"/>}
        <path d={line} className={trend ? 'tkk-trend' : 'tkk-main'} vectorEffect="non-scaling-stroke"/>
      </svg>
      {dots && n <= 62 && real.map((p) => {
            const hue = dotHue?.(p.v);
            return <i key={p.i} className={`tkk-dot${trend ? ' raw' : ''}${hue ? ' hued' : ''}${p.i === picked ? ' sel' : ''}`} style={{ left: `${x(p.i)}%`, bottom: `${100 - y(p.v)}%`, ...(hue ? { ['--tkk-dot' as string]: hue } : {}) } as CSSProperties}/>;
        })}
      {picked !== null && <span className="tkk-rule" style={{ left: `${x(picked)}%` }} aria-hidden="true">{pickedPoint !== null && <i style={{ bottom: `${100 - y(pickedPoint)}%` }}/>}</span>}
      {last && (n > 62 || !dots) && <i className="tkk-dot last" style={{ left: `${x(last.i)}%`, bottom: `${100 - y(last.v)}%` }}/>}
    </div>
    <Xaxis labels={labels} picked={picked}/>
  </div>;
}
export function Donut({ parts, center, size = 148, thick = 16 }: {
    parts: {
        key: string;
        value: number;
        hue: string;
    }[];
    center?: ReactNode;
    size?: number;
    thick?: number;
}) {
    const total = parts.reduce((n, p) => n + Math.max(0, p.value), 0) || 1;
    const R = 50 - thick / 2, C = 2 * Math.PI * R, gap = parts.length > 1 ? 1.4 : 0;
    const lens = parts.map((p) => (Math.max(0, p.value) / total) * C);
    const starts = lens.map((_, i) => lens.slice(0, i).reduce((a, b) => a + b, 0));
    return <div className="tkk-donut" style={{ width: size, height: size }}>
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r={R} className="tkk-donut-bg" style={{ strokeWidth: thick }}/>
      {parts.map((p, i) => {
            const seg = Math.max(0, lens[i] - gap);
            return <circle key={p.key} cx="50" cy="50" r={R} fill="none" stroke={p.hue} strokeWidth={thick} strokeDasharray={`${seg.toFixed(2)} ${(C - seg).toFixed(2)}`} strokeDashoffset={(-starts[i]).toFixed(2)} transform="rotate(-90 50 50)"/>;
        })}
    </svg>
    {center && <div className="tkk-donut-mid">{center}</div>}
  </div>;
}
export function Legend({ rows, track }: {
    rows: {
        key: string;
        label: ReactNode;
        value: ReactNode;
        share?: number;
        pct?: boolean;
        hue: string;
        icon?: ReactNode;
    }[];
    track?: boolean;
}) {
    return <ul className={`tkk-legend${track ? ' track' : ''}`}>{rows.map((r) => <li key={r.key} style={{ ['--tkk-hue' as string]: r.hue } as CSSProperties}>
    {r.icon ? <span className="tkk-legend-ic" aria-hidden="true">{r.icon}</span> : <i aria-hidden="true"/>}
    <span className="tkk-legend-name">{r.label}</span>
    <b>{r.value}</b>
    {r.share !== undefined && r.pct !== false && <small>{Math.round(r.share * 100)}%</small>}
    {r.share !== undefined && <u aria-hidden="true" style={{ width: `${track ? r.share * 100 : Math.max(2, r.share * 100)}%` }}/>}
  </li>)}</ul>;
}
export function WeekBars({ values, fmt, labels, best = 'high', render }: {
    values: (number | null)[];
    fmt: (v: number) => string;
    labels: string[];
    best?: 'high' | 'low';
    render?: (v: number) => ReactNode;
}) {
    const real = values.filter((v): v is number => v !== null);
    const max = Math.max(...real, 0) || 1;
    const top = real.length ? (best === 'high' ? Math.max(...real) : Math.min(...real)) : null;
    return <div className="tkk-week">
    {values.map((v, i) => <div key={i} className={v !== null && v === top ? 'top' : undefined}>
      <span className="tkk-weekval">{v === null ? '–' : render ? render(v) : fmt(v)}</span>
      <span className="tkk-weekbar"><i style={{ height: `${v === null || v <= 0 ? 0 : Math.max(4, (v / max) * 100)}%` }}/></span>
      <small>{labels[i]}</small>
    </div>)}
  </div>;
}
export function HourStrip({ hours }: {
    hours: number[];
}) {
    const max = Math.max(...hours, 0) || 1, peak = hours.indexOf(max);
    const fmt = (h: number) => new Date(2024, 0, 1, h).toLocaleTimeString([], { hour: 'numeric' });
    return <div className="tkk-hours">
    <div className="tkk-hourcells">{hours.map((c, h) => <span key={h} title={`${fmt(h)} · ${c}`} className={c && h === peak ? 'top' : undefined}>
      <i style={{ height: `${c ? Math.max(6, (c / max) * 100) : 0}%` }}/></span>)}</div>
    <div className="tkk-hourlabels" aria-hidden="true"><span>{fmt(0)}</span><span>{fmt(6)}</span><span>{fmt(12)}</span><span>{fmt(18)}</span><span>{fmt(23)}</span></div>
  </div>;
}
export function Ring({ pct, size = 88, thick = 10, children, hue }: {
    pct: number;
    size?: number;
    thick?: number;
    children?: ReactNode;
    hue?: string;
}) {
    const R = 50 - thick / 2, C = 2 * Math.PI * R, f = Math.max(0, Math.min(1, pct));
    return <div className="tkk-ring" style={{ width: size, height: size, ...(hue ? { ['--tkk-hue' as string]: hue } : {}) } as CSSProperties}>
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r={R} className="tkk-ring-bg" style={{ strokeWidth: thick }}/>
      <circle cx="50" cy="50" r={R} className="tkk-ring-fg" style={{ strokeWidth: thick }} strokeDasharray={`${(C * f).toFixed(2)} ${C.toFixed(2)}`} transform="rotate(-90 50 50)"/>
    </svg>
    {children && <div className="tkk-ring-mid">{children}</div>}
  </div>;
}
export function Spark({ values, area = true }: {
    values: (number | null)[];
    area?: boolean;
}) {
    const gid = useId();
    const pts = values.map((v, i) => (v === null ? null : { i, v })).filter((p): p is {
        i: number;
        v: number;
    } => !!p);
    if (pts.length < 2)
        return <div className="tkk-spark empty" aria-hidden="true"/>;
    const lo = Math.min(...pts.map((p) => p.v)), hi = Math.max(...pts.map((p) => p.v)), n = values.length;
    const x = (i: number) => (i / Math.max(1, n - 1)) * 100, y = (v: number) => 90 - ((v - lo) / (hi - lo || 1)) * 80;
    const d = pts.map((p, j) => `${j ? 'L' : 'M'}${x(p.i).toFixed(2)},${y(p.v).toFixed(2)}`).join(' ');
    const last = pts[pts.length - 1];
    return <div className="tkk-spark" aria-hidden="true">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none">
      <defs><linearGradient id={gid} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--tkk-hue, var(--tk-accent))" stopOpacity=".25"/><stop offset="1" stopColor="var(--tkk-hue, var(--tk-accent))" stopOpacity="0"/></linearGradient></defs>
      {area && <path d={`${d} L${x(last.i).toFixed(2)},100 L${x(pts[0].i).toFixed(2)},100 Z`} fill={`url(#${gid})`}/>}
      <path d={d} className="tkk-sparkline" vectorEffect="non-scaling-stroke"/>
    </svg>
    <i style={{ left: `${x(last.i)}%`, top: `${y(last.v)}%` }}/>
  </div>;
}
const MOUTH: Record<number, string> = { 1: 'M13 29 Q20 21.5 27 29', 2: 'M14 28 Q20 24.5 26 28', 3: 'M14 26.5 H26', 4: 'M13 24 Q20 30.5 27 24', 5: 'M12 23 Q20 34 28 23 Z' };
export function MoodFace({ n, className, title }: {
    n: number;
    className?: string;
    title?: string;
}) {
    const f = faceOf(n);
    if (!f)
        return null;
    return <svg className={`tkk-face${className ? ` ${className}` : ''}`} viewBox="0 0 40 40" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} style={{ ['--tkk-face' as string]: hueHex(f.hue) ?? 'var(--tk-accent)' } as CSSProperties}>
    <circle cx="20" cy="20" r="20" className="tkk-face-disc"/>
    {f.n === 1 && <path d="M10 13.8 L15.5 11.2 M30 13.8 L24.5 11.2" className="tkk-face-line thin"/>}
    <circle cx="14" cy="17" r="2.5" className="tkk-face-eye"/><circle cx="26" cy="17" r="2.5" className="tkk-face-eye"/>
    <path d={MOUTH[f.n]} className={f.n === 5 ? 'tkk-face-line open' : 'tkk-face-line'}/>
  </svg>;
}
export type Cell = {
    fill?: string | null;
    level?: number;
    mark?: ReactNode;
    dots?: string[];
    title?: string;
};
export function MonthGrid({ month, cell, today, inRange, weekdays }: {
    month: string;
    cell: (key: string) => Cell;
    today: string;
    inRange: (key: string) => boolean;
    weekdays: string[];
}) {
    const first = new Date(`${month}-01T12:00:00`), lead = (first.getDay() + 6) % 7;
    const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const keys = Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`);
    return <div className="tkk-month">
    <h4>{first.toLocaleDateString([], { month: 'long', ...(first.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) })}</h4>
    <div className="tkk-monthgrid">
      {weekdays.map((w, i) => <small key={`w${i}`}>{w}</small>)}
      {Array.from({ length: lead }, (_, i) => <span key={`b${i}`}/>)}
      {keys.map((k) => {
            const future = k > today, c = future || !inRange(k) ? null : cell(k);
            return <span key={k} className={`tkk-day${k === today ? ' today' : ''}${future ? ' future' : ''}${c ? '' : ' out'}`} title={c?.title} style={c?.fill ? ({ ['--tkk-fill' as string]: c.fill } as CSSProperties) : undefined} data-l={c?.level}>
          {c?.mark ?? <b>{Number(k.slice(8))}</b>}
          {!!c?.dots?.length && <span className="tkk-dots">{c.dots.slice(0, 4).map((d, i) => <i key={i} style={{ background: d }}/>)}</span>}
        </span>;
        })}
    </div>
  </div>;
}
export function WeeksGrid({ from, today, cell, weekdays }: {
    from: string;
    today: string;
    cell: (key: string) => Cell;
    weekdays: string[];
}) {
    const start = new Date(`${from}T12:00:00`);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    const end = new Date(`${today}T12:00:00`);
    end.setDate(end.getDate() + (6 - ((end.getDay() + 6) % 7)));
    const keys: string[] = [];
    for (let d = start; d <= end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 12))
        keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    return <div className="tkk-weeks">
    {weekdays.map((w, i) => <small key={`w${i}`}>{w}</small>)}
    {keys.map((k) => {
            const future = k > today, c = future || k < from ? null : cell(k);
            const first = k.endsWith('-01');
            return <span key={k} className={`tkk-day${k === today ? ' today' : ''}${future ? ' future' : ''}${c ? '' : ' out'}`} title={c?.title} style={c?.fill ? ({ ['--tkk-fill' as string]: c.fill } as CSSProperties) : undefined} data-l={c?.level}>
        {c?.mark ?? (first ? <b className="tkk-mon">{new Date(`${k}T12:00:00`).toLocaleDateString([], { month: 'short' })}</b> : <b>{Number(k.slice(8))}</b>)}
        {!!c?.dots?.length && <span className="tkk-dots">{c.dots.slice(0, 4).map((d, i) => <i key={i} style={{ background: d }}/>)}</span>}
      </span>;
        })}
  </div>;
}
export function DotGrid({ days, level, hue, today }: {
    days: string[];
    level: (key: string) => number | null;
    hue: string;
    today: string;
}) {
    if (!days.length)
        return null;
    const row = days.length <= 35;
    const lead = row ? 0 : (new Date(`${days[0]}T12:00:00`).getDay() + 6) % 7;
    const cells = [...Array.from({ length: lead }, () => null), ...days];
    const weeks = Math.ceil(cells.length / 7);
    return <div className={`tkk-dotgrid${row ? ' row' : ''}`} style={{ ['--tkk-hue' as string]: hue, ...(row ? {} : { gridTemplateColumns: `repeat(${weeks}, minmax(0, 13px))` }) } as CSSProperties}>
    {cells.map((k, i) => {
            if (!k)
                return <i key={`b${i}`} className="blank"/>;
            const l = level(k);
            return <i key={k} title={k} className={`${k === today ? 'today' : ''}${k > today ? ' future' : ''}`} style={l ? { opacity: 0.25 + 0.75 * l } : undefined} data-on={l ? '' : undefined}/>;
        })}
  </div>;
}
