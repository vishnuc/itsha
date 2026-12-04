"use client";
import { createElement, PureComponent, type ComponentType } from "react";
import { hasBody, loadBody, loaderKey, readyBody } from "./loaders.ts";
export { hasBody, warmBodies } from "./loaders.ts";
import { onDemand } from "../on-demand.tsx";
import PanelLoader from "../PanelLoader.tsx";
import type { Local_23d6d9165994 } from "../../../../local/adapters/unit_6447641c36e2c575.ts";
export type BodyProps = {
    wkey: string;
    local_c08c6acfff81?: Local_23d6d9165994;
};
type BodyType = ComponentType<BodyProps>;
const CACHE = new Map<string, BodyType>();
export function bodyFor(key: string): BodyType | null {
    const base = loaderKey(key);
    if (!hasBody(base))
        return null;
    let Body = CACHE.get(base);
    if (!Body) {
        Body = readyBody(base) ?? onDemand<BodyProps>(() => loadBody(base), () => true, (_props, failed) => {
            if (failed)
                throw Error(`Could not load app body "${base}".`);
            return createElement(PanelLoader);
        }, () => readyBody(base));
        CACHE.set(base, Body);
    }
    return Body;
}
export class ResolvedBody extends PureComponent<BodyProps & {
    bodyKey?: string;
}> {
    render() { const Body = bodyFor(this.props.bodyKey ?? this.props.wkey); return Body ? createElement(Body, { wkey: this.props.wkey, local_c08c6acfff81: this.props.local_c08c6acfff81 }) : null; }
}
export function forgetBody(key: string) {
    CACHE.delete(loaderKey(key));
    if (loaderKey(key) === "notes")
        CACHE.delete("voice-notes");
}
