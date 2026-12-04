"use client";
import LayoutBody from "../layout-kit/LayoutBody.tsx";
import { readFlyer } from "./model.ts";
export default function FlyerBody() {
    return <LayoutBody kind="flyer" read={readFlyer}/>;
}
