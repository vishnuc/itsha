"use client";
import { clamp, durationOf, render, type Audio, type Span } from "./engine.ts";
export class Playback {
    private context: AudioContext | null = null;
    private timer: ReturnType<typeof setInterval> | null = null;
    private nodes = new Set<AudioBufferSourceNode>();
    private generation = 0;
    private current = 0;
    get position() { return this.current; }
    async start(audio: Audio, spans: Span[], offset: number, tick: (time: number) => void, ended: () => void, failed: (error: unknown) => void, bounds?: {
        start: number;
        end: number;
        loop: boolean;
    }) {
        this.stop();
        const generation = ++this.generation;
        if (typeof AudioContext === "undefined")
            throw new Error("This browser cannot preview audio. Export a WAV copy to listen.");
        this.context ??= new AudioContext();
        const context = this.context;
        await context.resume();
        if (generation !== this.generation)
            return;
        if (context.state !== "running")
            throw new Error("Audio playback is blocked. Press Play again to allow sound.");
        const duration = durationOf(spans), rate = context.sampleRate, low = bounds?.start ?? 0, high = bounds?.end ?? duration;
        const first = Math.floor(clamp(offset, low, high) * rate), last = Math.ceil(high * rate), loopStart = Math.floor(low * rate), loopLength = last - loopStart;
        if (loopLength <= 0 || first >= last) {
            ended();
            return;
        }
        const channelCount = Math.min(2, audio.channels.length);
        const shortLoop = bounds?.loop && loopLength < 4096 ? render(audio, spans, loopStart, loopLength, rate, channelCount) : null;
        const start = context.currentTime + .06;
        let next = 0;
        const frameAt = (elapsed: number) => bounds?.loop && first + elapsed >= last ? loopStart + (first + elapsed - last) % loopLength : Math.min(last, first + elapsed);
        this.current = offset;
        const pump = () => {
            if (generation !== this.generation)
                return;
            const elapsed = Math.max(0, Math.floor((context.currentTime - start) * rate));
            this.current = frameAt(elapsed) / rate;
            tick(this.current);
            if (!bounds?.loop && first + elapsed >= last) {
                this.stop();
                ended();
                return;
            }
            next = Math.max(next, elapsed);
            while (start + next / rate < context.currentTime + .45) {
                const frame = frameAt(next);
                if (frame >= last)
                    break;
                const count = shortLoop ? 4096 : Math.min(4096, last - frame);
                const data = shortLoop ? Array.from({ length: channelCount }, () => new Float32Array(count)) : render(audio, spans, frame, count, rate, channelCount);
                if (shortLoop)
                    for (let f = 0; f < count;) {
                        const position = (frame - loopStart + f) % loopLength, length = Math.min(loopLength - position, count - f);
                        for (let c = 0; c < channelCount; c++)
                            data[c].set(shortLoop[c].subarray(position, position + length), f);
                        f += length;
                    }
                const buffer = context.createBuffer(data.length, count, rate);
                data.forEach((channel, c) => buffer.copyToChannel(channel as Float32Array<ArrayBuffer>, c));
                const source = context.createBufferSource();
                source.buffer = buffer;
                source.connect(context.destination);
                this.nodes.add(source);
                source.onended = () => { source.disconnect(); this.nodes.delete(source); };
                source.start(Math.max(context.currentTime, start + next / rate));
                next += count;
            }
        };
        try {
            pump();
            this.timer = setInterval(() => {
                try {
                    pump();
                }
                catch (error) {
                    this.stop();
                    failed(error);
                }
            }, 40);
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
        for (const source of this.nodes) {
            source.onended = null;
            try {
                source.stop();
            }
            catch { }
            source.disconnect();
        }
        this.nodes.clear();
    }
    close() {
        this.stop();
        if (this.context)
            void this.context.close().catch(() => { });
        this.context = null;
    }
}
