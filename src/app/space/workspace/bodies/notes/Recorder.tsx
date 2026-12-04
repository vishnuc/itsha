"use client";
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { WIcon } from "../../WIcon.tsx";
import { boardMeasurementHeld } from "../../board-motion.ts";
import { NI } from "./icons.ts";
import { ButtonRow, Slider } from "../studio/Studio.tsx";
import { AUDIO_MAX_MS, clock, recordType, snapshot, stop as stopNotes, subscribe } from "../../../../../local/adapters/unit_6dcd04af9482eeee.ts";
import { currentNamespace, subscribeNamespace } from "../../persist.ts";
import type { Denoise, DenoiseLoad, DenoiseStatus } from "./denoise.ts";
import config from "../../../../../local/adapters/unit_cd9adae733bcf7e7.ts";
import "../note.css";
const Transcribe = lazy(() => import("../../../../../local/adapters/unit_422e8767db633b4b.ts").then(m => ({ default: m.Transcribe })));
type Phase = "ready" | "asking" | "importing" | "recording" | "preview" | "saving" | "error";
const BARS = 48;
function micMessage(e: unknown): string {
    const name = (e as {
        name?: string;
    })?.name;
    if (name === "NotAllowedError" || name === "SecurityError")
        return "Microphone access is off. Allow it for this site in your browser, then try again.";
    if (name === "NotFoundError" || name === "OverconstrainedError")
        return "No microphone was found. Connect one and try again.";
    if (name === "NotReadableError")
        return "The microphone is in use by another app.";
    return "Couldn’t start recording in this browser.";
}
export function Recorder({ onSave, onText, onClose, affirmation = false, noiseReduction = true, autoStart = false, initialFile, voiceNote = false, previewField }: {
    affirmation?: boolean;
    noiseReduction?: boolean;
    autoStart?: boolean;
    initialFile?: File;
    voiceNote?: boolean;
    previewField?: ReactNode;
    onSave: (blob: Blob, ms: number) => Promise<string | null>;
    onText?: (text: string, keep?: {
        blob: Blob;
        ms: number;
    }) => Promise<string | null>;
    onClose: () => void;
}) {
    const [phase, setPhase] = useState<Phase>(autoStart ? "asking" : initialFile ? "importing" : "ready");
    const [attempt, setAttempt] = useState(autoStart ? 1 : 0);
    const [transcribing, setTranscribing] = useState(false);
    const [showTranscript, setShowTranscript] = useState(!voiceNote);
    const [openedTranscript, setOpenedTranscript] = useState(!voiceNote);
    const mounted = useRef(true);
    const operation = useRef(0);
    const activity = useRef<"microphone" | "import" | null>(autoStart ? "microphone" : null);
    useEffect(() => { mounted.current = true; return () => { mounted.current = false; operation.current++; activity.current = null; }; }, []);
    const [error, setError] = useState<string | null>(null);
    const [elapsed, setElapsed] = useState(0);
    const [take, setTake] = useState<{
        blob: Blob;
        url: string;
        ms: number;
    } | null>(null);
    const [previewing, setPreviewing] = useState(false);
    const [previewAt, setPreviewAt] = useState(0);
    const [transcribed, setTranscribed] = useState(false);
    const [denoisePath, setDenoisePath] = useState<"rnnoise" | "off">("off");
    const [denoiseLoad, setDenoiseLoad] = useState<DenoiseLoad>();
    const [denoiseStatus, setDenoiseStatus] = useState<DenoiseStatus | null>(null);
    const [showDenoiseProgress, setShowDenoiseProgress] = useState(false);
    const canvas = useRef<HTMLCanvasElement>(null);
    const rec = useRef<MediaRecorder | null>(null);
    const stopRef = useRef<() => void>(() => { });
    const cancelled = useRef(false);
    const saving = useRef(false);
    const player = useRef<HTMLAudioElement>(null);
    const playbackOrigin = useRef(Symbol());
    useEffect(() => { setPreviewAt(0); setPreviewing(false); setTranscribed(false); }, [take]);
    useEffect(() => {
        if (!previewing || !take)
            return;
        const timer = window.setInterval(() => {
            if (player.current)
                setPreviewAt(Math.min(player.current.currentTime, take.ms / 1000));
        }, 50);
        return () => window.clearInterval(timer);
    }, [previewing, take]);
    useEffect(() => {
        const off = subscribe(() => {
            if (snapshot().playing || snapshot().loading)
                player.current?.pause();
        });
        const other = (event: Event) => {
            if ((event as CustomEvent).detail !== playbackOrigin.current)
                player.current?.pause();
        };
        window.addEventListener("itsha-affirmation-play", other);
        return () => { off(); window.removeEventListener("itsha-affirmation-play", other); };
    }, []);
    useEffect(() => {
        if (!attempt)
            return;
        const token = ++operation.current;
        activity.current = "microphone";
        cancelled.current = false;
        let stream: MediaStream | null = null, ctx: AudioContext | null = null, raf = 0, dead = false;
        let denoiser: Denoise | null = null, r: MediaRecorder | null = null, began = 0;
        let preparingTimer: ReturnType<typeof setTimeout> | undefined;
        const controller = new AbortController(), namespace = currentNamespace();
        const current = () => !dead && token === operation.current && namespace === currentNamespace();
        const chunks: Blob[] = [];
        const type = recordType();
        setDenoisePath("off");
        setDenoiseLoad(undefined);
        setDenoiseStatus(null);
        setShowDenoiseProgress(false);
        const cleanup = () => {
            clearTimeout(preparingTimer);
            controller.abort();
            denoiser?.stop();
            denoiser = null;
            stream?.getTracks().forEach(t => t.stop());
            cancelAnimationFrame(raf);
            void ctx?.close().catch(() => null);
            ctx = null;
        };
        const makeRecorder = (input: MediaStream) => {
            const next = new MediaRecorder(input, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 });
            next.ondataavailable = e => {
                if (next === r && e.data.size)
                    chunks.push(e.data);
            };
            next.onerror = () => {
                if (next !== r)
                    return;
                cancelled.current = true;
                cleanup();
                if (current()) {
                    activity.current = null;
                    setError("Recording stopped unexpectedly. Please try again.");
                    setPhase("error");
                }
            };
            next.onstop = () => {
                if (next !== r)
                    return;
                cleanup();
                if (cancelled.current || !current())
                    return;
                activity.current = null;
                const ms = Math.min(AUDIO_MAX_MS, Math.round(performance.now() - began));
                const blob = new Blob(chunks, { type: (next.mimeType || type || "audio/webm").split(";")[0] });
                setTake({ blob, url: URL.createObjectURL(blob), ms });
                setPhase("preview");
            };
            next.start(250);
            r = next;
            rec.current = next;
        };
        let denoiseFailed = false;
        const fallback = () => {
            denoiseFailed = true;
            if (!current())
                return;
            setDenoisePath("off");
            clearTimeout(preparingTimer);
            setShowDenoiseProgress(false);
            setDenoiseStatus({ state: "failed" });
            if (!stream || !r || chunks.length || r.state !== "recording")
                return;
            try {
                const previous = r;
                makeRecorder(stream);
                previous.ondataavailable = null;
                previous.onstop = null;
                previous.onerror = null;
                previous.stop();
                denoiser?.stop(false);
                denoiser = null;
            }
            catch { }
        };
        const offNamespace = subscribeNamespace(() => {
            if (namespace === currentNamespace())
                return;
            operation.current++;
            activity.current = null;
            cancelled.current = true;
            if (r?.state === "recording")
                r.stop();
            cleanup();
        });
        (async () => {
            if (type === null || !navigator.mediaDevices?.getUserMedia) {
                activity.current = null;
                setError("This browser can’t record audio.");
                setPhase("error");
                return;
            }
            try {
                stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: noiseReduction, autoGainControl: true } });
            }
            catch (e) {
                if (current() && !controller.signal.aborted) {
                    activity.current = null;
                    setError(micMessage(e));
                    setPhase("error");
                }
                return;
            }
            if (!current() || controller.signal.aborted) {
                cleanup();
                return;
            }
            if (noiseReduction) {
                let loadTimer: ReturnType<typeof setTimeout> | undefined;
                setDenoiseStatus({ state: "loading", loaded: 0, total: null });
                preparingTimer = setTimeout(() => {
                    if (current() && !controller.signal.aborted)
                        setShowDenoiseProgress(true);
                }, 150);
                try {
                    const engine = await Promise.race([import("./denoise.ts"), new Promise<never>((_, reject) => {
                            loadTimer = setTimeout(() => reject(Error("RNNoise unavailable")), 8000);
                        })]);
                    clearTimeout(loadTimer);
                    if (current() && !controller.signal.aborted)
                        denoiser = await engine.denoise(stream, controller.signal, status => {
                            if (!current() || controller.signal.aborted)
                                return;
                            if (status.state === "failed") {
                                fallback();
                                return;
                            }
                            setDenoiseStatus(status);
                            if (status.state === "loading")
                                setDenoiseLoad("network");
                            else {
                                clearTimeout(preparingTimer);
                                setShowDenoiseProgress(false);
                                setDenoiseLoad(status.load);
                            }
                        });
                }
                catch {
                    if (current() && !controller.signal.aborted)
                        fallback();
                }
                finally {
                    clearTimeout(loadTimer);
                }
            }
            if (!current() || controller.signal.aborted) {
                cleanup();
                return;
            }
            if (denoiser && denoiseFailed) {
                denoiser.stop(false);
                denoiser = null;
            }
            began = performance.now();
            try {
                makeRecorder(denoiser?.stream ?? stream);
            }
            catch (e) {
                if (!denoiser)
                    throw e;
                denoiser.stop(false);
                denoiser = null;
                fallback();
                makeRecorder(stream);
            }
            setDenoisePath(denoiser ? "rnnoise" : "off");
            setPhase("recording");
            ctx = new AudioContext();
            const an = ctx.createAnalyser();
            an.fftSize = 1024;
            ctx.createMediaStreamSource(stream).connect(an);
            const data = new Uint8Array(an.fftSize);
            const levels = new Array<number>(BARS).fill(0);
            let last = -1;
            const draw = () => {
                an.getByteTimeDomainData(data);
                let sum = 0;
                for (let i = 0; i < data.length; i++) {
                    const v = (data[i] - 128) / 128;
                    sum += v * v;
                }
                levels.push(Math.min(1, Math.sqrt(sum / data.length) * 4));
                levels.shift();
                const c = canvas.current;
                const g = c && !boardMeasurementHeld(c) ? c.getContext("2d") : null;
                if (c && g) {
                    const w = c.clientWidth, h = c.clientHeight, dpr = window.devicePixelRatio || 1;
                    if (c.width !== Math.round(w * dpr)) {
                        c.width = Math.round(w * dpr);
                        c.height = Math.round(h * dpr);
                    }
                    g.setTransform(dpr, 0, 0, dpr, 0, 0);
                    g.clearRect(0, 0, w, h);
                    g.fillStyle = getComputedStyle(c).color;
                    const step = w / BARS, bw = Math.max(2, step - 3);
                    levels.forEach((l, i) => { const bh = Math.max(2, l * h); g.fillRect(i * step, (h - bh) / 2, bw, bh); });
                }
                const s = Math.floor((performance.now() - began) / 1000);
                if (s !== last) {
                    last = s;
                    setElapsed(s);
                }
                if (performance.now() - began >= AUDIO_MAX_MS) {
                    if (r?.state === "recording")
                        r.stop();
                    return;
                }
                raf = requestAnimationFrame(draw);
            };
            raf = requestAnimationFrame(draw);
        })().catch(e => {
            if (!current()) {
                cleanup();
                return;
            }
            cancelled.current = true;
            if (r?.state === "recording")
                r.stop();
            cleanup();
            activity.current = null;
            setError(micMessage(e));
            setPhase("error");
        });
        stopRef.current = () => {
            if (r?.state === "recording")
                r.stop();
            else {
                cleanup();
                if (current() && activity.current === "microphone") {
                    activity.current = null;
                    setPhase("ready");
                }
            }
        };
        return () => {
            dead = true;
            offNamespace();
            if (r?.state === "recording") {
                cancelled.current = true;
                r.stop();
            }
            cleanup();
        };
    }, [attempt]);
    useEffect(() => () => {
        if (take)
            URL.revokeObjectURL(take.url);
    }, [take]);
    useEffect(() => {
        const hide = () => {
            if (document.visibilityState === "hidden")
                stopRef.current();
        };
        document.addEventListener("visibilitychange", hide);
        return () => document.removeEventListener("visibilitychange", hide);
    }, []);
    const cancel = () => {
        if (saving.current || transcribing)
            return;
        operation.current++;
        activity.current = null;
        cancelled.current = true;
        stopRef.current();
        player.current?.pause();
        onClose();
    };
    const startRecording = () => {
        if (activity.current || saving.current || transcribing)
            return;
        activity.current = "microphone";
        operation.current++;
        setPhase("asking");
        setAttempt(n => n + 1);
    };
    const save = async () => {
        if (!take || activity.current || saving.current || transcribing)
            return;
        saving.current = true;
        setPhase("saving");
        setError(null);
        player.current?.pause();
        try {
            const fail = await onSave(take.blob, take.ms);
            if (!mounted.current)
                return;
            if (fail) {
                setError(fail);
                setPhase("preview");
            }
            else
                onClose();
        }
        catch {
            if (mounted.current) {
                setError("Couldn’t save. Your recording is here for retry.");
                setPhase("preview");
            }
        }
        finally {
            saving.current = false;
        }
    };
    const addFile = async (file?: File) => {
        if (!file || activity.current || saving.current || transcribing)
            return;
        const token = ++operation.current;
        const current = () => mounted.current && operation.current === token;
        activity.current = "import";
        setPhase("importing");
        setDenoisePath("off");
        setDenoiseLoad(undefined);
        setDenoiseStatus(null);
        const failFile = (message: string) => {
            if (current()) {
                activity.current = null;
                setError(message);
                setPhase(take ? "preview" : "ready");
            }
        };
        player.current?.pause();
        if (file.size > config.storage.noteAudioMaxBytes) {
            failFile("Choose an audio file under 4 MB.");
            return;
        }
        const types: Record<string, string> = { wav: "audio/wav", mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", webm: "audio/webm", ogg: "audio/ogg" };
        const type = types[file.name.split(".").pop()?.toLowerCase() ?? ""] ?? file.type;
        if (!["audio/wav", "audio/mpeg", "audio/mp4", "audio/aac", "audio/webm", "audio/ogg", "audio/x-m4a"].includes(type)) {
            failFile("Choose an MP3, M4A, AAC, WAV, Ogg or WebM file.");
            return;
        }
        setError(null);
        let context: AudioContext | null = null;
        try {
            context = new AudioContext();
            const decoded = await context.decodeAudioData(await file.arrayBuffer());
            if (!current())
                return;
            if (decoded.duration * 1000 > AUDIO_MAX_MS)
                throw Error("Keep recordings under five minutes.");
            const blob = new Blob([file], { type });
            activity.current = null;
            setTake({ blob, url: URL.createObjectURL(blob), ms: Math.round(decoded.duration * 1000) });
            setPhase("preview");
        }
        catch (e) {
            failFile(e instanceof Error && e.message.includes("five minutes") ? e.message : "This audio file could not be opened. Try MP3, M4A, WAV or WebM.");
        }
        finally {
            await context?.close().catch(() => null);
        }
    };
    useEffect(() => {
        if (initialFile)
            void addFile(initialFile);
        return () => {
            if (activity.current === "import") {
                operation.current++;
                activity.current = null;
            }
        };
    }, [initialFile]);
    const preparingNoise = phase === "asking" && denoiseStatus?.state === "loading" && showDenoiseProgress;
    const noisePercent = denoiseStatus?.state === "loading" && denoiseStatus.total && denoiseStatus.total > 0
        ? Math.min(100, Math.round(denoiseStatus.loaded / denoiseStatus.total * 100)) : null;
    const noiseMessage = !noiseReduction ? null : preparingNoise ? `Getting noise removal ready…${noisePercent === null ? "" : ` ${noisePercent}%`}`
        : phase === "recording" ? denoisePath === "rnnoise" ? "Removing background noise" : "Recording without noise removal" : null;
    const previewTotal = (take?.ms ?? 0) / 1000, previewDuration = clock(Math.max(1, Math.ceil(previewTotal)));
    const transcriptOpen = !!onText && showTranscript;
    return <div className={`wn-rec ${phase}`} data-denoise={denoisePath} data-denoise-load={denoiseLoad} role="group" aria-label={affirmation ? "Record an affirmation" : "Record a voice note"} onKeyDown={(e) => {
            if (e.key === "Escape") {
                e.stopPropagation();
                cancel();
            }
        }}>
    {phase === "ready" ? <>
      <p className="wn-rec-msg">{affirmation ? "Find a quiet spot and speak in your own voice. Up to five minutes." : voiceNote ? "One recording, one voice note. Record or add an audio file, up to five minutes." : "Record or add audio. Keep it as a voice note, or turn it into editable text. Up to five minutes."}</p>
      {error && <p className="wn-rec-msg" role="alert">{error}</p>}
      <div className="wn-rec-row">
        <button type="button" className="wn-btn primary" onClick={startRecording}>Record audio</button>
        <label className="wn-btn wn-audio-file">Add audio file<input type="file" accept="audio/*" aria-label="Add audio file" onChange={e => void addFile(e.target.files?.[0])}/></label>
        <button type="button" className="wn-btn" onClick={onClose}>Close</button>
      </div>
    </> : phase === "importing" ? <>
      <p className="wn-rec-msg" role="status">Opening audio file…</p>
      <div className="wn-rec-row"><button type="button" className="wn-btn" onClick={cancel}>Cancel</button></div>
    </> : phase === "error" ? <>
      <p className="wn-rec-msg" role="alert">{error}</p>
      <div className="wn-rec-row"><span className="wn-ed-gap"/><button type="button" className="wn-btn" onClick={onClose}>Close</button></div>
    </> : phase === "asking" || phase === "recording" ? <>
      <div className="wn-rec-row">
        <span className="wn-rec-state"><i aria-hidden="true"/>{phase === "asking" ? "Starting the microphone…" : "Recording"}</span>
        <span className="wn-rec-time" aria-live="off">{clock(elapsed)} <small>/ {clock(AUDIO_MAX_MS / 1000)}</small></span>
      </div>
      {noiseMessage && <div className="wn-rec-noise" role="status" aria-live="polite" aria-atomic="true">
        <span>{noiseMessage}</span>
        {preparingNoise && <div className={`wn-rec-progress${noisePercent === null ? " indeterminate" : ""}`} role="progressbar" aria-label="Getting noise removal ready" aria-valuemin={0} aria-valuemax={100} aria-valuenow={noisePercent ?? undefined}>
          <span style={noisePercent === null ? undefined : { width: `${noisePercent}%` }}/>
        </div>}
      </div>}
      <canvas ref={canvas} className="wn-rec-wave" aria-hidden="true"/>
      <div className="wn-rec-row">
        <button type="button" className="wn-btn" onClick={cancel}>Cancel</button>
        <span className="wn-ed-gap"/>
        <button type="button" className="wn-btn primary" onClick={() => stopRef.current()} aria-label="Stop recording"><WIcon d={NI.stop}/>Stop</button>
      </div>
    </> : <>
      {previewField}
      <div className="wn-rec-player">
        <button type="button" className="wn-play" disabled={phase === "saving"} aria-label={previewing ? "Pause preview" : "Play preview"} aria-pressed={previewing} onClick={() => {
                const a = player.current;
                if (!a)
                    return;
                if (a.paused)
                    void a.play().catch(() => setPreviewing(false));
                else
                    a.pause();
            }}>
          <WIcon d={previewing ? "M8 5v14M16 5v14" : "M8 5.5v13l11-6.5z"} className={previewing ? "" : "wn-play-tri"}/>
        </button>
        <span className="wn-rec-state">{phase === "saving" ? "Saving…" : "Your recording"}</span>
        <div className="wn-seek">
          <Slider bare label="Recording position" min={0} max={Math.max(.001, previewTotal)} step={.01} value={Math.min(previewAt, previewTotal)} disabled={phase === "saving"} inputProps={{ "aria-label": "Recording position", "aria-valuetext": `${clock(previewAt)} of ${previewDuration}` }} onChange={value => {
                const a = player.current;
                if (!a)
                    return;
                a.currentTime = value;
                setPreviewAt(a.currentTime);
            }}/>
        </div>
        <span className="wn-rec-time" aria-live="off">{clock(previewAt)} / {previewDuration}</span>
      </div>
      {take && <audio ref={player} src={take.url} preload="auto" onPlay={() => {
                    stopNotes();
                    window.dispatchEvent(new CustomEvent("itsha-affirmation-play", { detail: playbackOrigin.current }));
                    setPreviewing(true);
                }} onTimeUpdate={event => setPreviewAt(Math.min(event.currentTarget.currentTime, previewTotal))} onSeeked={event => setPreviewAt(Math.min(event.currentTarget.currentTime, previewTotal))} onPause={() => setPreviewing(false)} onEnded={event => { event.currentTarget.currentTime = 0; setPreviewAt(0); setPreviewing(false); }}/>}
      {error && <p className="wn-rec-msg" role="alert">{error}</p>}
      {take && onText && openedTranscript && <div hidden={!showTranscript}><Suspense fallback={<p className="wn-rec-msg" role="status">Loading voice to text…</p>}>{null}</Suspense></div>}
      <div className="wn-rec-row wn-rec-actions stu-row-buttons-split">
        <ButtonRow>
          <button type="button" className="wn-btn" disabled={transcribing || phase === "saving"} onClick={() => { player.current?.pause(); onClose(); }}>Discard</button>
          {onText && !showTranscript && <button type="button" className="wn-btn" aria-expanded={showTranscript} disabled={transcribing || phase === "saving"} onClick={() => { player.current?.pause(); setOpenedTranscript(true); setShowTranscript(true); }}>Transcribe</button>}
          {voiceNote && <label className="wn-btn wn-audio-file">Add audio file<input type="file" accept="audio/*" aria-label="Add audio file" disabled={transcribing || phase === "saving"} onChange={e => void addFile(e.target.files?.[0])}/></label>}
        </ButtonRow>
        
        {!(transcriptOpen && voiceNote) && <ButtonRow align="end"><button type="button" className={`wn-btn${transcriptOpen && transcribed ? "" : " primary"}`} disabled={transcribing || phase === "saving" || !take} onClick={() => void save()}>{affirmation ? "Save affirmation" : voiceNote ? "Save voice note" : "Save audio"}</button></ButtonRow>}
      </div>
    </>}
  </div>;
}
