"use client";
import { useEffect, useRef, useState } from "react";
import { FrameRenderer, type Assets } from "./engine.ts";
import { durationOf, FULL, length, outputSize, type Project, type Segment } from "./model.ts";
import { CropOverlay } from "./controls.tsx";
import type { Rect } from "../video-convert/engine.ts";
export default function Preview({ project, assets, current, playing, suspended, cropClip, disabled, onBegin, onDraft, onFinish, onCancel, onChange, onError }: {
    project: Project;
    assets: Assets;
    current: number;
    playing: boolean;
    suspended: boolean;
    cropClip?: Segment;
    disabled: boolean;
    onBegin: () => void;
    onDraft: (crop: Rect) => void;
    onFinish: () => void;
    onCancel: () => void;
    onChange: (crop: Rect) => void;
    onError: (e: unknown) => void;
}) {
    const canvas = useRef<HTMLCanvasElement>(null), root = useRef<HTMLDivElement>(null), renderer = useRef<FrameRenderer | null>(null);
    const request = useRef<(() => Promise<void>) | null>(null), working = useRef(false), alive = useRef(true);
    const [box, setBox] = useState({ width: 480, height: 270 }), [loading, setLoading] = useState(false);
    const errorRef = useRef(onError);
    errorRef.current = onError;
    const source = project.sources.find(m => m.id === cropClip?.sourceId), turned = cropClip?.rotate === 90 || cropClip?.rotate === 270;
    const size = cropClip && source ? { width: turned ? source.height : source.width, height: turned ? source.width : source.height } : outputSize(project);
    const scale = Math.min(1, 960 / size.width, 540 / size.height), width = Math.max(2, Math.round(size.width * scale)), height = Math.max(2, Math.round(size.height * scale));
    const displayScale = Math.min(Math.max(1, box.width - 32) / size.width, Math.max(1, box.height - 32) / size.height);
    useEffect(() => {
        alive.current = true;
        const element = root.current;
        if (!element)
            return;
        const measure = () => setBox({ width: element.clientWidth, height: element.clientHeight });
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => { alive.current = false; observer.disconnect(); renderer.current?.dispose(); renderer.current = null; request.current = null; };
    }, []);
    useEffect(() => {
        renderer.current?.dispose();
        renderer.current = canvas.current && !suspended ? new FrameRenderer(canvas.current, assets) : null;
        return () => { renderer.current?.dispose(); renderer.current = null; };
    }, [assets, width, height, suspended]);
    useEffect(() => {
        const p = cropClip ? { ...project, segments: [{ ...cropClip, crop: FULL, at: 0 }], frameRate: project.frameRate } : project;
        const time = cropClip ? Math.max(0, Math.min(length(cropClip) - .000001, current - cropClip.at)) : Math.max(0, Math.min(Math.floor(current * project.frameRate + 1e-6), Math.ceil(durationOf(project) * project.frameRate) - 1)) / project.frameRate;
        const target = renderer.current;
        request.current = async () => {
            try {
                if (target)
                    await target.paint(p, time, playing && !cropClip);
            }
            catch (e) {
                if (target === renderer.current)
                    throw e;
            }
        };
        async function pump() {
            if (working.current)
                return;
            working.current = true;
            const timer = setTimeout(() => {
                if (alive.current)
                    setLoading(true);
            }, 180);
            try {
                while (request.current && alive.current) {
                    const next = request.current;
                    request.current = null;
                    await next();
                }
            }
            catch (e) {
                if (alive.current)
                    errorRef.current(e);
            }
            finally {
                clearTimeout(timer);
                working.current = false;
                if (alive.current)
                    setLoading(false);
            }
        }
        void pump();
    }, [project, assets, current, playing, suspended, cropClip, width, height]);
    return <div className="ve-stage" ref={root} aria-busy={loading}>
    <div className="ve-frame" style={{ width: size.width * displayScale, height: size.height * displayScale }}>
      <canvas ref={canvas} width={width} height={height} aria-label={cropClip ? "Crop preview" : "Timeline preview"}/>
      {cropClip && <CropOverlay rect={cropClip.crop} ratio={cropClip.ratio === "Free" ? null : Number(cropClip.ratio.split(":")[0]) / Number(cropClip.ratio.split(":")[1]) / (size.width / size.height)} disabled={disabled} onBegin={onBegin} onDraft={onDraft} onFinish={onFinish} onCancel={onCancel} onChange={onChange}/>}
    </div>
    {loading && <span className="ve-preview-status" role="status">Rendering preview…</span>}
  </div>;
}
