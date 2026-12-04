"use client";
import type { CSSProperties } from "react";
import { TIMER_FACES, type TimerFace } from "../tools.ts";
import { keepKeyboard } from "../phone-viewport.ts";
import { WIcon } from "../WIcon.tsx";
import { CHROME } from "../icons.ts";
export const TIMER_FACE_NAMES: Record<TimerFace, string> = {
    classic: "Classic", flip: "Flip", minimal: "Minimal", digital: "Digital",
    ring: "Ring", bar: "Bar", serif: "Serif",
};
export function TimerFaceDigits({ face, seconds, classic, progress = null, rest = false, description }: {
    face: TimerFace;
    seconds: number;
    classic?: string;
    progress?: number | null;
    rest?: boolean;
    description?: string;
}) {
    const n = Math.max(0, Math.round(seconds));
    const hours = Math.floor(n / 3600), minutes = Math.floor(n % 3600 / 60);
    const pad = (value: number) => String(value).padStart(2, "0");
    const pairs = [...(hours ? [pad(hours)] : []), pad(minutes), pad(n % 60)];
    const time = face === "classic" && classic ? classic : pairs.join(":");
    const circular = face === "classic" || face === "ring";
    const ratio = progress === null ? 0 : Math.max(0, Math.min(1, face === "classic" ? progress : 1 - progress));
    const units = face === "flip" ? pairs.reduce((sum, pair) => sum + pair.length, 0) * .76 + pairs.length * .42
        : time.length * (face === "digital" ? .65 : .72) + .25;
    const style = { "--wm-face-units": units } as CSSProperties;
    return <span className="wm-face-layout" data-face={face} data-rest={rest || undefined} role="img" aria-label={description ? `${time} ${description}` : time}>
    {circular && <svg className="wm-face-ring" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="54" className="wm-dial-bg"/>
      <circle cx="60" cy="60" r="54" pathLength="100" className="wm-dial-fg" strokeDasharray={`${ratio * 100} 100`} visibility={ratio === 0 ? "hidden" : undefined} transform="rotate(-90 60 60)"/>
    </svg>}
    <span className="wm-face-numbers" data-face={face} style={style} aria-hidden="true">
      {face === "flip" ? pairs.map((pair, i) => <span className="wm-flap" key={pairs.length - i}>
        <span className="wm-flap-value" key={pair}>{pair}</span>
      </span>) : face === "digital" ? <span className="wm-digital-value">{time}</span> : <span>{time}</span>}
    </span>
    {face === "bar" && <span className="wm-face-bar" aria-hidden="true"><i style={{ width: `${ratio * 100}%` }}/></span>}
  </span>;
}
export function TimerFacePicker({ face, disabled, onChange }: {
    face: TimerFace;
    disabled: boolean;
    onChange: (face: TimerFace) => void;
}) {
    return <div className="wm-face-settings stu" role="group" aria-label="Clock face">
    <span className="wm-face-settings-label">Clock face</span>
    <div className="wm-face-swatches">
      {TIMER_FACES.map(value => <button key={value} {...keepKeyboard} type="button" className="wm-face-swatch" aria-pressed={face === value} aria-label={`${TIMER_FACE_NAMES[value]} face`} disabled={disabled} onClick={() => onChange(value)}>
        {face === value && <span className="wm-face-check" aria-hidden="true"><WIcon d={CHROME.check}/></span>}
        <span className="wm-face-sample" aria-hidden="true"><TimerFaceDigits face={value} seconds={754} classic="12:34" progress={.38}/></span>
        <span className="wm-face-name">{TIMER_FACE_NAMES[value]}</span>
      </button>)}
    </div>
  </div>;
}
