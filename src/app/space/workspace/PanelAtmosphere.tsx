"use client";
import { lazy, Suspense, useEffect, useRef } from "react";
import { isSceneWall, type Wallpaper } from "./appearance-state.ts";
import { useWallpaperReady } from "./useWallpaperReady.ts";
const fields = {
    rain: lazy(() => import("./RainField.tsx").then(m => ({ default: m.RainField }))),
    galaxy: lazy(() => import("./GalaxyField.tsx").then(m => ({ default: m.GalaxyField }))),
    snow: lazy(() => import("./SnowField.tsx").then(m => ({ default: m.SnowField }))),
    droplets: lazy(() => import("./DropletsField.tsx").then(m => ({ default: m.DropletsField }))),
};
const SceneField = lazy(() => import("./SceneField.tsx").then(m => ({ default: m.SceneField })));
const StationWall = lazy(() => import("./StationWall.tsx").then(m => ({ default: m.StationWall })));
export default function PanelAtmosphere({ wall, soundSrc, dark = true }: {
    wall: Wallpaper;
    soundSrc: string;
    dark?: boolean;
}) {
    const ready = useWallpaperReady(wall, dark), audio = useRef<HTMLAudioElement>(null);
    useEffect(() => {
        const element = audio.current;
        if (!element || !soundSrc)
            return;
        element.src = soundSrc;
        element.loop = true;
        element.volume = .45;
        let disposed = false;
        const play = () => {
            if (!disposed)
                void element.play().catch(() => { });
        };
        void element.play().catch(() => {
            if (disposed)
                return;
            window.addEventListener('pointerdown', play, { once: true });
            window.addEventListener('keydown', play, { once: true });
        });
        return () => { disposed = true; element.pause(); element.removeAttribute('src'); window.removeEventListener('pointerdown', play); window.removeEventListener('keydown', play); };
    }, [soundSrc]);
    const Field = fields[wall as keyof typeof fields];
    return <><audio ref={audio} hidden/>{ready && Field && <Suspense fallback={null}><Field /></Suspense>}
    {ready && wall.startsWith('fm-') && <Suspense fallback={null}><StationWall key={wall} wall={wall}/></Suspense>}
    {ready && isSceneWall(wall) && <Suspense fallback={null}><SceneField key={wall} wall={wall}/></Suspense>}</>;
}
