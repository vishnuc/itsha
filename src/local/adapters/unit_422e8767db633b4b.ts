import { createElement, Fragment } from "react";
export const withTranscript: (body: string, text: string) => string = ((body: string, text: string): string => { return ''; });
export function Transcribe({ audio, ms, onApply, onClose, onHide, voiceNote, allowKeep, onBusyChange, onTranscript }: {
    audio: () => Promise<Blob>;
    ms: number;
    allowKeep?: boolean;
    voiceNote?: boolean;
    onApply: (text: string, keepAudio: boolean) => Promise<string | null>;
    onClose?: () => void;
    onHide?: () => void;
    onBusyChange?: (busy: boolean) => void;
    onTranscript?: (ready: boolean) => void;
}): import("react").JSX.Element { return createElement(Fragment); }
