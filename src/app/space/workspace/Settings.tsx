"use client";
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { LoaderRing } from "./PanelLoader.tsx";
import { WIcon } from "./WIcon.tsx";
import { scheduleCoverage, cancelCoverage } from "./wallpaper-cover.ts";
import { DeferredBlock, prepareDeferredTiles, useDeferredMount } from "./deferred-drawer-content.tsx";
import { useSurfacePresentation, whenPresented } from "./presentation.tsx";
import { Slider } from "./bodies/studio/Studio.tsx";
import { MobileBreakpointSettings, type MobileBreakpointSettingsProps } from "./MobileBreakpointSettings.tsx";
import { CHROME } from "./icons.ts";
import { SHIPPED_THEMES, DEFAULT_WALL_IMAGES, FONTS, HERO_PRESETS, OPACITY_MAX, LIVE_WALLPAPERS, OPACITY_MIN, RADIUS_MAX, RADIUS_MIN, FONT_SIZE_MIN, FONT_SIZE_MAX, THEMES_MAX, THEME_PRESETS, WEIGHTS, hasRoles, type RoleKey, type ThemeFace, type ThemeSpec, type SpaceFont, type SpaceRoles, type SpaceWeight, type Wallpaper } from "./persist.ts";
import { type SpaceTheme } from "./theme.ts";
import { thumbOf, wallPhoto } from "./assets.ts";
import { usePhotoDownload, warmPhoto } from "./useWallpaperReady.ts";
import { PhotoLoader, WallpaperDownloadStatus } from "./WallpaperDownloadStatus.tsx";
import { canonicalWallImage, defaultWallImage, drawnWeight } from "./appearance-state.ts";
import { appearanceLayoutStyle } from "./appearance-style.ts";
import { releaseAppearanceSheet, syncAppearanceSheet } from "./color-engine.ts";
import { glassBackdrop as glassBackdropOf, glassStep } from "./glass-step.ts";
import { useFieldErrors } from "./field-errors.tsx";
import { focusOnOpen, keepKeyboard } from "./phone-viewport.ts";
import { handoffFocus } from "./focus-handoff.ts";
import { hasNestedOverlay } from "./panel-popover.ts";
import { RowMenu } from "./bodies/RowMenu.tsx";
import { PICKER_WALLPAPERS, WALL_NAMES, isSceneWall } from "./appearance-state.ts";
import { FOCUS_GENRES, soundStation, stationSoundId } from "./audio/focus-music/genres.ts";
import { cancelSoundDownload, stopSoundDownload, loadStationEngine, pauseStation, useSoundDownload, useStation } from "./audio/focus-music/focus-station.ts";
import { SoundDownloadRing, SoundDownloadStatus, soundBusy } from "./audio/focus-music/SoundDownloadStatus.tsx";
const faceDot = (f: ThemeFace, l: string) => f.roles.board ?? `oklch(from ${f.hero ?? "#6d3ee0"} ${l} 0.055 h)`;
const themeDot = (t: ThemeSpec) => `linear-gradient(90deg, ${faceDot(t.light, "0.9")} 50%, ${faceDot(t.dark, "0.25")} 50%)`;
const fmtSize = (n: number) => n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
export type SettingsProps = {
    layoutBreakpoint?: MobileBreakpointSettingsProps;
    theme: SpaceTheme;
    themeChoice: SpaceTheme | null;
    onTheme: (t: SpaceTheme | null) => void;
    wall: Wallpaper;
    onWall: (w: Wallpaper) => void;
    wallImages: {
        id: string;
        url: string;
        name: string;
        size: number;
    }[];
    wallImage: string | null;
    wallError: string;
    onPickImage: (id: string) => void;
    onUploadImage: (f: File) => void;
    onRemoveImage: (id: string) => void;
    sounds: {
        id: string;
        url: string;
        name: string;
        size: number;
    }[];
    sound: string | null;
    soundError: string;
    onPickSound: (id: string | null) => void;
    onUploadSound: (f: File) => void;
    onRemoveSound: (id: string) => void;
    opacity: number;
    onOpacity: (n: number) => void;
    themeId: string;
    onPreset: (id: string) => void;
    savedThemes: ThemeSpec[];
    onSaveTheme: (name: string) => void;
    onRemoveTheme: (i: number) => void;
    onApplyTheme: (t: ThemeSpec) => void;
    themeName?: string | null;
    hero: string | null;
    hero2: string | null;
    roles: SpaceRoles;
    onRole: (k: RoleKey, v: string | null) => void;
    radius: number;
    onRadius: (n: number) => void;
    font: SpaceFont;
    onFont: (f: SpaceFont) => void;
    fontSize: number;
    onFontSize: (value: number) => void;
    weight: SpaceWeight;
    onWeight: (w: SpaceWeight) => void;
};
const WEIGHT_NAMES: Record<SpaceWeight, string> = { 300: "Light", 400: "Regular", 500: "Medium", 600: "Bold" };
const FONT_NAMES: Record<SpaceFont, string> = {
    default: "Default", system: "System", serif: "Serif", mono: "Mono",
    inter: "Inter", manrope: "Manrope", jakarta: "Plus Jakarta Sans", figtree: "Figtree",
    rubik: "Rubik", outfit: "Outfit", nunito: "Nunito", quicksand: "Quicksand",
    sourceserif: "Source Serif 4", jetbrains: "JetBrains Mono", kalam: "Kalam",
};
const PLAY_GLYPH = "M8 5.5v13l11-6.5z";
const PAUSE_GLYPH = "M8 5v14M16 5v14";
const WEBFONTS: Partial<Record<SpaceFont, string>> = {
    inter: "Inter", manrope: "Manrope", jakarta: "Plus Jakarta Sans", figtree: "Figtree",
    rubik: "Rubik", outfit: "Outfit", nunito: "Nunito", quicksand: "Quicksand",
    sourceserif: "Source Serif 4", jetbrains: "JetBrains Mono", kalam: "Kalam",
};
let hexProbe: CanvasRenderingContext2D | null | undefined;
function cssToHex(css: string): string | null {
    try {
        if (hexProbe === undefined) {
            const c = document.createElement("canvas");
            c.width = 1;
            c.height = 1;
            hexProbe = c.getContext("2d", { willReadFrequently: true });
        }
        if (!hexProbe || !css)
            return null;
        hexProbe.clearRect(0, 0, 1, 1);
        hexProbe.fillStyle = css;
        hexProbe.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = hexProbe.getImageData(0, 0, 1, 1).data;
        if (a === 0)
            return null;
        return "#" + [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("");
    }
    catch {
        return null;
    }
}
function ColorRow({ label, hint, live, value, fallback, onChange }: {
    label: string;
    hint: string;
    live: string;
    value: string | null;
    fallback: string;
    onChange: (v: string | null) => void;
}) {
    const dot = useRef<HTMLElement | null>(null);
    const input = useRef<HTMLInputElement | null>(null);
    const lower = label.toLowerCase();
    return (<div className="set-customrow">
      <span className="set-customlabel">
        {label}
        <small className="set-customhint">{hint}</small>
      </span>
      <span className="set-custompick" title={value ? `${label}: ${value}` : `${label}: automatic`}>
        <i ref={dot} className="set-customdot" style={{ background: value ?? live }} aria-hidden="true"/>
        
        {value && (<button type="button" className="set-customreset" title={`${label}: back to automatic`} aria-label={`${label}: back to automatic`} onClick={() => onChange(null)}>
            <WIcon d={CHROME.refresh}/>
          </button>)}
        <label className="set-customedit" title={`Edit ${lower} color`} onPointerDown={() => {
            const el = input.current;
            if (!el)
                return;
            const seen = dot.current ? cssToHex(getComputedStyle(dot.current).backgroundColor) : null;
            el.value = value ?? seen ?? fallback;
        }}>
          <input ref={input} type="color" defaultValue={value ?? fallback} aria-label={`Edit ${lower} color`} onChange={(e) => onChange(e.target.value)}/>
          <WIcon d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>
        </label>
      </span>
    </div>);
}
type Pick = {
    live: string;
    value: string | null;
    fallback: string;
    onChange: (v: string | null) => void;
};
function ColorPick({ label, live, value, fallback, onChange }: Pick & {
    label: string;
}) {
    const dot = useRef<HTMLElement | null>(null);
    const input = useRef<HTMLInputElement | null>(null);
    return (<span className="set-custompick" title={value ? `${label}: ${value}` : `${label}: automatic`}>
      <i ref={dot} className="set-customdot" style={{ background: value ?? live }} aria-hidden="true"/>
      {value && (<button type="button" className="set-customreset" title={`${label}: back to automatic`} aria-label={`${label}: back to automatic`} onClick={() => onChange(null)}>
          <WIcon d={CHROME.refresh}/>
        </button>)}
      <label className="set-customedit" title={`Edit ${label.toLowerCase()} color`} onPointerDown={() => {
            const el = input.current;
            if (!el)
                return;
            const seen = dot.current ? cssToHex(getComputedStyle(dot.current).backgroundColor) : null;
            el.value = value ?? seen ?? fallback;
        }}>
        <input ref={input} type="color" defaultValue={value ?? fallback} aria-label={`Edit ${label.toLowerCase()} color`} onChange={(e) => onChange(e.target.value)}/>
        <WIcon d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>
      </label>
    </span>);
}
function ColorPairRow({ label, hint, a, b }: {
    label: string;
    hint: string;
    a: Pick;
    b: Pick;
}) {
    return (<div className="set-customrow set-customrow-pair">
      <span className="set-customlabel">
        {label}
        <small className="set-customhint">{hint}</small>
      </span>
      <ColorPick label={`${label} primary`} {...a}/>
      <ColorPick label={`${label} secondary`} {...b}/>
    </div>);
}
function Group({ label, children }: {
    label: string;
    children: ReactNode;
}) {
    return (<div className="set-group">
      <span className="set-glabel">{label}</span>
      {children}
    </div>);
}
function LiveRange({ label, min, max, step = 1, value, onChange, format }: {
    label: string;
    min: number;
    max: number;
    step?: number;
    value: number;
    onChange: (value: number) => void;
    format?: (value: number) => ReactNode;
}) {
    const [draft, setDraft] = useState<number | null>(null);
    const dragging = useRef(false);
    const raf = useRef(0);
    const pending = useRef<number | null>(null);
    const latestOnChange = useRef(onChange);
    latestOnChange.current = onChange;
    const setDragAttr = (on: boolean) => {
        const tw = document.querySelector<HTMLElement>(".tw");
        if (!tw)
            return;
        if (on)
            tw.setAttribute("data-ws-appearance-drag", "");
        else
            tw.removeAttribute("data-ws-appearance-drag");
    };
    const flush = useCallback(() => {
        if (raf.current) {
            cancelAnimationFrame(raf.current);
            raf.current = 0;
        }
        if (pending.current !== null) {
            const next = pending.current;
            pending.current = null;
            latestOnChange.current(next);
        }
    }, []);
    const end = useCallback(() => {
        if (!dragging.current)
            return;
        dragging.current = false;
        setDragAttr(false);
        flush();
        setDraft(null);
    }, [flush]);
    useEffect(() => () => {
        if (raf.current)
            cancelAnimationFrame(raf.current);
        if (dragging.current)
            setDragAttr(false);
    }, []);
    const shown = draft ?? value;
    return (<div className="set-range set-range-wide">
      <Slider bare label={label} min={min} max={max} step={step} value={shown} onChange={next => {
            if (!dragging.current) {
                latestOnChange.current(next);
                return;
            }
            setDraft(next);
            pending.current = next;
            if (!raf.current)
                raf.current = requestAnimationFrame(() => {
                    raf.current = 0;
                    if (pending.current !== null) {
                        const v = pending.current;
                        pending.current = null;
                        latestOnChange.current(v);
                    }
                });
        }} inputProps={{
            onPointerDown: e => {
                dragging.current = true;
                setDragAttr(true);
                try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                }
                catch { }
            },
            onPointerUp: end,
            onPointerCancel: end,
            onBlur: end,
        }}/>
      <em>{format ? format(shown) : shown}</em>
    </div>);
}
function ScrollRow({ children, label, revealSelection = false }: {
    children: ReactNode;
    label: string;
    revealSelection?: boolean;
}) {
    const ref = useRef<HTMLDivElement | null>(null);
    const by = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * 200, behavior: "smooth" });
    return (<div className={`set-scroll ${label === "palette" ? "set-scroll-palette" : "set-scroll-tiles"}`}>
      <button type="button" className="set-scrollbtn l" aria-label={`Scroll ${label} left`} onClick={() => by(-1)}>
        <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M6.4 2.2 3.6 5l2.8 2.8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </button>
      <div className="set-scrollrow" data-reveal-selection={revealSelection || undefined} ref={ref}>{children}</div>
      <button type="button" className="set-scrollbtn r" aria-label={`Scroll ${label} right`} onClick={() => by(1)}>
        <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M3.6 2.2 6.4 5 3.6 7.8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
      </button>
    </div>);
}
function observeScrollRows(fields: HTMLElement) {
    const rows = new Set<HTMLDivElement>();
    const reveal = new Set<HTMLDivElement>();
    const visible = new Set<HTMLDivElement>();
    const dirty = new Set<HTMLDivElement>();
    const limits = new Map<HTMLDivElement, number>();
    const arrowState = new WeakMap<HTMLDivElement, number>();
    const pendingScroll = new Set<HTMLDivElement>();
    let scrollRaf = 0;
    const arrows = (row: HTMLDivElement, left: number, max: number) => {
        const outer = row.parentElement;
        if (!outer)
            return;
        const canL = left > 2, canR = left < max - 2;
        const nextBits = (canL ? 1 : 0) | (canR ? 2 : 0);
        const prevBits = arrowState.get(row);
        if (prevBits === nextBits)
            return;
        arrowState.set(row, nextBits);
        if (prevBits === undefined || (prevBits & 1) !== (nextBits & 1))
            outer.classList.toggle("can-l", canL);
        if (prevBits === undefined || (prevBits & 2) !== (nextBits & 2))
            outer.classList.toggle("can-r", canR);
    };
    const flushScroll = () => {
        scrollRaf = 0;
        if (!pendingScroll.size)
            return;
        const reads: {
            row: HTMLDivElement;
            left: number;
            max: number;
        }[] = [];
        for (const row of pendingScroll) {
            const max = limits.get(row);
            if (max !== undefined)
                reads.push({ row, left: row.scrollLeft, max });
        }
        pendingScroll.clear();
        for (const { row, left, max } of reads)
            arrows(row, left, max);
    };
    const sync = () => {
        const measurements = [...dirty].filter(row => visible.has(row)).flatMap(row => {
            const width = row.clientWidth;
            if (!width)
                return [];
            const left = row.scrollLeft, max = Math.max(0, row.scrollWidth - width);
            let next = left;
            const revealing = reveal.delete(row);
            if (revealing) {
                const selected = row.querySelector<HTMLElement>(".set-walls .set-sw.on");
                if (selected) {
                    const start = selected.offsetLeft, end = start + selected.offsetWidth;
                    if (start < left)
                        next = start;
                    else if (end > left + width)
                        next = end - width;
                }
            }
            next = Math.max(0, Math.min(max, next));
            const tiles = revealing ? [...row.querySelectorAll<HTMLElement>(".set-walls > .set-sw")].filter((_, i) => 4 + i * 92 + 84 > next && 4 + i * 92 < next + width) : [];
            return [{ row, left, next, max, revealing, tiles }];
        });
        dirty.clear();
        return () => {
            for (const { row, revealing, tiles } of measurements)
                if (revealing) {
                    prepareDeferredTiles(row, tiles);
                    row.dataset.revealReady = "";
                }
            for (const { row, left, next } of measurements)
                if (left !== next)
                    row.scrollLeft = next;
            for (const { row, next, max } of measurements) {
                limits.set(row, max);
                arrows(row, next, max);
            }
        };
    };
    const onScroll = (event: Event) => {
        const row = event.currentTarget as HTMLDivElement;
        if (!limits.has(row))
            return;
        pendingScroll.add(row);
        if (!scrollRaf)
            scrollRaf = requestAnimationFrame(flushScroll);
    };
    const observer = new ResizeObserver(entries => {
        for (const entry of entries) {
            const row = (entry.target as HTMLElement).closest<HTMLDivElement>(".set-scrollrow");
            if (row && visible.has(row))
                dirty.add(row);
        }
        if (dirty.size)
            scheduleCoverage(sync, true);
    });
    const intersection = new IntersectionObserver(entries => {
        for (const entry of entries) {
            const row = entry.target as HTMLDivElement;
            if (entry.isIntersecting && entry.intersectionRect.width > 0 && entry.intersectionRect.height > 0) {
                visible.add(row);
                dirty.add(row);
                observer.observe(row);
                if (row.firstElementChild)
                    observer.observe(row.firstElementChild);
            }
            else {
                visible.delete(row);
                dirty.delete(row);
                observer.unobserve(row);
                if (row.firstElementChild)
                    observer.unobserve(row.firstElementChild);
            }
        }
        if (dirty.size)
            scheduleCoverage(sync, true);
    }, { root: fields.closest(".ms-inner") });
    const bind = (row: HTMLDivElement) => {
        if (rows.has(row))
            return;
        rows.add(row);
        if (row.hasAttribute("data-reveal-selection")) {
            reveal.add(row);
            delete row.dataset.revealReady;
        }
        row.addEventListener("scroll", onScroll, { passive: true });
        intersection.observe(row);
    };
    const unbind = (row: HTMLDivElement) => {
        rows.delete(row);
        reveal.delete(row);
        limits.delete(row);
        visible.delete(row);
        dirty.delete(row);
        pendingScroll.delete(row);
        intersection.unobserve(row);
        observer.unobserve(row);
        if (row.firstElementChild)
            observer.unobserve(row.firstElementChild);
        row.removeEventListener("scroll", onScroll);
    };
    fields.querySelectorAll<HTMLDivElement>(".set-scrollrow").forEach(bind);
    const topology = new MutationObserver(records => {
        for (const record of records) {
            if (record.target instanceof Element && record.target.closest(".set-scrollrow"))
                continue;
            for (const node of record.addedNodes)
                if (node instanceof HTMLElement) {
                    if (node.matches(".set-scrollrow"))
                        bind(node as HTMLDivElement);
                    else
                        node.querySelectorAll<HTMLDivElement>(".set-scrollrow").forEach(bind);
                }
        }
        for (const row of rows)
            if (!fields.contains(row))
                unbind(row);
    });
    topology.observe(fields, { childList: true, subtree: true });
    return () => {
        if (scrollRaf) {
            cancelAnimationFrame(scrollRaf);
            scrollRaf = 0;
        }
        pendingScroll.clear();
        cancelCoverage(sync);
        topology.disconnect();
        observer.disconnect();
        intersection.disconnect();
        for (const row of rows)
            row.removeEventListener("scroll", onScroll);
    };
}
function WallpaperTick() {
    return <span className="set-wall-tick" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="m2 6 2.7 2.7L10 3.4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></span>;
}
const WALL_TILES: Wallpaper[] = ["custom", "none", ...PICKER_WALLPAPERS];
function WallpaperTile({ wall, selected, active, eager, loading, dark, imageSrc, shipped, onPick }: {
    wall: Wallpaper;
    selected: boolean;
    active: boolean;
    eager: boolean;
    loading: boolean;
    dark: boolean;
    imageSrc?: string;
    shipped: boolean;
    onPick: () => void;
}) {
    const { ref, ready, reveal } = useDeferredMount<HTMLButtonElement>(active, ".set-scrollrow", eager, true);
    const photo = ready && wall !== "custom" ? wallPhoto(wall, dark) : undefined;
    const thumb = wall === "custom" ? imageSrc ? shipped ? thumbOf(imageSrc) : imageSrc : undefined : photo ? thumbOf(photo) : undefined;
    return <button ref={ref} type="button" className={`set-sw${selected ? " on" : ""}`} aria-label={`${WALL_NAMES[wall]}${selected ? ", selected" : ""}`} aria-pressed={selected} aria-busy={selected && loading} title={WALL_NAMES[wall]} onClick={onPick} onFocus={reveal}>
    <span className="set-swart" data-w={ready ? wall : undefined} aria-hidden="true" style={ready && wall === "custom" ? { backgroundImage: "none" } : undefined}>
      {ready && <>{wall === "custom" && <WIcon d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" className="set-swedit"/>}
        {thumb && <PhotoLoader src={thumb} active={active} lazyImage/>}{selected && <WallpaperTick />}</>}
    </span>
    <span className="set-swname">{WALL_NAMES[wall]}</span>
  </button>;
}
function ImagePopup({ open, dark, images, selected, loading = false, error, onPick, onUpload, onRemove, onClose }: {
    open: boolean;
    dark: boolean;
    images: {
        id: string;
        url: string;
        name: string;
        size: number;
    }[];
    selected: string | null;
    loading?: boolean;
    error: string;
    onPick: (id: string) => void;
    onUpload: (f: File) => void;
    onRemove: (id: string) => void;
    onClose: () => void;
}) {
    const [visited, setVisited] = useState(open);
    if (open && !visited)
        setVisited(true);
    const popup = useRef<HTMLDivElement>(null);
    useSurfacePresentation(popup, open, dark ? "dark" : "light");
    const dismiss = () => {
        const surface = popup.current?.closest<HTMLElement>(".ms-settings");
        handoffFocus(surface?.querySelector<HTMLElement>('.set-walls > .set-sw:first-child') ?? surface, popup.current);
        onClose();
    };
    selected = canonicalWallImage(selected);
    useEffect(() => {
        if (!open)
            return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "Escape" || e.defaultPrevented || hasNestedOverlay(popup.current))
                return;
            e.preventDefault();
            e.stopPropagation();
            dismiss();
        };
        window.addEventListener("keydown", onKey, true);
        return () => window.removeEventListener("keydown", onKey, true);
    }, [open, onClose]);
    return (<div ref={popup} className={`set-imgpop${open ? " open" : ""}`} role="dialog" aria-label="Wallpaper images" data-library-ready={visited || undefined} aria-hidden={!open} inert={!open}>
      {visited && <>
      <div className="set-imgpop-head">
        <button type="button" className="set-imgpop-back" title="Back" onClick={dismiss}>
          <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M6.2 1.6 2.8 5l3.4 3.4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </button>
        <strong>Wallpaper images</strong>
        <span className="set-imgpop-count">{images.length} / 10</span>
      </div>
      <div className="set-imgpop-body">
        <div className="set-imgpop-grid">
          {DEFAULT_WALL_IMAGES.map((img) => (<div key={img.id} className={`set-imgtile${selected === img.id ? " on" : ""}`}>
              <button type="button" className="set-imgtile-pick" title={img.name} aria-label={`${img.name}${selected === img.id ? ", selected" : ""}`} aria-pressed={selected === img.id} onClick={() => onPick(img.id)} aria-busy={selected === img.id && loading}><PhotoLoader src={thumbOf(defaultWallImage(img.id, dark)!.src)} active={open} lazyImage defer/>{selected === img.id && <WallpaperTick />}</button>
              <span className="set-imgtile-name">{img.name}</span>
            </div>))}
          {images.map((img) => (<div key={img.id} className={`set-imgtile${selected === img.id ? " on" : ""}`}>
              <button type="button" className="set-imgtile-pick" title={`${img.name} · ${fmtSize(img.size)}`} aria-label={`${img.name}${selected === img.id ? ", selected" : ""}`} aria-pressed={selected === img.id} onClick={() => onPick(img.id)} aria-busy={selected === img.id && loading}><PhotoLoader src={img.url} active={open} lazyImage defer/>{selected === img.id && <WallpaperTick />}</button>
              <button type="button" className="set-imgtile-del" title={`Delete ${img.name}`} aria-label={`Delete ${img.name}`} onClick={() => onRemove(img.id)}>
                ✕
              </button>
              <span className="set-imgtile-name">{img.name}</span>
            </div>))}
          {images.length < 10 && (<label className="set-imgtile set-imgtile-add" title="Upload image">
              <input type="file" accept="image/*" onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f)
                        onUpload(f);
                    e.target.value = "";
                }}/>
              <WIcon d={CHROME.plus}/>
              <span>Upload</span>
            </label>)}
        </div>
        {error && <small className="set-err">{error}</small>}
        <p className="set-imgpop-hint">Silk follows your light or dark mode. Uploads stay in this browser.</p>
      </div>
      <WallpaperDownloadStatus src={open ? defaultWallImage(selected, dark)?.src ?? images.find(image => image.id === selected)?.url : undefined}/>
      </>}
    </div>);
}
function SoundPopup({ open, sounds, selected, error, onPick, onUpload, onRemove, onClose }: {
    open: boolean;
    sounds: {
        id: string;
        url: string;
        name: string;
        size: number;
    }[];
    selected: string | null;
    error: string;
    onPick: (id: string | null) => void;
    onUpload: (f: File) => void;
    onRemove: (id: string) => void;
    onClose: () => void;
}) {
    const [visited, setVisited] = useState(open);
    if (open && !visited)
        setVisited(true);
    const popup = useRef<HTMLDivElement>(null);
    const dismiss = () => {
        const surface = popup.current?.closest<HTMLElement>(".ms-settings");
        handoffFocus(surface?.querySelector<HTMLElement>('.set-sounds > .set-sw:first-child') ?? surface, popup.current);
        onClose();
    };
    useEffect(() => {
        if (!open)
            return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "Escape" || e.defaultPrevented || hasNestedOverlay(popup.current))
                return;
            e.preventDefault();
            e.stopPropagation();
            dismiss();
        };
        window.addEventListener("keydown", onKey, true);
        return () => window.removeEventListener("keydown", onKey, true);
    }, [open, onClose]);
    return (<div ref={popup} className={`set-imgpop${open ? " open" : ""}`} role="dialog" aria-label="Ambient sounds" data-library-ready={visited || undefined} aria-hidden={!open} inert={!open}>
      {visited && <>
      <div className="set-imgpop-head">
        <button type="button" className="set-imgpop-back" title="Back" onClick={dismiss}>
          <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M6.2 1.6 2.8 5l3.4 3.4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
        </button>
        <strong>Ambient sounds</strong>
        <span className="set-imgpop-count">{sounds.length} / 10</span>
      </div>
      <div className="set-imgpop-body">
        <div className="set-sndlist">
          {sounds.map((c) => (<div key={c.id} className={`set-sndrow${selected === c.id ? " on" : ""}`}>
              <button type="button" className="set-sndpick" title={`Play ${c.name}`} aria-pressed={selected === c.id} onClick={() => onPick(c.id)}>
                <WIcon d="M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0M21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0" className="set-sndic"/>
                <span className="set-sndname">{c.name}</span>
                <span className="set-sndhint">{fmtSize(c.size)}</span>
              </button>
              
              <RowMenu name={c.name} className="set-sndmore" remove={{ menuLabel: "Delete sound", label: `Delete ${c.name}`,
                    description: "This sound is removed from your uploads in this browser.", onConfirm: async () => { onRemove(c.id); return true; } }}/>
            </div>))}
          {sounds.length < 10 && (<label className="set-sndrow set-sndadd" title="Upload audio">
              <input type="file" accept="audio/*" onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f)
                        onUpload(f);
                    e.target.value = "";
                }}/>
              <WIcon d={CHROME.plus} className="set-sndic"/>
              <span className="set-sndname">Upload</span>
            </label>)}
        </div>
        {sounds.length === 0 && (<p className="set-imgpop-empty">No uploaded audio yet.</p>)}
        {error && <small className="set-err">{error}</small>}
        <p className="set-imgpop-hint">Uploads stay in this browser and loop quietly behind the board.</p>
      </div>
      </>}
    </div>);
}
function SettingsMusicStrip({ sound, onPickSound, onOpenSounds }: {
    sound: SettingsProps["sound"];
    onPickSound: SettingsProps["onPickSound"];
    onOpenSounds: () => void;
}) {
    const station = useStation();
    const download = useSoundDownload();
    const soundRequest = download && !download.owner.startsWith("affirmation:") ? download : null;
    const liveChoice = station ? station.live.choice : null, liveState = station?.live.state ?? null;
    return <>
    <ScrollRow label="sounds">
      <div className="set-walls set-sounds" role="group" aria-label="Background music">
        <button type="button" className={`set-sw${sound !== null && !soundStation(sound) ? " on" : ""}`} aria-pressed={sound !== null && !soundStation(sound)} aria-label="Uploaded audio" onClick={onOpenSounds}>
          <span className="set-swart" aria-hidden="true">
            <WIcon d="M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0M21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0"/>
            <WIcon d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" className="set-swedit"/>
          </span>
          <span className="set-swname">Audio</span>
        </button>
        <button type="button" className={`set-sw${sound === null ? " on" : ""}`} aria-pressed={sound === null} aria-label="Off" onClick={() => onPickSound(null)}>
          <span className="set-swart" aria-hidden="true">
            <WIcon d="M11 5 6 9H2v6h4l5 4zM23 9l-6 6M17 9l6 6"/>
          </span>
          <span className="set-swname">Off</span>
        </button>
        {FOCUS_GENRES.map((g) => {
            const id = stationSoundId(g.id), on = sound === id, live = on && liveChoice === g.id;
            const pending = soundRequest?.choice === g.id && soundBusy(soundRequest);
            const playing = live && liveState === "playing", loading = pending || live && liveState === "loading";
            return (<button key={g.id} type="button" className={`set-sw set-station${on ? " on" : ""}`} aria-pressed={on} aria-label={pending ? `Stop downloading ${g.name}` : playing ? `Pause ${g.name}` : `Play ${g.name}`} aria-busy={pending || undefined} data-live={live || undefined} data-playing={playing || undefined} data-loading={loading || undefined} data-pack-download={pending || undefined} onPointerEnter={() => { void loadStationEngine().catch(() => { }); }} onClick={() => (pending ? stopSoundDownload() : playing ? pauseStation() : onPickSound(id))}>
              <span className="set-swart" aria-hidden="true">
                <WIcon d={g.icon}/>
                {live && <span className="set-eq"><i /><i /><i /></span>}
                <span className="set-sndplay">{pending && soundRequest ? <SoundDownloadRing state={soundRequest}/> : <WIcon d={playing ? PAUSE_GLYPH : PLAY_GLYPH}/>}</span>
              </span>
              <span className="set-swname">{g.name}</span>
            </button>);
        })}
      </div>
    </ScrollRow>
    <SoundDownloadStatus state={soundRequest}/>
  </>;
}
export function SettingsSections({ theme, themeChoice, onTheme, wall, onWall, wallImages, wallImage, wallError, onPickImage, onUploadImage, onRemoveImage, sounds, sound, soundError, onPickSound, onUploadSound, onRemoveSound, opacity, onOpacity, themeId, onPreset, hero, hero2, roles, onRole, radius, onRadius, font, onFont, fontSize, onFontSize, weight, onWeight, layoutBreakpoint, fontPreviewsActive = false, sectionActive = true, scope = 'workspace', afterTheme, lookNotice, customOpen = false, setCustomOpen, }: SettingsProps & {
    fontPreviewsActive?: boolean;
    sectionActive?: boolean;
    scope?: 'workspace' | 'panel';
    afterTheme?: ReactNode;
    lookNotice?: ReactNode;
    customOpen?: boolean;
    setCustomOpen: (open: boolean) => void;
}) {
    void theme;
    const [loadingFont, setLoadingFont] = useState<SpaceFont | null>(null);
    const fields = useRef<HTMLDivElement>(null);
    const hasLookNotice = !!lookNotice;
    useLayoutEffect(() => {
        if (sectionActive && fields.current)
            return observeScrollRows(fields.current);
    }, [sectionActive, hasLookNotice]);
    const fontLoadSeq = useRef(0);
    const coloursPopup = useRef<HTMLDivElement>(null);
    const coloursClose = useRef<HTMLButtonElement>(null);
    const active = THEME_PRESETS[themeId];
    const expHero = active ? (active.hero === HERO_PRESETS[0] ? null : active.hero) : null;
    const customActive = !active || hero !== expHero || hero2 !== (active?.hero2 ?? null)
        || hasRoles(roles);
    const boardCovered = wall === "custom" || LIVE_WALLPAPERS.includes(wall) || isSceneWall(wall) || wall.startsWith("fm-");
    const shippedWall = defaultWallImage(wallImage, theme === "dark");
    const imageSrc = shippedWall?.src ?? wallImages.find(i => i.id === wallImage)?.url;
    const wallpaperSrc = sectionActive && !lookNotice ? (wall === "custom" ? imageSrc : wallPhoto(wall, theme === "dark")) : undefined;
    const wallDownload = usePhotoDownload(wallpaperSrc);
    const wallLoading = !!wallpaperSrc && (!wallDownload || ["checking", "downloading", "preparing"].includes(wallDownload.phase));
    useEffect(() => {
        if (!sectionActive)
            cancelSoundDownload("appearance");
        return () => cancelSoundDownload("appearance");
    }, [sectionActive]);
    const [imgOpen, setImgOpen] = useState(false);
    const [sndOpen, setSndOpen] = useState(false);
    const [wasActive, setWasActive] = useState(sectionActive);
    if (wasActive !== sectionActive) {
        setWasActive(sectionActive);
        if (!sectionActive) {
            setImgOpen(false);
            setSndOpen(false);
        }
    }
    useEffect(() => {
        if (!sectionActive || !customOpen)
            return;
        const previous = document.activeElement as HTMLElement | null;
        coloursClose.current?.focus({ preventScroll: true });
        const escape = (event: KeyboardEvent) => {
            if (event.key !== "Escape" || event.defaultPrevented || hasNestedOverlay(coloursPopup.current))
                return;
            event.preventDefault();
            event.stopPropagation();
            handoffFocus(previous, coloursPopup.current);
            setCustomOpen(false);
        };
        window.addEventListener("keydown", escape, true);
        return () => {
            window.removeEventListener("keydown", escape, true);
            if (previous?.isConnected && !previous.closest('[inert],[hidden]') &&
                (document.activeElement === document.body || coloursPopup.current?.contains(document.activeElement)))
                previous.focus({ preventScroll: true });
        };
    }, [sectionActive, customOpen, setCustomOpen]);
    const chooseFont = (next: SpaceFont) => {
        const seq = ++fontLoadSeq.current;
        const fam = WEBFONTS[next];
        if (!fam || !("fonts" in document)) {
            setLoadingFont(null);
            onFont(next);
            return;
        }
        const specs = [weight, weight + 150, weight + 250].map((w) => `${w} 24px "${fam}"`);
        if (specs.every((spec) => document.fonts.check(spec))) {
            setLoadingFont(null);
            onFont(next);
            return;
        }
        setLoadingFont(next);
        Promise.all(specs.map((spec) => document.fonts.load(spec)))
            .then(() => {
            if (fontLoadSeq.current === seq)
                onFont(next);
        })
            .catch(() => { })
            .finally(() => {
            if (fontLoadSeq.current === seq)
                setLoadingFont(null);
        });
    };
    const prepareThemePhoto = (target: SpaceTheme | null) => {
        const dark = target === null
            ? typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches
            : target === "dark";
        const src = wall === "custom" ? defaultWallImage(wallImage, dark)?.src : wallPhoto(wall, dark);
        if (src)
            warmPhoto(src);
    };
    return (<>
      <section className="ms-sec">
        <h3>Appearance</h3>
        <div className="set-fields" ref={fields}>
          <Group label="Theme">
            
            <div className="set-seg set-seg-wide" role="group" aria-label="Theme">
              <button type="button" className={`set-segbtn${themeChoice === "light" ? " on" : ""}`} aria-pressed={themeChoice === "light"} onPointerEnter={() => prepareThemePhoto("light")} onPointerDown={() => prepareThemePhoto("light")} onFocus={() => prepareThemePhoto("light")} onClick={() => onTheme("light")}>
                <WIcon d={CHROME.sun}/> Light
              </button>
              <button type="button" className={`set-segbtn${themeChoice === "dark" ? " on" : ""}`} aria-pressed={themeChoice === "dark"} onPointerEnter={() => prepareThemePhoto("dark")} onPointerDown={() => prepareThemePhoto("dark")} onFocus={() => prepareThemePhoto("dark")} onClick={() => onTheme("dark")}>
                <WIcon d={CHROME.moon}/> Dark
              </button>
              
              <button type="button" className={`set-segbtn${themeChoice === null ? " on" : ""}`} aria-pressed={themeChoice === null} onPointerEnter={() => prepareThemePhoto(null)} onPointerDown={() => prepareThemePhoto(null)} onFocus={() => prepareThemePhoto(null)} onClick={() => onTheme(null)}>
                <WIcon d="M2 5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM8 21h8M12 17v4"/> Device
              </button>
            </div>
          </Group>

          {afterTheme && <DeferredBlock active={sectionActive} eager label="Space layout" size="layout">{() => afterTheme}</DeferredBlock>}

          {lookNotice ?? <>
          <DeferredBlock active={sectionActive} eager label="Palette" size="strip">{() => <Group label="Palette">
            
            <ScrollRow label="palette">
              <div className="set-themes" role="group" aria-label="Palette">
                <span className="set-pcell">
                  <button type="button" className={`set-preset set-preset-custom${customActive ? " on" : ""}`} aria-pressed={customActive} aria-expanded={customOpen} aria-haspopup="dialog" title="Custom" onClick={() => setCustomOpen(true)}/>
                  <span className="set-pname">Custom</span>
                </span>
                {Object.entries(THEME_PRESETS).map(([id, t]) => (<span className="set-pcell" key={id}>
                    <button type="button" className={`set-preset${themeId === id && !customActive ? " on" : ""}`} aria-pressed={themeId === id && !customActive} title={t.name} aria-label={t.name} onClick={() => { setCustomOpen(false); onPreset(id); }} style={{
                        background: t.white
                            ? `linear-gradient(90deg, #fff 50%, ${t.hero} 50%)`
                            : `linear-gradient(90deg, oklch(from ${t.hero} 0.9 0.055 h) 50%, oklch(from ${t.hero} 0.25 0.055 h) 50%)`,
                    }}/>
                    <span className="set-pname">{t.name}</span>
                  </span>))}
              </div>
            </ScrollRow>
            {sectionActive && customOpen && (<div ref={coloursPopup} className="set-imgpop set-colourpop open" role="dialog" aria-label="Colours">
                <header className="set-imgpop-head">
                  <strong>Colours</strong>
                  <button ref={coloursClose} type="button" className="ms-close" title="Close" aria-label="Close colours" onClick={() => { handoffFocus(fields.current?.querySelector<HTMLElement>(".set-preset-custom"), coloursPopup.current); setCustomOpen(false); }} {...keepKeyboard}><WIcon d={CHROME.close}/></button>
                </header>
                <div className="set-imgpop-body">
                  <p className="set-colour-subtitle">Colours apply to {theme} mode only.</p>
                  <div className="set-custom">
                
                <ColorRow label="Buttons" hint="Colors adjust to keep white text readable" live="var(--ws-button)" value={roles.button} fallback={hero ?? HERO_PRESETS[0]} onChange={(v) => onRole("button", v)}/>
                <div className="set-button-preview" aria-label="Button color preview">
                  <span className="tw-btn tw-btn-primary">Button text</span>
                  <button type="button" className="tw-btn tw-btn-primary" disabled>Unavailable</button>
                </div>
                <ColorRow label="Background" hint={boardCovered ? "Under the wallpaper right now" : "The board behind the apps"} live="var(--ws-board)" value={roles.board} fallback="#eeeef2" onChange={(v) => onRole("board", v)}/>
                <ColorRow label="Panels" hint="Panels, cards, lists and page surfaces" live="var(--ws-card)" value={roles.card} fallback="#ffffff" onChange={(v) => onRole("card", v)}/>
                <ColorRow label="Bar & headers" hint="Top bar, panel headers and this drawer" live="var(--ws-chrome)" value={roles.bar} fallback="#e4e2ee" onChange={(v) => onRole("bar", v)}/>
                <div className="set-customdivide" aria-hidden="true"/>
                
                <ColorPairRow label="Controls" hint="Chips, menus, selected states · fields, text areas and tracks" a={{ live: "var(--ws-control)", value: roles.control, fallback: "#f4f2fa", onChange: (v) => onRole("control", v) }} b={{ live: "var(--ws-control-2)", value: roles.control2, fallback: "#eeecf4", onChange: (v) => onRole("control2", v) }}/>
                <ColorPairRow label="Text" hint="Main copy · hints and timestamps. Adjusted for readability." a={{ live: "var(--ws-card-text)", value: roles.text, fallback: "#1c1b22", onChange: (v) => onRole("text", v) }} b={{ live: "var(--ws-card-muted)", value: roles.text2, fallback: "#6b6880", onChange: (v) => onRole("text2", v) }}/>
                <ColorPairRow label="Messages" hint="Message bubbles — others' · your own" a={{ live: "var(--ws-bubble)", value: roles.bubble, fallback: "#f1f0f6", onChange: (v) => onRole("bubble", v) }} b={{ live: "var(--ws-bubble-2)", value: roles.bubble2, fallback: "#e9e3f6", onChange: (v) => onRole("bubble2", v) }}/>
                  </div>
                </div>
              </div>)}
          </Group>}</DeferredBlock>

          <DeferredBlock active={sectionActive} label="Wallpaper" size="strip">{() => <Group label="Wallpaper">
            
            <ScrollRow label="wallpapers" revealSelection>
              <div className="set-walls" role="group" aria-label="Wallpaper">
                {WALL_TILES.map(w => <WallpaperTile key={w} wall={w} selected={wall === w} active={sectionActive} eager={wall === w} loading={wallLoading} dark={theme === "dark"} imageSrc={imageSrc} shipped={!!shippedWall} onPick={() => {
                        if (w === "custom")
                            setImgOpen(true);
                        else
                            onWall(w);
                    }}/>)}
              </div>
            </ScrollRow>
            <WallpaperDownloadStatus src={wallpaperSrc}/>
          </Group>}</DeferredBlock>

          <Group label="Font">
            <DeferredBlock active={sectionActive} label="Font choices" size="strip">{() => <>
            
            <ScrollRow label="fonts">
              <div className="set-walls set-fonts" role="group" aria-label="Font">
                {FONTS.map((f) => (<button key={f} type="button" className={`set-sw${font === f ? " on" : ""}${loadingFont === f ? " loading" : ""}`} aria-label={FONT_NAMES[f]} aria-pressed={font === f} aria-busy={loadingFont === f} title={FONT_NAMES[f]} onClick={() => chooseFont(f)}>
                    <span className="set-swart set-fontart" data-font={fontPreviewsActive ? f : undefined} aria-hidden="true">
                      {loadingFont === f && <LoaderRing className="set-spin set-visible-spin"/>}
                    </span>
                    <span className="set-swname">{FONT_NAMES[f]}</span>
                  </button>))}
              </div>
            </ScrollRow>
            </>}</DeferredBlock>
          </Group>

          <Group label="Font size">
            <DeferredBlock active={sectionActive} label="Font size" size="range">{() => <LiveRange label="Font size" min={FONT_SIZE_MIN} max={FONT_SIZE_MAX} value={fontSize} onChange={onFontSize}/>}</DeferredBlock>
          </Group>

          <Group label="Weight">
            <DeferredBlock active={sectionActive} label="Font weight" size="segment">{() => <>
            
            <div className="set-seg set-seg-wide" role="group" aria-label="Font weight">
              {WEIGHTS.map((w) => {
                    const missing = drawnWeight(font, w) !== w;
                    const on = drawnWeight(font, weight) === w;
                    return (<button key={w} type="button" className={`set-segbtn${on ? " on" : ""}`} aria-pressed={on} disabled={missing} title={missing ? `${FONT_NAMES[font]} has no ${WEIGHT_NAMES[w]} weight` : undefined} style={{ fontWeight: w }} onClick={() => onWeight(w)}>
                    {WEIGHT_NAMES[w]}
                  </button>);
                })}
            </div>
            </>}</DeferredBlock>
          </Group>
          </>}

          {!lookNotice && <ImagePopup open={sectionActive && imgOpen} dark={theme === "dark"} images={wallImages} selected={wall === "custom" ? wallImage : null} loading={wall === "custom" && wallLoading} error={wallError} onPick={onPickImage} onUpload={onUploadImage} onRemove={onRemoveImage} onClose={() => setImgOpen(false)}/>}

          
          {scope !== 'panel' && <Group label="Background music">
            
            <DeferredBlock active={sectionActive} label="Background music" size="strip">{() => <SettingsMusicStrip sound={sound} onPickSound={onPickSound} onOpenSounds={() => setSndOpen(true)}/>}</DeferredBlock>
          </Group>}
          {scope !== "panel" && <SoundPopup open={sectionActive && sndOpen} sounds={sounds} selected={sound} error={soundError} onPick={onPickSound} onUpload={onUploadSound} onRemove={onRemoveSound} onClose={() => setSndOpen(false)}/>}

          {!lookNotice && <>
          <Group label={scope === 'panel' ? 'Panel glass transparency' : 'Glass transparency'}>
            <DeferredBlock active={sectionActive} label="Glass transparency" size="range">{() => <LiveRange label={scope === 'panel' ? 'Panel glass transparency' : 'Glass transparency'} min={100 - OPACITY_MAX} max={100 - (scope === 'panel' ? 0 : OPACITY_MIN)} step={5} value={100 - opacity} onChange={v => onOpacity(100 - v)} format={v => `${v}%`}/>}</DeferredBlock>
          </Group>

          <Group label="Corners">
            
            <DeferredBlock active={sectionActive} label="Corners" size="range">{() => <LiveRange label="Corners" min={RADIUS_MIN} max={RADIUS_MAX} value={radius} onChange={onRadius}/>}</DeferredBlock>
          </Group>
          </>}

        </div>
      </section>
      {scope === 'workspace' && layoutBreakpoint && <DeferredBlock active={sectionActive} label="Tab layout width" size="breakpoint">{() => <MobileBreakpointSettings {...layoutBreakpoint}/>}</DeferredBlock>}
    </>);
}
export const SettingsPanel = memo(function SettingsPanel({ open, onClose, onBack, scope = 'workspace', heading, before, after, afterSize, afterTheme, lookNotice, face, glassBackdrop, embedded = false, ...rest }: SettingsProps & {
    open: boolean;
    onClose: () => void;
    onBack?: () => void;
    embedded?: boolean;
    scope?: 'workspace' | 'panel';
    heading?: string;
    before?: ReactNode;
    after?: ReactNode;
    afterSize?: string;
    afterTheme?: ReactNode;
    lookNotice?: ReactNode;
    face?: ThemeFace;
    glassBackdrop?: string;
}) {
    const title = heading ?? (scope === 'panel' ? 'Panel appearance' : 'Appearance');
    const [sectionsReady, setSectionsReady] = useState(open);
    if (open && !sectionsReady)
        setSectionsReady(true);
    const close = useRef<HTMLButtonElement>(null);
    const sheet = useRef<HTMLElement>(null);
    useEffect(() => {
        if (!open)
            return;
        const previous = document.activeElement as HTMLElement | null;
        const surface = sheet.current;
        let moved = false, frame = 0;
        const button = close.current;
        const cancel = button ? whenPresented(button, () => {
            frame = requestAnimationFrame(() => {
                frame = requestAnimationFrame(() => {
                    frame = 0;
                    if (!button.isConnected || button.closest('[inert],[hidden],[data-preparing]') ||
                        (document.activeElement !== previous && document.activeElement !== document.body))
                        return;
                    if (document.documentElement.dataset.wsInput === "keyboard" || (embedded && previous === surface?.closest(".workspace-appearance-host")?.parentElement) ||
                        previous?.matches('[data-space-focus-handoff], .tw.tw-unified-nav'))
                        button.focus({ preventScroll: true });
                    else
                        focusOnOpen(button);
                    moved = document.activeElement === button;
                });
            });
        }) : undefined;
        return () => {
            cancel?.();
            cancelAnimationFrame(frame);
            if (!embedded && moved && previous?.isConnected && document.activeElement !== previous && !previous.closest("[inert],[hidden]") && (surface?.contains(document.activeElement) || document.activeElement === document.body))
                previous.focus({ preventScroll: true });
        };
    }, [open]);
    const { savedThemes, onSaveTheme, onRemoveTheme, onApplyTheme, themeName } = rest;
    const [menuOpen, setMenuOpen] = useState(false);
    const [customOpen, setCustomOpen] = useState(false);
    const [saveName, setSaveName] = useState("");
    const saveCheck = useFieldErrors({ name: !saveName.trim() && "Enter a name for this look." });
    const saveLook = () => {
        if (saveCheck.stop())
            return;
        onSaveTheme(saveName.trim());
        setSaveName("");
    };
    const menuRef = useRef<HTMLDivElement | null>(null);
    const [wasOpen, setWasOpen] = useState(open);
    if (wasOpen !== open) {
        setWasOpen(open);
        if (!open) {
            setMenuOpen(false);
            setCustomOpen(false);
        }
    }
    useEffect(() => {
        if (!menuOpen)
            return;
        const onDown = (e: PointerEvent) => {
            if (!menuRef.current?.contains(e.target as Node))
                setMenuOpen(false);
        };
        window.addEventListener("pointerdown", onDown);
        return () => window.removeEventListener("pointerdown", onDown);
    }, [menuOpen]);
    useEffect(() => {
        if (!open)
            return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "Escape" || document.querySelector("[popover]:popover-open"))
                return;
            if (menuOpen)
                setMenuOpen(false);
            else
                onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open, onClose, menuOpen]);
    const panelBackdrop = face ? (glassBackdrop ?? glassBackdropOf(face.wall, rest.theme)) : undefined;
    useLayoutEffect(() => {
        const el = sheet.current;
        if (!el)
            return;
        if (!face) {
            releaseAppearanceSheet(el);
            return;
        }
        syncAppearanceSheet(el, face, { theme: rest.theme, wall: face.wall, backdrop: panelBackdrop, step: glassStep(face.opacity) });
    }, [face, rest.theme, panelBackdrop]);
    useLayoutEffect(() => {
        const el = sheet.current;
        return () => {
            if (el)
                releaseAppearanceSheet(el);
        };
    }, []);
    return (<>
      
      {!embedded && <div className={`ms-scrim ms-scrim-clear${open ? " open" : ""}`} onClick={onClose} aria-hidden="true"/>}
      <aside ref={sheet} tabIndex={-1} className={`ms ms-settings${embedded ? " menu-appearance" : ""}${scope === 'panel' ? ' panel-appearance ws-appearance' : ''}${open ? " open" : ""}`} aria-hidden={!open} inert={!open} aria-label={title} data-ws-theme={face ? rest.theme : undefined} data-ws-material={face?.material ?? undefined} data-ws-font={face?.font} data-glass-step={face ? String(glassStep(face.opacity)) : undefined} style={face ? appearanceLayoutStyle(face) as CSSProperties : undefined}>
        <div className={`ms-chrome ms-head${onBack ? " mobile-slide-head" : ""}`}>
          {onBack && <button type="button" className="mobile-slide-back" aria-label="Back to menu" title="Back to menu" onClick={() => { handoffFocus(sheet.current?.closest(".workspace-appearance-host")?.parentElement ?? sheet.current); onBack(); }}><WIcon d={CHROME.back}/></button>}
          <h2>{title}</h2>
          {!lookNotice && <div className="ms-presets" ref={menuRef}>
            <button type="button" className={`ms-presets-btn${menuOpen ? " on" : ""}`} aria-expanded={menuOpen} aria-label={themeName ? `Theme: ${themeName}. Choose a theme` : "Choose a theme"} title="Themes" onClick={() => setMenuOpen((v) => !v)}>
              <span className="ms-presets-name">
                {themeName?.endsWith(" · Custom") ? <><span className="ms-presets-base">{themeName.slice(0, -9)}</span><span className="ms-presets-suffix"> · Custom</span></> : themeName ?? "Themes"}
              </span>
              <svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2.2 3.8 5 6.6l2.8-2.8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </button>
            {menuOpen && (<div className="ms-presetmenu" role="menu" aria-label="Themes">
                
                {SHIPPED_THEMES.map((p) => (<div key={`d-${p.name}`} className="ms-prow">
                    <button type="button" className={`ms-papply${(p.name === themeName || `${p.name} · Custom` === themeName) ? " on" : ""}`} aria-current={(p.name === themeName || `${p.name} · Custom` === themeName) ? "true" : undefined} title={`Apply ${p.name}`} onClick={() => { handoffFocus(menuRef.current?.querySelector<HTMLButtonElement>(".ms-presets-btn"), menuRef.current); onApplyTheme(p); setMenuOpen(false); setCustomOpen(false); }}>
                      <i className="ms-pdot" aria-hidden="true" style={{ background: themeDot(p) }}/>
                      {p.name}
                    </button>
                  </div>))}
                {savedThemes.length > 0 && <div className="ms-pdivide" aria-hidden="true"/>}
                {savedThemes.map((p, i) => (<div key={`${p.name}-${i}`} className="ms-prow">
                    <button type="button" className={`ms-papply${(p.name === themeName || `${p.name} · Custom` === themeName) ? " on" : ""}`} aria-current={(p.name === themeName || `${p.name} · Custom` === themeName) ? "true" : undefined} title={`Apply ${p.name}`} onClick={() => { handoffFocus(menuRef.current?.querySelector<HTMLButtonElement>(".ms-presets-btn"), menuRef.current); onApplyTheme(p); setMenuOpen(false); setCustomOpen(false); }}>
                      <i className="ms-pdot" aria-hidden="true" style={{ background: themeDot(p) }}/>
                      {p.name}
                    </button>
                    
                    <RowMenu name={p.name} className="ms-pmore" remove={{ menuLabel: "Delete look", label: `Delete ${p.name}`,
                        description: "This saved look is removed from your themes. The board keeps its current appearance.", onConfirm: async () => { onRemoveTheme(i); return true; } }}/>
                  </div>))}
                <div className="ms-psave">
                  {savedThemes.length < THEMES_MAX ? (<>
                      <input type="text" className="set-savename" placeholder="Save this look as…" aria-label="Name for this look" maxLength={24} value={saveName} onChange={(e) => setSaveName(e.target.value)} onKeyDown={(e) => {
                        if (e.key === "Enter") {
                            e.preventDefault();
                            saveLook();
                        }
                    }} {...saveCheck.field("name")}/>
                      <button type="button" className="set-savebtn" onClick={saveLook} {...keepKeyboard}>
                        Save
                      </button>
                      {saveCheck.message("name")}
                    </>) : (<p className="ms-pempty">Library full — delete one to save another.</p>)}
                </div>
              </div>)}
          </div>}
          <button ref={close} type="button" className="ms-close" title="Close" aria-label={`Close ${title.toLowerCase()}`} onClick={onClose}>
            <WIcon d={CHROME.close}/>
          </button>
        </div>
        <div className="ms-inner">
          {sectionsReady ? <>
            {before}
            <SettingsSections {...rest} scope={scope} sectionActive={open} customOpen={customOpen} setCustomOpen={setCustomOpen} fontPreviewsActive afterTheme={afterTheme} lookNotice={lookNotice}/>
            {after && <DeferredBlock active={open} label={scope === 'panel' ? "Panel sharing and reset" : "Space look and reset"} size={afterSize ?? (scope === 'panel' ? "panel-tail" : "space-tail")} className="set-deferred-tail">{() => after}</DeferredBlock>}
          </> : null}
        </div>
      </aside>
    </>);
}, (prev, next) => {
    if (!prev.open && !next.open)
        return true;
    if (prev.open !== next.open)
        return false;
    const keys = Object.keys(prev) as (keyof typeof prev)[];
    if (keys.length !== Object.keys(next).length)
        return false;
    for (const k of keys)
        if (!Object.is(prev[k], next[k]))
            return false;
    return true;
});
