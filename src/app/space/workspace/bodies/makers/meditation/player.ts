"use client";
import { useEffect, useRef, useState } from "react";
import { approximateSeconds, scriptSegments, type Segment } from "./scripts.ts";
import { SessionSound } from "./sound.ts";
import { subscribeNamespace } from "../../../persist.ts";
import type { MeditationSession } from "./model.ts";
export type PlayerState = {
    status: "idle" | "starting" | "playing" | "paused" | "done" | "error";
    elapsed: number;
    duration: number;
    text: string;
    error: string;
    notice: string;
};
const empty = (): PlayerState => ({ status: "idle", elapsed: 0, duration: 0, text: "", error: "", notice: "" });
type Settings = {
    rate: number;
    pitch: number;
    voice: string;
    noise: boolean;
    bell: boolean;
};
let owner: SessionPlayer | null = null;
class SessionPlayer {
    state = empty();
    private generation = 0;
    private segments: Segment[] = [];
    private index = 0;
    private sound: SessionSound | null = null;
    private tick: ReturnType<typeof setInterval> | null = null;
    private wait: ReturnType<typeof setTimeout> | null = null;
    private closeBell: ReturnType<typeof setTimeout> | null = null;
    private remaining = 0;
    private deadline = 0;
    private last = 0;
    private nextOnResume = false;
    private utterance: SpeechSynthesisUtterance | null = null;
    private startedSpeech = false;
    private spokenAt = 0;
    private settings: Settings = { rate: 1, pitch: 1, voice: "", noise: false, bell: true };
    private startReceipt: {
        resolve: (result: {
            ok: boolean;
            error?: string;
        }) => void;
        timer: ReturnType<typeof setTimeout>;
        signal: AbortSignal;
        abort: () => void;
    } | null = null;
    private finishStart(ok: boolean, error?: string) {
        const receipt = this.startReceipt;
        this.startReceipt = null;
        if (!receipt)
            return;
        clearTimeout(receipt.timer);
        receipt.signal.removeEventListener("abort", receipt.abort);
        receipt.resolve({ ok, ...(error ? { error } : {}) });
    }
    private watchStart(receipt: {
        signal: AbortSignal;
        resolve: (result: {
            ok: boolean;
            error?: string;
        }) => void;
    }) {
        if (receipt.signal.aborted) {
            receipt.resolve({ ok: false, error: "Playback was canceled." });
            return false;
        }
        const abort = () => this.stop();
        const timer = setTimeout(() => this.fail("This browser did not start device speech. Tap Play in the meditation app."), 12000);
        this.startReceipt = { ...receipt, abort, timer };
        receipt.signal.addEventListener("abort", abort, { once: true });
        return true;
    }
    constructor(private change: (s: PlayerState) => void, private finished: (seconds: number) => void) { }
    private publish(patch: Partial<PlayerState>) { this.state = { ...this.state, ...patch }; this.change(this.state); }
    private time() {
        const now = performance.now();
        if (this.state.status === "playing")
            this.state.elapsed += Math.max(0, now - this.last) / 1000;
        this.last = now;
    }
    stop(notify = true) {
        this.finishStart(false, "Playback was stopped before speech started.");
        this.startedSpeech = false;
        this.generation++;
        if (this.tick)
            clearInterval(this.tick);
        if (this.wait)
            clearTimeout(this.wait);
        if (this.closeBell)
            clearTimeout(this.closeBell);
        this.tick = null;
        this.wait = null;
        this.closeBell = null;
        this.utterance = null;
        this.nextOnResume = false;
        this.remaining = 0;
        if (owner === this) {
            owner = null;
            if (typeof speechSynthesis !== "undefined")
                speechSynthesis.cancel();
        }
        this.sound?.close();
        this.sound = null;
        this.state = empty();
        if (notify)
            this.change(this.state);
    }
    fail(message: string) { const before = this.state; this.finishStart(false, message); this.stop(false); this.publish({ ...before, status: "error", error: message }); }
    async play(session: MeditationSession, settings: Settings, receipt?: {
        signal: AbortSignal;
        resolve: (result: {
            ok: boolean;
            error?: string;
        }) => void;
    }) {
        this.stop(false);
        owner?.stop();
        if (receipt && !this.watchStart(receipt))
            return;
        if (typeof speechSynthesis === "undefined" || typeof SpeechSynthesisUtterance === "undefined") {
            this.fail("Device speech is unavailable in this browser. You can still read the script below.");
            return;
        }
        if (speechSynthesis.speaking || speechSynthesis.paused) {
            this.fail("Another app is reading aloud. Stop that playback before starting this session.");
            return;
        }
        if (!speechSynthesis.getVoices().some(v => v.localService)) {
            this.fail("No local device voices are available yet. Install or enable a voice in your device settings, then try Play again.");
            return;
        }
        this.segments = scriptSegments(session.script);
        this.index = 0;
        this.settings = settings;
        if (!this.segments.some(s => s.text)) {
            this.fail("Add some words to the script before playing.");
            return;
        }
        owner = this;
        const generation = this.generation;
        this.publish({ ...empty(), status: "starting", duration: approximateSeconds(session.script, settings.rate) });
        if (settings.bell || settings.noise) {
            this.sound = new SessionSound();
            try {
                await this.sound.open();
            }
            catch (e) {
                if (generation !== this.generation)
                    return;
                this.sound?.close();
                this.sound = null;
                this.publish({ notice: e instanceof Error ? e.message : "Generated sound is unavailable. The voice will still play." });
            }
        }
        if (generation !== this.generation)
            return;
        try {
            this.sound?.background(settings.noise);
            if (settings.bell)
                this.sound?.bell();
        }
        catch {
            this.sound?.close();
            this.sound = null;
            this.publish({ notice: "Generated sound is unavailable. The device voice will still play." });
        }
        this.last = performance.now();
        this.publish({ status: "playing" });
        this.tick = setInterval(() => {
            this.time();
            if (this.state.status === "playing" && this.utterance && performance.now() - this.spokenAt > Math.max(60000, (this.utterance.text.length / (8 * this.settings.rate) + 30) * 1000)) {
                this.fail("The device voice stopped responding. Press Play to start again, or choose another voice.");
                return;
            }
            this.publish({ elapsed: this.state.elapsed });
        }, 1000);
        this.next(generation);
    }
    private next(generation: number) {
        if (generation !== this.generation || owner !== this)
            return;
        if (this.state.status === "paused") {
            this.nextOnResume = true;
            return;
        }
        const segment = this.segments[this.index++];
        if (!segment) {
            this.time();
            const seconds = this.state.elapsed;
            if (this.tick)
                clearInterval(this.tick);
            this.tick = null;
            this.utterance = null;
            this.sound?.background(false);
            if (this.settings.bell)
                this.sound?.bell();
            this.publish({ status: "done", text: "Session complete", elapsed: seconds });
            this.finished(seconds);
            this.closeBell = setTimeout(() => {
                this.sound?.close();
                this.sound = null;
                if (owner === this)
                    owner = null;
            }, 2200);
            return;
        }
        if (segment.pause) {
            this.publish({ text: "A moment of quiet" });
            this.remaining = segment.pause * 1000;
            this.silence(generation);
            return;
        }
        this.publish({ text: segment.text });
        const utterance = new SpeechSynthesisUtterance(segment.text), voices = speechSynthesis.getVoices().filter(v => v.localService), language = navigator.language;
        const voice = voices.find(v => v.voiceURI === this.settings.voice) ?? voices.find(v => v.lang.toLowerCase() === language.toLowerCase()) ?? voices.find(v => v.lang.split("-")[0] === language.split("-")[0]) ?? voices.find(v => v.default) ?? voices[0];
        if (!voice) {
            this.fail("No local voice is available. Enable a device voice, then try again.");
            return;
        }
        utterance.voice = voice;
        utterance.lang = voice.lang;
        utterance.rate = this.settings.rate;
        utterance.pitch = this.settings.pitch;
        this.utterance = utterance;
        this.spokenAt = performance.now();
        utterance.onstart = () => {
            if (generation === this.generation) {
                this.startedSpeech = true;
                this.finishStart(true);
            }
        };
        utterance.onend = () => {
            if (generation !== this.generation)
                return;
            this.utterance = null;
            this.next(generation);
        };
        utterance.onerror = event => {
            if (generation === this.generation)
                this.fail(event.error === "not-allowed" ? "This browser blocked speech. Allow device speech and try Play again." : "The device voice could not finish this session. Try another voice.");
        };
        try {
            speechSynthesis.speak(utterance);
        }
        catch {
            this.fail("Device speech could not start. Try another voice.");
        }
    }
    private silence(generation: number) { this.deadline = performance.now() + this.remaining; this.wait = setTimeout(() => { this.wait = null; this.remaining = 0; this.next(generation); }, this.remaining); }
    hasStarted() { return this.startedSpeech; }
    pause() {
        if (this.state.status !== "playing")
            return;
        this.time();
        this.publish({ status: "paused", elapsed: this.state.elapsed });
        if (this.wait) {
            clearTimeout(this.wait);
            this.wait = null;
            this.remaining = Math.max(0, this.deadline - performance.now());
        }
        speechSynthesis.pause();
        this.sound?.pause();
    }
    resume(receipt?: {
        signal: AbortSignal;
        resolve: (result: {
            ok: boolean;
            error?: string;
        }) => void;
    }) {
        if (this.state.status !== "paused") {
            receipt?.resolve({ ok: false, error: "The session is not paused." });
            return;
        }
        if (receipt) {
            if (!this.utterance) {
                receipt.resolve({ ok: false, error: "Resume this quiet pause in the meditation app." });
                return;
            }
            if (!this.watchStart(receipt))
                return;
            const generation = this.generation;
            this.utterance.onresume = () => {
                if (generation === this.generation)
                    this.finishStart(true);
            };
        }
        this.last = performance.now();
        this.spokenAt = this.last;
        this.publish({ status: "playing" });
        this.sound?.resume();
        speechSynthesis.resume();
        if (this.nextOnResume) {
            this.nextOnResume = false;
            this.next(this.generation);
        }
        else if (this.remaining > 0)
            this.silence(this.generation);
    }
}
export function useMeditationPlayer(onFinish: (seconds: number) => void) {
    const [state, setState] = useState(empty), [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]), [supported, setSupported] = useState(true);
    const live = useRef(onFinish), player = useRef<SessionPlayer | null>(null);
    live.current = onFinish;
    useEffect(() => {
        player.current = new SessionPlayer(setState, seconds => live.current(seconds));
        const unbind = subscribeNamespace(() => player.current?.stop());
        if (typeof speechSynthesis === "undefined" || typeof SpeechSynthesisUtterance === "undefined")
            setSupported(false);
        else {
            const update = () => setVoices(speechSynthesis.getVoices().filter(v => v.localService));
            update();
            speechSynthesis.addEventListener("voiceschanged", update);
            return () => { unbind(); speechSynthesis.removeEventListener("voiceschanged", update); player.current?.stop(false); player.current = null; };
        }
        return () => { unbind(); player.current?.stop(false); player.current = null; };
    }, []);
    return { state, voices, supported, play: (session: MeditationSession, settings: Settings) => { void player.current?.play(session, settings).catch(() => player.current?.fail("Playback could not finish. Try again or choose another local voice.")); },
        playChecked: (session: MeditationSession, settings: Settings, signal: AbortSignal) => new Promise<{
            ok: boolean;
            error?: string;
        }>(resolve => {
            const instance = player.current;
            if (!instance) {
                resolve({ ok: false, error: "The meditation player is not ready." });
                return;
            }
            void instance.play(session, settings, { signal, resolve }).catch(() => instance.fail("Playback could not start. Try again or choose another local voice."));
        }), hasStarted: () => player.current?.hasStarted() === true, pause: () => player.current?.pause(), resume: () => player.current?.resume(),
        resumeChecked: (signal: AbortSignal) => new Promise<{
            ok: boolean;
            error?: string;
        }>(resolve => {
            const instance = player.current;
            if (!instance) {
                resolve({ ok: false, error: "The meditation player is not ready." });
                return;
            }
            instance.resume({ signal, resolve });
        }), stop: () => player.current?.stop() };
}
