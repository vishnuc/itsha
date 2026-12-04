import { isPanel, singlePanel, type LayoutNode } from "./tree.ts";
import "./skeleton.css";
function Cells({ node }: {
    node: LayoutNode;
}) {
    if (isPanel(node))
        return <div className="sk-panel"/>;
    return (<div className={`sk-split ${node.dir}`}>
      {node.kids.map((k, i) => (<div className="sk-cell" key={k.uid} style={{ flexGrow: node.sizes[i] }}>
          <Cells node={k}/>
        </div>))}
    </div>);
}
export function Skeleton({ layout, tiled }: {
    layout: LayoutNode | null;
    tiled: boolean;
}) {
    return (<div className="sk" aria-hidden="true">
      
      <div className="sk-bar">
        <i className="sk-avatar"/>
        <i className="sk-chip"/>
        <i className="sk-btn"/>
        <span className="sk-spacer"/>
        <i className="sk-btn"/>
      </div>
      
      <div className="sk-area" data-single-tile={tiled && singlePanel(layout) ? "" : undefined}>{layout && tiled ? <Cells node={layout}/> : null}</div>
      
      <div className="sk-mt"/>
    </div>);
}
