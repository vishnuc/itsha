"use client";
import type { ReactNode } from "react";
import { isPublicView } from "../public/public-mode.ts";
export function EditorNotice({ children, fallback = null }: {
    children: ReactNode;
    fallback?: ReactNode;
}) {
    return isPublicView() ? fallback : children;
}
