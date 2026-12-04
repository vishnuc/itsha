"use client";
import TimerBody from "./TimerBody.tsx";
import type { BodyProps } from "./index.ts";
export default function Body({ wkey }: BodyProps) {
    return <TimerBody wkey={wkey}/>;
}
