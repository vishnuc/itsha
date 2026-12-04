"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useWidget } from "../../../widget-context.tsx";
import { isPublicView } from "../../../public/public-mode.ts";
import { BACK_LAYER, useBack } from "../../../back-stack.ts";
import { MakerChoice, MakerField, MakerFrame, downloadBlob, printDocument, safeFileName, useMakerDoc, type MakerAction } from "../kit.tsx";
import { Icon, useToast } from "../../others/ui.tsx";
import { DesignToolbar, useDesignHistory } from "../design-kit/DesignTools.tsx";
import { LAYOUTS, SLIDE_FONTS, THEMES, readSlides, type Slide, type SlidesDoc } from "./model.ts";
import { slideScene, slideSvg } from "./scene.ts";
import { importSlideImage, SLIDE_IMAGE_CHARACTERS, slidePng, slidesPptx, slidesPrintDocument } from "./exports.ts";
import SlideView from "./SlideView.tsx";
import SlideList from "./SlideList.tsx";
import Presenter from "./Presenter.tsx";
import OutlineDraft from "./OutlineDraft.tsx";
import { Btn, IconBtn, Notice, SK, UploadRow } from "../../studio/Studio.tsx";
import { ChoiceTiles, MakerStage, InspectorGroup as MakerGroup } from "../layout-kit/controls.tsx";
import "./slides.css";
const name = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const layoutLabel = (s: Slide["layout"]) => s === "two" ? "Two columns" : name(s);
export default function SlidesBody({ wkey }: {
    wkey?: string;
}) {
    void wkey;
    const widget = useWidget(), maker = useDesignHistory(useMakerDoc(readSlides)), { doc, set, canEdit } = maker, toast = useToast();
    const [selectedId, select] = useState(""), [presenting, setPresenting] = useState(false), [outline, setOutline] = useState(false), [reordering, setReordering] = useState(false), [busy, setBusy] = useState(""), [error, setError] = useState(""), [guides, setGuides] = useState(false), [dpi, setDpi] = useState("300");
    const working = useRef(false), alive = useRef(true), current = useRef(maker);
    current.current = maker;
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    const closePresenter = useCallback(() => setPresenting(false), []);
    useBack(outline && !!widget?.active, () => setOutline(false), BACK_LAYER.page);
    const slide = doc.slides.find(s => s.id === selectedId) ?? doc.slides[0], index = slide ? doc.slides.indexOf(slide) : -1;
    const max = maker.left + JSON.stringify(doc).length;
    const patch = (next: Partial<SlidesDoc>) => set(prev => ({ ...prev, ...next }));
    const changeSlide = (next: Partial<Slide>) => {
        if (!slide)
            return;
        set(prev => ({ ...prev, slides: prev.slides.map(s => s.id === slide.id ? { ...s, ...next } : s) }));
    };
    function insert(slides: Slide[], afterId = slide?.id): boolean {
        if (!current.current.canEdit || !slides.length)
            return false;
        const before = current.current.doc, at = Math.max(0, before.slides.findIndex(s => s.id === afterId) + 1);
        if (before.slides.length + slides.length > 40) {
            setError("A deck can hold at most 40 slides.");
            return false;
        }
        const added = slides.map(s => ({ ...s, id: crypto.randomUUID() })), next = readSlides({ ...before, slides: [...before.slides.slice(0, at), ...added, ...before.slides.slice(at)] });
        if (JSON.stringify(next).length > max) {
            setError("These slides will not fit in the saved deck. Shorten the content or remove an image first.");
            return false;
        }
        set(next, 0);
        select(added[0].id);
        setError("");
        return true;
    }
    function addSlide() { insert(readSlides({ slides: [{ layout: "bullets", title: "New slide", bullets: ["Add a point"] }] }).slides); }
    function move(id: string, target: string) {
        set(prev => {
            const from = prev.slides.findIndex(s => s.id === id), to = prev.slides.findIndex(s => s.id === target);
            if (from < 0 || to < 0 || from === to)
                return prev;
            const slides = [...prev.slides], [moving] = slides.splice(from, 1);
            slides.splice(to, 0, moving);
            return { ...prev, slides };
        }, 0);
    }
    function duplicate(id: string) {
        const s = current.current.doc.slides.find(s => s.id === id);
        if (s)
            insert([s], id);
    }
    function remove(id: string) {
        if (!canEdit)
            return;
        const before = current.current.doc, at = before.slides.findIndex(s => s.id === id), removed = before.slides[at];
        if (!removed)
            return;
        set(prev => ({ ...prev, slides: prev.slides.filter(s => s.id !== id) }), 0);
        select(before.slides[at + 1]?.id ?? before.slides[at - 1]?.id ?? "");
        toast.show("Slide deleted.", () => {
            const prev = current.current.doc;
            if (!current.current.canEdit)
                return;
            if (prev.slides.length >= 40 || prev.slides.some(s => s.id === removed.id)) {
                setError("There is no room to restore this slide.");
                return;
            }
            const slides = [...prev.slides];
            slides.splice(Math.min(at, slides.length), 0, removed);
            const next = { ...prev, slides };
            if (JSON.stringify(next).length > max) {
                setError("Shorten the deck to make room for the deleted slide.");
                return;
            }
            set(next, 0);
            select(removed.id);
        });
    }
    async function run(label: string, work: () => Promise<void>) {
        if (working.current || maker.loading)
            return;
        working.current = true;
        setBusy(label);
        setError("");
        maker.flush();
        try {
            await work();
        }
        catch (e) {
            if (alive.current)
                setError(e instanceof Error ? e.message : "That action could not finish. Try again.");
        }
        finally {
            working.current = false;
            if (alive.current)
                setBusy("");
        }
    }
    async function image(file: File) {
        if (!slide || !canEdit)
            return;
        const id = slide.id;
        await run("Preparing image…", async () => {
            const without = readSlides({ ...current.current.doc, slides: current.current.doc.slides.map(s => s.id === id ? { ...s, image: "" } : s) });
            const available = Math.min(409624, SLIDE_IMAGE_CHARACTERS, max - JSON.stringify(without).length - 1000);
            const src = await importSlideImage(file, available);
            if (!alive.current || !current.current.canEdit)
                return;
            const prev = current.current.doc;
            if (!prev.slides.some(s => s.id === id))
                return;
            const next = { ...prev, slides: prev.slides.map(s => s.id === id ? { ...s, image: src } : s) };
            if (JSON.stringify(next).length > max)
                throw new Error("The deck changed while the image was preparing. Make more room, then try again.");
            set(next, 0);
            toast.show("Compressed image saved with the deck.");
        });
    }
    const actions: MakerAction[] = [
        { label: "Export current slide SVG", icon: "download", disabled: !!busy || maker.loading || !slide, onClick: () => {
                if (slide)
                    downloadBlob(new Blob([slideSvg(slideScene(doc, slide), slide.title)], { type: "image/svg+xml;charset=utf-8" }), safeFileName(`${doc.title} ${index + 1}`, "svg"));
            } },
        { label: "Export PowerPoint", icon: "download", disabled: !!busy || maker.loading || !doc.slides.length, onClick: () => run("Preparing PowerPoint…", async () => {
                const blob = await slidesPptx(doc);
                if (alive.current)
                    downloadBlob(blob, safeFileName(doc.title, "pptx"));
            }) },
        { label: "Print or save PDF", icon: "page", disabled: !!busy || maker.loading || !doc.slides.length, onClick: () => run("Preparing print…", async () => {
                const document = await slidesPrintDocument(doc);
                if (alive.current)
                    await printDocument(document);
            }) },
        { label: "Export current slide PNG", icon: "image", disabled: !!busy || maker.loading || !slide, onClick: () => run("Preparing PNG…", async () => {
                if (slide) {
                    const blob = await slidePng(slideScene(doc, slide), Number(dpi));
                    if (alive.current)
                        downloadBlob(blob, safeFileName(`${doc.title} ${index + 1}`, "png"));
                }
            }) }
    ];
    const field = (key: "title" | "subtitle" | "body" | "notes", label: string, cap: number, multiline = true) => slide && <MakerField label={label} value={slide[key]} maxLength={cap} multiline={multiline} onChange={value => changeSlide({ [key]: value })}/>;
    if (isPublicView())
        return <MakerFrame name="Presentation" {...maker}>
    <div className="sld-body public-slides">
      {presenting && doc.slides.length ? <Presenter doc={doc} initial={0} onClose={closePresenter}/> : <>
        <div className="stu-toolbar"><span className="stu-meta">{doc.slides.length} {doc.slides.length === 1 ? "slide" : "slides"}</span>
          <Btn tone="primary" icon={SK.play} disabled={!doc.slides.length || maker.loading} onClick={() => setPresenting(true)}>Present</Btn></div>
        <div className="public-slide-cover">{doc.slides[0] ? <SlideView doc={doc} slide={doc.slides[0]}/> : <p className="mk-note">No slides yet.</p>}</div>
      </>}
    </div>
  </MakerFrame>;
    const mobileHeader = !!(widget?.compact ?? widget?.mobile) && !isPublicView();
    const slideTools = !presenting && !outline;
    const present = () => { maker.flush(); setPresenting(true); };
    const mobileActions: MakerAction[] = slideTools && canEdit ? [
        { label: "Undo", icon: "undo", disabled: !maker.canUndo, onClick: maker.undo },
        { label: "Redo", icon: "redo", disabled: !maker.canRedo, onClick: maker.redo },
        { label: "Add slide", icon: "plus", disabled: doc.slides.length >= 40, onClick: addSlide },
        { label: reordering ? "Done reordering" : "Reorder", disabled: doc.slides.length < 2, onClick: () => setReordering(v => !v) },
        { label: "Local_7a2ce91e019b", onClick: () => { maker.flush(); setOutline(true); } }
    ] : [];
    return <MakerFrame name="Presentation" {...maker} actions={actions} toast={toast} mobileActions={mobileActions} mobilePrimary={slideTools && <IconBtn icon={SK.play} label="Present" disabled={!doc.slides.length || maker.loading} onClick={present}/>}>
    <div className="sld-body">
      {presenting && doc.slides.length ? <Presenter doc={doc} initial={index} onClose={closePresenter}/> : <>
        {error && <Notice tone="error" onDismiss={() => setError("")}>{error}</Notice>}
        {busy && <Notice>{busy}</Notice>}
        {outline ? <OutlineDraft doc={doc} canEdit={canEdit} insert={insert} close={() => setOutline(false)}/> : <>
          {!mobileHeader && <div className="stu-toolbar" data-bar-glass="">
            <DesignToolbar history={maker}/>
            {canEdit && <><Btn icon={SK.plus} onClick={addSlide} disabled={doc.slides.length >= 40}>Add slide</Btn><IconBtn icon="M8 3v18M5 6l3-3 3 3M16 21V3M13 18l3 3 3-3" label={reordering ? "Done reordering" : "Reorder"} pressed={reordering} onClick={() => setReordering(v => !v)} disabled={doc.slides.length < 2}/>{null}</>}
            <span className="stu-meta">{doc.slides.length} {doc.slides.length === 1 ? "slide" : "slides"}</span><Btn tone="primary" icon={SK.play} disabled={!doc.slides.length || maker.loading} onClick={present}>Present</Btn>
          </div>}
          <div className="sld-workbench">
            <SlideList doc={doc} selected={slide?.id} canEdit={canEdit} reordering={canEdit && reordering} select={select} move={move} duplicate={duplicate} remove={remove}/>
            <div className="sld-editor" data-bar-scroll="full" onBlur={maker.flush}>
              {slide ? <>
                <div className="sld-current"><div className="sld-view-head"><h2>Slide {index + 1} <span>of {doc.slides.length}</span></h2><span>{layoutLabel(slide.layout)}</span></div>
                <DesignToolbar guides={guides} onGuides={() => setGuides(v => !v)} detail="Guides stay out of exports"/><MakerStage><SlideView doc={doc} slide={slide} edit={canEdit ? changeSlide : undefined} guides={guides}/></MakerStage>
                {slideScene(doc, slide).texts.some(t => t.reduced) && <p className="mk-note">Text is small. Shorten it or split it across slides.</p>}</div>
                {canEdit && <div className="sld-inspector">
                  <MakerGroup title="Slide">
                    <ChoiceTiles label="Layout" value={slide.layout} options={LAYOUTS.map(value => ({ value, label: layoutLabel(value) }))} onChange={layout => changeSlide({ layout })}/>
                    {slide.layout !== "blank" && field("title", "Title", 160)}
                    {slide.layout !== "blank" && field("subtitle", slide.layout === "quote" ? "Attribution" : slide.layout === "image" ? "Caption" : "Subtitle", 300)}
                    {(slide.layout === "two" || slide.layout === "quote") && field("body", slide.layout === "two" ? "Left column" : "Quote", 2400)}
                    {(slide.layout === "bullets" || slide.layout === "two") && <MakerField label={slide.layout === "two" ? "Right column bullets" : "Bullets"} value={slide.bullets.join("\n")} maxLength={3207} multiline hint="One bullet per line." onChange={text => changeSlide({ bullets: text.split("\n").slice(0, 8).map(s => s.slice(0, 400)) })}/>}
                  </MakerGroup>
                  {slide.layout === "image" && <MakerGroup title="My image">
                    <div className="sld-image-actions" onDragOver={e => {
                                if (e.dataTransfer.types.includes("Files"))
                                    e.preventDefault();
                            }} onDrop={e => {
                                if (!e.dataTransfer.files.length)
                                    return;
                                e.preventDefault();
                                if (e.dataTransfer.files.length > 1) {
                                    setError("Add one image at a time.");
                                    return;
                                }
                                void image(e.dataTransfer.files[0]);
                            }}>
                      <UploadRow label="Image" src={slide.image} disabled={!!busy} accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onFile={file => { void image(file); }} onRemove={() => changeSlide({ image: "" })}/>
                    </div>
                    <p className="mk-note">A compressed image saves and syncs with this deck.</p>
                  </MakerGroup>}
                  <MakerGroup title="Speaker notes">{field("notes", "Notes", 2000)}<p className="mk-note">Notes appear in PowerPoint and presenter view.</p></MakerGroup>
                </div>}
              </> : <div className="sld-empty"><Icon name="page"/><h2>Build your presentation</h2><p>{canEdit ? "Add a slide or draft an outline from your notes." : "This presentation has no slides."}</p></div>}
              {canEdit && <div className="sld-deck"><MakerGroup title="Deck">
                <MakerField label="Title" value={doc.title} maxLength={80} onChange={title => patch({ title })}/>
                <MakerChoice label="Theme" value={doc.theme} options={THEMES.map(value => ({ value, label: name(value) }))} onChange={theme => patch({ theme })}/>
                <MakerChoice label="Font pair" value={doc.font} options={SLIDE_FONTS.map(f => ({ value: f.value, label: f.label }))} onChange={font => patch({ font })}/>
                <MakerChoice label="Ratio" value={doc.ratio} options={[{ value: "16:9", label: "Widescreen · 16:9" }, { value: "4:3", label: "Standard · 4:3" }]} onChange={ratio => patch({ ratio })}/>
                <MakerChoice label="PNG resolution" value={dpi} options={[{ value: "150", label: "150 pixels per inch" }, { value: "300", label: "300 pixels per inch" }]} onChange={setDpi}/>
                <p className="mk-note">PNG: {Math.round((doc.ratio === "16:9" ? 1280 : 960) * Number(dpi) / 96)} × {Math.round(720 * Number(dpi) / 96)} px. PDF, SVG and PowerPoint preserve vector text. Export from Presentation options.</p>
              </MakerGroup></div>}
            </div>
          </div>
        </>}
      </>}

    </div>
  </MakerFrame>;
}
