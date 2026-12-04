"use client";
import { newSeed, nextSong, type SongPlan } from "../../audio/focus-music/composer.ts";
import type { FocusGenreId } from "../../audio/focus-music/genres.ts";
import { bedsUntil, buildMaster, closeBus, fadeOut, openSong, Polyphony, type Master, type SongBus } from "../../audio/focus-music/graph.ts";
import { trimBuffers, warmList } from "../../audio/focus-music/voices.ts";
type Song = {
    plan: SongPlan;
    bus: SongBus;
    startAt: number;
    cursor: number;
};
export class AffirmationFocusBed {
    private master: Master;
    private fade: GainNode;
    private voices = new Polyphony();
    private current: Song | null = null;
    private pending: Song | null = null;
    private retiring: Array<{
        bus: SongBus;
        until: number;
        tail?: Song;
    }> = [];
    private warming: Array<() => void> = [];
    private timer = 0;
    private warmTimer = 0;
    private stopped = false;
    constructor(private ctx: AudioContext, destination: AudioNode, private station: FocusGenreId) {
        this.master = buildMaster(ctx);
        this.fade = ctx.createGain();
        this.fade.gain.value = 0;
        this.master.out.connect(this.fade);
        this.fade.connect(destination);
    }
    async start(): Promise<void> {
        if (this.stopped || this.ctx.state === "closed")
            return;
        const now = this.ctx.currentTime;
        this.fade.gain.setValueAtTime(0, now);
        this.fade.gain.linearRampToValueAtTime(1, now + 0.15);
        this.beginSong(nextSong(this.station, newSeed(), null), now + 0.05, 0.25);
        if (typeof document !== "undefined")
            document.addEventListener("visibilitychange", this.tick);
        this.timer = window.setInterval(this.tick, 250);
        this.tick();
    }
    stop(): void {
        if (this.stopped)
            return;
        this.stopped = true;
        window.clearInterval(this.timer);
        this.timer = 0;
        window.clearTimeout(this.warmTimer);
        this.warmTimer = 0;
        this.warming = [];
        if (typeof document !== "undefined")
            document.removeEventListener("visibilitychange", this.tick);
        const buses = [this.current, this.pending, ...this.retiring].flatMap(item => item ? [item.bus] : []);
        this.current = this.pending = null;
        this.retiring = [];
        if (this.ctx.state === "closed") {
            for (const bus of buses)
                closeBus(bus);
            return;
        }
        try {
            const now = this.ctx.currentTime;
            this.fade.gain.cancelScheduledValues(0);
            this.fade.gain.setValueAtTime(Math.max(0, Math.min(1, this.fade.gain.value)), now);
            this.fade.gain.linearRampToValueAtTime(0, now + 0.08);
        }
        catch { }
        window.setTimeout(() => {
            for (const bus of buses)
                closeBus(bus);
            for (const node of [this.master.input, this.master.out, this.fade]) {
                try {
                    node.disconnect();
                }
                catch { }
            }
        }, 120);
    }
    private beginSong(plan: SongPlan, at: number, fadeIn: number) {
        this.current = this.open(plan, at, fadeIn, false);
    }
    private open(plan: SongPlan, at: number, fadeIn: number, keep: boolean): Song {
        trimBuffers(this.ctx, this.current ? [plan, this.current.plan] : [plan]);
        const room: Array<() => void> = [];
        const hidden = typeof document !== "undefined" && document.hidden;
        const bus = openSong(this.master, plan, at, fadeIn, hidden ? undefined : room);
        const notes = warmList(this.ctx, plan);
        this.warming = [...notes.slice(0, 6), ...room, ...(keep ? this.warming : []), ...notes.slice(6)];
        this.warm();
        return { plan, bus, startAt: at, cursor: 0 };
    }
    private warm = () => {
        window.clearTimeout(this.warmTimer);
        if (this.stopped || this.ctx.state === "closed")
            return;
        const until = performance.now() + 8;
        while (this.warming.length && performance.now() < until) {
            try {
                this.warming.shift()!();
            }
            catch { }
        }
        if (this.warming.length)
            this.warmTimer = window.setTimeout(this.warm, 4);
    };
    private tick = () => {
        if (this.stopped || this.ctx.state !== "running")
            return;
        const now = this.ctx.currentTime;
        const horizon = now + (typeof document !== "undefined" && document.hidden ? 20 : 1.5);
        const pending = this.pending;
        if (pending && now >= pending.startAt) {
            if (this.current) {
                this.retiring.push({ bus: this.current.bus, tail: this.current, until: pending.startAt + this.current.plan.overlap + 0.2 });
            }
            this.current = pending;
            this.pending = null;
        }
        const song = this.current;
        if (song && !this.pending && horizon >= song.startAt + song.plan.length - song.plan.overlap) {
            const at = Math.max(now + 0.05, song.startAt + song.plan.length - song.plan.overlap);
            fadeOut(song.bus, at, song.plan.overlap, true);
            this.pending = this.open(nextSong(this.station, newSeed(), song.plan), at, song.plan.overlap, true);
        }
        if (this.current)
            this.current.cursor = this.voices.fill(this.current.bus, this.current.cursor, now, horizon);
        if (this.pending)
            this.pending.cursor = this.voices.fill(this.pending.bus, this.pending.cursor, now, horizon);
        for (const r of this.retiring) {
            const end = Math.min(horizon, r.until - 0.2);
            if (r.tail)
                r.tail.cursor = this.voices.fill(r.tail.bus, r.tail.cursor, now, end);
            else
                bedsUntil(r.bus, end);
        }
        if (this.retiring.length && this.retiring.some(r => now >= r.until)) {
            this.retiring = this.retiring.filter(r => {
                if (now < r.until)
                    return true;
                closeBus(r.bus);
                return false;
            });
        }
    };
}
