import type { SceneCanvas } from "./runtime.ts";
export type Preparation = {
    readonly signal: AbortSignal;
    check(): void;
    checkpoint(): Promise<void>;
    due(): boolean;
    own<T extends SceneCanvas>(canvas: T): T;
};
const cancelled = Symbol("cancelled scene preparation");
type Queued = {
    start(): Promise<void>;
    cancel(): void;
};
const waiting: Queued[] = [];
let running = false;
function nextJob() {
    if (running)
        return;
    const next = waiting.shift();
    if (!next)
        return;
    running = true;
    void next.start().catch(() => { }).finally(() => { running = false; nextJob(); });
}
export function preparation(owner: SceneCanvas) {
    let active: Queued | undefined;
    const cancel = () => { active?.cancel(); active = undefined; };
    return {
        cancel,
        run(work: (job: Preparation) => Promise<void>) {
            cancel();
            const controller = new AbortController();
            const check = () => {
                if (controller.signal.aborted)
                    throw cancelled;
            };
            let last = 0;
            const owned = new Set<SceneCanvas>();
            let resolve: () => void = () => { };
            const promise = new Promise<void>(done => { resolve = done; });
            const job: Preparation = {
                signal: controller.signal,
                check,
                own(canvas) { owned.add(canvas); return canvas; },
                due: () => performance.now() - last >= 8,
                async checkpoint() {
                    check();
                    await new Promise<void>(done => setTimeout(done, 0));
                    check();
                    last = performance.now();
                },
            };
            const entry: Queued = {
                async start() {
                    try {
                        await job.checkpoint();
                        await work(job);
                    }
                    catch (error) {
                        releaseCanvases([...owned]);
                        if (error !== cancelled && !controller.signal.aborted)
                            owner.dispatchEvent(new Event("live-scene-failed"));
                    }
                    finally {
                        owned.clear();
                        if (active === entry)
                            active = undefined;
                        resolve();
                    }
                },
                cancel() {
                    controller.abort();
                    const index = waiting.indexOf(entry);
                    if (index >= 0) {
                        waiting.splice(index, 1);
                        resolve();
                    }
                },
            };
            active = entry;
            waiting.push(entry);
            nextJob();
            return promise;
        },
    };
}
export function releaseCanvases(...items: unknown[]) {
    for (const item of items) {
        if ((typeof HTMLCanvasElement !== "undefined" && item instanceof HTMLCanvasElement) || (typeof OffscreenCanvas !== "undefined" && item instanceof OffscreenCanvas)) {
            item.width = item.height = 0;
        }
        else if (typeof ImageBitmap !== "undefined" && item instanceof ImageBitmap)
            item.close();
        else if (Array.isArray(item))
            releaseCanvases(...item);
    }
}
