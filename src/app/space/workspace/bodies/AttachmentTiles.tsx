"use client";
import { memo, useEffect, useState } from "react";
import { CHROME } from "../icons.ts";
import { keepKeyboard } from "../phone-viewport.ts";
import { WIcon } from "../WIcon.tsx";
import "../../../../local/adapters/unit_87b3236be5ca2bcd.css";
export type AttachmentTile = {
    id: string;
    name: string;
    type?: string;
    thumbnail?: Blob | string;
    preparing?: boolean;
    progress?: number;
    error?: string;
};
const documentIcon = "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6";
const fileIcons = {
    document: `${documentIcon} M8 13h8 M8 17h6`,
    spreadsheet: `${documentIcon} M8 12h8v6H8z M12 12v6 M8 15h8`,
    presentation: `${documentIcon} M8 12h8v5H8z M12 17v3`,
    code: `${documentIcon} M10 12l-3 3 3 3 M14 12l3 3-3 3`,
    video: `${documentIcon} M10 12l6 3-6 3z`,
};
function fileKind(name: string, type = ""): keyof typeof fileIcons {
    const extension = name.split(".").pop()?.toLowerCase() ?? "";
    if (/^(csv|tsv|xls|xlsx|ods)$/.test(extension) || /spreadsheet|csv|excel/.test(type))
        return "spreadsheet";
    if (/^(ppt|pptx|odp|key)$/.test(extension) || /presentation|powerpoint/.test(type))
        return "presentation";
    if (/^(json|js|jsx|ts|tsx|html|css|py|rb|go|rs|swift|kt|sh|xml|yaml|yml)$/.test(extension))
        return "code";
    if (type.startsWith("video/") || /^(mp4|mov|webm|mkv)$/.test(extension))
        return "video";
    return "document";
}
export function attachmentErrorLabel(reason: string) {
    if (/under .*MB|too (large|long|detailed)|smaller image/.test(reason))
        return "Too large";
    if (/unsupported|Choose a JPEG|does not accept|not a plain text/.test(reason))
        return "Unsupported file";
    if (/empty/.test(reason))
        return "Empty file";
    return "Could not prepare";
}
function useThumbnail(source: AttachmentTile["thumbnail"]) {
    const [preview, setPreview] = useState<{
        source: typeof source;
        url: string;
    } | null>(null);
    useEffect(() => {
        if (!source)
            return;
        let blob: Blob;
        if (typeof source === "string") {
            if (!source.startsWith("data:")) {
                setPreview({ source, url: source });
                return;
            }
            try {
                const comma = source.indexOf(","), header = source.slice(0, comma);
                const data = source.slice(comma + 1);
                const bytes = header.includes(";base64") ? atob(data) : decodeURIComponent(data);
                blob = new Blob([Uint8Array.from(bytes, c => c.charCodeAt(0))], { type: header.slice(5).split(";")[0] });
            }
            catch {
                return;
            }
        }
        else
            blob = source;
        const url = URL.createObjectURL(blob);
        setPreview({ source, url });
        return () => URL.revokeObjectURL(url);
    }, [source]);
    return preview && preview.source === source ? preview.url : undefined;
}
const Tile = memo(function Tile({ item, onRemove, disabled }: {
    item: AttachmentTile;
    onRemove: (id: string) => void;
    disabled?: boolean;
}) {
    const thumbnail = useThumbnail(item.thumbnail), kind = fileKind(item.name, item.type);
    const state = item.error ? "error" : item.preparing ? "preparing" : "ready";
    const errorLabel = item.error ? attachmentErrorLabel(item.error) : undefined;
    const progress = Math.max(0, Math.min(100, Math.round(item.progress ?? 0)));
    return <div className="attachment-tile" data-state={state} data-image={!!item.thumbnail} data-kind={kind} data-progress={item.progress !== undefined} role="group" aria-label={item.name} title={errorLabel ? `${item.name}: ${errorLabel}` : item.name}>
    {thumbnail ? <img src={thumbnail} alt="" draggable={false} decoding="async"/> : <span className="attachment-tile-file" aria-hidden="true">
      <WIcon d={fileIcons[kind]}/><span>{item.name}</span>
    </span>}
    {(item.progress !== undefined || item.error) && <svg className="attachment-tile-ring" viewBox="0 0 56 56" aria-hidden="true">
      <rect x="1" y="1" width="54" height="54" pathLength="100" strokeDasharray="100" strokeDashoffset={item.error ? 0 : 100 - progress}/>
    </svg>}
    {errorLabel && <span className="attachment-tile-error" role="status">{errorLabel}</span>}
    <button type="button" className="attachment-tile-remove" disabled={disabled} aria-label={`Remove ${item.name}`} aria-description={errorLabel || (item.preparing ? "Preparing attachment" : undefined)} title={`Remove ${item.name}${errorLabel ? `: ${errorLabel}` : ""}`} {...keepKeyboard} onMouseDown={event => event.preventDefault()} onClick={() => onRemove(item.id)}>
      {item.progress !== undefined && <span className="attachment-tile-percent" aria-hidden="true">{progress}%</span>}
      <WIcon d={CHROME.close}/>
    </button>
    {item.preparing && <span className="attachment-tile-sr" role="progressbar" aria-label={`Preparing ${item.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={item.progress === undefined ? undefined : progress}/>}
  </div>;
});
export function SentFiles({ names }: {
    names: readonly string[];
}) {
    return <span className="sent-files" role="group" aria-label="Attached files">
    {names.map((name, n) => <span className="sent-file" key={n} title={name}><WIcon d={fileIcons[fileKind(name)]}/><span>{name}</span></span>)}
  </span>;
}
export function AttachmentTiles({ items, onRemove, disabled }: {
    items: AttachmentTile[];
    onRemove: (id: string) => void;
    disabled?: boolean;
}) {
    if (!items.length)
        return null;
    return <div className="attachment-tiles" role="group" aria-label="Attachments" {...keepKeyboard} onMouseDown={event => event.preventDefault()}>
    {items.map(item => <Tile key={item.id} item={item} onRemove={onRemove} disabled={disabled}/>)}
  </div>;
}
