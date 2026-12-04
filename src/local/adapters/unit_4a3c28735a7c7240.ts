import { createElement as _ossCreate, Fragment as _ossFragment } from "react";
import { type ClipboardEvent, type DragEvent } from "react";
import { type AttachmentTile } from "../../app/space/workspace/bodies/AttachmentTiles.tsx";
export function local_5770892d0936({ acceptsImages, disabled, setDraft, onError, pasteHint, large }: {
    acceptsImages: boolean;
    disabled: boolean;
    setDraft: React.Dispatch<React.SetStateAction<string>>;
    onError: (s: string) => void;
    large?: boolean;
    pasteHint?: string;
}): {
    attachment: {
        src: string;
        label: string;
    } | null;
    setAttachment: (value: React.SetStateAction<{
        src: string;
        label: string;
    } | null>) => void;
    loading: boolean;
    clear: () => void;
    over: boolean;
    tiles: AttachmentTile[];
    failed: boolean;
    open: () => void;
    pasteProps: {
        onPaste: (e: ClipboardEvent<HTMLTextAreaElement>) => void;
    };
    picker: import("react").JSX.Element | null;
    dropProps: {
        onDragOver: (e: DragEvent) => void;
        onDragLeave: (e: DragEvent) => void;
        onDrop: (e: DragEvent) => undefined;
    };
    button: import("react").JSX.Element | null;
    preview: import("react").JSX.Element;
} { return { attachment: null, setAttachment: (..._unused) => { }, loading: false, clear: (..._unused) => { }, over: false, tiles: [], failed: false, open: (..._unused) => { }, pasteProps: { onPaste: (..._unused) => { } }, picker: null, dropProps: { onDragOver: (..._unused) => { }, onDragLeave: (..._unused) => { }, onDrop: (..._unused) => (undefined) }, button: null, preview: _ossCreate(_ossFragment) }; }
