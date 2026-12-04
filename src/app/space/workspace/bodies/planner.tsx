"use client";
import PlannerBody from "./PlannerBody.tsx";
import type { BodyProps } from "./index.ts";
export default function Body({ wkey }: BodyProps) {
    return <PlannerBody wkey={wkey}/>;
}
