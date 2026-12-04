"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { focusOnOpen, keepKeyboard } from "../phone-viewport.ts";
import { currentNamespace } from "../persist.ts";
import { useLocalDraft } from "../draft-store.ts";
import { useWidget } from "../widget-context.tsx";
import { useUniversalInput, type InputImage, type InputOutcome, type InputTarget } from "../universal-input.tsx";
import { local_5770892d0936 } from "../../../../local/adapters/unit_4a3c28735a7c7240.ts";
import { useOnline } from "../tool-alert.tsx";
import { WIcon } from "../WIcon.tsx";
import { CHROME } from "../icons.ts";
import { PanelMaximise } from "../PanelMaximise.tsx";
import { BodyShareTag } from "../../../../local/adapters/unit_befc00792236243c.ts";
import { PanelTitleMore, PanelTitleRename, usePanelTitle } from "./PanelRename.tsx";
import { local_d7f218a16987 } from "../../../../local/adapters/unit_1e9fb32da62d9976.ts";
import { useVoiceChoice } from "../../../../local/adapters/unit_e0f30b86616840db.ts";
import { Btn, IconBtn, Notice, Progress, SK } from "./studio/Studio.tsx";
import { ToolComposer, ToolComposerOptions } from "./ToolComposer.tsx";
import "../../../../local/adapters/unit_87b3236be5ca2bcd.css";
import "./universal-input.css";
const stringDraft = (value: unknown) => typeof value === "string" ? value : null;
const exclusions = (value: unknown) => Array.isArray(value) && value.every(x => typeof x === "string") ? value as string[] : null;
type Draft = {
    text: string;
    image: InputImage | null;
};
type Retry = Draft & {
    ids: string[];
    imageRequired: boolean;
};
type Undo = Draft & {
    afterText: string;
    afterImage: InputImage | null;
    sent?: boolean;
};
type Delivery = {
    text: string;
    imageRequired: boolean;
    results: InputOutcome[];
};
function savedDelivery(value: unknown): Delivery | null {
    if (!value || typeof value !== "object")
        return null;
    const row = value as Partial<Delivery>;
    if (typeof row.text !== "string" || typeof row.imageRequired !== "boolean" || !Array.isArray(row.results))
        return null;
    if (!row.results.every(r => r && typeof r.tid === "string" && typeof r.name === "string" && typeof r.ok === "boolean"
        && (r.reason === undefined || typeof r.reason === "string")
        && [r.queued, r.drafted, r.notStarted, r.mayHaveSent].every(flag => flag === undefined || typeof flag === "boolean")))
        return null;
    return row as Delivery;
}
function suggestedRoute(text: string, targets: InputTarget[]) {
    const value = text.trim().slice(0, 500);
    let kinds: string[] = [], label = "";
    if (/^(remind me\b|reminder\s*:)/i.test(value)) {
        kinds = ["reminders"];
        label = "Reminder";
    }
    else if (/^(buy\s|shopping list\s*:|groceries\s*:)/i.test(value)) {
        kinds = ["grocery"];
        label = "Shopping";
    }
    else if (/^(to-?do\s*:|task\s*:)/i.test(value)) {
        kinds = ["todo"];
        label = "To-do";
    }
    else if (/^(note to self\b|note\s*:|remember that\b)/i.test(value)) {
        kinds = ["notes", "texts"];
        label = "Note";
    }
    else if (/^https?:\/\/\S+$/i.test(value)) {
        try {
            const url = new URL(value);
            const youtube = /(^|\.)(youtube\.com|youtu\.be)$/i.test(url.hostname);
            kinds = youtube ? ["youtubes", "embed"] : ["embed"];
            label = "Link";
        }
        catch { }
    }
    const matches = targets.filter(t => kinds.includes(t.wkey?.split(":")[0] ?? "") && t.receiver?.text && !t.receiver.unavailable);
    return matches.length ? { label, targets: matches } : null;
}
function receiptLabel(result: InputOutcome) {
    return !result.ok ? result.mayHaveSent ? "Check app" : result.notStarted ? "Not started" : "Not sent" : result.queued ? "Queued" : result.drafted ? "Draft updated" : "Sent";
}
function mergeReceipt(rows: InputOutcome[], result: InputOutcome) {
    const existing = rows.find(row => row.tid === result.tid);
    const next = result.name === "Closed app" && existing ? { ...result, name: existing.name } : result;
    return existing ? rows.map(row => row.tid === result.tid ? next : row) : [...rows, next];
}
export default function UniversalInputBody() {
    const widget = useWidget(), panelTitle = usePanelTitle();
    const compactBoard = !!widget?.compact && !widget.mobile;
    return <UniversalComposer sourceId={widget?.id ?? "panel"} readOnly={widget?.canEdit === false} head={<div className={compactBoard ? "widget-toolbar tf-mobile-bar" : "widget-toolbar"}>
      {!compactBoard && <WIcon d={CHROME.clip}/>}<strong>{panelTitle ?? "Universal input"}</strong>
      {compactBoard ? <PanelTitleMore name="Universal input"/> : <><PanelTitleRename name="Universal input"/><PanelMaximise /></>}
      <BodyShareTag /></div>}/>;
}
export function UniversalComposer({ sourceId, readOnly = false, head, className = "", rows = 3, autoFocus = false }: {
    sourceId: string;
    readOnly?: boolean;
    head?: React.ReactNode;
    className?: string;
    rows?: number;
    autoFocus?: boolean;
}) {
    const bus = useUniversalInput(), online = useOnline();
    const widget = useWidget();
    const { voice } = useVoiceChoice();
    const voiceConsent = local_d7f218a16987();
    const voiceActive = !readOnly && (widget?.active ?? true) && !bus?.sending;
    const cancelVoiceConsent = voiceConsent.cancel;
    useEffect(() => {
        if (!voiceActive)
            cancelVoiceConsent();
    }, [voiceActive, cancelVoiceConsent]);
    const [dictating, setDictating] = useState(false);
    const [dictated, setDictated] = useState<{
        local_be379a30f1aa: number;
        estimated: boolean;
    } | null>(null);
    const prefix = `${currentNamespace()}universal_input_${sourceId}`;
    const text = useLocalDraft(`${prefix}_text`, "", stringDraft);
    const excluded = useLocalDraft<string[]>(`${prefix}_excluded`, [], exclusions);
    const delivery = useLocalDraft<Delivery | null>(`${prefix}_delivery`, null, savedDelivery);
    const [expanded, setExpanded] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
    const [query, setQuery] = useState(""), [details, setDetails] = useState(false);
    const [composing, setComposing] = useState(false);
    const [results, setResults] = useState<InputOutcome[]>([]), [retry, setRetry] = useState<Retry | null>(null);
    const [undo, setUndo] = useState<Undo | null>(null), [selectionUndo, setSelectionUndo] = useState<string[] | null>(null);
    const [restoredSent, setRestoredSent] = useState(false);
    const targetListId = useId(), hintId = useId();
    const alive = useRef(true), inFlight = useRef(false), revision = useRef(0), scope = useRef(prefix);
    const field = useRef<HTMLTextAreaElement>(null);
    const permissionHost = useRef<HTMLDivElement | null>(null);
    scope.current = prefix;
    const promptHost = useCallback((element: HTMLDivElement | null) => {
        const previous = permissionHost.current;
        permissionHost.current = element;
        if (element)
            bus?.setPromptHost(element);
        else if (bus && bus.promptHost === previous)
            bus.setPromptHost(null);
    }, [bus]);
    useEffect(() => {
        if (autoFocus)
            focusOnOpen(field.current);
    }, [autoFocus]);
    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
            if (inFlight.current)
                bus?.stopRemaining();
        };
    }, [bus]);
    useEffect(() => {
        const host = permissionHost.current;
        if (!host)
            return;
        const reveal = () => {
            const composer = host.parentElement;
            if (!host.childElementCount || !composer)
                return;
            const top = host.getBoundingClientRect().top, bounds = composer.getBoundingClientRect();
            if (top < bounds.top || host.getBoundingClientRect().bottom > bounds.bottom)
                composer.scrollTop += top - bounds.top;
        };
        const observer = new MutationObserver(reveal);
        observer.observe(host, { childList: true, subtree: true });
        return () => observer.disconnect();
    }, []);
    const disabled = busy || !!bus?.sending || readOnly;
    const changeText = (value: React.SetStateAction<string>) => {
        if (readOnly)
            return;
        const next = typeof value === "function" ? value(text.value) : value;
        revision.current++;
        text.change(next);
        setUndo(null);
        setRestoredSent(false);
        setError("");
        if (!inFlight.current && !bus?.sending)
            bus?.mirrorText(next);
    };
    const attachments = local_5770892d0936({ acceptsImages: true, disabled, setDraft: changeText, onError: setError });
    const previousImage = useRef(attachments.attachment);
    useEffect(() => { bus?.select(excluded.value); }, [bus, excluded.value]);
    useEffect(() => {
        if (previousImage.current === attachments.attachment)
            return;
        previousImage.current = attachments.attachment;
        revision.current++;
        setUndo(null);
        setRestoredSent(false);
        bus?.mirrorImage(attachments.attachment);
    }, [bus, attachments.attachment]);
    useEffect(() => {
        if (inFlight.current)
            bus?.stopRemaining();
        inFlight.current = false;
        setBusy(false);
        revision.current++;
        const recovered = delivery.value;
        setResults(recovered?.results ?? []);
        const unfinished = recovered?.results.filter(r => !r.ok) ?? [];
        setRetry(recovered && unfinished.length ? { text: recovered.text, image: null, imageRequired: recovered.imageRequired, ids: unfinished.map(r => r.tid) } : null);
        setUndo(null);
        setSelectionUndo(null);
        setError("");
        setRestoredSent(false);
        setExpanded(false);
        setQuery("");
        setDetails(false);
        setDictating(false);
        setDictated(null);
        previousImage.current = null;
        attachments.clear();
    }, [prefix]);
    const targets = (bus?.list() ?? []).filter(t => t.tid !== sourceId);
    const receivers = targets.filter(t => t.expected || t.receiver && (t.receiver.text || t.receiver.image || t.receiver.send));
    const selected = receivers.filter(t => !excluded.value.includes(t.tid));
    const preparing = selected.filter(t => !t.receiver).length;
    const suggested = suggestedRoute(text.value, receivers);
    const suggestionChangesSelection = suggested && (suggested.targets.length !== selected.length || suggested.targets.some(t => excluded.value.includes(t.tid)));
    const filtered = receivers.filter(t => `${t.name} ${t.wkey ?? ""}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
    const estimates = selected.flatMap(t => t.receiver?.estimate ? [{ tid: t.tid, name: t.name, estimate: t.receiver.estimateDisplay ?? t.receiver.estimate }] : []);
    const retryMatches = !!retry && retry.text === text.value && (retry.imageRequired || retry.image === attachments.attachment);
    const retryNeedsImage = !!retry?.imageRequired && !retry.image && !attachments.attachment;
    const retryIds = retry?.ids.filter(id => !excluded.value.includes(id) && !results.some(r => r.tid === id && r.mayHaveSent)) ?? [];
    const hasInput = !!text.value.trim() || !!attachments.attachment;
    const hasDraft = !!text.value || !!attachments.attachment;
    const canSend = !!bus && !!selected.length && hasInput && !disabled && !dictating && !attachments.loading && (!retryMatches || !!retryIds.length && !retryNeedsImage);
    const failed = results.filter(r => !r.ok), completed = results.filter(r => r.ok);
    const sent = completed.filter(r => !r.queued && !r.drafted).length, queued = completed.filter(r => r.queued).length, drafted = completed.filter(r => r.drafted).length;
    const summary = [sent > 0 && `Sent to ${sent}`, queued > 0 && `${queued} queued`, drafted > 0 && `${drafted} ${drafted === 1 ? "draft" : "drafts"} updated`, failed.length > 0 && `${failed.length} unfinished`].filter(Boolean).join(" · ");
    const sendLabel = retryMatches ? retryNeedsImage ? "Attach image" : retryIds.length ? `Retry ${retryIds.length}` : "Check apps" : restoredSent ? "Send again" : selected.length > 1 ? `Send to ${selected.length}` : "Send";
    function choose(next: string[]) {
        if (disabled)
            return;
        setSelectionUndo(excluded.value);
        excluded.change(next);
        bus?.select(next);
    }
    function clearInput() {
        if (disabled || !hasDraft)
            return;
        setUndo({ text: text.value, image: attachments.attachment, afterText: "", afterImage: null });
        revision.current++;
        text.change("");
        previousImage.current = null;
        attachments.clear();
        bus?.releaseDraft();
        setRestoredSent(false);
        setError("");
    }
    function removeImage() {
        if (disabled || !attachments.attachment)
            return;
        setUndo({ text: text.value, image: attachments.attachment, afterText: text.value, afterImage: null });
        revision.current++;
        previousImage.current = null;
        attachments.clear();
        bus?.mirrorImage(null);
        setRestoredSent(false);
    }
    function restore() {
        if (disabled || attachments.loading || !undo || text.value !== undo.afterText || attachments.attachment !== undo.afterImage)
            return;
        revision.current++;
        text.change(undo.text);
        previousImage.current = undo.image;
        attachments.setAttachment(undo.image);
        bus?.releaseDraft();
        setRestoredSent(!!undo.sent);
        setUndo(null);
        setError("");
    }
    async function send(onlyFailed = retryMatches) {
        if (!bus || inFlight.current || bus.sending || readOnly || dictating || attachments.loading)
            return;
        const replay = onlyFailed && retry ? retry : null;
        if ((replay && (!retryIds.length || retryNeedsImage)) || (!replay && !canSend))
            return;
        const submitted: Draft = replay ? { text: replay.text, image: replay.image ?? (replay.imageRequired ? attachments.attachment : null) } : { text: text.value, image: attachments.attachment };
        const startRevision = revision.current, requestScope = prefix;
        const ids = replay ? retryIds : selected.map(t => t.tid);
        inFlight.current = true;
        setBusy(true);
        setError("");
        setUndo(null);
        setDetails(true);
        let receipts: InputOutcome[] = replay ? results : ids.map(tid => ({ tid, name: targets.find(t => t.tid === tid)?.name ?? "App", ok: false, notStarted: true, reason: "Not started." }));
        const record = () => delivery.change({ text: submitted.text, imageRequired: !!submitted.image, results: receipts });
        setResults(receipts);
        record();
        try {
            if (permissionHost.current)
                bus.setPromptHost(permissionHost.current);
            bus.ensureDraft(submitted.text, submitted.image);
            const outcomes = await bus.send({ ids, onStart: id => {
                    if (!alive.current || scope.current !== requestScope || !bus.valid())
                        return;
                    receipts = mergeReceipt(receipts, { tid: id, name: targets.find(t => t.tid === id)?.name ?? "App", ok: false, mayHaveSent: true, reason: "Delivery was not confirmed. Check this app before sending again." });
                    record();
                }, onResult: result => {
                    if (alive.current && scope.current === requestScope && bus.valid()) {
                        receipts = mergeReceipt(receipts, result);
                        setResults(receipts);
                        record();
                    }
                } });
            if (!alive.current || scope.current !== requestScope || !bus.valid())
                return;
            if (!outcomes.length) {
                setError("No receiving apps are available. Your input is kept here.");
                return;
            }
            const unfinished = [...(replay ? results.filter(r => !r.ok && !ids.includes(r.tid)) : []), ...outcomes.filter(outcome => !outcome.ok)];
            setRetry(unfinished.length ? { ...submitted, imageRequired: !!submitted.image, ids: unfinished.map(r => r.tid) } : null);
            if (!unfinished.length && revision.current === startRevision && text.value === submitted.text && attachments.attachment === submitted.image) {
                text.clear(submitted.text);
                text.display("");
                previousImage.current = null;
                attachments.clear();
                setUndo({ ...submitted, afterText: "", afterImage: null, sent: true });
                setRestoredSent(false);
            }
        }
        catch (problem) {
            if (alive.current && scope.current === requestScope && bus.valid()) {
                setResults(receipts);
                const unfinished = receipts.filter(r => !r.ok);
                setRetry(unfinished.length ? { ...submitted, imageRequired: !!submitted.image, ids: unfinished.map(r => r.tid) } : null);
                setError(problem instanceof Error ? problem.message : "Could not send. Your input is kept here.");
            }
        }
        finally {
            if (scope.current === requestScope) {
                inFlight.current = false;
                if (alive.current)
                    setBusy(false);
            }
        }
    }
    return <div className={`local_6864bb2e2b17${className ? ` ${className}` : ""}`}>
    {head}
    <ToolComposer onComposingChange={setComposing} dock="bottom" className="universal-compose" onSubmit={event => { event.preventDefault(); void send(); }} {...attachments.dropProps}>
      <div className={`local_6914593fe6ec${attachments.over ? "local_9d4ec3a1bc6e" : ""}`}>
        <textarea ref={field} className="universal-field" aria-label="Text for the apps in this Space" aria-describedby={hintId} placeholder={receivers.length ? "What would you like to add?" : "Add a note or list to start…"} value={text.value} readOnly={readOnly} aria-busy={busy} rows={rows} {...attachments.pasteProps} onChange={event => changeText(event.target.value)}/>
        {attachments.loading ? <div className="universal-image-loading"><Progress label="Preparing image"/><span>Preparing image…</span></div> : attachments.attachment && null}
        {null}
      </div>
      {voiceConsent.card}
      {dictated && null}
      <div className="universal-context" id={hintId}>
        <span>{readOnly ? "This app is read-only." : restoredSent ? "Restored input. Sending again can create duplicates." : busy ? "New typing is kept for your next send." : "Typing updates drafts. Send runs selected apps."}</span>
        {undo && text.value === undo.afterText && attachments.attachment === undo.afterImage
            ? <Btn tone="ghost" icon={SK.undo} className="universal-quiet" disabled={disabled || attachments.loading} {...keepKeyboard} onClick={restore}>{undo.sent ? "Restore input" : "Undo"}</Btn>
            : hasDraft && <IconBtn icon={SK.trash} label="Clear input" disabled={disabled} {...keepKeyboard} onClick={clearInput}/>}
      </div>
      <ToolComposerOptions open={composing}>
      {suggested && suggestionChangesSelection && !readOnly && <div className="universal-suggestion">
        <span>{suggested.label} suggestion</span><Btn tone="ghost" className="universal-quiet" icon={SK.right} disabled={disabled} {...keepKeyboard} onClick={() => { choose(receivers.filter(t => !suggested.targets.some(match => match.tid === t.tid)).map(t => t.tid)); setExpanded(true); }}>
          {suggested.targets.length === 1 ? `Use ${suggested.targets[0].name}` : `Use ${suggested.targets.length} matching panels`}
        </Btn>
      </div>}
      {expanded && <section className="universal-destinations" id={targetListId} aria-label="Destination apps">
        <div className="universal-destinations-head"><span>Destinations</span><div>
          <Btn tone="ghost" className="universal-quiet" disabled={disabled || selected.length === receivers.length} {...keepKeyboard} onClick={() => choose([])}>All</Btn>
          <Btn tone="ghost" className="universal-quiet" disabled={disabled || !selected.length} {...keepKeyboard} onClick={() => choose(receivers.map(t => t.tid))}>None</Btn>
          {selectionUndo && <IconBtn icon={SK.undo} label="Undo destination change" disabled={disabled} {...keepKeyboard} onClick={() => { excluded.change(selectionUndo); bus?.select(selectionUndo); setSelectionUndo(null); }}/>}</div></div>
        {(receivers.length > 5 || query) && <div className="universal-search"><WIcon d={CHROME.search}/><input type="search" aria-label="Find a destination" placeholder="Find an app…" value={query} onChange={event => setQuery(event.target.value)}/></div>}
        <div className="universal-targets">{filtered.map(target => <button type="button" key={target.tid} className="universal-target" aria-pressed={!excluded.value.includes(target.tid)} disabled={disabled} {...keepKeyboard} onClick={() => choose(excluded.value.includes(target.tid) ? excluded.value.filter(id => id !== target.tid) : [...excluded.value, target.tid])}>
          <span className="universal-check" aria-hidden="true">{!excluded.value.includes(target.tid) && <WIcon d={CHROME.check}/>}</span>
          <span className="universal-target-copy"><b>{target.name}</b><small>{target.receiver ? target.receiver.unavailable || [target.receiver.text && "Text", target.receiver.image && "Image", !target.receiver.send && "Draft only", attachments.attachment && !target.receiver.image && "No image input"].filter(Boolean).join(" · ") : "Preparing app"}</small></span>
        </button>)}</div>
        {!filtered.length && <p className="universal-note">No matching apps.</p>}
      </section>}
      </ToolComposerOptions>
      <div className="universal-status">
        {!online && <p>Offline. Supported lists can queue; online-only apps keep their drafts.</p>}
        {preparing > 0 && <p>{preparing} {preparing === 1 ? "app is" : "apps are"} preparing. This input stays here for retry.</p>}
        {receivers.length > 0 && !selected.length && <p>Choose a destination to send.</p>}
        {!receivers.length && <p>Add a note or list to this Space to receive input.</p>}
        {error && <Notice tone="error" onDismiss={() => setError("")}>{error}</Notice>}
        {busy && bus && <div className="universal-running" role="status">
          <Progress value={bus.progress.total ? bus.progress.done / bus.progress.total : undefined} label="Sending to apps"/>
          <div><span>{bus.progress.done} of {bus.progress.total}{bus.sendingId && ` · ${targets.find(target => target.tid === bus.sendingId)?.name ?? "App"}`}</span>
            <Btn tone="ghost" className="universal-quiet" icon={SK.stop} disabled={bus.stopped} {...keepKeyboard} onClick={() => bus.stopRemaining()}>{bus.stopped ? "Stopping…" : "Stop remaining"}</Btn></div>
          {null}
        </div>}
        {results.length > 0 && <div className="universal-results">
          <button type="button" className="universal-receipt-toggle" aria-expanded={details} {...keepKeyboard} onClick={() => setDetails(value => !value)}><WIcon d={failed.length ? CHROME.info : CHROME.check}/><span aria-live="polite">{summary}</span><WIcon d={CHROME.chevron}/></button>
          {details && <ul className="universal-receipts">{results.map(result => <li key={result.tid}>
            <div><b>{result.name}</b><span>{receiptLabel(result)}</span></div>{result.reason && <p>{result.reason}</p>}
          </li>)}</ul>}
          {queued > 0 && <p>Queued items finish syncing in their own apps.</p>}
          {failed.some(r => r.mayHaveSent) && <p>Delivery is unconfirmed in marked apps. Check them before sending again.</p>}
          {retryNeedsImage && <p>Reattach the image to retry earlier input. Images are kept only while this app stays open.</p>}
          {retry && <div className="universal-retry"><span>{retryIds.length ? "Retry sends only to unfinished apps." : "Choose an unfinished destination to retry. Unconfirmed deliveries need review."}</span>{!retryMatches && retryIds.length > 0 && <Btn tone="ghost" icon={SK.redo} className="universal-quiet" disabled={disabled || retryNeedsImage} {...keepKeyboard} onClick={() => { void send(true); }}>Retry {retryIds.length}</Btn>}</div>}
          {undo?.sent && <p>Restore brings back this input; sent actions stay in their apps.</p>}
        </div>}
      </div>
      <div className="universal-permissions" data-panel={targets.find(target => target.tid === bus?.sendingId)?.name} ref={promptHost} aria-live="polite"/>
    </ToolComposer>
  </div>;
}
