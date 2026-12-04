"use client";
import { WIcon } from "./WIcon.tsx";
import { byKey } from "./modules.ts";
import { isPanel, type LayoutNode, type Preview } from "./tree.ts";
function GhostNode({ node, p }: {
    node: LayoutNode;
    p: Preview;
}) {
    if (isPanel(node)) {
        const isNew = node.uid === p.newUid;
        const isRecv = node.uid === p.receivingUid;
        const strip = p.strip && p.strip.uid === node.uid ? p.strip : null;
        const tabs = strip ? strip.tabs : node.tabs;
        const hot = strip ? strip.tid : p.newTid;
        return (<div className={`ghp${isNew || isRecv ? " new" : ""}`}>
        <div className="ghp-chips" data-ghstrip={strip ? strip.uid : undefined}>
          {tabs.map((t) => {
                const m = byKey(t.w);
                return (<span key={t.tid} className={`ghp-chip${t.tid === hot ? " new" : ""}`}>
                <WIcon d={m?.icon} className="ghp-chip-ic"/>
                {m?.name || t.w}
              </span>);
            })}
        </div>
      </div>);
    }
    return (<div className={`ghs ${node.dir}`}>
      {node.kids.map((k, i) => (<div key={k.uid} className="ghc" style={{ flexGrow: node.sizes[i] }}>
          <GhostNode node={k} p={p}/>
        </div>))}
    </div>);
}
export function Ghost({ preview, singleTile = false }: {
    preview: Preview;
    singleTile?: boolean;
}) {
    if (!preview.layout)
        return null;
    return (<div className="tw-ghost" data-single-tile={singleTile ? "" : undefined}>
      <GhostNode node={preview.layout} p={preview}/>
    </div>);
}
