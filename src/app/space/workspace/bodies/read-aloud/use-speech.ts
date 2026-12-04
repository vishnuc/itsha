"use client";
import { useEffect, useRef, useState } from "react";
import { phraseAt, wordAt, type Phrase, type Word } from "./text.ts";
type Mode = "idle" | "starting" | "playing" | "paused" | "preview";
type Options = {
    text: string;
    parts: Phrase[];
    cursor: number;
    rate: number;
    pitch: number;
    voice?: SpeechSynthesisVoice;
    active: boolean;
    onCursor: (offset: number) => void;
    onReading: () => void;
    onError: (message: string) => void;
    onStatus: (message: string) => void;
};
let owner: symbol | null = null;
const CLAIM = "itsha-read-aloud-speech";
export function useSpeech(options: Options) {
    const latest = useRef(options);
    latest.current = options;
    const identity = useRef(Symbol("reader")), generation = useRef(0), alive = useRef(true);
    const modeRef = useRef<Mode>("idle"), cursor = useRef(options.cursor);
    const utterance = useRef<SpeechSynthesisUtterance | null>(null);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null), watchdog = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [mode, setMode] = useState<Mode>("idle"), [word, setWord] = useState<Word | null>(null);
    const [timing, setTiming] = useState(false);
    const transition = (next: Mode) => {
        modeRef.current = next;
        if (alive.current)
            setMode(next);
    };
    const save = (offset: number) => { cursor.current = offset; latest.current.onCursor(offset); };
    function cancel() {
        generation.current++;
        if (timer.current)
            clearTimeout(timer.current);
        timer.current = null;
        if (watchdog.current)
            clearTimeout(watchdog.current);
        watchdog.current = null;
        if (owner === identity.current) {
            owner = null;
            if (typeof speechSynthesis !== "undefined") {
                speechSynthesis.cancel();
                speechSynthesis.resume();
            }
        }
        utterance.current = null;
    }
    function stop(notice = "") {
        const wasReading = ["playing", "starting"].includes(modeRef.current);
        const wasActive = wasReading || modeRef.current === "preview";
        cancel();
        transition(wasReading || modeRef.current === "paused" ? "paused" : "idle");
        if (wasReading)
            save(cursor.current);
        if (alive.current)
            setWord(null);
        if (notice && wasActive)
            latest.current.onStatus(notice);
    }
    function claim() {
        window.dispatchEvent(new CustomEvent(CLAIM, { detail: identity.current }));
        owner = identity.current;
        speechSynthesis.cancel();
        speechSynthesis.resume();
    }
    function failure(message: string) {
        stop();
        latest.current.onError(message);
    }
    function speak(offset: number, run: number) {
        if (!alive.current || generation.current !== run || owner !== identity.current)
            return;
        const settings = latest.current;
        while (offset < settings.text.length && /\s/.test(settings.text[offset]))
            offset++;
        if (offset >= settings.text.length) {
            save(settings.text.length);
            cancel();
            transition("idle");
            setWord(null);
            settings.onStatus("Finished reading.");
            return;
        }
        const index = phraseAt(settings.parts, offset), part = settings.parts[index];
        if (!part || !settings.voice) {
            failure("No local voice is selected. Refresh voices or choose another language.");
            return;
        }
        const end = part.start + part.text.length, spoken = settings.text.slice(offset, end);
        const item = new SpeechSynthesisUtterance(spoken);
        utterance.current = item;
        item.voice = settings.voice;
        item.lang = settings.voice.lang;
        item.rate = settings.rate;
        item.pitch = settings.pitch;
        save(offset);
        setWord(null);
        transition("starting");
        watchdog.current = setTimeout(() => {
            if (run === generation.current)
                failure("The voice did not start. Try Play again or choose another device voice.");
        }, 12000);
        item.onstart = () => {
            if (run !== generation.current)
                return;
            if (watchdog.current)
                clearTimeout(watchdog.current);
            watchdog.current = null;
            transition("playing");
        };
        item.onboundary = event => {
            if (run !== generation.current || !alive.current || modeRef.current !== "playing")
                return;
            if (event.name !== "word" && event.name !== "")
                return;
            const at = wordAt(spoken, event.charIndex, item.lang, event.charLength);
            if (!at)
                return;
            cursor.current = offset + at.start;
            setTiming(true);
            setWord({ start: offset + at.start, end: offset + at.end });
        };
        item.onend = () => {
            if (run === generation.current) {
                if (watchdog.current)
                    clearTimeout(watchdog.current);
                speak(end, run);
            }
        };
        item.onerror = event => {
            if (run !== generation.current || !alive.current)
                return;
            if (["canceled", "interrupted"].includes(event.error))
                stop("Playback interrupted. Resume when ready.");
            else
                failure(event.error === "not-allowed" ? "This browser needs a direct tap on Play to start speech."
                    : "This device voice could not play. Try another voice or refresh the voice list.");
        };
        try {
            speechSynthesis.speak(item);
        }
        catch {
            failure("Speech could not start. Try another device voice.");
        }
    }
    function play(at?: number) {
        const settings = latest.current;
        if (!settings.active || !settings.voice || !settings.text.trim() || typeof speechSynthesis === "undefined")
            return;
        const next = at ?? (cursor.current >= settings.text.length ? 0 : cursor.current);
        cancel();
        claim();
        settings.onError("");
        settings.onStatus("");
        settings.onReading();
        setTiming(false);
        speak(Math.max(0, Math.min(settings.text.length, next)), generation.current);
    }
    function pause() { stop("Paused."); }
    function seek(at: number) {
        const running = ["playing", "starting"].includes(modeRef.current);
        stop();
        save(at);
        setWord(null);
        latest.current.onStatus("");
        if (running)
            play(at);
    }
    function restart(delay = 0) {
        const running = ["playing", "starting"].includes(modeRef.current) || timer.current !== null;
        stop();
        setWord(null);
        setTiming(false);
        if (running) {
            transition("starting");
            if (delay)
                timer.current = setTimeout(() => { timer.current = null; play(cursor.current); }, delay);
            else
                play(cursor.current);
        }
    }
    function preview() {
        if (modeRef.current === "preview") {
            cancel();
            transition("idle");
            return;
        }
        const settings = latest.current;
        if (!settings.voice || !settings.active || typeof speechSynthesis === "undefined")
            return;
        stop();
        claim();
        settings.onError("");
        settings.onStatus("");
        transition("preview");
        setWord(null);
        const part = settings.parts[phraseAt(settings.parts, cursor.current)];
        const sample = part?.text.trim() || settings.voice.name;
        const cut = sample.lastIndexOf(" ", 180);
        const text = sample.length <= 180 ? sample : sample.slice(0, cut > 80 ? cut : 180);
        const item = new SpeechSynthesisUtterance(text), run = generation.current;
        utterance.current = item;
        item.voice = settings.voice;
        item.lang = settings.voice.lang;
        item.rate = settings.rate;
        item.pitch = settings.pitch;
        const finish = () => {
            if (run === generation.current) {
                cancel();
                transition(cursor.current > 0 ? "paused" : "idle");
            }
        };
        item.onend = finish;
        item.onerror = event => {
            if (run !== generation.current || !alive.current)
                return;
            finish();
            if (!["canceled", "interrupted"].includes(event.error))
                settings.onError("This voice preview could not play. Try another voice.");
        };
        watchdog.current = setTimeout(() => {
            if (run === generation.current) {
                finish();
                settings.onError("The voice preview did not finish. Try another device voice.");
            }
        }, 20000);
        try {
            speechSynthesis.speak(item);
        }
        catch {
            finish();
            settings.onError("The voice preview could not start.");
        }
    }
    useEffect(() => {
        alive.current = true;
        const claimed = (event: Event) => {
            if ((event as CustomEvent<symbol>).detail !== identity.current && ["playing", "starting", "preview"].includes(modeRef.current))
                stop("Paused while another reader plays.");
        };
        const hidden = () => {
            if (document.hidden && ["playing", "starting", "preview"].includes(modeRef.current))
                stop("Paused while this tab is hidden.");
        };
        window.addEventListener(CLAIM, claimed);
        document.addEventListener("visibilitychange", hidden);
        return () => {
            if (["playing", "starting"].includes(modeRef.current))
                save(cursor.current);
            alive.current = false;
            cancel();
            modeRef.current = "idle";
            window.removeEventListener(CLAIM, claimed);
            document.removeEventListener("visibilitychange", hidden);
        };
    }, []);
    useEffect(() => {
        if (!options.active)
            stop("Paused while this app is away.");
    }, [options.active]);
    useEffect(() => {
        if (!["playing", "starting"].includes(modeRef.current))
            cursor.current = options.cursor;
    }, [options.cursor, options.text]);
    return { mode, word, timing, play, pause, stop, seek, restart, preview };
}
