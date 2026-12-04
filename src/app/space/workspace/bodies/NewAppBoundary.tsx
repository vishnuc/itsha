"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { useWidget } from "../widget-context.tsx";
import { byKey } from "../modules.ts";
import { LEGACY_KEYS, createTarget, legacyDocKind, toolKey } from "../tools.ts";
import { APP_LIMIT_EVENT, createTool, useToolsStore, type OnAppLimit } from "../tools-store.ts";
import { uniqueAppName, useAutoCreate } from "../auto-create.ts";
import { offlineOr } from "../tool-alert.tsx";
import { bindTool } from "../../../../local/adapters/unit_fe570c1505e40a82.ts";
import { widgetArt } from "../widget-art.ts";
import { asksForAppName, finishNewApp, useNewApp } from "../new-app.ts";
import { REMOVE_TABS_EVENT } from "../../../../local/adapters/unit_9006826bb10a30c5.ts";
import { emptyDoc } from "../canvas/doc.ts";
import type { CreateForm as FamilyCreateForm } from "./FamilyHome.tsx";
import type { ComponentProps } from "react";
import { onDemand } from "../on-demand.tsx";
import PanelLoader from "../PanelLoader.tsx";
import { currentNamespace } from "../persist.ts";
import { cleanPanelTitle } from "../widget-state.ts";
import NameCreate from "./NameCreate.tsx";
import { PanelHeadContext, PanelTitleRename, type PanelHead } from "./PanelRename.tsx";
import { spacePanelNames, useToolLabels, widgetLabel } from "../tool-names.ts";
import { leaveLevel, placeOf, showLevelIn, useLeaveLevel } from "../create-leave.ts";
import { navLabel } from "../panel-nav.ts";
import { useIsBoardOwner, useOwnBoard } from "../space-access.ts";
import "./new-app.css";
import { loadFamilyHome, readyFamilyHome } from "./family-home-module.ts";
import { ButtonRow } from "./studio/Studio.tsx";
const CreateForm = onDemand<ComponentProps<typeof FamilyCreateForm>>(() => loadFamilyHome().then(module => ({ default: module.CreateForm })), () => true, (props, failed, retry) => failed ? <div className="twe"><p>Could not open this app.</p><ButtonRow className="tool-load-actions" align="end"><button type="button" className="tw-btn" onClick={props.onCancel}>Cancel</button><button type="button" className="tw-btn tw-btn-primary" onClick={retry}>Try again</button></ButtonRow></div> : <PanelLoader name={props.initialName}/>, () => readyFamilyHome()?.CreateForm);
const LIBRARY_PRESETS = new Set(["affirmations", "local_4e904c2bdd61", "musicplayer"]);
function libraryTarget(wkey: string): {
    kind: "note";
    preset: string;
} | null {
    const legacy = wkey.includes(":") ? undefined : LEGACY_KEYS[wkey];
    return legacy?.kind === "note" && LIBRARY_PRESETS.has(legacy.preset) ? { kind: "note", preset: legacy.preset } : null;
}
const OWN_HEADER = /^(?:(?:ready):|(?:websnippets|universal|photoedit|pdftools|videoedit|audioedit|imageconvert|videoconvert|audioconvert|docconvert|collage|passport|slideshow|eraser|scanner|readaloud|mail)(?::|$))/;
export default function NewAppBoundary({ children }: {
    children: ReactNode;
}) {
    const widget = useWidget()!;
    const pending = useNewApp(widget.id, widget.wkey);
    const target = createTarget(widget.wkey);
    const doc = legacyDocKind(widget.wkey), canvas = doc === "drawing" || doc === "flowchart";
    const canvasName = canvas ? cleanPanelTitle(widget.state.canvas?.title) : "";
    const ownTitle = widget.state.title?.key === widget.wkey ? widget.state.title.text : null;
    useToolLabels();
    useEffect(() => {
        if (!pending && canvasName && ownTitle && ownTitle !== canvasName && widget.canEdit && !widget.foreign)
            widget.update({ title: { key: widget.wkey, text: canvasName } });
    }, [pending, canvasName, ownTitle, widget.canEdit, widget.foreign, widget.update, widget.wkey]);
    const finish = (apply: () => void) => flushSync(() => { apply(); finishNewApp(widget.id); });
    const ownBoard = useOwnBoard(), creating = !!pending && widget.canEdit && !widget.foreign;
    const library = libraryTarget(widget.wkey);
    const leaveTo = useLeaveLevel(target ?? library, creating && ownBoard);
    const cancel = () => {
        if (ownBoard && placeOf(widget.id)) {
            finish(() => { showLevelIn(leaveLevel(target ?? library), widget.id); });
            return;
        }
        finishNewApp(widget.id);
        window.dispatchEvent(new CustomEvent(REMOVE_TABS_EVENT, { detail: { tids: [widget.id] } }));
    };
    const leaveLabel = leaveTo ? navLabel(leaveTo) : undefined;
    const title = asksForAppName(widget.wkey) && !canvas && !target && !widget.state.toolId && ownTitle ? widgetLabel(widget.wkey, ownTitle, widget.id) : null;
    const owner = useIsBoardOwner();
    const ownHeader = OWN_HEADER.test(widget.wkey) && asksForAppName(widget.wkey);
    const renamable = owner && !widget.id.startsWith("side:");
    const { update, wkey } = widget;
    const head = useMemo<PanelHead | null>(() => !ownHeader ? null : { title, rename: !renamable ? null : (next, usual) => {
            const text = cleanPanelTitle(next);
            update({ title: text && text !== usual ? { key: wkey, text } : undefined });
        } }, [ownHeader, title, renamable, update, wkey]);
    if (pending && creating) {
        const namespace = currentNamespace();
        const onLimit: OnAppLimit = limit => {
            if (namespace !== currentNamespace())
                return false;
            flushSync(() => window.dispatchEvent(new CustomEvent(APP_LIMIT_EVENT, { detail: {
                    namespace, tid: widget.id, key: widget.wkey, limit,
                } })));
            return true;
        };
        if (target)
            return <CreateForm {...target} auto initialName={pending.name} leaveLabel={leaveLabel} onCancel={cancel} onLimit={onLimit} onCreated={tool => finish(() => widget.update({ toolId: tool.id, home: false }))}/>;
        const createNamed = async (name: string) => {
            const namespace = currentNamespace();
            if (library) {
                let limited = false;
                const tool = await createTool({ kind: library.kind, preset: library.preset, name }, limit => (limited = onLimit(limit)));
                if (limited)
                    return;
                if (namespace !== currentNamespace())
                    return;
                if (!tool)
                    throw Error(offlineOr("Could not create this app. Try again."));
                const place = ownBoard ? placeOf(widget.id) : null;
                finish(() => {
                    if (place) {
                        widget.update({ toolId: undefined, home: false });
                        bindTool(toolKey(tool), place.panel, place.tab);
                    }
                    else
                        widget.update({ toolId: tool.id, home: false });
                });
                return;
            }
            ;
            if (namespace !== currentNamespace())
                return;
            finish(() => {
                if (canvas)
                    widget.update({ canvas: { ...(widget.state.canvas ?? emptyDoc(name, doc === "flowchart" ? "dots" : "none")), title: name } });
                widget.update({ title: { key: widget.wkey, text: name } });
            });
        };
        const form = <NameCreate name={pending.name} art={widgetArt(widget.wkey)} icon={byKey(widget.wkey)?.icon} backLabel={leaveLabel} onCancel={cancel} onCreate={createNamed}/>;
        return <AutoNameCreate name={pending.name} tid={widget.id} library={!!library} onCreate={createNamed} form={form}/>;
    }
    if (head)
        return <PanelHeadContext value={head}>{children}</PanelHeadContext>;
    return title ? <div className="named-app-body"><div className="tf-bar named-app-title">
    <span className="tf-title">{title}</span><PanelTitleRename name={byKey(widget.wkey)?.name || "App"}/>
  </div><div className="named-app-content">{children}</div></div> : children;
}
function AutoNameCreate({ name, tid, library, onCreate, form }: {
    name: string;
    tid: string;
    library: boolean;
    onCreate: (name: string) => Promise<void>;
    form: ReactNode;
}) {
    const setting = useAutoCreate(), { tools, loaded, error: loadError = false } = useToolsStore();
    const [failed, setFailed] = useState(false);
    const started = useRef(false);
    const ready = setting === true && (!library || loaded);
    useEffect(() => {
        if (!ready || started.current)
            return;
        started.current = true;
        const named = uniqueAppName(name, library ? tools.map(t => t.name) : spacePanelNames(tid));
        void Promise.resolve().then(() => onCreate(named)).catch(() => setFailed(true));
    }, [ready]);
    if (setting === false || failed || (library && loadError && !loaded))
        return form;
    return <PanelLoader name={name} delay/>;
}
