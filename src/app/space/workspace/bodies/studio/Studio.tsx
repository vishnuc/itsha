"use client";
import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type InputHTMLAttributes, type ReactNode } from "react";
import { EditorNotice } from "../EditorNotice.tsx";
export const SK = {
    undo: "M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11",
    redo: "m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13",
    compare: "M12 3v18M5 5h4v14H5zM15 5h4v14h-4z",
    lock: "M7 11V8a5 5 0 0 1 10 0v3M6 11h12v10H6z",
    upload: "M12 16V4M7 9l5-5 5 5M5 20h14",
    download: "M12 4v11M7 10l5 5 5-5M5 20h14",
    image: "M4 5h16v14H4zM4 16l5-5 4 4 2-2 5 5M15.5 9.5h.01",
    video: "M3 6h12v12H3zM15 10l6-3v10l-6-3",
    audio: "M9 18V6l10-2v12M9 18a3 3 0 1 1-3-3h3M19 16a3 3 0 1 1-3-3h3",
    doc: "M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm7 0v5h5",
    play: "M8 5.5v13a1 1 0 0 0 1.5.86l10.2-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z",
    pause: "M8 5v14M16 5v14",
    stop: "M7 7h10v10H7z",
    reset: "M4 12a8 8 0 1 0 2.34-5.66M4 4v5h5",
    crop: "M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14",
    rotate: "M20 11a8 8 0 1 0-2.34 5.66M20 4v7h-7",
    flipH: "M12 3v18M8 7 3 12l5 5V7ZM16 7l5 5-5 5V7Z",
    flipV: "M3 12h18M7 8l5-5 5 5H7ZM7 16l5 5 5-5H7Z",
    resize: "M4 14v6h6M20 10V4h-6M4 20l7-7M20 4l-7 7",
    adjust: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4",
    filters: "M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12ZM8 13a6 6 0 1 0 0-12 6 6 0 0 0 0 12ZM16 13a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z",
    trim: "M6 4v16M18 4v16M6 8h12M6 16h12",
    sound: "M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14",
    export: "M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6",
    plus: "M12 5v14M5 12h14",
    minus: "M5 12h14",
    close: "M6 6l12 12M18 6 6 18",
    check: "m5 12 5 5 9-10",
    alert: "M12 8v5M12 16.5h.01M10.3 3.9 2.6 17.5A2 2 0 0 0 4.3 20.5h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z",
    info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 8h.01",
    trash: "M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3",
    zoomIn: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 2-4.35-4.35M8 11h6M11 8v6",
    zoomOut: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm9 2-4.35-4.35M8 11h6",
    fit: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
    up: "m6 15 6-6 6 6",
    down: "m6 9 6 6 6-6",
    left: "m15 6-6 6 6 6",
    right: "m9 6 6 6-6 6",
    grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
    brush: "M9 15c-2 0-4 1.5-4 5 2.5 0 5-1 5-4M9 15l9.5-9.5a2.1 2.1 0 0 1 3 3L12 18M9 15l3 3",
    wand: "M15 4V2M15 10V8M11 6h2M17 6h2M4 20 16 8M18.5 12.5 20 14M9.5 3.5 11 5",
    scan: "M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5M7 12h10",
    person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM5 21v-1a7 7 0 0 1 14 0v1",
    text: "M5 6V4h14v2M12 4v16M9 20h6",
    skipBack: "M19 20 9 12l10-8v16ZM5 19V5",
    skipFwd: "m5 4 10 8-10 8V4ZM19 5v14",
} as const;
export function SkIcon({ d }: {
    d: string;
}) {
    return <svg className="stu-i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d={d}/></svg>;
}
export function Btn({ children, icon, tone, wide, ...props }: {
    children: ReactNode;
    icon?: string;
    tone?: "primary" | "ghost" | "danger";
    wide?: boolean;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children">) {
    return <button type="button" {...props} className={`stu-btn${tone ? ` ${tone}` : ""}${wide ? " wide" : ""}${props.className ? ` ${props.className}` : ""}`}>{icon && <SkIcon d={icon}/>}{children}</button>;
}
export function ButtonRow({ children, className = "", grouped = false, align = "start", as: Tag = "div", ...props }: React.HTMLAttributes<HTMLElement> & {
    grouped?: boolean;
    align?: "start" | "end";
    as?: "div" | "span" | "footer";
}) {
    const ref = useRef<HTMLElement>(null);
    useLayoutEffect(() => {
        const row = ref.current;
        if (!row)
            return;
        let raf = 0;
        let cachedCount = 0, cachedWidest = 0, cachedInset = 0, intrinsicsDirty = true, lastWidth = -1;
        const apply = (available: number) => {
            const count = cachedCount, widest = cachedWidest, inset = cachedInset;
            const gaps = 8 * (count - 1);
            const share = (available - gaps) / count;
            const nextCount = String(count);
            const nextBtnW = `${Math.max(0, Math.min(share, Math.max(200, widest)))}px`;
            const nextMin = `${widest * count + gaps + inset}px`;
            const nextIdeal = `${Math.max(200, widest) * count + gaps + inset}px`;
            if (row.style.getPropertyValue("--stu-buttons") !== nextCount)
                row.style.setProperty("--stu-buttons", nextCount);
            if (row.style.getPropertyValue("--stu-btn-w") !== nextBtnW)
                row.style.setProperty("--stu-btn-w", nextBtnW);
            if (row.style.getPropertyValue("--stu-row-min") !== nextMin)
                row.style.setProperty("--stu-row-min", nextMin);
            if (row.style.getPropertyValue("--stu-row-ideal") !== nextIdeal)
                row.style.setProperty("--stu-row-ideal", nextIdeal);
            const stacked = widest > share;
            if (row.hasAttribute("data-stacked") !== stacked)
                row.toggleAttribute("data-stacked", stacked);
        };
        const fit = () => {
            const clientWidth = row.clientWidth;
            if (!intrinsicsDirty && clientWidth === lastWidth)
                return;
            if (intrinsicsDirty) {
                const style = getComputedStyle(row);
                cachedInset = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
                if (clientWidth - cachedInset <= 0)
                    return;
                row.dataset.measuring = "";
                const buttons = Array.from(row.children).filter((child): child is HTMLElement => child instanceof HTMLElement && getComputedStyle(child).display !== "none");
                cachedWidest = Math.max(0, ...buttons.map(button => button.getBoundingClientRect().width));
                cachedCount = Math.max(1, buttons.length);
                delete row.dataset.measuring;
                intrinsicsDirty = false;
            }
            const available = clientWidth - cachedInset;
            if (available <= 0)
                return;
            lastWidth = clientWidth;
            apply(available);
        };
        const schedule = (dirty = false) => {
            if (dirty)
                intrinsicsDirty = true;
            if (!raf)
                raf = requestAnimationFrame(() => { raf = 0; fit(); });
        };
        const onMutate = () => schedule(true);
        const onResize = () => schedule(false);
        fit();
        const resize = new ResizeObserver(onResize);
        resize.observe(row);
        const content = new MutationObserver(onMutate);
        content.observe(row, { childList: true, characterData: true, subtree: true });
        document.fonts.addEventListener("loadingdone", onMutate);
        return () => { cancelAnimationFrame(raf); resize.disconnect(); content.disconnect(); document.fonts.removeEventListener("loadingdone", onMutate); };
    }, [children]);
    return <Tag {...props} ref={(element: HTMLElement | null) => { ref.current = element; }} className={`stu-row-buttons ${className}`} data-grouped={grouped || undefined} data-align={align} data-stacked="">{children}</Tag>;
}
export function IconBtn({ icon, label, pressed, round, ...props }: {
    icon: string;
    label: string;
    pressed?: boolean;
    round?: boolean;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children">) {
    return <button type="button" aria-label={label} title={label} aria-pressed={pressed} {...props} className={`stu-icon${round ? " round" : ""}${props.className ? ` ${props.className}` : ""}`}><SkIcon d={icon}/></button>;
}
export function Section({ title, action, children }: {
    title: string;
    action?: {
        label: string;
        onClick: () => void;
        disabled?: boolean;
    };
    children: ReactNode;
}) {
    return <section className="stu-section"><header><h3>{title}</h3>{action && <button type="button" className="stu-link" disabled={action.disabled} onClick={action.onClick}>{action.label}</button>}</header>{children}</section>;
}
export const Card = ({ children, pad }: {
    children: ReactNode;
    pad?: boolean;
}) => <div className={`stu-card${pad ? " stu-pad" : ""}`}>{children}</div>;
export function Slider({ label, value, min, max, step = 1, onChange, format, origin, reset, disabled, bare, inputProps }: {
    label: string;
    value: number;
    min: number;
    max: number;
    step?: number;
    onChange: (value: number) => void;
    format?: (value: number) => ReactNode;
    origin?: number;
    reset?: number;
    disabled?: boolean;
    bare?: boolean;
    inputProps?: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "min" | "max" | "step" | "value" | "onChange" | "disabled">;
}) {
    const id = useId(), span = max - min || 1;
    const at = (v: number) => Math.min(1, Math.max(0, (v - min) / span));
    const zero = origin ?? (min < 0 && max > 0 ? 0 : min);
    const lo = Math.min(at(zero), at(value)), hi = Math.max(at(zero), at(value));
    const changed = reset !== undefined && Math.abs(value - reset) > step / 2;
    const range = <div className="stu-range" data-bipolar={zero > min && zero < max || undefined} style={{ "--lo": lo, "--hi": hi, "--origin": at(zero) } as CSSProperties}>
    <i className="stu-range-track"/><i className="stu-range-fill"/>
    <input id={id} type="range" min={min} max={max} step={step} value={value} disabled={disabled} aria-label={bare ? label : undefined} {...inputProps} onChange={event => onChange(Number(event.currentTarget.value))}/>
  </div>;
    if (bare)
        return <div className="stu-slider bare" data-disabled={disabled || undefined}>{range}</div>;
    return <div className="stu-slider" data-changed={changed || undefined} data-disabled={disabled || undefined}>
    <div className="stu-slider-head"><label htmlFor={id}>{label}</label><output htmlFor={id}>{format ? format(value) : value}</output>
      {reset !== undefined && <button type="button" className="stu-slider-reset" aria-label={`Reset ${label.toLowerCase()}`} title="Reset" disabled={!changed || disabled} onClick={() => onChange(reset)}><SkIcon d={SK.reset}/></button>}
    </div>{range}
  </div>;
}
export const signed = (value: number, digits = 0) => value > 0 ? `+${value.toFixed(digits)}` : value < 0 ? `−${Math.abs(value).toFixed(digits)}` : (0).toFixed(digits);
export function Progress({ value, label }: {
    value?: number;
    label: string;
}) {
    const known = value !== undefined && Number.isFinite(value);
    return <div className="stu-progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={known ? Math.round(value * 100) : undefined} data-indeterminate={known ? undefined : ""}><i style={known ? { "--p": Math.min(1, Math.max(0, value)) } as CSSProperties : undefined}/></div>;
}
export function DropZone({ icon, title, line, action, formats, hint, local = true, onFiles, children }: {
    icon: string;
    title: string;
    line?: ReactNode;
    action?: {
        label: string;
        onClick: () => void;
        disabled?: boolean;
    };
    formats?: readonly string[];
    hint?: ReactNode;
    local?: boolean;
    onFiles?: (files: File[]) => void;
    children?: ReactNode;
}) {
    const [over, setOver] = useState(false);
    const files = (event: React.DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes("Files");
    return <div className="stu-drop" data-over={over || undefined} onDragEnter={event => {
            if (files(event))
                setOver(true);
        }} onDragOver={event => {
            if (!files(event))
                return;
            setOver(true);
            if (onFiles) {
                event.preventDefault();
                event.dataTransfer.dropEffect = "copy";
            }
        }} onDragLeave={event => {
            if (!event.currentTarget.contains(event.relatedTarget as Node))
                setOver(false);
        }} onDrop={event => {
            setOver(false);
            if (!onFiles || !files(event))
                return;
            event.preventDefault();
            event.stopPropagation();
            onFiles(Array.from(event.dataTransfer.files));
        }}>
    <div className="stu-drop-card">
      <span className="stu-drop-icon"><SkIcon d={icon}/></span>
      <h3>{title}</h3>{line && <p>{line}</p>}
      {action && <Btn tone="primary" icon={SK.upload} disabled={action.disabled} onClick={action.onClick}>{action.label}</Btn>}
      {hint && <span className="stu-drop-hint">{hint}</span>}
      {children}
      {!!formats?.length && <div className="stu-chips" aria-label="Formats">{formats.map(f => <span key={f} className="stu-chip">{f}</span>)}</div>}
      {local && <span className="stu-private"><SkIcon d={SK.lock}/>Stays on this device</span>}
    </div>
  </div>;
}
export type StatusTone = "idle" | "busy" | "done" | "error";
export function FileRow({ name, thumb, kind = "doc", ext, meta, status, progress, actions }: {
    name: string;
    thumb?: ReactNode;
    kind?: "image" | "video" | "audio" | "doc";
    ext?: string;
    meta?: ReactNode;
    status?: {
        tone: StatusTone;
        label: ReactNode;
    };
    progress?: number | null;
    actions?: ReactNode;
}) {
    return <div className="stu-file" data-tone={status?.tone}>
    <span className="stu-file-thumb">{thumb ?? <><SkIcon d={SK[kind]}/>{ext && <b>{ext.replace(/^\./, "").slice(0, 5)}</b>}</>}</span>
    <div className="stu-file-body"><span className="stu-file-name" title={name}>{name}</span>
      {(meta || status) && <span className="stu-file-meta">{status && <span className="stu-status" data-tone={status.tone}>{status.label}</span>}{meta}</span>}
      {progress !== undefined && progress !== null && <Progress value={progress < 0 ? undefined : progress} label={`${name} progress`}/>}
    </div>
    {actions && <div className="stu-file-actions">{actions}</div>}
  </div>;
}
export function FormatTiles<T extends string>({ label, value, options, onChange, disabled }: {
    label: string;
    value: T;
    options: readonly {
        value: T;
        label: string;
        hint?: string;
        disabled?: boolean;
    }[];
    onChange: (value: T) => void;
    disabled?: boolean;
}) {
    return <div className="stu-formats" role="radiogroup" aria-label={label}>{options.map(o => <button key={o.value} type="button" role="radio" className="stu-format" aria-checked={o.value === value} disabled={disabled || o.disabled} onClick={() => onChange(o.value)}>
      <b>{o.label}</b>{o.hint && <small>{o.hint}</small>}
    </button>)}</div>;
}
export function Modes<T extends string>({ label, value, options, onChange, disabled }: {
    label: string;
    value: T;
    options: readonly {
        value: T;
        label: string;
        icon: string;
    }[];
    onChange: (value: T) => void;
    disabled?: boolean;
}) {
    return <div className="stu-modes" role="radiogroup" aria-label={label}>{options.map(o => <button key={o.value} type="button" role="radio" className="stu-mode" aria-checked={o.value === value} disabled={disabled} onClick={() => onChange(o.value)}><SkIcon d={o.icon}/>{o.label}</button>)}</div>;
}
export const SWATCHES = ["#ffffff", "#f5f1e8", "#111827", "#1f3a5f", "#2f6f5e", "#b4532a", "#8b5cf6", "#e11d48"] as const;
export function ColorRow({ label, value, onChange, swatches = SWATCHES, names, disabled, hex: showHex = true }: {
    label: string;
    value: string;
    onChange: (hex: string) => void;
    swatches?: readonly string[];
    names?: readonly string[];
    disabled?: boolean;
    hex?: boolean;
}) {
    const hex = value.toLowerCase(), custom = !swatches.some(s => s.toLowerCase() === hex);
    return <div className="stu-color"><span>{label}</span>
    <div className="stu-swatches" role="radiogroup" aria-label={label}>
      {swatches.map((s, i) => <button key={s} type="button" role="radio" className="stu-swatch" aria-checked={s.toLowerCase() === hex} aria-label={names?.[i] ?? s} title={names?.[i] ?? s} disabled={disabled} style={{ background: s }} onClick={() => onChange(s)}/>)}
      <label className="stu-swatch custom" data-on={custom || undefined} title="Custom color" style={custom ? { background: value } : undefined}>
        {!custom && <SkIcon d={SK.plus}/>}<input type="color" aria-label={`Custom ${label.toLowerCase()}`} value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"} disabled={disabled} onChange={e => onChange(e.currentTarget.value)}/>
      </label>
    </div>
    {showHex && <span className="stu-hex" aria-hidden="true">{value}</span>}
  </div>;
}
export function UploadRow({ label, src, hint, accept, onFile, onRemove, disabled }: {
    label: string;
    src?: string;
    hint?: ReactNode;
    accept: string;
    onFile: (file: File) => void;
    onRemove?: () => void;
    disabled?: boolean;
}) {
    const id = useId();
    return <div className="stu-upload">
    <span className="stu-upload-thumb">{src ? <img src={src} alt=""/> : <SkIcon d={SK.image}/>}</span>
    <span className="stu-upload-body"><span>{label}</span>{hint && <small>{hint}</small>}</span>
    {src && onRemove && <IconBtn icon={SK.trash} label={`Remove ${label.toLowerCase()}`} disabled={disabled} onClick={onRemove}/>}
    <label htmlFor={id} className="stu-btn" aria-disabled={disabled || undefined}><SkIcon d={SK.upload}/>{src ? "Replace" : "Upload"}</label>
    <input id={id} type="file" accept={accept} disabled={disabled} onChange={e => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (file)
                onFile(file);
        }}/>
  </div>;
}
export function Notice({ tone = "info", children, onDismiss }: {
    tone?: "info" | "done" | "error";
    children: ReactNode;
    onDismiss?: () => void;
}) {
    const notice = <div className="stu-notice" data-tone={tone} role={tone === "error" ? "alert" : "status"}>
    <SkIcon d={tone === "error" ? SK.alert : tone === "done" ? SK.check : SK.info}/><span>{children}</span>
    {onDismiss && <IconBtn icon={SK.close} label="Dismiss" onClick={onDismiss}/>}
  </div>;
    return tone === "error" ? notice : <EditorNotice>{notice}</EditorNotice>;
}
export function clock(seconds: number, cents = true): string {
    const s = Math.max(0, Number.isFinite(seconds) ? seconds : 0), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), r = s % 60;
    const sec = cents ? r.toFixed(2).padStart(5, "0") : Math.floor(r).toString().padStart(2, "0");
    return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}
export function bytes(n: number): string {
    if (!Number.isFinite(n) || n < 0)
        return "";
    if (n < 1024)
        return `${n} B`;
    const units = ["KB", "MB", "GB"];
    let v = n / 1024, i = 0;
    while (v >= 1024 && i < units.length - 1) {
        v /= 1024;
        i++;
    }
    return `${v >= 100 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
}
