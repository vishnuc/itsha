import { bootSnapshot, subscribeBoot } from "./boot-state.ts";
export function afterBoardIdle(run: () => void, delay = 500): () => void {
    let timer = 0, idle = 0, stopped = false;
    const cancel = () => {
        clearTimeout(timer);
        timer = 0;
        if (idle)
            window.cancelIdleCallback?.(idle);
        idle = 0;
    };
    const stop = () => {
        stopped = true;
        cancel();
        unsubscribe();
        document.removeEventListener("visibilitychange", schedule);
    };
    const schedule = () => {
        if (stopped || bootSnapshot().phase !== "done" || document.hidden || timer || idle)
            return;
        timer = window.setTimeout(() => {
            timer = 0;
            if (document.hidden || stopped)
                return;
            const start = () => {
                idle = 0;
                if (document.hidden || stopped)
                    return;
                stop();
                run();
            };
            if (window.requestIdleCallback)
                idle = window.requestIdleCallback(start, { timeout: 2000 });
            else
                start();
        }, delay);
    };
    const unsubscribe = subscribeBoot(schedule);
    document.addEventListener("visibilitychange", schedule);
    schedule();
    return stop;
}
