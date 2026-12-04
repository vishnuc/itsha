"use client";
let viewOnly = false;
export const isViewOnly = () => viewOnly;
export function setViewOnly(on: boolean) { viewOnly = on; }
