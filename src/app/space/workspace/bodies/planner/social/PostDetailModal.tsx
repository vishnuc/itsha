"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { Item } from "../../../items.ts";
import { WIcon } from "../../../WIcon.tsx";
import { CHROME } from "../../../icons.ts";
import { DatePicker } from "../../../DatePicker.tsx";
import { TimePicker, timeLabel } from "../../../TimePicker.tsx";
import { formatDate } from "../../../date-format.ts";
import { isVideoMedia, type Local_0e42875736f9, type Local_5f6be95edb3d } from "../../../social-content.ts";
import { local_7135b50f825e, local_ce64eef131ba } from "../../../social-remind.ts";
import { BACK_LAYER, useBack } from "../../../back-stack.ts";
import { Btn, IconBtn, Notice, SK } from "../../studio/Studio.tsx";
import { dayKeyOf, formatDayHeading, formatDueTime, formatShortDay, isAnytime } from "../core/dates.ts";
import { MediaTypeIcon, PlatformIcon, mediaKindOf, platformName } from "./icons.tsx";
import { REMIND_OPTIONS, allNetworksPosted, computeReminderAt, detectRemindPreset, downloadMediaFiles, plannerMediaSrc, postBaseTime, postPlatforms, remindParts, resolvedCaption, supportsPlatformTitle, type RemindPreset } from "./helpers.ts";
export type PostDetailModalProps = {
    item: Item;
    toolId: string | null;
    sections: readonly string[];
    lastStage: string | null;
    canEdit: boolean;
    onClose: () => void;
    onEdit: () => void;
    onDuplicate: () => void;
    onRemove: () => void;
    onUpdate: (patch: Record<string, unknown>) => Promise<boolean>;
};
export function PostDetailModal({ item, toolId, sections, lastStage, canEdit, onClose, onEdit, onDuplicate, onRemove, onUpdate, }: PostDetailModalProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    const platforms = postPlatforms(item);
    const [activeTab, setActiveTab] = useState<Local_5f6be95edb3d>(() => platforms[0] ?? "general");
    const currentTab: Local_5f6be95edb3d = platforms.includes(activeTab) ? activeTab : platforms[0] ?? "general";
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const copyTimer = useRef<number | null>(null);
    const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
    const [downloading, setDownloading] = useState(false);
    const images = item.images ?? [];
    const imageOnlyUrls = images.filter((u) => !isVideoMedia(u));
    const mediaKind = mediaKindOf(images);
    const baseAt = postBaseTime(item.dueAt);
    const savedRemind = item.local_3e860f41a5ea?.remind;
    const [remindPreset, setRemindPreset] = useState<RemindPreset>(() => detectRemindPreset(savedRemind?.at, baseAt));
    const initParts = remindParts(savedRemind?.at, dayKeyOf(item.dueAt) || new Date().toISOString().slice(0, 10));
    const [customDay, setCustomDay] = useState(initParts.day);
    const [customHm, setCustomHm] = useState(initParts.hm);
    const [remindBusy, setRemindBusy] = useState(false);
    const [remindErr, setRemindErr] = useState("");
    useEffect(() => {
        const el = dialogRef.current;
        if (!el)
            return;
        if (!el.open)
            el.showModal();
        return () => {
            if (el.open)
                el.close();
        };
    }, []);
    useEffect(() => () => {
        if (copyTimer.current)
            window.clearTimeout(copyTimer.current);
    }, []);
    useBack(true, () => {
        if (lightboxIndex !== null)
            setLightboxIndex(null);
        else
            onClose();
    }, BACK_LAYER.options + 1);
    const copyText = async (key: string, value: string) => {
        if (!value)
            return;
        try {
            await navigator.clipboard.writeText(value);
            setCopiedKey(key);
            if (copyTimer.current)
                window.clearTimeout(copyTimer.current);
            copyTimer.current = window.setTimeout(() => setCopiedKey(null), 1800);
        }
        catch {
        }
    };
    const tabPost = item.local_3e860f41a5ea?.posts?.[currentTab];
    const captionInfo = resolvedCaption(item, currentTab);
    const isPosted = !!tabPost?.postedAt;
    const stage = item.section && sections.includes(item.section) ? item.section : sections[0] ?? "Idea";
    const dayKey = dayKeyOf(item.dueAt);
    const clockText = item.dueAt ? (isAnytime(item.dueAt) ? "Anytime" : formatDueTime(item.dueAt)) : "";
    const togglePosted = async (platform: Local_5f6be95edb3d) => {
        if (!canEdit)
            return;
        const local_1b3506df8de4: Local_0e42875736f9 = item.local_3e860f41a5ea
            ? { platforms: [...item.local_3e860f41a5ea.platforms], ...(item.local_3e860f41a5ea.posts ? { posts: { ...item.local_3e860f41a5ea.posts } } : {}), ...(item.local_3e860f41a5ea.remind ? { remind: item.local_3e860f41a5ea.remind } : {}) }
            : { platforms: [...platforms] };
        const nextPosts = { ...(local_1b3506df8de4.posts ?? {}) };
        const cur = { ...(nextPosts[platform] ?? {}) };
        if (cur.postedAt) {
            delete cur.postedAt;
        }
        else {
            cur.postedAt = Math.floor(Date.now() / 1000);
        }
        if (Object.keys(cur).length)
            nextPosts[platform] = cur;
        else
            delete nextPosts[platform];
        const local_59bb33da8337: Local_0e42875736f9 = {
            platforms: local_1b3506df8de4.platforms,
            ...(Object.keys(nextPosts).length ? { posts: nextPosts } : {}),
            ...(local_1b3506df8de4.remind ? { remind: local_1b3506df8de4.remind } : {}),
        };
        const everyDone = allNetworksPosted(local_59bb33da8337);
        const patch: Record<string, unknown> = { local_3e860f41a5ea: local_59bb33da8337 };
        if (everyDone) {
            patch.done = true;
            if (lastStage)
                patch.section = lastStage;
        }
        else if (item.done) {
            patch.done = false;
            if (lastStage && stage === lastStage && sections.length >= 2) {
                patch.section = sections[sections.length - 2];
            }
        }
        await onUpdate(patch);
    };
    const applyReminder = async (preset: RemindPreset, cDay = customDay, cHm = customHm) => {
        if (!canEdit)
            return;
        setRemindPreset(preset);
        setRemindErr("");
        if (preset === "custom" && !cDay)
            return;
        const local_1b3506df8de4: Local_0e42875736f9 = item.local_3e860f41a5ea
            ? { platforms: [...item.local_3e860f41a5ea.platforms], ...(item.local_3e860f41a5ea.posts ? { posts: { ...item.local_3e860f41a5ea.posts } } : {}), ...(item.local_3e860f41a5ea.remind ? { remind: item.local_3e860f41a5ea.remind } : {}) }
            : { platforms: [...platforms] };
        setRemindBusy(true);
        try {
            if (preset === "off") {
                if (local_1b3506df8de4.remind) {
                    await local_7135b50f825e(local_1b3506df8de4.remind);
                    const local_59bb33da8337: Local_0e42875736f9 = {
                        platforms: local_1b3506df8de4.platforms,
                        ...(local_1b3506df8de4.posts ? { posts: local_1b3506df8de4.posts } : {}),
                    };
                    await onUpdate({ local_3e860f41a5ea: local_59bb33da8337 });
                }
                return;
            }
            const at = computeReminderAt(preset, baseAt, cDay, cHm);
            if (!at) {
                setRemindErr("Set a post date first, or choose Custom.");
                return;
            }
            const ref = await local_ce64eef131ba({ title: item.text, at, existing: local_1b3506df8de4.remind });
            const local_59bb33da8337: Local_0e42875736f9 = {
                platforms: local_1b3506df8de4.platforms,
                ...(local_1b3506df8de4.posts ? { posts: local_1b3506df8de4.posts } : {}),
                remind: ref,
            };
            await onUpdate({ local_3e860f41a5ea: local_59bb33da8337 });
        }
        catch (e) {
            setRemindErr(e instanceof Error ? e.message : "Could not update reminder.");
        }
        finally {
            setRemindBusy(false);
        }
    };
    const handleDownload = async () => {
        if (!images.length || downloading)
            return;
        setDownloading(true);
        try {
            await downloadMediaFiles(images, item.text, toolId);
        }
        finally {
            setDownloading(false);
        }
    };
    const formatRemindAt = (ts: number) => {
        const d = new Date(ts * 1000);
        const dayStr = formatShortDay(dayKeyOf(ts));
        const tStr = timeLabel(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`);
        return `${dayStr} · ${tStr}`;
    };
    return (<dialog ref={dialogRef} className="sc-modal sc-detail-modal stu" aria-labelledby={titleId} onClick={(e) => {
            if (e.target === dialogRef.current)
                onClose();
        }} onCancel={(e) => {
            e.preventDefault();
            if (lightboxIndex !== null)
                setLightboxIndex(null);
            else
                onClose();
        }} onKeyDown={(e) => {
            e.stopPropagation();
            if (lightboxIndex !== null) {
                if (e.key === "Escape") {
                    e.preventDefault();
                    setLightboxIndex(null);
                }
                if (e.key === "ArrowLeft") {
                    e.preventDefault();
                    setLightboxIndex((lightboxIndex + imageOnlyUrls.length - 1) % imageOnlyUrls.length);
                }
                if (e.key === "ArrowRight") {
                    e.preventDefault();
                    setLightboxIndex((lightboxIndex + 1) % imageOnlyUrls.length);
                }
            }
        }}>
      <div className="sc-modal-head">
        <div className="sc-modal-title-wrap">
          <div className="sc-modal-meta-row">
            <span className="sc-kind-pill">
              <MediaTypeIcon kind={mediaKind} size={12}/>
              <span>{mediaKind === "video" ? "Video" : mediaKind === "image" ? "Image" : "Text"}</span>
            </span>
            <span className={`sc-stage-pill${item.done ? " sc-stage-done" : ""}`}>{stage}</span>
            {dayKey ? (<span className="sc-date-meta">
                {formatDayHeading(dayKey)}{clockText ? ` · ${clockText}` : ""}
              </span>) : (<span className="sc-date-meta">Unscheduled</span>)}
          </div>
          <h3 id={titleId} className="sc-modal-title">{item.text}</h3>
        </div>
        <IconBtn icon={SK.close} label="Close" onClick={onClose}/>
      </div>

      <div className="sc-modal-body">
        
        {images.length > 0 && (<section className="sc-section" aria-label="Attached media">
            <div className="sc-section-head">
              <h4>Media ({images.length})</h4>
              <Btn tone="ghost" icon={SK.download} onClick={() => void handleDownload()}>
                {downloading ? "Downloading…" : "Download media"}
              </Btn>
            </div>
            <div className="sc-media-strip">
              {images.map((url, idx) => {
                const src = plannerMediaSrc(url, toolId);
                if (isVideoMedia(url)) {
                    return (<div key={`${url}:${idx}`} className="sc-media-video-card">
                      <video src={src} controls playsInline preload="metadata"/>
                    </div>);
                }
                const imgIdx = imageOnlyUrls.indexOf(url);
                return (<button key={`${url}:${idx}`} type="button" className="sc-media-thumb" aria-label={`View image ${idx + 1} full size`} onClick={() => setLightboxIndex(imgIdx >= 0 ? imgIdx : 0)}>
                    
                    <img src={src} alt={`${item.text} media ${idx + 1}`} loading="lazy" referrerPolicy="no-referrer"/>
                  </button>);
            })}
            </div>
          </section>)}

        
        <section className="sc-section" aria-label="Networks">
          <div className="sc-tabs" role="tablist" aria-label="Post networks">
            {platforms.map((p) => {
            const pDone = !!item.local_3e860f41a5ea?.posts?.[p]?.postedAt;
            return (<button key={p} type="button" role="tab" aria-selected={currentTab === p} className={`sc-tab${currentTab === p ? " on" : ""}${pDone ? " posted" : ""}`} onClick={() => setActiveTab(p)}>
                  <PlatformIcon platform={p} size={13}/>
                  <span>{platformName(p)}</span>
                  {pDone && <WIcon d={CHROME.check} className="sc-tab-check"/>}
                </button>);
        })}
          </div>

          <div className="sc-tab-panel" role="tabpanel" aria-label={platformName(currentTab)}>
            
            {supportsPlatformTitle(currentTab) && tabPost?.title && (<div className="sc-detail-block">
                <div className="sc-detail-block-head">
                  <span className="sc-detail-label">{platformName(currentTab)} title</span>
                  <button type="button" className="sc-copy-btn" onClick={() => void copyText(`title:${currentTab}`, tabPost.title!)}>
                    <WIcon d={copiedKey === `title:${currentTab}` ? CHROME.check : CHROME.copy}/>
                    <span>{copiedKey === `title:${currentTab}` ? "Copied" : "Copy"}</span>
                  </button>
                </div>
                <p className="sc-detail-title-val">{tabPost.title}</p>
              </div>)}

            
            <div className="sc-detail-block">
              <div className="sc-detail-block-head">
                <span className="sc-detail-label">
                  Caption
                  {captionInfo.inherited && <em className="sc-inherited-tag">Same as General</em>}
                </span>
                {captionInfo.text && (<button type="button" className="sc-copy-btn" onClick={() => void copyText(`cap:${currentTab}`, captionInfo.text)}>
                    <WIcon d={copiedKey === `cap:${currentTab}` ? CHROME.check : CHROME.copy}/>
                    <span>{copiedKey === `cap:${currentTab}` ? "Copied" : "Copy"}</span>
                  </button>)}
              </div>
              {captionInfo.text ? (<div className="sc-caption-box">{captionInfo.text}</div>) : (<p className="sc-muted-line">No caption written yet.</p>)}
            </div>

            
            {tabPost?.link && (<div className="sc-detail-block">
                <div className="sc-detail-block-head">
                  <span className="sc-detail-label">Post link</span>
                  <div className="sc-inline-acts">
                    <a href={tabPost.link} target="_blank" rel="noopener noreferrer" className="sc-copy-btn">
                      <WIcon d={CHROME.external}/>
                      <span>Open link</span>
                    </a>
                    <button type="button" className="sc-copy-btn" onClick={() => void copyText(`link:${currentTab}`, tabPost.link!)}>
                      <WIcon d={copiedKey === `link:${currentTab}` ? CHROME.check : CHROME.copy}/>
                      <span>{copiedKey === `link:${currentTab}` ? "Copied" : "Copy link"}</span>
                    </button>
                  </div>
                </div>
                <p className="sc-link-val">{tabPost.link}</p>
              </div>)}

            
            <div className="sc-posted-row">
              {canEdit ? (<Btn tone={isPosted ? "ghost" : undefined} icon={SK.check} className={isPosted ? "sc-posted-done-btn" : undefined} onClick={() => void togglePosted(currentTab)}>
                  {isPosted ? `Posted on ${platformName(currentTab)}` : `Mark as posted on ${platformName(currentTab)}`}
                </Btn>) : (<span className="sc-muted-line">{isPosted ? `Posted on ${platformName(currentTab)}` : "Not posted yet"}</span>)}
              {tabPost?.postedAt && (<small className="sc-posted-at">
                  {formatDate(new Date(tabPost.postedAt * 1000), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                </small>)}
            </div>
          </div>
        </section>

        
        <section className="sc-section" aria-label="Reminder">
          <div className="sc-section-head">
            <h4>
              <WIcon d={CHROME.bell} className="sc-sec-ic"/>
              Reminder
            </h4>
            {savedRemind?.at && remindPreset !== "off" && (<span className="sc-remind-status">
                {remindBusy ? "Saving…" : formatRemindAt(savedRemind.at)}
              </span>)}
          </div>
          {canEdit ? (<>
              <div className="sc-chip-row" role="radiogroup" aria-label="Reminder time">
                {REMIND_OPTIONS.map((opt) => (<button key={opt.id} type="button" role="radio" aria-checked={remindPreset === opt.id} className={`sc-pill${remindPreset === opt.id ? " on" : ""}`} onClick={() => void applyReminder(opt.id)}>
                    {opt.label}
                  </button>))}
              </div>
              {remindPreset === "custom" && (<div className="sc-custom-remind">
                  <DatePicker value={customDay} onChange={(d) => {
                    setCustomDay(d);
                    if (d)
                        void applyReminder("custom", d, customHm);
                }} label="Reminder date" clearable={false} ahead/>
                  <TimePicker value={customHm} onChange={(t) => {
                    setCustomHm(t);
                    if (customDay && t)
                        void applyReminder("custom", customDay, t);
                }} label="Reminder time" presets={["09:00", "12:00", "15:00", "18:00"]}/>
                </div>)}
              {remindErr && <Notice tone="error" onDismiss={() => setRemindErr("")}>{remindErr}</Notice>}
            </>) : (<p className="sc-muted-line">{savedRemind?.at ? formatRemindAt(savedRemind.at) : "Off"}</p>)}
        </section>
      </div>

      
      {canEdit && (<div className="sc-modal-foot">
          <Btn tone="danger" icon={SK.trash} onClick={() => { onClose(); onRemove(); }}>
            Delete
          </Btn>
          <div className="sc-modal-foot-right">
            <Btn icon={CHROME.duplicate} onClick={() => { onClose(); onDuplicate(); }}>
              Duplicate
            </Btn>
            <Btn tone="primary" icon={CHROME.pencil} onClick={onEdit}>
              Edit
            </Btn>
          </div>
        </div>)}

      
      {lightboxIndex !== null && imageOnlyUrls[lightboxIndex] && (<div className="sc-lightbox" role="dialog" aria-label="Image preview" onClick={() => setLightboxIndex(null)}>
          <div className="sc-lightbox-bar" onClick={(e) => e.stopPropagation()}>
            <span>{lightboxIndex + 1} / {imageOnlyUrls.length}</span>
            <IconBtn icon={SK.close} label="Close image" onClick={() => setLightboxIndex(null)}/>
          </div>
          <div className="sc-lightbox-stage" onClick={(e) => e.stopPropagation()}>
            {imageOnlyUrls.length > 1 && (<IconBtn icon={SK.left} label="Previous image" onClick={() => setLightboxIndex((lightboxIndex + imageOnlyUrls.length - 1) % imageOnlyUrls.length)}/>)}
            
            <img src={plannerMediaSrc(imageOnlyUrls[lightboxIndex], toolId)} alt={`${item.text} image ${lightboxIndex + 1}`} referrerPolicy="no-referrer"/>
            {imageOnlyUrls.length > 1 && (<IconBtn icon={SK.right} label="Next image" onClick={() => setLightboxIndex((lightboxIndex + 1) % imageOnlyUrls.length)}/>)}
          </div>
        </div>)}
    </dialog>);
}
