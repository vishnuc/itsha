type Rate = () => number;
type Draw = (dt: number, now: number) => void;
type Slot = {
    rate: Rate;
    draw: Draw;
    last: number;
    due: number;
    interval: number;
};
const intervalFor = (rate: Rate) => {
    let fps = 30;
    try {
        fps = rate();
    }
    catch { }
    return 1000 / (Number.isFinite(fps) && fps > 0 ? fps : 30);
};
export class SceneClock {
    private slots = new Set<Slot>();
    private timer: ReturnType<typeof setTimeout> | undefined;
    private raf: number | undefined;
    private pumping = false;
    private origin = 0;
    private watchingVisibility = false;
    constructor(private alignToVsync = true) { }
    private isHidden() {
        return typeof document !== "undefined" && document.hidden;
    }
    private onVisibilityChange = () => {
        if (this.isHidden()) {
            this.cancelWake();
            return;
        }
        if (!this.slots.size)
            return;
        const now = performance.now();
        this.origin = now;
        for (const slot of this.slots) {
            slot.last = now;
            slot.due = this.phaseAfter(now, slot.interval);
        }
        if (!this.pumping && this.raf === undefined) {
            this.cancelWake();
            this.wake();
        }
    };
    private syncVisibilityWatch() {
        if (typeof document === "undefined")
            return;
        if (this.slots.size && !this.watchingVisibility) {
            document.addEventListener("visibilitychange", this.onVisibilityChange);
            this.watchingVisibility = true;
        }
        else if (!this.slots.size && this.watchingVisibility) {
            document.removeEventListener("visibilitychange", this.onVisibilityChange);
            this.watchingVisibility = false;
        }
    }
    private phaseAfter(now: number, interval: number) {
        return this.origin + (Math.floor((now - this.origin) / interval) + 1) * interval;
    }
    add(rate: Rate, draw: Draw): () => void {
        const now = performance.now(), interval = intervalFor(rate);
        if (!this.slots.size)
            this.origin = now;
        const slot: Slot = { rate, draw, last: now, due: this.phaseAfter(now, interval), interval };
        this.slots.add(slot);
        this.syncVisibilityWatch();
        if (!this.pumping && this.raf === undefined && !this.isHidden()) {
            this.cancelWake();
            this.wake();
        }
        return () => {
            this.slots.delete(slot);
            if (!this.slots.size) {
                this.cancelWake();
                this.syncVisibilityWatch();
            }
        };
    }
    private cancelWake() {
        if (this.timer !== undefined)
            clearTimeout(this.timer);
        if (this.raf !== undefined)
            cancelAnimationFrame(this.raf);
        this.timer = this.raf = undefined;
    }
    private wake() {
        if (this.timer !== undefined || this.raf !== undefined || !this.slots.size || this.isHidden())
            return;
        let due = Infinity;
        for (const slot of this.slots)
            due = Math.min(due, slot.due);
        const vsync = this.alignToVsync && typeof requestAnimationFrame === "function";
        const delay = due - performance.now() - (vsync ? 18 : 0);
        const request = () => {
            if (!this.slots.size || this.isHidden())
                return;
            if (vsync) {
                try {
                    this.raf = requestAnimationFrame(this.pump);
                    return;
                }
                catch {
                    this.alignToVsync = false;
                    this.wake();
                    return;
                }
            }
            this.pump(performance.now());
        };
        if (vsync && delay <= 0)
            request();
        else
            this.timer = setTimeout(() => {
                this.timer = undefined;
                request();
            }, Math.max(0, Math.ceil(delay)));
    }
    private pump = (timestamp: number) => {
        this.raf = undefined;
        if (this.isHidden())
            return;
        this.pumping = true;
        try {
            const now = Math.max(timestamp, 0);
            for (const slot of this.slots) {
                if (now + .5 < slot.due)
                    continue;
                const elapsed = Math.max(0, now - slot.last);
                const dt = (elapsed > 10000 ? slot.interval : elapsed) / 1000;
                slot.last = now;
                try {
                    slot.draw(dt, now);
                    const interval = intervalFor(slot.rate);
                    slot.due += Math.max(1, Math.floor((now - slot.due) / interval) + 1) * interval;
                    slot.interval = interval;
                }
                catch {
                    this.slots.delete(slot);
                }
            }
        }
        finally {
            this.pumping = false;
            this.syncVisibilityWatch();
            this.wake();
        }
    };
}
