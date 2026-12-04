"use client";
import { useEffect, useRef } from "react";
import type { SceneWallpaper } from "./appearance-state.ts";
import { mountLiveCanvas, type LiveScene } from "./live-canvas.ts";
type SceneModule = {
    buildScene: (context: CanvasRenderingContext2D) => LiveScene;
};
const SCENES: Record<SceneWallpaper, () => Promise<SceneModule>> = {
    blossom: () => import("./scene-fields/blossom.ts"),
    leaves: () => import("./scene-fields/leaves.ts"),
    mist: () => import("./scene-fields/mist.ts"),
    lotus: () => import("./scene-fields/lotus.ts"),
    starfall: () => import("./scene-fields/starfall.ts"),
    aurora: () => import("./scene-fields/aurora.ts"),
    fireflies: () => import("./scene-fields/fireflies.ts"),
    lanterns: () => import("./scene-fields/lanterns.ts"),
    clouds: () => import("./scene-fields/clouds.ts"),
    reef: () => import("./scene-fields/reef.ts"),
};
export function SceneField({ wall, art = false }: {
    wall: SceneWallpaper;
    art?: boolean;
}) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas)
            return;
        const dprCap = ["lotus", "starfall", "aurora", "lanterns", "reef"].includes(wall) ? 2 : 1;
        return mountLiveCanvas(canvas, null, { wallpaper: !art, dprCap, workerScene: wall,
            loadBuild: () => SCENES[wall]().then(scene => scene.buildScene) });
    }, [wall, art]);
    return (<div className="tw-live tw-field-live" data-live={wall} aria-hidden="true">
      <canvas ref={canvasRef} className="tw-field-canvas" data-presentation-pending=""/>
    </div>);
}
