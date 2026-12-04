"use client";
import PanelLoader from "../../PanelLoader.tsx";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type DragEvent } from "react";
import config from "../../../../../local/adapters/unit_cd9adae733bcf7e7.ts";
import { blockGuest, blockViewOnly, isGuest } from "../../../../../local/adapters/unit_ea991d43e61385a6.ts";
import { listKey, notifyList, subscribeList } from "../../list-sync.ts";
import { toolOf } from "../../modules.ts";
import { currentNamespace, subscribeNamespace } from "../../persist.ts";
import { keepKeyboard } from "../../phone-viewport.ts";
import { isPublicView } from "../../public/public-mode.ts";
import { me, local_3a41ba3771cc } from "../../../../../local/adapters/unit_4be34e7efb0605ac.ts";
import { spaceAccess } from "../../space-access.ts";
import { useMessageCard } from "../../tool-alert.tsx";
import { widgetLabel } from "../../tool-names.ts";
import { instanceOf, legacyRef, type MusicRepeat, type MusicTrack, type ToolOptions } from "../../tools.ts";
import { useWidget } from "../../widget-context.tsx";
import { playback, playbackBoard, useOwnPlayerOnScreen, usePlaybackOf, type PlaybackSource } from "../../audio/playback-hub.ts";
import { MusicSession, stopMusic, type MusicItem, type MusicResolve } from "../../audio/music-session.ts";
import { AudioDownloadStatus } from "../../audio/AudioDownloadStatus.tsx";
import { downloadMedia, failMediaDownload, mediaDownload, mediaTimeout, setMediaDownload } from "../../media-download.ts";
import { clock } from "../../../../../local/adapters/unit_6dcd04af9482eeee.ts";
import { RowMenu, type RowMenuAction } from "../RowMenu.tsx";
import { Btn, IconBtn, SK, SkIcon, bytes as sizeOf } from "../studio/Studio.tsx";
import { ToolFrame } from "../ToolFrame.tsx";
import { WIcon } from "../../WIcon.tsx";
import { type ToolMoreItem } from "../ToolMoreMenu.tsx";
import { act } from "../tools-api.ts";
import { ToolSaveStatus, useToolOptions } from "../useToolOptions.tsx";
import { addDeviceTrack, deviceTrackBlob, listDeviceTracks, removeDeviceTrack, subscribeDeviceLibrary, updateDeviceTrack, type DeviceTrack } from "./device-library.ts";
import { MUSIC_ACCEPT, guessAudio } from "./formats.ts";
import { measureTrack, readTags, titleFromName } from "./tags.ts";
import { cloudTrackUrl, deleteCloudTrack, uploadTrack } from "../../../../../local/adapters/unit_fd105d2c4f6857c4.ts";
import "./music-player.css";
const MUSIC = "M9 18V6l10-2v12M9 18a3 3 0 1 1-3-3h3M19 16a3 3 0 1 1-3-3h3";
const CLOUD = "M17.5 19H8a6 6 0 1 1 5.65-8H15.5a4 4 0 0 1 2 7.46";
const DEVICE = "M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM11 17h2";
const SHUFFLE = "M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5";
const REPEAT = "M17 2l4 4-4 4M3 11V10a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3";
const REPEAT_ONE = `${REPEAT}M11 10h1v5`;
const DEFAULT_MUSIC: NonNullable<ToolOptions["music"]> = { tracks: [], shuffle: false, repeat: "off" };
const MAX_MB = Math.round(config.storage.musicTrackMaxBytes / 1048576);
const RING_R = 15, RING_C = 2 * Math.PI * RING_R;
type Row = {
    id: string;
    title: string;
    artist?: string;
    ms: number;
    mime: string;
    bytes: number;
    at: number;
    where: "cloud" | "device";
    copy?: string;
};
type Pending = {
    key: string;
    title: string;
    progress: number;
};
export default function MusicPlayerBody({ wkey }: {
    wkey: string;
}) {
    const namespace = useSyncExternalStore(subscribeNamespace, currentNamespace, () => "");
    return <MusicLibrary key={`${namespace}:${wkey}`} wkey={wkey}/>;
}
function useOnline() {
    return useSyncExternalStore(listener => {
        window.addEventListener("online", listener);
        window.addEventListener("offline", listener);
        return () => { window.removeEventListener("online", listener); window.removeEventListener("offline", listener); };
    }, () => navigator.onLine !== false, () => true);
}
function MusicLibrary({ wkey }: {
    wkey: string;
}) {
    const widget = useWidget(), own = !widget?.foreign, canEdit = (widget?.canEdit ?? true) && own, active = widget?.active ?? true;
    const inRef = toolOf(wkey) ?? legacyRef("musicplayer");
    const [resolvedId, setResolvedId] = useState<string | null>(null), toolId = instanceOf(wkey) ?? resolvedId;
    const account = useRef(me() || "guest").current;
    const { opts, receiveOptions, configure, status, version: optionVersion } = useToolOptions("note", inRef, { music: DEFAULT_MUSIC });
    const music = opts.music ?? DEFAULT_MUSIC;
    const musicNow = useRef(music);
    musicNow.current = music;
    const [loaded, setLoaded] = useState(false), [loadFailed, setLoadFailed] = useState(false), [reload, setReload] = useState(0);
    const [device, setDevice] = useState<DeviceTrack[] | null>(null);
    const [pending, setPending] = useState<Pending[]>([]);
    const [adding, setAdding] = useState(0);
    const [error, setError] = useState<string | null>(null);
    const [menu, setMenu] = useState(false), [over, setOver] = useState(false);
    const [mine, setMine] = useState<{
        shuffle: boolean;
        repeat: MusicRepeat;
    } | null>(null);
    const shuffle = mine?.shuffle ?? music.shuffle, repeat = mine?.repeat ?? music.repeat, modePress = useRef(0);
    const online = useOnline();
    useMessageCard(error, () => setError(null));
    const input = useRef<HTMLInputElement>(null), target = useRef<"device" | "cloud">("device"), menuRef = useRef<HTMLDivElement>(null);
    const alive = useRef(true), origin = useRef<string | null>(null), chain = useRef<Promise<unknown>>(Promise.resolve());
    const downloads = useRef(new Map<string, AbortController>());
    useEffect(() => () => {
        for (const controller of downloads.current.values())
            controller.abort();
    }, []);
    const scope = useRef({ namespace: currentNamespace(), account: me(), epoch: local_3a41ba3771cc() });
    const valid = useCallback(() => alive.current && scope.current.namespace === currentNamespace() && scope.current.account === me() && scope.current.epoch === local_3a41ba3771cc(), []);
    const key = useMemo(() => listKey("note", inRef), [inRef]);
    const refresh = useCallback(() => setReload(value => value + 1), []);
    const nudge = useCallback(() => notifyList(key, origin.current), [key]);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    useEffect(() => {
        if (!active)
            return;
        const controller = new AbortController(), optionsAt = optionVersion.current;
        void act({ do: "read", tool: "note", in: inRef }, controller.signal).then(reply => {
            if (!valid() || controller.signal.aborted)
                return;
            if (!reply) {
                setLoadFailed(true);
                return;
            }
            const tool = reply.data.tool as {
                id?: string;
                options?: ToolOptions;
            } | undefined;
            setLoadFailed(false);
            setLoaded(true);
            if (tool?.id)
                setResolvedId(tool.id);
            if (tool?.options)
                receiveOptions(tool.options, optionsAt);
        });
        return () => controller.abort();
    }, [active, inRef, reload, optionVersion, receiveOptions, valid]);
    useEffect(() => {
        if (!active)
            return;
        const subscription = subscribeList(key, refresh, widget?.id);
        origin.current = subscription.origin;
        return () => { origin.current = null; subscription.off(); };
    }, [active, key, refresh, widget?.id]);
    useEffect(() => {
        if (!toolId || !own) {
            setDevice(own ? null : []);
            return;
        }
        let live = true;
        const read = () => listDeviceTracks(account, toolId).then(rows => {
            if (live && valid())
                setDevice(rows);
        })
            .catch(failure => {
            if (live && valid()) {
                setDevice([]);
                setError(failure instanceof Error ? failure.message : "This device’s music could not be read.");
            }
        });
        void read();
        const off = subscribeDeviceLibrary(account, toolId, () => { void read(); });
        return () => { live = false; off(); };
    }, [toolId, own, account, valid]);
    const rows = useMemo<Row[]>(() => {
        const cloudIds = new Set(music.tracks.map(track => track.id));
        const copies = new Map((device ?? []).filter(track => track.cloudId && cloudIds.has(track.cloudId)).map(track => [track.cloudId!, track.id]));
        return [
            ...music.tracks.map(track => ({ ...track, where: "cloud" as const, copy: copies.get(track.id) })),
            ...(device ?? []).filter(track => !track.cloudId || !cloudIds.has(track.cloudId)).map(track => ({ ...track, where: "device" as const }))
        ];
    }, [music.tracks, device]);
    const ready = loaded && device !== null;
    const items = useMemo<MusicItem[]>(() => rows.map(({ id, title, artist, ms }) => ({ id, title, artist, ms })), [rows]);
    const sourceKey = `musicplayer:${inRef}`;
    const hub = usePlaybackOf(sourceKey);
    const session = hub?.controller instanceof MusicSession ? hub.controller : null;
    const adopted = session?.source.spaceId === spaceAccess().spaceId;
    const playingId = session ? session.current()?.id ?? null : null;
    const playingNow = hub?.state === "playing", loadingNow = hub?.state === "loading";
    const playerRoot = useRef<HTMLDivElement>(null);
    useOwnPlayerOnScreen(adopted ? sourceKey : null, playerRoot, true);
    useEffect(() => {
        if (session && adopted && ready && !session.setPlaylist(items))
            stopMusic(sourceKey);
    }, [items, session, adopted, ready, sourceKey]);
    useEffect(() => {
        if (session && adopted)
            session.setMode(shuffle, repeat);
    }, [session, adopted, shuffle, repeat]);
    useEffect(() => session?.attach(notice => {
        if (valid())
            setError(notice.message);
    }), [session, valid]);
    const source = (): PlaybackSource => ({
        key: sourceKey, kind: "musicplayer", toolId, name: widgetLabel(wkey, "Music player", widget?.id), icon: MUSIC,
        spaceId: spaceAccess().spaceId, spaceName: playbackBoard()?.spaceName ?? "", tid: widget?.id ?? null, wkey,
    });
    const resolver = (tool: string): MusicResolve => async (item) => {
        if (item.id.startsWith("dv_")) {
            const blob = await deviceTrackBlob(account, tool, item.id);
            if (!blob)
                throw Error("This track is no longer on this device.");
            return blob;
        }
        const copy = (await listDeviceTracks(account, tool).catch(() => [])).find(track => track.cloudId === item.id);
        const blob = copy ? await deviceTrackBlob(account, tool, copy.id).catch(() => null) : null;
        return blob ?? cloudTrackUrl(tool, item.id);
    };
    async function play(id: string | null) {
        if (!toolId || !items.length)
            return;
        if (session && adopted && id) {
            if (playingId === id) {
                playback.toggle();
                return;
            }
            await session.jump(id);
            return;
        }
        await MusicSession.begin(source(), items, id, { shuffle, repeat }, resolver(toolId));
    }
    function playAll() {
        if (session && adopted)
            stopMusic(sourceKey);
        void play(shuffle ? null : items[0]?.id ?? null);
    }
    function saveMode(next: {
        shuffle: boolean;
        repeat: MusicRepeat;
    }) {
        setMine(next);
        const press = ++modePress.current, latest = () => valid() && press === modePress.current;
        if (canEdit)
            void changeMusic(saved => ({ ...saved, ...next })).then(() => {
                if (latest())
                    setMine(null);
            }, failure => {
                if (latest()) {
                    setMine(null);
                    setError(failure instanceof Error ? failure.message : "The player could not be saved.");
                }
            });
    }
    const changeMusic = (change: (saved: NonNullable<ToolOptions["music"]>) => NonNullable<ToolOptions["music"]>) => {
        const job = chain.current.catch(() => { }).then(async () => {
            const reply = await act({ do: "read", tool: "note", in: inRef });
            const saved = (reply?.data.tool as {
                options?: ToolOptions;
            } | undefined)?.options?.music ?? musicNow.current;
            const ok = await configure({ music: change(saved) }, canEdit && !!toolId, nudge);
            if (!ok)
                throw Error("The music player could not be saved. Try again.");
        });
        chain.current = job;
        return job;
    };
    const changeTracks = (change: (tracks: MusicTrack[]) => MusicTrack[]) => changeMusic(saved => ({ ...saved, tracks: change(saved.tracks) }));
    async function addFromDevice(files: File[]) {
        if (!toolId || !canEdit || !files.length || blockGuest("pictures"))
            return;
        setAdding(value => value + files.length);
        for (const file of files) {
            try {
                const format = guessAudio(file);
                if (!format)
                    throw Error(`“${file.name}” is not an audio file.`);
                const [tags, ms] = await Promise.all([readTags(file), measureTrack(file)]);
                await addDeviceTrack(account, toolId, file, { title: tags.title, artist: tags.artist, ms, mime: format.mime });
            }
            catch (failure) {
                if (valid())
                    setError(failure instanceof Error ? failure.message : "The track could not be added.");
            }
            finally {
                if (valid())
                    setAdding(value => Math.max(0, value - 1));
            }
        }
    }
    async function sendToCloud(file: Blob, name: string, meta?: {
        title: string;
        artist?: string;
        ms: number;
        from?: string;
    }) {
        if (!toolId)
            return false;
        const format = guessAudio({ name, type: file.type });
        if (!format) {
            setError(`“${name}” is not an audio file.`);
            return false;
        }
        if (file.size > config.storage.musicTrackMaxBytes) {
            setError(`“${name}” is larger than ${MAX_MB} MB.`);
            return false;
        }
        const job = crypto.randomUUID();
        let uploaded: string | null = null;
        setPending(list => [...list, { key: job, title: meta?.title ?? titleFromName(name), progress: 0 }]);
        try {
            const [tags, ms] = meta ? [{ title: meta.title, artist: meta.artist }, meta.ms] : await Promise.all([readTags(file, name), measureTrack(file)]);
            const saved = await uploadTrack(toolId, file, format.mime, fraction => {
                if (valid())
                    setPending(list => list.map(item => item.key === job ? { ...item, progress: fraction } : item));
            });
            uploaded = saved.id;
            const track: MusicTrack = { id: saved.id, title: tags.title, ...(tags.artist ? { artist: tags.artist } : {}), ms, mime: saved.mime, bytes: saved.bytes, at: Date.now() };
            await changeTracks(tracks => [...tracks.filter(item => item.id !== track.id), track]);
            if (meta?.from)
                await removeDeviceTrack(account, toolId, meta.from).catch(() => { });
            return true;
        }
        catch (failure) {
            if (uploaded)
                void deleteCloudTrack(toolId, uploaded);
            if (valid() && (failure as {
                name?: string;
            })?.name !== "AbortError")
                setError(failure instanceof Error ? failure.message : "The track could not be uploaded.");
            return false;
        }
        finally {
            if (valid())
                setPending(list => list.filter(item => item.key !== job));
        }
    }
    async function uploadFiles(files: File[]) {
        if (!toolId || !canEdit || !files.length || blockGuest("pictures"))
            return;
        for (const file of files)
            if (!await sendToCloud(file, file.name) && !valid())
                return;
    }
    const cloudBlocked = () => blockGuest("pictures") || blockViewOnly();
    function pick(where: "device" | "cloud") {
        setMenu(false);
        if (where === "cloud" && cloudBlocked())
            return;
        target.current = where;
        input.current?.click();
    }
    async function rename(row: Row, title: string) {
        const name = title.trim().slice(0, 200);
        if (!name)
            throw Error("Give the track a name.");
        if (!toolId)
            throw Error("Wait for the player to load, then try again.");
        if (row.where === "device") {
            await updateDeviceTrack(account, toolId, row.id, { title: name });
            return;
        }
        await changeTracks(tracks => tracks.map(track => track.id === row.id ? { ...track, title: name } : track));
    }
    async function remove(row: Row): Promise<boolean> {
        if (!toolId)
            return false;
        try {
            if (row.where === "device") {
                await removeDeviceTrack(account, toolId, row.id);
                return true;
            }
            await changeTracks(tracks => tracks.filter(track => track.id !== row.id));
            void deleteCloudTrack(toolId, row.id);
            if (row.copy)
                await removeDeviceTrack(account, toolId, row.copy).catch(() => { });
            return true;
        }
        catch (failure) {
            setError(failure instanceof Error ? failure.message : "The track could not be removed.");
            return false;
        }
    }
    async function download(row: Row) {
        if (!toolId || row.where !== "cloud" || downloads.current.has(row.id))
            return;
        const controller = new AbortController(), src = cloudTrackUrl(toolId, row.id);
        downloads.current.set(row.id, controller);
        setAdding(value => value + 1);
        try {
            const blob = await downloadMedia(src, config.storage.musicTrackMaxBytes, controller.signal, row.bytes);
            if (!valid() || controller.signal.aborted)
                return;
            await mediaTimeout(addDeviceTrack(account, toolId, blob, { title: row.title, artist: row.artist, ms: row.ms, mime: row.mime, cloudId: row.id, at: row.at }), controller.signal);
            if (valid() && !controller.signal.aborted)
                setMediaDownload(src, { ...mediaDownload(src), phase: "ready" });
        }
        catch {
            if (valid() && !controller.signal.aborted)
                failMediaDownload(src);
        }
        finally {
            downloads.current.delete(row.id);
            if (valid())
                setAdding(value => Math.max(0, value - 1));
        }
    }
    async function moveToCloud(row: Row) {
        if (!toolId || row.where !== "device" || cloudBlocked())
            return;
        const blob = await deviceTrackBlob(account, toolId, row.id).catch(() => null);
        if (!blob) {
            setError("This track is no longer on this device.");
            return;
        }
        await sendToCloud(blob, `${row.title}.${guessAudio({ name: "", type: row.mime })?.ext ?? "mp3"}`, { title: row.title, artist: row.artist, ms: row.ms, from: row.id });
    }
    useEffect(() => {
        if (!menu)
            return;
        const press = (event: PointerEvent) => {
            if (!menuRef.current?.contains(event.target as Node))
                setMenu(false);
        };
        const key = (event: KeyboardEvent) => {
            if (event.key === "Escape")
                setMenu(false);
        };
        document.addEventListener("pointerdown", press, true);
        document.addEventListener("keydown", key);
        return () => { document.removeEventListener("pointerdown", press, true); document.removeEventListener("keydown", key); };
    }, [menu]);
    const takesFiles = (event: DragEvent) => canEdit && [...event.dataTransfer.types].includes("Files");
    const addMenu = <div className="mpl-add" ref={menuRef}>
    <Btn tone="primary" icon={SK.plus} aria-haspopup="menu" aria-expanded={menu} disabled={!toolId || !canEdit} onClick={() => setMenu(value => !value)} {...keepKeyboard}>Add music</Btn>
    {menu && <div className="mpl-menu" role="menu" aria-label="Add music">
      <button type="button" role="menuitem" onClick={() => pick("device")} {...keepKeyboard}><SkIcon d={DEVICE}/><span>From this device<small>Plays offline. Stays on this device.</small></span></button>
      <button type="button" role="menuitem" onClick={() => pick("cloud")} {...keepKeyboard}><SkIcon d={CLOUD}/><span>Upload to cloud<small>{isGuest() ? "Plus or Pro. On all your devices." : `On all your devices. Up to ${MAX_MB} MB a track.`}</small></span></button>
    </div>}
  </div>;
    const empty = ready && !rows.length && !pending.length && !adding;
    const mobileHeader = !!(widget?.compact ?? widget?.mobile) && !isPublicView();
    const mobileItems: ToolMoreItem[] = [
        ...(canEdit ? [{ label: "Add music", icon: SK.plus, disabled: !toolId, submenu: [
                    { label: "From this device", icon: DEVICE, onSelect: () => pick("device") },
                    { label: "Upload to cloud", icon: CLOUD, onSelect: () => pick("cloud") }
                ] }] : []),
        ...(!empty && ready ? [
            { label: "Shuffle", icon: SHUFFLE, checked: shuffle, onSelect: () => saveMode({ shuffle: !shuffle, repeat }) },
            { label: "Repeat", icon: REPEAT, submenu: [
                    { label: "Off", checked: repeat === "off", onSelect: () => saveMode({ shuffle, repeat: "off" }) },
                    { label: "All tracks", checked: repeat === "all", onSelect: () => saveMode({ shuffle, repeat: "all" }) },
                    { label: "One track", checked: repeat === "one", onSelect: () => saveMode({ shuffle, repeat: "one" }) }
                ] }
        ] : [])
    ];
    return <ToolFrame kind="note" toolId={toolId} icon={MUSIC} hideParent mobileItems={mobileItems} mobilePrimary={ready && !empty ? <button type="button" className="tf-tool" aria-label="Play all" title="Play all" disabled={!items.length} onClick={playAll} {...keepKeyboard}><WIcon d={SK.play}/></button> : undefined}>
    <div ref={playerRoot} className="mpl stu" data-bar-root="" data-bar-scroll={isPublicView() ? undefined : "safe"} data-over={over || undefined} onDragOver={event => {
            if (!takesFiles(event))
                return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "copy";
            setOver(true);
        }} onDragLeave={event => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                setOver(false);
        }} onDrop={event => {
            if (!takesFiles(event))
                return;
            event.preventDefault();
            setOver(false);
            void addFromDevice([...event.dataTransfer.files]);
        }}>
      <input ref={input} type="file" accept={MUSIC_ACCEPT} multiple hidden onChange={event => {
            const files = [...(event.target.files ?? [])];
            event.target.value = "";
            if (target.current === "cloud")
                void uploadFiles(files);
            else
                void addFromDevice(files);
        }}/>
      {loadFailed && <p className="mpl-note compact-tool-notice" data-bar-glass="" role="alert"><span>Couldn’t refresh this player.</span><button type="button" onClick={refresh}>Try again</button></p>}
      {!own && <p className="mpl-note" data-bar-glass="">Tracks on the owner’s devices are not shown here.</p>}
      {!online && <p className="mpl-note" data-bar-glass="" role="status">Offline. Tracks on this device still play.</p>}
      {!ready ? !loadFailed && <PanelLoader name="your music"/> : empty ? <div className="mpl-empty">
        <span className="mpl-empty-icon" aria-hidden="true"><SkIcon d={MUSIC}/></span>
        <p>Add songs from this device to play them offline, or upload them to play on all your devices.</p>
        {canEdit && addMenu}
      </div> : <>
        {!mobileHeader && <div className="mpl-top" data-bar-glass="">
          {canEdit && addMenu}
          <div className="mpl-modes">
            <Btn tone="ghost" icon={SK.play} disabled={!items.length} onClick={playAll} {...keepKeyboard}>Play all</Btn>
            <IconBtn icon={SHUFFLE} label="Shuffle" pressed={shuffle} round onClick={() => saveMode({ shuffle: !shuffle, repeat })} {...keepKeyboard}/>
            <IconBtn icon={repeat === "one" ? REPEAT_ONE : REPEAT} label={repeat === "off" ? "Repeat: off" : repeat === "all" ? "Repeat: all" : "Repeat: one"} pressed={repeat !== "off"} round onClick={() => saveMode({ shuffle, repeat: repeat === "off" ? "all" : repeat === "all" ? "one" : "off" })} {...keepKeyboard}/>
          </div>
        </div>}
        <ul className="mpl-list" data-bar-scroll={isPublicView() ? undefined : "full"} aria-label="Tracks">
          {rows.map(row => {
                const current = row.id === playingId, playingRow = current && playingNow;
                const needsNet = row.where === "cloud" && !row.copy && !online;
                const actions: RowMenuAction[] = [];
                if (canEdit && row.where === "device")
                    actions.push({ label: "Upload to cloud", icon: CLOUD, onSelect: () => { void moveToCloud(row); } });
                if (canEdit && row.where === "cloud" && !row.copy)
                    actions.push({ label: "Download to this device", icon: SK.download, onSelect: () => { void download(row); } });
                if (canEdit && row.copy)
                    actions.push({ label: "Remove download", icon: DEVICE, onSelect: () => { void removeDeviceTrack(account, toolId!, row.copy!).catch(() => { }); } });
                return <li key={row.id} className="mpl-row" data-current={current || undefined} data-playing={playingRow || undefined}>
              <button type="button" className="mpl-play" disabled={needsNet || (current && loadingNow)} aria-label={playingRow ? `Pause ${row.title}` : `Play ${row.title}`} title={needsNet ? "Needs a connection" : undefined} onClick={() => { void play(row.id); }} {...keepKeyboard}>
                {playingRow ? <span className="mpl-eq" aria-hidden="true"><i /><i /><i /></span> : <SkIcon d={current ? (playingNow ? SK.pause : SK.play) : SK.play}/>}
              </button>
              <div className="mpl-text">
                <strong>{row.title}</strong>
                <span className="mpl-meta">
                  {row.artist && <span>{row.artist}</span>}
                  {row.ms > 0 && <span>{clock(row.ms / 1000)}</span>}
                  <span className="mpl-where"><SkIcon d={row.where === "cloud" ? CLOUD : DEVICE}/>{row.where === "cloud" ? (row.copy ? "Cloud · On this device" : "Cloud") : "This device"}</span>
                </span>
              </div>
              {canEdit && <RowMenu name={row.title} className="mpl-more" actions={actions} rename={{ heading: "Rename track", field: "Track name", max: 200, name: row.title, onSave: value => rename(row, value) }} remove={{ label: "Delete track?", description: row.where === "cloud"
                                ? `“${row.title}” will be removed from this player and from Itsha storage${row.copy ? ", with its copy on this device" : ""}.`
                                : `“${row.title}” will be removed from this device.`, onConfirm: () => remove(row) }}/>}
              {toolId && row.where === "cloud" && !row.copy && <AudioDownloadStatus src={cloudTrackUrl(toolId, row.id)} active={active} onStop={() => downloads.current.get(row.id)?.abort()} onRetry={() => { void download(row); }}/>} 
            </li>;
            })}
          {pending.map(item => {
                const pct = Math.min(99, Math.max(0, Math.round(item.progress * 100)));
                return <li key={item.key} className="mpl-row mpl-pending">
              <span className="mpl-ring" role="progressbar" aria-label={`Uploading ${item.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                <svg viewBox="0 0 36 36" aria-hidden="true"><circle className="mpl-ring-track" cx="18" cy="18" r={RING_R}/>
                  <circle className="mpl-ring-fill" cx="18" cy="18" r={RING_R} strokeDasharray={RING_C} strokeDashoffset={RING_C * (1 - pct / 100)}/></svg>
                <span aria-hidden="true">{pct}%</span>
              </span>
              <div className="mpl-text"><strong>{item.title}</strong><span className="mpl-meta"><span className="mpl-where"><SkIcon d={CLOUD}/>Uploading to cloud</span></span></div>
            </li>;
            })}
          {adding > 0 && <li className="mpl-row mpl-pending" role="status"><span className="mpl-spin" aria-hidden="true"/><div className="mpl-text"><strong>Adding to this device…</strong></div></li>}
        </ul>
        {rows.length > 0 && <p className="mpl-foot" data-bar-glass="">{rows.length} {rows.length === 1 ? "track" : "tracks"}{music.tracks.length ? ` · ${sizeOf(music.tracks.reduce((sum, track) => sum + track.bytes, 0))} in Itsha storage` : ""}</p>}
      </>}
      {over && <div className="mpl-drop" aria-hidden="true"><SkIcon d={DEVICE}/><span>Drop to add to this device</span></div>}
      <ToolSaveStatus status={status}/>
    </div>
  </ToolFrame>;
}
