import { above, bedCurve, clamp, Comp, cosmosJourney, FX0, groove, HOOKS_16TH, HOOKS_3_SLOW, HOOKS_8TH, HOOKS_SLOW, HOOKS_SOUL, jazzVoicing, ladder, mixOf, parse, PENT_MAJ, PENT_MIN, place, QUAL, themeReply, tonesOf, varyHook, voice, writeHook, type BassStep, type Bed, type Chord, type GrooveStyle, type Inst, type L, type Shape } from "./theory.ts";
export type Style = {
    id: string;
    name: string;
    keys?: number[];
    make: (c: Comp) => Shape;
};
const g = (st: GrooveStyle) => (c: Comp): Shape => { c.info.name = st.name; const length = groove(c, st); return { length, ...st.sound(c) }; };
const DRIVE: BassStep[] = Array.from({ length: 16 }, (_, k) => [k * .25, k % 8 === 7 ? 12 : 0, .2, k % 4 === 0 ? .78 : .6] as BassStep);
const OCTAVES: BassStep[] = Array.from({ length: 8 }, (_, k) => [k * .5, k % 2 ? 12 : 0, .42, k % 2 ? .62 : .74] as BassStep);
const LOFI_MAJOR = [
    "IVmaj9 | IIIm7 | IIm9 | Imaj9",
    "Imaj9 | IIIm7 | IVmaj9 | IVm6 | Imaj9 | VIm9 | IIm9 | V7sus",
    "IVmaj9 | V9 | IIIm7 | VIm9 | IIm9 | V7sus | Imaj9 | Iadd9",
    "Imaj9 | VIm9 | IIm9 | V7sus",
    "IVmaj9 | IIIm7 VI7 | IIm9 | V7sus | Imaj9 | IVmaj9 | IIIm7 | VIm9",
    "VIm9 | IVmaj9 | Imaj9 | Vsus4 | IIm9 | IIIm7 | IVmaj9 | IVm6",
    "Imaj9 | IVmaj9 | IIIm7 | VIm9"
];
const LOFI_MINOR = [
    "Im9 | IVm9 | bVII9 | bIIImaj9",
    "Im9 | bVImaj9 | bIIImaj9 | bVII9 | IVm9 | bVImaj9 | bVIIsus4 | Im9",
    "IVm9 | bVII9 | bIIImaj9 | bVImaj9 | Im9 | IVm9 | bVImaj9 | V7sus",
    "Im9 | Vm7 | bVImaj9 | bVII9",
    "bVImaj9 | bVII9 | Im9 | bIIImaj9 | IVm9 | bVII9 | Im9 | V7sus",
    "Im9 | bVImaj9 | IVm9 | V7sus"
];
const lofiSound = (o: {
    tone?: number;
    warmth?: number;
    wobble: number;
    tremolo?: number;
    room?: number;
    echo?: number;
    pump?: number;
    padCut?: number;
    shimmer?: number;
}) => (c: Comp): Omit<Shape, "length"> => ({
    kit: "lofi", a4: 440, tone: o.tone ?? 18000, level: 1, beds: [],
    room: { seconds: o.room ?? 2.5, damp: .42, level: .82 },
    echo: { time: c.beat * .75, feedback: o.echo ?? .30, level: .40 },
    mix: mixOf({
        keys: { verb: .28, echo: .10, pump: (o.pump ?? 0) > 0, gain: 1.24 },
        hook: { verb: .34, echo: .24, pump: (o.pump ?? 0) > 0, gain: 1.18 },
        pad: { verb: .44, pump: (o.pump ?? 0) > 0, gain: .80 },
        bass: { verb: .03, gain: .90 },
        drums: { verb: .12, gain: .92 },
        perc: { verb: .16, gain: 1.22 },
        fx: { verb: .46, gain: .88 },
    }),
    fx: { ...FX0, wobble: o.wobble * .35, tremolo: o.tremolo ?? 0, padCut: o.padCut ?? 3600, pump: o.pump ?? 0, warmth: 0, shimmer: o.shimmer ?? .60 },
});
const STUDY: Style[] = [
    { id: "study-chillhop", name: "Golden hour Rhodes & cinema beats", make: g({
            name: "Golden hour Rhodes & cinema beats", groove: "organic J Dilla pocket, warm Rhodes & jazz guitar", bpm: [76, 84], swing: [.58, .63], unit: .25, meter: 4, minor: .40,
            progs: [LOFI_MAJOR, LOFI_MINOR], hold: 1,
            chords: { inst: "ep", voicing: "jazz", lo: 52, vel: .46, roll: .032, rhythm: [[[[0, 3.75]]], [[[0, 2.25], [2.5, 1.35]]], [[[0, 1.5], [1.75, 2.1]]]] },
            bloom: { inst: "strings", lo: 55, vel: .44 },
            galaxy: { lo: 50, vel: .34 },
            cymbalSwell: true,
            bass: { inst: "ebass", lo: 28, hi: 42, pats: [
                    [[0, 0, 1.7, .76], [2.5, 0, 1.1, .64], [3.5, "A", .45, .50]],
                    [[0, 0, .85, .76], [1, 0, 1.2, .62], [2.5, "F", 1.1, .60], [3.5, "A", .42, .46]],
                    [[0, 0, 2.3, .76], [2.5, "T", .9, .58], [3.5, "F", .45, .52]]
                ] },
            kit: "lofi", lay: .020,
            drums: [
                { kick: "X.....x...x....." + "X......x..x.....", snare: "....x.......x..." + "....x.......x..g", hat: "x.o.x.o.x.o.x.o." + "x.o.x.o.x.o.x.oo" },
                { kick: "X......x..x....." + "X.....x.x.......", snare: "....x.......x..." + "....x..g....x...", hat: "o.x.o.x.o.x.o.x.", "hat-open": "..............................x." },
                { kick: "X.........x....." + "X.......x.......", rim: "....x.......x..." + "....x..g....x...", hat: "x...o.x.o...x.o.", shaker: "..g...g...g...g." }
            ],
            hook: { inst: "jazzgtr", lo: 55, hi: 71, scale: "pent", cells: HOOKS_SOUL, vel: .48, counter: "vibes" },
            form: "loop", sound: lofiSound({ tone: 13800, warmth: -1.6, wobble: .52, tremolo: .52, pump: .18 }),
        }) },
    { id: "study-felt", name: "Rainy window felt piano & slow shimmer", make: g({
            name: "Rainy window felt piano & slow shimmer", groove: "intimate felt piano, cello, galaxy shimmer & half-time", bpm: [68, 76], swing: [.55, .60], unit: .25, meter: 4, minor: .38,
            progs: [LOFI_MAJOR, LOFI_MINOR], hold: 1,
            chords: { inst: "felt", voicing: "open", lo: 48, vel: .52, roll: .040, rhythm: [[[[0, 3.85]]], [[[0, 2.5], [2.5, 1.45]]], [[[0, 3.85]], [[0, 1.8], [2, 1.9]]]] },
            pad: { inst: "cinpad", lo: 52, vel: .38 },
            bloom: { inst: "cello", lo: 45, vel: .48 },
            galaxy: { lo: 48, vel: .42 },
            cymbalSwell: true,
            bass: { inst: "sub", lo: 30, hi: 43, pats: [[[0, 0, 3.8, .72]], [[0, 0, 2.4, .72], [2.75, 0, 1.1, .56]], [[0, 0, 1.9, .70], [2, "F", 1.8, .58]]] },
            kit: "lofi", lay: .022,
            drums: [
                { kick: "X.........x....." + "X.......x.x.....", snare: "........x.......", hat: "o...o...o...o..." + "o...o...o...o.g." },
                { kick: "X.........x....." + "X.....x.........", rim: "....x.......x...", shaker: "g.o.g.o.g.o.g.o." },
                { kick: "X...............", rim: "........x.......", "brush-swish": "x...o...x...o..." }
            ],
            hook: { inst: "felt", lo: 67, hi: 83, scale: "key", cells: HOOKS_SLOW, vel: .60, counter: "cello" },
            form: "loop", sound: lofiSound({ tone: 13200, warmth: -2.0, wobble: .65, room: 3.0, echo: .30, pump: .14, shimmer: .75 }),
        }) },
    { id: "study-nylon", name: "Sunset terrace — nylon guitar & flute", make: g({
            name: "Sunset terrace — nylon guitar & flute", groove: "warm cross-stick pocket, rolled guitars & expressive flute", bpm: [72, 80], swing: [.58, .63], unit: .25, meter: 4, minor: .45,
            progs: [["IVmaj9 | IIIm7 | VIm9 | V7sus", "Imaj9 | IIIm7 | IVmaj9 | IVm6 | Imaj9 | VIm9 | IIm9 | V7sus", "IIm9 | IIIm7 | IVmaj9 | V7sus"], ["Im9 | IVm9 | Im9 | IVm9", "Im9 | bVImaj9 | IVm9 | V7sus | Im9 | bIIImaj9 | bVImaj9 | bVII9", "IVm9 | Im9 | bVImaj9 | bVII9"]], hold: 1,
            chords: { inst: "nylon", voicing: "spread", lo: 45, vel: .52, roll: .034, pan: -.16, rhythm: [[[[0, 2.2], [2.5, 1.4]]], [[[0, 1.5], [1.75, 1.2], [3, .9]]], [[[0, 3.7]]]] },
            pad: { inst: "ep", lo: 53, vel: .34, g: "keys" },
            bloom: { inst: "strings", lo: 57, vel: .42 },
            cymbalSwell: true,
            bass: { inst: "ebass", lo: 28, hi: 42, pats: [
                    [[0, 0, 2.4, .74], [2.5, "F", 1.2, .62]],
                    [[0, 0, 1.4, .74], [1.5, "F", .5, .52], [2, 12, 1.4, .58], [3.5, "A", .5, .48]],
                    [[0, 0, 1.8, .72], [2, "T", .9, .58], [3, "F", .9, .56]]
                ] },
            kit: "lofi", lay: .016,
            drums: [
                { kick: "X.......x.x....." + "X.........x.....", rim: "....x.......x...", shaker: "xgogxgogxgogxgog" },
                { kick: "X......x..x....." + "X.......x.......", rim: "....x.......x..." + "....x.......x.g.", hat: "o.o.x.o.o.o.x.o." },
                { kick: "X.........x.....", "brush-swish": "x...x...x...x...", rim: "....o.......x..." }
            ],
            hook: { inst: "flute", lo: 67, hi: 83, scale: "pent", cells: HOOKS_SOUL, vel: .56, counter: "jazzgtr" },
            form: "loop", sound: lofiSound({ tone: 14500, warmth: -1.2, wobble: .50, echo: .34, pump: .16 }),
        }) },
    { id: "study-dreamy", name: "Slow reverb cloud lo-fi — harp & galaxy", make: g({
            name: "Slow reverb cloud lo-fi — harp & galaxy", groove: "dreamy slowed-reverb felt piano, harp & galaxy shimmer", bpm: [68, 76], swing: [.55, .60], unit: .25, meter: 4, minor: .42,
            progs: [LOFI_MAJOR, LOFI_MINOR], hold: 1,
            chords: { inst: "felt", voicing: "jazz", lo: 52, vel: .48, roll: .034, rhythm: [[[[0, 3.85]]], [[[0, 2.2], [2.5, 1.45]]]] },
            pad: { inst: "cinpad", lo: 53, vel: .44 },
            bloom: { inst: "strings", lo: 55, vel: .46 },
            galaxy: { lo: 50, vel: .46 },
            cymbalSwell: true,
            arp: { inst: "harp", lo: 60, hi: 79, step: .5, vel: .38, shapes: [[0, 1, 2, 3, 2, 1, 0, 2], [0, 2, 1, 3, 2, 0, 1, 3], [0, 3, 2, 1, 2, 3, 1, 0]], mask: [[1, 0, 1, 1, 0, 1, 0, 1], [1, 0, 0, 1, 1, 0, 1, 0]] },
            bass: { inst: "ebass", lo: 28, hi: 42, pats: [[[0, 0, 1.8, .74], [2.5, "F", 1.2, .62]], [[0, 0, 3.6, .72]]] },
            kit: "lofi", lay: .018,
            drums: [
                { kick: "X.......x.x....." + "X.....x...x.....", snare: "....x.......x...", hat: "o.x.o.x.o.x.o.x." },
                { kick: "X.........x....." + "X.......x.......", rim: "....x.......x...", hat: "o...x...o...x..." },
                { kick: "X.........o.....", rim: "........x.......", "hat-open": "............o..." }
            ],
            hook: { inst: "flute", lo: 66, hi: 81, scale: "pent", cells: HOOKS_SLOW, vel: .54, counter: "celestia" },
            form: "loop", sound: lofiSound({ tone: 13600, warmth: -1.8, wobble: .58, room: 3.2, echo: .42, padCut: 2400, pump: .16, shimmer: .82 }),
        }) },
    { id: "study-kalimba", name: "Kyoto cinema lounge — Steinway & vibes", make: g({
            name: "Kyoto cinema lounge — Steinway & vibes", groove: "feel-good Nujabes jazz-hop, Steinway, vibes & brushes", bpm: [74, 84], swing: [.59, .64], unit: .25, meter: 4, minor: .35,
            progs: [LOFI_MAJOR, LOFI_MINOR], hold: 1,
            chords: { inst: "piano", voicing: "jazz", lo: 52, vel: .48, roll: .024, rhythm: [[[[0, 3.6]]], [[[0, 1.75], [2, 1.85]]], [[[0, 2.5], [2.75, 1.1]]]] },
            bloom: { inst: "strings", lo: 57, vel: .46 },
            cymbalSwell: true,
            bass: { inst: "upright", lo: 30, hi: 44, pats: [
                    [[0, 0, 1.8, .74], [2, "F", 1.8, .64]],
                    [[0, 0, 1, .74], [1, "T", 1, .62], [2, "F", 1, .64], [3, "A", 1, .56]],
                    [[0, 0, 2.4, .74], [2.5, "F", .9, .60], [3.5, "A", .45, .54]]
                ] },
            kit: "jazz", lay: .014,
            drums: [
                { kick: "X.........x.....", "brush-swish": "x...x...x...x...", rim: "....x.......x...", hat: "....o.......o..." },
                { kick: "X.......x.x.....", ride: "x...x.o.x...x.o.", snare: "....x.......x...", hat: "....o.......o..." },
                { kick: "X.....x...x.....", "brush-swish": "x..ox...x..ox...", rim: "....x..g....x..." }
            ],
            hook: { inst: "vibes", lo: 64, hi: 81, scale: "pent", cells: HOOKS_SOUL, vel: .62, counter: "flute" },
            form: "loop", sound: lofiSound({ tone: 15200, warmth: -.8, wobble: .36, room: 2.4, echo: .28 }),
        }) },
    { id: "study-cinema", name: "Cinematic study — piano, strings & pulse", make: g({
            name: "Cinematic study — piano, strings & pulse", groove: "uplifting film-score piano, soaring strings & organic pulse", bpm: [74, 84], swing: [.51, .55], unit: .25, meter: 4, minor: .35,
            progs: [["Iadd9 | VIm9 | IVmaj9 | Vsus4 | Imaj9 | IIIm7 | IVmaj9 | IVm6", "IVmaj9 | Imaj9 | VIm9 | Vsus4", "Imaj9 | VIm9 | IVmaj9 | Vadd9"], ["Im9 | bVImaj9 | bIIImaj9 | bVIIadd9", "bVImaj9 | bVIIadd9 | Im9 | bIIImaj9 | IVm9 | bVImaj9 | Vsus4 | Im9"]], hold: 1,
            chords: { inst: "piano", voicing: "open", lo: 48, vel: .48, roll: .028, rhythm: [[[[0, 3.85]]], [[[0, 2.0], [2, 1.85]]]] },
            pad: { inst: "cinpad", lo: 52, vel: .38 },
            bloom: { inst: "strings", lo: 58, vel: .48 },
            galaxy: { lo: 50, vel: .40 },
            cymbalSwell: true,
            arp: { inst: "harp", lo: 60, hi: 81, step: .5, vel: .38, shapes: [[0, 2, 1, 3, 2, 1, 0, 2], [0, 1, 2, 3, 2, 3, 1, 0]], mask: [[1, 0, 1, 1, 0, 1, 1, 0], [1, 1, 0, 1, 0, 1, 0, 1]] },
            bass: { inst: "sub", lo: 30, hi: 43, pats: [[[0, 0, 3.8, .70]], [[0, 0, 2.4, .70], [2.5, "F", 1.3, .58]]] },
            kit: "soft", lay: .010,
            drums: [
                { kick: "X.......o...x..." + "X.........o.....", rim: "....x.......x...", shaker: "o.g.o.g.o.g.o.g." },
                { kick: "X.........x....." + "X.......x.......", snare: "........x.......", hat: "o...x...o...x..." },
                { kick: "X.......o.......", rim: "....o.......x...", "brush-swish": "x...o...x...o..." }
            ],
            hook: { inst: "felt", lo: 64, hi: 81, scale: "key", cells: HOOKS_SLOW, vel: .58, double: "flute", doubleUp: 0, counter: "cello" },
            form: "loop", sound: lofiSound({ tone: 15200, warmth: -1.0, wobble: .24, room: 3.4, echo: .36, padCut: 3000, pump: .14, shimmer: .70 }),
        }) }
];
const FOCUS_MAJOR = [
    "Iadd9 | VIm9 | IVmaj9 | Vsus4 | Imaj9 | IIIm7 | IVmaj9 | IVm6",
    "Imaj9 | IVmaj9 | VIm9 | Vsus4",
    "VIm9 | IVmaj9 | Iadd9 | Vsus4 | IIm9 | IVmaj9 | Imaj9 | Vadd9",
    "Imaj9 | IIIm7 | IVmaj9 | Vsus4",
    "IVmaj9 | Iadd9 | VIm9 | IVmaj9"
];
const FOCUS_MINOR = [
    "Im9 | bVImaj9 | bIIImaj9 | bVIIadd9 | IVm9 | bVImaj9 | bVIIsus4 | Im9",
    "Im9 | IVm9 | bVImaj9 | bVIIadd9",
    "Im9 | bVIIadd9 | bVImaj9 | bVIIadd9",
    "bVImaj9 | bIIImaj9 | Im9 | Vsus4"
];
const cinemaFocusSound = (o: {
    tone?: number;
    warmth?: number;
    room: number;
    echo: number;
    fb: number;
    padCut: number;
    kit?: "soft" | "lofi";
    shimmer?: number;
}) => (c: Comp): Omit<Shape, "length"> => ({
    kit: o.kit ?? "soft", a4: 440, tone: o.tone ?? 18500, level: 1, beds: [],
    room: { seconds: o.room, damp: .34, level: .96 },
    echo: { time: c.beat * .75, feedback: o.fb, level: o.echo },
    mix: mixOf({
        keys: { verb: .38, echo: .22, gain: 1.30 },
        hook: { verb: .44, echo: .32, gain: 1.34 },
        pad: { verb: .50, gain: .94 },
        bass: { verb: .06, gain: .88 },
        fx: { verb: .56, echo: .24, gain: .95 },
        drums: { verb: .14, gain: .86 },
        perc: { verb: .20, gain: 1.30 },
    }),
    fx: { ...FX0, padCut: o.padCut, warmth: 0, shimmer: o.shimmer ?? .78 },
});
function cinematicHorizon(c: Comp): Shape {
    c.info.name = "Cinematic horizon — felt piano & orchestra";
    c.minor = c.chance(.45);
    c.setTempo(c.int(62, 72));
    const B = 4;
    const progA = parse(c.pick(["Iadd9 | VIm9 | IVmaj9 | Vsus4", "Imaj9 | IIIm7 | IVmaj9 | Vsus4", "Im9 | bVImaj9 | bIIImaj9 | bVIIadd9", "Im9 | IVm9 | bVImaj9 | bVIIadd9"].slice(c.minor ? 2 : 0, c.minor ? 4 : 2)), c.root).map(bar => bar[0]);
    const progB = parse(c.pick(c.minor ? ["bVImaj9 | bIIImaj9 | IVm9 | Vsus4", "IVm9 | bVIIadd9 | bVImaj9 | Im9"] : ["VIm9 | IVmaj9 | IIm9 | Vsus4", "IVmaj9 | IIIm7 | IIm9 | Imaj9"]), c.root).map(bar => bar[0]);
    const hold = 2, cycleBars = progA.length * hold;
    const cycles = clamp(Math.round(c.r(215, 275) / (cycleBars * c.bar)), 6, 11);
    const patA = c.pick([[0, 1, 2, 1, 3, 2, 1, 2], [0, 2, 1, 2, 3, 1, 2, 1], [0, 1, 2, 3, 2, 1, 2, 1]]);
    const patB = c.pick([[0, 2, 3, 2, 1, 2, 3, 1], [0, 1, 3, 2, 0, 2, 3, 1]]);
    let strPrev: number[] | null = null;
    const scale = ladder(c.keyScale, 64, 81);
    const hook = writeHook(c, { B, rhythm: c.pick(HOOKS_SLOW), ladder: scale, chordAt: bar => progA[Math.floor(bar / hold) % progA.length], inst: "felt", vel: .58, pan: .1 });
    const hook2 = varyHook(c, hook.notes, { B, rhythm: c.pick(HOOKS_SLOW), ladder: scale, chordAt: bar => progA[Math.floor(bar / hold) % progA.length], inst: "felt", vel: .60, pan: .1, lift: true });
    const bridgeHook = writeHook(c, { B, rhythm: c.pick(HOOKS_SLOW), ladder: scale, chordAt: bar => progB[Math.floor(bar / hold) % progB.length], inst: "flute", vel: .52, pan: -.12 });
    for (let cyc = 0; cyc < cycles; cyc++) {
        const isB = cyc === Math.floor(cycles * .5) || cyc === Math.floor(cycles * .5) + 1;
        const isFloat = cyc === Math.floor(cycles * .5);
        const active = isB ? progB : progA;
        const crest = cyc >= 2 && cyc < cycles - 1;
        const peak = cyc === cycles - 2 || cyc === Math.floor(cycles * .5) + 1;
        const bar0 = cyc * cycleBars;
        if (cyc === 2 || cyc === Math.floor(cycles * .5) + 1) {
            c.add(Math.max(0, c.tb(bar0 * B) - 3.8), 4.2, "swell", 0, .52, 0, "fx");
        }
        active.forEach((ch, ci) => {
            const b0 = (bar0 + ci * hold) * B, len = hold * B;
            const root = place(ch.root, 40, 36, 48), q = QUAL[ch.q].tones;
            const arpNotes = [root + 12, root + 19, root + 24 + q[1], root + 24 + (q[3] ?? q[2])];
            const pat = isB ? patB : patA;
            if (isFloat) {
                arpNotes.forEach((nn, j) => c.add(c.tb(b0) + j * .14, len * c.bar / B * .9, "felt", nn, c.vel(.44 - j * .03), -.08 + j * .05, "keys"));
                c.add(c.tb(b0), len * c.bar / B + 1.2, "galaxy", root + 12, .42, 0, "pad");
            }
            else {
                const ostGain = cyc === cycles - 1 ? .74 : peak ? 1.0 : .88;
                for (let s = 0; s < len * 2; s++) {
                    if (cyc === cycles - 1 && s >= len)
                        break;
                    if (s % 8 === 7 && c.chance(.22))
                        continue;
                    const n = arpNotes[pat[s % pat.length]];
                    c.add(c.tb(b0 + s * .5) + c.hum(8), c.beat * 1.55, "felt", n, c.vel((s % 4 === 0 ? .48 : .35) * ostGain), -.06, "keys");
                }
            }
            if (cyc >= 1)
                c.add(c.tb(b0), len * c.bar / B + .6, "cello", place(ch.root, 43, 38, 49), peak ? .42 : .34, -.18, "pad");
            c.add(c.tb(b0), len * c.bar / B + .8, "cinpad", root + 12, .30, 0, "pad");
            if (crest) {
                strPrev = voice(tonesOf(ch).slice(0, 3), 55, 72, strPrev);
                strPrev.forEach((nn, j) => c.add(c.tb(b0) + j * .07, len * c.bar / B + .8, "strings", nn, peak ? .42 : .32, [-.38, .38, 0][j], "pad"));
            }
            if (peak && ci % 2 === 0) {
                c.add(c.tb(b0 + 1), len * c.bar / B * .85, "horn", place((ch.root + 7) % 12, 54, 48, 60), .34, .18, "pad");
            }
        });
        if (isFloat)
            c.stamp(bridgeHook.notes, bar0, { hum: 12, gain: .94 });
        else if (cyc === 1)
            c.stamp(hook.notes, bar0, { hum: 10, gain: .92 });
        else if (cyc === cycles - 2)
            c.stamp(hook2, bar0, { hum: 11, gain: 1.04 });
    }
    const endBar = cycles * cycleBars, endT = c.tb(endBar * B);
    const homeRoot = place(c.root, 40, 36, 47);
    [homeRoot, homeRoot + 7, homeRoot + 12 + (c.minor ? 3 : 4), homeRoot + 14].forEach((n, j) => c.add(endT + j * .10, 7.2, "felt", n, .44 - j * .03, -.04, "keys"));
    c.add(endT, 7.5, "cello", place(c.root, 43, 38, 49), .34, -.15, "pad");
    c.add(endT, 8.0, "galaxy", homeRoot + 12, .36, 0, "pad");
    c.info.palette = "felt piano, orchestral strings, cello, French horn, galaxy shimmer, flute";
    c.info.prog = progA.map(x => x.q).join(" → ");
    c.info.groove = "evolving neoclassical 8ths & nebula float";
    c.info.motif = hook.text;
    c.info.meter = "4/4";
    return { length: endT + 7.2, ...cinemaFocusSound({ tone: 15200, room: 5.4, echo: .40, fb: .38, padCut: 3400 })(c) };
}
function chamberFlow(c: Comp): Shape {
    c.info.name = "Minimalist chamber flow — piano & harp";
    c.minor = c.chance(.42);
    c.setTempo(c.int(72, 84));
    const B = 4;
    const journey = cosmosJourney(c, c.minor, c.int(16, 22));
    const hold = 2;
    let strPrev: number[] | null = null;
    const patterns = [[0, 1, 2, 3, 4, 3, 2, 1], [0, 2, 1, 3, 4, 2, 3, 1], [0, 1, 3, 2, 4, 3, 1, 2]];
    journey.chords.forEach((ch, ci) => {
        const frac = ci / Math.max(1, journey.chords.length - 1);
        const b0 = ci * hold * B, len = hold * B;
        const root = place(ch.root, 43, 38, 49), q = QUAL[ch.q].tones;
        const pNotes = [root + 12, root + 19, root + 24 + q[1], root + 24 + q[2], root + 26];
        const hNotes = [root + 24, root + 24 + q[1], root + 31, root + 36];
        const openFloat = frac > .42 && frac < .58;
        const peak = frac >= .58 && frac < .86;
        const pat = patterns[Math.floor(ci / 4) % patterns.length];
        if (openFloat) {
            [pNotes[0], pNotes[1], pNotes[2], pNotes[4]].forEach((n, j) => c.add(c.tb(b0) + j * .14, len * c.bar / B * .92, "piano", n, c.vel(.42 - j * .03), -.14 + j * .08, "keys"));
            c.add(c.tb(b0), len * c.bar / B + 1.2, "galaxy", root + 12, .38, 0, "pad");
        }
        else {
            for (let s = 0; s < len * 2; s++) {
                if (ci === journey.chords.length - 1 && s >= len)
                    break;
                if (s % 8 === 7 && c.chance(.25))
                    continue;
                c.add(c.tb(b0 + s * .5) + c.hum(6), c.beat * 1.4, "piano", pNotes[pat[s % 8]], c.vel(s % 4 === 0 ? .46 : .34), -.18, "keys");
                if (ci >= 2 && ci < journey.chords.length - 1 && (s % 4 === 1 || (peak && s % 4 === 3))) {
                    c.add(c.tb(b0 + s * .5) + c.hum(7), c.beat * 2.1, "harp", hNotes[(s + ci) % hNotes.length], c.vel(.38), .22, "hook");
                }
            }
        }
        if (ci >= 1)
            c.add(c.tb(b0), len * c.bar / B + .7, "cello", root, peak ? .40 : .32, -.14, "pad");
        if (frac >= .22 && frac < .92) {
            strPrev = voice(tonesOf(ch).slice(0, 3), 57, 74, strPrev);
            strPrev.forEach((nn, j) => c.add(c.tb(b0) + j * .06, len * c.bar / B + .8, "strings", nn, peak ? .40 : .30, [-.4, .4, 0][j], "pad"));
        }
        if (ci === Math.floor(journey.chords.length * .58)) {
            c.add(Math.max(0, c.tb(b0) - 3.6), 4.0, "swell", 0, .50, 0, "fx");
        }
    });
    const endT = c.tb(journey.chords.length * hold * B);
    const home = place(c.root, 43, 38, 49);
    [home, home + 7, home + 12 + (c.minor ? 3 : 4), home + 14].forEach((n, j) => c.add(endT + j * .08, 6.5, "piano", n, .44, 0, "keys"));
    c.add(endT, 7.0, "cello", home, .34, 0, "pad");
    c.info.palette = "Steinway piano, concert harp, cello, orchestral strings, galaxy shimmer";
    c.info.prog = journey.labels.slice(0, 8).join(" → ");
    c.info.groove = "evolving minimalist 8ths & breath";
    c.info.motif = "3-act piano & harp chamber journey";
    c.info.meter = "4/4";
    return { length: endT + 6.5, ...cinemaFocusSound({ tone: 15600, room: 4.8, echo: .30, fb: .30, padCut: 3600 })(c) };
}
function luminousCathedral(c: Comp): Shape {
    c.info.name = "Luminous cathedral — glass, harp & galaxy";
    c.pulse = false;
    c.minor = c.chance(.32);
    c.setTempo(60);
    const steps = c.int(16, 20), journey = cosmosJourney(c, c.minor, steps);
    const pcs = (c.minor ? PENT_MIN : PENT_MAJ).map(iv => (c.root + iv) % 12), lad = ladder(pcs, 62, 81);
    let padPrev: number[] | null = null, strPrev: number[] | null = null, t = 0;
    journey.chords.forEach((ch, k) => {
        const frac = k / Math.max(1, steps - 1), span = c.r(13, 19);
        padPrev = voice(tonesOf(ch).slice(0, 3), 48, 62, padPrev);
        padPrev.forEach((n, j) => c.add(t + j * .28, span + 2.6, "cinpad", n, .30, [-.4, .4, 0][j], "pad"));
        c.add(t + .2, span + 3.0, "galaxy", place(ch.root, 48, 44, 56), .36 + .08 * Math.sin(Math.PI * frac), 0, "pad");
        c.add(t, span + 2.4, "cello", place(ch.root, 43, 38, 49), .32, -.16, "pad");
        if (frac > .18 && frac < .88 && (k % 2 === 1 || c.chance(.45))) {
            strPrev = voice(tonesOf(ch).slice(0, 3), 60, 74, strPrev);
            strPrev.forEach((n, j) => c.add(t + 1.2 + j * .25, span - .2, "strings", n, .30, [-.38, .38, 0][j], "pad"));
        }
        if (c.chance(.65)) {
            const gNote = place((ch.root + c.pick([0, 7, 14])) % 12, 76, 70, 84);
            c.add(t + c.r(1.6, 4.4), span * .72, "glass", gNote, .30, c.r(-.35, .35), "pad");
        }
        const gesture = c.pick(["harp", "felt", "celestia", "still"] as const);
        if (gesture !== "still") {
            const cnt = gesture === "celestia" ? c.int(1, 3) : c.int(2, 4);
            let idx = c.int(1, lad.length - 2), at = t + c.r(1.0, 3.4);
            for (let j = 0; j < cnt && at < t + span - 3; j++) {
                c.add(at, 4.8, gesture, lad[idx], c.vel(.44 - j * .03), c.r(-.28, .28), "hook");
                at += c.r(1.8, 3.6);
                idx = clamp(idx + c.pick([-2, -1, 1, 2]), 0, lad.length - 1);
            }
        }
        t += span;
    });
    c.info.palette = "galaxy shimmer, bowed glass, concert harp, felt piano, celestia, strings";
    c.info.prog = journey.labels.slice(0, 8).join(" → ");
    c.info.groove = "no pulse; luminous cosmos";
    c.info.motif = "organic glass, harp & starlight reflections";
    c.info.meter = "free";
    return { length: t + 7, ...cinemaFocusSound({ tone: 14800, warmth: -.8, room: 5.8, echo: .50, fb: .45, padCut: 3600, shimmer: .85 })(c), echo: { time: 1.08, feedback: .45, level: .50 } };
}
function deepSpaceCinema(c: Comp): Shape {
    c.info.name = "Deep space cinema — galaxy pad & horn";
    c.pulse = false;
    c.minor = c.chance(.50);
    c.setTempo(60);
    const steps = c.int(15, 19), journey = cosmosJourney(c, c.minor, steps);
    const pcs = (c.minor ? PENT_MIN : PENT_MAJ).map(iv => (c.root + iv) % 12), lad = ladder(pcs, 60, 79);
    const spans = Array.from({ length: steps }, () => c.r(14, 21));
    const length = spans.reduce((a, b) => a + b, 0) + 6;
    c.add(0, length + 4, "drone", above(c.root, 36), .38, 0, "pad");
    let prev: number[] | null = null, t = 0;
    journey.chords.forEach((ch, k) => {
        const span = spans[k], frac = k / Math.max(1, steps - 1);
        prev = voice(tonesOf(ch).slice(0, 3), 48, 64, prev);
        prev.forEach((n, j) => c.add(t + j * .32, span + 2.8, "cinpad", n, .32, [-.45, .45, 0][j], "pad"));
        c.add(t + .3, span + 3.2, "galaxy", place(ch.root, 48, 44, 56), .38, 0, "pad");
        c.add(t + .5, span + 2.0, "cello", place(ch.root, 43, 38, 49), .34, -.2, "pad");
        if (k % 3 === 0)
            c.add(t + 2.2, span * .72, "horn", place((ch.root + 7) % 12, 54, 48, 60), .34, .18, "pad");
        else if (frac > .15 && frac < .90)
            c.add(t + 1.8, span * .76, "strings", place((ch.root + (c.minor ? 3 : 4)) % 12, 64, 58, 72), .32, -.22, "pad");
        const mode = c.pick(["felt", "felt", "celestia", "still"] as const);
        if (mode !== "still") {
            const cnt = c.int(2, 3), p0 = c.int(1, lad.length - 3);
            let at = t + c.r(1.5, 3.8);
            for (let j = 0; j < cnt && at < t + span - 3; j++) {
                const idx = clamp(p0 + c.pick([-2, -1, 0, 1, 2]), 0, lad.length - 1);
                c.add(at, 5.2, mode, lad[idx], c.vel(.46 - j * .04), c.r(-.20, .20), "hook");
                at += c.r(1.8, 3.2);
            }
        }
        t += span;
    });
    c.info.palette = "sub-drone, galaxy shimmer, cinematic pad, French horn, cello, felt piano, celestia";
    c.info.prog = journey.labels.slice(0, 8).join(" → ");
    c.info.groove = "no pulse; slow orbital swell";
    c.info.motif = "French horn fifths & echoing starlight";
    c.info.meter = "free";
    return { length, ...cinemaFocusSound({ tone: 18500, room: 6.0, echo: .50, fb: .45, padCut: 3600, shimmer: .90 })(c), echo: { time: .98, feedback: .45, level: .50 }, fx: { ...FX0, padCut: 3600, padRate: .022, padDepth: .22, warmth: 0, shimmer: .90 } };
}
function orbitalGalaxyFlow(c: Comp): Shape {
    c.info.name = "Orbital glow — slow reverb galaxy flow";
    c.pulse = false;
    c.minor = c.chance(.35);
    c.setTempo(60);
    const steps = c.int(16, 22), journey = cosmosJourney(c, c.minor, steps);
    const pcs = (c.minor ? PENT_MIN : PENT_MAJ).map(iv => (c.root + iv) % 12), lad = ladder(pcs, 60, 81);
    let padPrev: number[] | null = null, t = 0;
    journey.chords.forEach((ch, k) => {
        const span = c.r(12, 18), root = place(ch.root, 44, 38, 50), q = QUAL[ch.q].tones;
        padPrev = voice(tonesOf(ch).slice(0, 3), 50, 64, padPrev);
        c.add(t, span + 3.2, "galaxy", root + 12, .42, 0, "pad");
        padPrev.forEach((n, j) => c.add(t + j * .35, span + 2.4, "cinpad", n, .26, [-.42, .42, 0][j], "pad"));
        c.add(t + .4, span + 2.2, "cello", root, .30, -.14, "pad");
        const keyInst: Inst = k % 3 === 0 ? "ep" : "felt";
        [root + 12, root + 19, root + 24 + q[1], root + 26].forEach((n, j) => c.add(t + .6 + j * .22, 6.2, keyInst, n, c.vel(.42 - j * .03), -.16 + j * .10, "keys"));
        if (c.chance(.72)) {
            const voiceI: Inst = c.chance(.5) ? "celestia" : "harp";
            let idx = c.int(1, lad.length - 3), at = t + c.r(3.2, 5.8);
            for (let j = 0; j < c.int(1, 3) && at < t + span - 2.5; j++) {
                c.add(at, 5.4, voiceI, lad[idx], c.vel(.42 - j * .04), c.r(-.30, .30), "hook");
                at += c.r(2.0, 3.5);
                idx = clamp(idx + c.pick([-2, -1, 1, 2]), 0, lad.length - 1);
            }
        }
        t += span;
    });
    c.info.palette = "galaxy shimmer, slowed Rhodes, felt piano, celestia, harp, cello";
    c.info.prog = journey.labels.slice(0, 8).join(" → ");
    c.info.groove = "no pulse; slow reverb galaxy orbit";
    c.info.motif = "weightless slowed chords & starlight";
    c.info.meter = "free";
    return { length: t + 8, ...cinemaFocusSound({ tone: 18500, room: 6.2, echo: .52, fb: .45, padCut: 3600, shimmer: .94 })(c), echo: { time: 1.12, feedback: .45, level: .52 }, fx: { ...FX0, padCut: 3600, padRate: .020, padDepth: .22, warmth: 0, shimmer: .94 } };
}
const FOCUS: Style[] = [
    { id: "focus-eno", name: "Cinematic horizon — felt piano & orchestra", make: cinematicHorizon },
    { id: "focus-reich", name: "Minimalist chamber flow — piano & harp", make: chamberFlow },
    { id: "focus-glass", name: "Luminous cathedral — glass, harp & galaxy", make: luminousCathedral },
    { id: "focus-drone", name: "Deep space cinema — galaxy pad & horn", make: deepSpaceCinema },
    { id: "focus-galaxy", name: "Orbital glow — slow reverb galaxy flow", make: orbitalGalaxyFlow },
    { id: "focus-pulse", name: "Modern film score — soft pulse & strings", make: g({
            name: "Modern film score — soft pulse & strings", groove: "soft evolving pulse, felt piano & soaring strings", bpm: [74, 84], swing: [.5, .5], unit: .25, meter: 4, minor: .45,
            progs: [FOCUS_MAJOR, FOCUS_MINOR], hold: 2,
            chords: { inst: "felt", voicing: "open", lo: 48, vel: .48, roll: .030, rhythm: [[[[0, 3.85]]], [[[0, 2.0], [2, 1.85]]]] },
            pad: { inst: "cinpad", lo: 53, vel: .34 },
            bloom: { inst: "strings", lo: 57, vel: .44 },
            galaxy: { lo: 50, vel: .42 },
            cymbalSwell: true,
            arp: { inst: "harp", lo: 60, hi: 81, step: .5, vel: .38, shapes: [[0, 2, 1, 3, 2, 1, 0, 2], [0, 1, 2, 3, 2, 1, 2, 3], [0, 3, 1, 2, 0, 2, 3, 1]], mask: [[1, 0, 1, 1, 1, 0, 1, 0], [1, 0, 1, 0, 1, 1, 0, 1]] },
            bass: { inst: "sub", lo: 32, hi: 44, pats: [[[0, 0, 3.8, .66]], [[0, 0, 2.4, .66], [2.5, "F", 1.3, .56]]] },
            kit: "soft",
            drums: [
                { kick: "X.......o.......", rim: "............g..." },
                { kick: "X.......o.....g.", rim: "............g...", hat: "o...g...o...g..." },
                { kick: "X...............", "brush-swish": "o.......o......." }
            ],
            hook: { inst: "flute", lo: 66, hi: 81, scale: "pent", cells: HOOKS_SLOW, vel: .52, counter: "cello" },
            form: "loop", sound: cinemaFocusSound({ tone: 14800, warmth: -1.0, room: 4.8, echo: .48, fb: .40, padCut: 3000, shimmer: .75 }),
        }) }
];
const JAZZ_A = [
    "Imaj9 | Imaj9 | IIm9 | V9 | IIIm7 | VI7 | IIm9 V9 | Imaj9 VI7",
    "IIm9 | V9 | Imaj9 | VIm9 | IIm9 | V9 | Imaj9 | IIIm7 VI7",
    "Imaj9 VIm9 | IIm9 V9 | IIIm7 VI7 | IIm9 V9 | Imaj9 I7 | IVmaj9 IVm6 | IIIm7 VI7 | IIm9 V9",
    "Imaj9 | IVmaj9 | IIIm7 | VI7 | IIm9 | V9 | Imaj9 VI7 | IIm9 V9"
];
const JAZZ_B = [
    "Vm7 | I7 | IVmaj9 | IVmaj9 | VIm9 | II7 | IIm9 | V9",
    "IVmaj9 | IVm7 bVII9 | IIIm7 | VI7 | IIm9 | II7 | IIm9 | V9"
];
const JAZZ_MINOR_A = [
    "Im9 | IVm9 bVII9 | Im9 | Im9 | IVm9 | bVII9 | bIIImaj9 | IVm9 V7sus",
    "Im6 | Im6 | IVm9 | IVm9 | bVImaj9 | V7sus | Im6 | IVm9 V7sus"
];
const JAZZ_MINOR_B = ["IVm9 | bVII9 | bIIImaj9 | bVImaj9 | IVm9 | V7sus | Im9 | IVm9 V7sus"];
const COMP_CELLS = [
    [[0, 2.4]], [[0, 1.6], [2.5, 1.2]], [[1.5, 1.6]], [[0, 3.0]], [[0, 1.4], [2.5, 1.3]]
];
const JAZZ_KEYS = [5, 10, 3, 0, 7, 8, 1];
function jazz(c: Comp, kind: "trio" | "ballad" | "vibes"): Shape {
    c.info.name = kind === "trio" ? "Blue Note piano trio" : kind === "ballad" ? "Midnight jazz ballad — flute, piano & strings" : "Velvet lounge quartet — guitar & vibes";
    const ballad = kind === "ballad";
    c.minor = c.chance(ballad ? .30 : .25);
    c.setTempo(ballad ? c.int(58, 66) : kind === "vibes" ? c.int(94, 112) : c.int(84, 104));
    c.swing = ballad ? .59 : c.r(.61, .65);
    c.unit = .5;
    const lead: Inst = kind === "vibes" ? "jazzgtr" : ballad ? "flute" : "piano";
    const secondLead: Inst = kind === "vibes" ? "vibes" : ballad ? "piano" : "vibes";
    const A = parse(c.pick(c.minor ? JAZZ_MINOR_A : JAZZ_A), c.root);
    const Bs = parse(c.pick(c.minor ? JAZZ_MINOR_B : JAZZ_B), c.root);
    const sections: Array<[
        string,
        Chord[][]
    ]> = ballad ? [["A", A], ["B", Bs]] : [["A", A], ["A", A], ["B", Bs], ["A", A]];
    const chorus = sections.flatMap(([, bars]) => bars), n = chorus.length, chorusSeconds = n * c.bar;
    const want = clamp(Math.round(c.r(185, 235) / chorusSeconds), 2, 5);
    const kinds: Array<"head" | "solo" | "out"> = want <= 2 ? ["head", "out"] : ["head", ...Array(want - 2).fill("solo"), "out"];
    const intro = 4, total = intro + kinds.length * n;
    const barChords = (bar: number) => bar < intro ? chorus[n - intro + bar] : bar >= total ? [{ root: c.root, q: c.minor ? "m6" : "maj9" }] : chorus[(bar - intro) % n];
    const chordAt = (bar: number, beat: number) => { const chs = barChords(bar); return chs[chs.length === 2 && beat >= 2 ? 1 : 0]; };
    const kindAt = (bar: number) => bar < intro ? "intro" : kinds[Math.floor((bar - intro) / n)] ?? "out";
    let prev: number[] | null = null, strings: number[] | null = null;
    for (let bar = 0; bar < total; bar++) {
        const knd = kindAt(bar);
        const restBar = knd === "solo" && bar % 4 === 2 && c.chance(.28);
        const cell = restBar ? [] : ballad ? c.pick([COMP_CELLS[0], COMP_CELLS[3], COMP_CELLS[2]]) : c.pick(COMP_CELLS);
        for (const [b, d] of cell) {
            const ch = b >= 3.5 ? chordAt(bar + 1, 0) : b >= 1.5 && barChords(bar).length === 2 ? chordAt(bar, 2) : chordAt(bar, b);
            prev = jazzVoicing(ch, 49, prev);
            const t = c.tb(bar * 4 + b) + c.hum(11), v = c.vel(ballad ? .38 : kind === "vibes" ? .36 : .40);
            prev.forEach((note, j) => c.add(t + j * .022, d * c.beat * (ballad ? 1.7 : 1.25), "piano", note, v * (j === 3 ? 1.04 : .94), -.10, "keys"));
        }
        const secBar = (bar - intro) % n;
        const showStrings = ballad ? knd !== "intro" : (knd === "solo" && secBar >= 16 && secBar < 24);
        if (showStrings)
            barChords(bar).forEach((ch, idx, all) => {
                strings = voice(tonesOf(ch).slice(0, 3), 55, 71, strings);
                strings.forEach((nn, j) => c.add(c.tb(bar * 4 + idx * 2) + j * .06, c.beat * (all.length === 2 ? 2.3 : 4.4), "strings", nn, ballad ? .34 : .28, [-.42, .42, 0][j], "pad"));
            });
    }
    const pcs = (c.minor ? PENT_MIN : PENT_MAJ).map(iv => (c.root + iv) % 12);
    const lo = lead === "jazzgtr" ? 57 : 62, hi = lead === "jazzgtr" ? 74 : 79;
    const heads: Record<string, L[]> = {};
    for (const [letter, bars] of sections) {
        if (heads[letter])
            continue;
        const h = writeHook(c, {
            B: 4,
            rhythm: c.pick(ballad ? HOOKS_SLOW : HOOKS_SOUL),
            ladder: ladder(pcs, lo, hi),
            chordAt: (b, bt) => { const chs = bars[b % bars.length]; return chs[chs.length === 2 && bt >= 2 ? 1 : 0]; },
            inst: lead,
            vel: ballad ? .56 : .62,
            pan: .12,
        });
        heads[letter] = h.notes;
    }
    const soloChorus = (bar0: number) => {
        let atBar = bar0;
        for (let si = 0; si < sections.length; si++) {
            const [letter, bars] = sections[si];
            const soloist: Inst = si % 2 === 1 ? secondLead : lead;
            const slo = soloist === "jazzgtr" ? 57 : 62, shi = soloist === "jazzgtr" ? 74 : 81;
            const phrase = writeHook(c, {
                B: 4,
                rhythm: c.pick(ballad ? HOOKS_SLOW : HOOKS_SOUL),
                ladder: ladder(c.keyScale, slo, shi),
                chordAt: (b, bt) => { const chs = bars[b % bars.length]; return chs[chs.length === 2 && bt >= 2 ? 1 : 0]; },
                inst: soloist,
                vel: .58,
                pan: soloist === lead ? .14 : -.14,
            });
            const quote = themeReply(c, heads[letter], (b, bt) => chordAt(atBar + b, bt), soloist, slo + 4);
            c.stamp(quote, atBar, { gain: .92, hum: 11 });
            c.stamp(phrase.notes.filter(x => x.b >= 8), atBar, { gain: .94, hum: 12 });
            atBar += bars.length;
        }
    };
    let low = 38;
    for (let bar = 0; bar < total; bar++) {
        const knd = kindAt(bar), walking = !ballad && (knd === "solo" || (kind === "vibes" && knd !== "intro"));
        const chs = barChords(bar), next = barChords(bar + 1)[0], q = QUAL[chs[0].q].tones, base = bar * 4;
        const r1 = place(chs[0].root, low, 28, 42), target = place(next.root, r1, 28, 44);
        const approach = (from: number, to: number) => to + (from > to ? 1 : from < to ? -1 : -1);
        const playB = (b: number, note: number, v: number, d = .98) => c.add(c.tb(base + b) + c.hum(8), d * c.beat, "upright", clamp(note, 28, 50), c.vel(v), 0, "bass");
        if (chs.length === 2) {
            const r2 = place(chs[1].root, r1, 28, 44);
            if (walking) {
                playB(0, r1, .72);
                playB(1, approach(r1, r2), .58);
                playB(2, r2, .68);
                playB(3, approach(r2, target), .60);
            }
            else {
                playB(0, r1, .70, 1.9);
                playB(2, r2, .64, 1.9);
            }
            low = r2;
        }
        else {
            low = r1;
            if (!walking) {
                const fifth = r1 + 7 <= 46 ? r1 + 7 : r1 - 5;
                playB(0, r1, .70, ballad ? 2.1 : 1.85);
                playB(2, c.chance(.75) ? fifth : r1, .60, ballad ? 2.0 : 1.75);
            }
            else {
                const up = target >= r1, third = q[1], fifth = q[2], seventh = q[3] ?? q[2];
                const two = up ? r1 + third : r1 - (12 - seventh), three = up ? r1 + fifth : r1 - (12 - fifth);
                playB(0, r1, .74);
                playB(1, two, .60);
                playB(2, three, .66);
                playB(3, approach(three, target), .60);
            }
        }
        const ride = !ballad && (knd === "solo" || kind === "vibes");
        const turnaround = bar > intro && ((bar - intro) % 8 === 7);
        if (bar === intro && !ballad)
            c.add(c.tb(base), 1.8, "ride", 0, .44, .28, "perc");
        for (let b = 0; b < 4; b++) {
            if (!ride || ballad) {
                if (!turnaround || b < 3)
                    c.add(c.tb(base + b) + c.hum(8), .45, "brush-swish", 0, c.vel(b % 2 ? .42 : .30), -.16, "perc");
            }
            if (b % 2 === 1) {
                c.add(c.tb(base + b) + c.hum(6), .22, "hat", 0, c.vel(ballad ? .24 : .34), .22, "perc");
                if (!ballad && c.chance(.52))
                    c.add(c.tb(base + b) + c.hum(7), .25, "rim", 0, c.vel(.30), -.12, "drums");
            }
            if (!ballad && b === 0 && c.chance(.75))
                c.add(c.tb(base) + c.hum(6), .35, "kick", 0, c.vel(.32), 0, "drums");
            if (ride) {
                c.add(c.tb(base + b) + c.hum(6), 1.25, "ride", 0, c.vel(b % 2 ? .46 : .36), .28, "perc");
                if (b % 2 === 1 && c.chance(.78))
                    c.add(c.tb(base + b + .5) + c.hum(6), 1.0, "ride", 0, c.vel(.28), .28, "perc");
            }
            if (!ballad && b === 2 && c.chance(.34))
                c.add(c.tb(base + b + .5) + c.hum(9), .22, c.chance(.5) ? "rim" : "brush-tap", 0, c.vel(.28), -.10, "drums");
        }
        if (turnaround && !ballad) {
            c.add(c.tb(base + 3.25) + c.hum(8), .22, "brush-tap", 0, c.vel(.30), -.10, "drums");
            c.add(c.tb(base + 3.5) + c.hum(7), .24, "snare", 0, c.vel(.36), -.06, "drums");
        }
    }
    let at = intro;
    for (const knd of kinds) {
        if (knd === "solo")
            soloChorus(at);
        else {
            let bar = at;
            for (const [letter, bars] of sections) {
                c.stamp(heads[letter], bar, { hum: 10, gain: knd === "out" ? .92 : 1 });
                bar += bars.length;
            }
        }
        at += n;
    }
    const endT = c.tb(total * 4), tonic: Chord = { root: c.root, q: c.minor ? "m6" : "maj9" };
    [place(c.root, 48, 43, 55), ...jazzVoicing(tonic, 54, prev)].forEach((note, j) => c.add(endT + j * .055, c.beat * 6, "piano", note, .48 - j * .02, -.05, "keys"));
    c.add(endT, c.beat * 6, "upright", place(c.root, 36, 28, 41), .68, 0, "bass");
    c.add(endT, 1.6, "ride", 0, .36, .28, "perc");
    c.info.palette = ballad ? "Steinway piano, concert flute, orchestral strings, contrabass, brushes" : kind === "vibes" ? "jazz guitar, vibraphone, Steinway piano, contrabass, studio drums" : "Steinway piano trio, contrabass, brushed studio drums";
    c.info.prog = sections.map(([l]) => l).join("");
    c.info.groove = `${ballad ? "smoky ballad" : "living swing"}, ${Math.round(c.swing * 100)}%`;
    c.info.motif = "lyrical head & conversational solos";
    c.info.meter = "4/4";
    return {
        length: total * c.bar + .8, kit: "jazz", a4: 440, tone: 15400, level: 1, beds: [],
        room: { seconds: ballad ? 3.0 : 2.1, damp: .48, level: .96 },
        echo: { time: .35, feedback: 0, level: 0 },
        mix: mixOf({ keys: { verb: .24, gain: 1.30 }, hook: { verb: .30, echo: 0, gain: 1.36 }, pad: { verb: .42, gain: .82 }, bass: { verb: .05, gain: .90 }, drums: { verb: .14, gain: .84 }, perc: { verb: .18, gain: 1.04 } }),
        fx: { ...FX0, padCut: 4200, warmth: 0 },
    };
}
const cafeSound = (o: {
    room?: number;
    warmth?: number;
    wobble?: number;
    tremolo?: number;
    echo?: number;
}) => (c: Comp): Omit<Shape, "length"> => ({
    kit: "jazz", a4: 440, tone: 18500, level: 1, beds: [],
    room: { seconds: o.room ?? 2.0, damp: .38, level: .84 },
    echo: { time: c.beat * .75, feedback: .20, level: o.echo ?? .22 },
    mix: mixOf({ keys: { verb: .24, echo: .06, gain: 1.28 }, hook: { verb: .30, echo: .14, gain: 1.32 }, pad: { verb: .42, gain: .80 }, bass: { verb: .05, gain: .90 }, drums: { verb: .14, gain: .86 }, perc: { verb: .16, gain: .84 } }),
    fx: { ...FX0, padCut: 4000, warmth: 0, wobble: (o.wobble ?? 0) * .3, tremolo: o.tremolo ?? 0 },
});
const WORK: Style[] = [
    { id: "work-trio", keys: JAZZ_KEYS, name: "Blue Note piano trio", make: c => jazz(c, "trio") },
    { id: "work-bossa", name: "Midnight Rio bossa nova", make: g({
            name: "Midnight Rio bossa nova", groove: "nylon guitar bossa, organic cross-stick & concert flute", bpm: [114, 126], swing: [.5, .52], unit: .25, meter: 4, minor: .28,
            progs: [["Imaj9 | Imaj9 | II9 | II9 | IIm9 | V9 | Imaj9 | V7sus", "IIm9 | V9 | Imaj9 | VI7 | IVmaj9 | IVm6 | IIm9 | V9", "Imaj9 | VI7 | IIm9 | V9"], ["Im9 | IVm9 | bVImaj9 | V7sus", "Im6 | Im6 | IVm9 | V7sus | bVImaj9 | bVII9 | Im9 | V7sus"]], hold: 1,
            chords: { inst: "nylon", voicing: "jazz", lo: 53, vel: .48, roll: .018, pan: -.2, rhythm: [
                    [[[0, .6], [.75, .5], [1.5, .8], [2.5, .55], [3.25, .65]], [[.5, .55], [1.5, .6], [2.25, .55], [3, .85]]],
                    [[[0, 1.2], [1.5, .8], [2.5, 1.3]], [[0, .8], [1, .9], [2.5, 1.2]]]
                ] },
            pad: { inst: "ep", lo: 53, vel: .32, g: "keys" },
            bloom: { inst: "strings", lo: 57, vel: .42 },
            cymbalSwell: true,
            bass: { inst: "upright", lo: 29, hi: 43, pats: [
                    [[0, 0, 1.4, .72], [1.5, "F", .4, .5], [2, "F", 1.4, .66], [3.5, 0, .4, .5]],
                    [[0, 0, 1.8, .72], [2, "F", 1.4, .66], [3.5, "A", .45, .52]]
                ] },
            kit: "jazz",
            drums: [
                { kick: "X..x....X..x....", rim: "x..x..x...x..x.." + "..x..x...x..x...", shaker: "g..gg..gg..gg..g" },
                { kick: "X..x....X.......", rim: "x..x..x...x....." + "..x..x....x..x..", "brush-swish": "x...o...x...o..." },
                { kick: "X.......X..x....", rim: "x.....x...x..x..", ride: "x..ox..ox..ox..o" }
            ],
            hook: { inst: "flute", lo: 66, hi: 81, scale: "key", cells: HOOKS_SOUL, vel: .56, counter: "piano" },
            form: "loop", sound: cafeSound({ room: 2.2 }),
        }) },
    { id: "work-waltz", name: "Parisian café jazz waltz", make: g({
            name: "Parisian café jazz waltz", groove: "3/4 studio ride, brushes, Steinway & vibraphone", bpm: [114, 134], swing: [.60, .64], unit: .5, meter: 3, minor: .25,
            progs: [["Imaj9 | VIm9 | IIm9 | V9 | Imaj9 | IVmaj9 | IIIm7 | VI7", "IIm9 | V9 | Imaj9 | IVmaj9", "Imaj9 | IVmaj9 | IIIm7 | VI7"], ["Im9 | IVm9 | bVImaj9 | V7sus", "Im6 | bVImaj9 | IVm9 | V7sus"]], hold: 2,
            chords: { inst: "piano", voicing: "jazz", lo: 50, vel: .46, roll: .018, rhythm: [[[[0, 1.8], [2, .9]]], [[[0, 2.5]], [[1, .9], [2, .9]]]] },
            bloom: { inst: "strings", lo: 57, vel: .40 },
            bass: { inst: "upright", lo: 29, hi: 43, pats: [[[0, 0, 2.7, .72]], [[0, 0, .95, .72], [1, "F", .95, .6], [2, "A", .95, .58]]] },
            kit: "jazz",
            drums: [
                { ride: "x...x.x.x...", hat: "....o...o...", kick: "o..........." },
                { "brush-swish": "x...x...x...", rim: "....o.......", hat: "....o...o..." },
                { ride: "x...x...x.x.", rim: "........o...", kick: "o.......g..." }
            ],
            hook: { inst: "vibes", lo: 64, hi: 81, scale: "key", cells: HOOKS_3_SLOW, vel: .60, counter: "piano" },
            form: "loop", sound: cafeSound({ room: 2.3 }),
        }) },
    { id: "work-ballad", keys: JAZZ_KEYS, name: "Midnight jazz ballad — flute, piano & strings", make: c => jazz(c, "ballad") },
    { id: "work-vibes", keys: JAZZ_KEYS, name: "Velvet lounge quartet — guitar & vibes", make: c => jazz(c, "vibes") },
    { id: "work-neosoul", name: "Velvet studio — Rhodes, guitar & groove", make: g({
            name: "Velvet studio — Rhodes, guitar & groove", groove: "feel-good Spotify neo-soul, suitcase Rhodes & smooth pocket", bpm: [84, 94], swing: [.56, .61], unit: .25, meter: 4, minor: .32,
            progs: [["IVmaj9 | IIIm7 | IIm9 | Imaj9 | IVmaj9 | V9 | IIIm7 | VIm9", "Imaj9 | VIm9 | IVmaj9 | V7sus", "IIm9 | V9 | Imaj9 | IVmaj9"], ["Im9 | IVm9 | bVImaj9 | V7sus", "Im9 | bVII9 | bVImaj9 | bIIImaj9"]], hold: 1,
            chords: { inst: "ep", voicing: "jazz", lo: 52, vel: .48, roll: .028, rhythm: [[[[0, 2.2], [2.5, 1.35]]], [[[0, 3.7]]], [[[0, 1.5], [1.75, 1.0], [3, .9]]]] },
            pad: { inst: "cinpad", lo: 53, vel: .30 },
            bloom: { inst: "strings", lo: 57, vel: .42 },
            cymbalSwell: true,
            bass: { inst: "ebass", lo: 28, hi: 42, pats: [
                    [[0, 0, 1.4, .78], [1.5, "F", .7, .64], [2.5, 0, 1.0, .68], [3.5, "A", .45, .54]],
                    [[0, 0, 2.2, .78], [2.5, "T", .9, .62], [3.5, "F", .45, .56]]
                ] },
            kit: "lofi", lay: .014,
            drums: [
                { kick: "X......x..x....." + "X.....x...x.....", snare: "....x.......x...", hat: "x.o.x.o.x.o.x.o.", shaker: "..g...g...g...g." },
                { kick: "X.........x....." + "X.......x.x.....", rim: "....x.......x...", ride: "x...o.x.x...o.x." },
                { kick: "X.....x........." + "X.........x.....", snare: "....x..g....x...", hat: "o.x.o.x.o.x.o.x." }
            ],
            hook: { inst: "jazzgtr", lo: 57, hi: 76, scale: "pent", cells: HOOKS_SOUL, vel: .54, counter: "vibes" },
            form: "loop", sound: cafeSound({ room: 2.3, warmth: -.8, wobble: .22, tremolo: .48, echo: .30 }),
        }) }
];
const houseSound = (o: {
    tone?: number;
    pump: number;
    padWave?: "warm" | "saw";
    padCut: number;
    room?: number;
    shimmer?: number;
}) => (c: Comp): Omit<Shape, "length"> => ({
    kit: "house", a4: 440, tone: o.tone ?? 16400, level: 1, beds: [],
    room: { seconds: o.room ?? 2.4, damp: .42, level: .94 },
    echo: { time: c.beat * .75, feedback: .36, level: .52 },
    mix: mixOf({
        keys: { verb: .28, echo: .18, pump: o.pump > 0, gain: 1.32 },
        hook: { verb: .36, echo: .34, pump: o.pump > 0, gain: 1.40 },
        pad: { verb: .46, pump: o.pump > 0, gain: 1.24 },
        bass: { verb: .03, pump: o.pump > .35, gain: 1.38 },
        drums: { verb: .10, gain: 1.06 },
        perc: { verb: .16, gain: 1.38 },
        fx: { verb: .52, echo: .18, gain: 1.05 },
    }),
    fx: { ...FX0, padWave: o.padWave ?? "saw", padCut: o.padCut, pump: o.pump, warmth: 0, shimmer: o.shimmer ?? .65 },
});
const WORKOUT: Style[] = [
    { id: "workout-deep", name: "Melodic deep house (Anjunadeep)", make: g({
            name: "Melodic deep house (Anjunadeep)", groove: "evolving deep house, pumping velvet pads & Moog bass", bpm: [120, 124], swing: [.51, .54], unit: .25, meter: 4, minor: .78,
            progs: [["IIm9 | V9 | Imaj9 | Imaj9", "IVmaj9 | IIIm7 | IIm9 | Imaj9 | IVmaj9 | V9 | VIm9 | Imaj9"], ["Im9 | bVImaj9 | bIIImaj9 | bVII9", "Im9 | IVm9 | bVImaj9 | bVII9 | Im9 | bIIImaj9 | bVImaj9 | Vsus4", "Im9 | bVImaj9 | IVm9 | IVm9"]], hold: 1,
            chords: { inst: "ep", voicing: "jazz", lo: 53, vel: .52, roll: .006, rhythm: [[[[0, .45], [.75, .4], [1.5, .55], [2.5, .45], [3.25, .45]]], [[[0, 1.5], [1.75, .4], [2.5, 1.2]]]] },
            pad: { inst: "cinpad", lo: 53, vel: .52 },
            bloom: { inst: "strings", lo: 57, vel: .48 },
            galaxy: { lo: 50, vel: .42 },
            cymbalSwell: true,
            arp: { inst: "pluck", lo: 62, hi: 81, step: .25, vel: .34, shapes: [[0, 2, 1, 3, 2, 4, 3, 1], [0, 1, 3, 2, 4, 2, 3, 1]], mask: [[1, 0, 1, 0, 0, 1, 1, 0], [1, 0, 0, 1, 1, 0, 1, 0]] },
            bass: { inst: "synbass", lo: 31, hi: 43, pats: [[[.5, 0, .38, .78], [1.5, 0, .38, .74], [2.5, 0, .38, .78], [3.5, 12, .32, .66]], [[0, 0, .32, .76], [.75, 0, .35, .64], [1.5, 0, .4, .74], [2.5, "F", .38, .7], [3.5, 0, .38, .66]]] },
            kit: "house",
            drums: [
                { kick: "X...X...X...X...", clap: "....X.......X...", "hat-open": "..x...x...x...x.", shaker: "gogxgogxgogxgogx", rim: "...o..o....o..o." },
                { kick: "X...X...X...X...", clap: "....X.......X...", hat: "x.o.x.o.x.o.x.o.", rim: "..o....o..o...o." },
                { kick: "X...X...X...X...", snare: "....o.......o...", "hat-open": "..o...o...o...o.", shaker: "o..xo..xo..xo..x" }
            ],
            hook: { inst: "piano", lo: 64, hi: 81, scale: "pent", cells: HOOKS_8TH, vel: .62, counter: "lead" },
            form: "house", sound: houseSound({ tone: 16200, pump: .52, padWave: "warm", padCut: 2800 }),
        }) },
    { id: "workout-progressive", name: "Anthemic progressive cinema", make: g({
            name: "Anthemic progressive cinema", groove: "wide stereo supersaw, cinematic breaks & euphoric drops", bpm: [124, 128], swing: [.5, .5], unit: .25, meter: 4, minor: .60,
            progs: [["VIm | IV | I | V | VIm | IV | I | Vsus4", "I | V | VIm | IV", "IV | I | V | VIm"], ["Im | bVI | bIII | bVII | Im | bVI | IVm | Vsus4", "Im | bVII | bVI | bVII", "bVI | bVII | Im | Im"]], hold: 1,
            chords: { inst: "supersaw", voicing: "open", lo: 53, vel: .58, rhythm: [[[[0, 1.75], [2, 1.8]]], [[[0, .75], [.75, 1.0], [2, .75], [2.75, 1.0]]]] },
            pad: { inst: "cinpad", lo: 48, vel: .44 },
            bloom: { inst: "strings", lo: 60, vel: .52 },
            galaxy: { lo: 50, vel: .44 },
            cymbalSwell: true,
            arp: { inst: "pluck", lo: 65, hi: 84, step: .25, vel: .36, shapes: [[0, 2, 1, 3, 2, 4, 3, 1], [0, 3, 2, 4, 1, 3, 2, 0]], mask: [[1, 0, 1, 0, 1, 0, 1, 1], [1, 1, 0, 1, 0, 1, 1, 0]] },
            bass: { inst: "synbass", lo: 32, hi: 44, pats: [[[.5, 0, .32, .78], [1.5, 0, .32, .78], [2.5, 0, .32, .78], [3.5, 0, .32, .78]], [[.5, 0, .3, .76], [.75, 0, .3, .65], [1.5, 0, .32, .76], [2.5, 0, .32, .76], [3.5, 12, .3, .7]]] },
            kit: "house",
            drums: [
                { kick: "X...X...X...X...", clap: "....X.......X...", "hat-open": "..x...x...x...x.", shaker: "oooxoooxoooxooox" },
                { kick: "X...X...X...X...", snare: "....X.......X...", hat: "xoxoxoxoxoxoxoxo", "hat-open": "..............x." },
                { kick: "X...X...X...X...", clap: "....X.......X...", ride: "x.o.x.o.x.o.x.o." }
            ],
            hook: { inst: "lead", lo: 67, hi: 84, scale: "pent", cells: HOOKS_8TH, vel: .60, double: "piano", doubleUp: 0, counter: "horn" },
            form: "house", sound: houseSound({ tone: 16600, pump: .64, padWave: "saw", padCut: 3200 }),
        }) },
    { id: "workout-disco", name: "Soulful nu-disco & funk drive", make: g({
            name: "Soulful nu-disco & funk drive", groove: "funk jazz guitar, slap/fingered bass & disco strings", bpm: [116, 122], swing: [.52, .55], unit: .25, meter: 4, minor: .32,
            progs: [["IVmaj9 | IIIm7 | IIm9 | Imaj9 | IVmaj9 | V9 | IIIm7 | VIm9", "IIm9 | V9 | IIIm7 | VIm9", "Imaj9 | VIm9 | IIm9 | V7sus"], ["Im9 | IV9 | Im9 | IV9", "Im9 | bVII9 | bVImaj9 | V7sus"]], hold: 1,
            chords: { inst: "jazzgtr", voicing: "triad", lo: 57, vel: .52, roll: .006, pan: -.22, rhythm: [[[[0, .25], [.75, .25], [1.5, .3], [2, .25], [2.75, .25], [3.5, .25]]], [[[.5, .25], [1, .25], [1.75, .25], [2.5, .25], [3, .25], [3.75, .25]]]] },
            pad: { inst: "ep", lo: 53, vel: .42, g: "keys" },
            bloom: { inst: "strings", lo: 60, vel: .56 },
            cymbalSwell: true,
            bass: { inst: "ebass", lo: 28, hi: 42, pats: [OCTAVES, [[0, 0, .42, .85], [.75, 0, .22, .64], [1.5, 12, .24, .72], [2, 0, .34, .82], [2.5, "F", .24, .68], [3, 0, .24, .72], [3.5, 12, .18, .64], [3.75, "A", .22, .58]]] },
            kit: "house",
            drums: [
                { kick: "X...X...X...X...", snare: "....x.......x...", clap: "....o.......o...", "hat-open": "..X...X...X...X.", hat: "x.o.x.o.x.o.x.o." },
                { kick: "X...X...X..xX...", snare: "....x.......x...", hat: "xoxoxoxoxoxoxoxo", "hat-open": "......x.......x." },
                { kick: "X...X...X...X...", clap: "....X.......X...", ride: "x.o.x.o.x.o.x.o.", shaker: "gogxgogxgogxgogx" }
            ],
            hook: { inst: "piano", lo: 67, hi: 84, scale: "pent", cells: HOOKS_16TH, vel: .64, double: "vibes", doubleUp: 0, counter: "strings" },
            form: "house", sound: houseSound({ tone: 16400, pump: .32, padCut: 3600 }),
        }) },
    { id: "workout-liquid", name: "Runner’s high — cinematic liquid DnB", make: g({
            name: "Runner’s high — cinematic liquid DnB", groove: "silky 170 BPM rolling breakbeat, piano, strings & galaxy breaks", bpm: [168, 174], swing: [.5, .5], unit: .25, meter: 4, minor: .65,
            progs: [["IVmaj9 | IIIm7 | VIm9 | Vsus4", "Imaj9 | IIIm7 | IVmaj9 | IVm6"], ["Im9 | bVImaj9 | bIIImaj9 | bVII9", "Im9 | IVm9 | bVImaj9 | V7sus"]], hold: 2,
            chords: { inst: "piano", voicing: "open", lo: 50, vel: .54, roll: .018, rhythm: [[[[0, 3.9]]], [[[0, 2.5], [2.75, 1.2]]]] },
            pad: { inst: "cinpad", lo: 53, vel: .48 },
            bloom: { inst: "strings", lo: 58, vel: .54 },
            galaxy: { lo: 50, vel: .44 },
            cymbalSwell: true,
            bass: { inst: "sub", lo: 30, hi: 43, pats: [[[0, 0, 2.4, .78], [2.5, 0, 1.4, .68]], [[0, 0, 1.5, .78], [1.75, "F", .75, .64], [2.5, 0, 1.4, .68]]] },
            kit: "house",
            drums: [
                { kick: "X.........X....." + "X.....X...x.....", snare: "........X......." + "........X.....o.", hat: "xoxoxoxoxoxoxoxo", shaker: "..o...o...o...o." },
                { kick: "X.........x....." + "X.........X.....", snare: "....x.......x...", hat: "x.o.x.o.x.o.x.o.", "hat-open": "..............o." },
                { kick: "X.....x...X.....", snare: "........X......." + "........X..g..o.", ride: "x.o.x.o.x.o.x.o." }
            ],
            hook: { inst: "piano", lo: 69, hi: 86, scale: "key", cells: HOOKS_SLOW, vel: .62, double: "flute", doubleUp: 0, counter: "lead" },
            form: "loop", sound: c => ({ ...houseSound({ tone: 16400, pump: .18, padCut: 3200, room: 2.8 })(c), echo: { time: c.beat * 1.5, feedback: .38, level: .48 } }),
        }) },
    { id: "workout-euphoria", name: "Horizon rush — cinematic future beats", make: g({
            name: "Horizon rush — cinematic future beats", groove: "ODESZA-inspired anthemic half-time/4x4, horns, piano & galaxy swells", bpm: [112, 120], swing: [.52, .55], unit: .25, meter: 4, minor: .45,
            progs: [["IVmaj9 | Imaj9 | VIm9 | Vsus4 | IVmaj9 | IIIm7 | IIm9 | Vadd9", "Imaj9 | Vadd9 | VIm9 | IVmaj9"], ["bVImaj9 | bVIIadd9 | Im9 | bIIImaj9", "Im9 | bVImaj9 | bIIImaj9 | bVIIadd9"]], hold: 1,
            chords: { inst: "supersaw", voicing: "open", lo: 52, vel: .54, rhythm: [[[[0, 3.8]]], [[[0, 1.75], [2, 1.85]]]] },
            pad: { inst: "cinpad", lo: 50, vel: .44 },
            bloom: { inst: "strings", lo: 58, vel: .54 },
            galaxy: { lo: 50, vel: .46 },
            cymbalSwell: true,
            arp: { inst: "harp", lo: 62, hi: 84, step: .5, vel: .40, shapes: [[0, 2, 1, 3, 2, 1, 0, 2], [0, 1, 2, 3, 2, 3, 1, 2]], mask: [[1, 0, 1, 1, 0, 1, 1, 0]] },
            bass: { inst: "synbass", lo: 30, hi: 43, pats: [[[0, 0, 1.8, .82], [2, 0, 1.6, .74]], [[0, 0, .85, .80], [1, "F", .85, .68], [2, 0, 1.2, .76], [3.5, 12, .45, .66]]] },
            kit: "house",
            drums: [
                { kick: "X.....x...X....." + "X.......x.X.....", snare: "....X.......X...", clap: "....o.......o...", hat: "x.o.x.o.x.o.x.o." },
                { kick: "X...X...X...X...", clap: "....X.......X...", "hat-open": "..x...x...x...x.", rim: "...o..o....o..o." },
                { kick: "X.........x.....", snare: "........X.......", shaker: "x.o.x.o.x.o.x.o." }
            ],
            hook: { inst: "piano", lo: 64, hi: 84, scale: "pent", cells: HOOKS_8TH, vel: .64, double: "lead", doubleUp: 0, counter: "horn" },
            form: "house", sound: houseSound({ tone: 16600, pump: .48, padWave: "warm", padCut: 3400, room: 3.0, shimmer: .78 }),
        }) }
];
const meditateSound = (o: {
    tone?: number;
    warmth?: number;
    room?: number;
    echo?: number;
    padCut?: number;
    shimmer?: number;
}): Omit<Shape, "length" | "beds"> => ({
    kit: "soft", a4: 432, tone: o.tone ?? 18500, level: 1,
    room: { seconds: o.room ?? 6.4, damp: .36, level: .98 },
    echo: { time: 1.06, feedback: .40, level: o.echo ?? .42 },
    mix: mixOf({
        pad: { verb: .52, gain: .84 },
        keys: { verb: .44, echo: .24, gain: 1.28 },
        hook: { verb: .48, echo: .36, gain: 1.34 },
        fx: { verb: .58, echo: .22, gain: .94 },
    }),
    fx: { ...FX0, padCut: o.padCut ?? 3600, padRate: .024, padDepth: .22, warmth: 0, shimmer: o.shimmer ?? .88 },
});
function celestialFlute(c: Comp): Shape {
    c.info.name = "Celestial flute & velvet galaxy strings";
    c.pulse = false;
    c.minor = c.chance(.28);
    c.setTempo(60);
    const steps = c.int(17, 22), journey = cosmosJourney(c, c.minor, steps);
    const spans = Array.from({ length: steps }, () => c.r(13, 19));
    const length = spans.reduce((a, b) => a + b, 0) + 7;
    c.add(0, length + 4, "drone", above(c.root, 36), .32, 0, "pad");
    const pcs = (c.minor ? PENT_MIN : PENT_MAJ).map(iv => (c.root + iv) % 12), fluteLad = ladder(pcs, 67, 81), harpLad = ladder(pcs, 60, 79);
    let padPrev: number[] | null = null, strPrev: number[] | null = null, t = 0;
    journey.chords.forEach((ch, k) => {
        const span = spans[k], frac = k / Math.max(1, steps - 1);
        padPrev = voice(tonesOf(ch).slice(0, 3), 50, 64, padPrev);
        padPrev.forEach((n, j) => c.add(t + j * .32, span + 2.8, "cinpad", n, .30, [-.42, .42, 0][j], "pad"));
        c.add(t + .2, span + 3.2, "galaxy", place(ch.root, 48, 44, 56), .34 + .06 * Math.sin(Math.PI * frac), 0, "pad");
        c.add(t + .4, span + 2.2, "cello", place(ch.root, 43, 38, 49), .30, -.18, "pad");
        if (frac > .15 && frac < .90 && (k % 2 === 1 || c.chance(.4))) {
            strPrev = voice(tonesOf(ch).slice(0, 3), 60, 74, strPrev);
            strPrev.forEach((n, j) => c.add(t + 1.4 + j * .26, span - .2, "strings", n, .30, [-.36, .36, 0][j], "pad"));
        }
        const mode = c.pick(["flute", "harp", "celestia", "still"]);
        if (mode === "flute" && t + span < length - 8) {
            const tones = tonesOf(ch);
            let idx = c.int(1, fluteLad.length - 2);
            for (let d = 0; d < fluteLad.length; d++) {
                if (idx + d < fluteLad.length && tones.includes(fluteLad[idx + d] % 12)) {
                    idx += d;
                    break;
                }
            }
            const n2 = c.pick([1, 2, -1]), notes = [fluteLad[idx], fluteLad[clamp(idx + n2, 0, fluteLad.length - 1)], fluteLad[clamp(idx + (n2 > 0 ? 0 : -1), 0, fluteLad.length - 1)]];
            let at = t + c.r(1.6, 3.4);
            notes.slice(0, c.pick([2, 3])).forEach((n, j, arr) => {
                const dur = j === arr.length - 1 ? c.r(3.8, 5.4) : c.r(1.9, 3.0);
                c.add(at, dur, "flute", n, c.vel(j === 1 ? .48 : .40), c.r(.06, .20), "hook");
                at += dur * .95;
            });
        }
        else if (mode === "harp" && t + span < length - 8) {
            const start = c.int(0, Math.max(0, harpLad.length - 5)), asc = c.chance(.65), cnt = c.int(3, 5);
            for (let j = 0; j < cnt; j++) {
                const idx = clamp(asc ? start + j : start + cnt - 1 - j, 0, harpLad.length - 1);
                c.add(t + c.r(2.0, 3.6) + j * c.r(.52, .85), 4.4, "harp", harpLad[idx], c.vel(.42 - j * .02), -.22 + j * .12, "keys");
            }
        }
        else if (mode === "celestia" && t + span < length - 8) {
            c.add(t + c.r(2.4, 5.2), 5.8, "celestia", c.pick(harpLad), .38, c.r(-.25, .25), "hook");
        }
        t += span;
    });
    c.info.palette = "concert flute, galaxy shimmer, orchestral strings, cello, harp, celestia (432 Hz)";
    c.info.prog = journey.labels.slice(0, 8).join(" → ");
    c.info.groove = "no pulse; slow cosmic breath";
    c.info.motif = "organic flute sighs & starlight harp";
    c.info.meter = "free";
    return { length, beds: [], ...meditateSound({ tone: 14400, room: 6.4, echo: .46, padCut: 3000 }) };
}
function sacredGlassBowls(c: Comp): Shape {
    c.info.name = "Sacred bowls, glass & galaxy shimmer";
    c.pulse = false;
    c.minor = c.chance(.18);
    c.setTempo(60);
    const steps = c.int(17, 22), journey = cosmosJourney(c, c.minor, steps);
    const spans = Array.from({ length: steps }, () => c.r(13, 18));
    const length = spans.reduce((a, b) => a + b, 0) + 7;
    const tonic = above(c.root, 40);
    c.add(0, length + 5, "drone", tonic, .32, 0, "pad");
    let padPrev: number[] | null = null, t = 0;
    journey.chords.forEach((ch, k) => {
        const span = spans[k], root = place(ch.root, 48, 44, 55), q = QUAL[ch.q].tones;
        padPrev = voice(tonesOf(ch).slice(0, 3), 50, 64, padPrev);
        padPrev.forEach((n, j) => c.add(t + j * .35, span + 2.8, "cinpad", n, .30 - j * .02, [-.45, .45, 0][j], "pad"));
        c.add(t + .3, span + 3.4, "galaxy", root, .36, 0, "pad");
        c.add(t + .6, span + 2.0, "cello", place(ch.root, 43, 38, 49), .28, -.16, "pad");
        if (k % 2 === 1)
            c.add(t + 1.2, span * .82, "strings", padPrev[1], .26, .22, "pad");
        if (c.chance(.70))
            c.add(t + c.r(1.8, 4.2), span * .68, "glass", place((ch.root + c.pick([0, 7])) % 12, 70, 65, 76), .24, c.r(-.32, .32), "hook");
        if (c.chance(.68)) {
            const notes = [root + 12, root + 19, root + 24 + q[1], root + 26];
            const use = c.chance(.6) ? notes.slice(0, 3) : [notes[2], notes[1], notes[0]];
            const inst: Inst = c.chance(.35) ? "celestia" : "harp";
            use.forEach((n, j) => c.add(t + c.r(2.4, 4.2) + j * c.r(.58, .95), 4.6, inst, clamp(n, 60, 79), .34 - j * .02, -.20 + j * .20, "keys"));
        }
        if (k % 2 === 0 && c.chance(.85)) {
            c.add(t + c.r(2.2, 5.5), 11.5, "bowl", tonic + 12 + c.pick([0, 7, 12]), c.r(.30, .40), c.r(-.24, .24), "fx");
        }
        t += span;
    });
    c.info.palette = "golden singing bowls, galaxy shimmer, warm glass, harp, celestia, cello (432 Hz)";
    c.info.prog = journey.labels.slice(0, 8).join(" → ");
    c.info.groove = "no pulse; slow healing cosmos";
    c.info.motif = "golden bowls & starlight shimmer";
    c.info.meter = "free";
    return { length, beds: [], ...meditateSound({ tone: 13000, warmth: -2.0, room: 6.4, echo: .44, padCut: 2600, shimmer: .88 }) };
}
function stillWaterHarp(c: Comp): Shape {
    c.info.name = "Still water — harp, felt & galaxy";
    c.pulse = false;
    c.minor = c.chance(.32);
    c.setTempo(60);
    const steps = c.int(17, 22), journey = cosmosJourney(c, c.minor, steps);
    const pcs = (c.minor ? PENT_MIN : PENT_MAJ).map(iv => (c.root + iv) % 12), lad = ladder(pcs, 60, 79);
    let padPrev: number[] | null = null, t = 0;
    journey.chords.forEach((ch, k) => {
        const span = c.r(12, 17), root = place(ch.root, 48, 43, 54), q = QUAL[ch.q].tones;
        padPrev = voice(tonesOf(ch).slice(0, 3), 50, 64, padPrev);
        padPrev.forEach((n, j) => c.add(t + j * .28, span + 2.6, "cinpad", n, .28, [-.4, .4, 0][j], "pad"));
        c.add(t + .2, span + 3.0, "galaxy", root, .36, 0, "pad");
        c.add(t + .3, span + 2.0, "cello", place(ch.root, 43, 38, 49), .28, -.16, "pad");
        if (k === 0 || c.chance(.76)) {
            const chord = c.chance(.55) ? [root, root + 7, root + 12 + q[1], root + 14] : [root, root + 7, root + 12 + q[1]];
            chord.forEach((n, j) => c.add(t + .2 + j * c.r(.14, .24), 5.6, "felt", n, c.vel(.44 - j * .02), -.12 + j * .08, "keys"));
        }
        const mode = c.pick(["harp", "harp", "celestia", "still"] as const);
        if (mode !== "still") {
            const cnt = mode === "celestia" ? c.int(1, 3) : c.int(2, 5);
            let idx = c.int(1, lad.length - 3), at = t + c.r(2.0, 4.2);
            for (let j = 0; j < cnt && at < t + span - 2.2; j++) {
                c.add(at, 4.6, mode, lad[idx], c.vel(.44 - j * .03), c.r(-.28, .28), "hook");
                at += c.r(1.5, 2.9);
                idx = clamp(idx + c.pick([-2, -1, 1, 2]), 0, lad.length - 1);
            }
        }
        t += span;
    });
    c.info.palette = "concert harp, felt piano, galaxy shimmer, celestia, cello (432 Hz)";
    c.info.prog = journey.labels.slice(0, 8).join(" → ");
    c.info.groove = "no pulse; unhurried cosmic ripples";
    c.info.motif = "felt blooms & floating harp droplets";
    c.info.meter = "free";
    return { length: t + 7, beds: [], ...meditateSound({ tone: 14200, warmth: -1.4, room: 6.2, echo: .48, padCut: 2800 }) };
}
function angelicSanctuary(c: Comp): Shape {
    c.info.name = "Angelic sanctuary — celestial choir & galaxy";
    c.pulse = false;
    c.minor = c.chance(.30);
    c.setTempo(60);
    const steps = c.int(16, 20), journey = cosmosJourney(c, c.minor, steps);
    let chPrev: number[] | null = null, strPrev: number[] | null = null, t = 0;
    journey.chords.forEach((ch, k) => {
        const breath = c.r(13, 18), frac = k / Math.max(1, steps - 1);
        chPrev = voice(tonesOf(ch).slice(0, 3), 55, 70, chPrev);
        chPrev.forEach((n, j) => c.add(t + j * .30, breath + 2.8, "choir", n, .40 - j * .03, [-.42, .42, 0][j], "pad"));
        strPrev = voice(tonesOf(ch).slice(0, 3), 58, 74, strPrev);
        if (frac > .12 && frac < .92)
            strPrev.forEach((n, j) => c.add(t + .6 + j * .24, breath + 2.2, "strings", n, .30, [.36, -.36, 0][j], "pad"));
        c.add(t + .2, breath + 2.8, "cello", place(ch.root, 43, 38, 49), .32, -.12, "pad");
        c.add(t, breath + 3.4, "galaxy", place(ch.root, 48, 44, 56), .36, 0, "pad");
        if (k % 2 === 1 && c.chance(.75)) {
            c.add(t + breath * .30, breath * .68, "glass", place((ch.root + c.pick([0, 7])) % 12, 77, 72, 84), .30, c.r(-.3, .3), "hook");
        }
        else if (c.chance(.55)) {
            c.add(t + c.r(3.2, 6.4), 6.0, "celestia", place((ch.root + c.pick([2, 7, 11])) % 12, 74, 67, 81), .36, c.r(-.26, .26), "hook");
        }
        t += breath;
    });
    c.info.palette = "celestial choir, galaxy shimmer, orchestral strings, cello, glass, celestia (432 Hz)";
    c.info.prog = journey.labels.slice(0, 8).join(" → ");
    c.info.groove = "no pulse; oceanic 15 s cosmic breaths";
    c.info.motif = "slow choral & galaxy voice-leading";
    c.info.meter = "free";
    return { length: t + 8, beds: [], ...meditateSound({ tone: 14000, warmth: -1.6, room: 6.6, echo: .42, padCut: 2900, shimmer: .90 }) };
}
function deepCathedral(c: Comp): Shape {
    c.info.name = "Deep cathedral — horn, cello & gong";
    c.pulse = false;
    c.minor = false;
    c.setTempo(60);
    const steps = c.int(16, 20), journey = cosmosJourney(c, false, steps);
    const spans = Array.from({ length: steps }, () => c.r(14, 19));
    const length = spans.reduce((a, b) => a + b, 0) + 7, low = above(c.root, 36);
    c.add(0, length + 5, "drone", low, .34, 0, "pad");
    let t = 0;
    journey.chords.forEach((ch, k) => {
        const span = spans[k], root = place(ch.root, 46, 40, 52), q = QUAL[ch.q].tones;
        c.add(t, span + 3.2, "galaxy", root, .36, 0, "pad");
        c.add(t + .4, span + 2.6, "cinpad", root + 7, .26, .3, "pad");
        c.add(t + .6, span + 2.0, "cello", root, .34, -.16, "pad");
        if (k % 2 === 0 && c.chance(.8))
            c.add(t + 2.2, span * .76, "horn", place((ch.root + 7) % 12, 54, 48, 60), .32, .18, "pad");
        if (k % 4 === 0 && t < length - 20)
            c.add(t + 1.0, 9.5, "gong", low, .32, c.r(-.15, .15), "fx");
        if (k % 2 === 1 && c.chance(.75)) {
            [root + 12, root + 19, root + 24 + q[1]].forEach((n, j) => c.add(t + c.r(2.8, 4.4) + j * .30, 5.8, "felt", n, .38, [-.2, .2, 0][j], "keys"));
        }
        t += span;
    });
    c.info.palette = "French horn, orchestral cello, temple gong, galaxy shimmer, felt piano (432 Hz)";
    c.info.prog = journey.labels.slice(0, 8).join(" → ");
    c.info.groove = "no pulse; deep stillness";
    c.info.motif = "horn & cello cathedral cosmos";
    c.info.meter = "free";
    return { length, beds: [], ...meditateSound({ tone: 13600, warmth: -1.8, room: 6.6, echo: .40, padCut: 2600 }) };
}
function cosmicStillness(c: Comp): Shape {
    c.info.name = "Cosmic stillness — 432 Hz galaxy shimmer";
    c.pulse = false;
    c.minor = c.chance(.22);
    c.setTempo(60);
    const steps = c.int(17, 22), journey = cosmosJourney(c, c.minor, steps);
    const pcs = (c.minor ? PENT_MIN : PENT_MAJ).map(iv => (c.root + iv) % 12), lad = ladder(pcs, 62, 81);
    let padPrev: number[] | null = null, t = 0;
    journey.chords.forEach((ch, k) => {
        const span = c.r(14, 21), root = place(ch.root, 44, 38, 50), q = QUAL[ch.q].tones;
        padPrev = voice(tonesOf(ch).slice(0, 3), 50, 64, padPrev);
        c.add(t, span + 3.6, "galaxy", root + 12, .42, 0, "pad");
        padPrev.forEach((n, j) => c.add(t + j * .38, span + 2.8, "choir", n, .26, [-.38, .38, 0][j], "pad"));
        c.add(t + .5, span + 2.4, "cello", root, .28, -.14, "pad");
        if (c.chance(.62)) {
            const n1 = root + 12 + q[1], n2 = root + 19;
            c.add(t + c.r(1.5, 3.2), 6.2, "felt", n1, .38, -.12, "keys");
            c.add(t + c.r(4.4, 6.8), 6.4, "felt", n2, .34, .12, "keys");
        }
        if (c.chance(.72)) {
            let idx = c.int(1, lad.length - 3), at = t + c.r(2.8, 5.6);
            for (let j = 0; j < c.int(1, 3) && at < t + span - 3; j++) {
                c.add(at, 6.0, "celestia", lad[idx], c.vel(.38 - j * .03), c.r(-.30, .30), "hook");
                at += c.r(2.4, 4.2);
                idx = clamp(idx + c.pick([-2, -1, 1, 2]), 0, lad.length - 1);
            }
        }
        if (k % 5 === 2)
            c.add(t + c.r(3, 6), 12, "bowl", root + 12, .32, c.r(-.2, .2), "fx");
        t += span;
    });
    c.info.palette = "galaxy shimmer, angelic choir, celestia starlight, felt piano, cello, bowl (432 Hz)";
    c.info.prog = journey.labels.slice(0, 8).join(" → ");
    c.info.groove = "no pulse; infinite 432 Hz galaxy";
    c.info.motif = "slow nebula bloom & starlight echoes";
    c.info.meter = "free";
    return { length: t + 9, beds: [], ...meditateSound({ tone: 14200, warmth: -1.6, room: 6.8, echo: .52, padCut: 2900, shimmer: .95 }) };
}
const MEDITATE: Style[] = [
    { id: "meditate-raga", name: "Celestial flute & velvet galaxy strings", make: celestialFlute },
    { id: "meditate-bowls", name: "Sacred bowls, glass & galaxy shimmer", make: sacredGlassBowls },
    { id: "meditate-handpan", name: "Still water — harp, felt & galaxy", make: stillWaterHarp },
    { id: "meditate-choir", name: "Angelic sanctuary — celestial choir & galaxy", make: angelicSanctuary },
    { id: "meditate-gong", name: "Deep cathedral — horn, cello & gong", make: deepCathedral },
    { id: "meditate-galaxy", name: "Cosmic stillness — 432 Hz galaxy shimmer", make: cosmicStillness }
];
const sleepSound = (o: {
    tone?: number;
    warmth?: number;
    room?: number;
    padCut?: number;
    echo?: number;
    echoTime?: number;
    shimmer?: number;
}): Omit<Shape, "length" | "beds"> => ({
    kit: "soft", a4: 440, tone: o.tone ?? 18000, level: 1,
    room: { seconds: o.room ?? 6.8, damp: .38, level: 1.02 },
    echo: { time: o.echoTime ?? 1.16, feedback: .42, level: o.echo ?? .44 },
    mix: mixOf({
        keys: { verb: .48, echo: .24, gain: 1.32 },
        hook: { verb: .54, echo: .38, gain: 1.36 },
        pad: { verb: .54, gain: .78 },
    }),
    fx: { ...FX0, padCut: o.padCut ?? 3400, padRate: .018, padDepth: .22, warmth: -.6, shimmer: o.shimmer ?? .94 },
});
function feltNocturne(c: Comp): Shape {
    c.info.name = "Slow reverb galaxy — felt piano & nebula";
    c.pulse = false;
    c.minor = c.chance(.35);
    c.setTempo(46);
    const steps = c.int(17, 23), journey = cosmosJourney(c, c.minor, steps);
    const spans = Array.from({ length: steps }, () => c.r(13, 20));
    const length = spans.reduce((a, b) => a + b, 0) + 9;
    c.dyn = t => t < length * .58 ? 1 : 1 - .32 * (t - length * .58) / (length * .42);
    const pcs = (c.minor ? PENT_MIN : PENT_MAJ).map(iv => (c.root + iv) % 12), lad = ladder(pcs, 60, 79);
    let padPrev: number[] | null = null, t = 0;
    journey.chords.forEach((ch, k) => {
        const span = spans[k], frac = k / Math.max(1, steps - 1), settling = frac > .72;
        const root = place(ch.root, 43, 38, 49), q = QUAL[ch.q].tones;
        c.add(t, span + 3.8, "galaxy", root + 12, .40 * (settling ? .88 : 1), 0, "pad");
        padPrev = voice(tonesOf(ch).slice(0, 2), 50, 62, padPrev);
        padPrev.forEach((n, j) => c.add(t + j * .36, span + 2.8, "cinpad", n, .24, [-.38, .38][j], "pad"));
        if (k > 0 && k < steps - 1)
            c.add(t + .8, span + 1.8, "cello", root, .26, -.16, "pad");
        const voicing = settling ? [root, root + 7, root + 12 + q[1]]
            : c.chance(.5) ? [root, root + 7, root + 12 + q[1], root + 14]
                : [root, root + 12, root + 12 + q[1], root + 19];
        const rollStep = c.r(.18, .34);
        voicing.forEach((n, j) => c.add(t + .3 + j * rollStep + c.hum(14), 6.8, "felt", n, c.vel(.40 - j * .025), -.10 + j * .06, "keys"));
        const gesture = settling ? c.pick(["single", "celestia", "still"]) : c.pick(["sigh", "single", "celestia", "still"]);
        if (gesture === "sigh") {
            let idx = c.int(1, lad.length - 3), at = t + c.r(3.0, 5.2);
            for (let j = 0; j < c.int(2, 3) && at < t + span - 2.8; j++) {
                c.add(at, 6.2, "felt", lad[idx], c.vel(.42 - j * .04), c.r(-.18, .18), "hook");
                at += c.r(2.2, 3.8);
                idx = clamp(idx + c.pick([-2, -1, 1]), 0, lad.length - 1);
            }
        }
        else if (gesture === "single") {
            c.add(t + c.r(3.8, 7.2), 6.8, "felt", lad[c.int(0, lad.length - 1)], c.vel(.40), c.r(-.16, .16), "hook");
        }
        else if (gesture === "celestia") {
            c.add(t + c.r(3.4, 6.5), 6.5, "celestia", lad[c.int(2, lad.length - 1)], c.vel(.34), c.r(-.28, .28), "hook");
        }
        t += span;
    });
    const finalRoot = place(c.root, 43, 38, 49);
    [finalRoot, finalRoot + 7, finalRoot + 12 + (c.minor ? 3 : 4)].forEach((n, j) => c.add(t + j * .26, 9.5, "felt", n, .34, -.05, "keys"));
    c.add(t, 10, "galaxy", finalRoot + 12, .34, 0, "pad");
    c.info.palette = "felt piano, galaxy shimmer nebula, celestia starlight, cello, velvet pad";
    c.info.prog = journey.labels.slice(0, 8).join(" → ");
    c.info.groove = "no pulse; slow reverb galaxy drift";
    c.info.motif = "unpredictable slowed felt sighs & starlight";
    c.info.meter = "free";
    return { length, beds: [], ...sleepSound({ tone: 12800, warmth: -2.8, padCut: 2400, shimmer: .92 }) };
}
function moonlightHarp(c: Comp): Shape {
    c.info.name = "Cosmic drift — slowed harp & starlight";
    c.pulse = false;
    c.minor = c.chance(.30);
    c.setTempo(50);
    const steps = c.int(17, 23), journey = cosmosJourney(c, c.minor, steps);
    const spans = Array.from({ length: steps }, () => c.r(13, 19));
    const length = spans.reduce((a, b) => a + b, 0) + 9;
    c.dyn = t => t < length * .58 ? 1 : 1 - .32 * (t - length * .58) / (length * .42);
    let strPrev: number[] | null = null, t = 0;
    journey.chords.forEach((ch, k) => {
        const span = spans[k], frac = k / Math.max(1, steps - 1), settling = frac > .72;
        const root = place(ch.root, 43, 38, 49), q = QUAL[ch.q].tones;
        c.add(t, span + 3.6, "galaxy", root + 12, .38, 0, "pad");
        c.add(t + .4, span + 2.6, "cinpad", root + 12, .22, 0, "pad");
        if (frac > .10 && frac < .92) {
            strPrev = voice(tonesOf(ch).slice(0, 3), 54, 68, strPrev);
            strPrev.forEach((n, j) => c.add(t + .5 + j * .28, span + 2.0, "strings", n, .26, [-.4, .4, 0][j], "pad"));
        }
        const hNotes = [root + 12, root + 19, root + 24 + q[1], root + 26, root + 31];
        const shape = settling ? c.pick(["asc", "pair", "still"]) : c.pick(["asc", "desc", "broken", "pair", "still"]);
        const seq = shape === "asc" ? [0, 1, 2, 3] : shape === "desc" ? [3, 2, 1, 0] : shape === "broken" ? [0, 2, 1, 4] : shape === "pair" ? [1, 3] : [];
        const gap = c.r(1.15, 1.95);
        seq.forEach((idx, j) => {
            c.add(t + c.r(.6, 1.6) + j * gap + c.hum(18), 5.6, "harp", hNotes[idx], c.vel(.40 - j * .03), -.24 + j * .14, "keys");
        });
        if (!settling && c.chance(.58)) {
            const echoVoice: Inst = c.chance(.45) ? "celestia" : "felt";
            c.add(t + c.r(5.2, 8.8), 6.2, echoVoice, root + 24 + c.pick([q[1], 7, 2]), .36, c.r(-.20, .20), "hook");
        }
        t += span;
    });
    const home = place(c.root, 43, 38, 49);
    [home + 12, home + 19, home + 24 + (c.minor ? 3 : 4)].forEach((n, j) => c.add(t + j * .32, 9.0, "harp", n, .34, 0, "keys"));
    c.info.palette = "slowed concert harp, galaxy shimmer, stereo strings, felt piano, celestia";
    c.info.prog = journey.labels.slice(0, 8).join(" → ");
    c.info.groove = "no pulse; weightless harp drift";
    c.info.motif = "slow cosmic harp cascades & starlight";
    c.info.meter = "free";
    return { length, beds: [], ...sleepSound({ tone: 13000, warmth: -2.6, padCut: 2500, echo: .48, echoTime: 1.24, shimmer: .92 }) };
}
function starlightStrings(c: Comp): Shape {
    c.info.name = "Interstellar strings — velvet galaxy nocturne";
    c.pulse = false;
    c.minor = c.chance(.35);
    c.setTempo(60);
    const steps = c.int(15, 20), journey = cosmosJourney(c, c.minor, steps);
    const spans = Array.from({ length: steps }, () => c.r(14, 22));
    const length = spans.reduce((a, b) => a + b, 0) + 9;
    c.dyn = t => t < length * .58 ? 1 : 1 - .30 * (t - length * .58) / (length * .42);
    let strPrev: number[] | null = null, t = 0;
    journey.chords.forEach((ch, k) => {
        const span = spans[k], root = place(ch.root, 42, 38, 48), q = QUAL[ch.q].tones;
        c.add(t, span + 3.2, "cello", root, .34, -.16, "pad");
        c.add(t + .3, span + 3.8, "galaxy", root + 12, .36, 0, "pad");
        strPrev = voice(tonesOf(ch).slice(0, 3), 54, 68, strPrev);
        strPrev.forEach((n, j) => c.add(t + .5 + j * .30, span + 2.6, "strings", n, .32 - j * .02, [-.42, .42, 0][j], "pad"));
        const pick = c.pick(["one", "two", "celestia", "still"]);
        if (pick === "one") {
            c.add(t + c.r(2.8, 6.2), 6.5, "felt", root + 24 + c.pick([q[1], 2, 7]), c.vel(.40), c.r(-.16, .16), "hook");
        }
        else if (pick === "two") {
            c.add(t + c.r(2.4, 4.6), 6.2, "felt", root + 24 + q[1], c.vel(.40), .12, "hook");
            c.add(t + c.r(7.2, 10.4), 6.4, "felt", root + 24 + c.pick([2, 7, 12]), c.vel(.34), -.12, "hook");
        }
        else if (pick === "celestia") {
            c.add(t + c.r(3.6, 8.0), 6.8, "celestia", root + 24 + c.pick([7, 12, 14]), c.vel(.34), c.r(-.26, .26), "hook");
        }
        t += span;
    });
    c.info.palette = "stereo orchestral strings, cello, galaxy shimmer, felt piano, celestia";
    c.info.prog = journey.labels.slice(0, 8).join(" → ");
    c.info.groove = "no pulse; glacial 18 s interstellar swells";
    c.info.motif = "suspended galaxy string nocturne";
    c.info.meter = "free";
    return { length, beds: [], ...sleepSound({ tone: 12400, warmth: -3.0, room: 7.0, padCut: 2400, shimmer: .90 }) };
}
function cloudDriftSleep(c: Comp): Shape {
    c.info.name = "Astral nebula — slow reverb glass & shimmer";
    c.pulse = false;
    c.minor = c.chance(.15);
    c.setTempo(60);
    const steps = c.int(16, 21), journey = cosmosJourney(c, c.minor, steps);
    const spans = Array.from({ length: steps }, () => c.r(13, 20));
    const length = spans.reduce((a, b) => a + b, 0) + 9;
    c.dyn = t => t < length * .58 ? 1 : 1 - .30 * (t - length * .58) / (length * .42);
    let padPrev: number[] | null = null, t = 0;
    journey.chords.forEach((ch, k) => {
        const span = spans[k], root = place(ch.root, 48, 43, 54), q = QUAL[ch.q].tones;
        padPrev = voice(tonesOf(ch).slice(0, 3), 50, 64, padPrev);
        c.add(t, span + 3.8, "galaxy", root, .42, 0, "pad");
        padPrev.forEach((n, j) => c.add(t + j * .34, span + 2.8, "cinpad", n, .24, [-.40, .40, 0][j], "pad"));
        c.add(t + .6, span + 2.2, "cello", place(ch.root, 42, 38, 48), .26, -.16, "pad");
        if (c.chance(.60))
            c.add(t + c.r(1.8, 4.2), span * .70, "glass", place((ch.root + c.pick([0, 7])) % 12, 72, 66, 78), .22, c.r(-.30, .30), "pad");
        const cloud = c.pick(["felt", "celestia", "harp", "still"]);
        if (cloud === "felt") {
            [root, root + 7, root + 12 + q[1]].forEach((n, j) => c.add(t + c.r(1.6, 3.0) + j * .36, 6.6, "felt", n, c.vel(.38 - j * .03), -.12 + j * .12, "keys"));
        }
        else if (cloud === "celestia") {
            c.add(t + c.r(2.2, 4.5), 6.5, "celestia", root + 12 + c.pick([q[1], 7]), .36, -.20, "hook");
            if (c.chance(.55))
                c.add(t + c.r(6.2, 9.0), 6.5, "celestia", root + 12 + c.pick([2, 12]), .30, .22, "hook");
        }
        else if (cloud === "harp") {
            [root + 12, root + 19, root + 24 + q[1]].forEach((n, j) => c.add(t + c.r(2.4, 4.8) + j * .95, 5.2, "harp", n, .34 - j * .02, -.18 + j * .18, "hook"));
        }
        t += span;
    });
    c.info.palette = "galaxy shimmer nebula, bowed glass, celestia starlight, felt piano, harp, cello";
    c.info.prog = journey.labels.slice(0, 8).join(" → ");
    c.info.groove = "no pulse; astral slow-reverb nebula";
    c.info.motif = "floating starlight & velvet glass";
    c.info.meter = "free";
    return { length, beds: [], ...sleepSound({ tone: 13000, warmth: -2.6, room: 7.0, padCut: 2500, echo: .50, echoTime: 1.28, shimmer: .96 }) };
}
function deepNightSleep(c: Comp): Shape {
    c.info.name = "Deep cosmos — slow choir, velvet & felt";
    c.pulse = false;
    c.minor = c.chance(.22);
    c.setTempo(60);
    const steps = c.int(15, 20), journey = cosmosJourney(c, c.minor, steps);
    const spans = Array.from({ length: steps }, () => c.r(15, 22));
    const length = spans.reduce((a, b) => a + b, 0) + 9;
    c.dyn = t => t < length * .58 ? 1 : 1 - .30 * (t - length * .58) / (length * .42);
    c.add(0, length + 4, "drone", above(c.root, 36), .30, 0, "pad");
    let prev: number[] | null = null, t = 0;
    journey.chords.forEach((ch, k) => {
        const span = spans[k], root = place(ch.root, 44, 38, 50);
        prev = voice(tonesOf(ch).slice(0, 3), 50, 64, prev);
        c.add(t, span + 4.0, "galaxy", root + 12, .38, 0, "pad");
        prev.forEach((n, j) => c.add(t + j * .40, span + 3.2, "choir", n, .26, [-.32, .32, 0][j], "pad"));
        c.add(t + .6, span + 2.4, "cello", root, .28, -.10, "pad");
        if (k % 2 === 1)
            c.add(t + 1.2, span * .82, "strings", prev[2], .24, .14, "pad");
        const r = place(ch.root, 58, 55, 65);
        if (c.chance(.65))
            c.add(t + c.r(2.8, 5.4), 6.5, "felt", r + c.pick([7, 12, 14]), .38, c.r(-.14, .14), "hook");
        if (c.chance(.42))
            c.add(t + c.r(7.5, 11.0), 6.8, "celestia", r + c.pick([12 + (c.minor ? 3 : 4), 19]), .30, c.r(-.24, .24), "hook");
        t += span;
    });
    c.info.palette = "angelic choir, cosmic sub-drone, galaxy shimmer, cello, strings, felt piano, celestia";
    c.info.prog = journey.labels.slice(0, 8).join(" → ");
    c.info.groove = "no pulse; deep velvet cosmos";
    c.info.motif = "whispered choir & starlight sighs";
    c.info.meter = "free";
    return { length, beds: [], ...sleepSound({ tone: 12200, warmth: -3.2, room: 7.2, padCut: 2200, echo: .46, echoTime: 1.32, shimmer: .94 }) };
}
function zeroGravityGalaxy(c: Comp): Shape {
    c.info.name = "Zero gravity — slowed reverb dreams";
    c.pulse = false;
    c.minor = c.chance(.30);
    c.setTempo(48);
    const steps = c.int(17, 23), journey = cosmosJourney(c, c.minor, steps);
    const spans = Array.from({ length: steps }, () => c.r(13, 20));
    const length = spans.reduce((a, b) => a + b, 0) + 10;
    c.dyn = t => t < length * .58 ? 1 : 1 - .32 * (t - length * .58) / (length * .42);
    const pcs = (c.minor ? PENT_MIN : PENT_MAJ).map(iv => (c.root + iv) % 12), lad = ladder(pcs, 60, 81);
    let t = 0;
    journey.chords.forEach((ch, k) => {
        const span = spans[k], root = place(ch.root, 43, 38, 49), q = QUAL[ch.q].tones;
        c.add(t, span + 4.0, "galaxy", root + 12, .44, 0, "pad");
        c.add(t + .5, span + 2.6, "cello", root, .28, -.14, "pad");
        const keyVoice: Inst = k % 2 === 0 ? "ep" : "felt";
        const chord = [root + 12, root + 19, root + 24 + q[1], root + 26];
        const roll = c.r(.22, .42);
        chord.forEach((n, j) => c.add(t + .4 + j * roll, 7.0, keyVoice, n, c.vel(.38 - j * .03), -.18 + j * .12, "keys"));
        const pick = c.pick(["celestia", "harp", "felt", "still"] as const);
        if (pick !== "still") {
            let idx = c.int(1, lad.length - 3), at = t + c.r(3.6, 6.2);
            for (let j = 0; j < c.int(1, 3) && at < t + span - 3; j++) {
                c.add(at, 6.4, pick, lad[idx], c.vel(.38 - j * .04), c.r(-.32, .32), "hook");
                at += c.r(2.4, 4.0);
                idx = clamp(idx + c.pick([-2, -1, 1, 2]), 0, lad.length - 1);
            }
        }
        t += span;
    });
    const home = place(c.root, 43, 38, 49);
    [home + 12, home + 19, home + 24 + (c.minor ? 3 : 4)].forEach((n, j) => c.add(t + j * .34, 9.5, "ep", n, .34, -.1 + j * .1, "keys"));
    c.add(t, 10.5, "galaxy", home + 12, .38, 0, "pad");
    c.info.palette = "slowed Rhodes, felt piano, galaxy shimmer nebula, celestia, harp, cello";
    c.info.prog = journey.labels.slice(0, 8).join(" → ");
    c.info.groove = "no pulse; zero-gravity slowed + reverb";
    c.info.motif = "floating slowed chords & cosmic echoes";
    c.info.meter = "free";
    return { length, beds: [], ...sleepSound({ tone: 18500, room: 7.2, padCut: 3600, echo: .48, echoTime: 1.26, shimmer: 1.0 }), fx: { ...FX0, wobble: 0, tremolo: .26, padCut: 3600, padRate: .016, padDepth: .22, warmth: -.4, shimmer: 1.0 } };
}
const SLEEP: Style[] = [
    { id: "sleep-piano", name: "Slow reverb galaxy — felt piano & nebula", make: feltNocturne },
    { id: "sleep-musicbox", name: "Cosmic drift — slowed harp & starlight", make: moonlightHarp },
    { id: "sleep-harp", name: "Interstellar strings — velvet galaxy nocturne", make: starlightStrings },
    { id: "sleep-celesta", name: "Astral nebula — slow reverb glass & shimmer", make: cloudDriftSleep },
    { id: "sleep-ocean", name: "Deep cosmos — slow choir, velvet & felt", make: deepNightSleep },
    { id: "sleep-galaxy", name: "Zero gravity — slowed reverb dreams", make: zeroGravityGalaxy }
];
type RainPlace = {
    name: string;
    beds: Array<[
        Bed["id"],
        number,
        number,
        number
    ]>;
    thunder?: [
        number,
        number
    ];
    palette: string;
};
function rainy(c: Comp, o: RainPlace): Shape {
    c.info.name = o.name;
    c.pulse = false;
    const length = c.r(360, 600);
    const weather = bedCurve(c, length, 0, 1, [25, 55]);
    const beds = o.beds.map<Bed>(([id, gain, lo, hi], layer) => {
        const delayed = weather.map(([t, strength]) => [
            t === 0 || t === length ? t : t + Math.min(layer * 1.6, (length - t) / 2), strength
        ] as const);
        const near = layer === 0, floor = near ? 3000 : 2100, range = near ? 1400 : 1600;
        return { id, gain, points: delayed.map(([t, v]) => [t, lo + (hi - lo) * v]),
            cutoff: delayed.map(([t, v]) => [t, floor + range * (id === "fire" ? .75 + .25 * v : v)]) };
    });
    if (o.thunder) {
        const distant = o.beds[0][0] === "rain-soft";
        for (let t = c.r(12, 24); t < length - 14; t += c.r(o.thunder[0], o.thunder[1])) {
            const velocity = distant ? c.r(.34, .50) : c.r(.44, .66);
            c.add(t, 12, "thunder", c.int(0, 3), velocity, c.r(-.38, .38));
        }
    }
    c.info.palette = o.palette;
    c.info.prog = "-";
    c.info.groove = o.thunder ? `soft distant thunder every ${o.thunder[0]}–${o.thunder[1]} s` : "no thunder";
    c.info.motif = "-";
    c.info.meter = "free";
    return {
        length, kit: "lofi", a4: 440, tone: 7600, level: 1, beds,
        room: { seconds: 3, damp: .6, level: 1 }, echo: { time: .5, feedback: 0, level: 0 },
        mix: mixOf({ fx: { verb: .38, echo: 0, gain: 1.05 } }), fx: { ...FX0 },
    };
}
const RAIN: Style[] = [
    { id: "rain-roof", name: "Rain on a roof", make: c => rainy(c, { name: "Rain on a roof", beds: [["rain-roof", 1, .84, 1], ["rain-soft", .44, .40, .95]], palette: "real rain on roof, warm indoor room-tone rain" }) },
    { id: "rain-forest", name: "Forest rain on leaves", make: c => rainy(c, { name: "Forest rain on leaves", beds: [["rain-leaves", 1, .84, 1], ["water", .48, .58, 1], ["wind", .14, .2, .7]], palette: "real rain on forest leaves, gentle stream, soft breeze" }) },
    { id: "rain-storm", name: "Cozy thunderstorm", make: c => rainy(c, { name: "Cozy thunderstorm", beds: [["rain-roof", .86, .78, 1], ["rain-heavy", .66, .52, .95], ["wind", .14, .2, .7]], thunder: [24, 54], palette: "cozy indoor downpour, roof eaves, soft breeze, warm distant thunder" }) },
    { id: "rain-ocean", name: "Ocean waves", make: c => rainy(c, { name: "Ocean waves", beds: [["ocean", 1, .78, .98], ["rain-soft", .26, .25, .65], ["wind", .12, .2, .6]], palette: "soothing rolling ocean waves, soft rain mist, gentle coastal breeze" }) },
    { id: "rain-fire", name: "Rain and fireplace", make: c => rainy(c, { name: "Rain and fireplace", beds: [["fire", 1, .88, 1], ["rain-roof", .60, .58, .95]], palette: "real crackling wood fireplace, cozy rain on the roof" }) },
    { id: "rain-wind", name: "Gentle rain & soft breeze", make: c => rainy(c, { name: "Gentle rain & soft breeze", beds: [["rain-soft", 1.0, .82, 1], ["rain-leaves", .46, .45, .92], ["wind", .20, .25, .72]], thunder: [58, 120], palette: "velvet spring rain, soft leaves, warm gentle breeze, distant thunder" }) }
];
const SYNTH_PROGS = [
    "Im9 | bVImaj9 | bIIImaj9 | bVIIadd9 | IVm9 | bVImaj9 | bVIIsus4 | Im9",
    "Im9 | IVm9 | bVImaj9 | Vsus4",
    "Im9 | bVIIadd9 | bVImaj9 | bVIIadd9",
    "bVImaj9 | bVIIadd9 | Im9 | bIIImaj9 | IVm9 | bVImaj9 | Vsus4 | Im9",
    "Im9 | bIIImaj9 | bVIIadd9 | IVm9",
    "Im9 | bVImaj9 | IVm9 | V7sus"
];
const codeSound = (o: {
    tone?: number;
    warmth?: number;
    room: number;
    fb: number;
    padWave?: "warm" | "saw";
    padCut: number;
    wobble?: number;
    pump?: number;
    kit: "house" | "lofi" | "soft" | "synthwave";
    shimmer?: number;
}) => (c: Comp): Omit<Shape, "length"> => ({
    kit: o.kit, a4: 440, tone: o.tone ?? 18500, level: 1, beds: [],
    room: { seconds: o.room, damp: .34, level: .88 },
    echo: { time: c.beat * .75, feedback: o.fb, level: .44 },
    mix: mixOf({
        keys: { verb: .26, echo: .18, pump: (o.pump ?? 0) > 0, gain: 1.30 },
        hook: { verb: .34, echo: .32, pump: (o.pump ?? 0) > 0, gain: 1.34 },
        pad: { verb: .44, pump: (o.pump ?? 0) > 0, gain: 1.02 },
        bass: { verb: .03, pump: (o.pump ?? 0) > .30, gain: 1.28 },
        drums: { verb: .12, gain: 1.00 },
        perc: { verb: .16, gain: 1.30 },
        fx: { verb: .50, echo: .16, gain: .95 },
    }),
    fx: { ...FX0, padWave: o.padWave ?? "warm", padCut: o.padCut, wobble: (o.wobble ?? 0) * .3, pump: o.pump ?? 0, warmth: 0, shimmer: o.shimmer ?? .78 },
});
const CODE: Style[] = [
    { id: "code-synthwave", name: "Neon midnight cinema — synthwave", make: g({
            name: "Neon midnight cinema — synthwave", groove: "wide stereo supersaw, evolving retro pulse & galaxy breaks", bpm: [90, 102], swing: [.5, .5], unit: .25, meter: 4, minor: 1,
            progs: [SYNTH_PROGS, SYNTH_PROGS], hold: 1,
            chords: { inst: "supersaw", voicing: "open", lo: 50, vel: .54, rhythm: [[[[0, 3.85]]], [[[0, 1.85], [2, 1.9]]]] },
            pad: { inst: "cinpad", lo: 48, vel: .44 },
            bloom: { inst: "strings", lo: 58, vel: .48 },
            galaxy: { lo: 50, vel: .42 },
            cymbalSwell: true,
            arp: { inst: "pluck", lo: 62, hi: 81, step: .5, vel: .36, shapes: [[0, 1, 2, 3, 2, 1, 2, 3], [0, 2, 1, 3, 0, 2, 1, 3], [0, 3, 2, 1, 2, 3, 1, 0]], mask: [[1, 0, 1, 1, 0, 1, 1, 0], [1, 1, 0, 1, 0, 1, 0, 1]] },
            bass: { inst: "synbass", lo: 31, hi: 43, pats: [OCTAVES, [[0, 0, .42, .80], [.5, 0, .40, .68], [1, 12, .38, .72], [1.5, 0, .40, .68], [2, 0, .42, .78], [2.5, 12, .38, .70], [3, 0, .40, .72], [3.5, 12, .36, .66]]] },
            kit: "synthwave",
            drums: [
                { kick: "X.......X.......", snare: "....X.......X...", clap: "....o.......o...", hat: "x.o.x.o.x.o.x.o." },
                { kick: "X.......X.....x.", snare: "....X.......X...", "hat-open": "..o...o...o...o.", hat: "xoxoxoxoxoxoxoxo" },
                { kick: "X.....x.X.......", snare: "....X.......X...", rim: "..o.......o.....", hat: "o.x.o.x.o.x.o.x." }
            ],
            hook: { inst: "lead", lo: 64, hi: 81, scale: "pent", cells: HOOKS_SOUL, vel: .58, double: "piano", doubleUp: 0, counter: "horn" },
            form: "loop", sound: codeSound({ tone: 15800, room: 3.8, fb: .40, padWave: "saw", padCut: 2800, pump: .28, kit: "synthwave" }),
        }) },
    { id: "code-chillwave", name: "Analog sunset drive — chillwave", make: g({
            name: "Analog sunset drive — chillwave", groove: "Tycho warmth, dusty Rhodes, guitar, galaxy shimmer & lofi kit", bpm: [78, 88], swing: [.53, .57], unit: .25, meter: 4, minor: .38,
            progs: [["IVmaj9 | Imaj9 | VIm9 | Vsus4 | IVmaj9 | IIIm7 | IIm9 | V7sus", "Imaj9 | IIIm7 | IVmaj9 | IVm6", "IVmaj9 | V7sus | IIIm7 | VIm9"], ["Im9 | bVImaj9 | bIIImaj9 | bVII9", "bVImaj9 | bVII9 | Im9 | Im9"]], hold: 1,
            chords: { inst: "ep", voicing: "jazz", lo: 53, vel: .46, roll: .024, rhythm: [[[[0, 3.8]]], [[[0, 1.85], [2, 1.85]]]] },
            pad: { inst: "cinpad", lo: 53, vel: .42 },
            bloom: { inst: "strings", lo: 57, vel: .44 },
            galaxy: { lo: 50, vel: .42 },
            cymbalSwell: true,
            bass: { inst: "ebass", lo: 28, hi: 42, pats: [[[0, 0, 1.5, .74], [1.5, 0, .5, .56], [2, "F", 1.5, .64]], [[0, 0, 1.8, .74], [2.5, "F", 1.1, .62]]] },
            kit: "lofi", lay: .014,
            drums: [
                { kick: "X.......x......." + "X.......x..x....", snare: "....x.......x...", hat: "..x...x...x...x.", shaker: "gogogogogogogogo" },
                { kick: "X.....x...x....." + "X.........x.....", rim: "....x.......x...", hat: "o.x.o.x.o.x.o.x." },
                { kick: "X.........x.....", snare: "........x.......", "hat-open": "......o.......o." }
            ],
            hook: { inst: "jazzgtr", lo: 57, hi: 74, scale: "pent", cells: HOOKS_SOUL, vel: .54, counter: "vibes" },
            form: "loop", sound: codeSound({ tone: 14800, warmth: -1.0, room: 4.0, fb: .44, padWave: "warm", padCut: 2600, wobble: .48, pump: .18, kit: "lofi" }),
        }) },
    { id: "code-dark", name: "Cyberpunk horizon — Tron pulse", make: g({
            name: "Cyberpunk horizon — Tron pulse", groove: "Blade Runner pulse, Moog 16ths, horn, strings & galaxy hall", bpm: [102, 114], swing: [.5, .5], unit: .25, meter: 4, minor: 1,
            progs: [["Im9 | bVImaj9 | bVIIadd9 | Im9 | IVm9 | bVImaj9 | Vsus4 | Im9", "Im9 | IVm9 | bVImaj9 | Vsus4", "Im9 | bVIIadd9 | bVImaj9 | bVIIadd9"], ["Im9 | bVImaj9 | bVIIadd9 | Im9", "Im9 | IVm9 | bVImaj9 | bVIIadd9"]], hold: 1,
            chords: { inst: "supersaw", voicing: "open", lo: 48, vel: .52, rhythm: [[[[0, 3.85]]], [[[0, 1.8], [2, 1.9]]]] },
            pad: { inst: "cinpad", lo: 48, vel: .46 },
            bloom: { inst: "strings", lo: 55, vel: .52 },
            galaxy: { lo: 48, vel: .42 },
            cymbalSwell: true,
            bass: { inst: "synbass", lo: 28, hi: 40, pats: [DRIVE, OCTAVES] },
            kit: "synthwave",
            drums: [
                { kick: "X...X...X...X...", snare: "....X.......X...", hat: "..x...x...x...x.", shaker: "g..gg..gg..gg..g" },
                { kick: "X.......X...X...", snare: "....X.......X...", hat: "x.o.x.o.x.o.x.o." },
                { kick: "X...X...X...X...", rim: "....x..o....x...", "hat-open": "..o...o...o...o." }
            ],
            hook: { inst: "horn", lo: 48, hi: 60, scale: "key", cells: HOOKS_SLOW, vel: .64, counter: "lead" },
            form: "loop", sound: codeSound({ tone: 15400, room: 4.0, fb: .38, padWave: "saw", padCut: 2600, pump: .32, kit: "synthwave" }),
        }) },
    { id: "code-arcade", name: "Neon skyline — retro synth-pop", make: g({
            name: "Neon skyline — retro synth-pop", groove: "sparkling Rhodes & vibes, octave bass & evolving claps", bpm: [112, 122], swing: [.5, .52], unit: .25, meter: 4, minor: .35,
            progs: [["Imaj9 | Vadd9 | VIm9 | IVmaj9", "Imaj9 | VIm9 | IVmaj9 | Vsus4 | Imaj9 | IIIm7 | IVmaj9 | Vadd9", "VIm9 | IVmaj9 | Imaj9 | Vadd9"], ["Im9 | bVImaj9 | bVIIadd9 | Im9", "Im9 | IVm9 | bVIIadd9 | bIIImaj9"]], hold: 1,
            chords: { inst: "ep", voicing: "open", lo: 52, vel: .48, roll: .012, rhythm: [[[[0, 1.8], [2, 1.85]]], [[[0, 3.8]]]] },
            pad: { inst: "cinpad", lo: 52, vel: .42 },
            bloom: { inst: "strings", lo: 58, vel: .44 },
            cymbalSwell: true,
            arp: { inst: "vibes", lo: 62, hi: 81, step: .5, vel: .38, shapes: [[0, 1, 2, 3, 2, 1, 0, 2], [0, 2, 1, 3, 2, 0, 1, 3]], mask: [[1, 0, 1, 1, 0, 1, 0, 1]] },
            bass: { inst: "synbass", lo: 31, hi: 43, pats: [OCTAVES, [[0, 0, .8, .80], [1, "F", .8, .68], [2, 0, .8, .76], [3, 12, .8, .66]]] },
            kit: "house",
            drums: [
                { kick: "X...X...X...X...", clap: "....X.......X...", hat: "x.o.x.o.x.o.x.o.", "hat-open": "..o...o...o...o." },
                { kick: "X.....x.X...X...", snare: "....X.......X...", hat: "xoxoxoxoxoxoxoxo" },
                { kick: "X...X...X...X...", rim: "....x.......x...", shaker: "gogxgogxgogxgogx" }
            ],
            hook: { inst: "piano", lo: 64, hi: 81, scale: "pent", cells: HOOKS_8TH, vel: .58, double: "lead", doubleUp: 0, counter: "vibes" },
            form: "loop", sound: codeSound({ tone: 16000, room: 3.0, fb: .34, padWave: "warm", padCut: 2900, pump: .24, kit: "house" }),
        }) },
    { id: "code-cyber", name: "Orbital deep code — galaxy pulse", make: g({
            name: "Orbital deep code — galaxy pulse", groove: "slow-reverb heartbeat pulse, felt piano, harp, galaxy & cello", bpm: [82, 92], swing: [.5, .5], unit: .25, meter: 4, minor: .70,
            progs: [["IVmaj9 | Iadd9 | VIm9 | Vsus4", "Imaj9 | IVmaj9 | Imaj9 | IVmaj9"], ["Im9 | bVImaj9 | Im9 | bVIIadd9", "Im9 | IVm9 | Im9 | IVm9", "bVImaj9 | bVIIadd9 | Im9 | bIIImaj9"]], hold: 2,
            chords: { inst: "felt", voicing: "open", lo: 48, vel: .44, roll: .030, rhythm: [[[[0, 3.85]]], [[[0, 2.2], [2.25, 1.5]]]] },
            pad: { inst: "cinpad", lo: 53, vel: .38 },
            bloom: { inst: "cello", lo: 43, vel: .42 },
            galaxy: { lo: 48, vel: .46 },
            cymbalSwell: true,
            arp: { inst: "harp", lo: 60, hi: 81, step: .5, vel: .38, shapes: [[0, 2, 1, 3, 2, 1, 0, 2], [0, 3, 1, 2, 0, 2, 3, 1]], mask: [[1, 0, 1, 1, 0, 1, 1, 0], [1, 0, 0, 1, 1, 0, 1, 0]] },
            bass: { inst: "sub", lo: 31, hi: 43, pats: [[[0, 0, 3.8, .66]], [[0, 0, 2.4, .66], [2.5, "F", 1.3, .56]]] },
            kit: "soft",
            drums: [
                { kick: "X.......o.......", shaker: "g...g...g...g...", rim: "..........o....." },
                { kick: "X.........o.....", rim: "....o.......g...", hat: "o...g...o...g..." },
                { kick: "X...............", "brush-swish": "o.......o......." }
            ],
            hook: { inst: "felt", lo: 64, hi: 81, scale: "pent", cells: HOOKS_SLOW, vel: .54, counter: "celestia" },
            form: "loop", sound: codeSound({ tone: 14800, warmth: -1.0, room: 4.8, fb: .46, padWave: "warm", padCut: 2800, kit: "soft", shimmer: .85 }),
        }) }
];
export const STYLE_LEVEL: Record<string, number> = {
    "study-chillhop": .92, "study-felt": 1.08, "study-nylon": 1.02, "study-dreamy": 1.32, "study-kalimba": 1.15, "study-cinema": 1.00,
    "focus-eno": .98, "focus-reich": .94, "focus-glass": .88, "focus-drone": .90, "focus-galaxy": .64, "focus-pulse": .78,
    "work-trio": 1.04, "work-bossa": .97, "work-waltz": 1.06, "work-ballad": .94, "work-vibes": .99, "work-neosoul": .69,
    "workout-deep": .96, "workout-progressive": .98, "workout-disco": 1.06, "workout-liquid": 1.10, "workout-euphoria": .98,
    "meditate-raga": .92, "meditate-bowls": .96, "meditate-handpan": 1.24, "meditate-choir": .94, "meditate-gong": 1.28, "meditate-galaxy": 1.00,
    "sleep-piano": .90, "sleep-musicbox": 1.34, "sleep-harp": .92, "sleep-celesta": .94, "sleep-ocean": 1.05, "sleep-galaxy": .82,
    "rain-roof": .96, "rain-forest": 1.26, "rain-storm": .96, "rain-ocean": .78, "rain-fire": .82, "rain-wind": 1.24,
    "code-synthwave": .96, "code-chillwave": 1.15, "code-dark": .98, "code-arcade": .90, "code-cyber": 1.26,
};
export const STYLES: Record<"study" | "focus" | "work" | "workout" | "meditate" | "sleep" | "rain" | "code", Style[]> = {
    study: STUDY, focus: FOCUS, work: WORK, workout: WORKOUT, meditate: MEDITATE, sleep: SLEEP, rain: RAIN, code: CODE,
};
