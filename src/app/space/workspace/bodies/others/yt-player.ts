export const YT_ORIGIN = "https://www.youtube-nocookie.com";
export type PlayerInfo = {
    title?: string;
    duration?: number;
    rates?: number[];
};
export type Handlers = {
    onReady: () => void;
    onState: (state: number) => void;
    onRate: (rate: number) => void;
    onAutoplayBlocked: () => void;
    onError: (code: number) => void;
    onInfo: (info: PlayerInfo) => void;
};
export type Player = {
    destroy(): void;
    getCurrentTime(): number;
    getPlaybackRate(): number;
    getPlayerState(): number;
    getDuration(): number;
    seekTo(n: number, allow: boolean): void;
    playVideo(): void;
    pauseVideo(): void;
    setPlaybackRate(n: number): void;
};
export type Embed = {
    id: string | null;
    list: string | null;
    start: number;
};
export function embedUrl({ id, list, start }: Embed): string {
    const q = new URLSearchParams({ autoplay: "1", playsinline: "1", enablejsapi: "1", rel: "0", origin: window.location.origin });
    if (start > 0)
        q.set("start", String(Math.floor(start)));
    if (list)
        q.set("list", list);
    if (!id && list)
        q.set("listType", "playlist");
    return `${YT_ORIGIN}/embed${id ? `/${encodeURIComponent(id)}` : ""}?${q}`;
}
export function createPlayer(host: HTMLElement, embed: Embed, on: Handlers, onTimeout: () => void): Player {
    const frame = document.createElement("iframe");
    frame.src = embedUrl(embed);
    frame.title = "YouTube video";
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.style.cssText = "position:absolute;inset:0;width:100%;height:100%;border:0;display:block";
    let dead = false;
    let ready = false, state = -1, rate = 1, time = 0, at = Date.now(), duration = 0, title = "";
    let lastRates: number[] = [];
    const post = (msg: Record<string, unknown>) => frame.contentWindow?.postMessage(JSON.stringify({ ...msg, id: 1, channel: "widget" }), YT_ORIGIN);
    const command = (func: string, args: unknown[] = []) => post({ event: "command", func, args });
    const listen = window.setInterval(() => {
        if (!ready)
            post({ event: "listening" });
    }, 250);
    const timeout = window.setTimeout(() => {
        if (!ready) {
            window.clearInterval(listen);
            onTimeout();
        }
    }, 15000);
    const currentTime = () => Math.max(0, time + (state === 1 ? ((Date.now() - at) / 1000) * rate : 0));
    const updateState = (next: number) => {
        if (!Number.isInteger(next) || next < -1 || next > 5 || next === state)
            return;
        time = currentTime();
        at = Date.now();
        state = next;
        if (ready)
            on.onState(state);
    };
    const updateRate = (next: number) => {
        if (!Number.isFinite(next) || next <= 0 || next > 16 || next === rate)
            return;
        time = currentTime();
        at = Date.now();
        rate = next;
        if (ready)
            on.onRate(rate);
    };
    const onMessage = (e: MessageEvent) => {
        if (dead || e.origin !== YT_ORIGIN || e.source !== frame.contentWindow || typeof e.data !== "string")
            return;
        let m: {
            event?: string;
            info?: Record<string, unknown> | number;
        };
        try {
            m = JSON.parse(e.data);
        }
        catch {
            return;
        }
        if (!m || typeof m !== "object")
            return;
        if (m.event === "onReady" && !ready) {
            ready = true;
            window.clearInterval(listen);
            window.clearTimeout(timeout);
            for (const event of ["onStateChange", "onPlaybackRateChange", "onError", "onAutoplayBlocked"])
                command("addEventListener", [event]);
            on.onReady();
            return;
        }
        if (m.event === "onStateChange" && typeof m.info === "number") {
            updateState(m.info);
            return;
        }
        if (m.event === "onPlaybackRateChange" && typeof m.info === "number") {
            updateRate(m.info);
            return;
        }
        if (m.event === "onError") {
            window.clearInterval(listen);
            window.clearTimeout(timeout);
            on.onError(typeof m.info === "number" ? m.info : Number(m.info) || 0);
            return;
        }
        if (m.event === "onAutoplayBlocked") {
            on.onAutoplayBlocked();
            return;
        }
        if ((m.event === "infoDelivery" || m.event === "initialDelivery") && m.info && typeof m.info === "object") {
            const info = m.info;
            if (Array.isArray(info.availablePlaybackRates)) {
                const rates = info.availablePlaybackRates.filter((n): n is number => typeof n === "number" && Number.isFinite(n) && n >= .25 && n <= 2);
                if (rates.length && (rates.length !== lastRates.length || rates.some((n, i) => n !== lastRates[i]))) {
                    lastRates = rates;
                    on.onInfo({ rates });
                }
            }
            if (typeof info.currentTime === "number" && Number.isFinite(info.currentTime) && info.currentTime >= 0) {
                time = info.currentTime;
                at = Date.now();
            }
            if (typeof info.duration === "number" && Number.isFinite(info.duration) && info.duration > 0 && info.duration !== duration) {
                duration = info.duration;
                on.onInfo({ duration });
            }
            const data = info.videoData as {
                title?: unknown;
            } | undefined;
            if (data && typeof data.title === "string" && data.title && data.title !== title) {
                title = data.title;
                on.onInfo({ title });
            }
            if (typeof info.playbackRate === "number")
                updateRate(info.playbackRate);
            if (typeof info.playerState === "number")
                updateState(info.playerState);
        }
    };
    window.addEventListener("message", onMessage);
    frame.addEventListener("load", () => post({ event: "listening" }));
    host.append(frame);
    return {
        destroy() { dead = true; window.removeEventListener("message", onMessage); window.clearInterval(listen); window.clearTimeout(timeout); frame.remove(); },
        getCurrentTime: currentTime,
        getPlaybackRate: () => rate,
        getPlayerState: () => state,
        getDuration: () => duration,
        seekTo(n, allow) {
            if (!Number.isFinite(n))
                return;
            n = Math.max(0, n);
            time = n;
            at = Date.now();
            command("seekTo", [n, allow]);
        },
        playVideo() { command("playVideo"); },
        pauseVideo() { command("pauseVideo"); },
        setPlaybackRate(n) { command("setPlaybackRate", [n]); },
    };
}
export function playerError(code: number | "timeout"): string {
    if (code === "timeout")
        return "YouTube didn't respond. Check your connection, then try again.";
    if (code === 2)
        return "This link doesn't point to a video YouTube can play.";
    if (code === 5)
        return "This video can't play here.";
    if (code === 100)
        return "This video was removed, or it's private.";
    if (code === 101 || code === 150)
        return "The owner of this video doesn't allow it to play on other sites.";
    if (code === 153)
        return "YouTube refused to play this video here.";
    return "This video couldn't play here.";
}
