"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { barPage, Pop, Row, Rows } from "../others/ui.tsx";
import { Btn, FileRow, Notice, Progress, SK, SkIcon, bytes, clock, type StatusTone } from "../studio/Studio.tsx";
import "./converter-frame.css";
export function ConverterFrame({ label, children, inspector, foot, note }: {
    label: string;
    children: ReactNode;
    inspector: ReactNode;
    foot: ReactNode;
    note: ReactNode;
}) {
    return <div className="stu-work cf-work" data-bar-scroll={barPage()}>
    <div className="stu-queue cf-queue" aria-label={label}><div className="stu-files">{children}</div></div>
    <aside className="stu-inspector"><div className="stu-scroll">{inspector}</div><div className="stu-inspector-foot">{foot}<p className="stu-note">{note}</p></div></aside>
  </div>;
}
type Action = {
    label: string;
    onClick: () => void;
    disabled?: boolean;
};
export function ConverterFoot({ busy, primary, secondary, summary }: {
    busy?: {
        label: string;
        progress?: number;
        onCancel: () => void;
    };
    primary?: Action;
    secondary?: Action;
    summary?: string;
}) {
    return <>{summary && <span className="cf-summary" role="status">{summary}</span>}{busy ? <>
    <span className="cf-summary" role="status">{busy.label}</span><Progress label={busy.label} value={busy.progress}/><Btn wide onClick={busy.onCancel}>Cancel</Btn>
  </> : <>{primary && <Btn wide tone="primary" disabled={primary.disabled} onClick={primary.onClick}>{primary.label}</Btn>}{secondary && <Btn wide tone="ghost" disabled={secondary.disabled} onClick={secondary.onClick}>{secondary.label}</Btn>}</>}</>;
}
export function ConverterFile({ error, ...props }: Parameters<typeof FileRow>[0] & {
    error?: string;
}) {
    const [dismissed, setDismissed] = useState("");
    useEffect(() => { setDismissed(""); }, [error]);
    return <div className="cf-file"><FileRow {...props}/>{error && dismissed !== error && <Notice tone="error" onDismiss={() => setDismissed(error)}>{error}</Notice>}</div>;
}
export function outputMeta(inputSize: number, outputSize: number) {
    const saving = inputSize > 0 ? Math.round((1 - outputSize / inputSize) * 100) : 0;
    return `${bytes(outputSize)}${saving ? ` · ${saving > 0 ? "−" : "+"}${Math.abs(saving)}%` : ""}`;
}
export const fileStatus = (tone: StatusTone, label: string) => ({ tone, label });
export function ConverterChoice<T extends string | number>({ label, value, options, onChange, disabled }: {
    label: string;
    value: T;
    options: readonly {
        value: T;
        label: string;
    }[];
    onChange: (value: T) => void;
    disabled?: boolean;
}) {
    const ref = useRef<HTMLDivElement>(null), [anchor, setAnchor] = useState<DOMRect | null>(null);
    return <div className="cf-choice" ref={ref}><Row label={label} value={options.find(o => o.value === value)?.label ?? String(value)} chevron disabled={disabled} onClick={() => setAnchor(anchor ? null : ref.current?.getBoundingClientRect() ?? null)}/>
    {anchor && !disabled && <Pop anchor={anchor} label={label} onClose={() => setAnchor(null)}><Rows label={label}>{options.map(o => <Row key={o.value} label={o.label} check={o.value === value} onClick={() => { setAnchor(null); onChange(o.value); }}/>)}</Rows></Pop>}
  </div>;
}
export type VideoPreview = {
    width: number;
    height: number;
    duration: number;
};
export function VideoThumb({ file, onMetadata }: {
    file: File;
    onMetadata?: (info: VideoPreview) => void;
}) {
    const [url, setUrl] = useState(""), [failed, setFailed] = useState(false);
    useEffect(() => { const next = URL.createObjectURL(file); setUrl(next); setFailed(false); return () => URL.revokeObjectURL(next); }, [file]);
    return url && !failed ? <video src={url} muted playsInline preload="metadata" aria-hidden="true" onLoadedMetadata={event => {
            const video = event.currentTarget;
            if (Number.isFinite(video.duration) && video.duration > 0) {
                onMetadata?.({ width: video.videoWidth, height: video.videoHeight, duration: video.duration });
                try {
                    video.currentTime = Math.min(.001, video.duration / 2);
                }
                catch { }
            }
        }} onError={() => setFailed(true)}/>
        : <><SkIcon d={SK.video}/><b>{file.name.split(".").pop()?.slice(0, 5)}</b></>;
}
export function AudioDuration({ file, duration }: {
    file: File;
    duration?: number;
}) {
    const [seconds, setSeconds] = useState<number>();
    useEffect(() => {
        if (duration !== undefined)
            return;
        const audio = document.createElement("audio"), url = URL.createObjectURL(file);
        audio.preload = "metadata";
        audio.onloadedmetadata = () => {
            if (Number.isFinite(audio.duration) && audio.duration > 0)
                setSeconds(audio.duration);
        };
        audio.src = url;
        return () => { audio.onloadedmetadata = null; audio.removeAttribute("src"); audio.load(); URL.revokeObjectURL(url); };
    }, [file, duration]);
    const value = duration ?? seconds;
    return value === undefined ? null : <>{clock(value, false)} · </>;
}
