"use client";
import { useEffect, useRef } from "react";
import { mountLiveCanvas } from "./live-canvas.ts";
export function RainField({ art = false }: {
    art?: boolean;
} = {}) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas)
            return;
        return mountLiveCanvas(canvas, null, { wallpaper: !art, dprCap: 1, workerScene: "rain",
            loadBuild: () => import("./scene-fields/rain.ts").then(scene => scene.buildScene) });
    }, [art]);
    return (<div className="tw-live tw-rain-live" data-live="rain" aria-hidden="true">
      <canvas ref={canvasRef} className="tw-rain-canvas" data-presentation-pending=""/>
    </div>);
}
