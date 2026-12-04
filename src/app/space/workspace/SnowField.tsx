"use client";
import { useEffect, useRef } from "react";
import { mountLiveCanvas } from "./live-canvas.ts";
export function SnowField({ art = false }: {
    art?: boolean;
} = {}) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas)
            return;
        return mountLiveCanvas(canvas, null, { wallpaper: !art, dprCap: 1, workerScene: "snow",
            loadBuild: () => import("./scene-fields/snow.ts").then(scene => scene.buildScene) });
    }, [art]);
    return (<div className="tw-live tw-field-live" data-live="snow" aria-hidden="true">
      <canvas ref={canvasRef} className="tw-field-canvas" data-presentation-pending=""/>
    </div>);
}
