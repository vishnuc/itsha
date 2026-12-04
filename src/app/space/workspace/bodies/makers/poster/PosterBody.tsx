"use client";
import LayoutBody from "../layout-kit/LayoutBody.tsx";
import { readPoster } from "./model.ts";
export default function PosterBody() {
    return <LayoutBody kind="poster" read={readPoster}/>;
}
