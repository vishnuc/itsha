"use client";
import { DocumentRows as RepeatRows } from "../docs-kit/Rows.tsx";
import { DocumentPreview as PaperPreview } from "../docs-kit/Preview.tsx";
import { useTypeset } from "../docs-kit/use-typeset.ts";
import { useMemo, useState } from "react";
import { keepKeyboard } from "../../../phone-viewport.ts";
import { DateField, MakerChoice, MakerField, MakerFrame, MakerGroup, NumberField, printDocument, useMakerDoc, type MakerAction } from "../kit.tsx";
import { Icon, Row, useToast } from "../../others/ui.tsx";
import { PEOPLE_MAX, SOURCE_FIELDS, SOURCE_TYPES, STYLES, sourceChecks, duplicateSourceIds, completeSource, emptySource, readCitations, type CitationDoc, type Contributor, type Source } from "./model.ts";
import { doiUrl, formatCitations } from "./formatters.ts";
import { citationClipboardParagraph, citationsClipboardHtml, citationsDocument, citationsPlainText } from "./document.ts";
import { copyReference } from "./clipboard.ts";
import { isPublicView } from "../../../public/public-mode.ts";
import "./citations.css";
import { ButtonRow } from "../../studio/Studio.tsx";
const MONTHS = [{ value: "", label: "Not specified" }, ...["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map((label, i) => ({ value: String(i + 1).padStart(2, "0"), label }))];
const blankPerson = (): Contributor => ({ id: crypto.randomUUID(), kind: "person", given: "", family: "", organisation: "" });
export default function CitationsBody({ wkey }: {
    wkey: string;
}) {
    void wkey;
    const maker = useMakerDoc(readCitations), { doc, set, canEdit } = maker, toast = useToast();
    const [selectedId, setSelectedId] = useState(""), [preview, setPreview] = useState<"list" | "pages">("list");
    const stored = doc.sources.find(s => s.id === selectedId) ?? doc.sources[0], source = stored ? completeSource(stored) : null;
    const typeset = useTypeset(doc), entries = useMemo(() => formatCitations(doc), [doc]), document = useMemo(() => citationsDocument(typeset), [typeset]);
    const duplicates = duplicateSourceIds(doc.sources), checks = source ? sourceChecks(source) : [];
    const patch = (next: Partial<CitationDoc>, wait = 600) => set(prev => ({ ...prev, ...next }), wait);
    const update = (next: Partial<Source>, wait = 600) => source ? set(prev => ({ ...prev, sources: prev.sources.map(s => s.id === source.id ? { ...completeSource(s), ...next } : s) }), wait) : false;
    const copy = async (html: string, plain: string, rich: boolean) => {
        try {
            const mode = await copyReference(html, plain, rich);
            toast.show(rich && mode === "plain" ? "Rich text is unavailable. Plain text copied." : mode === "rich" ? "Copied with formatting." : "Plain text copied.");
        }
        catch {
            toast.show("Copy is unavailable. Use Print or save PDF to keep the references.");
        }
    };
    const peopleEditor = (label: "Author" | "Editor", key: "authors" | "editors") => source && <MakerGroup title={`${label}s`}>
    <RepeatRows<Contributor> key={`${source.id}-${key}`} label={label} items={source[key]} max={PEOPLE_MAX} itemKey={p => p.id} create={blankPerson} onChange={next => {
            const before = source[key], structural = next.length !== before.length || before.some((p, i) => p.id !== next[i]?.id);
            update({ [key]: next }, structural ? 0 : 600);
        }} renderItem={(p, _index, change) => <>
      <MakerChoice label="Name type" value={p.kind} options={[{ value: "person", label: "Person" }, { value: "organisation", label: "Organization" }]} onChange={kind => change({ ...p, kind })}/>
      {p.kind === "organisation" ? <MakerField label="Organization" value={p.organisation} maxLength={140} onChange={organisation => change({ ...p, organisation })}/> : <><MakerField label="Given names" value={p.given} maxLength={70} onChange={given => change({ ...p, given })}/><MakerField label="Family name" value={p.family} maxLength={80} onChange={family => change({ ...p, family })}/></>}
    </>}/><p className="mk-note">Keep names in source order.</p>
  </MakerGroup>;
    const actions: MakerAction[] = [
        { label: "Export Word", icon: "download", disabled: maker.loading, onClick: async () => { const { exportWord } = await import("../docs-kit/word.ts"); await exportWord(citationsDocument(doc)); } },
        { label: "Print or save PDF", icon: "page", disabled: maker.loading, onClick: async () => {
                try {
                    await printDocument(citationsDocument(doc));
                }
                catch (e) {
                    toast.show(e instanceof Error ? e.message : "Printing could not open.");
                }
            } },
        { label: "Copy list with formatting", icon: "text", disabled: maker.loading || !entries.length, onClick: () => copy(citationsClipboardHtml(doc), citationsPlainText(doc), true) },
        { label: "Copy list as plain text", icon: "text", disabled: maker.loading || !entries.length, onClick: () => copy("", citationsPlainText(doc), false) },
        ...(canEdit ? [{ label: "Clear", icon: "clear", danger: true, onClick: () => { const before = doc; set(readCitations(null), 0); setSelectedId(""); toast.show("Citations cleared.", () => { set(before, 0); }); } }] : [])
    ];
    const fields = source ? SOURCE_FIELDS[source.type] : [];
    const textField = (key: "container" | "edition" | "volume" | "issue" | "pages" | "publisher" | "place" | "reportNumber", label: string, cap: number, hint?: string) => source && fields.includes(key) ? <MakerField key={key} label={label} value={source[key]} maxLength={cap} hint={hint} onChange={value => update({ [key]: value })}/> : null;
    const STYLE_SHORT: Record<string, string> = { mla9: "MLA 9", apa7: "APA 7", "chicago-ad": "Chicago AD", "chicago-nb": "Chicago NB", harvard: "Harvard" };
    const editor = <div className="ct-editor">
    <MakerGroup title="Bibliography">
      <MakerField label="Document name" value={doc.name} maxLength={120} placeholder="e.g. History essay" onChange={name => patch({ name })}/>
      <div className="ct-style-row">
        <span className="ct-style-label">Citation style</span>
        <div className="ct-style-pills" role="radiogroup" aria-label="Citation style">
          {STYLES.map(s => (<button key={s.value} type="button" role="radio" className="ct-style-pill" aria-checked={doc.style === s.value} {...keepKeyboard} onClick={() => patch({ style: s.value }, 0)}>
              {STYLE_SHORT[s.value] ?? s.label}
            </button>))}
        </div>
      </div>
      <MakerChoice label="Page size" value={doc.page} options={[{ value: "a4", label: "A4" }, { value: "letter", label: "US Letter" }]} onChange={page => patch({ page }, 0)}/>
    </MakerGroup>
    <p className="mk-note">Enter source metadata as published. Title capitalization is kept as typed; review the result against your required style.</p>
    <MakerGroup title="Sources">{source ? <MakerChoice label="Edit source" value={source.id} options={doc.sources.map((s, i) => ({ value: s.id, label: `${i + 1}. ${s.title.trim() || "Untitled source"}` }))} onChange={id => { maker.flush(); setSelectedId(id); }}/> : <p className="mk-note">No sources yet.</p>}<div className="ct-add"><button type="button" className="mk-secondary" disabled={doc.sources.length >= 80 || maker.tooBig} onClick={() => { const next = emptySource(crypto.randomUUID()); set(prev => ({ ...prev, sources: [...prev.sources, next] }), 0); setSelectedId(next.id); }}><Icon name="plus"/>Add source</button></div>{maker.tooBig && <p className="mk-note">Shorten this draft to save it.</p>}</MakerGroup>
    {source && <>
      <MakerGroup title="Source details">{(checks.length > 0 || source && duplicates.has(source.id)) && <div className="ct-checks" role="status">{checks.map(check => <p key={check}>{check}</p>)}{source && duplicates.has(source.id) && <p>Possible duplicate source. Review both entries before removing one.</p>}</div>}<MakerChoice label="Type" value={source.type} options={SOURCE_TYPES} onChange={type => update({ type }, 0)}/><MakerField label="Title" multiline value={source.title} maxLength={260} onChange={title => update({ title })}/>
        {textField("container", source.type === "chapter" ? "Book title" : source.type === "journal" ? "Journal" : source.type === "newspaper" ? "Publication" : "Website or platform", 180)}
        {textField("edition", "Edition", 40, "e.g. 2nd")}{textField("volume", "Volume", 30)}{textField("issue", "Issue", 30)}{textField("pages", "Page range", 60)}{textField("publisher", "Publisher", 140)}
        {(doc.style === "chicago-ad" || doc.style === "chicago-nb" || doc.style === "harvard") && textField("place", "Place of publication", 100)}{textField("reportNumber", "Report number", 70)}
      </MakerGroup>
      {peopleEditor("Author", "authors")}{["chapter", "book", "report"].includes(source.type) && peopleEditor("Editor", "editors")}
      <MakerGroup title="Publication date"><NumberField label="Year" value={source.published.year} maxLength={4} decimals={0} placeholder="YYYY" onChange={year => update({ published: { ...source.published, year } })}/><MakerChoice label="Month" value={source.published.month} options={MONTHS} onChange={month => update({ published: { ...source.published, month } }, 0)}/>{source.published.month && <NumberField label="Day" value={source.published.day} maxLength={2} decimals={0} onChange={day => update({ published: { ...source.published, day } })}/>}<p className="mk-note">Leave an unknown year empty. MLA omits it; other styles use n.d.</p></MakerGroup>
      <MakerGroup title="Online access"><MakerField label="URL" type="url" value={source.url} maxLength={700} placeholder="https://" onChange={url => update({ url })}/><MakerField label="DOI" value={source.doi} maxLength={240} placeholder="e.g. 10.1234/example" hint={source.doi && !doiUrl(source.doi) ? "Enter a DOI starting with 10. or a complete doi.org link. An incomplete DOI is left out of the reference." : "A valid DOI is shown as an https://doi.org/ link and takes priority over the URL."} onChange={doi => update({ doi })}/>
        {(doc.style === "mla9" || doc.style === "harvard" || (doc.style === "chicago-ad" || doc.style === "chicago-nb") && !source.published.year) && <DateField label="Date accessed" value={source.accessed} onChange={accessed => update({ accessed })}/>}
      </MakerGroup>
      <MakerGroup title={doc.style === "chicago-nb" ? "Short note" : "In-text citation"}><MakerField label="Cited page" value={source.locator} maxLength={40} hint="Optional page or range used in the citation; separate from the reference’s page range." onChange={locator => update({ locator })}/><p className="mk-note">{entries.find(e => e.id === source.id)?.inText}</p>{doc.style === "chicago-nb" && <p className="mk-note">Insert the short note in a numbered footnote or endnote. The list contains bibliography entries.</p>}</MakerGroup>
      <MakerGroup title="Manage source"><Row label="Remove source" icon="trash" danger onClick={() => {
                const removed = stored!, index = doc.sources.findIndex(s => s.id === removed.id);
                set(prev => ({ ...prev, sources: prev.sources.filter(s => s.id !== removed.id) }), 0);
                toast.show("Source removed.", () => {
                    set(prev => {
                        const sources = [...prev.sources];
                        if (!sources.some(s => s.id === removed.id))
                            sources.splice(Math.min(index, sources.length), 0, removed);
                        return { ...prev, sources };
                    }, 0);
                    setSelectedId(removed.id);
                });
            }}/></MakerGroup>
    </>}
  </div>;
    const referencePreview = <div className="ct-preview"><MakerGroup title="Preview"><MakerChoice label="View" value={preview} options={[{ value: "list", label: "Reference list" }, { value: "pages", label: "Print pages" }]} onChange={setPreview}/>{!canEdit && <MakerChoice label="Source style" value={doc.style} options={STYLES} disabled onChange={() => { }}/>}</MakerGroup>
    {preview === "pages" ? <PaperPreview {...document}/> : <><div className="ct-preview-head"><h2 className="ct-heading">{doc.title}</h2><span className="ct-style-badge">{STYLE_SHORT[doc.style] ?? doc.style}</span></div>{!entries.length && <div className="ct-empty-card"><span className="ct-empty-ic"><Icon name="page"/></span><strong>Your bibliography appears here</strong><p>Add your first book, article, or website on the left to generate formatted references and in-text citations.</p></div>}{entries.map(entry => <article key={entry.id} className="ct-entry">
      <div className="ct-formatted" dangerouslySetInnerHTML={{ __html: entry.html }}/>
      <ButtonRow className="ct-copy-actions"><button type="button" className="mk-secondary" onClick={() => { void copy(citationClipboardParagraph(doc, entry.html), entry.plain, true); }}>Copy with formatting</button><button type="button" className="mk-secondary" onClick={() => { void copy("", entry.plain, false); }}>Copy plain text</button></ButtonRow>
      <div className="ct-intext"><div><span>{entry.inTextLabel}</span><p>{entry.inText}</p></div><button type="button" className="mk-secondary" aria-label={`Copy ${entry.inTextLabel.toLowerCase()}: ${entry.inText}`} onClick={() => { void copy("", entry.inText, false); }}><Icon name="text"/><span>Copy</span></button></div>
    </article>)}</>}
    <p className="mk-note">{doc.sources.length} {doc.sources.length === 1 ? "source" : "sources"} · {Math.max(0, maker.left).toLocaleString()} characters left.</p>
  </div>;
    if (isPublicView())
        return <MakerFrame name="Citations" {...maker}><article className="public-maker-reading ct-preview">
    <h2 className="ct-heading">{doc.title}</h2>
    {entries.length ? entries.map(entry => <div key={entry.id} className="ct-entry ct-formatted" dangerouslySetInnerHTML={{ __html: entry.html }}/>) : <p className="mk-note">No sources yet.</p>}
  </article></MakerFrame>;
    return <MakerFrame name="Citations" {...maker} editor={editor} preview={referencePreview} actions={actions} toast={toast}/>;
}
