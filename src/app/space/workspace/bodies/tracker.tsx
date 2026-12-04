"use client";
import TrackerBody from "./TrackerBody.tsx";
import type { BodyProps } from "./index.ts";
export default function Body({ wkey }: BodyProps) {
    return <TrackerBody wkey={wkey}/>;
}
