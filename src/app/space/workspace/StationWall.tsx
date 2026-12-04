"use client";
import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { mountLiveCanvas } from "./live-canvas.ts";
import { subscribePlayback } from "./audio/playback-hub.ts";
import { liveStation, stationLevelSource } from "./audio/focus-music/focus-station.ts";
import { focusSceneOfWall, isPhotoFocusScene } from "./audio/focus-music/genres.ts";
import { NAVBAR_MOTION_START, NAVBAR_MOTION_END, navbarMotionRoot, navbarFlightPending, boardSettling, afterBoardMotion } from "./board-motion.ts";
const LEVELS = {
    read: stationLevelSource.levels,
    playing: () => liveStation()?.live.state === "playing",
    subscribe: subscribePlayback,
};
const viewOf = (host: Element) => (host.classList.contains("tw") && host.querySelector(".tw-area")) || host;
function useCentred(layer: RefObject<HTMLDivElement | null>, base: RefObject<HTMLDivElement | null>) {
    useLayoutEffect(() => {
        const el = layer.current, host = el?.parentElement;
        if (!el || !host)
            return;
        const view = viewOf(host);
        const navRoot = navbarMotionRoot(host);
        let frame = 0;
        let deferred = false;
        let cancelDeferred = () => { };
        const place = () => {
            frame = 0;
            const H = host.getBoundingClientRect(), V = view.getBoundingClientRect();
            if (!H.width || !H.height || !V.width || !V.height)
                return;
            const cx = V.left + V.width / 2 - H.left, cy = V.top + V.height / 2 - H.top;
            const hw = Math.max(cx, H.width - cx), hh = Math.max(cy, H.height - cy);
            const set = (k: string, v: number) => {
                const next = `${Math.round(v)}px`;
                if (el.style.getPropertyValue(k) !== next)
                    el.style.setProperty(k, next);
                const still = base.current;
                if (still && still.style.getPropertyValue(k) !== next)
                    still.style.setProperty(k, next);
            };
            set("--fm-l", cx - hw);
            set("--fm-t", cy - hh);
            set("--fm-w", hw * 2);
            set("--fm-h", hh * 2);
            set("--fm-cx", cx);
            set("--fm-cy", cy);
        };
        const later = () => {
            if (navbarFlightPending(navRoot) || boardSettling(navRoot)) {
                if (frame) {
                    cancelAnimationFrame(frame);
                    frame = 0;
                }
                if (!deferred) {
                    deferred = true;
                    cancelDeferred = afterBoardMotion(navRoot, () => { deferred = false; place(); }, 3);
                }
            }
            else if (!frame)
                frame = requestAnimationFrame(place);
        };
        const sizes = new ResizeObserver(later);
        sizes.observe(host);
        if (view !== host)
            sizes.observe(view);
        let nav = "";
        const navKey = () => `${(host as HTMLElement).dataset.navbarPosition}:${(host as HTMLElement).dataset.navSide}:${host.classList.contains("tw-nav-hidden")}`;
        nav = navKey();
        const moves = new MutationObserver(() => {
            const next = navKey();
            if (next !== nav) {
                nav = next;
                later();
            }
        });
        moves.observe(host, { attributes: true, attributeFilter: ["data-navbar-position", "data-nav-side", "class"] });
        const hold = () => {
            if (frame) {
                cancelAnimationFrame(frame);
                frame = 0;
            }
        };
        navRoot?.addEventListener(NAVBAR_MOTION_START, hold);
        navRoot?.addEventListener(NAVBAR_MOTION_END, later);
        if (navbarFlightPending(navRoot) || boardSettling(navRoot))
            later();
        else
            place();
        return () => {
            sizes.disconnect();
            moves.disconnect();
            cancelDeferred();
            hold();
            navRoot?.removeEventListener(NAVBAR_MOTION_START, hold);
            navRoot?.removeEventListener(NAVBAR_MOTION_END, later);
        };
    }, [layer, base]);
}
export function StationWall({ wall }: {
    wall: string;
}) {
    const layer = useRef<HTMLDivElement>(null), base = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null), still = useRef<HTMLCanvasElement>(null);
    useCentred(layer, base);
    const scene = focusSceneOfWall(wall);
    const photo = scene ? isPhotoFocusScene(scene) : false;
    useEffect(() => {
        const target = canvas.current;
        if (!target || !scene)
            return;
        return mountLiveCanvas(target, null, {
            loadBuild: () => import("./scene-fields/station.ts").then(module => context => module.buildStationScene(context, scene)),
            dprCap: photo ? 1 : 2, workerScene: `fm-${scene}`, levelSource: LEVELS,
            staticBackdrop: photo ? undefined : still.current ?? undefined,
        });
    }, [scene, photo]);
    if (!scene)
        return null;
    return <>
    {!photo && <div ref={base} className="tw-station-static" aria-hidden="true">
      <canvas ref={still} className="fm-canvas"/>
    </div>}
    <div ref={layer} className="tw-live tw-station-live" data-live={wall} data-photo={photo ? "1" : undefined} aria-hidden="true">
      <canvas ref={canvas} className="fm-canvas" data-presentation-pending=""/>
    </div>
  </>;
}
