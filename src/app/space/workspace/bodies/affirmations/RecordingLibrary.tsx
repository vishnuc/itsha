"use client";
import { memo } from "react";
import type { Page } from "../../items.ts";
import { keepKeyboard } from "../../phone-viewport.ts";
import { WIcon } from "../../WIcon.tsx";
import { clock } from "../../../../../local/adapters/unit_6dcd04af9482eeee.ts";
import { RowMenu } from "../RowMenu.tsx";
const PLAY = "M9 5l10 7-10 7z", PAUSE = "M8 5v14M16 5v14";
type Actions = {
    current: {
        play: (page: Page) => Promise<void>;
        download: (page: Page) => Promise<void>;
        saveName: (page: Page, name: string) => Promise<void>;
        remove: (page: Page) => Promise<boolean>;
    };
};
const titleOf = (page: Page) => page.text.split("\n")[0].trim() || "My affirmation";
const RecordingRow = memo(function RecordingRow({ page, selected, playing, loading, ownAudio, canEdit, busy, actions }: {
    page: Page;
    selected: boolean;
    playing: boolean;
    loading: boolean;
    ownAudio: boolean;
    canEdit: boolean;
    busy: boolean;
    actions: Actions;
}) {
    const name = titleOf(page);
    return <div className={`va-row${selected ? " is-selected" : ""}`}>
    <button type="button" className="va-row-play" aria-label={playing ? "Pause affirmations" : `Play from ${name}`} aria-pressed={playing} onClick={() => void actions.current.play(page)} disabled={loading || !ownAudio} {...keepKeyboard}><WIcon d={playing ? PAUSE : PLAY}/></button>
    <button type="button" className="va-row-name" disabled={loading || !ownAudio} onClick={() => void actions.current.play(page)} {...keepKeyboard}>
      <b>{name}</b><small>{clock((page.audio?.ms ?? 0) / 1000)}</small>
    </button>
    <button type="button" className="va-download" disabled={!ownAudio} aria-label={`Download ${name}`} title="Download audio" onClick={() => void actions.current.download(page)} {...keepKeyboard}>
      <WIcon d="M12 3v12M7 10l5 5 5-5M4 16v5h16v-5"/>
    </button>
    {canEdit && <RowMenu name={name} disabled={busy} className="va-more" rename={{ heading: "Rename affirmation", field: "Affirmation name", max: 80, onSave: value => actions.current.saveName(page, value) }} remove={{ label: `Delete ${name}`, description: "This removes the affirmation and its recording from your library. You can undo the removal here.", onConfirm: () => actions.current.remove(page) }}/>}
  </div>;
});
export const RecordingLibrary = memo(function RecordingLibrary({ pages, selectedId, playId, playing, loading, ownAudio, canEdit, busy, actions }: {
    pages: Page[];
    selectedId: string | null;
    playId: string | null;
    playing: boolean;
    loading: boolean;
    ownAudio: boolean;
    canEdit: boolean;
    busy: boolean;
    actions: Actions;
}) {
    if (!pages.length)
        return null;
    return <section className="va-library" aria-label="Your affirmations"><div className="va-section"><strong>Your affirmations</strong><span>{pages.length}</span></div>
    {pages.map(page => <RecordingRow key={page.id} page={page} selected={selectedId === page.id} playing={playId === page.id && playing} loading={loading} ownAudio={ownAudio} canEdit={canEdit} busy={busy} actions={actions}/>)}
  </section>;
});
