"use client";
import { useEffect, useRef, useState } from "react";
import { useWidget } from "../../widget-context.tsx";
import { panelInputFingerprint, settlePanelRender, usePanelCommand } from "../../../../../local/adapters/unit_5faf58fc95d2bd86.ts";
import { barPage, ScrollDropZone, Bar, Pop, Row, Rows, SwitchRow, useCoarse } from "../others/ui.tsx";
import { Btn, Card, FileRow, IconBtn, Notice, Progress, Section, SK, Slider, clock } from "../studio/Studio.tsx";
import { check, dimensions, drawFrame, durationOf, exportSlideshow, MAX_PHOTOS, MAX_PIXELS, MAX_SECONDS, message, MUSIC_ACCEPT, openMusic, openPhoto, PHOTO_ACCEPT, release, type Settings, type Slide } from "./engine.ts";
import { NumberRow } from "../collage/local-images.tsx";
import "../collage/local-images.css";
import VideoFormats from "../video-editor/Formats.tsx";
import { useKeptState } from "../image-convert/queue-tools.tsx";
import "./slideshow.css";
const releaseSlides = (slides: Slide[]) => slides.forEach(release);
const releaseRemoved = (removed: {
    slide: Slide;
} | null) => {
    if (removed)
        release(removed.slide);
};
export default function SlideshowBody() {
    const widget = useWidget();
    return <Slideshow key={widget?.id ?? "local"} keep={widget?.id ?? "slideshow"} canEdit={widget?.canEdit ?? true} active={widget?.active ?? true}/>;
}
function Choice<T extends string>({ label, value, options, disabled, onChange }: {
    label: string;
    value: T;
    options: readonly T[];
    disabled: boolean;
    onChange: (value: T) => void;
}) {
    const anchor = useRef<HTMLDivElement>(null), [open, setOpen] = useState(false);
    return <div ref={anchor}><Row label={label} value={value} chevron disabled={disabled} onClick={() => setOpen(true)}/>{open && !disabled && <Pop anchor={anchor.current?.getBoundingClientRect() ?? null} label={label} onClose={() => setOpen(false)}><Rows label={label}>{options.map(option => <Row key={option} label={option} check={value === option} disabled={disabled} onClick={() => { onChange(option); setOpen(false); }}/>)}</Rows></Pop>}</div>;
}
function Slideshow({ keep, canEdit, active }: {
    keep: string;
    canEdit: boolean;
    active: boolean;
}) {
    const coarse = useCoarse(), [slides, setSlides] = useKeptState<Slide[]>(keep, "slides", [], undefined, releaseSlides);
    const [settings, setSettings] = useKeptState<Settings>(keep, "settings", { ratio: "16:9", resolution: "720p", transition: "fade", zoom: true, format: "mp4" });
    const [music, setMusic] = useKeptState<{
        name: string;
        audio: AudioBuffer;
    } | null>(keep, "music", null), [time, setTime] = useState(0), [playing, setPlaying] = useState(false);
    const [opening, setOpening] = useState(false), [progress, setProgress] = useState<number | null>(null), [error, setError] = useState(""), [notice, setNotice] = useState("");
    const [selectedSlide, setSelectedSlide] = useKeptState<string | null>(keep, "selectedSlide", null), [removed, setRemoved] = useKeptState<{
        slide: Slide;
        index: number;
    } | null>(keep, "removed", null, undefined, releaseRemoved);
    const removedRef = useRef<typeof removed>(null);
    removedRef.current = removed;
    const [result, setResult] = useKeptState<{
        blob: Blob;
        name: string;
    } | null>(keep, "result", null), [dragging, setDragging] = useState(false);
    const canvas = useRef<HTMLCanvasElement>(null), photos = useRef<HTMLInputElement>(null), audioPicker = useRef<HTMLInputElement>(null);
    const job = useRef<AbortController | null>(null), alive = useRef(true), current = useRef(slides), position = useRef(time), dragId = useRef<string | null>(null), mouseDrag = useRef(false);
    current.current = slides;
    position.current = time;
    const liveMusic = useRef(music);
    liveMusic.current = music;
    const total = durationOf(slides), busy = opening || progress !== null, locked = busy || !canEdit;
    const shape = dimensions(settings), previewScale = Math.min(1, 800 / Math.max(shape.width, shape.height));
    useEffect(() => { alive.current = true; return () => { alive.current = false; job.current?.abort(); }; }, []);
    useEffect(() => {
        if (!canEdit)
            job.current?.abort();
    }, [canEdit]);
    useEffect(() => {
        if (!active)
            setPlaying(false);
    }, [active]);
    useEffect(() => {
        const hidden = () => {
            if (document.hidden)
                setPlaying(false);
        };
        document.addEventListener("visibilitychange", hidden);
        return () => document.removeEventListener("visibilitychange", hidden);
    }, []);
    useEffect(() => {
        if (canvas.current) {
            try {
                drawFrame(canvas.current, slides, settings, Math.min(time, total));
            }
            catch (e) {
                setPlaying(false);
                setError(message(e));
            }
        }
    }, [slides, settings, time, total]);
    useEffect(() => {
        if (!playing || !slides.length || !active)
            return;
        const from = position.current >= total ? 0 : position.current, musicStart = settings.musicStart ?? 0, volume = (settings.volume ?? 100) / 100, started = performance.now();
        let frame = 0, shownAt = 0, context: AudioContext | null = null;
        if (music && from < music.audio.duration - musicStart && typeof AudioContext !== "undefined") {
            try {
                context = new AudioContext();
                const source = context.createBufferSource(), gain = context.createGain(), end = Math.min(total, music.audio.duration - musicStart), fade = Math.min(2, end);
                source.buffer = music.audio;
                source.connect(gain);
                gain.connect(context.destination);
                gain.gain.setValueAtTime(volume * Math.min(1, (end - from) / fade), context.currentTime);
                if (from < end - fade)
                    gain.gain.setValueAtTime(volume, context.currentTime + end - fade - from);
                gain.gain.linearRampToValueAtTime(0, context.currentTime + end - from);
                source.start(0, from + musicStart, end - from);
                void context.resume().catch(() => {
                    if (alive.current)
                        setError("Music playback is unavailable. The canvas preview remains available.");
                });
            }
            catch (e) {
                setError(message(e));
            }
        }
        const tick = () => {
            const now = performance.now(), next = Math.min(total, from + (now - started) / 1000);
            try {
                if (canvas.current)
                    drawFrame(canvas.current, slides, settings, next);
            }
            catch (e) {
                setPlaying(false);
                setError(message(e));
                return;
            }
            position.current = next;
            if (now - shownAt >= 100 || next >= total) {
                setTime(next);
                shownAt = now;
            }
            if (next >= total)
                setPlaying(false);
            else
                frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => {
            cancelAnimationFrame(frame);
            if (context)
                void context.close().catch(() => { });
        };
    }, [playing, slides, settings, music, total, active]);
    function changed() { setPlaying(false); setResult(null); setNotice(""); }
    function patchSettings(patch: Partial<Settings>) { changed(); setSettings(s => ({ ...s, ...patch })); }
    function patchSlide(id: string, patch: Partial<Pick<Slide, "duration" | "caption" | "fit" | "x" | "y">>) { changed(); setSlides(all => all.map(s => s.id === id ? { ...s, ...patch } : s)); const at = slides.findIndex(s => s.id === id); setTime(slides.slice(0, at).reduce((n, s) => n + s.duration, 0)); }
    function move(id: string, to: number) {
        if (locked)
            return;
        changed();
        setTime(0);
        setSlides(all => {
            const from = all.findIndex(s => s.id === id);
            if (from < 0)
                return all;
            const next = [...all], [slide] = next.splice(from, 1);
            next.splice(Math.max(0, Math.min(to, next.length)), 0, slide);
            return next;
        });
    }
    async function intake(files: File[]) {
        if (locked || job.current)
            return;
        changed();
        setError("");
        setOpening(true);
        const controller = new AbortController();
        job.current = controller;
        const added: Slide[] = [], failures: string[] = [];
        let pixels = current.current.reduce((n, s) => n + s.bitmap.width * s.bitmap.height, 0);
        try {
            if (files.length + current.current.length > MAX_PHOTOS)
                throw new Error(`Choose up to ${MAX_PHOTOS} photos in this panel.`);
            if (files.reduce((n, f) => n + f.size, 0) > 80 * 1024 ** 2)
                throw new Error("Add up to 80 MB of photos at a time.");
            for (const file of files) {
                check(controller.signal);
                try {
                    const slide = await openPhoto(file, controller.signal), count = slide.bitmap.width * slide.bitmap.height;
                    if (pixels + count > MAX_PIXELS) {
                        release(slide);
                        throw new Error("Photos exceed the app’s decoded image limit. Remove some photos first.");
                    }
                    pixels += count;
                    added.push(slide);
                }
                catch (e) {
                    check(controller.signal);
                    failures.push(message(e));
                }
            }
            check(controller.signal);
            setSlides(all => [...all, ...added]);
            setTime(0);
            if (failures.length)
                setError(failures.join(" "));
        }
        catch (e) {
            added.forEach(release);
            if (!controller.signal.aborted && alive.current)
                setError(message(e));
        }
        finally {
            if (job.current === controller)
                job.current = null;
            if (alive.current)
                setOpening(false);
        }
    }
    async function intakeMusic(file: File) {
        if (locked || job.current)
            return;
        changed();
        setError("");
        setOpening(true);
        const controller = new AbortController();
        job.current = controller;
        try {
            const audio = await openMusic(file, controller.signal);
            check(controller.signal);
            setMusic({ name: file.name, audio });
            setSettings(previous => ({ ...previous, musicStart: 0 }));
        }
        catch (e) {
            if (!controller.signal.aborted && alive.current)
                setError(message(e));
        }
        finally {
            if (job.current === controller)
                job.current = null;
            if (alive.current)
                setOpening(false);
        }
    }
    async function exportVideo() {
        if (locked || !slides.length || job.current)
            return;
        changed();
        setError("");
        setProgress(0);
        const controller = new AbortController();
        job.current = controller;
        try {
            const blob = await exportSlideshow(slides, settings, music?.audio ?? null, controller.signal, n => {
                if (alive.current && !controller.signal.aborted)
                    setProgress(n);
            });
            check(controller.signal);
            setResult({ blob, name: `slideshow.${settings.format}` });
            setNotice("Your slideshow is ready to download.");
        }
        catch (e) {
            if (alive.current) {
                if (controller.signal.aborted)
                    setNotice("Export canceled.");
                else
                    setError(message(e));
            }
        }
        finally {
            if (job.current === controller)
                job.current = null;
            if (alive.current)
                setProgress(null);
        }
    }
    function download() {
        if (!result)
            return;
        const url = URL.createObjectURL(result.blob), link = document.createElement("a");
        link.href = url;
        link.download = result.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    }
    usePanelCommand("slideshow", {
        describe: () => ({ fingerprint: panelInputFingerprint([slides.map(slide => [slide.id, slide.duration, slide.caption, slide.fit, slide.x, slide.y]), settings, music?.name, music?.audio.duration]), count: slides.length + (music ? 1 : 0), files: [...slides.map(slide => ({ name: slide.name, type: "image/*", size: slide.bitmap.width * slide.bitmap.height * 4 })), ...(music ? [{ name: music.name, type: "audio/*", size: music.audio.length * music.audio.numberOfChannels * 4 }] : [])] }),
        preflight: (_command, files) => !canEdit ? "This app is read-only." : locked || job.current ? "Wait for the slideshow operation to finish." : !slides.length && !files.length ? "Open the photos in this app first." : undefined,
        execute: async (command, ctx) => {
            const a = command.arguments;
            const musicIndex = a.music_attachment_id ? a.attachment_ids?.indexOf(a.music_attachment_id) ?? -1 : -1;
            if (a.music_attachment_id && musicIndex < 0)
                throw Error("The selected music must be one of this reviewed command's approved attachments.");
            const photoFiles = ctx.files.filter((_file, index) => index !== musicIndex);
            if (photoFiles.length) {
                const count = current.current.length;
                await intake(photoFiles);
                await settlePanelRender(ctx.signal);
                if (!ctx.current())
                    throw Error("This app changed.");
                if (current.current.length !== count + photoFiles.length)
                    throw Error("Some approved slideshow photos could not be opened; review the existing app.");
            }
            if (musicIndex >= 0) {
                await intakeMusic(ctx.files[musicIndex]);
                await settlePanelRender(ctx.signal);
                if (!ctx.current())
                    throw Error("This app changed.");
                if (liveMusic.current?.name !== ctx.files[musicIndex].name)
                    throw Error("The approved music could not be opened.");
            }
            const nextSlides = current.current.map(slide => ({ ...slide, ...(a.duration !== undefined ? { duration: a.duration } : {}) }));
            if (!nextSlides.length || nextSlides.length > MAX_PHOTOS || durationOf(nextSlides) > MAX_SECONDS)
                throw Error(`The slideshow needs 1–${MAX_PHOTOS} photos and at most ${MAX_SECONDS} seconds.`);
            const nextSettings: Settings = { ...settings, ...(a.ratio ? { ratio: a.ratio } : {}), ...(a.resolution ? { resolution: a.resolution } : {}), ...(a.transition ? { transition: a.transition } : {}), ...(a.zoom !== undefined ? { zoom: a.zoom } : {}), ...(a.format ? { format: a.format } : {}), ...(a.volume !== undefined ? { volume: a.volume } : {}), ...(a.music_start !== undefined ? { musicStart: a.music_start } : {}) };
            if (!ctx.current())
                throw Error("This app changed.");
            changed();
            setSlides(nextSlides);
            current.current = nextSlides;
            setSettings(nextSettings);
            if (a.action === "play") {
                setPlaying(true);
                return { applied: true, text: "Started the slideshow preview in this app." };
            }
            if (a.action === "pause") {
                setPlaying(false);
                return { applied: true, text: "Paused the slideshow preview." };
            }
            if (a.action === "configure")
                return { applied: true, text: "Updated the existing slideshow's timing, music and export settings." };
            setProgress(0);
            setError("");
            try {
                const blob = await exportSlideshow(nextSlides, nextSettings, liveMusic.current?.audio ?? null, ctx.signal, n => {
                    if (ctx.current())
                        setProgress(n);
                });
                if (!ctx.current())
                    throw Error("This app changed before export finished.");
                const name = `slideshow.${nextSettings.format}`, artifact = ctx.artifact(blob, name);
                setResult({ blob, name });
                setNotice("Your slideshow is ready to download.");
                return { applied: true, text: "Created the slideshow video export.", artifacts: [artifact] };
            }
            finally {
                if (alive.current)
                    setProgress(null);
            }
        },
    });
    return <div className="tf ot stu sld" data-coarse={coarse || undefined} data-dropping={dragging || undefined} onDragOver={e => {
            if (e.dataTransfer.types.includes("Files")) {
                e.preventDefault();
                if (!locked)
                    setDragging(true);
            }
        }} onDragLeave={e => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null))
                setDragging(false);
        }} onDrop={e => {
            if (e.dataTransfer.files.length) {
                e.preventDefault();
                setDragging(false);
                void intake(Array.from(e.dataTransfer.files));
            }
        }}>
    <Bar name="Slideshow maker"/>
    <input ref={photos} type="file" accept={PHOTO_ACCEPT} multiple hidden disabled={locked} onChange={e => { void intake(Array.from(e.target.files ?? [])); e.target.value = ""; }}/>
    <input ref={audioPicker} type="file" accept={MUSIC_ACCEPT} hidden disabled={locked} onChange={e => {
            const file = e.target.files?.[0];
            if (file)
                void intakeMusic(file);
            e.target.value = "";
        }}/>
    {removed && <div className="stu-toolbar" data-bar-glass=""><Btn tone="ghost" icon={SK.undo} disabled={locked || slides.length >= MAX_PHOTOS} onClick={() => { changed(); setSlides(all => { const next = [...all]; next.splice(Math.min(removed.index, next.length), 0, removed.slide); return next; }); setRemoved(null); }}>Restore photo</Btn><span className="stu-meta">Photo removed</span></div>}
    {error && <Notice tone="error" onDismiss={() => setError("")}>{error}</Notice>}
    {notice && <Notice tone={result ? "done" : "info"} onDismiss={() => setNotice("")}>{notice}</Notice>}
    {!slides.length ? <ScrollDropZone icon={SK.image} title="Make a photo slideshow" line="Bring photos, captions and your own music together." formats={["JPG", "PNG", "WebP", "AVIF"]} action={{ label: opening ? "Opening files…" : "Choose photos", disabled: locked, onClick: () => photos.current?.click() }}>
      {!canEdit && <p className="stu-note">This app is read-only.</p>}
      {busy && <><Progress label="Opening files"/><Btn onClick={() => { job.current?.abort(); setNotice("Canceled."); }}>Cancel</Btn></>}
    </ScrollDropZone> : <div className="stu-work" data-bar-scroll={barPage()}>
      <div className="stu-stage top sld-stage">
        <div className="sld-preview"><canvas className="stu-media" ref={canvas} width={Math.round(shape.width * previewScale)} height={Math.round(shape.height * previewScale)} aria-label="Slideshow preview"/></div>
        <div className="stu-transport sld-transport">
          <IconBtn className="stu-play" round icon={playing ? SK.pause : SK.play} label={playing ? "Pause" : time >= total ? "Replay" : "Play"} disabled={busy} onClick={() => setPlaying(!playing)}/>
          <span className="stu-time"><b>{clock(time)}</b> / {clock(total)}</span>
          <Slider bare label="Preview position" min={0} max={total} step={.05} value={Math.min(time, total)} disabled={busy} onChange={value => { setPlaying(false); setTime(value); }}/>
        </div>
        <div className="sld-photos"><Section title={`Photos · ${slides.length}`} action={{ label: "Add photos", disabled: locked || slides.length >= MAX_PHOTOS, onClick: () => photos.current?.click() }}>
          <ol className="sld-slides">{slides.map((s, i) => <li key={s.id} onDragOver={e => {
                    if (dragId.current)
                        e.preventDefault();
                }} onDrop={e => {
                    if (dragId.current && !e.dataTransfer.files.length) {
                        e.preventDefault();
                        move(dragId.current, i);
                        dragId.current = null;
                    }
                }}>
            <FileRow name={s.name} kind="image" meta={`Photo ${i + 1} · ${clock(s.duration)}`} thumb={<button type="button" className="sld-drag" draggable={!locked} aria-label={`Drag photo ${i + 1}`} disabled={locked} onPointerDown={e => { mouseDrag.current = e.pointerType === "mouse"; }} onDragStart={e => {
                        if (!mouseDrag.current) {
                            e.preventDefault();
                            return;
                        }
                        dragId.current = s.id;
                        e.dataTransfer.effectAllowed = "move";
                        e.dataTransfer.setData("text/plain", s.id);
                    }} onDragEnd={() => { dragId.current = null; }}><img src={s.thumbnail} alt="" draggable={false}/></button>} actions={<>
              <IconBtn icon={SK.up} label={`Move photo ${i + 1} earlier`} disabled={locked || i === 0} onClick={() => move(s.id, i - 1)}/>
              <IconBtn icon={SK.down} label={`Move photo ${i + 1} later`} disabled={locked || i === slides.length - 1} onClick={() => move(s.id, i + 1)}/>
              <IconBtn icon={SK.trash} label={`Remove photo ${i + 1}`} disabled={locked} onClick={() => {
                        changed();
                        setTime(0);
                        setSlides(all => all.filter(v => v.id !== s.id));
                        if (removedRef.current)
                            release(removedRef.current.slide);
                        setRemoved({ slide: s, index: i });
                    }}/>
            </>}/>
            <Btn tone="ghost" icon={SK.crop} disabled={locked} aria-expanded={selectedSlide === s.id} onClick={() => { setSelectedSlide(selectedSlide === s.id ? null : s.id); setPlaying(false); setTime(slides.slice(0, i).reduce((n, slide) => n + slide.duration, 0)); }}>Frame photo {i + 1}</Btn>{selectedSlide === s.id && <div className="sld-framing"><Choice label="Frame" value={s.fit ?? "Fill"} options={["Fill", "Fit"]} disabled={locked} onChange={fit => patchSlide(s.id, { fit })}/>{s.fit !== "Fit" && <><Slider label="Horizontal" min={-1} max={1} step={.01} origin={0} reset={0} value={s.x ?? 0} disabled={locked} onChange={x => patchSlide(s.id, { x })}/><Slider label="Vertical" min={-1} max={1} step={.01} origin={0} reset={0} value={s.y ?? 0} disabled={locked} onChange={y => patchSlide(s.id, { y })}/></>}</div>}
            <fieldset className="stu-fields sld-slide-fields" disabled={locked}>
              <NumberRow label="Duration (seconds)" min={1} max={30} step={.5} value={s.duration} onChange={duration => {
                    if (!locked)
                        patchSlide(s.id, { duration });
                }}/>
              <label className="stu-field"><span>Caption</span><input type="text" maxLength={180} placeholder="e.g. A day by the sea" value={s.caption} disabled={locked} onChange={e => patchSlide(s.id, { caption: e.target.value })}/></label>
            </fieldset>
          </li>)}</ol>
          <p className="stu-note">Frame each photo to keep faces in view. Captions use up to three lines.</p>
        </Section></div>
      </div>
      <aside className="stu-inspector"><div className="stu-scroll">
        <Section title="Slideshow"><Card><Rows label="Slideshow settings">
          <Choice label="Ratio" value={settings.ratio} options={["16:9", "9:16", "1:1"]} disabled={locked} onChange={ratio => patchSettings({ ratio })}/>
          <Choice label="Resolution" value={settings.resolution} options={["720p", "1080p"]} disabled={locked} onChange={resolution => patchSettings({ resolution })}/>
          <Choice label="Transition" value={settings.transition} options={["cut", "fade", "slide"]} disabled={locked} onChange={transition => patchSettings({ transition })}/>
          <SwitchRow label="Ken Burns zoom" on={settings.zoom} disabled={locked} onChange={zoom => patchSettings({ zoom })}/>
        </Rows></Card></Section>
        <Section title="Music"><Card><div className="sld-music">
          <FileRow kind="audio" name={music?.name ?? "Background music"} meta={music ? clock(music.audio.duration) : "Your own soundtrack"}/>
          <div className="sld-music-actions"><Btn icon={SK.upload} disabled={locked} aria-label={music ? "Replace music" : "Choose music"} onClick={() => audioPicker.current?.click()}>{music ? "Replace" : "Upload"}</Btn>{music && <IconBtn icon={SK.trash} label="Remove music" disabled={locked} onClick={() => { changed(); setMusic(null); }}/>}</div>
        </div></Card>{music && <><Card><Slider label="Music start" min={0} max={Math.max(0, music.audio.duration - 1)} step={.1} value={settings.musicStart ?? 0} disabled={locked} format={clock} onChange={musicStart => patchSettings({ musicStart })}/><Slider label="Volume" min={0} max={100} value={settings.volume ?? 100} disabled={locked} format={v => `${v}%`} onChange={volume => patchSettings({ volume })}/></Card><p className="stu-note">Plays once, with up to two seconds of fade. {music.audio.duration - (settings.musicStart ?? 0) < total ? "The video continues silently after the music ends." : "Music ends with the video."}</p></>}</Section>
        <Section title="Export format"><VideoFormats label="Export format" value={settings.format} disabled={locked} onChange={format => patchSettings({ format })} width={shape.width} height={shape.height} bitrate={settings.resolution === "1080p" ? 6000000 : 3000000} frameRate={30} fixedCodecs audio={music ? { channels: music.audio.numberOfChannels, rate: music.audio.sampleRate, bitrate: 128000 } : undefined}/></Section>
        {total > MAX_SECONDS && <Notice tone="error">Shorten the slideshow to {MAX_SECONDS / 60} minutes before exporting.</Notice>}
      </div>
      <div className="stu-inspector-foot">
        <span className="sld-summary">{slides.length} {slides.length === 1 ? "photo" : "photos"} · {clock(total)}</span>
        {busy ? <><span className="stu-note" role="status">{progress === null ? "Opening files…" : `Exporting · ${Math.round(progress * 100)}%`}</span><Progress value={progress ?? undefined} label={progress === null ? "Opening files" : "Export progress"}/><Btn onClick={() => { job.current?.abort(); setNotice("Canceled."); }}>Cancel</Btn></>
                : result ? <><Btn onClick={() => setResult(null)}>Back to edit</Btn><Btn tone="primary" icon={SK.download} onClick={download}>Download video</Btn></>
                    : <Btn tone="primary" icon={SK.export} disabled={!canEdit || !slides.length || total > MAX_SECONDS} onClick={() => void exportVideo()}>Export video</Btn>}
      </div></aside>
    </div>}
  </div>;
}
