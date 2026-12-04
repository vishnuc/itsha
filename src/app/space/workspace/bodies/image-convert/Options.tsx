"use client";
import { SwitchRow } from "../others/ui.tsx";
import { Card, ColorRow, FormatTiles, Section, Slider } from "../studio/Studio.tsx";
import { ConverterChoice as Choice } from "./converter-frame.tsx";
import { FORMAT_LABELS, ICO_SIZES, type EncodeOptions, type OutputFormat } from "./codecs.ts";
function NumberField({ label, value, min = 1, max, onChange }: {
    label: string;
    value: number;
    min?: number;
    max: number;
    onChange: (value: number) => void;
}) {
    return <label className="stu-field"><span>{label}</span><input type="number" inputMode="decimal" min={min} max={max} value={Number.isNaN(value) ? "" : value} onChange={event => onChange(event.target.value === "" ? NaN : Number(event.target.value))}/></label>;
}
export default function Options({ options, onChange, formats, keepName, onKeepName, disabled }: {
    options: EncodeOptions;
    onChange: (options: EncodeOptions) => void;
    formats: OutputFormat[];
    keepName: boolean;
    onKeepName: (keep: boolean) => void;
    disabled: boolean;
}) {
    const { resize } = options;
    const presets = [
        { value: "web", label: "Web · WebP 80%", format: "webp", quality: 80, resize: { mode: "fit", width: 1920, height: 1920 } },
        { value: "photo", label: "Photo · JPG 92%", format: "jpeg", quality: 92, resize: { mode: "keep" } },
        { value: "lossless", label: "Lossless · PNG", format: "png", quality: 100, resize: { mode: "keep" } }
    ] as const;
    const preset = presets.find(p => p.format === options.format && (p.format === "png" || p.quality === options.quality) && JSON.stringify(p.resize) === JSON.stringify(resize))?.value ?? "custom";
    const resizeLabel = resize.mode === "keep" ? "Keep size" : resize.mode === "fit" ? "Maximum dimensions" : "Percent";
    const hints: Record<OutputFormat, string> = { jpeg: "Compact", png: "Lossless", webp: "Smaller files", gif: "Still image", bmp: "Uncompressed", ico: "App icons", tiff: "Lossless" };
    return <fieldset className="cf-options" disabled={disabled}><legend>Output settings</legend>
    <Section title="Start from"><Card><Choice label="Preset" value={preset} disabled={disabled} options={[...(preset === "custom" ? [{ value: "custom", label: "Custom" }] : []), ...presets.filter(p => formats.includes(p.format)).map(p => ({ value: p.value, label: p.label }))]} onChange={value => {
            const p = presets.find(p => p.value === value);
            if (p)
                onChange({ ...options, format: p.format, quality: p.quality, resize: { ...p.resize } });
        }}/></Card></Section>
    <Section title="Convert to"><FormatTiles label="Format" value={options.format} disabled={disabled} options={(Object.keys(FORMAT_LABELS) as OutputFormat[]).map(format => ({ value: format, label: FORMAT_LABELS[format], disabled: !formats.includes(format), hint: formats.includes(format) ? hints[format] : "Not in this browser" }))} onChange={format => onChange({ ...options, format })}/></Section>
    <Section title="Options"><Card>
    {(options.format === "jpeg" || options.format === "webp") && <Slider label="Quality" value={options.quality} min={1} max={100} format={value => `${value}%`} disabled={disabled} onChange={quality => onChange({ ...options, quality })}/>}
    {options.format !== "ico" && <><Choice label="Resize" value={resizeLabel} options={["Keep size", "Maximum dimensions", "Percent"].map(value => ({ value, label: value }))} disabled={disabled} onChange={value => onChange({ ...options, resize: value === "Keep size" ? { mode: "keep" } : value === "Maximum dimensions" ? { mode: "fit", width: 1920, height: 1920 } : { mode: "percent", percent: 50 } })}/>
      {resize.mode === "fit" && <div className="stu-fields"><NumberField label="Max width" value={resize.width} max={16384} onChange={width => onChange({ ...options, resize: { ...resize, width } })}/><NumberField label="Max height" value={resize.height} max={16384} onChange={height => onChange({ ...options, resize: { ...resize, height } })}/></div>}
      {resize.mode === "percent" && <div className="stu-fields"><NumberField label="Percent" value={resize.percent} min={0.1} max={200} onChange={percent => onChange({ ...options, resize: { mode: "percent", percent } })}/></div>}</>}
    {(options.format === "jpeg" || options.format === "bmp") && <ColorRow label="Background color" value={options.background} disabled={disabled} onChange={background => onChange({ ...options, background })}/>}
    {options.format === "bmp" && <Choice label="Color depth" value={options.bmpDepth === 24 ? "24 bit" : "32 bit"} options={["24 bit", "32 bit"].map(value => ({ value, label: value }))} disabled={disabled} onChange={value => onChange({ ...options, bmpDepth: value === "24 bit" ? 24 : 32 })}/>}
    {options.format === "ico" && <><div className="ic-group-label">Icon sizes</div>{ICO_SIZES.map(size => <SwitchRow key={size} label={`${size} × ${size}`} disabled={disabled} on={options.icoSizes.includes(size)} onChange={on => onChange({ ...options, icoSizes: on ? [...options.icoSizes, size] : options.icoSizes.filter(value => value !== size) })}/>)}</>}
    <SwitchRow label="Keep the file name" on={keepName} onChange={onKeepName} disabled={disabled}/>
    <div className="cq-preflight"><p>EXIF and GPS removed; pixels keep their orientation.</p>{resize.mode === "fit" && <p>Keeps proportions; never enlarges smaller images.</p>}</div>
  </Card></Section></fieldset>;
}
