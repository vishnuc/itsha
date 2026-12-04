"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useWidget } from "../../widget-context.tsx";
import { usePanelCommand, panelInputFingerprint, settlePanelRender } from "../../../../../local/adapters/unit_5faf58fc95d2bd86.ts";
import { currentNamespace } from "../../persist.ts";
import { keepKeyboard } from "../../phone-viewport.ts";
import { barPage, Bar, Pop, Row, Rows, useMobileAppHeader } from "../others/ui.tsx";
import { Btn, Card, DropZone, IconBtn, Notice, Progress, Section, SK, Slider } from "../studio/Studio.tsx";
import { ACCEPT, MAX_TEXT, htmlText, readFile } from "./intake.ts";
import { estimate, languageName, phraseAt, phrases } from "./text.ts";
import { ReadingText } from "./ReadingText.tsx";
import { useSpeech } from "./use-speech.ts";
import "./read-aloud.css";
type Session = {
    text: string;
    title: string;
    index: number;
    rate: number;
    pitch: number;
    language: string;
    voice: string;
    reading: boolean;
    offset?: number;
    follow?: boolean;
    size?: number;
};
const sessions = new Map<string, Session>();
const FRESH: Session = { text: "", title: "", index: 0, rate: 1, pitch: 1, language: "", voice: "", reading: false, offset: 0, follow: true, size: 18 };
const message = (e: unknown) => e instanceof Error
    ? /dynamically imported|loading chunk|failed to fetch|importing a module/i.test(e.message)
        ? "The document reader could not load. Reconnect and try opening the document again."
        : e.message
    : "This document could not be opened. Try another file.";
const voiceKey = (v: SpeechSynthesisVoice) => `${v.lang}:${v.voiceURI || v.name}`;
export default function ReadAloudBody() {
    const widget = useWidget();
    const sessionKey = `${currentNamespace()}:${widget?.id ?? "local"}`;
    return <Reader key={sessionKey} id={sessionKey} canEdit={widget?.canEdit ?? true} active={widget?.active ?? true}/>;
}
function Reader({ id, canEdit, active }: {
    id: string;
    canEdit: boolean;
    active: boolean;
}) {
    const mobileHeader = useMobileAppHeader();
    const [doc, setDoc] = useState<Session>(() => {
        const saved = sessions.get(id);
        return { ...FRESH, ...saved, offset: saved?.offset ?? (saved ? phrases(saved.text, saved.language)[saved.index]?.start ?? saved.text.length : 0) };
    });
    const [undo, setUndo] = useState<Session | null>(null);
    const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]), [supported, setSupported] = useState<boolean | null>(null);
    const [voiceLoading, setVoiceLoading] = useState(true), [offline, setOffline] = useState(false);
    const [menu, setMenu] = useState<{
        kind: "voice" | "language";
        anchor: DOMRect;
    } | null>(null);
    const [error, setError] = useState(""), [opening, setOpening] = useState(false), [status, setStatus] = useState("");
    const [seekValue, setSeekValue] = useState<number | null>(null);
    const input = useRef<HTMLInputElement>(null), current = useRef(doc), mounted = useRef(true), editable = useRef(canEdit);
    const job = useRef<AbortController | null>(null), voiceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const seekTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    current.current = doc;
    editable.current = canEdit;
    const parts = useMemo(() => phrases(doc.text, doc.language), [doc.text, doc.language]);
    const partsRef = useRef(parts);
    partsRef.current = parts;
    const offset = Math.min(doc.text.length, Math.max(0, doc.offset ?? parts[doc.index]?.start ?? 0));
    const position = phraseAt(parts, offset), finished = !!doc.text && offset >= doc.text.length;
    const languages = useMemo(() => [...new Set(voices.map(v => v.lang))].sort((a, b) => languageName(a).localeCompare(languageName(b))), [voices]);
    const language = languages.includes(doc.language) ? doc.language : voices.find(v => v.default)?.lang ?? languages[0] ?? "";
    const inLanguage = voices.filter(v => v.lang === language);
    const voice = inLanguage.find(v => v.voiceURI === doc.voice) ?? inLanguage.find(v => v.default) ?? inLanguage[0];
    const patch = useCallback((update: Partial<Session>) => {
        const next = { ...current.current, ...update };
        current.current = next;
        sessions.set(id, next);
        setDoc(next);
    }, [id]);
    const onCursor = useCallback((at: number) => {
        patch({ offset: at, index: phraseAt(partsRef.current, at) });
    }, [patch]);
    const onReading = useCallback(() => patch({ reading: true }), [patch]);
    const speech = useSpeech({ text: doc.text, parts, cursor: offset, rate: doc.rate, pitch: doc.pitch, voice, active,
        onCursor, onReading, onError: setError, onStatus: setStatus });
    const speechRef = useRef(speech);
    speechRef.current = speech;
    const running = speech.mode === "playing" || speech.mode === "starting";
    const cursor = speech.word?.start ?? offset;
    const percent = doc.text.length ? finished ? 100 : Math.min(99, Math.round(cursor / doc.text.length * 100)) : 0;
    const remaining = useMemo(() => estimate(doc.text.slice(offset), doc.rate), [doc.text, offset, doc.rate]);
    const total = useMemo(() => estimate(doc.text, doc.rate), [doc.text, doc.rate]);
    function refreshVoices() {
        if (typeof speechSynthesis === "undefined")
            return;
        const available = speechSynthesis.getVoices().filter(v => v.localService);
        const seen = new Set<string>();
        const unique = available.filter(v => {
            const key = voiceKey(v);
            if (seen.has(key))
                return false;
            seen.add(key);
            return true;
        });
        setVoices(unique.sort((a, b) => a.lang.localeCompare(b.lang) || Number(b.default) - Number(a.default) || a.name.localeCompare(b.name)));
        setVoiceLoading(unique.length === 0);
        if (voiceTimer.current)
            clearTimeout(voiceTimer.current);
        if (!unique.length)
            voiceTimer.current = setTimeout(() => {
                if (mounted.current)
                    setVoiceLoading(false);
            }, 1800);
    }
    useEffect(() => {
        mounted.current = true;
        const exists = typeof speechSynthesis !== "undefined" && typeof SpeechSynthesisUtterance !== "undefined";
        setSupported(exists);
        const connectivity = () => setOffline(!navigator.onLine);
        connectivity();
        window.addEventListener("online", connectivity);
        window.addEventListener("offline", connectivity);
        if (exists) {
            refreshVoices();
            speechSynthesis.addEventListener("voiceschanged", refreshVoices);
        }
        else
            setVoiceLoading(false);
        const retry = exists ? setTimeout(refreshVoices, 750) : null;
        return () => {
            mounted.current = false;
            job.current?.abort();
            if (voiceTimer.current)
                clearTimeout(voiceTimer.current);
            if (retry)
                clearTimeout(retry);
            if (seekTimer.current)
                clearTimeout(seekTimer.current);
            window.removeEventListener("online", connectivity);
            window.removeEventListener("offline", connectivity);
            if (exists)
                speechSynthesis.removeEventListener("voiceschanged", refreshVoices);
            sessions.set(id, current.current);
        };
    }, [id]);
    useEffect(() => {
        if (!canEdit)
            job.current?.abort();
    }, [canEdit]);
    function choose(update: Partial<Session>) {
        speech.restart(180);
        patch(update);
        setError("");
    }
    const seek = useCallback((index: number) => { speechRef.current.seek(partsRef.current[index]?.start ?? 0); }, []);
    function clearSeek() {
        if (seekTimer.current)
            clearTimeout(seekTimer.current);
        seekTimer.current = null;
        setSeekValue(null);
    }
    function scrub(value: number) {
        setSeekValue(value);
        if (seekTimer.current)
            clearTimeout(seekTimer.current);
        seekTimer.current = setTimeout(() => { seekTimer.current = null; speechRef.current.seek(partsRef.current[value]?.start ?? 0); setSeekValue(null); }, 180);
    }
    function snapshot() { setUndo({ ...current.current }); }
    function clear() {
        if (!editable.current || opening)
            return;
        speech.stop();
        clearSeek();
        snapshot();
        patch({ text: "", title: "", index: 0, offset: 0, reading: false });
        setStatus("Text cleared. Undo restores it.");
        setError("");
    }
    function restore() {
        if (!editable.current || !undo || opening)
            return;
        speech.stop();
        clearSeek();
        patch(undo);
        setUndo(null);
        setStatus("Previous text restored.");
        setError("");
    }
    async function open(file: File) {
        if (!editable.current || job.current)
            return;
        speech.stop();
        clearSeek();
        setError("");
        setOpening(true);
        setStatus("Opening document…");
        setMenu(null);
        const controller = new AbortController();
        job.current = controller;
        try {
            const text = await readFile(file, controller.signal, text => {
                if (mounted.current && !controller.signal.aborted)
                    setStatus(text);
            });
            if (controller.signal.aborted || !mounted.current || !editable.current)
                return;
            snapshot();
            patch({ text, title: file.name, index: 0, offset: 0, reading: true });
            setStatus("Document opened.");
        }
        catch (e) {
            if (mounted.current && !controller.signal.aborted) {
                setError(message(e));
                setStatus("");
            }
        }
        finally {
            if (job.current === controller)
                job.current = null;
            if (mounted.current) {
                setOpening(false);
                if (controller.signal.aborted)
                    setStatus("Opening canceled. Previous text kept.");
            }
        }
    }
    const local_c08c6acfff81 = useRef({ open, voice, supported, error });
    local_c08c6acfff81.current = { open, voice, supported, error };
    usePanelCommand("readaloud", {
        describe: () => ({ fingerprint: panelInputFingerprint([current.current.text, current.current.rate, current.current.pitch, current.current.voice, current.current.follow]), count: current.current.text ? 1 : 0, files: current.current.text ? [{ name: current.current.title || "Current text", type: "text/plain", size: new Blob([current.current.text]).size }] : [] }),
        preflight: (command, incoming) => job.current ? "Finish opening the current document first." : incoming.length > 1 ? "Read aloud takes one document at a time." : command.arguments.text && command.arguments.text.length > MAX_TEXT ? `Read aloud supports up to ${MAX_TEXT.toLocaleString()} characters.` : command.arguments.action === "play" && !local_c08c6acfff81.current.voice ? "Choose an installed device voice in this Read aloud app first." : command.arguments.action === "play" && !command.arguments.text?.trim() && !current.current.text.trim() && !incoming.length ? "Add text or a document to this Read aloud app first." : undefined,
        execute: async (command, ctx) => {
            const args = command.arguments;
            if (ctx.files.length) {
                await local_c08c6acfff81.current.open(ctx.files[0]);
                await settlePanelRender(ctx.signal);
                if (local_c08c6acfff81.current.error)
                    throw Error(local_c08c6acfff81.current.error);
            }
            if (!ctx.current())
                throw Error("The selected reader changed.");
            const update: Partial<Session> = { ...(args.text !== undefined ? { text: args.text, title: "", index: 0, offset: 0 } : {}), ...(args.rate !== undefined ? { rate: args.rate } : {}), ...(args.pitch !== undefined ? { pitch: args.pitch } : {}), ...(args.follow !== undefined ? { follow: args.follow } : {}) };
            speechRef.current.pause();
            snapshot();
            patch(update);
            await settlePanelRender(ctx.signal);
            if (!ctx.current())
                throw Error("The selected reader changed.");
            if (args.action === "pause")
                return { applied: true, text: "Read aloud paused in this app." };
            if (args.action === "configure")
                return { applied: true, text: "Read aloud text and settings updated in this app." };
            speechRef.current.play();
            for (let attempt = 0; attempt < 100 && ctx.current() && speechRef.current.mode !== "playing" && !local_c08c6acfff81.current.error; attempt++)
                await new Promise(resolve => setTimeout(resolve, 100));
            if (!ctx.current() || local_c08c6acfff81.current.error || speechRef.current.mode !== "playing")
                throw Error(local_c08c6acfff81.current.error || "This browser requires a direct tap on Play to start this device voice. The reviewed text and settings are kept in the reader.");
            return { applied: true, text: "Read aloud is playing in the selected app." };
        },
    });
    const playLabel = running ? "Pause" : finished ? "Read again" : offset > 0 ? "Resume" : "Play";
    const highlight = speech.timing ? "Word highlighting" : "Sentence highlighting";
    const openMenu = (kind: "voice" | "language", element: HTMLElement) => setMenu({ kind, anchor: element.getBoundingClientRect() });
    return <div className="tf ot ra-root stu" onDragOver={e => {
            if (e.dataTransfer.types.includes("Files")) {
                e.preventDefault();
                e.dataTransfer.dropEffect = canEdit && !opening ? "copy" : "none";
            }
        }} onDrop={e => {
            if (e.dataTransfer.files.length) {
                e.preventDefault();
                if (!canEdit)
                    return;
                if (e.dataTransfer.files.length > 1)
                    setError("Open one document at a time.");
                else
                    void open(e.dataTransfer.files[0]);
            }
        }}>
    <Bar name="Read aloud" mobilePrimary={<IconBtn icon={SK.doc} label="Open document" disabled={!canEdit || opening} {...keepKeyboard} onClick={() => input.current?.click()}/>} mobileItems={[
            { label: doc.reading ? canEdit ? "Edit text" : "Text view" : "Read view", icon: SK.text, checked: !doc.reading, disabled: !doc.text || opening, onSelect: () => { speech.stop(); clearSeek(); patch({ reading: !doc.reading }); } },
            { label: "Undo text replacement", icon: SK.undo, disabled: !canEdit || !undo || opening, onSelect: restore },
            { label: "Clear text", icon: SK.trash, disabled: !canEdit || !doc.text || opening, onSelect: clear }
        ]}/>
    <input ref={input} hidden type="file" accept={ACCEPT} disabled={!canEdit || opening} onChange={e => {
            const file = e.target.files?.[0];
            if (file)
                void open(file);
            e.target.value = "";
        }}/>
    {!mobileHeader && <div className="stu-toolbar ra-toolbar" data-bar-glass="" role="toolbar" aria-label="Document actions">
      <Btn icon={SK.doc} disabled={!canEdit || opening} {...keepKeyboard} onClick={() => input.current?.click()}>Open</Btn>
      <Btn tone="ghost" icon={SK.text} disabled={!doc.text || opening} {...keepKeyboard} aria-pressed={!doc.reading} onClick={() => { speech.stop(); clearSeek(); patch({ reading: !doc.reading }); }}>{doc.reading ? canEdit ? "Edit text" : "Text view" : "Read view"}</Btn>
      <span className="ra-toolbar-end"/>
      <IconBtn icon={SK.undo} label="Undo text replacement" disabled={!canEdit || !undo || opening} {...keepKeyboard} onClick={restore}/>
      <IconBtn icon={SK.trash} label="Clear text" disabled={!canEdit || !doc.text || opening} {...keepKeyboard} onClick={clear}/>
    </div>}
    {error && <Notice tone="error" onDismiss={() => setError("")}>{error}</Notice>}
    {!canEdit && <p className="ra-access" data-bar-glass="">Read-only app. Playback and voice settings stay on this device.</p>}
    <div className="stu-work ra-work" data-bar-scroll={barPage()}><div className="stu-stage top ra-stage"><div className="ra-document" style={{ "--ra-size": `${doc.size ?? 18}px` } as CSSProperties}>
      {!doc.text && <DropZone icon={SK.sound} title="Read at your pace" line={canEdit ? "Paste article text below, or open a document." : "No text is open on this device."} formats={canEdit ? ["Text", "HTML", "Word", "PDF"] : undefined}/>}
      {!!doc.text && <div className="ra-doc-heading"><b title={doc.title || undefined}>{doc.title || "Pasted text"}</b><span>{total} · {doc.text.length.toLocaleString()} {doc.text.length === 1 ? "character" : "characters"}</span></div>}
      {doc.reading && parts.length ? <>
        <ReadingText parts={parts} index={position} word={speech.word} follow={doc.follow !== false} language={language} onSeek={seek}/>
        <div className="ra-reading-foot"><span>{highlight}</span><Btn tone="ghost" icon={SK.text} aria-pressed={doc.follow !== false} {...keepKeyboard} onClick={() => patch({ follow: doc.follow === false })}>{doc.follow !== false ? "Following" : "Follow text"}</Btn></div>
      </> : <label className="ra-editor"><span>Text to read</span><textarea maxLength={MAX_TEXT} value={doc.text} dir="auto" readOnly={!canEdit || opening} placeholder="Paste a passage or copied web text." onPaste={e => {
                if (!canEdit || opening)
                    return;
                const plain = e.clipboardData.getData("text/plain"), html = e.clipboardData.getData("text/html");
                let pasted = plain;
                try {
                    if (!pasted && html)
                        pasted = htmlText(html);
                }
                catch (e2) {
                    e.preventDefault();
                    setError(message(e2));
                    return;
                }
                const field = e.currentTarget, length = field.value.length - (field.selectionEnd - field.selectionStart) + pasted.length;
                if (length > MAX_TEXT) {
                    e.preventDefault();
                    setError("Use up to 100,000 characters. Paste a shorter passage; your text is unchanged.");
                }
                else if (!plain && pasted) {
                    e.preventDefault();
                    speech.stop();
                    snapshot();
                    patch({ text: field.value.slice(0, field.selectionStart) + pasted + field.value.slice(field.selectionEnd), title: "", offset: 0, index: 0 });
                }
                else if (pasted) {
                    speech.stop();
                    snapshot();
                }
            }} onChange={e => { speech.stop(); clearSeek(); patch({ text: e.target.value, title: "", index: 0, offset: 0 }); setStatus(""); setError(""); }}/>
        <small>{doc.text.length.toLocaleString()} / 100,000</small></label>}
    </div></div><aside className="stu-inspector"><div className="stu-scroll">
      <Section title="Voice" action={supported ? { label: "Refresh", onClick: refreshVoices, disabled: opening } : undefined}><Card>
        <div className="ra-setting"><span>Language</span><button type="button" className="ra-choice" disabled={!voices.length || opening} {...keepKeyboard} aria-haspopup="dialog" aria-expanded={menu?.kind === "language"} onClick={e => openMenu("language", e.currentTarget)}>{voiceLoading ? "Finding voices…" : languageName(language)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d={SK.right}/></svg></button></div>
        <div className="ra-setting"><span>Voice</span><button type="button" className="ra-choice" disabled={!voices.length || opening} {...keepKeyboard} aria-haspopup="dialog" aria-expanded={menu?.kind === "voice"} onClick={e => openMenu("voice", e.currentTarget)}>{voice?.name ?? "Unavailable"}<svg viewBox="0 0 24 24" aria-hidden="true"><path d={SK.right}/></svg></button></div>
        <div className="ra-audition"><span>{inLanguage.length ? `${inLanguage.length} installed ${inLanguage.length === 1 ? "voice" : "voices"}` : "Device voices only"}</span>
          <Btn tone="ghost" icon={speech.mode === "preview" ? SK.stop : SK.sound} disabled={!voice || opening || !active} {...keepKeyboard} onClick={speech.preview}>{speech.mode === "preview" ? "Stop preview" : "Preview"}</Btn></div>
      </Card></Section>
      {menu && <Pop label={menu.kind === "voice" ? "Device voices" : "Languages"} anchor={menu.anchor} onClose={() => setMenu(null)}><Rows label={menu.kind === "voice" ? "Device voices" : "Languages"}>
        {menu.kind === "language" ? languages.map(lang => <Row key={lang} label={languageName(lang)} value={lang} check={language === lang} onClick={() => { choose({ language: lang, voice: "" }); setMenu(null); }}/>)
                : inLanguage.map(v => <Row key={voiceKey(v)} label={v.name} check={voiceKey(v) === (voice ? voiceKey(voice) : "")} onClick={() => { choose({ voice: v.voiceURI, language: v.lang }); setMenu(null); }}/>)}
      </Rows></Pop>}
      <Section title="Reading"><Card>
        <Slider label="Speed" min={.5} max={3} step={.05} value={doc.rate} reset={1} disabled={opening} inputProps={{ "aria-label": "Reading speed", "aria-valuetext": `${doc.rate.toFixed(2)} times normal speed` }} format={v => `${v.toFixed(2)}×`} onChange={rate => choose({ rate })}/>
        <div className="ra-speeds" role="group" aria-label="Quick speeds">{[1, 1.25, 1.5, 2].map(rate => <button type="button" key={rate} aria-pressed={Math.abs(doc.rate - rate) < .01} disabled={opening} {...keepKeyboard} onClick={() => choose({ rate })}>{rate}×</button>)}</div>
        <Slider label="Text size" min={14} max={28} step={1} value={doc.size ?? 18} reset={18} disabled={opening} format={v => `${v} px`} onChange={size => patch({ size })}/>
        <details className="ra-advanced"><summary>Voice pitch</summary><Slider label="Pitch" min={.5} max={2} step={.05} value={doc.pitch} reset={1} disabled={opening} inputProps={{ "aria-label": "Voice pitch" }} format={v => `${v.toFixed(2)}×`} onChange={pitch => choose({ pitch })}/></details>
      </Card></Section>
      {supported === false ? <Notice>This browser has no speech playback. You can still read and edit text.</Notice>
            : supported && !voices.length && !voiceLoading ? <Notice>No local voices found. Install a voice in your device’s speech settings, then choose Refresh. Online-only voices are excluded.</Notice> : null}
      <p className="stu-note">{offline ? "Offline. Installed voices still work. Document readers must already be cached." : "Device voices. No upload. Text and position last until this page closes."}</p>
      {speech.mode === "playing" && !speech.timing && <p className="stu-note">Word highlighting appears when this voice supplies timing.</p>}
    </div></aside></div>
    <div className="ra-player" data-bar-glass="">{opening ? <><div className="ra-opening"><span className="stu-time" role="status">{status || "Opening document…"}</span><Progress label="Opening document"/></div><Btn {...keepKeyboard} onClick={() => { job.current?.abort(); setStatus("Cancelling…"); }}>Cancel</Btn></> : <>
      <div className="ra-progress"><Slider label="Reading position" bare min={0} max={Math.max(1, parts.length - 1)} step={1} value={seekValue ?? position} disabled={!parts.length} inputProps={{ "aria-valuetext": parts.length ? `Passage ${(seekValue ?? position) + 1} of ${parts.length}` : "No text" }} onChange={scrub}/></div>
      <div className="ra-transport"><IconBtn icon={SK.skipBack} label="Previous passage" disabled={!parts.length || position === 0} {...keepKeyboard} onClick={() => { clearSeek(); seek(Math.max(0, position - 1)); }}/>
        <Btn tone="primary" icon={running ? SK.pause : SK.play} className="ra-play" disabled={!supported || !voice || !doc.text.trim() || !active} {...keepKeyboard} onClick={() => {
                clearSeek();
                if (running)
                    speech.pause();
                else
                    speech.play();
            }}>{playLabel}</Btn>
        <IconBtn icon={SK.skipFwd} label="Next passage" disabled={!parts.length || position >= parts.length - 1} {...keepKeyboard} onClick={() => { clearSeek(); seek(Math.min(parts.length - 1, position + 1)); }}/></div>
      <div className="ra-position"><span>{!doc.text ? "Ready when you are" : finished ? "Finished" : `${percent}% · ${remaining} left`}</span><span>{parts.length ? `Passage ${position + 1} / ${parts.length}` : ""}</span></div>
      <div className="ra-status" role="status" aria-live="polite">{status || (speech.mode === "preview" ? "Previewing voice…" : speech.mode === "starting" ? "Starting voice…" : "")}</div>
    </>}</div>
  </div>;
}
