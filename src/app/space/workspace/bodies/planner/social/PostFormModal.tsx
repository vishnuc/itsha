"use client";
import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import type { Item } from "../../../items.ts";
import { WIcon } from "../../../WIcon.tsx";
import { CHROME } from "../../../icons.ts";
import { DatePicker } from "../../../DatePicker.tsx";
import { TimePicker } from "../../../TimePicker.tsx";
import { LIST_IMAGES_MAX } from "../../../list-images.ts";
import { Local_a0873aef42ce, Local_140f892fcb2b, Local_ac1b39789a9d, Local_311e60ccb34c, Local_f12d08376aa4, isVideoMedia, type Local_0e42875736f9, type Local_5f6be95edb3d, type Local_f58c2bdf21f2 } from "../../../social-content.ts";
import { local_7135b50f825e, local_ce64eef131ba } from "../../../social-remind.ts";
import { focusOnOpen, keepKeyboard, keepKeyboardSurface } from "../../../phone-viewport.ts";
import { useFieldErrors } from "../../../field-errors.tsx";
import { BACK_LAYER, useBack } from "../../../back-stack.ts";
import BusyLabel from "../../../BusyLabel.tsx";
import { Btn, IconBtn, Notice, Progress, SK } from "../../studio/Studio.tsx";
import { uploadListMedia } from "../../ListImages.tsx";
import { dayKeyOf, extractHm, toDueAt } from "../core/dates.ts";
import { MediaTypeIcon, PlatformIcon, mediaKindOf, platformName } from "./icons.tsx";
import { REMIND_OPTIONS, computeReminderAt, detectRemindPreset, plannerMediaSrc, postBaseTime, postPlatforms, remindParts, supportsPlatformTitle, type RemindPreset } from "./helpers.ts";
type PostDraft = {
    caption: string;
    title: string;
    link: string;
    postedAt?: number;
};
type PendingUpload = {
    key: string;
    name: string;
    progress: number;
};
const ACCEPT_MEDIA = "image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm,video/quicktime";
function validHttpsOrEmpty(raw: string): boolean {
    const s = raw.trim();
    if (!s)
        return true;
    try {
        const u = new URL(s);
        return u.protocol === "https:" && !u.username && !u.password;
    }
    catch {
        return false;
    }
}
export type PostFormModalProps = {
    item: Item | null;
    initialDay: string;
    toolId: string | null;
    sections: readonly string[];
    onClose: () => void;
    onSave: (payload: {
        text: string;
        at: number | null;
        section: string;
        images: string[];
        local_3e860f41a5ea: Local_0e42875736f9;
    }) => Promise<boolean>;
};
export function PostFormModal({ item, initialDay, toolId, sections, onClose, onSave, }: PostFormModalProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const titleInputRef = useRef<HTMLInputElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const titleId = useId();
    const [text, setText] = useState(item?.text ?? "");
    const [day, setDay] = useState(() => (item ? dayKeyOf(item.dueAt) : initialDay));
    const [hm, setHm] = useState(() => (item ? extractHm(item.dueAt) : ""));
    const [stage, setStage] = useState(() => item?.section && sections.includes(item.section) ? item.section : sections[0] ?? "Idea");
    const [platforms, setPlatforms] = useState<Local_5f6be95edb3d[]>(() => item ? postPlatforms(item) : ["general"]);
    const [activeTab, setActiveTab] = useState<Local_5f6be95edb3d>(() => item ? postPlatforms(item)[0] ?? "general" : "general");
    const [drafts, setDrafts] = useState<Partial<Record<Local_5f6be95edb3d, PostDraft>>>(() => {
        const map: Partial<Record<Local_5f6be95edb3d, PostDraft>> = {};
        if (item?.local_3e860f41a5ea?.posts) {
            for (const [k, v] of Object.entries(item.local_3e860f41a5ea.posts)) {
                if (!v)
                    continue;
                map[k as Local_5f6be95edb3d] = {
                    caption: v.caption ?? "",
                    title: v.title ?? "",
                    link: v.link ?? "",
                    postedAt: v.postedAt,
                };
            }
        }
        else if (item?.notes) {
            map.general = { caption: item.notes, title: "", link: "" };
        }
        return map;
    });
    const [images, setImages] = useState<string[]>(() => [...(item?.images ?? [])]);
    const [pending, setPending] = useState<PendingUpload[]>([]);
    const [dropOver, setDropOver] = useState(false);
    const [uploadErr, setUploadErr] = useState("");
    const initBase = postBaseTime(item?.dueAt, item ? undefined : initialDay);
    const initRemind = item?.local_3e860f41a5ea?.remind;
    const [remindPreset, setRemindPreset] = useState<RemindPreset>(() => detectRemindPreset(initRemind?.at, initBase));
    const initParts = remindParts(initRemind?.at, day || initialDay);
    const [customDay, setCustomDay] = useState(initParts.day);
    const [customHm, setCustomHm] = useState(initParts.hm);
    const [saving, setSaving] = useState(false);
    const [formErr, setFormErr] = useState("");
    const saveLock = useRef(false);
    const alive = useRef(true);
    useEffect(() => {
        alive.current = true;
        const el = dialogRef.current;
        if (el && !el.open)
            el.showModal();
        focusOnOpen(titleInputRef.current);
        return () => {
            alive.current = false;
            if (el?.open)
                el.close();
        };
    }, []);
    useBack(true, onClose, BACK_LAYER.options + 1);
    const currentTab: Local_5f6be95edb3d = platforms.includes(activeTab) ? activeTab : platforms[0] ?? "general";
    const currentDraft: PostDraft = drafts[currentTab] ?? { caption: "", title: "", link: "" };
    const generalCaption = drafts.general?.caption ?? "";
    const isInheritingGeneral = currentTab !== "general" && !currentDraft.caption && !!generalCaption;
    const updateDraft = (platform: Local_5f6be95edb3d, patch: Partial<PostDraft>) => {
        setDrafts((prev) => ({
            ...prev,
            [platform]: { caption: "", title: "", link: "", ...prev[platform], ...patch },
        }));
    };
    const togglePlatform = (p: Local_5f6be95edb3d) => {
        setPlatforms((prev) => {
            if (prev.includes(p)) {
                if (prev.length === 1)
                    return prev;
                const next = prev.filter((x) => x !== p);
                if (activeTab === p)
                    setActiveTab(next[0]);
                return next;
            }
            const next = [...prev, p];
            setActiveTab(p);
            return next;
        });
    };
    const handleFiles = async (files: readonly File[]) => {
        if (!files.length)
            return;
        if (!toolId) {
            setUploadErr("Save this planner before attaching media.");
            return;
        }
        if (images.length + pending.length + files.length > LIST_IMAGES_MAX) {
            setUploadErr(`Attach up to ${LIST_IMAGES_MAX} photos or videos.`);
            return;
        }
        setUploadErr("");
        const queued: PendingUpload[] = files.map((f, i) => ({
            key: `${Date.now()}:${i}:${f.name}`,
            name: f.name,
            progress: 0,
        }));
        setPending((prev) => [...prev, ...queued]);
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const key = queued[i].key;
            try {
                const url = await uploadListMedia("planner", toolId, file, (fraction) => {
                    if (alive.current) {
                        setPending((rows) => rows.map((r) => (r.key === key ? { ...r, progress: fraction } : r)));
                    }
                });
                if (alive.current) {
                    setImages((prev) => (prev.includes(url) ? prev : [...prev, url]));
                }
            }
            catch (e) {
                if (alive.current) {
                    setUploadErr(e instanceof Error ? e.message : "Could not upload that file.");
                }
            }
            finally {
                if (alive.current) {
                    setPending((rows) => rows.filter((r) => r.key !== key));
                }
            }
        }
        if (fileInputRef.current)
            fileInputRef.current.value = "";
    };
    const moveImage = (index: number, dir: -1 | 1) => {
        const nextIdx = index + dir;
        if (nextIdx < 0 || nextIdx >= images.length)
            return;
        setImages((prev) => {
            const copy = [...prev];
            const [moved] = copy.splice(index, 1);
            copy.splice(nextIdx, 0, moved);
            return copy;
        });
    };
    const linkErrorPlatform = platforms.find((p) => !validHttpsOrEmpty(drafts[p]?.link ?? ""));
    const check = useFieldErrors({
        text: !text.trim() && "Enter a post title.",
        link: linkErrorPlatform ? `Use a full https:// link for ${platformName(linkErrorPlatform)}.` : false,
    });
    const submit = async () => {
        if (saveLock.current)
            return;
        if (pending.length > 0) {
            setFormErr("Wait for the media upload to finish, then save.");
            return;
        }
        if (check.stop()) {
            if (linkErrorPlatform)
                setActiveTab(linkErrorPlatform);
            return;
        }
        saveLock.current = true;
        setSaving(true);
        setFormErr("");
        try {
            const cleanTitle = text.replace(/\s+/g, " ").trim();
            const at = day ? toDueAt(day, hm) : null;
            const posts: Partial<Record<Local_5f6be95edb3d, Local_f58c2bdf21f2>> = {};
            const genCap = (drafts.general?.caption ?? "").trim();
            for (const p of platforms) {
                const d = drafts[p];
                if (!d)
                    continue;
                const post: Local_f58c2bdf21f2 = {};
                const cap = d.caption.trim();
                if (cap && (p === "general" || cap !== genCap)) {
                    post.caption = cap.slice(0, Local_140f892fcb2b);
                }
                const pTitle = d.title.trim();
                if (pTitle && supportsPlatformTitle(p)) {
                    post.title = pTitle.slice(0, Local_f12d08376aa4);
                }
                const link = d.link.trim();
                if (link)
                    post.link = link.slice(0, Local_ac1b39789a9d);
                if (d.postedAt)
                    post.postedAt = d.postedAt;
                if (Object.keys(post).length)
                    posts[p] = post;
            }
            let remind = item?.local_3e860f41a5ea?.remind;
            if (remindPreset === "off") {
                if (remind) {
                    try {
                        await local_7135b50f825e(remind);
                    }
                    catch { }
                    remind = undefined;
                }
            }
            else {
                const base = postBaseTime(at, day || undefined, hm || undefined);
                const remindAt = computeReminderAt(remindPreset, base, customDay, customHm);
                if (remindAt) {
                    const needsSync = !remind || remind.at !== remindAt || cleanTitle !== item?.text;
                    if (needsSync) {
                        remind = await local_ce64eef131ba({ title: cleanTitle, at: remindAt, existing: remind });
                    }
                }
                else if (remindPreset !== "custom") {
                    setFormErr("Choose a post date before setting a relative reminder, or pick Custom.");
                    return;
                }
            }
            const local_3e860f41a5ea: Local_0e42875736f9 = {
                platforms: [...platforms],
                ...(Object.keys(posts).length ? { posts } : {}),
                ...(remind ? { remind } : {}),
            };
            const ok = await onSave({
                text: cleanTitle,
                at,
                section: stage,
                images,
                local_3e860f41a5ea,
            });
            if (ok && alive.current)
                onClose();
            else if (alive.current)
                setFormErr("Could not save this post. Try again.");
        }
        catch (e) {
            if (alive.current)
                setFormErr(e instanceof Error ? e.message : "Could not save this post.");
        }
        finally {
            saveLock.current = false;
            if (alive.current)
                setSaving(false);
        }
    };
    const mediaKind = mediaKindOf(images);
    const captionLimit = Local_a0873aef42ce[currentTab] ?? Local_140f892fcb2b;
    const effectiveLen = (currentDraft.caption || (isInheritingGeneral ? generalCaption : "")).length;
    const overLimit = effectiveLen > captionLimit;
    const onDropZoneDragOver = (e: DragEvent<HTMLDivElement>) => {
        if (![...e.dataTransfer.types].includes("Files"))
            return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "copy";
        if (!dropOver)
            setDropOver(true);
    };
    const onDropZoneDrop = (e: DragEvent<HTMLDivElement>) => {
        if (![...e.dataTransfer.types].includes("Files"))
            return;
        e.preventDefault();
        e.stopPropagation();
        setDropOver(false);
        void handleFiles(Array.from(e.dataTransfer.files));
    };
    return (<dialog ref={dialogRef} className="sc-modal sc-form-modal stu" aria-labelledby={titleId} onClick={(e) => {
            if (e.target === dialogRef.current)
                onClose();
        }} onCancel={(e) => {
            e.preventDefault();
            onClose();
        }} onKeyDown={(e) => {
            e.stopPropagation();
        }}>
      <form className="sc-form" noValidate {...keepKeyboardSurface} onSubmit={(e) => {
            e.preventDefault();
            void submit();
        }}>
        <div className="sc-modal-head">
          <div className="sc-form-head-title">
            <h3 id={titleId} className="sc-modal-title">{item ? "Edit post" : "New post"}</h3>
            <span className="sc-kind-pill" title="Post type follows attached media">
              <MediaTypeIcon kind={mediaKind} size={12}/>
              <span>{mediaKind === "video" ? "Video" : mediaKind === "image" ? "Image" : "Text"}</span>
            </span>
          </div>
          <IconBtn icon={SK.close} label="Close" onClick={onClose}/>
        </div>

        <div className="sc-modal-body">
          
          <div className="sc-field">
            <label className="sc-label" htmlFor={`${titleId}-title`}>Title</label>
            <input id={`${titleId}-title`} className="sc-input" value={text} maxLength={200} placeholder="What is this post about?" onChange={(e) => setText(e.target.value)} {...check.field("text", { ref: titleInputRef })}/>
            {check.message("text")}
          </div>

          
          <div className="sc-row-2">
            <div className="sc-field">
              <span className="sc-label">Schedule</span>
              <div className="sc-datetime-row">
                <DatePicker value={day} onChange={setDay} label="Post date" placeholder="No date" ahead/>
                <TimePicker value={hm} onChange={setHm} label="Post time" placeholder="Anytime" clearable presets={["09:00", "12:00", "15:00", "18:00"]}/>
              </div>
            </div>
            <div className="sc-field">
              <span className="sc-label">Stage</span>
              <div className="sc-chip-row" role="radiogroup" aria-label="Post stage">
                {sections.map((s) => (<button key={s} type="button" role="radio" aria-checked={stage === s} className={`sc-pill${stage === s ? " on" : ""}`} onClick={() => setStage(s)}>
                    {s}
                  </button>))}
              </div>
            </div>
          </div>

          
          <div className="sc-field">
            <span className="sc-label">Networks</span>
            <div className="sc-net-grid" role="group" aria-label="Choose networks">
              {Local_311e60ccb34c.map((p) => {
            const selected = platforms.includes(p.id);
            return (<button key={p.id} type="button" aria-pressed={selected} className={`sc-net-chip${selected ? " on" : ""}`} onClick={() => togglePlatform(p.id)}>
                    <PlatformIcon platform={p.id} size={13}/>
                    <span>{p.name}</span>
                  </button>);
        })}
            </div>
          </div>

          
          <div className="sc-field">
            <div className="sc-tabs" role="tablist" aria-label="Per-network details">
              {platforms.map((p) => (<button key={p} type="button" role="tab" aria-selected={currentTab === p} className={`sc-tab${currentTab === p ? " on" : ""}`} onClick={() => setActiveTab(p)}>
                  <PlatformIcon platform={p} size={13}/>
                  <span>{platformName(p)}</span>
                </button>))}
            </div>

            <div className="sc-tab-panel" role="tabpanel" aria-label={platformName(currentTab)}>
              {supportsPlatformTitle(currentTab) && (<div className="sc-field">
                  <label className="sc-sublabel" htmlFor={`${titleId}-ptitle`}>
                    {platformName(currentTab)} title
                  </label>
                  <input id={`${titleId}-ptitle`} className="sc-input" value={currentDraft.title} maxLength={Local_f12d08376aa4} placeholder={`Title for ${platformName(currentTab)}`} onChange={(e) => updateDraft(currentTab, { title: e.target.value })}/>
                </div>)}

              <div className="sc-field">
                <div className="sc-cap-head">
                  <label className="sc-sublabel" htmlFor={`${titleId}-cap`}>
                    Caption
                    {currentTab !== "general" && !currentDraft.caption && (<em className="sc-inherited-tag">Same as General</em>)}
                  </label>
                  <div className="sc-cap-meta">
                    {currentTab !== "general" && currentDraft.caption && platforms.includes("general") && (<button type="button" className="sc-reset-link" onClick={() => updateDraft(currentTab, { caption: "" })}>
                        Use General
                      </button>)}
                    <span className={`sc-counter${overLimit ? " over" : ""}`}>
                      {effectiveLen.toLocaleString()} / {captionLimit.toLocaleString()}
                    </span>
                  </div>
                </div>
                <textarea id={`${titleId}-cap`} className="sc-textarea" rows={4} maxLength={Local_140f892fcb2b} value={currentDraft.caption} placeholder={currentTab !== "general"
            ? generalCaption
                ? `Same as General: ${generalCaption.slice(0, 90)}${generalCaption.length > 90 ? "…" : ""}`
                : "Same as General — type here to customise for this network"
            : "Write your caption, hashtags, or talking points…"} onChange={(e) => updateDraft(currentTab, { caption: e.target.value })}/>
              </div>

              <div className="sc-field">
                <label className="sc-sublabel" htmlFor={`${titleId}-link`}>Post link</label>
                <input id={`${titleId}-link`} type="url" className="sc-input" value={currentDraft.link} maxLength={Local_ac1b39789a9d} placeholder="https://…" onChange={(e) => updateDraft(currentTab, { link: e.target.value })} {...(linkErrorPlatform === currentTab ? check.field("link") : {})}/>
                {check.message("link")}
              </div>
            </div>
          </div>

          
          <div className="sc-field">
            <div className="sc-cap-head">
              <span className="sc-label">Media</span>
              <span className="sc-counter">{images.length} / {LIST_IMAGES_MAX}</span>
            </div>
            <div className={`sc-dropzone${dropOver ? " over" : ""}`} onDragEnter={onDropZoneDragOver} onDragOver={onDropZoneDragOver} onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null))
                setDropOver(false);
        }} onDrop={onDropZoneDrop}>
              {(images.length > 0 || pending.length > 0) && (<div className="sc-upload-thumbs">
                  {images.map((url, idx) => {
                const src = plannerMediaSrc(url, toolId);
                const video = isVideoMedia(url);
                return (<div key={`${url}:${idx}`} className="sc-upload-item">
                        <div className="sc-upload-preview">
                          {video ? (<>
                              <video src={src} muted playsInline preload="metadata"/>
                              <span className="sc-video-badge"><MediaTypeIcon kind="video" size={11}/></span>
                            </>) : (<img src={src} alt={`Media ${idx + 1}`} referrerPolicy="no-referrer"/>)}
                        </div>
                        <div className="sc-upload-acts">
                          {images.length > 1 && (<>
                              <button type="button" className="sc-mini-btn" aria-label="Move earlier" disabled={idx === 0} onClick={() => moveImage(idx, -1)}>
                                <WIcon d={CHROME.back}/>
                              </button>
                              <button type="button" className="sc-mini-btn" aria-label="Move later" disabled={idx === images.length - 1} onClick={() => moveImage(idx, 1)}>
                                <WIcon d={CHROME.forward}/>
                              </button>
                            </>)}
                          <button type="button" className="sc-mini-btn sc-mini-del" aria-label={`Remove media ${idx + 1}`} onClick={() => setImages((prev) => prev.filter((_, n) => n !== idx))}>
                            <WIcon d={CHROME.close}/>
                          </button>
                        </div>
                      </div>);
            })}
                  {pending.map((p) => {
                const pct = Math.min(99, Math.max(0, Math.round(p.progress * 100)));
                return (<div key={p.key} className="sc-upload-item sc-upload-pending">
                        <span className="sc-pending-name">{p.name}</span>
                        <Progress value={p.progress} label={`Uploading ${p.name}`}/>
                        <span className="sc-pending-pct">{pct}%</span>
                      </div>);
            })}
                </div>)}

              {images.length + pending.length < LIST_IMAGES_MAX && (<div className="sc-dropzone-prompt">
                  <Btn icon={SK.upload} onClick={() => fileInputRef.current?.click()}>
                    Add photos or videos
                  </Btn>
                  <span>Drop files here · PNG, JPEG, WebP, GIF, MP4, WebM or MOV</span>
                </div>)}
              <input ref={fileInputRef} type="file" accept={ACCEPT_MEDIA} multiple hidden onChange={(e) => void handleFiles(Array.from(e.target.files ?? []))}/>
            </div>
            {uploadErr && <Notice tone="error" onDismiss={() => setUploadErr("")}>{uploadErr}</Notice>}
          </div>

          
          <div className="sc-field">
            <span className="sc-label">Reminder</span>
            <div className="sc-chip-row" role="radiogroup" aria-label="Reminder">
              {REMIND_OPTIONS.map((opt) => (<button key={opt.id} type="button" role="radio" aria-checked={remindPreset === opt.id} className={`sc-pill${remindPreset === opt.id ? " on" : ""}`} onClick={() => setRemindPreset(opt.id)}>
                  {opt.label}
                </button>))}
            </div>
            {remindPreset === "custom" && (<div className="sc-custom-remind">
                <DatePicker value={customDay} onChange={setCustomDay} label="Reminder date" clearable={false} ahead/>
                <TimePicker value={customHm} onChange={setCustomHm} label="Reminder time" presets={["09:00", "12:00", "15:00", "18:00"]}/>
              </div>)}
          </div>

          {formErr && <Notice tone="error" onDismiss={() => setFormErr("")}>{formErr}</Notice>}
        </div>

        <div className="sc-modal-foot sc-modal-foot-end">
          <Btn onClick={onClose} {...keepKeyboard}>Cancel</Btn>
          <Btn type="submit" tone="primary" aria-busy={saving || undefined} {...keepKeyboard}>
            <BusyLabel busy={saving} label={item ? "Save" : "Create post"} busyLabel="Saving…"/>
          </Btn>
        </div>
      </form>
    </dialog>);
}
