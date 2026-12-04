"use client";
import { useLayoutEffect, useState, type RefObject } from "react";
import { afterBoardMotion, boardMeasurementHeld, boardObserverPriority, boardSettling, navbarMotionRoot } from "../../../board-motion.ts";
export type MonthFit = {
    all: number;
    more: number;
};
export const chipsShown = (count: number, fit: MonthFit) => (count <= fit.all ? count : fit.more);
export function usePlannerMonthFit(calRef: RefObject<HTMLElement | null>, active: boolean, compact: boolean, weeks: number, cap: number): MonthFit {
    const [fit, setFit] = useState<MonthFit>({ all: cap, more: cap });
    useLayoutEffect(() => {
        const cal = calRef.current;
        const box = cal?.querySelector<HTMLElement>(".pc-days");
        if (!active || !cal || !box)
            return;
        const probe = compact ? null : cal.querySelector<HTMLElement>(".pc-fitprobe");
        const px = (v: string) => parseFloat(v) || 0;
        let last = "", raf = 0, lastH = -1, lastProbeW = -1, lastProbeH = -1;
        const motionRoot = navbarMotionRoot(cal);
        let cancelDeferred = () => { };
        let cachedParts: {
            frame: number;
            chip: number;
            gap: number;
            pill: number;
        } | null = null;
        const run = () => {
            const boxH = box.clientHeight;
            const probeW = probe ? probe.clientWidth : 0;
            const probeH = probe ? probe.clientHeight : 0;
            const probeChanged = (!!probe && !cachedParts) || probeW !== lastProbeW || probeH !== lastProbeH;
            const heightChanged = boxH !== lastH;
            if (!probeChanged && !heightChanged)
                return;
            lastH = boxH;
            const before = cachedParts;
            if (probeChanged) {
                lastProbeW = probeW;
                lastProbeH = probeH;
                const bar = probe?.querySelector<HTMLElement>(".pc-daybar");
                const chip = probe?.querySelector<HTMLElement>(".pc-chip");
                const list = probe?.querySelector<HTMLElement>(".pc-chips");
                const pill = probe?.querySelector<HTMLElement>(".pc-more");
                if (probe && bar && chip && list && pill) {
                    const cell = getComputedStyle(probe);
                    const barCs = getComputedStyle(bar);
                    cachedParts = {
                        frame: px(cell.paddingTop) + px(cell.paddingBottom) + px(cell.borderTopWidth) + px(cell.borderBottomWidth)
                            + bar.getBoundingClientRect().height + px(barCs.marginTop) + px(barCs.marginBottom),
                        chip: chip.getBoundingClientRect().height,
                        gap: px(getComputedStyle(list).rowGap),
                        pill: pill.getBoundingClientRect().height + px(getComputedStyle(pill).marginTop),
                    };
                    const rowMin = `${Math.ceil(cachedParts.frame + cachedParts.chip + cachedParts.gap + cachedParts.pill)}px`;
                    if (box.style.getPropertyValue("--pc-row-min") !== rowMin)
                        box.style.setProperty("--pc-row-min", rowMin);
                }
                else {
                    cachedParts = null;
                    if (box.style.getPropertyValue("--pc-row-min"))
                        box.style.removeProperty("--pc-row-min");
                }
            }
            const parts = cachedParts;
            if (!heightChanged && (before === parts || (before && parts
                && before.frame === parts.frame && before.chip === parts.chip
                && before.gap === parts.gap && before.pill === parts.pill)))
                return;
            const top = box.scrollTop;
            if (box.style.gridAutoRows)
                box.style.gridAutoRows = "";
            const h = box.clientHeight;
            const row = box.querySelector<HTMLElement>(".pc-day")?.offsetHeight ?? 0;
            if (h && row && box.scrollHeight > h + 1) {
                const next = `${h / Math.max(1, Math.floor((h + 0.5) / row))}px`;
                box.style.gridAutoRows = next;
                box.scrollTop = last ? Math.round(top / parseFloat(last)) * parseFloat(next) : top;
                last = next;
            }
            else {
                last = "";
            }
            if (!parts)
                return;
            const room = (box.querySelector<HTMLElement>(".pc-day")?.getBoundingClientRect().height ?? 0) - parts.frame + 0.5;
            let all = 0, more = 0;
            for (let k = 1; k <= cap; k++) {
                if (k * parts.chip + (k - 1) * parts.gap <= room)
                    all = k;
                if (k * (parts.chip + parts.gap) + parts.pill <= room)
                    more = k;
            }
            setFit(old => (old.all === all && old.more === more ? old : { all, more }));
        };
        const schedule = () => {
            if (boardSettling(motionRoot)) {
                cancelAnimationFrame(raf);
                raf = 0;
                cancelDeferred();
                run();
            }
            else if (!raf) {
                raf = requestAnimationFrame(() => {
                    raf = 0;
                    cancelDeferred();
                    cancelDeferred = afterBoardMotion(motionRoot, run, 2);
                });
            }
        };
        if (boardMeasurementHeld(cal))
            cancelDeferred = afterBoardMotion(motionRoot, run, 2);
        else
            run();
        const ro = new ResizeObserver(schedule);
        boardObserverPriority(ro, 2, true);
        ro.observe(box);
        if (probe)
            ro.observe(probe);
        return () => {
            cancelDeferred();
            cancelAnimationFrame(raf);
            ro.disconnect();
            box.style.gridAutoRows = "";
            box.style.removeProperty("--pc-row-min");
        };
    }, [calRef, active, compact, weeks, cap]);
    return active && !compact ? fit : { all: cap, more: cap };
}
