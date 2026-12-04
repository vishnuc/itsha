"use client";
import { useEditorDoc } from "../writer/use-editor-doc.ts";
import { keepKeyboard } from "../../../phone-viewport.ts";
import { EditorialField as MakerField } from "../writer/EditorialField.tsx";
import { EditorVersions } from "../writer/EditorVersions.tsx";
import { copyWriting } from "../writer/shared.tsx";
import { useStreamingText } from "../../../../../../local/adapters/unit_b80e4be91afce082.ts";
import { Btn, Card, IconBtn, Notice, Section, SK, SkIcon } from "../../studio/Studio.tsx";
import { useEffect, useRef, useState } from "react";
import { MakerChoice, MakerFrame, MakerGroup, downloadBlob, safeFileName } from "../kit.tsx";
import { Row, SwitchRow, useToast } from "../../others/ui.tsx";
import { currentNamespace } from "../../../persist.ts";
import { panelInputFingerprint, usePanelCommand } from "../../../../../../local/adapters/unit_5faf58fc95d2bd86.ts";
import { listKey, notifyList } from "../../../list-sync.ts";
import { fmtMinutes } from "../../../tracker-format.ts";
import { act, tz } from "../../tools-api.ts";
import { local_35d18ee9cee4 } from "../../../../../../local/adapters/unit_21e543bde93b6865.ts";
import { savedTools, useSavedRead, type SavedTool } from "../quiz/saved-tools.ts";
import { readMeditation, type MeditationSession } from "./model.ts";
import { BUILT_INS, approximateSeconds } from "./scripts.ts";
import { useMeditationPlayer } from "./player.ts";
import { isPublicView } from "../../../public/public-mode.ts";
import "./meditation.css";
const clock = (seconds: number) => `${Math.floor(Math.max(0, seconds) / 60)}:${String(Math.floor(Math.max(0, seconds)) % 60).padStart(2, "0")}`;
const blank = (): MeditationSession => ({ id: "", title: "My session", minutes: 5, script: "" });
export default function MeditationBody() {
    const toast = useToast(), maker = useEditorDoc(readMeditation, toast.show), { doc, set, canEdit } = maker, local_32e83e92d45d = local_35d18ee9cee4(), read = useSavedRead();
    const [picked, setPicked] = useState<string | null>(null), selection = picked ?? doc.selected ?? BUILT_INS[0].id;
    const setSelection = (id: string) => {
        setPicked(id);
        if (canEdit)
            set(prev => prev.selected === id ? prev : { ...prev, selected: id });
    };
    const [writing, setWriting] = useState(false), [draft, setDraft] = useState(blank), [focus, setFocus] = useState("A quiet break"), [style, setStyle] = useState("gentle"), [suggestion, setSuggestion] = useState("");
    const streaming = useStreamingText(local_32e83e92d45d.busy);
    const [trackers, setTrackers] = useState<SavedTool[]>([]), [notice, setNotice] = useState(""), [preparing, setPreparing] = useState(false);
    const alive = useRef(true), playTicket = useRef(0), log = useRef<{
        namespace: string;
        id: string;
        title: string;
    } | null>(null), liveCanEdit = useRef(canEdit), liveLogging = useRef({ on: doc.log, id: doc.trackerId });
    liveCanEdit.current = canEdit;
    liveLogging.current = { on: doc.log, id: doc.trackerId };
    useEffect(() => { alive.current = true; return () => { alive.current = false; playTicket.current++; }; }, []);
    const player = useMeditationPlayer(seconds => {
        const target = log.current;
        log.current = null;
        if (!target || !liveLogging.current.on || liveLogging.current.id !== target.id || !liveCanEdit.current || !alive.current || currentNamespace() !== target.namespace)
            return;
        const minutes = Math.round(seconds / 60 * 100) / 100;
        if (minutes <= 0)
            return;
        void act({ do: "add", tool: "tracker", in: target.id, data: { entries: [{ value: minutes, text: `Meditation: ${target.title}` }], tz: tz() } }).then(r => {
            if (currentNamespace() !== target.namespace || !alive.current)
                return;
            if (r) {
                notifyList(listKey("tracker", target.id));
                toast.show(`${fmtMinutes(minutes)} logged to Mindful minutes.`);
            }
            else
                toast.show("Session complete. Tracker logging could not finish; check the tracker before adding it yourself.");
        });
    });
    const active = preparing || ["starting", "playing", "paused"].includes(player.state.status), session = [...BUILT_INS, ...doc.sessions].find(s => s.id === selection) ?? BUILT_INS[0];
    const patch = (p: Partial<typeof doc>) => set(prev => ({ ...prev, ...p }));
    function findTrackers() { void read(signal => savedTools("tracker", signal), tools => { const items = tools.filter(t => t.preset === "mindful" || t.basedOn === "mindful"); setTrackers(items); setNotice(items.length ? (items.some(t => t.id === doc.trackerId) ? "" : "Choose the existing Mindful minutes tracker to use.") : "No Mindful minutes tracker found. Logging will be skipped; add one from Organize if you want to track sessions."); }, setNotice); }
    async function play(signal?: AbortSignal): Promise<{
        ok: boolean;
        error?: string;
    }> {
        const ticket = ++playTicket.current, namespace = currentNamespace();
        setPreparing(true);
        log.current = null;
        setNotice("");
        try {
            if (doc.log && canEdit) {
                if (!doc.trackerId)
                    setNotice("No tracker selected. This session will not be logged.");
                else {
                    const response = await act({ do: "read", tool: "tracker", in: doc.trackerId, data: { range: "today", tz: tz() } });
                    if (ticket !== playTicket.current || !alive.current || namespace !== currentNamespace() || signal?.aborted)
                        return { ok: false, error: "The meditation app changed." };
                    const tool = response?.data.tool as {
                        id?: string;
                        preset?: string;
                        options?: {
                            basedOn?: string;
                            value?: string;
                        };
                    } | undefined;
                    if (tool?.id === doc.trackerId && tool.options?.value === "minutes" && (tool.preset === "mindful" || tool.options.basedOn === "mindful"))
                        log.current = { namespace, id: doc.trackerId, title: session.title };
                    else
                        setNotice("The selected tracker could not be verified. This session will not be logged.");
                }
            }
            if (ticket !== playTicket.current || !alive.current || namespace !== currentNamespace() || signal?.aborted)
                return { ok: false, error: "The meditation app changed." };
            if (signal)
                return await player.playChecked(session, doc, signal);
            player.play(session, doc);
            return { ok: true };
        }
        finally {
            if (ticket === playTicket.current && alive.current)
                setPreparing(false);
        }
    }
    usePanelCommand("playback", {
        describe: () => ({ fingerprint: panelInputFingerprint([session.id, session.script, doc.rate, doc.pitch, doc.voice, doc.noise, doc.bell, doc.log, doc.trackerId]), count: 1, files: [] }),
        execute: async (command, ctx) => {
            const action = command.arguments.action;
            if (action === "seek")
                return { applied: false, execution: "needs_input", text: "This meditation player cannot seek. Use its playback controls." };
            if (action === "pause") {
                if (player.state.status === "paused")
                    return { applied: true, text: "The meditation is already paused." };
                if (player.state.status !== "playing" || !player.hasStarted())
                    return { applied: false, execution: "needs_input", text: "No meditation speech has started in this app." };
                player.pause();
                return { applied: true, text: "The meditation is paused in this app." };
            }
            if (player.state.status === "playing")
                return player.hasStarted() ? { applied: true, text: "The meditation is already playing in this app." } : { applied: false, execution: "needs_input", text: "The meditation is still waiting for device speech to start." };
            if (preparing || player.state.status === "starting")
                return { applied: false, execution: "needs_input", text: "The meditation is still starting." };
            const result = player.state.status === "paused" ? await player.resumeChecked(ctx.signal) : await play(ctx.signal);
            if (!ctx.current() || !result.ok)
                return { applied: false, execution: "failed", text: result.error || "The meditation could not start on this device." };
            return { applied: true, text: "The meditation has started playing on this device." };
        },
    });
    function stop() { playTicket.current++; log.current = null; setPreparing(false); player.stop(); }
    function saveSession() {
        if (!canEdit || !draft.title.trim() || !draft.script.trim()) {
            toast.show("Add a title and some words to your script.");
            return;
        }
        const id = draft.id || crypto.randomUUID(), item = { ...draft, id }, next = readMeditation({ ...doc, sessions: doc.sessions.some(s => s.id === id) ? doc.sessions.map(s => s.id === id ? item : s) : [...doc.sessions, item] });
        if (!draft.id && doc.sessions.length >= 12) {
            toast.show("You can save twelve personal sessions. Edit or remove one first.");
            return;
        }
        if (JSON.stringify(next).length > 16384) {
            toast.show("This script exceeds the save limit. Shorten it or remove another saved session.");
            return;
        }
        const before = doc;
        local_32e83e92d45d.stop();
        if (!set(next, 0)) {
            toast.show("Your script is kept in the editor. Check the save status.");
            return;
        }
        setSelection(id);
        setWriting(false);
        setSuggestion("");
        toast.show("Session saved.", maker.undo(before));
    }
    function remove() {
        if (!canEdit || !doc.sessions.some(s => s.id === selection))
            return;
        const before = doc;
        set(prev => ({ ...prev, sessions: prev.sessions.filter(s => s.id !== selection) }), 0);
        setSelection(BUILT_INS[0].id);
        toast.show("Saved session removed.", maker.undo(before));
    }
    const estimate = approximateSeconds(session.script, doc.rate), duration = player.state.duration || estimate, remaining = Math.max(0, duration - player.state.elapsed), percent = player.state.status === "done" ? 100 : Math.min(100, duration ? player.state.elapsed / duration * 100 : 0);
    if (isPublicView())
        return <MakerFrame name="Guided meditation" {...maker}><div className="public-maker-reading">
    {doc.sessions.length ? doc.sessions.map(saved => <article className="public-meditation-script" key={saved.id}><h2>{saved.title}</h2><p>{saved.script}</p></article>) : <p className="mk-note">No saved scripts yet.</p>}
  </div></MakerFrame>;
    return <MakerFrame name="Guided meditation" {...maker} toast={toast} actions={[{ label: "Copy script", onClick: async () => { await copyWriting(session.script); toast.show("Copied."); } }, { label: "Download script", icon: "download", onClick: () => downloadBlob(new Blob([session.title + "\n\n" + session.script], { type: "text/plain;charset=utf-8" }), safeFileName(session.title, "txt")) }, ...(canEdit && doc.sessions.some(s => s.id === selection) ? [{ label: "Remove saved session", icon: "trash", danger: true, disabled: active, onClick: remove }] : [])]}><div className="md-root" data-bar-scroll="full">
    {writing && canEdit ? <><Btn {...keepKeyboard} onClick={() => { local_32e83e92d45d.stop(); setWriting(false); }}>Back to sessions</Btn><MakerGroup title="Write a session"><MakerField label="Title" disabled={local_32e83e92d45d.busy} value={draft.title} maxLength={80} onChange={title => setDraft({ ...draft, title })}/><MakerChoice label="Intended length" disabled={local_32e83e92d45d.busy} value={String(draft.minutes)} options={Array.from({ length: 20 }, (_, i) => ({ value: String(i + 1), label: `${i + 1} ${(i + 1) === 1 ? "minute" : "minutes"}` }))} onChange={minutes => setDraft({ ...draft, minutes: Number(minutes) })}/>
      <MakerField label="Script" disabled={local_32e83e92d45d.busy} multiline value={draft.script} maxLength={12000} onChange={script => setDraft({ ...draft, script })} hint="Add timed silence with [pause 10s]. Keep breathing natural and comfortable."/><Row label="Save session" disabled={local_32e83e92d45d.busy} onClick={saveSession}/>
    </MakerGroup>{null}</> : <>
      <p className="mk-note">Sessions play on this device; timing varies with the voice.</p>
      <Section title="Sessions"><Card><MakerChoice label="Built-in" value={BUILT_INS.some(s => s.id === selection) ? selection : ""} disabled={active} options={BUILT_INS.map(s => ({ value: s.id, label: s.title }))} onChange={setSelection}/>{!!doc.sessions.length && <MakerChoice label="Your sessions" value={doc.sessions.some(s => s.id === selection) ? selection : ""} disabled={active} options={doc.sessions.map(s => ({ value: s.id, label: s.title }))} onChange={setSelection}/>}
        {canEdit && <><Row label="Write a session" chevron disabled={active} onClick={() => { setDraft(blank()); setSuggestion(""); setWriting(true); }}/>{doc.sessions.some(s => s.id === selection) && <Row label="Edit this session" chevron disabled={active} onClick={() => { setDraft({ ...session }); setSuggestion(""); setWriting(true); }}/>}</>}
      </Card></Section>
      <Card><section className="md-player" aria-label="Session player"><h2>{session.title}</h2><div className="md-timer" role="img" aria-label={`${player.state.status === "done" ? "Complete" : clock(remaining) + " approximately remaining"}`}><svg viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="70"/><circle className="md-progress" cx="80" cy="80" r="70" pathLength="100" strokeDasharray={`${percent} 100`}/></svg><div><strong data-done={player.state.status === "done" || undefined}>{player.state.status === "done" ? "Complete" : clock(remaining)}</strong><span>{player.state.status === "paused" ? "Paused" : "Approximate time"}</span></div></div>
        <p className="md-current" aria-live="off">{player.state.text || "Settle in at your own pace."}</p><div className="md-actions">
          {player.state.status === "playing" ? <Btn {...keepKeyboard} tone="primary" className="md-play" aria-label="Pause" onClick={player.pause}><SkIcon d={SK.pause}/></Btn> : player.state.status === "paused" ? <Btn {...keepKeyboard} tone="primary" className="md-play" aria-label="Resume" onClick={player.resume}><SkIcon d={SK.play}/></Btn> : <Btn {...keepKeyboard} tone="primary" className="md-play" aria-label={active ? "Preparing" : "Play session"} disabled={active || !player.supported} onClick={() => void play()}><SkIcon d={SK.play}/></Btn>}
          {active && <IconBtn {...keepKeyboard} round icon={SK.stop} label="Stop" onClick={stop}/>}
        </div>{!player.supported && <p className="mk-note" role="status">Device speech is unavailable in this browser. You can read the script below.</p>}{player.supported && !player.voices.length && <p className="mk-note">No local device voices are available yet. Enable or download a device voice to listen.</p>}{player.state.error && <Notice tone="error">{player.state.error}</Notice>}{(notice || player.state.notice) && <p className="mk-note" role="status">{notice} {player.state.notice}</p>}
      </section></Card>
      <Section title="Playback"><Card><MakerChoice label="Voice" value={doc.voice} disabled={!canEdit || active} options={[{ value: "", label: "Device language" }, ...player.voices.map(v => ({ value: v.voiceURI, label: `${v.name} · ${v.lang}` }))]} onChange={voice => patch({ voice })}/><MakerChoice label="Rate" value={String(doc.rate)} disabled={!canEdit || active} options={[.6, .7, .8, .9, 1, 1.1, 1.2, 1.3, 1.4].map(n => ({ value: String(n), label: `${n}×` }))} onChange={rate => patch({ rate: Number(rate) })}/><MakerChoice label="Pitch" value={String(doc.pitch)} disabled={!canEdit || active} options={[.6, .8, 1, 1.2, 1.4].map(n => ({ value: String(n), label: `${n}×` }))} onChange={pitch => patch({ pitch: Number(pitch) })}/><SwitchRow label="Gentle bell" on={doc.bell} disabled={!canEdit || active} onChange={bell => patch({ bell })}/><SwitchRow label="Soft background noise" on={doc.noise} disabled={!canEdit || active} onChange={noise => patch({ noise })}/></Card></Section>
      {canEdit && <MakerGroup title="Mindful minutes"><SwitchRow label="Log completed sessions" on={doc.log} disabled={active} onChange={value => {
                    patch({ log: value });
                    if (value)
                        findTrackers();
                }} sub="Only to an existing Mindful minutes tracker you choose."/>{doc.log && <><Row label="Find existing trackers" chevron disabled={active} onClick={findTrackers}/>{!!trackers.length && <MakerChoice label="Tracker" value={doc.trackerId} disabled={active} options={trackers.map(t => ({ value: t.id, label: t.name }))} onChange={trackerId => { patch({ trackerId }); setNotice(""); }}/>}<p className="mk-note">Logs elapsed listening minutes only after completion.</p></>}</MakerGroup>}
      {canEdit && <EditorVersions doc={doc} read={readMeditation} set={set} limit={16384} notify={toast.show} disabled={active}/>}
      <details className="md-script"><summary>Read the script</summary><p>{session.script}</p></details>
    </>}
  </div></MakerFrame>;
}
