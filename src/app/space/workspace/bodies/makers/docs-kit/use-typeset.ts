"use client";
import { useEffect, useState } from "react";
export function useTypeset<T>(value: T): T {
    const [settled, setSettled] = useState(value);
    useEffect(() => { const timer = setTimeout(() => setSettled(value), 220); return () => clearTimeout(timer); }, [value]);
    return settled;
}
