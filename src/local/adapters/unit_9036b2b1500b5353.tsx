import { useMemo, useRef, useState, type PointerEvent } from "react";
import { BASE_KEY_OF, DEFAULT_PRESET, LEGACY_KEYS, toolIcon, type ToolKind, type ToolOptions, type ToolSummary } from "../../app/space/workspace/tools.ts";
import type { Drag } from "../../app/space/workspace/tree.ts";
import type { NewApp } from "../../app/space/workspace/new-app.ts";
import type { DemoMineTab } from "../../app/space/workspace/demo-mine.ts";
import type { SpaceMode } from "../../app/space/workspace/persist.ts";
import { PICKER_GROUPS, PICKER_TOOLS, pickerIcon, type PickerGroup, type PickerTool } from "../../app/space/workspace/picker-catalog.ts";
import { WIcon } from "../../app/space/workspace/WIcon.tsx";
import { CHROME } from "../../app/space/workspace/icons.ts";
import { PickerHeading } from "../../app/space/workspace/PickerHeading.tsx";
import { PickerHint } from "../../app/space/workspace/PickerHint.tsx";
import { PickerTabBar } from "../../app/space/workspace/PickerTabBar.tsx";
import { ScrollRow } from "../../app/space/workspace/ScrollRow.tsx";
import { PickerRow } from "../../app/space/workspace/MineLibrary.tsx";
import { cardArt, toolArt } from "../../app/space/workspace/app-art.ts";
import { keepKeyboard } from "../../app/space/workspace/phone-viewport.ts";
import { usePickerDrag } from "../../app/space/workspace/use-picker-drag.ts";
import { OSS_ALLOWED } from "../../oss-flags.ts";
import "../../app/space/workspace/picker-library.css";
import "../../app/space/workspace/my-apps.css";
export type CreateInput = {
    kind: ToolKind;
    preset?: string;
    name?: string;
    options?: ToolOptions;
};
export async function warmPickerCatalog() { return []; }
type PickerTab = "mine" | "templates" | "browse";
type Props = {
    open?: boolean;
    initialTab?: PickerTab;
    mineRequest?: number;
    onInitialTabChange?: (tab: PickerTab) => void;
    query: string;
    setQuery: (value: string) => void;
    cat: string;
    setCat: (value: string) => void;
    openKeys: Set<string>;
    demoTabs?: readonly DemoMineTab[];
    onRemoveDemoTab?: (id: string) => boolean;
    onOpenDemoTab?: (id: string) => void;
    tools: ToolSummary[];
    mobile?: boolean;
    dragging?: boolean;
    onClose: () => void;
    onBack?: () => void;
    onBeginDrag: (event: PointerEvent<HTMLElement>, payload: Drag) => void;
    onAdd: (key: string, intent?: NewApp) => boolean | string | void;
    onRemove?: (key: string) => boolean;
    onOpenTab?: (id: string) => void;
    onCreate: (input: CreateInput) => Promise<string | void | false>;
    onFavourite: (id: string, favourite: boolean) => void;
    onClear: () => void;
    onArrange?: () => void;
    arrangementMode?: SpaceMode;
    arrangeEmpty?: boolean;
};
const PICKER_TABS = [
    { id: "mine", name: "My Apps", icon: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M5 20a7 7 0 0 1 14 0" },
    { id: "browse", name: "Apps", icon: CHROME.gridadd }
] as const;
function runtimeKeyOf(row: PickerTool): string | undefined {
    if (row.runtimeKey)
        return row.runtimeKey;
    if (row.kind)
        return BASE_KEY_OF[row.kind];
    return undefined;
}
export function Picker(props: Props) {
    const [tab, setTab] = useState<"mine" | "browse">(props.initialTab === "mine" ? "mine" : "browse");
    const [group, setGroup] = useState<PickerGroup | "all">("all");
    const [creating, setCreating] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);
    const beginDrag = usePickerDrag<Drag>(!!props.mobile, props.onBeginDrag);
    const freeRows = useMemo(() => PICKER_TOOLS.filter((row) => !row.widget && (row.kind || (row.runtimeKey && OSS_ALLOWED(row.runtimeKey)))), []);
    const groups = useMemo(() => PICKER_GROUPS.filter((g) => g.id !== "mine" && freeRows.some((row) => row.group === g.id)), [freeRows]);
    if (props.open === false)
        return null;
    const q = props.query.trim().toLocaleLowerCase();
    const matches = (text: string) => !q || text.toLocaleLowerCase().includes(q);
    const visibleTools = props.tools.filter((tool) => matches(tool.name));
    const visibleCatalog = freeRows.filter((row) => (group === "all" || q.length > 0 || row.group === group) && matches(`${row.name} ${row.line} ${row.category}`));
    const addCatalogRow = async (row: PickerTool) => {
        if (creating)
            return;
        const kind = row.kind ?? (row.runtimeKey ? LEGACY_KEYS[row.runtimeKey]?.kind : undefined);
        if (kind) {
            setCreating(true);
            try {
                await props.onCreate({ kind, preset: row.preset ?? DEFAULT_PRESET[kind], name: row.name });
            }
            finally {
                setCreating(false);
            }
        }
        else if (row.runtimeKey) {
            props.onAdd(row.runtimeKey);
        }
    };
    return (<>
      <div className="tw-drawer-veil" style={props.dragging ? { visibility: "hidden", pointerEvents: "none" } : undefined} onClick={props.onClose} aria-hidden="true"/>
      <div tabIndex={-1} inert={props.dragging || undefined} style={props.dragging ? { visibility: "hidden", pointerEvents: "none" } : undefined} className="tw-picker tw-picker-tabs" role="dialog" aria-label="Add to your Space" onKeyDown={(e) => {
            if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                props.onClose();
            }
        }}>
        <header data-picker-heading className={`tw-phead${props.mobile ? " mobile-slide-head" : ""}`}>
          {props.mobile && props.onBack && (<button type="button" className="mobile-slide-back" aria-label="Back to menu" onClick={props.onBack}>
              <WIcon d={CHROME.back}/>
            </button>)}
          <PickerHeading />
          <div className="tw-phead-actions">
            <button type="button" className="tw-pclose" aria-label="Close" onClick={props.onClose}>
              <WIcon d={CHROME.close}/>
            </button>
          </div>
        </header>
        <PickerHint mobile={props.mobile}/>
        <PickerTabBar tabs={PICKER_TABS} value={tab} onChange={(next) => {
            setTab(next);
            props.onInitialTabChange?.(next);
            props.setQuery("");
        }} label="Add to your Space" idPrefix="picker-tab" controls="picker-tab-content" className="tw-picker-tabbar"/>
        <div className="tw-pbody" id="picker-tab-content" role="tabpanel" aria-labelledby={`picker-tab-${tab}`}>
          <div className="tw-picker-search-row">
            <div className="tw-psearch">
              <WIcon d="M10.5 3a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15M16 16l5 5"/>
              <input ref={inputRef} className="tw-input" aria-label={tab === "mine" ? "Search My Apps" : "Search apps"} placeholder={tab === "mine" ? "Search My Apps…" : "Search apps…"} value={props.query} onChange={(e) => props.setQuery(e.target.value)}/>
              {props.query && (<button type="button" className="tw-pclose" aria-label="Clear search" {...keepKeyboard} onClick={() => {
                props.setQuery("");
                inputRef.current?.focus();
            }}>
                  <WIcon d={CHROME.close}/>
                </button>)}
            </div>
          </div>
          {tab === "browse" && !q && groups.length > 1 && (<ScrollRow className="tw-picker-category-row" contentClassName="tw-picker-categories" selectedKey={group} waitForInitialLayout role="group" aria-label="App categories">
              <button type="button" aria-pressed={group === "all"} {...keepKeyboard} onClick={() => setGroup("all")}>
                All
              </button>
              {groups.map((g) => (<button key={g.id} type="button" aria-pressed={group === g.id} {...keepKeyboard} onClick={() => setGroup(g.id)}>
                  <WIcon d={g.icon}/>
                  <span>{g.name}</span>
                </button>))}
            </ScrollRow>)}
          <div className="tw-pcontent">
            {tab === "mine" ? (visibleTools.length > 0 ? (<div className="tw-picker-list" role="list">
                  {visibleTools.map((tool) => {
                const key = `${BASE_KEY_OF[tool.kind]}:${tool.id}`;
                return (<PickerRow key={tool.id} name={tool.name} icon={<WIcon d={toolIcon(tool.kind, undefined, tool.preset)}/>} art={toolArt(tool.kind, tool.preset)} onPointerDown={(e) => beginDrag(e, { widget: key })} onAdd={() => props.onAdd(key)}/>);
            })}
                </div>) : (<div className="tw-list-empty tw-picker-empty">
                  <WIcon d={CHROME.gridadd}/>
                  <strong>{q ? "No matching apps" : "No saved apps yet"}</strong>
                  <p>{q ? "Try another name." : "Add an app from the Apps tab to get started."}</p>
                </div>)) : visibleCatalog.length > 0 ? (<>
                <div className="tw-picker-list" role="list">
                  {visibleCatalog.map((row) => {
                const key = runtimeKeyOf(row);
                const icon = row.kind
                    ? toolIcon(row.kind, undefined, row.preset)
                    : pickerIcon({ id: row.id, name: row.name, category: row.category, sub: "", description: row.line, runtimeKey: row.runtimeKey });
                return (<PickerRow key={row.id} name={row.name} icon={<WIcon d={icon}/>} art={cardArt(row.id, undefined, row.runtimeKey) ?? toolArt(row.kind)} detail={row.line} busy={creating} onPointerDown={key ? (e) => beginDrag(e, { widget: key }) : undefined} onAdd={() => void addCatalogRow(row)}/>);
            })}
                </div>
                <div className="tw-mine-notice tw-cloud-promo" role="region" aria-label="Itsha Cloud">
                  <span>More apps on Itsha Cloud — AI makers, Vault, sharing, sync and mobile apps</span>
                  <a className="tw-btn tw-btn-sm tw-btn-primary" href="https://itsha.com" target="_blank" rel="noopener" style={{ textDecoration: "none", whiteSpace: "nowrap" }}>
                    Get Itsha Cloud
                  </a>
                </div>
              </>) : (<div className="tw-list-empty tw-picker-empty">
                <WIcon d={CHROME.search}/>
                <strong>No matching apps</strong>
                <p>Try another name or category.</p>
                <button type="button" className="tw-btn tw-btn-sm" onClick={() => { props.setQuery(""); setGroup("all"); }}>
                  Show all apps
                </button>
              </div>)}
          </div>
        </div>
      </div>
    </>);
}
