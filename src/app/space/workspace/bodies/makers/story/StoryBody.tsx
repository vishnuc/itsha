"use client";
import { useEditorDoc } from "../writer/use-editor-doc.ts";
import { keepKeyboard } from "../../../phone-viewport.ts";
import { EditorialField as MakerField } from "../writer/EditorialField.tsx";
import { EditorVersions } from "../writer/EditorVersions.tsx";
import { useStreamingText } from "../../../../../../local/adapters/unit_b80e4be91afce082.ts";
import { StudioRows } from "../writer/StudioRows.tsx";
import { useMemo, useState } from "react";
import { isPublicView } from "../../../public/public-mode.ts";
import { MakerChoice, MakerFrame, MakerGroup, downloadBlob, printDocument, safeFileName, type MakerAction } from "../kit.tsx";
import { useToast } from "../../others/ui.tsx";
import { Btn, IconBtn, SK } from "../../studio/Studio.tsx";
import { local_35d18ee9cee4 } from "../../../../../../local/adapters/unit_21e543bde93b6865.ts";
import { Review, WritingArea, WritingButton, WritingPreview, copyWriting, wordCount, writingDocument } from "../writer/shared.tsx";
import { readStory, type StoryCharacter, type StoryDoc } from "./model.ts";
import "./story.css";
import { storyText } from "./document.ts";
export default function StoryBody() {
    const toast = useToast(), maker = useEditorDoc(readStory, toast.show), { doc, set, canEdit } = maker, local_32e83e92d45d = local_35d18ee9cee4();
    const [selected, setSelected] = useState(""), [help, setHelp] = useState<"ideas" | "continue">("ideas"), [direction, setDirection] = useState("");
    const [suggestion, setSuggestion] = useState<{
        kind: typeof help;
        text: string;
        chapterId: string;
        base: string;
    } | null>(null);
    const chapter = doc.chapters.find(c => c.id === selected) ?? doc.chapters[0], chapterIndex = doc.chapters.findIndex(c => c.id === chapter?.id);
    const streaming = useStreamingText(local_32e83e92d45d.busy);
    const patch = (next: Partial<StoryDoc>) => set(prev => ({ ...prev, ...next }));
    const chapterText = storyText(doc);
    const document = useMemo(() => writingDocument(doc.title, chapterText), [doc.title, chapterText]);
    const count = useMemo(() => doc.chapters.reduce((n, c) => n + wordCount(c.text), 0), [doc.chapters]);
    const actions: MakerAction[] = [
        { label: "Copy story", disabled: maker.loading || !chapterText.trim(), onClick: async () => { await copyWriting(chapterText); toast.show("Copied."); } },
        { label: "Export Markdown", disabled: maker.loading, onClick: () => downloadBlob(new Blob([`# ${doc.title}\n\n${chapterText}\n`], { type: "text/markdown;charset=utf-8" }), safeFileName(doc.title, "md")) },
        { label: "Print or save PDF", disabled: maker.loading, onClick: () => printDocument(document) }
    ];
    function addChapter() {
        if (!canEdit || local_32e83e92d45d.busy || doc.chapters.length >= 100)
            return;
        const id = crypto.randomUUID();
        set(prev => ({ ...prev, chapters: [...prev.chapters, { id, title: `Chapter ${prev.chapters.length + 1}`, text: "" }] }), 0);
        setSelected(id);
    }
    function removeChapter() {
        if (!canEdit || local_32e83e92d45d.busy || !chapter)
            return;
        const before = doc;
        set(prev => ({ ...prev, chapters: prev.chapters.filter(c => c.id !== chapter.id) }), 0);
        setSelected("");
        toast.show("Chapter removed.", maker.undo(before));
    }
    function moveChapter(delta: number) {
        const target = chapterIndex + delta;
        if (!canEdit || local_32e83e92d45d.busy || !chapter || chapterIndex < 0 || target < 0 || target >= doc.chapters.length)
            return;
        const chapters = [...doc.chapters];
        [chapters[chapterIndex], chapters[target]] = [chapters[target], chapters[chapterIndex]];
        patch({ chapters });
        setSelected(chapter.id);
    }
    function insert() {
        if (!canEdit || !suggestion || local_32e83e92d45d.busy)
            return;
        const before = doc;
        let next: StoryDoc;
        if (suggestion.kind === "ideas") {
            const notes = [doc.notes, suggestion.text].filter(Boolean).join("\n\n");
            if (notes.length > 12000) {
                toast.show("These ideas would exceed the notes limit. Copy them or shorten your notes first.");
                return;
            }
            next = { ...doc, notes };
        }
        else {
            const target = doc.chapters.find(c => c.id === suggestion.chapterId);
            if (!target || target.text !== suggestion.base) {
                toast.show("The chapter changed. Copy the continuation or generate it again.");
                return;
            }
            const text = [target.text, suggestion.text].filter(Boolean).join("\n\n");
            if (text.length > 98000) {
                toast.show("This continuation would exceed the chapter limit. Copy it to keep the full text.");
                return;
            }
            next = { ...doc, chapters: doc.chapters.map(c => c.id === target.id ? { ...c, text } : c) };
            setSelected(target.id);
        }
        if (JSON.stringify(next).length > 100000) {
            toast.show("This story is too large to save with the suggestion. Copy it or shorten your story first.");
            return;
        }
        if (!set(next, 0)) {
            toast.show("The suggestion is kept here. Check the save status.");
            return;
        }
        setSuggestion(null);
        streaming.clear();
        toast.show(suggestion.kind === "ideas" ? "Ideas added to notes." : "Continuation inserted.", maker.undo(before));
    }
    const ideaCharacters = doc.characters.map(c => [c.name.trim(), c.note.trim().replace(/\s+/g, " ")].filter(Boolean).join(": ")).filter(Boolean).join("\n").slice(0, 4000).trim();
    const ideaChapters = doc.chapters.map(c => c.title.trim()).filter(Boolean).join("\n").slice(0, 2000).trim();
    const ideaInput = { premise: doc.premise, genre: doc.genre, count: 5, ...(ideaCharacters ? { characters: ideaCharacters } : {}), ...(ideaChapters ? { chapters: ideaChapters } : {}) };
    const plainIdeas = (text: string) => text.replace(/^\s{0,3}#{1,6}\s+/gm, "").replace(/\*\*([^*\n]+)\*\*/g, "$1").replace(/__([^_\n]+)__/g, "$1").replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,:;!?]|$)/gm, "$1$2").replace(/^(\s*)[*+]\s+/gm, "$1- ");
    const receive = (text: string) => {
        if (help === "ideas")
            text = plainIdeas(text);
        setSuggestion({ kind: help, text, chapterId: chapter?.id ?? "", base: chapter?.text ?? "" });
        streaming.clear();
    };
    if (isPublicView())
        return <MakerFrame name="Story workshop" {...maker}><article className="public-maker-reading">
    <h2>{doc.title}</h2>{doc.chapters.length ? doc.chapters.map(chapter => <WritingPreview key={chapter.id} title={chapter.title || "Untitled chapter"} text={chapter.text}/>) : <p className="mk-note">No chapters yet.</p>}
  </article></MakerFrame>;
    const chapterRoom = chapter ? Math.max(chapter.text.length, Math.min(98000, chapter.text.length + 100000 - JSON.stringify(doc).length)) : 98000;
    return <MakerFrame name="Story workshop" {...maker} actions={actions} toast={toast}>
    <div className="b09-work" data-bar-scroll="full"><div className="b09-inner">
      {!canEdit ? <><h2>{doc.title}</h2>{doc.chapters.map(c => <section className="b09-story-chapter" key={c.id}><WritingPreview title={c.title || "Untitled chapter"} text={c.text}/></section>)}
        <details className="b09-options"><summary>Characters and planning</summary><WritingPreview title="Premise" text={doc.premise}/>{doc.characters.map(c => <WritingPreview key={c.id} title={c.name || "Unnamed character"} text={c.note}/>)}<WritingPreview title="Planning notes" text={doc.notes}/></details></> : <>
        <MakerGroup title="Your story"><MakerField disabled={local_32e83e92d45d.busy} label="Title" value={doc.title} maxLength={80} onChange={title => patch({ title })}/></MakerGroup>
        <p className="b09-count">{doc.chapters.length} {doc.chapters.length === 1 ? "chapter" : "chapters"} · {count.toLocaleString()} words</p>
        <fieldset><MakerGroup title="Chapters">
          {!!chapter && <MakerChoice disabled={local_32e83e92d45d.busy} label="Editing" value={chapter.id} options={doc.chapters.map((c, i) => ({ value: c.id, label: `${i + 1}. ${c.title || "Untitled chapter"}` }))} onChange={id => { setSelected(id); }}/>}
          {!chapter && <p className="stu-note">No chapters yet.</p>}
          <div className="b09-story-order"><Btn {...keepKeyboard} icon={SK.plus} onClick={addChapter} disabled={local_32e83e92d45d.busy || doc.chapters.length >= 100}>Add chapter</Btn>
            {chapter && <div className="wrs-actions"><IconBtn {...keepKeyboard} icon={SK.up} label="Move up" disabled={local_32e83e92d45d.busy || chapterIndex <= 0} onClick={() => moveChapter(-1)}/><IconBtn {...keepKeyboard} icon={SK.down} label="Move down" disabled={local_32e83e92d45d.busy || chapterIndex >= doc.chapters.length - 1} onClick={() => moveChapter(1)}/><IconBtn {...keepKeyboard} disabled={local_32e83e92d45d.busy} icon={SK.trash} label="Remove" onClick={removeChapter}/></div>}
          </div>
          {chapter && <MakerField disabled={local_32e83e92d45d.busy} label="Chapter title" value={chapter.title} maxLength={160} onChange={title => set(prev => ({ ...prev, chapters: prev.chapters.map(c => c.id === chapter.id ? { ...c, title } : c) }))}/>}
        </MakerGroup></fieldset>
        {chapter ? <WritingArea label={chapter.title || "Chapter text"} value={chapter.text} maxLength={chapterRoom} readOnly={local_32e83e92d45d.busy} onChange={text => set(prev => ({ ...prev, chapters: prev.chapters.map(c => c.id === chapter.id ? { ...c, text } : c) }))} placeholder="Local_c5ccbe581502"/>
                : null}
        <details className="b09-options"><summary>Characters and planning</summary><fieldset>
          <MakerGroup title="Story brief"><MakerField disabled={local_32e83e92d45d.busy} label="Genre" value={doc.genre} maxLength={120} onChange={genre => patch({ genre })} placeholder="e.g. Mystery"/>
            <MakerField disabled={local_32e83e92d45d.busy} label="Premise" multiline value={doc.premise} maxLength={2000} onChange={premise => patch({ premise })} placeholder="Who is your story about, and what changes their world?"/></MakerGroup>
          <MakerGroup title="Characters"><StudioRows<StoryCharacter> disabled={local_32e83e92d45d.busy} label="Character" items={doc.characters} max={50} itemKey={c => c.id} create={() => ({ id: crypto.randomUUID(), name: "", note: "" })} onChange={characters => {
                const before = doc;
                patch({ characters });
                if (characters.length < doc.characters.length)
                    toast.show("Character removed.", maker.undo(before));
            }} renderItem={(character, _i, change) => <>
            <MakerField disabled={local_32e83e92d45d.busy} label="Name" value={character.name} maxLength={120} onChange={name => change({ ...character, name })}/><MakerField disabled={local_32e83e92d45d.busy} label="Notes" multiline value={character.note} maxLength={2000} onChange={note => change({ ...character, note })}/>
          </>}/></MakerGroup>
          <MakerGroup title="Planning notes"><MakerField disabled={local_32e83e92d45d.busy} label="Notes" multiline value={doc.notes} maxLength={12000} onChange={notes => patch({ notes })}/></MakerGroup>
          <p className="b09-hint">Planning is shared with this app and stays out of exports.</p>
        </fieldset></details>
        {null}
        {suggestion && !local_32e83e92d45d.busy && <Review title={suggestion.kind === "ideas" ? "Review story ideas" : "Review continuation"} actions={<>
          <WritingButton primary disabled={!suggestion.text.trim()} onClick={insert}>{suggestion.kind === "ideas" ? "Insert in notes" : "Insert in chapter"}</WritingButton>
          <WritingButton onClick={() => void copyWriting(suggestion.text).then(() => toast.show("Copied."), e => toast.show(e.message))}>Copy</WritingButton><WritingButton onClick={() => setSuggestion(null)}>Discard</WritingButton>
        </>}><WritingArea label={suggestion.kind === "ideas" ? "Suggested ideas" : "Suggested continuation"} value={suggestion.text} maxLength={suggestion.kind === "ideas" ? 12000 : 98000} onChange={text => setSuggestion(prev => prev ? { ...prev, text } : null)}/></Review>}
        {help === "ideas" ? null : null}
        {help === "continue" && chapter && null}
        {local_32e83e92d45d.busy && streaming.text && <Review title="Generating suggestion" actions={null}><div className="b09-verbatim">{streaming.text}</div></Review>}
        <EditorVersions doc={doc} read={readStory} set={set} limit={100000} notify={toast.show} disabled={local_32e83e92d45d.busy}/>
        {null}
      </>}
    </div></div>
  </MakerFrame>;
}
