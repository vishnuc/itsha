"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { WIcon } from "../../WIcon.tsx";
import { NI } from "./icons.ts";
import { Slider } from "../studio/Studio.tsx";
import { clock, pause, play, position, seek, serverSnapshot, snapshot, subscribe, type NoteAudio } from "../../../../../local/adapters/unit_6dcd04af9482eeee.ts";
import { useWidget } from "../../widget-context.tsx";
import { visibleInterval } from "../../visible-work.ts";
function usePlayback(id: string) {
    const s = useSyncExternalStore(subscribe, snapshot, serverSnapshot), mine = s.id === id;
    const widget = useWidget(), visible = widget?.visible ?? widget?.active ?? true;
    const [, tick] = useState(0);
    useEffect(() => {
        if (!mine || !s.playing || !visible)
            return;
        const frame = () => {
            const at = position().at, step = s.clip ? Math.floor((at / s.clip) * 600) : Math.floor(at * 10);
            tick(step * 1e4 + Math.floor(at));
        };
        return visibleInterval(frame, 100, true);
    }, [mine, s.playing, s.clip, visible]);
    return { s, mine, at: mine ? position(s).at : 0 };
}
function Toggle({ audio, label }: {
    audio: NoteAudio;
    label: string;
}) {
    const s = useSyncExternalStore(subscribe, snapshot, serverSnapshot), on = s.id === audio.id && s.playing;
    return <button type="button" className="wn-play" data-view-control aria-label={on ? `Pause ${label}` : `Play ${label}`} aria-pressed={on} onClick={e => {
            e.stopPropagation();
            if (on)
                pause();
            else
                void play(audio);
        }}>
    <WIcon d={on ? "M8 5v14M16 5v14" : "M8 5.5v13l11-6.5z"} className={on ? "" : "wn-play-tri"}/>
  </button>;
}
export function AudioChip({ audio, label }: {
    audio: NoteAudio;
    label: string;
}) {
    const { s, mine, at } = usePlayback(audio.id), total = mine && s.clip ? s.clip : audio.ms / 1000;
    return <div className="wn-chip" onClick={e => e.stopPropagation()}>
    <Toggle audio={audio} label={label}/>
    <span className="wn-chip-bar" aria-hidden="true"><i style={{ transform: `scaleX(${total ? Math.min(1, at / total) : 0})` }}/></span>
    <span className="wn-chip-t">{mine && s.loading ? "Loading…" : mine && s.error ? "Unavailable"
            : `${mine && (s.playing || at > 0) ? `${clock(at)} / ` : ""}${clock(total)}`}</span>
  </div>;
}
export function PagePlayer({ audio, label, onRemove, onTranscribe }: {
    audio: NoteAudio;
    label: string;
    onRemove?: () => void;
    onTranscribe?: () => void;
}) {
    const { s, mine, at } = usePlayback(audio.id), total = mine && s.clip ? s.clip : audio.ms / 1000;
    return <section className="wn-player" aria-label="Recording">
    <div className="wn-player-row">
      <Toggle audio={audio} label={label}/>
      <Slider bare label="Position" min={0} max={Math.max(0.1, total)} step={0.05} value={Math.min(at, total)} inputProps={{ "aria-label": "Position", "aria-valuetext": `${clock(at)} of ${clock(total)}`, ...{ "data-view-control": true } }} onChange={value => seek(audio, value)}/>
      <span className="wn-player-t">{mine && s.loading ? "Loading…" : `${clock(at)} / ${clock(total)}`}</span>
    </div>
    <div className="wn-player-row wn-player-sub">
      <span className="wn-player-state" aria-live="polite">{mine && s.error ? s.error : "Voice recording"}</span>
      {onTranscribe && <button type="button" className="wn-pill" onClick={onTranscribe}><WIcon d={NI.transcript}/>Transcribe</button>}
      {onRemove && <button type="button" className="wn-tool wn-del" title="Remove recording" aria-label="Remove recording" onClick={onRemove}><WIcon d={NI.trash}/></button>}
    </div>
  </section>;
}
