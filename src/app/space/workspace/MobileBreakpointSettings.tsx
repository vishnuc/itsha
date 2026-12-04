"use client";
import { InfoTip } from "./InfoTip.tsx";
import { Slider } from "./bodies/studio/Studio.tsx";
import { useId, useRef, useState } from "react";
import { MOBILE_BP_MAX, workspaceBreakpointFloor, workspaceDevice } from "../../../lib/space-chrome-hint.ts";
export type MobileBreakpointSettingsProps = {
    bp: number;
    shellW: number;
    onBp: (n: number) => void;
};
export function MobileBreakpointSettings({ bp, onBp }: MobileBreakpointSettingsProps) {
    const id = useId();
    const [draft, setDraft] = useState<number | null>(null);
    const dragging = useRef(false);
    const commit = (value: number) => { dragging.current = false; setDraft(null); onBp(value); };
    return (<section className="ms-sec ms-breakpoint">
      <div className="set-group">
        <div className="workspace-setting-label"><label className="set-glabel" htmlFor={id}>Tab layout width</label><InfoTip label="Tab layout width">{() => "Below this space width, use Tabbed. At this width and above, use your chosen Tiled, Floating or Deck layout. A full-app Tabbed choice stays Tabbed at every width. This setting applies only to this device."}</InfoTip></div>
        <div className="set-range set-range-wide">
          <Slider bare label="Tab layout width" min={workspaceBreakpointFloor(workspaceDevice())} max={MOBILE_BP_MAX} value={draft ?? bp} onChange={value => {
            if (dragging.current)
                setDraft(value);
            else
                commit(value);
        }} inputProps={{ id,
            onPointerDown: e => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); },
            onPointerUp: e => commit(Number(e.currentTarget.value)),
            onPointerCancel: () => { dragging.current = false; setDraft(null); },
            onBlur: e => {
                if (dragging.current)
                    commit(Number(e.currentTarget.value));
            } }}/>
          <em>{draft ?? bp}</em>
        </div>
      </div>
    </section>);
}
