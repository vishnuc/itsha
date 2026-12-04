import { useLayoutEffect, useRef } from "react";
import { SpaceLayoutIcon } from "./SpaceLayoutIcon.tsx";
import { WIcon } from "./WIcon.tsx";
import type { SpaceState } from "./space-state.ts";
import { placeTouchTip } from "./touch-tip.ts";
export function SpaceDragPreview({ name, state, position, axis }: {
    name: string;
    state?: Pick<SpaceState, "layout" | "floats" | "mode">;
    position: {
        x: number;
        y: number;
        width: number;
        pointerType: string;
    };
    axis: "x" | "y";
}) {
    const ref = useRef<HTMLDivElement>(null);
    const hand = position.pointerType !== "mouse";
    useLayoutEffect(() => {
        if (hand)
            placeTouchTip(ref.current, position.x, position.y);
    }, [hand, position.x, position.y, name]);
    const viewport = window.visualViewport;
    const left = viewport?.offsetLeft ?? 0, top = viewport?.offsetTop ?? 0;
    const viewWidth = viewport?.width ?? window.innerWidth, viewHeight = viewport?.height ?? window.innerHeight;
    const width = Math.min(position.width, Math.max(120, viewWidth - 16));
    const x = position.x + 16;
    const y = position.y + 16;
    return <div ref={ref} className="workspace-drag-preview" data-axis={axis} aria-hidden="true" style={hand ? { width, left: 0, top: 0 } : {
            width,
            left: Math.max(left + 8, Math.min(x, left + viewWidth - width - 8)),
            top: Math.max(top + 8, Math.min(y, top + viewHeight - 64)),
        }}>
    <SpaceLayoutIcon state={state} className="workspace-drag-layout"/>
    <div className="workspace-drag-copy"><strong>{name}</strong><span>Move space</span></div>
    <WIcon className="workspace-drag-grip" d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01"/>
  </div>;
}
