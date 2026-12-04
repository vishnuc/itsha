"use client";
import type { Region } from "./zones.ts";
export type ZoneMapData = {
    hit: number;
    zones: (Region & {
        noop?: boolean;
    })[];
};
export function ZoneMap({ map }: {
    map: ZoneMapData;
}) {
    return (<div className={`tw-zmap k-${map.zones[map.hit]?.kind || "tab"}`}>
      {map.zones.map((q, i) => (<i key={`${q.kind}-${q.side}-${i}`} className={`zr zr-${q.kind}${q.side === q.kind ? "" : ` zr-${q.side}`}${i === map.hit ? " on" : ""}${q.noop ? " noop" : ""}`} style={{ left: q.x, top: q.y, width: q.w, height: q.h }}/>))}
    </div>);
}
