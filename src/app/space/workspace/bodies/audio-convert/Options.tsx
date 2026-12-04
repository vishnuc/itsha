"use client";
import { useEffect, useRef, useState } from "react";
import { Row, Rows } from "../others/ui.tsx";
import { Card, FormatTiles, Section, Slider } from "../studio/Studio.tsx";
import { ConverterChoice } from "../image-convert/converter-frame.tsx";
import { FORMATS, availableFormats, formatSupported, reason, type Format, type Settings } from "./engine.ts";
export function Choice<T extends string | number>({ label, value, options, onChange, disabled = false }: {
    label: string;
    value: T;
    options: {
        value: T;
        label: string;
    }[];
    onChange: (value: T) => void;
    disabled?: boolean;
}) {
    const [open, setOpen] = useState(false);
    return <div className="ac-choice"><Row label={label} value={options.find(option => option.value === value)?.label ?? String(value)} chevron disabled={disabled} onClick={() => setOpen(!open)}/>
    {open && !disabled && <Rows label={label}>{options.map(option => <Row key={option.value} label={option.label} check={value === option.value} onClick={() => { setOpen(false); onChange(option.value); }}/>)}</Rows>}
  </div>;
}
export default function AudioOptions({ value, onChange, onError, editor = false, rate = 48000, channels = 2, studio = false, disabled = false }: {
    value: Settings;
    onChange: (settings: Settings) => void;
    onError: (message: string) => void;
    editor?: boolean;
    rate?: number;
    channels?: number;
    studio?: boolean;
    disabled?: boolean;
}) {
    const [formats, setFormats] = useState<Format[]>(["wav"]), [loading, setLoading] = useState(false);
    useEffect(() => {
        let alive = true;
        void availableFormats().then(result => {
            if (alive)
                setFormats(result);
        }).catch(() => {
            if (alive)
                onError("This browser could not check compressed formats. WAV is available.");
        });
        return () => { alive = false; };
    }, [onError]);
    const choosing = useRef(false), mounted = useRef(true), locked = useRef(disabled);
    locked.current = disabled;
    useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
    async function choose(format: Format, preset?: Partial<Settings>) {
        if (choosing.current || disabled)
            return;
        choosing.current = true;
        setLoading(true);
        try {
            const settings: Settings = { ...value, format, sampleRate: editor ? format === "wav" ? 0 : 48000 : value.sampleRate, bitrate: format === "ogg" || format === "webm" ? Math.min(value.bitrate, 256) : value.bitrate, ...preset };
            if (!await formatSupported(settings, settings.sampleRate || rate, settings.channels || channels))
                throw new Error("This browser cannot write this format with these settings. Choose WAV or another sample rate.");
            if (mounted.current && !locked.current)
                onChange(settings);
        }
        catch (e) {
            if (mounted.current)
                onError(reason(e));
        }
        finally {
            choosing.current = false;
            if (mounted.current)
                setLoading(false);
        }
    }
    if (studio) {
        const rates = [32, 48, 64, 96, 128, 160, 192, 256, 320].filter(n => !["ogg", "webm"].includes(value.format) || n <= 256);
        const hints: Record<Format, string> = { wav: "Uncompressed", mp3: "Compact", m4a: "AAC audio", ogg: "Opus audio", webm: "Opus audio", flac: "Lossless" };
        const presets = [
            { value: "voice", label: "Voice · MP3 64 kbps", settings: { format: "mp3", bitrate: 64, channels: 1, sampleRate: 44100 } },
            { value: "music", label: "Music · MP3 192 kbps", settings: { format: "mp3", bitrate: 192, channels: 2, sampleRate: 44100 } },
            { value: "archive", label: "Archive · WAV 24-bit", settings: { format: "wav", bits: 24, channels: 0, sampleRate: 0 } }
        ] as const;
        const preset = presets.find(p => Object.entries(p.settings).every(([key, setting]) => value[key as keyof Settings] === setting))?.value ?? "custom";
        return <><Section title="Start from"><Card><ConverterChoice label="Preset" value={preset} disabled={disabled || loading} options={[...(preset === "custom" ? [{ value: "custom", label: "Custom" }] : []), ...presets.filter(p => formats.includes(p.settings.format)).map(p => ({ value: p.value, label: p.label }))]} onChange={key => {
                const p = presets.find(p => p.value === key);
                if (p)
                    void choose(p.settings.format, p.settings);
            }}/></Card></Section>
      <Section title="Convert to"><FormatTiles label="Format" value={value.format} disabled={disabled || loading} options={FORMATS.map(option => ({ value: option.value, label: option.value === "m4a" ? "M4A" : option.value === "ogg" ? "OGG" : option.value === "webm" ? "WebM" : option.label,
                disabled: !formats.includes(option.value), hint: formats.includes(option.value) ? hints[option.value] : "Not in this browser" }))} onChange={format => void choose(format)}/></Section>
      <Section title="Options"><Card>
        {value.format === "wav" ? <ConverterChoice<Settings["bits"]> label="Quality" value={value.bits} disabled={disabled || loading} options={[16, 24].map(bits => ({ value: bits as 16 | 24, label: `${bits}-bit PCM` }))} onChange={bits => onChange({ ...value, bits })}/>
                : value.format !== "flac" && <Slider label="Bitrate" min={0} max={rates.length - 1} value={Math.max(0, rates.indexOf(value.bitrate))} format={index => `${rates[index]} kbps`} disabled={disabled || loading} onChange={index => onChange({ ...value, bitrate: rates[index] })}/>}
        <ConverterChoice<Settings["sampleRate"]> label="Sample rate" value={value.format === "ogg" || value.format === "webm" ? 48000 : value.sampleRate} disabled={disabled || loading || value.format === "ogg" || value.format === "webm"} options={[{ value: 0, label: "Keep source" }, { value: 44100, label: "44.1 kHz" }, { value: 48000, label: "48 kHz" }]} onChange={sampleRate => onChange({ ...value, sampleRate })}/>
        <ConverterChoice<Settings["channels"]> label="Channels" value={value.channels} disabled={disabled || loading} options={[{ value: 0, label: "Keep source" }, { value: 1, label: "Mono" }, { value: 2, label: "Stereo" }]} onChange={channels => onChange({ ...value, channels })}/>
        {value.format !== "wav" && <ConverterChoice<"strip" | "keep"> label="Metadata" value={value.metadata ?? "strip"} disabled={disabled || loading} options={[{ value: "strip", label: "Remove" }, { value: "keep", label: "Keep descriptive tags" }]} onChange={metadata => onChange({ ...value, metadata })}/>}
        <div className="cq-preflight"><p>{value.format === "wav" ? "WAV exports contain audio only; source tags are removed." : "Keeps supported descriptive tags only; removes cover art, raw tags and location fields."}</p>{(value.format === "ogg" || value.format === "webm") && <p>Opus uses 48 kHz.</p>}{value.format === "m4a" && !value.sampleRate && <p>A source rate M4A cannot store is converted to 44.1 or 48 kHz.</p>}</div>
      </Card></Section>{loading && <p className="stu-note" role="status">Checking format…</p>}</>;
    }
    return <div className="ac-options"><Rows label="Output settings">
    <Choice<Format> label="Format" value={value.format} disabled={loading} options={FORMATS.filter(option => formats.includes(option.value) && (!editor || !["webm", "flac"].includes(option.value)))} onChange={format => void choose(format)}/>
    {value.format === "wav" ? <Choice<Settings["bits"]> label="Quality" value={value.bits} options={(editor ? [16] as const : [16, 24] as const).map(bits => ({ value: bits, label: `${bits}-bit PCM` }))} onChange={bits => onChange({ ...value, bits })}/>
            : value.format !== "flac" && <Choice label="Quality" value={value.bitrate} options={[96, 128, 192, 256, 320].filter(n => !["ogg", "webm"].includes(value.format) || n <= 256).map(n => ({ value: n, label: `${n} kbps` }))} onChange={bitrate => onChange({ ...value, bitrate })}/>}
    {!editor && <Choice<Settings["sampleRate"]> label="Sample rate" value={value.format === "ogg" || value.format === "webm" ? 48000 : value.sampleRate} disabled={value.format === "ogg" || value.format === "webm"} options={[{ value: 0, label: "Keep source" }, { value: 44100, label: "44.1 kHz" }, { value: 48000, label: "48 kHz" }]} onChange={sampleRate => onChange({ ...value, sampleRate })}/>}
    <Choice<Settings["channels"]> label="Channels" value={value.channels} options={[...(!editor ? [{ value: 0 as const, label: "Keep source" }] : []), { value: 1, label: "Mono" }, { value: 2, label: "Stereo" }]} onChange={channels => onChange({ ...value, channels })}/>
  </Rows>
    <p className="ac-hint">Formats depend on this browser. OGG and WebM use Opus at 48 kHz. Mono and stereo average extra source channels; Keep source preserves them when the encoder supports it.</p>
    {editor && <p className="ac-hint">WAV keeps the source sample rate; compressed exports use 48 kHz.</p>}
    {value.format === "mp3" && <p className="ac-hint">MP3 encoding uses <a href="https://lame.sourceforge.io/" target="_blank" rel="noopener noreferrer">LAME</a>, loaded on demand.</p>}
    {loading && <p className="ac-hint" role="status">Checking format…</p>}
  </div>;
}
