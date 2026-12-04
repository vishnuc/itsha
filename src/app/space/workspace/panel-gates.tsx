"use client";
import type { ReactNode } from "react";
import { onDemand } from "./on-demand.tsx";
import PanelLoader from "./PanelLoader.tsx";
import { withSharedBodyStyles } from "./bodies/shared-style-loaders.ts";
import { warmBodies } from "./bodies/loaders.ts";
import { WIcon } from "./WIcon.tsx";
import { CHROME } from "./icons.ts";
import { connectionOffline } from "./connection-status.ts";
function Fallback({ name, failed, retry }: {
    name?: string;
    failed: boolean;
    retry: () => void;
}) {
    if (!failed)
        return <PanelLoader name={name}/>;
    return <div className="twe" role="status"><WIcon d={CHROME.warn}/>
    <p>{connectionOffline() ? `Offline. ${name ?? "This app"} will load when you’re back online.` : `${name ?? "This app"} didn’t load.`}</p>
    {!connectionOffline() && <small>Retry, or reload the page if the app updated.</small>}
    <button type="button" className="tw-btn" onClick={retry}>Retry</button>
  </div>;
}
export const NewAppBoundary = onDemand<{
    children: ReactNode;
}>(() => withSharedBodyStyles(() => import("./bodies/NewAppBoundary.tsx")), () => true, (_, failed, retry) => <Fallback failed={failed} retry={retry}/>);
export const ToolHome = onDemand<{
    wkey: string;
    name?: string;
}>(() => withSharedBodyStyles(() => import("./bodies/ToolHome.tsx"), undefined, true), () => true, ({ name }, failed, retry) => <Fallback name={name} failed={failed} retry={retry}/>);
export function preloadWidgetBodies(keys: Iterable<string>, includeHome = true, early = false): Promise<void> {
    const gate = early ? NewAppBoundary.preloadEarly() : NewAppBoundary.preload();
    const home = includeHome ? early ? ToolHome.preloadEarly() : ToolHome.preload() : undefined;
    return Promise.all([warmBodies(keys), gate, home]).then(() => undefined);
}
