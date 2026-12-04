export class SessionSound {
    private context: AudioContext | null = null;
    private noise: AudioBufferSourceNode | null = null;
    private gain: GainNode | null = null;
    async open() {
        if (typeof AudioContext === "undefined")
            throw new Error("Generated sound is unavailable in this browser. You can still use the device voice.");
        this.context = new AudioContext();
        await this.context.resume();
        if (this.context.state !== "running")
            throw new Error("Sound could not start. Allow audio in this browser and try again.");
    }
    bell() {
        const c = this.context;
        if (!c || c.state !== "running")
            return;
        const osc = c.createOscillator(), amp = c.createGain(), now = c.currentTime;
        osc.type = "sine";
        osc.frequency.value = 528;
        amp.gain.setValueAtTime(.0001, now);
        amp.gain.exponentialRampToValueAtTime(.09, now + .02);
        amp.gain.exponentialRampToValueAtTime(.0001, now + 1.8);
        osc.connect(amp);
        amp.connect(c.destination);
        osc.start(now);
        osc.stop(now + 2);
        osc.onended = () => { osc.disconnect(); amp.disconnect(); };
    }
    background(on: boolean) {
        const c = this.context;
        if (!c)
            return;
        if (!on) {
            this.noise?.stop();
            this.noise?.disconnect();
            this.gain?.disconnect();
            this.noise = null;
            this.gain = null;
            return;
        }
        if (this.noise)
            return;
        const buffer = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++)
            data[i] = (Math.random() * 2 - 1) * .3;
        const node = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain();
        node.buffer = buffer;
        node.loop = true;
        filter.type = "lowpass";
        filter.frequency.value = 550;
        gain.gain.value = .11;
        node.connect(filter);
        filter.connect(gain);
        gain.connect(c.destination);
        node.start();
        this.noise = node;
        this.gain = gain;
        node.onended = () => filter.disconnect();
    }
    pause() { void this.context?.suspend().catch(() => { }); }
    resume() { void this.context?.resume().catch(() => { }); }
    close() {
        this.background(false);
        const context = this.context;
        this.context = null;
        if (context && context.state !== "closed")
            void context.close().catch(() => { });
    }
}
