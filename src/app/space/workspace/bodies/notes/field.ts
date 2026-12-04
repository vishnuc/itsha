export type NoteField = HTMLElement & {
    readonly value: string;
    readonly selectionStart: number;
    readonly selectionEnd: number;
    setSelectionRange(start: number, end: number): void;
    replaceNoteText?: (from: number, to: number, text: string, start: number, end: number) => void;
    revealNoteSelection?: () => void;
    noteComposing?: () => boolean;
};
export type NoteKeyEvent = {
    key: string;
    metaKey: boolean;
    ctrlKey: boolean;
    shiftKey: boolean;
    altKey: boolean;
    currentTarget: NoteField;
    nativeEvent: {
        isComposing: boolean;
    };
    preventDefault: () => void;
};
export function noteField(target: EventTarget | null): NoteField | null {
    if (target instanceof HTMLTextAreaElement)
        return target;
    if (!(target instanceof Element))
        return null;
    if (target.closest("button"))
        return null;
    const host = target.closest<HTMLElement>(".wn-live-input");
    return host && "setSelectionRange" in host ? host as NoteField : null;
}
