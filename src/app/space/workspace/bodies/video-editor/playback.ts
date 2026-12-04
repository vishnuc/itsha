"use client";
import { mix, type Assets } from "./engine.ts";
import { durationOf, type Project } from "./model.ts";
export class Playback {
    private context: AudioContext | null = null;
    private timer: ReturnType<typeof setInterval> | null = null;
    private nodes = new Set<AudioBufferSourceNode>();
    private generation = 0;
    async start(p: Project, assets: Assets, offset: number, tick: (time: number) => void, ended: () => void, failed: (e: unknown) => void, peak: () => void) {
        this.stop();
        const generation = ++this.generation;
        if (typeof AudioContext === "undefined")
            throw new Error("This browser needs Web Audio for a synced preview.");
        this.context ??= new AudioContext({ sampleRate: 48000 });
        const context = this.context;
        await context.resume();
        if (generation !== this.generation)
            return;
        if (context.state !== "running")
            throw new Error("Press Play again to allow sound in this browser.");
        const duration = durationOf(p), rate = context.sampleRate, total = Math.ceil(duration * rate), first = Math.floor(offset * rate), start = context.currentTime + .08;
        let next = first, notified = false;
        const pump = () => {
            if (generation !== this.generation)
                return;
            const time = Math.min(duration, offset + Math.max(0, context.currentTime - start));
            tick(time);
            if (time >= duration) {
                this.stop();
                ended();
                return;
            }
            next = Math.max(next, Math.floor(time * rate));
            while (next < total && start + (next - first) / rate < context.currentTime + .3) {
                const count = Math.min(4096, total - next), mixed = mix(p, assets, next, count, rate);
                if (mixed.clipped && !notified) {
                    notified = true;
                    peak();
                }
                const buffer = context.createBuffer(2, count, rate);
                mixed.data.forEach((data, c) => buffer.copyToChannel(data as Float32Array<ArrayBuffer>, c));
                const node = context.createBufferSource();
                node.buffer = buffer;
                node.connect(context.destination);
                this.nodes.add(node);
                node.onended = () => { node.disconnect(); this.nodes.delete(node); };
                node.start(Math.max(context.currentTime, start + (next - first) / rate));
                next += count;
            }
        };
        try {
            pump();
            this.timer = setInterval(() => {
                try {
                    pump();
                }
                catch (e) {
                    this.stop();
                    failed(e);
                }
            }, 25);
        }
        catch (e) {
            this.stop();
            throw e;
        }
    }
    stop() {
        this.generation++;
        if (this.timer)
            clearInterval(this.timer);
        this.timer = null;
        for (const node of this.nodes) {
            node.onended = null;
            try {
                node.stop();
            }
            catch { }
            node.disconnect();
        }
        this.nodes.clear();
    }
    dispose() { this.stop(); const context = this.context; this.context = null; void context?.close().catch(() => { }); }
}
