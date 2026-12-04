import { APP_ART_SPRITE } from "./app-art.ts";
import { APP_LINE_IDS, APP_LINE_SPRITE } from "./app-line.ts";
import { ART_TONES } from "./art-tones.ts";
import "./app-art.css";
import "./app-art-palette.css";
const LINE_STYLE = { fill: "none", stroke: "currentColor", strokeWidth: 1.25, strokeLinecap: "round", strokeLinejoin: "round" } as const;
export function AppArt({ id, className = "", mode = "tile", solid = false }: {
    id: string;
    className?: string;
    mode?: "tile" | "glyph";
    solid?: boolean;
}) {
    if (mode === "glyph" && APP_LINE_IDS.has(id))
        return <svg className={`app-art${className ? ` ${className}` : ""}`} data-art-mode="glyph" data-art-line={solid ? "solid" : ""} viewBox="0 0 24 24" style={LINE_STYLE} aria-hidden="true" focusable="false">
    
    <use href={`${APP_LINE_SPRITE}#l-${id}`} width="24" height="24" opacity={solid ? 0 : 1}/>
    <use href={`${APP_LINE_SPRITE}#s-${id}`} width="24" height="24" opacity={solid ? 1 : 0}/>
  </svg>;
    return <svg className={`app-art${className ? ` ${className}` : ""}`} data-art-mode={mode} data-art-tone={mode === "tile" ? ART_TONES[id] : undefined} viewBox={mode === "glyph" ? "10 10 44 44" : "0 0 64 64"} aria-hidden="true" focusable="false">
    <use href={`${APP_ART_SPRITE}#art-${id}`} width="64" height="64"/>
  </svg>;
}
