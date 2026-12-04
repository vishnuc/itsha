"use client";
export const NAVBAR_MOTION_START = "itsha-navbar-motion-start";
export const NAVBAR_MOTION_END = "itsha-navbar-motion-end";
export const BOARD_MOTION_DRAINED = "itsha-board-motion-drained";
const BUDGET = 6;
type Scope = (target: Element) => boolean;
type Flight = {
    active: boolean;
    ready: boolean;
    contains: Scope;
};
type Deferred = {
    entry: ResizeObserverEntry;
    root: HTMLElement;
};
type ObserverState = {
    observer: ResizeObserver;
    callback: ResizeObserverCallback;
    entries: Map<Element, Deferred>;
    priority: number;
    cost: number;
    exclusive: boolean;
};
type Job = {
    root: HTMLElement;
    work: () => void;
    priority: number;
    exclusive: boolean;
};
type Gate = {
    flights: Map<HTMLElement, Flight>;
    observers: WeakMap<ResizeObserver, ObserverState>;
    pending: Set<ObserverState>;
    jobs: Set<Job>;
    frame: number;
    lateFrames: number;
    installed: boolean;
    receive?: (state: ObserverState, entries: ResizeObserverEntry[]) => void;
};
const newGate = (): Gate => ({ flights: new Map(), observers: new WeakMap(), pending: new Set(), jobs: new Set(), frame: 0, lateFrames: 0, installed: false });
const browser = typeof document === "undefined" ? undefined : window as Window & {
    __itshaBoardMotion?: Gate;
};
const gate = browser ? (browser.__itshaBoardMotion ??= newGate()) : newGate();
export function navbarMotionRoot(el: Element | null) {
    return el?.closest<HTMLElement>(".tw-unified-nav") ?? null;
}
export const boardMotionActive = (root: HTMLElement | null | undefined) => !!root && gate.flights.get(root)?.active === true;
export const navbarFlightPending = boardMotionActive;
export const navbarLayoutMoving = () => {
    for (const flight of gate.flights.values())
        if (flight.active)
            return true;
    return false;
};
export const boardSettling = (root: HTMLElement | null | undefined) => !!root && gate.flights.get(root)?.active === false;
export const boardMotionWorkPending = () => gate.flights.size > 0;
function movingRoot(target: Element): HTMLElement | undefined {
    for (const [root, flight] of gate.flights) {
        if (!root.contains(target) || !flight.contains(target))
            continue;
        if (root.hasAttribute("data-keyboard") && target.closest("[data-kb-host]"))
            continue;
        return root;
    }
}
export const boardMeasurementHeld = (target: Element | null) => !!target && gate.flights.size > 0 && !!movingRoot(target);
function updatePending(state: ObserverState) {
    if (state.entries.size)
        gate.pending.add(state);
    else
        gate.pending.delete(state);
}
function receive(state: ObserverState, entries: ResizeObserverEntry[]) {
    if (!gate.flights.size && !state.entries.size) {
        state.callback.call(state.observer, entries, state.observer);
        return;
    }
    const live: ResizeObserverEntry[] = [];
    for (const entry of entries) {
        const root = movingRoot(entry.target);
        if (root)
            state.entries.set(entry.target, { entry, root });
        else {
            state.entries.delete(entry.target);
            live.push(entry);
        }
    }
    updatePending(state);
    if (live.length)
        state.callback.call(state.observer, live.length === entries.length ? entries : live, state.observer);
    if (gate.pending.has(state))
        scheduleDrain();
}
gate.receive = receive;
export function installBoardMotion() {
    if (!browser || gate.installed || typeof window.ResizeObserver !== "function")
        return;
    const Native = window.ResizeObserver;
    class BoardResizeObserver extends Native {
        constructor(callback: ResizeObserverCallback) {
            if (typeof callback !== "function")
                throw new TypeError("ResizeObserver callback must be a function");
            super((entries, observer) => {
                const state = gate.observers.get(observer);
                if (state)
                    gate.receive?.(state, entries);
            });
            gate.observers.set(this, { observer: this, callback, entries: new Map(), priority: 0, cost: 2, exclusive: false });
        }
        unobserve(target: Element) {
            super.unobserve(target);
            const state = gate.observers.get(this);
            if (state) {
                state.entries.delete(target);
                updatePending(state);
            }
        }
        disconnect() {
            super.disconnect();
            const state = gate.observers.get(this);
            if (state) {
                state.entries.clear();
                updatePending(state);
            }
        }
    }
    window.ResizeObserver = BoardResizeObserver;
    gate.installed = true;
}
export function boardObserverPriority(observer: ResizeObserver, priority: number, exclusive = false) {
    const state = gate.observers.get(observer);
    if (state) {
        state.priority = priority;
        state.exclusive = exclusive;
    }
}
export function afterBoardMotion(root: HTMLElement | null, work: () => void, priority = 0, exclusive = true): () => void {
    if (!root || !gate.flights.has(root)) {
        work();
        return () => { };
    }
    const job = { root, work, priority, exclusive };
    gate.jobs.add(job);
    scheduleDrain();
    return () => { gate.jobs.delete(job); };
}
function scheduleDrain() {
    if (gate.frame)
        return;
    for (const flight of gate.flights.values())
        if (flight.ready && !flight.active) {
            gate.frame = requestAnimationFrame(drain);
            break;
        }
}
function report(error: unknown) {
    if (typeof reportError === "function")
        reportError(error);
    else
        setTimeout(() => { throw error; }, 0);
}
function notifyDrained(root: HTMLElement) {
    (root.isConnected ? root : root.ownerDocument).dispatchEvent(new Event(BOARD_MOTION_DRAINED));
}
function drain(timestamp: number) {
    gate.frame = 0;
    const ready = (root: HTMLElement) => gate.flights.get(root)?.ready === true;
    const start = performance.now();
    const spent = Math.max(0, start - timestamp);
    if (spent >= BUDGET && gate.lateFrames < 2) {
        gate.lateFrames++;
        scheduleDrain();
        return;
    }
    gate.lateFrames = 0;
    const deadline = start + Math.max(1, BUDGET - spent);
    const work: {
        priority: number;
        cost: number;
        exclusive?: boolean;
        run: () => void;
    }[] = [];
    for (const state of gate.pending) {
        if (![...state.entries.values()].some(({ root }) => ready(root)))
            continue;
        work.push({ priority: state.priority, cost: state.cost, exclusive: state.exclusive, run: () => {
                const entries: ResizeObserverEntry[] = [];
                for (const [target, deferred] of state.entries) {
                    if (!ready(deferred.root))
                        continue;
                    state.entries.delete(target);
                    if (target.isConnected && deferred.root.contains(target))
                        entries.push(deferred.entry);
                }
                updatePending(state);
                if (!entries.length)
                    return;
                const before = performance.now();
                try {
                    state.callback.call(state.observer, entries, state.observer);
                }
                finally {
                    state.cost = Math.max(1, performance.now() - before);
                }
            } });
    }
    for (const job of gate.jobs)
        if (ready(job.root))
            work.push({
                priority: job.priority, cost: 1, exclusive: job.exclusive, run: () => {
                    if (ready(job.root) && gate.jobs.delete(job) && job.root.isConnected)
                        job.work();
                },
            });
    work.sort((a, b) => a.priority - b.priority);
    let ran = false;
    for (const item of work) {
        if (ran && (item.exclusive || performance.now() + item.cost > deadline))
            break;
        ran = true;
        try {
            item.run();
        }
        catch (error) {
            report(error);
        }
        if (item.exclusive)
            break;
    }
    for (const [root, flight] of gate.flights) {
        if (!flight.ready || flight.active)
            continue;
        const hasEntries = [...gate.pending].some(state => [...state.entries.values()].some(entry => entry.root === root));
        const hasJobs = [...gate.jobs].some(job => job.root === root);
        if (!hasEntries && !hasJobs && !ran) {
            gate.flights.delete(root);
            notifyDrained(root);
        }
    }
    scheduleDrain();
}
export function beginBoardMotion(root: HTMLElement, scope: Scope = target => !!target.closest(".workspace-tabbed-content,.tw-area")) {
    if (navbarFlightPending(root))
        return;
    gate.flights.set(root, { active: true, ready: false, contains: scope });
    root.dispatchEvent(new Event(NAVBAR_MOTION_START));
}
export function endBoardMotion(root: HTMLElement) {
    const flight = gate.flights.get(root);
    if (!flight?.active)
        return;
    if (!root.isConnected) {
        disposeBoardMotion(root);
        return;
    }
    flight.active = false;
    root.dispatchEvent(new Event(NAVBAR_MOTION_END));
    requestAnimationFrame(() => {
        if (gate.flights.get(root) !== flight || flight.active)
            return;
        flight.ready = true;
        scheduleDrain();
    });
}
export function disposeBoardMotion(root: HTMLElement) {
    const hadFlight = gate.flights.delete(root);
    for (const state of gate.pending) {
        for (const [target, deferred] of state.entries)
            if (deferred.root === root)
                state.entries.delete(target);
        updatePending(state);
    }
    for (const job of gate.jobs)
        if (job.root === root)
            gate.jobs.delete(job);
    if (!gate.flights.size && gate.frame) {
        cancelAnimationFrame(gate.frame);
        gate.frame = 0;
    }
    if (hadFlight)
        notifyDrained(root);
}
const EXTENT = "--unified-nav-extent";
const DURATION = 240;
const EASING = "cubic-bezier(.25,.4,.6,1)";
type Motion = {
    animation: Animation;
    from: number;
    to: number;
    position: string;
    mobile: boolean;
    full: number;
    frame: number;
    timer: number;
    lateTimer: number;
    lateFrame: number;
    finish?: () => void;
};
const motions = new WeakMap<HTMLElement, Motion>();
export function navbarGeometry(root: HTMLElement) {
    const position = root.dataset.navbarPosition ?? "top";
    const mobile = root.classList.contains("tw-mobile");
    const rail = position === "left" || position === "right";
    const coarse = matchMedia("(any-pointer:coarse)").matches || root.ownerDocument.documentElement.hasAttribute("data-ws-touch");
    return { position, mobile, rail, full: mobile ? 48 : rail ? coarse ? 76 : 60 : 44, reveal: mobile ? 20 : 14 };
}
export function navbarGeometryChanged(root: HTMLElement) {
    const prior = motions.get(root), next = navbarGeometry(root);
    return !prior || prior.position !== next.position || prior.mobile !== next.mobile || prior.full !== next.full;
}
export const navbarDestination = (root: HTMLElement) => motions.get(root)?.to ?? navbarGeometry(root).full;
export const finishNavbarMotion = (root: HTMLElement | null) => {
    if (root)
        motions.get(root)?.finish?.();
};
export function setNavbarExtent(root: HTMLElement, hidden: boolean, animate: boolean, settled?: () => void, started?: () => void, prepareEnd?: () => void) {
    const { position, mobile, full, reveal } = navbarGeometry(root);
    const target = root.classList.contains("tw-public") ? 0 : hidden ? reveal : full;
    const prior = motions.get(root);
    const sameEdge = prior !== undefined && prior.position === position && prior.mobile === mobile;
    if (sameEdge && prior.full === full && prior.to === target && !prior.finish) {
        settled?.();
        return;
    }
    const progress = sameEdge && prior.finish ? prior.animation.effect?.getComputedTiming().progress ?? 1 : 1;
    const from = sameEdge ? prior.from + (prior.to - prior.from) * progress : target;
    const duration = animate && sameEdge && from !== target && typeof CSS.registerProperty === "function" &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches ? DURATION : 0;
    if (prior) {
        cancelAnimationFrame(prior.frame);
        clearTimeout(prior.timer);
        clearTimeout(prior.lateTimer);
        cancelAnimationFrame(prior.lateFrame);
        prior.animation.onfinish = null;
    }
    const timeline = root.ownerDocument.timeline;
    const frames = [{ [EXTENT]: `${duration ? from : target}px` }, { [EXTENT]: `${target}px` }];
    const timing: KeyframeEffectOptions = { duration, easing: EASING, fill: "both" };
    const animation = prior?.animation ?? new Animation(new KeyframeEffect(root, frames, timing), timeline);
    if (prior) {
        animation.startTime = null;
        const effect = animation.effect as KeyframeEffect;
        effect.setKeyframes(frames);
        if ((prior.from === prior.to ? 0 : DURATION) !== duration)
            effect.updateTiming({ duration });
    }
    animation.currentTime = 0;
    const motion: Motion = { animation, from: duration ? from : target, to: target, position, mobile, full, frame: 0, timer: 0, lateTimer: 0, lateFrame: 0 };
    motions.set(root, motion);
    const finish = () => {
        if (motions.get(root) !== motion)
            return;
        cancelAnimationFrame(motion.frame);
        clearTimeout(motion.timer);
        clearTimeout(motion.lateTimer);
        cancelAnimationFrame(motion.lateFrame);
        motion.frame = motion.timer = motion.lateTimer = motion.lateFrame = 0;
        motion.finish = undefined;
        animation.onfinish = null;
        if (animation.playState !== "finished")
            animation.finish();
        try {
            settled?.();
        }
        finally {
            endBoardMotion(root);
        }
    };
    if (!duration) {
        finish();
        return;
    }
    motion.finish = finish;
    beginBoardMotion(root);
    motion.frame = requestAnimationFrame(() => {
        if (motions.get(root) !== motion || !motion.finish)
            return;
        const time = timeline.currentTime;
        if (time !== null)
            animation.startTime = time;
        else
            animation.play();
        const modernBoard = !mobile && CSS.supports("opacity", "sign(1px)");
        const startControls = () => {
            motion.frame = 0;
            if (motions.get(root) === motion && motion.finish)
                started?.();
        };
        motion.frame = requestAnimationFrame(() => {
            if (motions.get(root) !== motion || !motion.finish)
                return;
            if (modernBoard)
                motion.frame = requestAnimationFrame(startControls);
            else
                startControls();
        });
        if (modernBoard && prepareEnd)
            motion.lateTimer = window.setTimeout(() => {
                motion.lateTimer = 0;
                motion.lateFrame = requestAnimationFrame(() => {
                    motion.lateFrame = 0;
                    if (motions.get(root) === motion && motion.finish)
                        prepareEnd();
                });
            }, DURATION - 55);
    });
    animation.onfinish = () => {
        if (animation.playState === "finished")
            finish();
    };
    motion.timer = window.setTimeout(finish, 500);
}
export function disposeNavbarExtent(root: HTMLElement) {
    const motion = motions.get(root);
    if (motion) {
        cancelAnimationFrame(motion.frame);
        clearTimeout(motion.timer);
        clearTimeout(motion.lateTimer);
        cancelAnimationFrame(motion.lateFrame);
        motion.animation.onfinish = null;
        motion.animation.cancel();
        motions.delete(root);
    }
    disposeBoardMotion(root);
}
installBoardMotion();
