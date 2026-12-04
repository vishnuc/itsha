import type { LocalUtilityKey } from "../../app/space/workspace/local-utilities.ts";
type Common = {
    action: "configure" | "export" | "run" | "play" | "pause";
    attachment_ids?: string[];
};
type Resize = {
    mode: "keep";
} | {
    mode: "fit";
    width: number;
    height: number;
} | {
    mode: "percent";
    percent: number;
};
type UtilityArguments = {
    photoedit: Common & {
        crop?: "center_square";
        width?: number;
        height?: number;
        format?: "jpeg" | "png" | "webp";
        quality?: number;
        rotation?: 0 | 90 | 180 | 270;
        flip?: "horizontal" | "vertical";
    };
    pdftools: Common & {
        merge?: boolean;
        rotate?: 0 | 90 | 180 | 270;
        pages?: "all" | number[];
        format?: "pdf" | "png" | "jpeg";
        split?: boolean;
    };
    videoedit: Common & {
        start?: number;
        end?: number;
        ratio?: "Free" | "1:1" | "4:5" | "9:16" | "16:9" | "4:3";
        resolution?: "Original" | "1080p" | "720p" | "480p";
        format?: "mp4" | "webm";
        rotation?: 0 | 90 | 180 | 270;
        mute?: boolean;
        volume?: number;
    };
    audioedit: Common & {
        start?: number;
        end?: number;
        fade_in?: number;
        fade_out?: number;
        format?: "wav" | "mp3" | "m4a" | "ogg";
        bitrate?: number;
        channels?: 1 | 2;
        volume?: number;
        speed?: number;
    };
    imageconvert: Common & {
        format?: "jpeg" | "png" | "webp" | "gif" | "bmp" | "ico" | "tiff";
        quality?: number;
        resize?: Resize;
        background?: string;
        keep_name?: boolean;
    };
    videoconvert: Common & {
        format?: "mp4" | "webm" | "mov" | "mkv" | "gif" | "m4a" | "mp3" | "wav" | "ogg" | "webm-audio";
        resolution?: "Original" | "1080p" | "720p" | "480p";
        quality?: "Low" | "Medium" | "High";
        start?: number;
        end?: number;
        mute?: boolean;
        volume?: number;
        frame_rate?: number;
    };
    audioconvert: Common & {
        format?: "wav" | "mp3" | "m4a" | "ogg" | "webm" | "flac";
        bitrate?: number;
        bits?: 16 | 24;
        sample_rate?: 0 | 44100 | 48000;
        channels?: 0 | 1 | 2;
        metadata?: "strip" | "keep";
    };
    docconvert: Common & {
        format?: "pdf" | "docx" | "txt" | "md" | "html" | "csv" | "tsv" | "xlsx" | "json" | "images";
        paper?: "a4" | "letter";
        margin?: number;
        image_format?: "png" | "jpeg";
        dpi?: 72 | 150 | 300;
        mode?: "editable" | "exact";
    };
    collage: Common & {
        count?: number;
        layout?: "Grid" | "Mosaic" | "Strip" | "Rows" | "Feature top" | "Feature right";
        ratio?: "1:1" | "4:5" | "16:9" | "9:16" | "A4";
        spacing?: number;
        radius?: number;
        background?: string;
        format?: "JPG" | "PNG";
        long_edge?: 1200 | 2400 | 3600;
        assign_in_order?: boolean;
    };
    passport: Common & {
        width_mm?: number;
        height_mm?: number;
        dpi?: number;
        copies?: number;
        sheet?: "4 × 6 in" | "10 × 15 cm";
        background?: string;
        format?: "JPG" | "PNG" | "PDF";
        crop?: "center";
    };
    slideshow: Common & {
        duration?: number;
        ratio?: "16:9" | "9:16" | "1:1";
        resolution?: "720p" | "1080p";
        transition?: "cut" | "fade" | "slide";
        zoom?: boolean;
        format?: "mp4" | "webm";
        music_attachment_id?: string;
        volume?: number;
        music_start?: number;
    };
    eraser: Common & {
        mask: "current";
        quote_id?: string;
    };
    scanner: Common & {
        detect_edges?: boolean;
        filter?: "Original" | "Grey" | "Black & white" | "Enhance";
        rotation?: 0 | 90 | 180 | 270;
        format?: "pdf" | "images";
        paper?: "A4" | "Letter" | "Fit";
    };
    readaloud: Common & {
        text?: string;
        rate?: number;
        pitch?: number;
        voice?: "current";
        follow?: boolean;
    };
};
export type LocalInputExpectation = {
    fingerprint: string;
    count: number;
};
export type LocalUtilityCommand = {
    [K in LocalUtilityKey]: {
        name: K;
        arguments: UtilityArguments[K];
        expected_input?: LocalInputExpectation;
    };
}[LocalUtilityKey];
export type AudioPanelCommand = {
    name: "affirmations";
    arguments: {
        action: "configure" | "play" | "pause";
        recording_ids?: string[];
        playlist_id?: string;
        name?: string;
        gap?: number;
    };
    expected_input?: LocalInputExpectation;
} | {
    name: "local_4e904c2bdd61";
    arguments: {
        action: "draft" | "run";
        text?: string;
        mood?: string;
        voice?: "current";
        pace?: number;
        quote_id?: string;
    };
    expected_input?: LocalInputExpectation;
} | {
    name: "transcript";
    arguments: {
        action: "prepare" | "run" | "insert";
        attachment_ids?: string[];
        quote_id?: string;
        append?: boolean;
    };
    expected_input?: LocalInputExpectation;
};
export type LocalPanelCommand = LocalUtilityCommand | AudioPanelCommand | {
    name: "local_3ec6ad02863c";
    arguments: {
        action: "draft";
        text: string;
        attachment_ids?: string[];
    };
    expected_input?: LocalInputExpectation;
} | {
    name: "playback";
    arguments: {
        action: "play" | "pause" | "seek";
        seconds?: number;
    };
    expected_input?: LocalInputExpectation;
};
export function validateLocalPanelCommand(raw: unknown): {
    command: LocalPanelCommand;
} | {
    error: string;
} { return { command: {} as LocalPanelCommand }; }
export const LOCAL_PANEL_COMMAND_NAMES: (LocalUtilityKey | "local_3ec6ad02863c" | "playback" | AudioPanelCommand["name"])[] = ([]);
export const LOCAL_PANEL_COMMAND_SCHEMA: {
    type: string;
    additionalProperties: boolean;
    properties: {
        name: {
            type: string;
            enum: ("transcript" | "photoedit" | "pdftools" | "videoedit" | "audioedit" | "imageconvert" | "videoconvert" | "audioconvert" | "docconvert" | "collage" | "passport" | "slideshow" | "eraser" | "scanner" | "readaloud" | "affirmations" | "local_4e904c2bdd61" | "local_3ec6ad02863c" | "playback")[];
        };
        arguments: {
            type: string;
            description: string;
        };
    };
    required: string[];
} = ({ type: '', additionalProperties: false, properties: { name: { type: '', enum: [] }, arguments: { type: '', description: '' } }, required: [] });
export const localPanelCommandFields: (name: string) => {
    fields_note: string;
    fields: {
        [k: string]: string | readonly unknown[];
    };
    attachment_ids: string | readonly unknown[];
    action_note?: string | undefined;
    actions: readonly string[];
} | null = ((name: string): {
    fields_note: string;
    fields: {
        [k: string]: string | readonly unknown[];
    };
    attachment_ids: string | readonly unknown[];
    action_note?: string | undefined;
    actions: readonly string[];
} | null => { return null; });
export function localPanelInputKind(command: {
    name?: unknown;
    arguments?: unknown;
}): string | null { return null; }
export {};
