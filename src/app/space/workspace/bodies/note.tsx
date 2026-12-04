"use client";
import NoteBody from "./NoteBody.tsx";
import type { BodyProps } from "./index.ts";
export default function Body({ wkey }: BodyProps) {
    return <NoteBody wkey={wkey}/>;
}
