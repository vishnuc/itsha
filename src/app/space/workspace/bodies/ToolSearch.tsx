"use client";
import { useRef } from "react";
import { WIcon } from "../WIcon.tsx";
export default function ToolSearch({ value, onChange, label, count, children, autoFocus = false, onClose }: {
    value: string;
    onChange: (value: string) => void;
    label: string;
    count?: number;
    children?: React.ReactNode;
    autoFocus?: boolean;
    onClose?: () => void;
}) {
    const input = useRef<HTMLInputElement>(null);
    return <div className="tool-search">
    <div className="tool-search-field">
      <WIcon d="M21 21l-5-5M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14"/>
      <input ref={input} autoFocus={autoFocus} data-view-control type="search" aria-label={label} placeholder={label} value={value} onChange={e => onChange(e.target.value)} onKeyDown={e => {
            if (e.key === "Escape" && (value || onClose)) {
                e.preventDefault();
                e.stopPropagation();
                if (value)
                    onChange("");
                else
                    onClose?.();
            }
        }}/>
      {value && <button data-view-control type="button" aria-label={`Clear ${label.toLowerCase()}`} onClick={() => { onChange(""); input.current?.focus(); }}><WIcon d="M6 6l12 12M18 6 6 18"/></button>}
    </div>
    {value.trim() && count !== undefined && <span className="tool-search-count" role="status">{count} found</span>}
    {children}
  </div>;
}
