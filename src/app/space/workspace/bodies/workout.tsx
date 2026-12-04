"use client";
import { lazy, Suspense, useEffect, useState } from "react";
import { ToolFrame } from "./ToolFrame.tsx";
import { act } from "./tools-api.ts";
import { toolOf } from "../modules.ts";
import { instanceOf, legacyRef } from "../tools.ts";
import { subscribeTools } from "../tools-store.ts";
import type { BodyProps } from "./index.ts";
const WorkoutBody = lazy(() => import("./WorkoutBody.tsx"));
const WeeklyWorkoutBody = lazy(() => import("./weekly/WeeklyWorkoutBody.tsx"));
const TRACK_KEY = /^workout:(t_[a-z0-9]{1,40})~w_([0-9a-f-]{36})$/;
export default function Body({ wkey }: BodyProps) {
    const track = TRACK_KEY.exec(wkey);
    if (track)
        return <TrackPanel key={wkey} toolKey={`workout:${track[1]}`} workoutId={track[2]}/>;
    return <Chooser key={wkey} wkey={wkey}/>;
}
function TrackPanel({ toolKey, workoutId }: {
    toolKey: string;
    workoutId: string;
}) {
    const wait = <ToolFrame kind="workout" toolId={instanceOf(toolKey)}><div style={{ minHeight: 160 }} aria-busy="true"/></ToolFrame>;
    return <Suspense fallback={wait}><WeeklyWorkoutBody wkey={toolKey} trackId={workoutId}/></Suspense>;
}
function Chooser({ wkey }: BodyProps) {
    const toolId = instanceOf(wkey);
    const inRef = toolOf(wkey) ?? legacyRef("workout");
    const [attempt, setAttempt] = useState(0), [loadError, setLoadError] = useState(false);
    const [layout, setLayout] = useState<"weekly" | "sessions" | null>(toolId ? null : "sessions");
    useEffect(() => {
        if (!toolId)
            return;
        let settled = false, reading = false;
        const decide = (l: "weekly" | "sessions") => {
            if (!settled) {
                settled = true;
                setLayout(l);
            }
        };
        const off = subscribeTools((st) => {
            if (settled)
                return;
            const t = st.tools.find((x) => x.id === toolId);
            if (t?.options)
                decide(t.options.layout === "weekly" ? "weekly" : "sessions");
            else if (st.loaded && !reading) {
                reading = true;
                void act({ do: "read", tool: "workout", in: inRef }).then((r) => {
                    if (settled)
                        return;
                    if (!r) {
                        setLoadError(true);
                        return;
                    }
                    decide(r.data.layout === "weekly" || (r.data.tool as {
                        options?: {
                            layout?: string;
                        };
                    } | undefined)?.options?.layout === "weekly" ? "weekly" : "sessions");
                });
            }
        });
        return () => { settled = true; off(); };
    }, [toolId, inRef, attempt]);
    const wait = <ToolFrame kind="workout" toolId={toolId}><div style={{ minHeight: 160 }} aria-busy="true"/></ToolFrame>;
    if (!layout && loadError)
        return <ToolFrame kind="workout" toolId={toolId}><div style={{ padding: 16 }} role="status"><p>Couldn’t load this workout planner.</p><button type="button" className="tw-btn tw-btn-primary tool-home-retry" onClick={() => { setLoadError(false); setAttempt(n => n + 1); }}>Retry</button></div></ToolFrame>;
    if (!layout)
        return wait;
    if (layout === "weekly")
        return <Suspense fallback={wait}><WeeklyWorkoutBody wkey={wkey}/></Suspense>;
    return <Suspense fallback={wait}><WorkoutBody wkey={wkey}/></Suspense>;
}
