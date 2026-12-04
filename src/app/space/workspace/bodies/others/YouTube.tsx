"use client";
import { inputSent, inputRefused, useUniversalReceiver } from "../../universal-input.tsx";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { keepKeyboard } from "../../phone-viewport.ts";
import { ToolComposer } from "../ToolComposer.tsx";
import { useWidget } from "../../widget-context.tsx";
import { usePanelCommand, panelInputFingerprint } from "../../../../../local/adapters/unit_5faf58fc95d2bd86.ts";
import { isOffline } from "../../tool-alert.tsx";
import { isSharedSpace } from "../../space-access.ts";
import { playbackPosition, type Playback } from "../../ready-content.ts";
import { MAX_NOTES, NOTE_CHARS, emptyMedia, formatTime, intake, parseYouTube, readMedia, writeMedia, youTubeLink, type Media, type Note } from "./content.ts";
import { barPage, Bar, EmptyLink, Icon, LinkField, MenuHead, Pop, Row, Rows, Seg, SwitchRow, Toast, Tool, localGet, localSet, useLinkIntake, useToast, useWriter } from "./ui.tsx";
import { createPlayer, playerError, type Player } from "./yt-player.ts";
const RATES = ["0.75", "1", "1.25", "1.5", "1.75", "2"] as const;
const SAVE_EVERY = 5000;
const resumable = (t: number | undefined, dur: number | undefined): t is number => !!t && t > 30 && (!dur || t < dur - 30);
export default function YouTube() {
    const widget = useWidget()!;
    const raw = widget.state.content ?? "";
    const media = useMemo(() => readMedia(raw), [raw]);
    const vref = useMemo(() => (media.url ? parseYouTube(media.url) : null), [media.url]);
    const loading = widget.contentSync?.status === "loading" || widget.contentSync?.status === "unloaded", canEdit = widget.canEdit && !loading;
    const shared = isSharedSpace() && widget.state.share !== "person";
    const writer = useWriter();
    const { toast, show, hide } = useToast();
    const root = useRef<HTMLDivElement>(null);
    const [emptyError, setEmptyError] = useState("");
    const [menu, setMenu] = useState<{
        at: DOMRect;
        page: "main" | "replace";
    } | null>(null);
    const [follow, setFollow] = useState(true);
    const [rate, setRate] = useState(() => { const value = Number(localGet("itsha-yt-rate")); return Number.isFinite(value) && value >= .25 && value <= 2 ? value : 1; });
    const [availableRates, setAvailableRates] = useState<number[]>(RATES.map(Number));
    const reportRates = useCallback((rates: number[]) => setAvailableRates(previous => previous.length === rates.length && previous.every((r, i) => r === rates[i]) ? previous : rates), []);
    const change = useCallback((f: (m: Media) => Media | null, note = "There isn't room to save that here."): boolean => {
        const next = f(readMedia(writer.latest()));
        if (!next)
            return false;
        const ok = writer.write(writeMedia(next));
        if (!ok && canEdit)
            show(note);
        return ok;
    }, [writer, canEdit, show]);
    const setVideo = useCallback((url: string, how: "empty" | "drop" | "paste" | "menu") => {
        const before = writer.latest(), same = readMedia(before).url === url;
        if (same)
            return null;
        if (!change(() => ({ ...emptyMedia(), url })))
            return "There isn't room to save this link.";
        if (how !== "empty" && readMedia(before).url)
            show("Video replaced.", () => writer.write(before));
        return null;
    }, [writer, change, show]);
    const take = useCallback((text: string, how: "drop" | "paste") => {
        if (!canEdit)
            return "View only";
        const r = intake("youtube", text);
        if ("error" in r) {
            if (!vref)
                setEmptyError(r.error);
            else
                show(r.error);
            return r.error;
        }
        return setVideo(r.source.url, vref ? how : "empty");
    }, [canEdit, vref, setVideo, show]);
    const over = useLinkIntake(root, canEdit, take);
    const open = (e: React.MouseEvent<HTMLButtonElement>) => setMenu(menu ? null : { at: e.currentTarget.getBoundingClientRect(), page: "main" });
    const close = () => setMenu(null);
    const title = media.title || (vref?.list && !vref.id ? "YouTube playlist" : "YouTube");
    return <div ref={root} className="tf ot stu ot-yt" data-full-scroll={!!barPage() && (!!media.url || canEdit && !loading) || undefined} tabIndex={-1} data-drop={over ? "" : undefined} onBlur={e => {
            if (!e.currentTarget.contains(e.relatedTarget as Node))
                writer.flush();
        }}>
    <Bar name={title}>
      {media.url && <Tool icon="more" label="Video options" menu on={!!menu} onClick={open}/>}
    </Bar>
    {!media.url ? <EmptyLink kind="youtube" canEdit={canEdit} loading={loading} error={emptyError} onError={setEmptyError} onSource={s => {
                const err = setVideo(s.url, "empty");
                if (err)
                    setEmptyError(err);
                return err;
            }}/>
            : !vref ? <div className="ot-yt-main" data-only-stage="" data-bar-scroll={barPage()}><div className="ot-yt-stage"><div className="ot-yt-box"><div className="ot-media-error" role="alert">
          <Icon name="play"/><strong>This isn&apos;t a YouTube link</strong><span>It was saved before this app checked links.</span>
          {canEdit && <div><button type="button" className="ot-secondary" onClick={() => setMenu({ at: root.current!.querySelector(".tf-aside")!.getBoundingClientRect(), page: "replace" })}><Icon name="replace"/>Replace link</button></div>}
        </div></div></div></div>
                : <Watch key={media.url} media={media} vref={vref} canEdit={canEdit} loading={loading} active={widget.active} shared={shared} follow={follow} rate={rate} onRateChange={setRate} onRates={reportRates} change={change} show={show}/>}
    <Toast toast={toast} hide={hide}/>
    {menu && <Pop anchor={menu.at} label="Video options" headerOptions={menu.page === "main"} onClose={close} wide={menu.page !== "main"}>
      {menu.page === "main" ? <>
        {vref && <Rows label="Playback">
          <MenuHead>Speed</MenuHead>
          <Seg<string> label="Speed" value={String(rate)} onChange={v => { setRate(Number(v)); localSet("itsha-yt-rate", v === "1" ? null : v); }} options={availableRates.map(r => ({ value: String(r), label: `${r}×`, title: `${r} times` }))}/>
          {shared && !vref?.list && <SwitchRow icon="people" label="Watch together" sub="Play, pause and seek for everyone here" on={follow} onChange={setFollow}/>}
        </Rows>}
        <Rows label="Video">
          {vref && <Row icon="external" label="Watch on YouTube" href={youTubeLink(vref)} onClick={close}/>}
          {canEdit && <Row icon="replace" label="Replace link" chevron onClick={() => setMenu({ ...menu, page: "replace" })}/>}
        </Rows>
        {canEdit && <Rows label="Remove"><Row icon="trash" label="Remove video" danger onClick={() => {
                        close();
                        const before = writer.latest();
                        if (change(() => emptyMedia()))
                            show("Video removed.", () => writer.write(before));
                    }}/></Rows>}
      </> : <>
        <Rows><Row icon="left" label="Replace link" onClick={() => setMenu({ ...menu, page: "main" })}/></Rows>
        <LinkField label="Paste a YouTube link" hint="A video, a Short or a playlist." submitLabel="Replace" onSubmit={text => {
                    const r = intake("youtube", text);
                    if ("error" in r)
                        return r.error;
                    const err = setVideo(r.source.url, "menu");
                    if (!err)
                        close();
                    return err;
                }}/>
      </>}
    </Pop>}
  </div>;
}
type WatchProps = {
    media: Media;
    vref: NonNullable<ReturnType<typeof parseYouTube>>;
    canEdit: boolean;
    loading: boolean;
    active: boolean;
    shared: boolean;
    follow: boolean;
    rate: number;
    onRateChange: (rate: number) => void;
    onRates: (rates: number[]) => void;
    change: (f: (m: Media) => Media | null, note?: string) => boolean;
    show: (text: string, undo?: () => void) => void;
};
function Watch({ media, vref, canEdit, loading, active, shared, follow, rate, onRateChange, onRates, change, show }: WatchProps) {
    const videoUrl = media.url;
    const watchRoot = useRef<HTMLDivElement>(null);
    const [embedAllowed, setEmbedAllowed] = useState(false);
    const host = useRef<HTMLDivElement>(null), player = useRef<Player | null>(null), ready = useRef(false);
    const [started, setStarted] = useState(false), [attempt, setAttempt] = useState(0);
    const [error, setError] = useState<number | "timeout" | null>(null), [blocked, setBlocked] = useState(false);
    const [playing, setPlaying] = useState(false), [now, setNow] = useState<number | null>(null);
    const [playerReady, setPlayerReady] = useState(false), [seenTitle, setSeenTitle] = useState("");
    const localKey = `itsha-yt-resume:${vref.id ?? vref.list}`;
    const [localResume] = useState(() => Number(localGet(localKey)) || 0);
    const personal = canEdit && !shared;
    const resumeAt = vref.list ? 0 : personal ? media.resume : localResume || media.resume;
    const canResume = resumable(resumeAt, media.dur);
    const together = shared && follow && !vref.list;
    const playbackKey = media.playback ? JSON.stringify(media.playback) : "";
    const live = useRef({ canEdit, personal, together, rate, media, change, localKey, active });
    useLayoutEffect(() => { live.current = { canEdit, personal, together, rate, media, change, localKey, active }; });
    const lastPublished = useRef<string | null>(null), quietUntil = useRef(0), saved = useRef({ t: -1, at: 0 }), lastPos = useRef<{
        position: number;
        at: number;
        playing: boolean;
    } | null>(null);
    const firstStart = useRef<number | null>(null);
    const autoRetried = useRef(0);
    useLayoutEffect(() => {
        const el = watchRoot.current;
        if (!el)
            return;
        const observer = new ResizeObserver(([entry]) => setEmbedAllowed(entry.contentRect.width >= 200));
        observer.observe(el);
        return () => observer.disconnect();
    }, []);
    const savePosition = useCallback((force: boolean) => {
        const p = player.current;
        if (!p || !ready.current || vref.list)
            return;
        const v = live.current, state = p.getPlayerState(), dur = Math.floor(p.getDuration()) || undefined;
        if (state < 0)
            return;
        const t = state === 0 ? 0 : Math.floor(p.getCurrentTime());
        if (!force && (Math.abs(t - saved.current.t) < 4 || Date.now() - saved.current.at < SAVE_EVERY))
            return;
        if (t === saved.current.t)
            return;
        saved.current = { t, at: Date.now() };
        if (v.personal && !vref.list)
            v.change(m => (m.url !== videoUrl || (m.resume === (t || undefined) && (!dur || m.dur === dur)) ? null : { ...m, resume: t || undefined, dur: dur ?? m.dur }));
        else
            localSet(v.localKey, t ? String(t) : null);
    }, [vref.id, vref.list, videoUrl]);
    const publish = useCallback(() => {
        const p = player.current, v = live.current;
        if (!p || !ready.current || !v.together || !v.canEdit || !v.active || Date.now() < quietUntil.current)
            return;
        const state = p.getPlayerState();
        if (state !== 1 && state !== 2 && state !== 0)
            return;
        const next: Playback = { position: p.getCurrentTime(), playing: state === 1, at: Date.now(), rate: p.getPlaybackRate() || 1 };
        lastPublished.current = JSON.stringify(next);
        v.change(m => m.url !== videoUrl ? null : ({ ...m, playback: next }));
    }, [videoUrl]);
    useEffect(() => {
        const el = host.current;
        if (!started || !el || error !== null || !embedAllowed)
            return;
        setPlayerReady(false);
        onRates(RATES.map(Number));
        const v = live.current, pb = v.media.playback, follows = v.together && !!pb?.playing && firstStart.current === null;
        const start = firstStart.current ?? (follows && pb ? playbackPosition(pb) : canResume ? resumeAt : vref.start);
        firstStart.current = null;
        const p = createPlayer(el, { id: vref.id, list: vref.list, start }, {
            onReady: () => {
                ready.current = true;
                setPlayerReady(true);
                setError(null);
                const w = live.current, shared = w.media.playback;
                if (!w.active) {
                    p.pauseVideo();
                    return;
                }
                if (follows && shared) {
                    quietUntil.current = Date.now() + 1800;
                    p.seekTo(playbackPosition(shared), true);
                    p.setPlaybackRate(shared.rate);
                    p.playVideo();
                }
                else {
                    if (w.rate !== 1)
                        p.setPlaybackRate(w.rate);
                    p.playVideo();
                }
            },
            onState: state => {
                if (state === 1 && !live.current.active) {
                    p.pauseVideo();
                    return;
                }
                setPlaying(state === 1);
                setNow(p.getCurrentTime());
                if (state === 1)
                    setBlocked(false);
                if (state === 2 || state === 0)
                    savePosition(true);
                publish();
            },
            onRate: actual => { onRateChange(actual); publish(); },
            onAutoplayBlocked: () => setBlocked(true),
            onError: code => {
                if ((code || 5) === 5 && Date.now() - autoRetried.current > 60000) {
                    autoRetried.current = Date.now();
                    setPlayerReady(false);
                    setAttempt(a => a + 1);
                    return;
                }
                setError(code || 5);
                setPlaying(false);
                setPlayerReady(false);
            },
            onInfo: info => {
                if (info.rates)
                    onRates(info.rates);
                if (info.title)
                    setSeenTitle(info.title);
                const w = live.current;
                if (w.canEdit && !vref.list && ((info.title && !w.media.title) || (info.duration && !w.media.dur)))
                    w.change(m => m.url !== videoUrl ? null : { ...m, ...(info.title && !m.title ? { title: info.title.slice(0, 200) } : {}), ...(info.duration && !m.dur ? { dur: Math.floor(info.duration) } : {}) });
            },
        }, () => { setError("timeout"); setPlaying(false); setPlayerReady(false); });
        player.current = p;
        return () => { savePosition(true); ready.current = false; p.destroy(); player.current = null; lastPublished.current = null; lastPos.current = null; };
    }, [started, attempt, error, embedAllowed, vref.id, vref.list, savePosition, publish]);
    useEffect(() => {
        if (!playing || !active)
            return;
        const t = window.setInterval(() => {
            const p = player.current;
            if (!p)
                return;
            const position = p.getCurrentTime(), at = Date.now(), prev = lastPos.current;
            setNow(position);
            savePosition(false);
            if (live.current.together && prev && Math.abs(position - prev.position - (prev.playing ? (at - prev.at) / 1000 * (p.getPlaybackRate() || 1) : 0)) > 2)
                publish();
            lastPos.current = { position, at, playing: p.getPlayerState() === 1 };
        }, 1000);
        return () => window.clearInterval(t);
    }, [playing, active, savePosition, publish]);
    useEffect(() => {
        const hide = () => {
            if (document.visibilityState === "hidden")
                savePosition(true);
        };
        const leave = () => savePosition(true);
        document.addEventListener("visibilitychange", hide);
        window.addEventListener("pagehide", leave);
        return () => { document.removeEventListener("visibilitychange", hide); window.removeEventListener("pagehide", leave); };
    }, [savePosition]);
    useEffect(() => { player.current?.setPlaybackRate(rate); }, [rate]);
    useEffect(() => {
        if (!active && ready.current)
            player.current?.pauseVideo();
    }, [active]);
    useEffect(() => {
        const p = player.current, pb = live.current.media.playback;
        if (!p || !ready.current || !active || !together || !pb || playbackKey === lastPublished.current)
            return;
        quietUntil.current = Date.now() + 1800;
        if (Math.abs(p.getCurrentTime() - playbackPosition(pb)) > 1.5)
            p.seekTo(playbackPosition(pb), true);
        p.setPlaybackRate(pb.rate);
        if (pb.playing && p.getPlayerState() !== 1)
            p.playVideo();
        else if (!pb.playing && p.getPlayerState() === 1)
            p.pauseVideo();
    }, [playbackKey, together, active]);
    const play = (at?: number) => {
        if (!embedAllowed)
            return;
        setError(null);
        if (isOffline()) {
            firstStart.current = at ?? null;
            setError("timeout");
            return;
        }
        const p = player.current;
        if (p && ready.current) {
            if (at !== undefined)
                p.seekTo(at, true);
            p.playVideo();
            return;
        }
        firstStart.current = at ?? null;
        setStarted(true);
    };
    usePanelCommand("playback", {
        describe: () => ({ fingerprint: panelInputFingerprint([videoUrl, together, rate]), count: 1, files: [{ name: media.title || "YouTube video", type: "text/uri-list", size: 0 }] }),
        preflight: command => loading ? "Wait for the video to load." : !active ? "Open the selected YouTube app before controlling playback." : !embedAllowed ? "The YouTube app is too narrow for its player." : isOffline() && command.arguments.action !== "pause" ? "Reconnect before playing this video." : undefined,
        execute: async (command, context) => {
            if (!context.current())
                return { applied: false, execution: "needs_input", text: "The selected video changed." };
            const action = command.arguments.action;
            if (action === "pause") {
                if (ready.current)
                    player.current?.pauseVideo();
                const pausedState = () => !player.current || [2, 0, 5, -1].includes(player.current.getPlayerState());
                for (let attempt = 0; attempt < 20 && context.current() && !pausedState(); attempt++)
                    await new Promise(resolve => setTimeout(resolve, 50));
                const paused = context.current() && pausedState();
                return { applied: paused, text: paused ? "Video paused." : "The player did not confirm Pause. Check the video before trying again." };
            }
            const seconds = action === "seek" ? command.arguments.seconds : undefined;
            play(seconds);
            for (let attempt = 0; attempt < 150 && context.current(); attempt++) {
                const owned = player.current;
                if (ready.current && owned) {
                    if (action === "seek" && seconds !== undefined && Math.abs(owned.getCurrentTime() - seconds) < 3)
                        return { applied: true, text: `Video moved to ${formatTime(seconds)}.` };
                    if (action === "play" && owned.getPlayerState() === 1)
                        return { applied: true, text: "Video playing." };
                }
                await new Promise(resolve => setTimeout(resolve, 100));
            }
            return { applied: false, execution: "failed", text: "The player did not confirm playback. Open the video and use Play if your browser requires a direct tap." };
        },
    });
    const shorts = vref.shorts;
    const name = media.title || seenTitle || (vref.id ? "this video" : "this playlist");
    const joining = together && !!media.playback?.playing && !started;
    const failure = error;
    useEffect(() => {
        if (error !== "timeout")
            return;
        const back = () => { setError(null); setStarted(true); setAttempt(a => a + 1); };
        window.addEventListener("online", back);
        return () => window.removeEventListener("online", back);
    }, [error]);
    const offline = failure === "timeout" && isOffline();
    const clock = now ?? (canResume ? resumeAt : vref.start || 0);
    return <div ref={watchRoot} className="ot-yt-main" data-bar-scroll={barPage()}>
    <div className="ot-yt-stage" data-tall={shorts || undefined}>
      <div className={`ot-yt-box${shorts ? " tall" : ""}`}>
        {started && <div ref={host} className="ot-yt-frame" hidden={failure !== null} aria-busy={!playerReady}/>}
        {started && embedAllowed && !playerReady && failure === null && <span className="ot-sr" role="status">Connecting to YouTube…</span>}
        {failure !== null ? <div className="ot-media-error" role="alert">
          <Icon name="play"/><strong>{offline ? "Offline" : "Can’t play this video here"}</strong><span>{offline ? "The video will play when you’re back online." : playerError(failure)}</span>
          <div><a className="ot-secondary" href={youTubeLink(vref)} target="_blank" rel="noopener noreferrer"><Icon name="external"/>Watch on YouTube</a>
            <button type="button" className="ot-secondary" onClick={() => { setError(null); setStarted(true); setAttempt(a => a + 1); }}><Icon name="retry"/>Try again</button></div>
        </div> : !started ? <button type="button" className="ot-yt-facade" onClick={() => play()} aria-label={`Play ${name}${canResume ? ` from ${formatTime(resumeAt)}` : ""}`}>
          <span className="ot-yt-name">{name === "this video" ? "YouTube video" : name === "this playlist" ? "YouTube playlist" : name}</span>
          <span className="ot-yt-play" aria-hidden="true"><Icon name="play" filled/></span>
          {(canResume || joining) && <span className="ot-yt-resume">{joining ? "Playing together — join" : `Resume from ${formatTime(resumeAt ?? 0)}`}</span>}
        </button> : null}
      </div>
    </div>
    {vref.list && <p className="ot-playlist-note">Timestamped notes and Watch together are available for single video links.</p>}
    <div className="ot-yt-connection" role="status">{!embedAllowed ? "Open on YouTube at this width." : started && !playerReady && failure === null ? "Connecting to YouTube…" : !started && !failure ? "Play connects to YouTube." : "YouTube"}
      <a href={youTubeLink(vref)} target="_blank" rel="noopener noreferrer">Watch on YouTube<Icon name="external"/></a>
    </div>
    <Notes media={media} canEdit={canEdit} canAdd={!vref.list} loading={loading} clock={clock} blocked={blocked && embedAllowed} seekable={!vref.list && embedAllowed} onJoin={() => play()} onSeek={t => play(t)} change={change} show={show}/>
  </div>;
}
function Notes({ media, canEdit, canAdd, loading, clock, blocked, seekable, onJoin, onSeek, change, show }: {
    media: Media;
    canEdit: boolean;
    canAdd: boolean;
    loading: boolean;
    clock: number;
    blocked: boolean;
    seekable: boolean;
    onJoin: () => void;
    onSeek: (t: number) => void;
    change: WatchProps["change"];
    show: WatchProps["show"];
}) {
    const notes = media.notes ?? [];
    const [composing, setComposing] = useState<{
        t: number;
        i: number | null;
        text: string;
        original?: Note;
        quiet?: boolean;
    } | null>(null);
    const [optionsOpen, setOptionsOpen] = useState(false);
    const save = () => {
        if (!canEdit)
            return inputRefused("View only");
        if (!composing)
            return inputRefused("Enter a video note.");
        if (!canAdd && composing.i === null)
            return inputRefused("Use a single video link for timestamped notes.");
        if (composing.text.length > NOTE_CHARS)
            return inputRefused("This video note exceeds the character limit.");
        if (composing.i === null && notes.length >= MAX_NOTES)
            return inputRefused("Video notes are full.");
        const text = composing.text.trim().slice(0, NOTE_CHARS);
        if (!text)
            return inputRefused("Enter a note, or use Remove note.");
        const ok = change(m => {
            const list = [...(m.notes ?? [])];
            if (composing.i !== null) {
                const index = list.findIndex(n => n.t === composing.original?.t && n.text === composing.original?.text);
                if (index < 0) {
                    show("This note changed. Cancel editing and reopen it.");
                    return null;
                }
                list[index] = { t: list[index].t, text };
            }
            else if (text) {
                if (list.length >= MAX_NOTES)
                    return null;
                list.push({ t: Math.floor(composing.t), text });
            }
            else
                return null;
            return { ...m, notes: list.sort((a, b) => a.t - b.t).slice(0, MAX_NOTES) };
        }, "Notes are full. Shorten or remove some to add more.");
        if (ok)
            setComposing(composing.i === null ? { t: clock, i: null, text: "" } : null);
        return ok ? inputSent() : inputRefused("Video notes are full, or could not be saved.");
    };
    const remove = (note: Note) => {
        const matches = (n: Note) => n.t === note.t && n.text === note.text;
        if (change(m => {
            const list = [...(m.notes ?? [])], i = list.findIndex(matches);
            if (i < 0)
                return null;
            list.splice(i, 1);
            return { ...m, notes: list };
        })) {
            if (composing?.original && matches(composing.original))
                setComposing(null);
            show("Note removed.", () => change(m => (m.notes ?? []).some(matches) || (m.notes?.length ?? 0) >= MAX_NOTES ? null : { ...m, notes: [...(m.notes ?? []), note].sort((a, b) => a.t - b.t) }));
        }
    };
    useUniversalReceiver({ enabled: canEdit && (canAdd || composing?.i != null), text: value => setComposing(current => current ? { ...current, text: value, quiet: true } : { t: clock, i: null, text: value, quiet: true }), send: save,
        unavailable: loading ? "This video is still loading." : undefined });
    const full = notes.length >= MAX_NOTES;
    if ((!canEdit || !canAdd) && !loading && !notes.length && !blocked)
        return null;
    return <div className="ot-yt-below">
    {((canEdit && canAdd) || loading || blocked) && <div className="ot-yt-actions">
      {blocked && <button type="button" className="ot-secondary" onClick={onJoin}><Icon name="play"/>Join playback</button>}
      {((canEdit && canAdd) || loading) && !composing && <button type="button" className="ot-secondary" disabled={full || !canEdit} onClick={() => setComposing({ t: clock, i: null, text: "" })}>
        <Icon name="plus"/>{full ? "Notes are full" : `Add note at ${formatTime(clock)}`}</button>}
    </div>}
    {composing && <ToolComposer dock="inline" onComposingChange={setOptionsOpen} className="ot-yt-compose" onSubmit={e => { e.preventDefault(); save(); }}>
      {optionsOpen && <span className="ot-stamp static">{formatTime(composing.t)}</span>}
      <input readOnly={!canEdit} autoFocus={!composing.quiet} className="ot-field ot-note-in" value={composing.text} maxLength={NOTE_CHARS} placeholder={`Note at ${formatTime(composing.t)}`} aria-label={`Note at ${formatTime(composing.t)}`} enterKeyHint="done" onChange={e => setComposing({ ...composing, text: e.target.value })} onKeyDown={e => {
                if (e.key === "Escape") {
                    e.preventDefault();
                    e.stopPropagation();
                    setComposing(null);
                }
            }}/>
      <button type="submit" className="ot-primary" disabled={!canEdit || !composing.text.trim()} {...keepKeyboard}>Save</button>
      {optionsOpen && <button type="button" className="ot-icon-btn" aria-label="Cancel" title="Cancel" onClick={() => setComposing(null)}><Icon name="close"/></button>}
    </ToolComposer>}
    {notes.length > 0 && <ol className="ot-yt-notes" aria-label="Notes">
      {notes.map((n: Note, i) => <li key={`${n.t}-${i}`}>
        <button type="button" className="ot-stamp" disabled={!seekable} aria-label={seekable ? `Play from ${formatTime(n.t)}` : `Note at ${formatTime(n.t)}`} title={`Play from ${formatTime(n.t)}`} onClick={() => onSeek(n.t)}>{formatTime(n.t)}</button>
        {canEdit || loading ? <button type="button" className="ot-note-text" disabled={!canEdit} onClick={() => {
                        if (composing?.text && composing.text !== composing.original?.text) {
                            show("Save or cancel the current note first.");
                            return;
                        }
                        setComposing({ t: n.t, i, text: n.text, original: n });
                    }}>{n.text}</button> : <span className="ot-note-text">{n.text}</span>}
        {(canEdit || loading) && <button type="button" className="ot-icon-btn" aria-label="Remove note" title="Remove note" disabled={!canEdit} onClick={() => remove(n)}><Icon name="close"/></button>}
      </li>)}
    </ol>}
  </div>;
}
