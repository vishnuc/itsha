"use client";
import ListBody from "./ListBody.tsx";
import type { BodyProps } from "./index.ts";
export default function Body({ wkey }: BodyProps) {
    return <ListBody kind="grocery" wkey={wkey}/>;
}
