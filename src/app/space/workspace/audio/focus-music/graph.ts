import type { Group, NoteEvent, SongPlan } from "./composer.ts";
import { mulberry32 } from "./theory.ts";
import { roomSteps } from "./synth.ts";
import { groupOf, playNote, songEnergy, startBed, type Rack } from "./voices.ts";
export const CROSSFADE = 4;
export const MASTER_GAIN = 1;
const KNEE = .66, CEILING = .855;
const VOICES = 44;
const BUTTERWORTH = -3.0103;
const GROUPS: Group[] = ["keys", "hook", "pad", "bass", "drums", "perc", "fx"];
const LOUD_REF = 400;
export const STATION_LEVEL: Record<string, number> = {
    study: 1.08, focus: 1.48, work: 1.40, workout: .98, meditate: 1.02, sleep: 1.20, rain: .76, code: .87,
};
export function songTrim(plan: SongPlan): number {
    const station = STATION_LEVEL[plan.genre] ?? 1;
    const even = Math.max(.4, Math.min(2.5, Math.sqrt(LOUD_REF / Math.max(1e-6, songEnergy(plan)))));
    return plan.level * even * station;
}
type SharedRoom = {
    key: string;
    input: GainNode;
    conv: ConvolverNode;
    nodes: AudioNode[];
    users: number;
    seconds: number;
    damp: number;
    timer: number;
    ready: boolean;
};
export type Master = {
    ctx: BaseAudioContext;
    input: GainNode;
    out: AudioNode;
    rooms: Map<string, SharedRoom>;
};
export function hold(param: AudioParam, at: number) {
    if (typeof param.cancelAndHoldAtTime === "function")
        param.cancelAndHoldAtTime(at);
    else {
        const v = param.value;
        param.cancelScheduledValues(at);
        param.setValueAtTime(v, at);
    }
}
function clipCurve() {
    const n = 8193, curve = new Float32Array(n), span = CEILING - KNEE;
    for (let i = 0; i < n; i++) {
        const x = (i / (n - 1) * 2 - 1) * 2, a = Math.abs(x);
        curve[i] = Math.sign(x) * (a <= KNEE ? a : KNEE + span * Math.tanh((a - KNEE) / span)) / 2;
    }
    return curve;
}
export function buildMaster(ctx: BaseAudioContext): Master {
    const input = ctx.createGain(), hp = ctx.createBiquadFilter();
    const pre = ctx.createGain(), shaper = ctx.createWaveShaper(), post = ctx.createGain();
    hp.type = "highpass";
    hp.frequency.value = 30;
    hp.Q.value = .707;
    pre.gain.value = MASTER_GAIN * .5;
    shaper.curve = clipCurve();
    shaper.oversample = "none";
    post.gain.value = 2;
    const lr4 = (type: BiquadFilterType) => {
        const a = ctx.createBiquadFilter(), b = ctx.createBiquadFilter();
        for (const f of [a, b]) {
            f.type = type;
            f.frequency.value = 120;
            f.Q.value = BUTTERWORTH;
        }
        a.connect(b);
        return [a, b] as const;
    };
    const [lowA, lowB] = lr4("lowpass"), [highA, highB] = lr4("highpass"), mono = ctx.createGain(), sum = ctx.createGain();
    mono.channelCount = 1;
    mono.channelCountMode = "explicit";
    mono.channelInterpretation = "speakers";
    const msSplit = ctx.createChannelSplitter(2), msMerge = ctx.createChannelMerger(2);
    const mL = ctx.createGain(), mR = ctx.createGain(), midBus = ctx.createGain();
    const sL = ctx.createGain(), sR = ctx.createGain(), sideBus = ctx.createGain();
    const sideHp = ctx.createBiquadFilter(), sideAir = ctx.createBiquadFilter(), sideTrim = ctx.createGain(), sideInv = ctx.createGain();
    mL.gain.value = .5;
    mR.gain.value = .5;
    sL.gain.value = .5;
    sR.gain.value = -.5;
    sideHp.type = "highpass";
    sideHp.frequency.value = 240;
    sideHp.Q.value = .707;
    sideAir.type = "highshelf";
    sideAir.frequency.value = 4500;
    sideAir.gain.value = 1.8;
    sideTrim.gain.value = 1.04;
    sideInv.gain.value = -1;
    const subWarm = ctx.createBiquadFilter(), deMud = ctx.createBiquadFilter(), hdDetail = ctx.createBiquadFilter(), airSheen = ctx.createBiquadFilter();
    subWarm.type = "lowshelf";
    subWarm.frequency.value = 75;
    subWarm.gain.value = .9;
    deMud.type = "peaking";
    deMud.frequency.value = 280;
    deMud.Q.value = .80;
    deMud.gain.value = -1.8;
    hdDetail.type = "peaking";
    hdDetail.frequency.value = 4200;
    hdDetail.Q.value = .65;
    hdDetail.gain.value = 1.4;
    airSheen.type = "highshelf";
    airSheen.frequency.value = 9500;
    airSheen.gain.value = 2.1;
    input.connect(hp);
    hp.connect(lowA);
    lowB.connect(mono).connect(sum);
    hp.connect(highA);
    highB.connect(msSplit);
    msSplit.connect(mL, 0).connect(midBus);
    msSplit.connect(mR, 1).connect(midBus);
    msSplit.connect(sL, 0).connect(sideBus);
    msSplit.connect(sR, 1).connect(sideBus);
    sideBus.connect(sideHp).connect(sideAir).connect(sideTrim);
    midBus.connect(msMerge, 0, 0);
    midBus.connect(msMerge, 0, 1);
    sideTrim.connect(msMerge, 0, 0);
    sideTrim.connect(sideInv).connect(msMerge, 0, 1);
    msMerge.connect(sum);
    sum.connect(subWarm).connect(deMud).connect(hdDetail).connect(airSheen);
    if (typeof ctx.createDynamicsCompressor === "function") {
        const masterGlue = ctx.createDynamicsCompressor();
        masterGlue.threshold.value = -12;
        masterGlue.knee.value = 18;
        masterGlue.ratio.value = 1.35;
        masterGlue.attack.value = .038;
        masterGlue.release.value = .22;
        airSheen.connect(masterGlue).connect(pre);
    }
    else {
        airSheen.connect(pre);
    }
    pre.connect(shaper).connect(post);
    return { ctx, input, out: post, rooms: new Map() };
}
const rooms = new Map<string, AudioBuffer>();
function room(ctx: BaseAudioContext, seconds: number, damp: number, pre: number, ready: (ir: AudioBuffer) => void, jobs?: Array<() => void>) {
    const key = `${ctx.sampleRate}:${seconds.toFixed(1)}:${damp.toFixed(2)}:${pre.toFixed(3)}`, have = rooms.get(key);
    if (have) {
        rooms.delete(key);
        rooms.set(key, have);
        return ready(have);
    }
    const { steps, out: [l, r] } = roomSteps(ctx.sampleRate, seconds, damp, pre, 2);
    const done = () => {
        let ir = rooms.get(key);
        if (!ir) {
            ir = ctx.createBuffer(2, l.length, ctx.sampleRate);
            ir.getChannelData(0).set(l);
            ir.getChannelData(1).set(r);
            if (rooms.size >= 8)
                rooms.delete(rooms.keys().next().value!);
            rooms.set(key, ir);
        }
        ready(ir);
    };
    if (!jobs) {
        for (const step of steps)
            step();
        return done();
    }
    jobs.push(...steps, done);
}
const STATION_ROOM: Record<string, [
    number,
    number,
    number
]> = {
    study: [2.5, .42, .034], focus: [5.4, .34, .042], work: [2.0, .38, .032], workout: [2.3, .34, .032],
    meditate: [6.4, .36, .045], sleep: [6.8, .38, .046], rain: [2.2, .46, .028], code: [3.8, .34, .038],
};
function sharedRoom(master: Master, plan: SongPlan, jobs?: Array<() => void>): SharedRoom {
    const ctx = master.ctx, [seconds, damp, pre] = STATION_ROOM[plan.genre] ?? [plan.room.seconds, plan.room.damp, .036], key = `${seconds}:${damp}:${pre}`;
    let r = master.rooms.get(key);
    if (!r) {
        const nodes: AudioNode[] = [], make = <T extends AudioNode>(n: T) => { nodes.push(n); return n; };
        const input = make(ctx.createGain()), conv = make(ctx.createConvolver());
        conv.normalize = false;
        const split = make(ctx.createChannelSplitter(2)), merge = make(ctx.createChannelMerger(2));
        const dl = make(ctx.createDelay(.05)), dr = make(ctx.createDelay(.05));
        dl.delayTime.value = .012;
        dr.delayTime.value = .015;
        const lfo = make(ctx.createOscillator()), gl = make(ctx.createGain()), gr = make(ctx.createGain());
        lfo.frequency.value = .18;
        gl.gain.value = .0012;
        gr.gain.value = -.0012;
        lfo.connect(gl).connect(dl.delayTime);
        lfo.connect(gr).connect(dr.delayTime);
        lfo.start();
        const [wIn, wOut] = narrow(ctx, make, .12);
        input.connect(conv).connect(split);
        split.connect(dl, 0).connect(merge, 0, 0);
        split.connect(dr, 1).connect(merge, 0, 1);
        const recirc = seconds > 3.2 ? Math.min(.46, (seconds - 2.6) * .105) : 0;
        if (recirc > .02) {
            const fbDelay = make(ctx.createDelay(.25)), fbGain = make(ctx.createGain()), outNorm = make(ctx.createGain());
            fbDelay.delayTime.value = .118;
            fbGain.gain.value = recirc;
            outNorm.gain.value = Math.sqrt(1 - recirc * recirc);
            merge.connect(fbDelay).connect(fbGain).connect(input);
            merge.connect(outNorm).connect(wIn);
        }
        else {
            merge.connect(wIn);
        }
        wOut.connect(master.input);
        r = { key, input, conv, nodes, users: 0, seconds, damp, timer: 0, ready: false };
        master.rooms.set(key, r);
    }
    if (!r.ready) {
        const it = r;
        room(ctx, seconds, damp, pre, ir => {
            if (it.ready)
                return;
            try {
                it.conv.buffer = ir;
                it.ready = true;
            }
            catch { }
        }, jobs);
    }
    if (r.timer) {
        clearTimeout(r.timer);
        r.timer = 0;
    }
    r.users++;
    return r;
}
function leaveRoom(master: Master, r: SharedRoom) {
    if (--r.users > 0 || typeof setTimeout === "undefined")
        return;
    r.timer = setTimeout(() => {
        if (r.users > 0)
            return;
        for (const n of r.nodes) {
            try {
                (n as OscillatorNode).stop?.();
            }
            catch { }
            try {
                n.disconnect();
            }
            catch { }
        }
        master.rooms.delete(r.key);
    }, (r.seconds * 1.2 + 1) * 1000) as unknown as number;
}
const DISTANCE: Partial<Record<Group, {
    verb: number;
}>> = {
    pad: { verb: 1.12 }, fx: { verb: 1.22 }, perc: { verb: 1.08 },
};
function narrow(ctx: BaseAudioContext, make: <T extends AudioNode>(n: T) => T, k: number): [
    AudioNode,
    AudioNode
] {
    const split = make(ctx.createChannelSplitter(2)), merge = make(ctx.createChannelMerger(2));
    const norm = 1 / Math.sqrt((1 - k) ** 2 + k * k);
    const route = (from: number, to: number, g: number) => { const n = make(ctx.createGain()); n.gain.value = g * norm; split.connect(n, from).connect(merge, 0, to); };
    route(0, 0, 1 - k);
    route(1, 1, 1 - k);
    route(0, 1, k);
    route(1, 0, k);
    return [split, merge];
}
function equalPower(param: AudioParam, at: number, seconds: number, up: boolean) {
    param.setValueAtTime(up ? 0 : 1, at);
    for (let i = 1; i <= 16; i++)
        param.linearRampToValueAtTime(up ? Math.sin(Math.PI / 32 * i) : Math.cos(Math.PI / 32 * i), at + seconds * i / 16);
}
export type SongBus = Rack & {
    id: number;
    master: Master;
    room: SharedRoom;
    startAt: number;
    fades: GainNode[];
    exits: GainNode[];
    exiting?: boolean;
    nodes: AudioNode[];
    sources: Set<AudioScheduledSourceNode>;
    beds: Array<(horizon: number) => boolean>;
};
export function bedsUntil(bus: SongBus, horizon: number) {
    if (bus.beds.length)
        bus.beds = bus.beds.filter(more => !more(horizon));
}
let busIds = 0;
export function openSong(master: Master, plan: SongPlan, at: number, fadeIn: number, jobs?: Array<() => void>): SongBus {
    const ctx = master.ctx, nodes: AudioNode[] = [], sources = new Set<AudioScheduledSourceNode>();
    const make = <T extends AudioNode>(node: T) => { nodes.push(node); return node; };
    const gain = (value: number) => { const g = make(ctx.createGain()); g.gain.value = value; return g; };
    const lfo = (freq: number, depth: number, target: AudioParam) => {
        const o = ctx.createOscillator(), g = gain(depth);
        o.frequency.value = freq;
        o.connect(g).connect(target);
        o.start(at);
        sources.add(o);
    };
    const trim = songTrim(plan);
    const pre = gain(trim), fade = gain(0), fadeRoom = gain(0), exit = gain(1), exitRoom = gain(1);
    const warmthDb = Math.max(-1.0, Math.min(0, (plan.fx.warmth ?? 0) * .35));
    let busHead: AudioNode = pre;
    const rhythmic = plan.genre === "study" || plan.genre === "work" || plan.genre === "workout" || plan.genre === "code";
    if (rhythmic && typeof ctx.createDynamicsCompressor === "function") {
        const glue = make(ctx.createDynamicsCompressor());
        glue.threshold.value = plan.genre === "workout" ? -10 : -11;
        glue.knee.value = 12;
        glue.ratio.value = plan.genre === "workout" ? 2.0 : 1.55;
        glue.attack.value = .034;
        glue.release.value = .19;
        busHead.connect(glue);
        busHead = glue;
    }
    if (Math.abs(warmthDb) > .08) {
        const tilt = make(ctx.createBiquadFilter());
        tilt.type = "highshelf";
        tilt.frequency.value = 7500;
        tilt.gain.value = warmthDb;
        busHead.connect(tilt);
        busHead = tilt;
    }
    busHead.connect(fade).connect(exit).connect(master.input);
    const shared = sharedRoom(master, plan, jobs), verbIn = gain(1);
    const verbOut = gain(plan.room.level * .82 * trim);
    if (plan.genre === "sleep") {
        const roomTone = make(ctx.createBiquadFilter());
        roomTone.type = "lowpass";
        roomTone.Q.value = BUTTERWORTH;
        roomTone.frequency.value = 13500;
        verbIn.connect(roomTone).connect(fadeRoom);
    }
    else
        verbIn.connect(fadeRoom);
    fadeRoom.connect(verbOut).connect(exitRoom).connect(shared.input);
    for (const g of [fade, fadeRoom]) {
        g.gain.setValueAtTime(0, at);
        if (fadeIn > .5)
            equalPower(g.gain, at, fadeIn, true);
        else
            g.gain.linearRampToValueAtTime(1, at + fadeIn);
    }
    let echoIn: AudioNode | null = null;
    if (plan.echo.level > 0 && GROUPS.some(g => plan.mix[g].echo > 0)) {
        const dl = make(ctx.createDelay(2.6)), dr = make(ctx.createDelay(2.6));
        const damp = make(ctx.createBiquadFilter()), hpEcho = make(ctx.createBiquadFilter()), fb = gain(plan.echo.feedback);
        const pl = make(ctx.createStereoPanner()), pr = make(ctx.createStereoPanner()), echoOut = gain(plan.echo.level * .88);
        echoIn = gain(1);
        const baseT = Math.min(2.0, Math.max(.05, plan.echo.time));
        dl.delayTime.value = baseT;
        dr.delayTime.value = Math.min(2.45, baseT * 1.26);
        hpEcho.type = "highpass";
        hpEcho.frequency.value = 320;
        hpEcho.Q.value = .707;
        damp.type = "lowpass";
        damp.frequency.value = plan.genre === "sleep" ? 7200 : 9200;
        damp.Q.value = .5;
        pl.pan.value = -.58;
        pr.pan.value = .58;
        echoIn.connect(dl).connect(hpEcho).connect(damp).connect(dr).connect(fb).connect(dl);
        damp.connect(pl).connect(echoOut);
        dr.connect(pr).connect(echoOut);
        echoOut.connect(pre);
        const echoVerb = plan.genre === "sleep" || plan.genre === "meditate" || plan.genre === "focus" ? .38 : .26;
        echoOut.connect(gain(echoVerb)).connect(verbIn);
    }
    const pumped = plan.fx.pump > 0 ? gain(1) : null;
    pumped?.connect(pre);
    const used = new Set(plan.events.map(groupOf));
    const groups = {} as Record<Group, AudioNode>;
    for (const name of GROUPS) {
        const mix = plan.mix[name], g = gain(mix.gain), far = DISTANCE[name];
        groups[name] = g;
        if (!used.has(name)) {
            g.connect(pre);
            continue;
        }
        let tail: AudioNode = g;
        if (name === "keys") {
            const kAir = make(ctx.createBiquadFilter());
            kAir.type = "highshelf";
            kAir.frequency.value = 4800;
            kAir.gain.value = 1.8;
            tail.connect(kAir);
            tail = kAir;
            if (plan.fx.tremolo > 0) {
                const trem = gain(1 - .08 * plan.fx.tremolo), pan = make(ctx.createStereoPanner());
                lfo(4.3, .08 * plan.fx.tremolo, trem.gain);
                lfo(.21, .14 * plan.fx.tremolo, pan.pan);
                tail.connect(trem).connect(pan);
                tail = pan;
            }
        }
        else if (name === "hook") {
            const hDetail = make(ctx.createBiquadFilter());
            hDetail.type = "highshelf";
            hDetail.frequency.value = 4800;
            hDetail.gain.value = 2.0;
            tail.connect(hDetail);
            tail = hDetail;
        }
        else if (name === "drums") {
            const dAir = make(ctx.createBiquadFilter());
            dAir.type = "lowpass";
            dAir.frequency.value = 10500;
            dAir.Q.value = .5;
            tail.connect(dAir);
            tail = dAir;
        }
        else if (name === "perc") {
            const pAir = make(ctx.createBiquadFilter());
            pAir.type = "lowpass";
            pAir.frequency.value = 11500;
            pAir.Q.value = .5;
            tail.connect(pAir);
            tail = pAir;
        }
        else if (name === "pad") {
            const padHp = make(ctx.createBiquadFilter());
            const left = make(ctx.createStereoPanner()), chorus = make(ctx.createDelay(.05)), right = make(ctx.createStereoPanner()), sum = gain(.68);
            const deepCosmos = plan.genre === "sleep" || plan.genre === "meditate" || plan.genre === "focus";
            padHp.type = "highpass";
            padHp.frequency.value = deepCosmos ? 52 : 95;
            padHp.Q.value = .707;
            left.pan.value = -.19;
            right.pan.value = .19;
            chorus.delayTime.value = .015;
            lfo(.19, .0009, chorus.delayTime);
            tail.connect(padHp);
            padHp.connect(left).connect(sum);
            padHp.connect(chorus).connect(right).connect(sum);
            tail = sum;
        }
        tail.connect(mix.pump && pumped ? pumped : pre);
        if (mix.verb > 0)
            tail.connect(gain(mix.verb * (far?.verb ?? 1))).connect(verbIn);
        if (mix.echo > 0 && echoIn)
            tail.connect(gain(mix.echo)).connect(echoIn);
    }
    const bed = gain(trim);
    if (plan.beds.length) {
        const bedTone = make(ctx.createBiquadFilter());
        bedTone.type = "lowpass";
        bedTone.frequency.value = 14000;
        bedTone.Q.value = .5;
        const [bedIn, bedOut] = narrow(ctx, make, .14);
        bed.connect(bedTone).connect(bedIn);
        bedOut.connect(fade);
    }
    const places = new Map<string, AudioNode>();
    const at_ = (group: Group, p: number) => {
        const key = `${group}:${p}`;
        let node = places.get(key);
        if (!node) {
            const pan = make(ctx.createStereoPanner());
            pan.channelCount = 1;
            pan.channelCountMode = "explicit";
            pan.pan.value = p;
            pan.connect(groups[group]);
            places.set(key, pan);
            node = pan;
        }
        return node;
    };
    const atStereo_ = (group: Group, p: number) => {
        if (!p)
            return groups[group];
        const key = `st:${group}:${p}`;
        let node = places.get(key);
        if (!node) {
            const pan = make(ctx.createStereoPanner());
            pan.pan.value = p * .65;
            pan.connect(groups[group]);
            places.set(key, pan);
            node = pan;
        }
        return node;
    };
    const bus: SongBus = {
        id: ++busIds, ctx, master, room: shared, plan, groups, at: at_, atStereo: atStereo_, bed, pump: pumped ? pumped.gain : null, rng: mulberry32(plan.seed ^ 0x5bd1e995), robin: {},
        startAt: at, fades: [fade, fadeRoom], exits: [exit, exitRoom], nodes, sources, beds: [],
        track: s => { sources.add(s); }, untrack: s => { sources.delete(s); },
    };
    const end = at + plan.length + CROSSFADE + 1;
    bus.beds = plan.beds.map(b => startBed(bus, b, at, end));
    bedsUntil(bus, at + 1);
    return bus;
}
export function fadeOut(bus: SongBus, at: number, seconds: number, planned: boolean) {
    for (const g of bus.fades) {
        if (planned)
            equalPower(g.gain, at, seconds, false);
    }
    if (!planned)
        for (const g of bus.exits) {
            if (bus.exiting) {
                hold(g.gain, at);
                g.gain.linearRampToValueAtTime(0, at + seconds);
                continue;
            }
            g.gain.setValueAtTime(1, at);
            g.gain.linearRampToValueAtTime(0, at + seconds);
        }
    if (!planned)
        bus.exiting = true;
}
export function closeBus(bus: SongBus) {
    for (const s of [...bus.sources]) {
        try {
            s.stop();
        }
        catch { }
        try {
            s.disconnect();
        }
        catch { }
    }
    bus.sources.clear();
    for (const n of bus.nodes) {
        try {
            n.disconnect();
        }
        catch { }
    }
    leaveRoom(bus.master, bus.room);
}
const PERCUSSION = new Set(["kick", "snare", "rim", "hat", "hat-open", "ride", "brush-tap", "brush-swish", "clap", "shaker", "tom", "crash", "riser", "thunder"]);
export class Polyphony {
    private until = new Float64Array(VOICES);
    private owner = new Int32Array(VOICES);
    fill(bus: SongBus, cursor: number, now: number, horizon: number, onNote?: (e: NoteEvent, t: number) => void): number {
        const events = bus.plan.events;
        bedsUntil(bus, horizon);
        while (cursor < events.length) {
            const e = events[cursor], t = bus.startAt + e.t;
            if (t > horizon)
                break;
            cursor++;
            if (t < now - .012)
                continue;
            const start = Math.max(t, now);
            let slot = -1;
            if (!PERCUSSION.has(e.i)) {
                for (let i = 0; i < VOICES; i++)
                    if (this.until[i] <= start) {
                        slot = i;
                        break;
                    }
                if (slot < 0)
                    continue;
            }
            let end: number;
            try {
                end = playNote(bus, e, start);
            }
            catch {
                continue;
            }
            if (slot >= 0) {
                this.until[slot] = end;
                this.owner[slot] = bus.id;
            }
            onNote?.(e, start);
        }
        return cursor;
    }
    release(bus: SongBus, at: number) {
        for (let i = 0; i < VOICES; i++)
            if (this.owner[i] === bus.id && this.until[i] > at)
                this.until[i] = at;
    }
}
