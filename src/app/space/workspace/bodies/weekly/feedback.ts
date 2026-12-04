type Level = "set" | "exercise" | "workout" | "rest";
const TONES: Record<Level, [
    number,
    number
][]> = {
    set: [[880, 120]],
    exercise: [[659.25, 100], [987.77, 160]],
    workout: [[523.25, 110], [659.25, 110], [783.99, 110], [1046.5, 360]],
    rest: [[1318.5, 100], [880, 100], [1318.5, 100], [880, 180]],
};
const HAPTIC: Record<Level, number | number[]> = { set: 10, exercise: 20, workout: [30, 40, 30, 40, 60], rest: [40, 60, 40] };
let audio: AudioContext | null = null;
export function tone(level: Level) {
    try {
        audio ??= new AudioContext();
        if (audio.state === "suspended")
            void audio.resume();
        let t = audio.currentTime + 0.01;
        for (const [freq, ms] of TONES[level]) {
            const d = ms / 1000, o = audio.createOscillator(), g = audio.createGain();
            o.type = "sine";
            o.frequency.value = freq;
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(0.4, t + 0.006);
            g.gain.setTargetAtTime(0.0001, t + 0.006, 1 / 4.5 / 4);
            g.gain.linearRampToValueAtTime(0.0001, t + d);
            o.connect(g).connect(audio.destination);
            o.start(t);
            o.stop(t + d + 0.02);
            t += d;
        }
    }
    catch { }
    try {
        navigator.vibrate?.(HAPTIC[level]);
    }
    catch { }
}
const COLORS = ["#8B84FF", "#C4B5FD", "#F5C451", "#FB7185", "#34D399", "#38BDF8", "#FFFFFF"];
const SIZES: Record<Exclude<Level, "rest">, {
    n: number;
    ms: number;
    corners: boolean;
}> = {
    set: { n: 22, ms: 2200, corners: false }, exercise: { n: 55, ms: 2900, corners: false }, workout: { n: 120, ms: 3700, corners: true },
};
export function confetti(host: HTMLElement | null, level: Exclude<Level, "rest">) {
    if (!host || typeof window === "undefined")
        return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
        return;
    const { n, ms, corners } = SIZES[level];
    const box = host.getBoundingClientRect();
    const canvas = document.createElement("canvas");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = box.width * dpr;
    canvas.height = box.height * dpr;
    canvas.className = "wkw-confetti";
    host.appendChild(canvas);
    const ctx = canvas.getContext("2d");
    if (!ctx) {
        canvas.remove();
        return;
    }
    ctx.scale(dpr, dpr);
    const origins = corners ? [[0, box.height, -60], [box.width, box.height, -120]] : [[box.width / 2, box.height, -90]];
    const bits = Array.from({ length: n }, (_, i) => {
        const [x, y, dir] = origins[i % origins.length];
        const angle = ((dir + (Math.random() - 0.5) * (corners ? 55 : 70)) * Math.PI) / 180;
        const speed = (corners ? 11 : 9) + Math.random() * (corners ? 7 : 5);
        return { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.3,
            w: 5 + Math.random() * 4, h: 3 + Math.random() * 3, c: COLORS[i % COLORS.length] };
    });
    const start = performance.now();
    const frame = (now: number) => {
        const t = now - start;
        if (t > ms || !canvas.isConnected) {
            canvas.remove();
            return;
        }
        ctx.clearRect(0, 0, box.width, box.height);
        ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t - ms * 0.6) / (ms * 0.4));
        for (const b of bits) {
            b.vy += 0.28;
            b.vx *= 0.985;
            b.vy *= 0.985;
            b.x += b.vx;
            b.y += b.vy;
            b.r += b.vr;
            ctx.save();
            ctx.translate(b.x, b.y);
            ctx.rotate(b.r);
            ctx.fillStyle = b.c;
            ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
            ctx.restore();
        }
        requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
}
