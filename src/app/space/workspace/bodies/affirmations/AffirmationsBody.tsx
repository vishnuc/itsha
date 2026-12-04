"use client";
import { AudioDownloadStatus } from "../../audio/AudioDownloadStatus.tsx";
import { downloadMedia, mediaDownload, setMediaDownload } from "../../media-download.ts";
import { cancelSoundDownload, useSoundDownload, type DownloadOwner } from "../../audio/focus-music/focus-station.ts";
import { SoundDownloadStatus } from "../../audio/focus-music/SoundDownloadStatus.tsx";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FOCUS_GENRES, migrateSoundId, soundStation, stationSoundId } from "../../audio/focus-music/genres.ts";
import { useAppearanceMedia } from "../../AppearanceContext.tsx";
import { holdAmbientSound } from "../../ambient-audio-focus.ts";
import { KeyboardAwareComposer } from "../../KeyboardAwareComposer.tsx";
import { useTabbedScrollUnder } from "../../compose-foot.ts";
import { isPublicView } from "../../public/public-mode.ts";
import { listKey, notifyList, subscribeList } from "../../list-sync.ts";
import { currentNamespace, subscribeNamespace } from "../../persist.ts";
import { keepKeyboard } from "../../phone-viewport.ts";
import { instanceOf, legacyRef, type ToolOptions } from "../../tools.ts";
import { toolOf } from "../../modules.ts";
import { useWidget } from "../../widget-context.tsx";
import { panelInputFingerprint, usePanelCommand } from "../../../../../local/adapters/unit_5faf58fc95d2bd86.ts";
import { useMessageCard } from "../../tool-alert.tsx";
import { WIcon } from "../../WIcon.tsx";
import PanelLoader from "../../PanelLoader.tsx";
import type { Page, NoteAudio } from "../../items.ts";
import { act } from "../tools-api.ts";
import { audioUrl, clock, removeAudioPage, restoreAudioPage, stop as stopNotes, uploadAudio } from "../../../../../local/adapters/unit_6dcd04af9482eeee.ts";
import { Recorder } from "../notes/Recorder.tsx";
import { Btn, IconBtn, Slider } from "../studio/Studio.tsx";
import { PlaylistEditor, useListeningLists, type ListeningList } from "./Playlists.tsx";
import { Position } from "./Position.tsx";
import { RecordingLibrary } from "./RecordingLibrary.tsx";
import { RowMenu } from "../RowMenu.tsx";
import { ConfirmDialog } from "../ConfirmAction.tsx";
import { type ToolMoreItem } from "../ToolMoreMenu.tsx";
import { CHROME } from "../../icons.ts";
import { ToolFrame } from "../ToolFrame.tsx";
import { ToolSaveStatus, useToolOptions } from "../useToolOptions.tsx";
import { EMPTY_PROGRESS } from "./player.ts";
import { AffirmationSession, liveAffirmation, stopAffirmation, useAffirmationSession } from "../../audio/affirmation-session.ts";
import { playbackBoard, stopPlayback, useOwnPlayerOnScreen, type PlaybackSource } from "../../audio/playback-hub.ts";
import { spaceAccess } from "../../space-access.ts";
import { widgetLabel } from "../../tool-names.ts";
import "./affirmations.css";
const MIC = "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8";
const PLAY = "M9 5l10 7-10 7z", PAUSE = "M8 5v14M16 5v14";
const REPEAT = "M4 8h13l-3-3M20 16H7l3 3M20 8v3M4 16v-3";
const MUSIC = "M9 18V6l10-2v12M9 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0M19 16a2 2 0 1 1-4 0 2 2 0 0 1 4 0";
const PREVIOUS = "M6 5v14M18 5L8 12l10 7z", NEXT = "M18 5v14M6 5l10 7-10 7z";
const DEFAULTS = { gap: 3, sound: "", voice: 1, music: 0.3, noise: true };
const PLAY_EVENT = "itsha-affirmation-play";
const titleOf = (page: Page) => page.text.split("\n")[0].trim() || "My affirmation";
const noProgress = EMPTY_PROGRESS;
export default function AffirmationsBody({ wkey }: {
    wkey: string;
}) {
    const widget = useWidget();
    const mobileHeader = !!(widget?.compact ?? widget?.mobile) && !isPublicView();
    const root = useRef<HTMLDivElement>(null);
    const tabbed = useTabbedScrollUnder(root, !isPublicView());
    const inRef = toolOf(wkey) ?? legacyRef("affirmations");
    const [resolvedId, setResolvedId] = useState<string | null>(null);
    const toolId = instanceOf(wkey) ?? resolvedId;
    const ownAudio = !widget?.foreign;
    const canEdit = (widget?.canEdit ?? true) && ownAudio;
    const active = widget?.active ?? true;
    const appearance = useAppearanceMedia();
    const [rows, setRows] = useState<Page[] | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [recording, setRecording] = useState(false);
    const [name, setName] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [busy, setBusy] = useState(false);
    const [reload, setReload] = useState(0);
    const sourceKey = `affirmations:${inRef}`;
    const keyRef = useRef(sourceKey);
    keyRef.current = sourceKey;
    const session = useAffirmationSession(ownAudio ? sourceKey : null);
    const sessionRef = useRef(session);
    sessionRef.current = session;
    const adopt = () => { const live = liveAffirmation(sourceKey); return live?.source.spaceId === spaceAccess().spaceId ? live : null; };
    const adopted = session?.source.spaceId === spaceAccess().spaceId;
    const playing = !!session?.live.playing;
    const loading = !!session?.live.loading;
    const playSession = session ? session.id : null;
    const progress = session?.live.progress ?? noProgress;
    const playId = session ? progress.id : null;
    const musicState = session?.live.musicState ?? "";
    const packOwner: DownloadOwner = `affirmation:${sourceKey}`;
    const packRequest = useSoundDownload();
    const packDownload = packRequest?.owner === packOwner ? packRequest : null;
    const [exportPage, setExportPage] = useState<Page | null>(null);
    const exportBusy = useRef(false), exportRevision = useRef(0);
    useEffect(() => {
        if (!active)
            cancelSoundDownload(packOwner);
        return () => cancelSoundDownload(packOwner);
    }, [active, packOwner]);
    const [listId, setListId] = useState(() => String(adopt()?.live.meta.listId ?? ""));
    const [editingList, setEditingList] = useState<ListeningList | null>(null);
    const [removedList, setRemovedList] = useState<ListeningList | null>(null);
    const [removingList, setRemovingList] = useState<ListeningList | null>(null);
    const [removed, setRemoved] = useState<Page[]>([]);
    const [sleepMinutes, setSleepMinutes] = useState(() => adopt()?.live.sleepMinutes ?? 0);
    const latestSleep = useRef(sleepMinutes);
    latestSleep.current = sleepMinutes;
    const [sessionMessage, setSessionMessage] = useState("");
    const [offline, setOffline] = useState(false);
    const transport = useRef(false);
    const audioOrigin = useRef(Symbol("affirmations"));
    const lists = useListeningLists(inRef, ownAudio);
    const attempt = useRef(0);
    const alive = useRef(true);
    const writing = useRef(false);
    const origin = useRef<string | null>(null);
    const version = useRef(0);
    const scope = useRef(currentNamespace());
    const uploaded = useRef(new WeakMap<Blob, NoteAudio>());
    const key = useMemo(() => listKey("note", inRef), [inRef]);
    const { opts, receiveOptions, configure, status, version: optionVersion } = useToolOptions("note", inRef, { affirmation: DEFAULTS });
    const settings = opts.affirmation ?? DEFAULTS;
    const latestSettings = useRef(settings);
    latestSettings.current = settings;
    const allClips = useMemo(() => (rows ?? []).filter(page => page.audio).sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id)), [rows]);
    const listeningList = lists.lists.find(list => list.id === listId);
    const clips = useMemo(() => {
        if (!listeningList)
            return allClips;
        const byId = new Map(allClips.map(page => [page.id, page]));
        return listeningList.clips.flatMap(id => byId.has(id) ? [byId.get(id)!] : []);
    }, [allClips, listeningList]);
    const playlist = useMemo(() => clips.map(page => ({ id: page.id, url: audioUrl(page.audio!.id), title: titleOf(page) })), [clips]);
    const playlistDuration = useMemo(() => clips.reduce((sum, page) => sum + (page.audio?.ms ?? 0), 0) / 1000, [clips]);
    const selected = clips.find(page => page.id === (playId ?? selectedId)) ?? clips[0] ?? null;
    const player = useRef<HTMLElement>(null);
    useOwnPlayerOnScreen(adopted ? sourceKey : null, player, !!selected);
    const selectedSound = migrateSoundId(settings.sound) ?? "";
    const station = soundStation(selectedSound);
    const sound = station ? `fm:${station}` : appearance?.sounds.find(item => item.id === selectedSound)?.url ?? "";
    const valid = useCallback(() => alive.current && scope.current === currentNamespace(), []);
    const refresh = useCallback(() => setReload(value => value + 1), []);
    const nudge = useCallback(() => notifyList(key, origin.current), [key]);
    useMessageCard(error, () => setError(null));
    const stop = useCallback(() => {
        attempt.current++;
        stopAffirmation(keyRef.current);
    }, []);
    useEffect(() => {
        if (progress.id)
            setSelectedId(progress.id);
    }, [progress.id]);
    useEffect(() => {
        alive.current = true;
        return () => { alive.current = false; attempt.current++; };
    }, []);
    useEffect(() => session?.attach(notice => {
        if (!valid())
            return;
        if (notice.kind === "sleep")
            setSessionMessage(notice.message);
        else
            setError(notice.message);
    }), [session, valid]);
    useEffect(() => {
        const listener = (event: Event) => {
            if ((event as CustomEvent).detail !== audioOrigin.current)
                stop();
        };
        window.addEventListener(PLAY_EVENT, listener);
        const accountOff = subscribeNamespace(() => {
            if (scope.current === currentNamespace())
                return;
            attempt.current++;
            setRecording(false);
            setRows(null);
            setRemoved([]);
            setRemovedList(null);
            setEditingList(null);
            setListId("");
        });
        return () => { accountOff(); window.removeEventListener(PLAY_EVENT, listener); };
    }, [stop]);
    useEffect(() => {
        const update = () => setOffline(!navigator.onLine);
        update();
        window.addEventListener("online", update);
        window.addEventListener("offline", update);
        return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
    }, []);
    useEffect(() => {
        if (recording)
            return holdAmbientSound();
    }, [recording]);
    useEffect(() => { session?.mix(settings.voice, settings.music); }, [session, settings.voice, settings.music]);
    useEffect(() => { session?.setGap(settings.gap); }, [session, settings.gap]);
    useEffect(() => {
        if (!session)
            return;
        let live = true;
        void session.setMusic(sound).then(failure => {
            if (live && valid() && failure)
                setError(failure);
        });
        return () => { live = false; };
    }, [sound, session, valid]);
    useEffect(() => {
        if (!active)
            return;
        const subscription = subscribeList(key, refresh, widget?.id);
        origin.current = subscription.origin;
        return () => { origin.current = null; subscription.off(); };
    }, [active, key, refresh, widget?.id]);
    useEffect(() => {
        if (!active || writing.current)
            return;
        const controller = new AbortController(), at = version.current, optionsAt = optionVersion.current;
        void act({ do: "read", tool: "note", in: inRef }, controller.signal).then(reply => {
            if (!valid() || controller.signal.aborted || at !== version.current || writing.current)
                return;
            if (!reply) {
                setLoadFailed(true);
                return;
            }
            const tool = reply.data.tool as {
                id?: string;
                options?: ToolOptions;
            } | undefined;
            setRows((reply.data.pages as Page[] | undefined) ?? []);
            setLoadFailed(false);
            if (tool?.id)
                setResolvedId(tool.id);
            if (tool?.options)
                receiveOptions(tool.options, optionsAt);
        });
        return () => controller.abort();
    }, [active, inRef, reload, optionVersion, receiveOptions, valid]);
    useEffect(() => {
        if (!session || !adopted || !rows || !lists.ready)
            return;
        if (!session.setPlaylist(playlist))
            stop();
    }, [playlist, session, adopted, rows, lists.ready, stop]);
    useEffect(() => {
        if (session && adopted)
            session.setMeta({ listId });
    }, [session, adopted, listId]);
    useEffect(() => {
        if (!listId || listeningList || !lists.ready)
            return;
        stop();
        setListId("");
        setSelectedId(null);
        setSessionMessage("This playlist is no longer available on this device.");
    }, [listId, listeningList, lists.ready, stop]);
    useEffect(() => {
        if (!ownAudio) {
            stop();
            setRecording(false);
        }
    }, [ownAudio, stop]);
    usePanelCommand("affirmations", {
        describe: () => ({ fingerprint: panelInputFingerprint([allClips.map(page => [page.id, page.audio?.id, page.text]), lists.lists, listId, settings]), count: allClips.length, files: allClips.map(page => ({ name: titleOf(page), type: "audio/*", size: 0 })),
            items: [...lists.lists.map(list => ({ kind: "playlist" as const, id: list.id, name: list.name, ...(list.id === listeningList?.id ? { chosen: true as const } : {}) })),
                ...allClips.filter(page => page.audio).map(page => ({ kind: "recording" as const, id: page.id, name: titleOf(page) }))] }),
        preflight: () => !canEdit ? "This recording library is read-only." : !rows || busy || recording || loading || transport.current ? "Wait for the recording library to become ready." : !allClips.length ? "Add your recordings to this library first." : undefined,
        execute: async (command, ctx) => {
            const a = command.arguments;
            if (a.action === "pause") {
                await sessionRef.current?.pause();
                if (!ctx.current())
                    throw Error("This app changed.");
                return { applied: true, text: "Paused the recording playlist." };
            }
            const named = a.name?.trim().toLowerCase();
            const targetList = a.playlist_id ? lists.lists.find(list => list.id === a.playlist_id)
                : named ? lists.lists.find(list => list.name.trim().toLowerCase() === named) : listeningList;
            if (a.playlist_id && !targetList)
                throw Error("That playlist no longer exists in this library.");
            const ids = a.recording_ids ?? (targetList ? targetList.clips.filter(id => allClips.some(page => page.id === id && page.audio)) : clips.map(page => page.id));
            const chosen = ids.map(id => allClips.find(page => page.id === id));
            if (!ids.length || chosen.some(page => !page?.audio))
                throw Error("Choose the current recording IDs from this library; no recording was removed.");
            const list = { id: targetList?.id ?? crypto.randomUUID(), name: a.name ?? targetList?.name ?? "My recordings", clips: ids };
            if (!ctx.current() || !lists.save(list))
                throw Error("The playlist could not be saved on this device.");
            const nextSettings = { ...latestSettings.current, ...(a.gap !== undefined ? { gap: a.gap } : {}) };
            if (!await configure({ affirmation: nextSettings }, canEdit && !!rows, nudge) || !ctx.current())
                throw Error("The recording gap could not be saved.");
            latestSettings.current = nextSettings;
            stop();
            setListId(list.id);
            setSelectedId(ids[0]);
            if (a.action === "configure")
                return { applied: true, text: `Prepared the ${ids.length}-recording playlist in the requested order with a ${nextSettings.gap}-second gap.` };
            stopNotes();
            window.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: audioOrigin.current }));
            ++attempt.current;
            const started = await AffirmationSession.begin(source(), chosen.map(page => ({ id: page!.id, url: audioUrl(page!.audio!.id), title: titleOf(page!) })), ids[0], { gap: nextSettings.gap, voice: nextSettings.voice, music: nextSettings.music }, { sleepMinutes: latestSleep.current, meta: { listId: list.id } });
            if (!started || !ctx.current())
                throw Error("This browser could not start the requested playlist. Press Play in the app to allow audio.");
            return { applied: true, text: `Started the ${ids.length}-recording playlist with a ${nextSettings.gap}-second gap.` };
        },
    });
    const change = (patch: Partial<typeof settings>) => {
        void configure({ affirmation: { ...latestSettings.current, ...patch } }, canEdit && !!rows, nudge);
    };
    const changeSleep = (minutes: number) => {
        latestSleep.current = minutes;
        setSleepMinutes(minutes);
        session?.setSleep(minutes);
    };
    const source = (): PlaybackSource => ({
        key: sourceKey, kind: "affirmations", toolId, name: widgetLabel(wkey, "Voice affirmations", widget?.id), icon: MIC,
        spaceId: spaceAccess().spaceId, spaceName: playbackBoard()?.spaceName ?? "", tid: widget?.id ?? null, wkey,
    });
    async function togglePlayback() {
        if (loading || transport.current || !selected)
            return;
        if (!session) {
            await play(selected);
            return;
        }
        transport.current = true;
        try {
            if (playing)
                await session.pause();
            else
                await session.play();
        }
        finally {
            transport.current = false;
        }
    }
    async function play(page: Page) {
        if (!page.audio || !ownAudio || !playlist.length || loading || transport.current)
            return;
        if (playId === page.id && session) {
            await togglePlayback();
            return;
        }
        if (session) {
            await jump(page.id, 0, true);
            return;
        }
        transport.current = true;
        setSelectedId(page.id);
        const token = ++attempt.current;
        stopNotes();
        window.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: audioOrigin.current }));
        setSessionMessage("");
        try {
            const started = await AffirmationSession.begin(source(), playlist, page.id, { gap: settings.gap, voice: settings.voice, music: settings.music }, { sleepMinutes: latestSleep.current, meta: { listId } });
            if (!started || token !== attempt.current)
                return;
            started.mix(latestSettings.current.voice, latestSettings.current.music);
            if (latestSettings.current.gap !== settings.gap)
                started.setGap(latestSettings.current.gap);
        }
        catch (error) {
            if (!valid() || token !== attempt.current)
                return;
            if ((error as {
                name?: string;
            })?.name !== "AbortError")
                setError(error instanceof Error ? error.message : "Couldn’t play your affirmations.");
        }
        finally {
            transport.current = false;
        }
    }
    async function jump(id: string, seconds = 0, resumePlayback = false) {
        if (transport.current || !session)
            return;
        transport.current = true;
        try {
            await session.jump(id, seconds, resumePlayback);
        }
        finally {
            transport.current = false;
        }
    }
    const chooseList = (id: string) => { stop(); setSelectedId(null); setListId(id); setSessionMessage(""); };
    const beginWrite = () => {
        if (!canEdit || writing.current)
            return false;
        writing.current = true;
        version.current++;
        setBusy(true);
        return true;
    };
    const finishWrite = () => {
        writing.current = false;
        if (valid()) {
            setBusy(false);
            refresh();
        }
    };
    async function saveRecording(blob: Blob, ms: number): Promise<string | null> {
        if (!toolId || !beginWrite())
            return "Wait for the library to finish loading, then try again.";
        try {
            let audio = uploaded.current.get(blob);
            if (!audio) {
                const result = await uploadAudio(toolId, blob, ms);
                if (typeof result === "string")
                    return result;
                audio = result;
                uploaded.current.set(blob, audio);
            }
            const savedAudio = audio;
            const read = await act({ do: "read", tool: "note", in: inRef });
            if (!read)
                return "Couldn’t check your library. Your recording is here for retry.";
            let saved = (read.data.pages as Page[] | undefined)?.find(page => page.audio?.id === savedAudio.id);
            if (!saved) {
                const reply = await act({ do: "add", tool: "note", in: inRef, data: { items: [{ text: name.trim() || "My affirmation", audio }] } });
                saved = (reply?.data.pages as Page[] | undefined)?.[0];
                if (!saved) {
                    const repair = await act({ do: "read", tool: "note", in: inRef });
                    saved = (repair?.data.pages as Page[] | undefined)?.find(page => page.audio?.id === savedAudio.id);
                }
            }
            if (!saved)
                return "Couldn’t save the affirmation. Your recording is here for retry.";
            const kept = saved;
            if (valid()) {
                setSelectedId(kept.id);
                setRows(previous => [...(previous ?? []).filter(page => page.id !== kept.id), kept]);
                if (listeningList && !listeningList.clips.includes(kept.id) && !lists.save({ ...listeningList, clips: [...listeningList.clips, kept.id] }))
                    setListId("");
            }
            nudge();
            return null;
        }
        finally {
            finishWrite();
        }
    }
    async function remove(page: Page) {
        if (!toolId || !beginWrite())
            return false;
        try {
            if (!await removeAudioPage(toolId, page))
                return false;
            if (valid()) {
                if (playId === page.id)
                    stop();
                setRows(previous => previous?.filter(row => row.id !== page.id) ?? []);
                setRemoved(previous => [...previous, page].slice(-20));
            }
            nudge();
            return true;
        }
        finally {
            finishWrite();
        }
    }
    async function undoRemove() {
        const page = removed[removed.length - 1];
        if (!page || !toolId || !beginWrite())
            return;
        try {
            const saved = await restoreAudioPage(toolId, page);
            if (!valid())
                return;
            if (!saved) {
                setError("Couldn’t restore the recording. Try Undo again when you’re online.");
                return;
            }
            setRows(previous => [...(previous ?? []).filter(row => row.id !== saved.id), saved]);
            setRemoved(previous => previous.filter(item => item.id !== page.id));
            lists.replaceClip(page.id, saved.id);
            nudge();
        }
        finally {
            finishWrite();
        }
    }
    async function saveName(page: Page, name: string) {
        if (!name.trim() || !beginWrite())
            throw Error("Wait for the current save to finish.");
        try {
            const rest = page.text.indexOf("\n");
            const text = name.trim() + (rest < 0 ? "" : page.text.slice(rest));
            const reply = await act({ do: "update", tool: "note", in: inRef, data: { match: page.id, text, baseText: page.text } });
            const saved = reply?.data.page as Page | undefined;
            if (!saved)
                throw Error("Couldn’t rename this affirmation. Your name is kept for retry.");
            if (valid())
                setRows(previous => previous?.map(row => row.id === saved.id ? saved : row) ?? []);
            nudge();
        }
        finally {
            finishWrite();
        }
    }
    async function download(page: Page) {
        if (!page.audio || exportBusy.current)
            return;
        exportBusy.current = true;
        const revision = ++exportRevision.current;
        setExportPage(page);
        try {
            const src = audioUrl(page.audio.id);
            const blob = await downloadMedia(src, 8 * 1024 * 1024);
            if (!valid() || revision !== exportRevision.current)
                return;
            setMediaDownload(src, { ...mediaDownload(src), phase: "ready" });
            const url = URL.createObjectURL(blob);
            const ext = ({ "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/ogg": "ogg", "audio/wav": "wav" } as Record<string, string>)[blob.type.split(";")[0]] ?? "webm";
            const link = document.createElement("a");
            link.href = url;
            link.download = `${titleOf(page).replace(/[^a-zA-Z0-9 _-]/g, "_")}.${ext}`;
            document.body.append(link);
            link.click();
            link.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        catch {
            if (valid() && revision === exportRevision.current)
                setError("Couldn’t download this recording. Try again when you’re online.");
        }
        finally {
            exportBusy.current = false;
        }
    }
    const beginRecording = () => {
        if (!canEdit || !rows || !toolId || busy)
            return;
        stop();
        stopPlayback("stopped");
        stopNotes();
        window.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: audioOrigin.current }));
        setName("");
        setRecording(true);
    };
    const rowActions = useRef({ play, download, saveName, remove });
    rowActions.current = { play, download, saveName, remove };
    const controls = <section className="va-settings" aria-label="Playback settings">
    <div className="va-section va-settings-title"><strong>Playback</strong></div>
    <div className="va-controls">
      <label className="va-setting"><span><WIcon d={MUSIC}/><span>Background sound</span></span>
        <span className="va-select"><select aria-label="Background music" value={selectedSound} disabled={!canEdit || !rows} onChange={event => change({ sound: event.target.value })}>
          <option value="">No music</option>{FOCUS_GENRES.map(item => <option key={item.id} value={stationSoundId(item.id)}>{item.name}</option>)}
          {appearance?.sounds.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          {selectedSound && !sound && <option value={selectedSound}>Unavailable on this device</option>}
        </select><WIcon d="M7 10l5 5 5-5"/></span>
      </label>
      {selectedSound && !sound && <p className="va-hint">This uploaded sound is unavailable here. Choose another sound or add it in Appearance.</p>}
      <label className="va-setting"><span>Sleep timer<b>{playSession !== null && progress.sleepRemaining !== null ? clock(Math.ceil(progress.sleepRemaining)) : ""}</b></span>
        <span className="va-select"><select aria-label="Sleep timer" value={sleepMinutes} disabled={!ownAudio} onChange={event => changeSleep(Number(event.target.value))}>
          <option value={0}>Off</option>{[5, 10, 15, 30, 60].map(minutes => <option key={minutes} value={minutes}>{minutes} minutes</option>)}
        </select><WIcon d="M7 10l5 5 5-5"/></span>
        {sleepMinutes > 0 && <small>{playSession === null ? "Starts with playback." : "Ends even while paused."} Fades out over the last 8 seconds.</small>}
      </label>
      <details className="va-mix"><summary>Voice &amp; music mix<span>{Math.round(settings.voice * 100)}% / {Math.round(settings.music * 100)}%</span></summary>
        <Slider label="Voice volume" min={0} max={1} step={.05} value={settings.voice} format={value => `${Math.round(value * 100)}%`} onChange={value => change({ voice: value })} disabled={!canEdit || !rows}/>
        <Slider label="Music volume" min={0} max={1} step={.05} value={settings.music} format={value => `${Math.round(value * 100)}%`} onChange={value => change({ music: value })} disabled={!canEdit || !rows || !sound}/>
        {settings.voice === 0 && <p className="va-hint">Voice is muted.</p>}
      </details>
      <AudioDownloadStatus src={sound && !sound.startsWith("fm:") ? sound : undefined} active={active} onStop={() => { void session?.setMusic(""); }} onRetry={() => { void session?.setMusic(sound, true); }}/>
      <SoundDownloadStatus state={packDownload} indicator/>
      {!packDownload && musicState === "loading" && <p className="va-hint" role="status">Loading background sound…</p>}
      {!packDownload && musicState === "error" && <div className="va-retry"><span>Background sound unavailable. Voice continues.</span><Btn tone="ghost" onClick={() => {
                void session?.setMusic(sound, true);
            }} {...keepKeyboard}>Retry</Btn></div>}
      {!canEdit && ownAudio && <p className="va-hint">Read-only library. Saved playback settings cannot be changed.</p>}
    </div>
  </section>;
    const options = <div className="va-options stu">
    <div className="va-setting"><span><WIcon d={REPEAT}/><span>Between affirmations</span><b className="va-value">{settings.gap}s</b></span>
      <Slider bare label="Pause between affirmations" min={0} max={10} value={settings.gap} disabled={!canEdit || !rows} onChange={value => change({ gap: value })} inputProps={{ "aria-label": "Pause between affirmations", "aria-valuetext": settings.gap ? `${settings.gap} seconds` : "No pause" }}/>
      <span className="va-range-ends" aria-hidden="true"><small>No pause</small><small>10 seconds</small></span>
    </div>
    <div className="va-setting"><span>Voice volume <b>{Math.round(settings.voice * 100)}%</b></span><Slider bare label="Voice volume" min={0} max={1} step={0.05} value={settings.voice} onChange={value => change({ voice: value })} disabled={!canEdit || !rows} inputProps={{ "aria-label": "Voice volume", "aria-valuetext": `${Math.round(settings.voice * 100)}%` }}/></div>
    <div className="va-setting"><span>Music volume <b>{Math.round(settings.music * 100)}%</b></span><Slider bare label="Music volume" min={0} max={1} step={0.05} value={settings.music} onChange={value => change({ music: value })} disabled={!canEdit || !rows} inputProps={{ "aria-label": "Music volume", "aria-valuetext": `${Math.round(settings.music * 100)}%` }}/></div>
    <label className="va-noise"><input type="checkbox" checked={settings.noise} disabled={!canEdit || recording || !rows} onChange={event => change({ noise: event.target.checked })}/><span>Reduce background noise<small>Cleans new recordings on this device.</small></span></label>
    <ToolSaveStatus status={status}/>
  </div>;
    const current = playSession !== null && playId === selected?.id;
    const waiting = current && playing && progress.waiting;
    const rounds = current ? progress.rounds : 0;
    const position = Math.max(0, clips.findIndex(page => page.id === selected?.id)) + 1;
    const duration = current ? progress.duration : (selected?.audio?.ms ?? 0) / 1000;
    const elapsed = current ? Math.min(progress.at, duration) : 0;
    const skip = (direction: number) => {
        if (!clips.length || !selected)
            return;
        const page = clips[(Math.max(0, clips.findIndex(item => item.id === selected.id)) + direction + clips.length) % clips.length];
        if (playSession !== null)
            void jump(page.id);
        else
            setSelectedId(page.id);
    };
    const playlistHead = rows && !recording && ownAudio && allClips.length > 0 ? <section className="va-playlists" aria-label="Listening playlist">
      <label className="va-setting"><span>Playlist<small>On this device</small></span><span className="va-select"><select aria-label="Listening playlist" value={listeningList?.id ?? ""} disabled={!!editingList} onChange={event => chooseList(event.target.value)}>
        <option value="">All recordings</option>{lists.lists.map(list => <option key={list.id} value={list.id}>{list.name}</option>)}
      </select><WIcon d="M7 10l5 5 5-5"/></span></label>
      {!editingList && <div className="va-list-actions"><span>{clips.length} {clips.length === 1 ? "recording" : "recordings"} · {clock(playlistDuration)}</span>
        <Btn tone="ghost" onClick={() => { stop(); setEditingList({ id: crypto.randomUUID(), name: "", clips: clips.map(page => page.id) }); }} {...keepKeyboard}>New playlist</Btn>
        {listeningList && <><Btn tone="ghost" onClick={() => { stop(); setEditingList(listeningList); }} {...keepKeyboard}>Edit</Btn>
          <RowMenu name={listeningList.name} className="va-more" remove={{ label: `Remove ${listeningList.name}?`, menuLabel: "Remove playlist", description: "Recordings stay in your library. You can undo this removal.", onConfirm: async () => {
                        if (!lists.remove(listeningList.id))
                            return false;
                        setRemovedList(listeningList);
                        chooseList("");
                        return true;
                    } }}/></>}
      </div>}
    </section> : null;
    const mobileItems: ToolMoreItem[] = playlistHead && !editingList ? [
        { label: "Listening playlist", submenu: [
                { label: "All recordings", checked: !listeningList, onSelect: () => chooseList("") },
                ...lists.lists.map(list => ({ label: list.name, checked: listeningList?.id === list.id, onSelect: () => chooseList(list.id) }))
            ] },
        { label: "New playlist", icon: CHROME.plus, onSelect: () => { stop(); setEditingList({ id: crypto.randomUUID(), name: "", clips: clips.map(page => page.id) }); } },
        ...(listeningList ? [
            { label: "Edit playlist", icon: CHROME.pencil, onSelect: () => { stop(); setEditingList(listeningList); } },
            { label: "Remove playlist", icon: CHROME.trash, onSelect: () => setRemovingList(listeningList) }
        ] : [])
    ] : [];
    return <ToolFrame kind="note" toolId={toolId} icon={MIC} hideParent settings={options} mobileItems={mobileItems}>
    <div ref={root} className="va stu" data-bar-root="" data-empty={!allClips.length ? "" : undefined} data-recording={recording ? "" : undefined}>
      {!mobileHeader && tabbed && playlistHead && <div className="va-head" data-bar-glass="">{playlistHead}</div>}
      {removingList && <ConfirmDialog label={`Remove ${removingList.name}?`} description="Recordings stay in your library. You can undo this removal." onClose={() => setRemovingList(null)} onConfirm={async () => {
                if (!lists.remove(removingList.id))
                    return false;
                setRemovedList(removingList);
                chooseList("");
                return true;
            }}/>}
      <div className="va-scroll" data-bar-scroll={isPublicView() ? undefined : "full"}><div className="va-content">
      {exportPage?.audio && <AudioDownloadStatus src={audioUrl(exportPage.audio.id)} active={active} onStop={() => { exportRevision.current++; }} onRetry={() => { void download(exportPage); }}/>}

        {!ownAudio && <p className="va-hint">Recordings are private to this library’s owner.</p>}
        {offline && ownAudio && <p className="va-offline" role="status">Offline. Playlists stay available; audio may need a connection.</p>}
        {loadFailed && <p className="va-load compact-tool-notice" role="alert"><span>Couldn’t refresh your affirmations.</span><button type="button" onClick={refresh}>Try again</button></p>}
        {lists.error && <div className="va-retry va-inline-error" role="alert"><span>{lists.error}</span><Btn tone="ghost" onClick={lists.retry} {...keepKeyboard}>Retry</Btn></div>}
        {removed.length > 0 && canEdit && <div className="va-undo" role="status"><span>Removed “{titleOf(removed[removed.length - 1])}”</span><Btn tone="ghost" disabled={busy} onClick={() => void undoRemove()} {...keepKeyboard}>Undo</Btn></div>}
        {removedList && <div className="va-undo" role="status"><span>Playlist removed</span><Btn tone="ghost" onClick={() => {
                if (lists.save(removedList)) {
                    chooseList(removedList.id);
                    setRemovedList(null);
                }
            }} {...keepKeyboard}>Undo</Btn></div>}
        {!rows ? !loadFailed && <PanelLoader name="your affirmations" delay/> : recording ? <KeyboardAwareComposer as="div" dock="inline" className="va-record">
          <div className="va-section"><WIcon d={MIC}/><strong>Add affirmation</strong></div>
          <Recorder affirmation noiseReduction={settings.noise} onSave={saveRecording} onClose={() => setRecording(false)} previewField={<label className="va-setting"><span>Name</span><input type="text" aria-label="Affirmation name" maxLength={80} placeholder="e.g. I believe in myself" value={name} disabled={busy} onChange={event => setName(event.target.value)}/></label>}/>
          <p className="va-hint">Speak a hand’s width from the microphone. {settings.noise ? "Noise reduction applies to new microphone recordings." : "Noise reduction is off."}</p>
        </KeyboardAwareComposer> : <>
          {!mobileHeader && !tabbed && playlistHead}
          {mobileHeader && !editingList && playlistHead && <p className="va-hint">{listeningList?.name ?? "All recordings"} · {clips.length} {clips.length === 1 ? "recording" : "recordings"} · {clock(playlistDuration)}</p>}
          {editingList ? <PlaylistEditor key={editingList.id} list={editingList} pages={allClips} onClose={() => setEditingList(null)} onSave={list => {
                    if (!lists.save(list))
                        return false;
                    chooseList(list.id);
                    return true;
                }}/> : <>
          {selected ? <section ref={player} className="va-player" aria-label="Affirmation player">
            <div className="va-transport">
              <IconBtn icon={PREVIOUS} label="Previous affirmation" disabled={loading || !ownAudio} onClick={() => skip(-1)} {...keepKeyboard}/>
            <div className="va-dial">
              <svg viewBox="0 0 160 160" aria-hidden="true"><circle className="va-ring" cx="80" cy="80" r="70"/><circle className="va-progress" cx="80" cy="80" r="70" pathLength="1" strokeDasharray={`${current ? progress.fraction : 0} 1`}/></svg>
              <button type="button" className="va-play" aria-label={loading ? "Loading affirmations" : current && playing ? "Pause affirmations" : playSession !== null ? "Resume affirmations" : "Play all affirmations"} aria-pressed={current && playing} disabled={loading || !ownAudio} onClick={() => void togglePlayback()} {...keepKeyboard}>
                {loading ? <span className="va-loading" aria-hidden="true"/> : <WIcon d={current && playing ? PAUSE : PLAY}/>}<span className="va-loop-label">{loading ? "Loading" : current && playing ? "Pause" : playSession !== null ? "Resume" : "Play all"}</span>
              </button>
            </div>
              <IconBtn icon={NEXT} label="Next affirmation" disabled={loading || !ownAudio} onClick={() => skip(1)} {...keepKeyboard}/>
            </div>
            <h3>{titleOf(selected)}</h3>
            <p className="va-playlist-label">{position} of {clips.length} · {listeningList ? "loops this playlist" : "loops all recordings"}</p>
            <AudioDownloadStatus src={selected.audio ? audioUrl(selected.audio.id) : undefined} active={active} onStop={stop} onRetry={() => { void play(selected); }}/>
            <Position id={selected.id} at={elapsed} duration={duration} disabled={!current || loading} onSeek={value => void jump(selected.id, value)}/>
            <p className="va-hint" aria-live="off">{loading ? "Preparing audio…" : current && !playing ? "Paused" : waiting ? progress.nextIn === null ? "Loading the next affirmation…" : `Next affirmation in ${Math.ceil(progress.nextIn)}s` : current && playing ? "Playing" : "Ready to listen"}</p>
            <div className="va-session"><span className="va-session-count"><WIcon d={REPEAT}/>{rounds} {rounds === 1 ? "round" : "rounds"}</span>{(playSession !== null || loading) && <button type="button" onClick={stop} {...keepKeyboard}>End session</button>}</div>
          </section> : listeningList ? <section className="va-empty va-empty-list"><h3>This playlist is empty</h3><p>Choose recordings from your library.</p><Btn onClick={() => setEditingList(listeningList)} {...keepKeyboard}>Edit playlist</Btn></section> : <section className="va-empty" aria-label="Your first affirmation">
            <span className="va-eyebrow">Voice affirmations</span>
            <div className="va-illustration" aria-hidden="true"><div className="va-empty-icon"><WIcon d={MIC}/></div></div>
            <h3>{canEdit ? "Record your first affirmation" : "No affirmations yet"}</h3>
            <p>Your own words, played together on repeat.</p>
            {canEdit && <button type="button" className="va-cta" disabled={!rows || !toolId || busy} onClick={beginRecording} {...keepKeyboard}><WIcon d={MIC}/>Add affirmation</button>}
            {canEdit && <small className="va-empty-note">Record your voice or add an audio file.</small>}
          </section>}
          {sessionMessage && <p className="va-session-message" role="status">{sessionMessage}</p>}
          {ownAudio && controls}
          <RecordingLibrary pages={clips} selectedId={selected?.id ?? null} playId={playId} playing={playing} loading={loading} ownAudio={ownAudio} canEdit={canEdit} busy={busy} actions={rowActions}/>
          </>}
        </>}
      </div></div>
      {canEdit && !recording && !editingList && allClips.length > 0 && <div className="va-foot" data-bar-glass=""><div className="va-foot-inner"><Btn className="va-new" icon={MIC} disabled={!rows || !toolId || busy} onClick={beginRecording} {...keepKeyboard}>Add affirmation</Btn></div></div>}
    </div>
  </ToolFrame>;
}
