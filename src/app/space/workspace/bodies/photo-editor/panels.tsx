"use client";
import { useRef, useState, type PointerEvent } from "react";
import { Card, FormatTiles, Section } from "../studio/Studio.tsx";
import { Slider } from "./controls.tsx";
import { curveValue } from "./colour.ts";
import { clamp, CURVE_CHANNELS, HUE_BANDS, IDENTITY_CURVE, NEUTRAL_HSL, type CurveChannel, type Edit, type HslAdjustment, type HueBand } from "./model.ts";
const POINT_LABELS = ["Blacks", "Shadows", "Midtones", "Highlights", "Whites"];
export function CurveDetails({ edit, onChange, onCommit }: {
    edit: Edit;
    onChange: (channel: CurveChannel, points: number[]) => void;
    onCommit: (label: string) => void;
}) {
    const [channel, setChannel] = useState<CurveChannel>("Master"), [selected, setSelected] = useState(2);
    const points = edit.curves?.[channel] ?? [...IDENTITY_CURVE];
    const graph = useRef<HTMLDivElement>(null), drag = useRef<number | null>(null);
    const update = (i: number, value: number) => onChange(channel, points.map((p, j) => j === i ? clamp(Math.round(value), 0, 100) : p));
    function move(event: PointerEvent) {
        if (drag.current === null)
            return;
        event.preventDefault();
        event.stopPropagation();
        const box = graph.current?.getBoundingClientRect();
        if (!box)
            return;
        update(drag.current, (1 - (event.clientY - box.top) / box.height) * 100);
    }
    function finish() {
        if (drag.current !== null) {
            drag.current = null;
            onCommit(`${channel} curve`);
        }
    }
    const path = Array.from({ length: 101 }, (_, x) => `${x ? "L" : "M"}${x},${100 - curveValue(points, x / 100) * 100}`).join(" ");
    return <>
    <Section title="Tone curve" action={{ label: "Reset channel", disabled: points.every((v, i) => v === IDENTITY_CURVE[i]), onClick: () => { onChange(channel, [...IDENTITY_CURVE]); onCommit(`Reset ${channel.toLowerCase()} curve`); } }}>
      <FormatTiles label="Curve channel" value={channel} options={CURVE_CHANNELS.map(value => ({ value, label: value === "Master" ? "RGB" : value }))} onChange={value => { onCommit(`${channel} curve`); setChannel(value); }}/>
      <Card><div className="pe-curve-pad"><div ref={graph} className="pe-curve" onPointerMove={move} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path className="pe-curve-grid" d="M25 0v100M50 0v100M75 0v100M0 25h100M0 50h100M0 75h100"/>
          <path className="pe-curve-guide" d="M0 100 100 0"/><path className="pe-curve-line" d={path}/>
        </svg>
        {points.map((value, i) => <button key={i} type="button" className="pe-curve-point" style={{ left: `${i * 25}%`, top: `${100 - value}%` }} aria-label={`${channel} ${POINT_LABELS[i].toLowerCase()}`} aria-pressed={selected === i} onClick={() => setSelected(i)} onPointerDown={event => {
                if (event.button || !event.isPrimary)
                    return;
                event.preventDefault();
                event.stopPropagation();
                setSelected(i);
                drag.current = i;
                event.currentTarget.setPointerCapture(event.pointerId);
            }} onKeyDown={event => {
                if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                    event.preventDefault();
                    event.stopPropagation();
                    update(i, value + (event.key === "ArrowUp" ? 1 : -1));
                }
            }} onKeyUp={() => onCommit(`${channel} curve`)} onBlur={finish}/>)}
      </div></div>
      <Slider label={POINT_LABELS[selected]} value={points[selected]} min={0} max={100} initial={IDENTITY_CURVE[selected]} suffix="%" onChange={value => update(selected, value)} onCommit={() => onCommit(`${channel} curve`)} onReset={() => { update(selected, IDENTITY_CURVE[selected]); onCommit(`${channel} curve`); }}/>
      </Card>
    </Section>
    <p className="stu-note">Select a point, then drag it or use the slider. Left is dark; right is light.</p>
  </>;
}
const HSL_LABELS = { hue: "Hue", saturation: "Saturation", luminance: "Luminance" } as const;
export function ColourDetails({ edit, onChange, onCommit, onReset }: {
    edit: Edit;
    onChange: (band: HueBand, value: HslAdjustment) => void;
    onCommit: (label: string) => void;
    onReset: () => void;
}) {
    const [band, setBand] = useState<HueBand>("Red");
    const value = edit.hsl?.[band] ?? NEUTRAL_HSL;
    return <><Section title="Color mix" action={{ label: "Reset mix", disabled: !Object.values(edit.hsl ?? {}).some(value => Object.values(value).some(Boolean)), onClick: onReset }}>
    <FormatTiles label="Color range" value={band} options={HUE_BANDS.map(value => ({ value, label: value }))} onChange={value => { onCommit(`${band} mix`); setBand(value); }}/>
    <Card>{(["hue", "saturation", "luminance"] as const).map(key => <Slider key={key} label={HSL_LABELS[key]} value={value[key]} min={key === "hue" ? -60 : -100} max={key === "hue" ? 60 : 100} suffix={key === "hue" ? "°" : ""} onChange={amount => onChange(band, { ...value, [key]: amount })} onCommit={() => onCommit(`${band} ${key}`)} onReset={() => { onChange(band, { ...value, [key]: 0 }); onCommit(`Reset ${band.toLowerCase()} ${key}`); }}/>)}</Card>
    </Section><p className="stu-note">Adjust one color range. Neighboring ranges blend smoothly; neutral grays stay neutral.</p></>;
}
