"use client";
import { spaceAccess, useOwnBoard } from "../space-access.ts";
import { Suspense, useEffect, useState, type ComponentProps } from "react";
import { baseKey, toolOf } from "../modules.ts";
import { ResolvedBody, warmBodies } from "./index.ts";
import PanelLoader from "../PanelLoader.tsx";
import { BASE_KEY_OF, LEGACY_KEYS, PRESET_REF, createTarget, instanceOf, isDocKind, presetName, type ToolSummary, type ToolKind } from "../tools.ts";
import { defaultToolOf } from "../picker-catalog.ts";
import { ensureDefaultTool, knownTool, refreshTools, refreshToolsAuthoritative, useToolsStore } from "../tools-store.ts";
import { useWidget } from "../widget-context.tsx";
import { offlineOr, useMessageCard } from "../tool-alert.tsx";
import { ToolFrame } from "./ToolFrame.tsx";
import { onDemand } from "../on-demand.tsx";
import { familyOf, navLabel } from "../panel-nav.ts";
import { showLevel, showTool } from "../panel-nav-open.ts";
import { leaveLevel, showLevelIn } from "../create-leave.ts";
import { recentRefusal } from "../plan-refusal.ts";
import { recoverClosedDocs } from "../doc-adopt.ts";
import { currentNamespace } from "../persist.ts";
import { isGuest } from "../../../../local/adapters/unit_ea991d43e61385a6.ts";
import { isViewOnly } from "../view-only.ts";
import { act } from "./tools-api.ts";
import { keepKeyboard } from "../phone-viewport.ts";
import { ButtonRow } from "./studio/Studio.tsx";
import { loadFamilyHome, readyFamilyHome, warmFamilyHome } from "./family-home-module.ts";
type FamilyProps = ComponentProps<typeof import("./FamilyHome.tsx").default>;
type CreateProps = ComponentProps<typeof import("./FamilyHome.tsx").CreateForm>;
const FamilyHome = onDemand<FamilyProps>(loadFamilyHome, () => true, (_, failed, retry) => failed
    ? <div className="twe" role="status"><p>Could not open saved apps.</p><button type="button" className="tw-btn tw-btn-primary tool-home-retry" {...keepKeyboard} onClick={retry}>Try again</button></div>
    : <PanelLoader name="saved apps" delay/>, () => readyFamilyHome()?.default);
const CreateForm = onDemand<CreateProps>(() => loadFamilyHome().then(module => ({ default: module.CreateForm })), () => true, (props, failed, retry) => failed ? <div className="twe" role="status"><p>Could not open this app.</p><ButtonRow className="tool-load-actions" align="end"><button type="button" className="tw-btn" {...keepKeyboard} onClick={props.onCancel}>Cancel</button><button type="button" className="tw-btn tw-btn-primary" {...keepKeyboard} onClick={retry}>Try again</button></ButtonRow></div>
    : <PanelLoader name="new app" delay/>, () => readyFamilyHome()?.CreateForm);
export type HomePlan = {
    act: "bound";
} | {
    act: "wait";
} | {
    act: "bind";
    toolId: string;
} | {
    act: "create";
} | {
    act: "compose";
} | {
    act: "library";
};
export function homePlan(input: {
    home: boolean | undefined;
    selected: string | null;
    loaded: boolean;
    loadError: boolean;
    failed: boolean;
    canEdit: boolean;
    tools: ToolSummary[];
    kind: ToolKind;
    preset: string;
    compose?: boolean;
}): HomePlan {
    if (input.home === true)
        return { act: "library" };
    if (input.selected)
        return { act: "bound" };
    if (input.compose)
        return { act: input.canEdit ? 'compose' : 'library' };
    if (isDocKind(input.kind))
        return { act: "library" };
    if (!input.loaded)
        return { act: input.loadError ? "library" : "wait" };
    const existing = defaultToolOf(input.tools, input.kind, input.preset);
    if (existing)
        return { act: "bind", toolId: existing.id };
    if (input.failed)
        return { act: "library" };
    if (!input.canEdit)
        return { act: "library" };
    return { act: "create" };
}
export { ensureDefaultTool } from "../tools-store.ts";
const TRACK_KEY = /^workout:(t_[a-z0-9]{1,40})~w_[0-9a-f-]{36}$/;
function selectedPreset(wkey: string, tools: ToolSummary[], selected?: string | null): string {
    const ref = toolOf(wkey);
    const tool = tools.find(t => t.id === (selected ?? instanceOf(wkey)));
    if (tool?.preset === "voice" || tool?.basedOn === "voice")
        return "voice";
    return (tool?.basedOn ?? tool?.preset)
        ?? (ref?.startsWith(PRESET_REF) ? ref.slice(PRESET_REF.length) : LEGACY_KEYS[baseKey(wkey)]?.preset ?? "");
}
export default function ToolHome({ wkey }: {
    wkey: string;
}) {
    const widget = useWidget()!;
    const track = TRACK_KEY.exec(wkey);
    const legacy = LEGACY_KEYS[baseKey(wkey)];
    const ref = toolOf(wkey);
    const { tools, loaded, error: loadError = false } = useToolsStore();
    const ownBoard = useOwnBoard();
    const [failed, setFailed] = useState(false);
    const [error, setError] = useState("");
    useMessageCard(error, () => setError(""));
    const kind = legacy.kind;
    const notePreset = kind === "note" ? selectedPreset(wkey, tools, widget.state.toolId) : "";
    const bodyBase = notePreset === "voice" ? "voice-notes" : notePreset === "affirmations" ? "affirmations" : notePreset === "local_4e904c2bdd61" ? "local_4e904c2bdd61" : notePreset === "musicplayer" ? "musicplayer" : BASE_KEY_OF[kind];
    useEffect(() => {
        if (isDocKind(kind) && !isGuest() && !isViewOnly())
            recoverClosedDocs(currentNamespace());
    }, [kind]);
    const creationPreset = createTarget(wkey)?.preset ?? null;
    const selected = track ? track[1] : widget.state.toolId ?? instanceOf(wkey);
    const selectedTool = tools.find(t => t.id === selected && t.kind === legacy.kind);
    const preset = (creationPreset && selectedTool?.preset) || creationPreset || (ref?.startsWith(PRESET_REF) ? ref.slice(PRESET_REF.length)
        : instanceOf(wkey) ? tools.find(t => t.id === instanceOf(wkey))?.preset ?? legacy.preset : legacy.preset);
    const title = presetName(kind, preset);
    const privateSlot = widget.state.share === "person" && spaceAccess().access !== "owner";
    const unboundSlot = privateSlot && !selected;
    const missing = !!selected && !selectedTool && !widget.foreign && widget.state.home !== true;
    const [resolution, setResolution] = useState<{
        id: string;
        state: "loading" | "gone" | "failed";
    }>({ id: "", state: "loading" });
    const [retry, setRetry] = useState(0);
    useEffect(() => {
        if (!missing || !selected || !loaded)
            return;
        let live = true;
        setResolution({ id: selected, state: "loading" });
        void refreshToolsAuthoritative().then(() => {
            if (live)
                setResolution({ id: selected, state: knownTool(selected)?.kind === kind ? "loading" : "gone" });
        }, () => {
            if (live)
                setResolution({ id: selected, state: "failed" });
        });
        return () => { live = false; };
    }, [missing, selected, retry, kind, loaded]);
    const resolved = resolution.id === selected ? resolution.state : "loading";
    const copyMissing = privateSlot && missing;
    const plan = homePlan({ home: widget.state.home, selected, loaded, loadError, failed,
        canEdit: widget.canEdit && !widget.foreign && !unboundSlot, tools, kind, preset, compose: !!creationPreset });
    const creating = plan.act === "create";
    useEffect(() => {
        if (!creating)
            return;
        let live = true;
        void ensureDefaultTool(kind, preset).then(tool => {
            if (!live || tool)
                return;
            setFailed(true);
            setError(recentRefusal() || offlineOr(`Could not open your default ${title.toLowerCase()}. Try again.`));
        });
        return () => { live = false; };
    }, [creating, kind, preset, title]);
    if (missing && resolved !== "gone")
        return <ToolFrame kind={kind} toolId={null} title={title}>
    {resolved === "failed" || !loaded && loadError ? <div className="tool-home"><p>Couldn’t load this app.</p><button type="button" className="tw-btn tw-btn-primary tool-home-retry" {...keepKeyboard} onClick={() => {
                    if (!loaded)
                        void refreshTools();
                    else
                        setRetry(n => n + 1);
                }}>Retry</button></div> : <PanelLoader name={title} delay/>}
  </ToolFrame>;
    if (unboundSlot || copyMissing)
        return <ToolFrame kind={kind} toolId={null} title={title}>
    <div className="tool-home"><div className="tool-home-empty"><strong>Your own copy isn’t ready</strong>
      <p>This panel is private to each person. Your copy is made when you open this space with an active plan and room for one more {title.toLowerCase()}.</p></div></div>
  </ToolFrame>;
    if (kind === "note" && selected && !selectedTool && !loaded && !widget.foreign)
        return loadError ? <UnlistedNoteBody key={selected} toolId={selected}/> : <Opening kind="note" toolId={selected} name={title}/>;
    if (widget.foreign) {
        if (!selected)
            return <ToolFrame kind={legacy.kind} toolId={null} title={presetName(legacy.kind, legacy.preset)}>
      <div className="tool-home"><div className="tool-home-empty"><strong>Nothing here yet</strong><p>The owner has not chosen an app for this panel.</p></div></div>
    </ToolFrame>;
        if (kind === "note")
            return <UnlistedNoteBody key={selected} toolId={selected}/>;
        return <Suspense fallback={<Opening kind={legacy.kind} toolId={selected} name={presetName(legacy.kind, legacy.preset)}/>}><ResolvedBody key={selected} wkey={track ? wkey : `${bodyBase}:${selected}`}/></Suspense>;
    }
    const bound = plan.act === "bind" ? plan.toolId
        : plan.act === "bound" && selected && (!loaded || selectedTool) ? selected : null;
    if (bound) {
        const boundKey = `${bodyBase === "voice-notes" ? "notes" : bodyBase}:${bound}`;
        return <Suspense fallback={<Opening kind={kind} toolId={bound} name={tools.find(t => t.id === bound)?.name ?? title}/>}><ResolvedBody key={bound} wkey={track ? wkey : boundKey} bodyKey={bodyBase}/></Suspense>;
    }
    if (plan.act === 'compose')
        return <CreateForm kind={kind} preset={preset} onCreated={tool => widget.update({ toolId: tool.id, home: false })} leaveLabel={ownBoard ? navLabel(leaveLevel({ kind, preset }, loaded ? tools : [])) : undefined} onCancel={() => {
                if (!ownBoard || !showLevelIn(leaveLevel({ kind, preset }), widget.id))
                    widget.update({ home: true });
            }}/>;
    if (plan.act === "wait" || plan.act === "create") {
        return <ToolFrame kind={kind} toolId={null} title={title} aside={<button className="tf-create" onPointerDown={warmFamilyHome} onPointerEnter={warmFamilyHome} onFocus={warmFamilyHome} onClick={widget.backToHome ?? (() => widget.update({ home: true }))}>Saved apps</button>} mobilePrimary={<button className="tf-create" onPointerDown={warmFamilyHome} onPointerEnter={warmFamilyHome} onFocus={warmFamilyHome} onClick={widget.backToHome ?? (() => widget.update({ home: true }))}>Saved apps</button>}>
      <PanelLoader name={title} delay/>
    </ToolFrame>;
    }
    const family = familyOf(kind, bodyBase === "affirmations" || bodyBase === "local_4e904c2bdd61" || bodyBase === "musicplayer" ? bodyBase : preset);
    return <FamilyHome family={family} kind={kind} preset={preset} canEdit={widget.canEdit} onOpen={(t, el, created) => showTool(widget, t, el, created)} onBack={ownBoard ? el => showLevel(family.group, el) : undefined}/>;
}
function UnlistedNoteBody({ toolId }: {
    toolId: string;
}) {
    const [tool, setTool] = useState<{
        preset?: string;
        name?: string;
        options?: {
            basedOn?: string;
        };
    } | null>(null);
    const [failed, setFailed] = useState(false), [retry, setRetry] = useState(0);
    useEffect(() => {
        const controller = new AbortController(), scope = currentNamespace();
        void act({ do: "read", tool: "note", in: toolId }, controller.signal).then(reply => {
            if (controller.signal.aborted || scope !== currentNamespace())
                return;
            const saved = reply?.data.tool as typeof tool;
            if (saved) {
                const preset = saved.preset === "voice" ? "voice" : saved.options?.basedOn ?? saved.preset;
                warmBodies([preset === "voice" ? "voice-notes" : preset === "affirmations" ? "affirmations" : preset === "local_4e904c2bdd61" ? "local_4e904c2bdd61" : preset === "musicplayer" ? "musicplayer" : "notes"]);
                setTool(saved);
                setFailed(false);
            }
            else
                setFailed(true);
        });
        return () => controller.abort();
    }, [toolId, retry]);
    const preset = tool?.preset === "voice" ? "voice" : tool?.options?.basedOn ?? tool?.preset;
    const bodyKey = preset === "voice" ? "voice-notes" : preset === "affirmations" ? "affirmations" : preset === "local_4e904c2bdd61" ? "local_4e904c2bdd61" : preset === "musicplayer" ? "musicplayer" : "notes";
    const opening = <Opening kind="note" toolId={toolId} name={tool?.name ?? "Notes"}/>;
    if (!tool)
        return failed ? <ToolFrame kind="note" toolId={toolId}><div className="tool-home"><p>Couldn’t load this notebook.</p><button type="button" className="tw-btn tw-btn-primary tool-home-retry" onClick={() => { setFailed(false); setRetry(n => n + 1); }}>Try again</button></div></ToolFrame> : opening;
    return <Suspense fallback={opening}><ResolvedBody wkey={`notes:${toolId}`} bodyKey={bodyKey}/></Suspense>;
}
function Opening({ kind, toolId, name }: {
    kind: ToolKind;
    toolId: string;
    name: string;
}) {
    return <ToolFrame kind={kind} toolId={toolId} title={name} settings={<PanelLoader name="its settings" delay/>}><PanelLoader name={name} delay/></ToolFrame>;
}
