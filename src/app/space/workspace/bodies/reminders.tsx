"use client";
import RemindersBody from "./reminders/RemindersBody.tsx";
import type { BodyProps } from "./index.ts";
export default function Body({ wkey }: BodyProps) {
    return <RemindersBody wkey={wkey}/>;
}
