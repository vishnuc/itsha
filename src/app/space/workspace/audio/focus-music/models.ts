import { mulberry32 } from "./theory.ts";
const TAU = 2 * Math.PI;
const st = (semitones: number) => Math.pow(2, semitones / 12);
export class Svf {
    g = 0;
    r = 0;
    h = 0;
    rg = 0;
    s1 = 0;
    s2 = 0;
    set(f: number, q: number) {
        this.g = Math.tan(Math.PI * Math.min(f, .497));
        this.r = 1 / q;
        this.h = 1 / (1 + this.r * this.g + this.g * this.g);
        this.rg = this.r + this.g;
        return this;
    }
    lp = 0;
    hp = 0;
    bp(x: number) {
        const hp = (x - this.rg * this.s1 - this.s2) * this.h, bp = this.g * hp + this.s1;
        this.s1 = this.g * hp + bp;
        const lp = this.g * bp + this.s2;
        this.s2 = this.g * bp + lp;
        this.lp = lp;
        this.hp = hp;
        return bp;
    }
}
class Line {
    buf: Float32Array;
    mask: number;
    w = 0;
    constructor(min: number) {
        let n = 16;
        while (n < min)
            n *= 2;
        this.buf = new Float32Array(n);
        this.mask = n - 1;
    }
    write(x: number) { this.buf[this.w] = x; this.w = (this.w - 1) & this.mask; }
    read(d: number) { const i = Math.floor(d), f = d - i, a = this.buf[(this.w + i) & this.mask], b = this.buf[(this.w + i + 1) & this.mask]; return a + (b - a) * f; }
    hermite(d: number) {
        const i = Math.floor(d), f = d - i, t = this.w + i, m = this.mask, b = this.buf;
        const xm1 = b[(t - 1) & m], x0 = b[t & m], x1 = b[(t + 1) & m], x2 = b[(t + 2) & m];
        const c = (x1 - xm1) * .5, v = x0 - x1, w = c + v, a = w + v + (x2 - x0) * .5, bn = w + a;
        return (((a * f) - bn) * f + c) * f + x0;
    }
    allpass(x: number, d: number, k: number) { const r = this.buf[(this.w + d) & this.mask], wr = x + k * r; this.write(wr); return -wr * k + r; }
}
export type StringOpts = {
    f0: number;
    seconds: number;
    rt60: number;
    brightness: number;
    position: number;
    dispersion: number;
    excite: Float32Array;
    seed: number;
};
export function ringsString(rate: number, o: StringOpts): Float32Array {
    const len = Math.floor(rate * o.seconds), out = new Float32Array(len), freq = o.f0 / rate, delayBase = 1 / freq;
    const string = new Line(delayBase + 8), stretch = new Line(delayBase / 2 + 8), rnd = mulberry32(o.seed);
    const lf = Math.min(1, Math.max(0, Math.log2(o.rt60 / .07) / 8)), damping = Math.min(.95, 1 - Math.sqrt(1 - lf));
    const coefficient = st(Math.max(-120 * delayBase / (o.rt60 * rate), -127));
    const bright = o.brightness * o.brightness, noiseFilter = st((o.brightness - 1) * 48);
    const cutoff = Math.min(24 + damping * damping * 48 + o.brightness * o.brightness * 24, 84), dampF = Math.min(freq * st(cutoff), .499);
    const svf = new Svf().set(dampF, .5);
    const W = Math.tan(Math.PI * freq) / Math.tan(Math.PI * dampF), shift = Math.atan2(2 * W, 1 - W * W) / TAU, compensation = 1 - shift;
    const clamped = .5 - .98 * Math.abs(o.position - .5), d = o.dispersion;
    const stretchPoint = d <= 0 ? 0 : d * (2 - d) * .475, noiseAmount = d > .75 ? (4 * (d - .75)) ** 2 * .025 : 0;
    const acBlocking = d < 0 ? -d : 0, bridgeCurving = acBlocking * acBlocking * .01, apGain = -.618 * d / (.15 + Math.abs(d));
    const h0 = (1 + bright) * .5, h1 = (1 - bright) * .25, dcPole = 1 - 20 / rate;
    const target = delayBase * compensation - 1, w0 = TAU * freq;
    const apPhaseDelay = (M: number) => {
        const c = Math.cos(w0 * M), s = Math.sin(w0 * M), nr = -apGain + c, ni = -s, dr = 1 - apGain * c, di = apGain * s;
        return -(Math.atan2(ni, nr) - Math.atan2(di, dr)) / w0;
    };
    let loopDelay = target;
    if (stretchPoint > 0)
        for (let k = 0; k < 6; k++) {
            const M = Math.floor(loopDelay * stretchPoint);
            if (M < 4)
                break;
            let tau = apPhaseDelay(M);
            while (tau < 0)
                tau += 1 / freq;
            loopDelay = target - tau + M;
        }
    let x1 = 0, x2 = 0, dispNoise = 0, curved = 0, dcX = 0, dcY = 0;
    for (let n = 0; n < len; n++) {
        let delay = loopDelay;
        const noise = (2 * rnd() - 1) / (.2 + noiseFilter);
        dispNoise += noiseFilter * (noise - dispNoise);
        delay *= 1 + dispNoise * noiseAmount - curved * bridgeCurving;
        const apDelay = delay * stretchPoint, main = delay - apDelay;
        let s = apDelay >= 4 && main >= 4 ? stretch.allpass(string.hermite(main), Math.floor(apDelay), apGain) : string.hermite(delay);
        dcY = s - dcX + dcPole * dcY;
        dcX = s;
        s += acBlocking * (dcY - s);
        const value = Math.abs(s) - .025;
        curved = (Math.abs(value) + value) * (s > 0 ? 1 : -1.5);
        s += n < o.excite.length ? o.excite[n] : 0;
        const fir = coefficient * (h0 * x1 + h1 * (s + x2));
        x2 = x1;
        x1 = s;
        svf.bp(fir);
        string.write(svf.lp);
        out[n] = svf.lp + .3 * string.read(delayBase * clamped);
    }
    return out;
}
export type ModalOpts = {
    f0: number;
    seconds: number;
    tau: number;
    brightness: number;
    position?: number;
    accent?: number;
    ratios?: number[];
    gains?: number[];
    decays?: number[];
    stiffness?: number;
    count?: number;
};
export function modal(rate: number, o: ModalOpts): Float32Array {
    const len = Math.floor(rate * o.seconds), out = new Float32Array(len), f0 = o.f0 / rate, accent = o.accent ?? .6;
    const q = Math.PI * rate * o.tau;
    const damping = Math.max(0, Math.log2(Math.sqrt(q / 500)) * 12 / 79.7);
    let brightness = o.brightness + .25 * accent * (1 - o.brightness);
    const cutoff = Math.min(2 * f0 * st((brightness * (2 - brightness) - .5) * 60), .499);
    brightness *= 1 - damping * .3;
    const qLoss = brightness * (2 - brightness) * .85 + .15;
    const exLen = Math.min(len, Math.ceil(rate * .03)), ex = new Float32Array(exLen), lp = new Svf().set(cutoff, 1.5);
    const amplitude = (.12 + .08 * accent) * (1 - damping * .5);
    for (let i = 0; i < exLen; i++) {
        lp.bp(i === 0 ? amplitude * st(cutoff * cutoff * 24) / cutoff : 0);
        ex[i] = lp.lp;
    }
    const freqs: number[] = [];
    if (o.ratios)
        for (const r of o.ratios)
            freqs.push(f0 * r);
    else {
        let stiffness = o.stiffness ?? 0, stretch = 1, h = f0;
        let comp = 1, s2 = stiffness;
        for (let i = 0; i < 2; i++) {
            comp += s2;
            s2 *= s2 < 0 ? .93 : .98;
        }
        h = f0 / comp;
        const base = h;
        for (let i = 0; i < (o.count ?? 16); i++) {
            freqs.push(h * stretch);
            stretch += stiffness;
            stiffness *= stiffness < 0 ? .93 : .98;
            h += base;
        }
    }
    const position = o.position ?? .015;
    freqs.forEach((f, i) => {
        if (f >= .45)
            return;
        const a = .25 * (.5 + .5 * Math.cos(TAU * position * i)) * (1 - 2 * f) * (o.gains?.[i] ?? 1);
        const qi = 1 + f * q * (o.decays ? o.decays[i] : Math.pow(qLoss, i));
        const bp = new Svf().set(f, qi), tail = Math.min(len, Math.ceil(9 * qi / (Math.PI * f * rate) * rate) + exLen);
        for (let n = 0; n < tail; n++)
            out[n] += a * bp.bp(n < exLen ? ex[n] : 0);
    });
    return out;
}
export function analogKick(rate: number, o: {
    f0: number;
    tone: number;
    decay: number;
    attackFm: number;
    selfFm: number;
    accent: number;
    seconds: number;
}) {
    const len = Math.floor(rate * o.seconds), out = new Float32Array(len), f0 = o.f0 / rate;
    const trig = Math.floor(1e-3 * rate), fmLen = Math.floor(6e-3 * rate), pulseDecay = .2e-3 * rate, pulseFilter = .1e-3 * rate, retrigDur = .05 * rate;
    const scale = .001 / f0, q = 1500 * st(o.decay * 80), toneF = Math.min(4 * f0 * st(o.tone * 108), 1), leak = .08 * (o.tone + .25);
    const diode = (x: number) => x >= 0 ? x : .7 * (2 * x) / (1 + Math.abs(2 * x));
    const res = new Svf(), height = 3 + 7 * o.accent;
    let pulseLeft = trig, fmLeft = fmLen, pulseState = 0, pulseLp = 0, fmLp = 0, retrig = 0, lpOut = 0, toneLp = 0;
    for (let n = 0; n < len; n++) {
        let pulse: number;
        if (pulseLeft) {
            pulseLeft--;
            pulse = pulseLeft ? height : height - 1;
            pulseState = pulse;
        }
        else {
            pulseState *= 1 - 1 / pulseDecay;
            pulse = pulseState;
        }
        pulseLp += (pulse - pulseLp) / pulseFilter;
        pulse = diode((pulse - pulseLp) + pulse * .044);
        let fm = 0;
        if (fmLeft) {
            fmLeft--;
            fm = 1;
            retrig = fmLeft ? 0 : -.8;
        }
        else
            retrig *= 1 - 1 / retrigDur;
        fmLp += (fm - fmLp) / pulseFilter;
        const punch = .7 + diode(10 * lpOut - 1);
        const f = Math.min(.4, Math.max(0, f0 * (1 + fmLp * 1.7 * o.attackFm + punch * .08 * o.selfFm)));
        res.set(f, 1 + q * f);
        const bp = res.bp((pulse - retrig * .2) * scale);
        lpOut = res.lp;
        toneLp += toneF * (pulse * leak + bp - toneLp);
        out[n] = toneLp;
    }
    return out;
}
export function analogSnare(rate: number, o: {
    f0: number;
    tone: number;
    decay: number;
    snappy: number;
    accent: number;
    seconds: number;
    seed: number;
}) {
    const len = Math.floor(rate * o.seconds), out = new Float32Array(len), f0 = o.f0 / rate, rnd = mulberry32(o.seed);
    const decayXt = o.decay * (1 + o.decay * (o.decay - 1)), trig = Math.floor(1e-3 * rate), pulseDecay = .1e-3 * rate;
    const q = 2000 * st(decayXt * 84), noiseDecay = 1 - .0017 * st(-o.decay * (50 + o.snappy * 10)) * 48000 / rate;
    const leak = o.snappy * (2 - o.snappy) * .1, snappy = Math.min(1, Math.max(0, o.snappy * 1.1 - .05));
    const ratios = [1, 2, 3.18, 4.16, 5.62], gain = [0, 0, 0, 0, 0];
    let tone = o.tone;
    if (tone < .666667) {
        tone *= 1.5;
        gain[0] = 1.5 + (1 - tone) * (1 - tone) * 4.5;
        gain[1] = 2 * tone + .15;
    }
    else {
        tone = (tone - .666667) * 3;
        gain[0] = 1.5 - tone * .5;
        gain[1] = 2.15 - tone * .7;
        for (let i = 2; i < 5; i++) {
            gain[i] = tone;
            tone *= tone;
        }
    }
    const modes = ratios.map((r, i) => { const f = Math.min(f0 * r, .499); return new Svf().set(f, 1 + f * (i === 0 ? q : q * .25)); });
    const fNoise = Math.min(f0 * 16, .499), noiseF = new Svf().set(fNoise, 1 + fNoise * 1.5), height = 3 + 7 * o.accent;
    let pulseLeft = trig, pulseState = 0, pulseLp = 0, env = 2;
    for (let n = 0; n < len; n++) {
        let pulse: number;
        if (pulseLeft) {
            pulseLeft--;
            pulse = pulseLeft ? height : height - 1;
            pulseState = pulse;
        }
        else {
            pulseState *= 1 - 1 / pulseDecay;
            pulse = pulseState;
        }
        pulseLp += .75 * (pulse - pulseLp);
        let shell = 0;
        for (let i = 0; i < 5; i++) {
            const ex = i === 0 ? (pulse - pulseLp) + .006 * pulse : .026 * pulse;
            shell += gain[i] * (modes[i].bp(ex) + ex * leak);
        }
        shell = shell < -3 ? -1 : shell > 3 ? 1 : shell * (27 + shell * shell) / (27 + 9 * shell * shell);
        let noise = 2 * rnd() - 1;
        if (noise < 0)
            noise = 0;
        env *= noiseDecay;
        out[n] = noiseF.bp(noise * env * snappy * 2) + shell * (1 - snappy);
    }
    return out;
}
export function plaitsHat(rate: number, o: {
    f0: number;
    tone: number;
    decay: number;
    noisiness: number;
    accent: number;
    seconds: number;
    seed: number;
}) {
    const R = rate * 2, len = Math.floor(R * o.seconds), x = new Float32Array(len), f0 = o.f0 / R, rnd = mulberry32(o.seed);
    const ratios = [1, 1.304, 1.466, 1.787, 1.932, 2.536], phase = ratios.map((_, i) => (i * .37) % 1);
    const envDecay = 1 - .003 * st(-o.decay * 84) * 48000 / R;
    const cutoff = Math.min(150 / R * st(o.tone * 72), 16000 / R), colour = new Svf().set(cutoff, 3 + 3 * o.tone), hp = new Svf().set(cutoff, .5);
    const noisiness = o.noisiness * o.noisiness, noiseF = Math.min(f0 * (16 + 16 * (1 - noisiness)), .5);
    let env = (1.5 + .5 * (1 - o.decay)) * (.3 + .7 * o.accent), clock = 0, sample = 0;
    for (let n = 0; n < len; n++) {
        let sq = 0;
        for (let i = 0; i < 6; i++) {
            phase[i] += Math.min(f0 * 2 * ratios[i], .499);
            if (phase[i] >= 1)
                phase[i] -= 1;
            sq += phase[i] < .5 ? 0 : 1;
        }
        let s = colour.bp(.33 * sq - 1);
        clock += noiseF;
        if (clock >= 1) {
            clock -= 1;
            sample = rnd() - .5;
        }
        s += noisiness * (sample - s);
        env *= envDecay;
        let v = s * (s > 0 ? 4 : .1);
        v = (v / (1 + Math.abs(v)) + .1) * env;
        hp.bp(v);
        x[n] = hp.hp;
    }
    const out = new Float32Array(Math.floor(len / 2));
    for (let i = 0; i < out.length; i++)
        out[i] = .25 * x[2 * i - 1 < 0 ? 0 : 2 * i - 1] + .5 * x[2 * i] + .25 * x[2 * i + 1];
    return out;
}
const BODY = [[1, 1.5667, .3133, -.5509, -.3925], [1, -1.9537, .9542, -1.6357, .8697], [1, -1.6683, .8852, -1.7674, .8735], [1, -1.8585, .9653, -1.8498, .9516], [1, -1.9299, .9621, -1.9354, .959], [1, -1.98, .9888, -1.9867, .9923]];
export function bowed(rate: number, o: {
    f0: number;
    seconds: number;
    amplitude: number;
    beta?: number;
    slope?: number;
}) {
    const len = Math.floor(rate * o.seconds), out = new Float32Array(len), beta = o.beta ?? .127236;
    const base = Math.max(.3, rate / o.f0 - 4), neck = new Line(rate / o.f0 + 8), bridge = new Line(rate / o.f0 + 8);
    const pole = .75 - .2 * 22050 / rate, b0 = 1 - pole, slope = o.slope ?? 3, offset = .001;
    const maxVel = .03 + .2 * o.amplitude, attackRate = o.amplitude * .001 * 44100 / rate;
    const body = BODY.map(c => ({ c, x1: 0, x2: 0, y1: 0, y2: 0 }));
    let env = 0, filt = 0, neckOut = 0, bridgeOut = 0;
    for (let n = 0; n < len; n++) {
        env = Math.min(.9, env + attackRate);
        const bowVel = maxVel * env;
        filt = .95 * b0 * bridgeOut + pole * filt;
        const bridgeRefl = -filt, nutRefl = -neckOut, dv = bowVel - (bridgeRefl + nutRefl);
        const t = Math.min(1, Math.max(.01, Math.pow(Math.abs((dv + offset) * slope) + .75, -4)));
        const nv = dv * t;
        neck.write(bridgeRefl + nv);
        bridge.write(nutRefl + nv);
        neckOut = neck.read(base * (1 - beta));
        bridgeOut = bridge.read(base * beta);
        let y = bridgeOut;
        for (const s of body) {
            const v = s.c[0] * y + s.c[1] * s.x1 + s.c[2] * s.x2 - s.c[3] * s.y1 - s.c[4] * s.y2;
            s.x2 = s.x1;
            s.x1 = y;
            s.y2 = s.y1;
            s.y1 = v;
            y = v;
        }
        out[n] = .1248 * y;
    }
    return out;
}
export function flute(rate: number, o: {
    f0: number;
    seconds: number;
    amplitude: number;
    seed: number;
    noise?: number;
    jet?: number;
}) {
    const len = Math.floor(rate * o.seconds), out = new Float32Array(len), rnd = mulberry32(o.seed);
    const pole = .7 - .1 * 22050 / rate, b0 = 1 - pole, low = o.f0 * .66666;
    const w = TAU * low / rate, phaseDelay = (Math.atan2(pole * Math.sin(w), 1 - pole * Math.cos(w))) / w;
    const delay = rate / low - phaseDelay - 1, jetRatio = o.jet ?? .32;
    const bore = new Line(delay + 8), jet = new Line(delay * jetRatio + 8);
    const maxPressure = (1.1 + o.amplitude * .2) / .8, attackRate = o.amplitude * .02 * 44100 / rate, noiseGain = o.noise ?? .15, gain = o.amplitude + .001;
    let env = 0, filt = 0, boreOut = 0, dcX = 0, dcY = 0;
    for (let n = 0; n < len; n++) {
        env = Math.min(.8, env + attackRate);
        let breath = maxPressure * env;
        breath += breath * noiseGain * (2 * rnd() - 1);
        filt = b0 * boreOut + pole * filt;
        const temp = -filt;
        jet.write(breath - .5 * temp);
        let pd = jet.read(delay * jetRatio);
        pd = Math.max(-1, Math.min(1, pd * (pd * pd - 1)));
        dcY = pd - dcX + .99 * dcY;
        dcX = pd;
        bore.write(dcY + .5 * temp);
        boreOut = bore.read(delay);
        out[n] = .3 * boreOut * gain;
    }
    return out;
}
export function maraca(rate: number, o: {
    seconds: number;
    energy: number;
    seed: number;
    freq?: number;
    radius?: number;
    objects?: number;
    soundDecay?: number;
    systemDecay?: number;
}) {
    const len = Math.floor(rate * o.seconds), out = new Float32Array(len), rnd = mulberry32(o.seed), k = 44100 / rate;
    const objects = o.objects ?? 25, gain = Math.log(objects) * 4 / objects, radius = Math.pow(o.radius ?? .96, k);
    const a1 = -2 * radius * Math.cos(TAU * (o.freq ?? 3200) / rate), a2 = radius * radius;
    const sysDecay = Math.pow(o.systemDecay ?? .999, k), sndDecay = Math.pow(o.soundDecay ?? .95, k), chance = objects * k / 1024;
    let energy = Math.min(1, o.energy * .1 * 10), level = 0, y1 = 0, y2 = 0, e1 = 0;
    for (let n = 0; n < len; n++) {
        energy *= sysDecay;
        let input = 0;
        if (rnd() < chance) {
            level += energy;
            input = level;
        }
        level *= sndDecay;
        const y = input * gain - a1 * y1 - a2 * y2;
        y2 = y1;
        y1 = y;
        out[n] = y - e1;
        e1 = y;
    }
    return out;
}
export type Dx7Op = {
    ratio: number;
    detune?: number;
    level: number;
    rates: [
        number,
        number,
        number,
        number
    ];
    levels: [
        number,
        number,
        number,
        number
    ];
    feedback?: number;
    rateScale?: number;
};
const LEVEL_LUT = [0, 5, 9, 13, 17, 20, 23, 25, 27, 29, 31, 33, 35, 37, 39, 41, 42, 43, 45, 46];
const scaleOut = (l: number) => l >= 20 ? 28 + l : LEVEL_LUT[l];
class Dx7Env {
    level = 0;
    target = 0;
    inc = 0;
    ix = 0;
    rising = false;
    constructor(private o: Dx7Op, private outlevel: number) { this.advance(0); }
    advance(ix: number) {
        this.ix = ix;
        if (ix >= 4)
            return;
        let actual = (scaleOut(this.o.levels[ix]) >> 1 << 6) + this.outlevel - 4256;
        actual = Math.max(16, actual);
        this.target = actual * 65536;
        this.rising = this.target > this.level;
        const qrate = Math.min(63, ((this.o.rates[ix] * 41) >> 6) + (this.o.rateScale ?? 0));
        this.inc = (4 + (qrate & 3)) * Math.pow(2, 2 + 6 + (qrate >> 2));
    }
    step() {
        if (this.ix < 3) {
            if (this.rising) {
                if (this.level < 1716 * 65536)
                    this.level = 1716 * 65536;
                this.level += Math.floor(((17 * 16777216) - this.level) / 16777216) * this.inc;
                if (this.level >= this.target) {
                    this.level = this.target;
                    this.advance(this.ix + 1);
                }
            }
            else {
                this.level -= this.inc;
                if (this.level <= this.target) {
                    this.level = this.target;
                    this.advance(this.ix + 1);
                }
            }
        }
        return Math.pow(2, this.level / 16777216 - 14);
    }
}
export function dx7(rate: number, o: {
    f0: number;
    seconds: number;
    velocity: number;
    ops: Dx7Op[];
    mods: number[][];
    carriers: number[];
}) {
    const len = Math.floor(rate * o.seconds), out = new Float32Array(len), block = 64 * rate / 44100;
    const envs = o.ops.map(op => new Dx7Env(op, Math.min(127, scaleOut(op.level)) * 32 + Math.round((o.velocity - .5) * 160)));
    const phase = o.ops.map(() => 0), inc = o.ops.map(op => TAU * o.f0 * op.ratio * Math.pow(2, (op.detune ?? 0) / 1200) / rate);
    const amp = envs.map(e => e.step()), next = envs.map(e => e.step()), y = o.ops.map(() => 0), fb = o.ops.map(() => [0, 0]);
    let t = 0;
    for (let n = 0; n < len; n++) {
        if (++t >= block) {
            t -= block;
            for (let i = 0; i < amp.length; i++) {
                amp[i] = next[i];
                next[i] = envs[i].step();
            }
        }
        const f = t / block;
        for (let i = 0; i < o.ops.length; i++) {
            let mod = 0;
            for (const m of o.mods[i])
                mod += y[m];
            const op = o.ops[i];
            if (op.feedback) {
                mod += (fb[i][0] + fb[i][1]) * .5 * Math.pow(2, op.feedback - 8);
            }
            const g = amp[i] + (next[i] - amp[i]) * f;
            y[i] = g * Math.sin(phase[i] + TAU * mod);
            if (op.feedback) {
                fb[i][0] = fb[i][1];
                fb[i][1] = y[i];
            }
            phase[i] += inc[i];
            if (phase[i] > TAU)
                phase[i] -= TAU;
        }
        let s = 0;
        for (const c of o.carriers)
            s += y[c];
        out[n] = s;
    }
    return out;
}
export function formantVoice(rate: number, o: {
    f0: number;
    seconds: number;
    formants: Array<[
        number,
        number
    ]>;
    jitter: number;
    seed: number;
}) {
    const len = Math.floor(rate * o.seconds), out = new Float32Array(len);
    const sine = (p: number) => Math.sin(p * TAU);
    for (const [ff, amp] of o.formants) {
        const rnd = mulberry32(o.seed);
        const formant = Math.min(.25, ff / rate);
        let carrierPhase = 0, formantPhase = 0, nextSample = 0, carrier = o.f0 / rate, drift = 0;
        for (let n = 0; n < len; n++) {
            let thisSample = nextSample, next = 0;
            carrierPhase += carrier;
            if (carrierPhase >= 1) {
                carrierPhase -= 1;
                const reset = carrierPhase / carrier, before = sine(formantPhase + (1 - reset) * formant), after = sine(0), disc = after - before;
                thisSample += disc * .5 * reset * reset;
                const t = 1 - reset;
                next -= disc * .5 * t * t;
                formantPhase = reset * formant;
                drift += (rnd() - .5) * o.jitter;
                drift *= .97;
                carrier = o.f0 * (1 + drift) / rate;
            }
            else {
                formantPhase += formant;
                if (formantPhase >= 1)
                    formantPhase -= 1;
            }
            next += sine(formantPhase);
            nextSample = next;
            out[n] += thisSample * amp;
        }
    }
    return out;
}
