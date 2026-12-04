"use client";
import { useMemo, useState } from "react";
import type { SlideOutline } from "../../../../../../local/adapters/unit_ddee2b2071a36c20.ts";
import { MakerChoice, MakerField } from "../kit.tsx";
import { ButtonRow, Btn } from "../../studio/Studio.tsx";
import { InspectorGroup as MakerGroup } from "../layout-kit/controls.tsx";
import { local_35d18ee9cee4 } from "../../../../../../local/adapters/unit_21e543bde93b6865.ts";
import { readSlides, type Slide, type SlidesDoc } from "./model.ts";
import SlideView from "./SlideView.tsx";
export default function OutlineDraft({ doc, canEdit, insert, close }: {
    doc: SlidesDoc;
    canEdit: boolean;
    insert: (slides: Slide[]) => boolean;
    close: () => void;
}) {
    const local_32e83e92d45d = local_35d18ee9cee4(), [topic, setTopic] = useState(""), [notes, setNotes] = useState(""), [count, setCount] = useState("6"), [result, setResult] = useState<SlideOutline | null>(null);
    const draft = useMemo(() => result ? readSlides({ slides: result.slides.map(s => ({ ...s, layout: "bullets" })) }).slides : [], [result]);
    return <div className="sld-outline" data-bar-scroll="full">
    <div className="sld-view-head"><h2>Draft slides</h2><Btn onClick={close}>Back</Btn></div>
    {!result ? <>
      <MakerGroup title="Topic or notes">
        <MakerField label="Topic" value={topic} onChange={setTopic} maxLength={2000} multiline disabled={local_32e83e92d45d.busy || !canEdit} placeholder="What would you like to present?"/>
        <MakerField label="My notes" value={notes} onChange={setNotes} maxLength={8000} multiline disabled={local_32e83e92d45d.busy || !canEdit} placeholder="Add your facts, audience and talking points"/>
        <MakerChoice label="Slides" value={count} options={Array.from({ length: 20 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))} onChange={setCount} disabled={local_32e83e92d45d.busy || !canEdit}/>
      </MakerGroup>
      {null}
      {null}
    </> : <>
      <p className="mk-note">Review all {draft.length} slides before inserting.</p>
      <ButtonRow grouped className="sld-draft-actions"><Btn tone="primary" disabled={!canEdit || !draft.length || doc.slides.length + draft.length > 40} onClick={() => {
                if (insert(draft))
                    close();
            }}>Insert as new slides</Btn><Btn onClick={() => setResult(null)}>Revise request</Btn></ButtonRow>
      {doc.slides.length + draft.length > 40 && <p className="sld-error" role="alert">This outline exceeds the 40-slide limit. Request fewer slides or remove slides from your deck.</p>}
      <div className="sld-draft-list">{draft.map((s, i) => <section key={s.id}><h3>Slide {i + 1}</h3><SlideView doc={doc} slide={s}/>{s.notes && <p className="sld-draft-notes">{s.notes}</p>}</section>)}</div>
    </>}
    {null}
  </div>;
}
