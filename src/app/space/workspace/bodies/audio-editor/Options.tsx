"use client";
import { useEffect, useRef, useState } from "react";
import { Pop, Row, Rows } from "../others/ui.tsx";
import { Card, FormatTiles, Section } from "../studio/Studio.tsx";
import { FORMATS, availableFormats, formatSupported, reason, type Format, type Settings } from "./engine.ts";
export function Choice<T extends string | number>({ label, value, options, disabled = false, onChange }: {
    label: string;
    value: T;
    options: {
        value: T;
        label: string;
    }[];
    disabled?: boolean;
    onChange: (value: T) => void;
}) {
    const anchor = useRef<HTMLDivElement>(null), [open, setOpen] = useState(false);
    return <div ref={anchor}><Row label={label} value={options.find(option => option.value === value)?.label ?? String(value)} chevron disabled={disabled} onClick={() => setOpen(true)}/>
    {open && !disabled && <Pop anchor={anchor.current?.getBoundingClientRect() ?? null} label={label} onClose={() => setOpen(false)}><Rows label={label}>{options.map(option => <Row key={option.value} label={option.label} check={value === option.value} onClick={() => { setOpen(false); onChange(option.value); }}/>)}</Rows></Pop>}
  </div>;
}
export default function AudioOptions({ value, onChange, onError, rate, channels, disabled, onChecking }: {
    value: Settings;
    onChange: (settings: Settings) => void;
    onError: (message: string) => void;
    rate: number;
    channels: number;
    disabled: boolean;
    onChecking: (checking: boolean) => void;
}) {
    const [formats, setFormats] = useState<Format[]>(["wav"]), [loading, setLoading] = useState(false), generation = useRef(0);
    const current = useRef({ value, disabled });
    current.current = { value, disabled };
    useEffect(() => {
        let alive = true;
        void availableFormats().then(result => {
            if (alive)
                setFormats(result);
        }).catch(() => {
            if (alive)
                onError("Compressed format checks failed. WAV is available; other formats may need a connection on first use.");
        });
        return () => { alive = false; };
    }, [onError]);
    useEffect(() => () => { generation.current++; }, []);
    async function choose(next: Settings) {
        const request = ++generation.current, previous = value;
        setLoading(true);
        onChecking(true);
        try {
            if (!await formatSupported(next, next.sampleRate || rate, next.channels || channels))
                throw new Error("This browser cannot write this format with these settings. Choose WAV or another sample rate.");
            if (generation.current === request && !current.current.disabled && current.current.value === previous)
                onChange(next);
        }
        catch (e) {
            if (generation.current === request)
                onError(reason(e));
        }
        finally {
            if (generation.current === request) {
                setLoading(false);
                onChecking(false);
            }
        }
    }
    const locked = disabled || loading, opus = value.format === "ogg" || value.format === "webm";
    const hints: Record<Format, string> = { wav: "PCM", mp3: "Compact", m4a: "AAC", ogg: "Opus", webm: "Opus", flac: "Lossless" };
    return <Section title="Export">
    <FormatTiles label="Format" value={value.format} disabled={locked} onChange={format => void choose({ ...value, format, sampleRate: format === "ogg" || format === "webm" ? 48000 : value.sampleRate, bitrate: ["ogg", "webm"].includes(format) ? Math.min(value.bitrate, 256) : value.bitrate })} options={FORMATS.map(option => ({ value: option.value, label: option.value.toUpperCase(), hint: formats.includes(option.value) ? hints[option.value] : "Unavailable", disabled: !formats.includes(option.value) }))}/>
    <div className="ae-export-quality"><Card>
      {value.format === "wav" ? <Choice<Settings["bits"]> label="Bit depth" value={value.bits} disabled={locked} options={[{ value: 16, label: "16-bit PCM" }, { value: 24, label: "24-bit PCM" }]} onChange={bits => onChange({ ...value, bits })}/>
            : value.format !== "flac" && <Choice label="Bitrate" value={value.bitrate} disabled={locked} options={[96, 128, 192, 256, 320].filter(n => !opus || n <= 256).map(n => ({ value: n, label: `${n} kbps` }))} onChange={bitrate => void choose({ ...value, bitrate })}/>}
      <Choice<Settings["channels"]> label="Channels" value={value.channels} disabled={locked} options={[{ value: 1, label: "Mono" }, { value: 2, label: "Stereo" }]} onChange={channels => void choose({ ...value, channels })}/>
      <Choice<Settings["sampleRate"]> label="Sample rate" value={opus ? 48000 : value.sampleRate} disabled={locked || opus} options={[{ value: 0, label: `Source · ${rate / 1000} kHz` }, { value: 44100, label: "44.1 kHz" }, { value: 48000, label: "48 kHz" }]} onChange={sampleRate => void choose({ ...value, sampleRate })}/>
    </Card></div>
    {opus && <p className="stu-note">Opus exports use 48 kHz.</p>}
    {value.format === "mp3" && <p className="stu-note">MP3 encoding uses <a href="https://lame.sourceforge.io/" target="_blank" rel="noopener noreferrer">LAME</a>.</p>}
    {loading && <p className="stu-note" role="status">Checking format…</p>}
  </Section>;
}
