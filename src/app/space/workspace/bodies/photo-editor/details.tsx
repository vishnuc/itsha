"use client";
import { useEffect, useRef, useState } from "react";
import { ButtonRow, Btn, Card, FormatTiles, IconBtn, Notice, Section, SK } from "../studio/Studio.tsx";
import { Choice, NumberField } from "./controls.tsx";
import { clamp, geometryOf, outputSize, sizeProblem, type Edit, type Rect } from "./model.ts";
export const RATIOS = ["Free", "Original", "Square", "Four by five", "Three by two", "Four by three", "Sixteen by nine", "Nine by sixteen"] as const;
export type Ratio = (typeof RATIOS)[number];
export function ratioValue(ratio: Ratio, original: number): number | null {
    return ({ Free: null, Original: original, Square: 1, "Four by five": 4 / 5, "Three by two": 3 / 2, "Four by three": 4 / 3, "Sixteen by nine": 16 / 9, "Nine by sixteen": 9 / 16 })[ratio];
}
export function fittedCrop(ratio: number): Rect {
    const width = Math.min(1, ratio), height = Math.min(1, 1 / ratio);
    return { x: (1 - width) / 2, y: (1 - height) / 2, width, height };
}
export function CropDetails({ rect, size, ratio, onRatio, normalizedRatio, onChange, onApply, onCancel }: {
    rect: Rect;
    size: {
        width: number;
        height: number;
    };
    ratio: Ratio;
    onRatio: (ratio: Ratio) => void;
    normalizedRatio: number | null;
    onChange: (rect: Rect) => void;
    onApply: () => void;
    onCancel: () => void;
}) {
    const w = Math.max(1, Math.round(rect.width * size.width)), h = Math.max(1, Math.round(rect.height * size.height));
    const [width, setWidth] = useState(String(w)), [height, setHeight] = useState(String(h));
    const fromFields = useRef<Rect | null>(null);
    useEffect(() => {
        if (rect !== fromFields.current) {
            setWidth(String(w));
            setHeight(String(h));
        }
    }, [rect, w, h]);
    const maxWidth = Math.max(1, Math.round(size.width * Math.min(1, normalizedRatio ?? 1)));
    const maxHeight = Math.max(1, Math.round(size.height * Math.min(1, 1 / (normalizedRatio ?? 1))));
    const validWidth = Number.isInteger(Number(width)) && Number(width) >= 1 && Number(width) <= maxWidth;
    const validHeight = Number.isInteger(Number(height)) && Number(height) >= 1 && Number(height) <= maxHeight;
    const valid = validWidth && validHeight;
    function change(value: string, axis: "width" | "height") {
        if (axis === "width")
            setWidth(value);
        else
            setHeight(value);
        if (!value || !Number.isInteger(Number(value)) || Number(value) < 1 || Number(value) > (axis === "width" ? maxWidth : maxHeight))
            return;
        let nw = axis === "width" ? clamp(Number(value) / size.width, 1 / size.width, 1) : rect.width;
        let nh = axis === "height" ? clamp(Number(value) / size.height, 1 / size.height, 1) : rect.height;
        if (normalizedRatio) {
            if (axis === "width")
                nh = nw / normalizedRatio;
            else
                nw = nh * normalizedRatio;
            const fit = Math.min(1, 1 / nw, 1 / nh);
            nw *= fit;
            nh *= fit;
        }
        const next = { x: clamp(rect.x + (rect.width - nw) / 2, 0, 1 - nw), y: clamp(rect.y + (rect.height - nh) / 2, 0, 1 - nh), width: nw, height: nh };
        fromFields.current = next;
        onChange(next);
        if (axis !== "width")
            setWidth(String(Math.max(1, Math.round(nw * size.width))));
        if (axis !== "height")
            setHeight(String(Math.max(1, Math.round(nh * size.height))));
    }
    const labels: Record<Ratio, string> = { Free: "Free", Original: "Original", Square: "1:1", "Four by five": "4:5", "Three by two": "3:2", "Four by three": "4:3", "Sixteen by nine": "16:9", "Nine by sixteen": "9:16" };
    return <><Section title="Aspect ratio"><FormatTiles label="Aspect ratio" value={ratio} options={RATIOS.map(value => ({ value, label: labels[value] }))} onChange={onRatio}/></Section>
    <Section title="Crop size"><Card><div className="stu-fields pe-fields"><NumberField label="Width in pixels" value={width} max={maxWidth} invalid={!validWidth} onChange={value => change(value, "width")}/><span aria-hidden="true">×</span>
      <NumberField label="Height in pixels" value={height} max={maxHeight} invalid={!validHeight} onChange={value => change(value, "height")}/></div></Card></Section>
    {!valid && <p className="pe-field-error" role="alert">Enter whole pixels that fit the image and selected ratio.</p>}
    <p className="stu-note">Drag the selection or its handles.</p>
    <ButtonRow align="end" className="pe-actions"><Btn tone="ghost" onClick={onCancel}>Cancel</Btn><Btn disabled={!valid} onClick={onApply}>Apply crop</Btn></ButtonRow></>;
}
export function ResizeDetails({ sourceWidth, sourceHeight, edit, onApply }: {
    sourceWidth: number;
    sourceHeight: number;
    edit: Edit;
    onApply: (edit: Edit) => void;
}) {
    const size = outputSize(sourceWidth, sourceHeight, edit), natural = geometryOf(sourceWidth, sourceHeight, edit.geometry);
    const whole = { width: Math.max(1, Math.round(natural.width)), height: Math.max(1, Math.round(natural.height)) };
    const [mode, setMode] = useState<"Pixels" | "Percentage">("Pixels"), [locked, setLocked] = useState(true);
    const [width, setWidth] = useState(String(size.width)), [height, setHeight] = useState(String(size.height));
    const [percentage, setPercentage] = useState(String(Number((edit.scaleX * 100).toFixed(1)))), [error, setError] = useState("");
    useEffect(() => { setWidth(String(size.width)); setHeight(String(size.height)); setPercentage(String(Number((edit.scaleX * 100).toFixed(1)))); setError(""); }, [size.width, size.height, edit.scaleX]);
    function change(value: string, axis: "width" | "height") {
        setError("");
        if (axis === "width") {
            setWidth(value);
            if (locked && Number(value) > 0)
                setHeight(String(Math.max(1, Math.round(Number(value) * whole.height / whole.width))));
        }
        else {
            setHeight(value);
            if (locked && Number(value) > 0)
                setWidth(String(Math.max(1, Math.round(Number(value) * whole.width / whole.height))));
        }
    }
    function apply() {
        const w = mode === "Pixels" ? Number(width) : Math.max(1, Math.min(Math.floor(natural.width * 2), Math.round(natural.width * Number(percentage) / 100)));
        const h = mode === "Pixels" ? Number(height) : Math.max(1, Math.min(Math.floor(natural.height * 2), Math.round(natural.height * Number(percentage) / 100)));
        if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || (mode === "Percentage" && (!Number.isFinite(Number(percentage)) || Number(percentage) <= 0))) {
            setError("Enter a positive size in whole pixels.");
            return;
        }
        if (w > Math.floor(natural.width * 2) || h > Math.floor(natural.height * 2) || (mode === "Percentage" && Number(percentage) > 200)) {
            setError("The maximum size is 200% of the cropped image.");
            return;
        }
        const problem = sizeProblem(w, h);
        if (problem) {
            setError(problem);
            return;
        }
        onApply({ ...edit, scaleX: w / natural.width, scaleY: h / natural.height });
    }
    return <><Section title="Resize"><Card><Choice label="Resize by" value={mode} options={["Pixels", "Percentage"] as const} onChange={value => { setMode(value); setError(""); }}/>
    {mode === "Pixels" ? <div className="stu-fields pe-fields"><NumberField label="Width in pixels" value={width} max={Math.floor(natural.width * 2)} onChange={value => change(value, "width")}/>
      <IconBtn icon={SK.lock} label="Lock proportions" pressed={locked} onClick={() => {
                const value = !locked;
                setLocked(value);
                if (value && Number(width) > 0)
                    setHeight(String(Math.max(1, Math.round(Number(width) * whole.height / whole.width))));
            }}/>
      <NumberField label="Height in pixels" value={height} max={Math.floor(natural.height * 2)} onChange={value => change(value, "height")}/></div>
            : <div className="stu-fields"><NumberField label="Percentage" value={percentage} min={0.1} max={200} step={0.1} onChange={value => { setPercentage(value); setError(""); }}/></div>}</Card></Section>
    {error && <Notice tone="error" onDismiss={() => setError("")}>{error}</Notice>}
    <ButtonRow align="end" className="pe-actions"><Btn disabled={mode === "Pixels" ? Number(width) === size.width && Number(height) === size.height : Number(percentage) === Number((edit.scaleX * 100).toFixed(1)) && edit.scaleX === edit.scaleY} onClick={apply}>Apply size</Btn></ButtonRow></>;
}
