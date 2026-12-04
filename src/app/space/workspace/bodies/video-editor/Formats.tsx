"use client";
import { useEffect, useState } from "react";
import { FormatTiles } from "../studio/Studio.tsx";
export default function VideoFormats({ value, onChange, disabled, width, height, bitrate, frameRate, audio, fixedCodecs = false, label = "Format" }: {
    value: "mp4" | "webm";
    onChange: (value: "mp4" | "webm") => void;
    disabled: boolean;
    width: number;
    height: number;
    bitrate: number;
    frameRate?: number;
    audio?: {
        channels: number;
        rate: number;
        bitrate: number;
    };
    fixedCodecs?: boolean;
    label?: string;
}) {
    const [reasons, setReasons] = useState<Partial<Record<"mp4" | "webm", string>> | null>(null);
    const channels = audio?.channels, rate = audio?.rate, audioBitrate = audio?.bitrate;
    useEffect(() => {
        let alive = true;
        setReasons(null);
        async function inspect() {
            if (typeof VideoEncoder === "undefined") {
                if (alive)
                    setReasons({ mp4: "No video encoder", webm: "No video encoder" });
                return;
            }
            const m = await import("mediabunny");
            const next: Partial<Record<"mp4" | "webm", string>> = {};
            for (const kind of ["mp4", "webm"] as const) {
                const format = kind === "mp4" ? new m.Mp4OutputFormat({ fastStart: false }) : new m.WebMOutputFormat();
                const codecs = kind === "mp4" ? fixedCodecs ? ["avc"] as const : ["avc", "hevc", "av1"] as const : ["vp9", "vp8"] as const;
                let videoOK = false;
                for (const codec of codecs)
                    if (format.getSupportedVideoCodecs().includes(codec) && await m.canEncodeVideo(codec, { width, height, bitrate, frameRate })) {
                        videoOK = true;
                        break;
                    }
                if (!videoOK) {
                    next[kind] = "Size unsupported";
                    continue;
                }
                if (channels && rate && audioBitrate) {
                    const codecs = kind === "mp4" ? fixedCodecs ? ["aac"] as const : ["aac", "opus", "mp3"] as const : ["opus"] as const;
                    let soundOK = false;
                    for (const codec of codecs)
                        if (format.getSupportedAudioCodecs().includes(codec) && await m.canEncodeAudio(codec, { numberOfChannels: channels, sampleRate: rate, bitrate: audioBitrate })) {
                            soundOK = true;
                            break;
                        }
                    if (!soundOK)
                        next[kind] = "Sound unsupported";
                }
            }
            if (alive)
                setReasons(next);
        }
        void inspect().catch(() => {
            if (alive)
                setReasons({});
        });
        return () => { alive = false; };
    }, [width, height, bitrate, frameRate, channels, rate, audioBitrate, fixedCodecs]);
    return <FormatTiles label={label} value={value} disabled={disabled} onChange={onChange} options={[
            { value: "mp4", label: "MP4", hint: reasons === null ? "Checking…" : reasons.mp4 ?? "Most devices", disabled: reasons === null || !!reasons.mp4 },
            { value: "webm", label: "WebM", hint: reasons === null ? "Checking…" : reasons.webm ?? "For the web", disabled: reasons === null || !!reasons.webm }
        ]}/>;
}
