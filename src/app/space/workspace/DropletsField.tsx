"use client";
import { useEffect, useRef } from "react";
import { mountLiveCanvas } from "./live-canvas.ts";
import { preparedPhotoSrc } from "./useWallpaperReady.ts";
export function DropletsField({ art = false }: {
    art?: boolean;
} = {}) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas)
            return;
        return mountLiveCanvas(canvas, null, { wallpaper: !art, dprCap: 1.25, workerScene: "droplets", photoSource: preparedPhotoSrc,
            loadBuild: () => import("./scene-fields/droplets.ts").then(scene => context => scene.buildScene(context, preparedPhotoSrc)) });
    }, [art]);
    return (<div className="tw-live tw-field-live" data-live="droplets" aria-hidden="true">
      <canvas ref={canvasRef} className="tw-field-canvas" data-presentation-pending=""/>
    </div>);
}
