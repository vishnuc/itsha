"use client";
import { useEffect, useRef } from "react";
import { mountLiveCanvas } from "./live-canvas.ts";
export function GalaxyField({ art = false }: {
    art?: boolean;
} = {}) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas)
            return;
        return mountLiveCanvas(canvas, null, { wallpaper: !art, dprCap: 1.5, workerScene: "galaxy",
            loadBuild: () => import("./scene-fields/galaxy.ts").then(scene => scene.buildScene) });
    }, [art]);
    return <div className="tw-live tw-galaxy-live" data-live="galaxy" aria-hidden="true">
    <canvas ref={canvasRef} className="tw-galaxy-canvas" data-presentation-pending=""/>
  </div>;
}
