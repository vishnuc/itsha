import { THEME_PRESETS, type SpaceRoles, type ThemeFace } from "./appearance-state.ts";
import { glassTableVars } from "./glass-table.ts";
import type { WallTone } from "./glass-step.ts";
type RGB = readonly [
    number,
    number,
    number
];
type Oklab = readonly [
    number,
    number,
    number
];
type Oklch = readonly [
    number,
    number,
    number
];
const WHITE: RGB = [1, 1, 1];
const BLACK: RGB = [0, 0, 0];
const DANGER_GLASS_SEED: RGB = [0xdc / 255, 0x26 / 255, 0x26 / 255];
const DANGER_LIGHT: RGB = [0xb9 / 255, 0x1c / 255, 0x1c / 255];
const DANGER_DARK: RGB = [0xf8 / 255, 0x71 / 255, 0x71 / 255];
const clamp = (lo: number, v: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const clampRgb = (c: RGB): RGB => [clamp(0, c[0], 1), clamp(0, c[1], 1), clamp(0, c[2], 1)];
function parseHex(hex: string): RGB {
    const h = hex.trim();
    if (h.length === 4 && h[0] === "#") {
        const r = parseInt(h[1] + h[1], 16) / 255;
        const g = parseInt(h[2] + h[2], 16) / 255;
        const b = parseInt(h[3] + h[3], 16) / 255;
        return [r, g, b];
    }
    const n = parseInt(h.slice(1, 7), 16);
    if (!Number.isFinite(n))
        return [0.42745, 0.24314, 0.87843];
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
function srgbToLinear(c: number): number {
    const a = Math.abs(c);
    const v = a <= 0.04045 ? a / 12.92 : ((a + 0.055) / 1.055) ** 2.4;
    return c < 0 ? -v : v;
}
function linearToSrgb(c: number): number {
    const a = Math.abs(c);
    const v = a <= 0.0031308 ? 12.92 * a : 1.055 * (a ** (1 / 2.4)) - 0.055;
    return c < 0 ? -v : v;
}
function srgbToXyzY(c: RGB): number {
    return (0.21263900587151036 * srgbToLinear(c[0]) +
        0.715168678767756 * srgbToLinear(c[1]) +
        0.07219231536073371 * srgbToLinear(c[2]));
}
function xyzD65ToSrgb(xyz: RGB): RGB {
    const lr = 3.2409699419045213 * xyz[0] - 1.5373831775700935 * xyz[1] - 0.4986107602930033 * xyz[2];
    const lg = -0.9692436362808798 * xyz[0] + 1.8759675015077206 * xyz[1] + 0.04155505740717561 * xyz[2];
    const lb = 0.05563007969699361 * xyz[0] - 0.20397695888897657 * xyz[1] + 1.0569715142428786 * xyz[2];
    return [linearToSrgb(lr), linearToSrgb(lg), linearToSrgb(lb)];
}
function d65GraySrgb(y: number): RGB {
    return xyzD65ToSrgb([y * 0.950456, y, y * 1.089058]);
}
function srgbToOklab(c: RGB): Oklab {
    const lr = srgbToLinear(c[0]), lg = srgbToLinear(c[1]), lb = srgbToLinear(c[2]);
    const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
    const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
    const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
    return [
        0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    ];
}
function oklabToSrgb(lab: Oklab): RGB {
    const l_ = lab[0] + 0.3963377774 * lab[1] + 0.2158037573 * lab[2];
    const m_ = lab[0] - 0.1055613458 * lab[1] - 0.0638541728 * lab[2];
    const s_ = lab[0] - 0.0894841775 * lab[1] - 1.2914855480 * lab[2];
    const l = l_ * l_ * l_, m = m_ * m_ * m_, s = s_ * s_ * s_;
    const lr = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
    const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
    const lb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;
    return [linearToSrgb(lr), linearToSrgb(lg), linearToSrgb(lb)];
}
function srgbToOklch(c: RGB): Oklch {
    const [L, a, b] = srgbToOklab(c);
    const C = Math.hypot(a, b);
    let H = C < 1e-6 ? 0 : (Math.atan2(b, a) * 180) / Math.PI;
    if (H < 0)
        H += 360;
    return [L, C, H];
}
function oklchToSrgb(l: number, c: number, h: number): RGB {
    const rad = (h * Math.PI) / 180;
    return oklabToSrgb([l, c * Math.cos(rad), c * Math.sin(rad)]);
}
function mixSrgb(c1: RGB, p1: number, c2: RGB): RGB {
    const p2 = 1 - p1;
    return [c1[0] * p1 + c2[0] * p2, c1[1] * p1 + c2[1] * p2, c1[2] * p1 + c2[2] * p2];
}
function mixOklab(c1: RGB, p1: number, c2: RGB): RGB {
    const l1 = srgbToOklab(c1), l2 = srgbToOklab(c2);
    const p2 = 1 - p1;
    return oklabToSrgb([l1[0] * p1 + l2[0] * p2, l1[1] * p1 + l2[1] * p2, l1[2] * p1 + l2[2] * p2]);
}
const f4 = (n: number) => Number(n.toFixed(4));
function fmt(c: RGB, alpha = 1): string {
    const a = clamp(0, alpha, 1);
    if (c[0] < -0.002 || c[0] > 1.002 || c[1] < -0.002 || c[1] > 1.002 || c[2] < -0.002 || c[2] > 1.002) {
        return a >= 0.9999
            ? `color(srgb ${f4(c[0])} ${f4(c[1])} ${f4(c[2])})`
            : `color(srgb ${f4(c[0])} ${f4(c[1])} ${f4(c[2])} / ${f4(a)})`;
    }
    const r = Math.round(clamp(0, c[0], 1) * 255);
    const g = Math.round(clamp(0, c[1], 1) * 255);
    const b = Math.round(clamp(0, c[2], 1) * 255);
    return a >= 0.9999 ? `rgb(${r} ${g} ${b})` : `rgb(${r} ${g} ${b} / ${f4(a)})`;
}
function contrastPoleY(bg: RGB): number {
    return srgbToXyzY(bg) < 0.179 ? 1 : 0;
}
function contrastPoleColor(bg: RGB): RGB {
    return d65GraySrgb(contrastPoleY(bg));
}
function contrastInkColor(bg: RGB): RGB {
    const y = srgbToXyzY(bg);
    const pole = y < 0.179 ? 1 : 0;
    const outY = pole
        ? Math.min(1, Math.max(0.88, 4.6 * (y + 0.05) - 0.05))
        : Math.max(0, Math.min(0.015, (y + 0.05) / 4.6 - 0.05));
    return d65GraySrgb(outY);
}
function contrastMutedColor(bg: RGB): RGB {
    const y = srgbToXyzY(bg);
    const pole = y < 0.179 ? 1 : 0;
    const outY = pole
        ? Math.min(1, Math.max(0.48, 5.2 * (y + 0.05) - 0.05))
        : Math.max(0, Math.min(0.09, (y + 0.05) / 5.2 - 0.05));
    return d65GraySrgb(outY);
}
function contrastFaintColor(bg: RGB): RGB {
    const y = srgbToXyzY(bg);
    const pole = y < 0.179 ? 1 : 0;
    const outY = pole
        ? Math.min(1, Math.max(0.32, 4.6 * (y + 0.05) - 0.05))
        : Math.max(0, Math.min(0.16, (y + 0.05) / 4.6 - 0.05));
    return d65GraySrgb(outY);
}
function readableColorJs(fg: RGB, bg: RGB, ratio = 4.6): RGB {
    const r = srgbToLinear(fg[0]), g = srgbToLinear(fg[1]), b = srgbToLinear(fg[2]);
    const fx = 0.4124564 * r + 0.3575761 * g + 0.1804375 * b;
    const fy = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b;
    const fz = 0.0193339 * r + 0.1191920 * g + 0.9503041 * b;
    const bgY = srgbToXyzY(bg);
    const pole = bgY < 0.179 ? 1 : 0;
    const light = clamp(0, (ratio * (bgY + 0.05) - 0.05 - fy) / Math.max(0.000001, 1 - fy), 1);
    const dark = clamp(0, ((bgY + 0.05) / ratio - 0.05) / Math.max(0.000001, fy), 1);
    return xyzD65ToSrgb([
        pole * (fx + (0.95047 - fx) * light) + (1 - pole) * fx * dark,
        pole * (fy + (1 - fy) * light) + (1 - pole) * fy * dark,
        pole * (fz + (1.08883 - fz) * light) + (1 - pole) * fz * dark
    ]);
}
function accentInkFrom(seed: RGB, ref: RGB): RGB {
    const [, c, h] = srgbToOklch(seed);
    const [lRef] = srgbToOklch(ref);
    const hi = lRef > 0.6 ? 1 : 0;
    const lOut = lRef + 0.05 * (2 * hi - 1);
    return oklchToSrgb(lOut, Math.min(c, 0.24), h);
}
function accentSoftFrom(primary: RGB, surface: RGB): RGB {
    const [, c, h] = srgbToOklch(primary);
    const [lS] = srgbToOklch(surface);
    const hi = lS > 0.6 ? 1 : 0;
    const lOut = Math.min(0.97, Math.max(lS + 0.06 * hi, 0.9 * hi));
    const hDist = Math.abs(h - 105);
    const cScale = Math.max(clamp(0.25, (hDist - 25) / 15, 1), hi);
    return oklchToSrgb(lOut, Math.min(c, 0.06) * cScale, h);
}
function mobileRingColor(secondary: RGB, inkSeen: RGB, k: number): RGB {
    const [lSeen] = srgbToOklch(inkSeen);
    const yApprox = lSeen * lSeen * lSeen;
    const pole = yApprox < 0.179 ? 1 : 0;
    const ratio = 3.2 * k;
    const boundY = pole ? ratio * (yApprox + 0.05) - 0.05 : (yApprox + 0.05) / ratio - 0.05;
    const boundL = clamp(0, Math.pow(Math.max(0, boundY), 0.3333) + (2 * pole - 1) * 0.04, 1);
    const [lSec, cSec, hSec] = srgbToOklch(secondary);
    const outL = pole ? Math.max(lSec, boundL) : Math.min(lSec, boundL);
    return oklchToSrgb(outL, cSec, hSec);
}
const BACKDROP_LIGHT: Record<string, [
    string,
    string
]> = {
    galaxy: ["#2a2d32", "#87859c"],
    rain: ["#252928", "#dae1e8"],
    droplets: ["#2a3d3d", "#e7f2f8"],
    snow: ["#8891a0", "#f5ede8"],
    "fm-code": ["#4e637a", "#d3d9d9"],
    "fm-focus": ["#566869", "#faefe2"],
    "fm-meditate": ["#44524c", "#fce1c6"],
    "fm-moonlight": ["#292e4d", "#cfa7bd"],
    "fm-rings": ["#3f464d", "#d4dbe1"],
    "fm-study": ["#8b7b5e", "#faeddd"],
    "fm-work": ["#543b1e", "#efddc2"],
    "fm-workout": ["#2c3b3d", "#f6dbb5"],
};
const BACKDROP_DARK: Record<string, [
    string,
    string
]> = {
    galaxy: ["#05060b", "#333755"],
    rain: ["#0c0c0d", "#5c738e"],
    droplets: ["#0a1216", "#6785af"],
    snow: ["#212d48", "#84a3ce"],
    "fm-code": ["#0e131f", "#626776"],
    "fm-focus": ["#0d2531", "#858eac"],
    "fm-meditate": ["#0a1018", "#ae9084"],
    "fm-moonlight": ["#01030c", "#9e9fa5"],
    "fm-rings": ["#04070c", "#9a9b9e"],
    "fm-study": ["#090a10", "#c48f5d"],
    "fm-work": ["#0e0a09", "#455e85"],
    "fm-workout": ["#091527", "#dd9674"],
};
function backdropWorstColor(wall: string, dark: boolean, wallTone: WallTone | undefined, board: RGB): RGB {
    if (wall === "custom") {
        if (wallTone === "light")
            return parseHex(dark ? "#f7f9fc" : "#bdbfd7");
        if (wallTone === "dark")
            return parseHex(dark ? "#2c386a" : "#010309");
        return dark ? WHITE : BLACK;
    }
    const pair = (dark ? BACKDROP_DARK : BACKDROP_LIGHT)[wall];
    if (pair)
        return parseHex(dark ? pair[1] : pair[0]);
    return board;
}
interface Bands {
    frameL: number;
    frameC: number;
    boardL: number;
    boardC: number;
    cardL: number;
    cardC: number;
    accentLo: number;
    accentHi: number;
    accentC: number;
    softL: number;
    softC: number;
    raise: number;
    raise2: number;
    cardRaise: number;
    wellGap: number;
    hover: number;
    hover2: number;
    surface2: number;
    hair: number;
    edge: number;
    line: number;
    danger: RGB;
    boardLiteral?: RGB;
    cardLiteral?: RGB;
    chromeLiteral?: RGB;
    bubbleLiteral?: RGB;
    bubble2Literal?: RGB;
}
function bandsFor(material: string | null | undefined, dark: boolean): Bands {
    const b: Bands = dark
        ? {
            frameL: 0.285, frameC: 0.012,
            boardL: 0.19, boardC: 0.004,
            cardL: 0.245, cardC: 0.006,
            accentLo: 0.64, accentHi: 0.74, accentC: 0.16,
            softL: 0.29, softC: 0.025,
            raise: 0.04, raise2: 0.025, cardRaise: 0.03, wellGap: 0.04,
            hover: 0.035, hover2: 0.06, surface2: 0.045, hair: 0.07, edge: 0.12, line: 0.10,
            danger: DANGER_DARK,
        }
        : {
            frameL: 0.885, frameC: 0.055,
            boardL: 0.928, boardC: 0.016,
            cardL: 0.995, cardC: 0.004,
            accentLo: 0.44, accentHi: 0.62, accentC: 0.24,
            softL: 0.93, softC: 0.07,
            raise: 0.09, raise2: 0.04, cardRaise: 0.05, wellGap: -0.11,
            hover: 0.05, hover2: 0.085, surface2: 0.055, hair: 0.11, edge: 0.21, line: 0.14,
            danger: DANGER_LIGHT,
        };
    switch (material) {
        case "vivid":
            b.accentC = 0.3;
            b.frameC = 0.085;
            break;
        case "glass":
            if (dark) {
                b.frameL = 0.30;
                b.frameC = 0.035;
                b.boardL = 0.155;
                b.boardC = 0.028;
                b.cardL = 0.245;
                b.cardC = 0.03;
                b.wellGap = 0.06;
            }
            else {
                b.frameL = 0.90;
                b.frameC = 0.03;
                b.boardL = 0.945;
                b.boardC = 0.022;
                b.cardL = 0.995;
                b.cardC = 0.006;
            }
            break;
        case "nocturne":
            if (dark) {
                b.frameL = 0.285;
                b.frameC = 0.038;
                b.boardL = 0.145;
                b.boardC = 0.03;
                b.cardL = 0.225;
                b.cardC = 0.034;
                b.wellGap = 0.058;
            }
            else {
                b.frameL = 0.895;
                b.frameC = 0.03;
                b.boardL = 0.935;
                b.boardC = 0.022;
                b.cardL = 0.99;
                b.cardC = 0.008;
            }
            break;
        case "terminal":
            if (dark) {
                b.frameL = 0.215;
                b.frameC = 0.022;
                b.boardL = 0.115;
                b.boardC = 0.016;
                b.cardL = 0.165;
                b.cardC = 0.02;
                b.hair = 0.14;
                b.edge = 0.26;
                b.wellGap = 0.05;
                b.bubbleLiteral = parseHex("#1a201b");
                b.bubble2Literal = parseHex("#16241a");
            }
            else {
                b.frameL = 0.90;
                b.frameC = 0.012;
                b.boardL = 0.955;
                b.boardC = 0.008;
                b.cardL = 0.995;
                b.cardC = 0.004;
                b.hair = 0.16;
                b.edge = 0.30;
                b.bubbleLiteral = parseHex("#eef0ea");
                b.bubble2Literal = parseHex("#e2ece0");
            }
            break;
        case "carbon":
            if (dark) {
                b.frameL = 0.232;
                b.frameC = 0.008;
                b.boardL = 0.128;
                b.boardC = 0.006;
                b.cardL = 0.182;
                b.cardC = 0.007;
                b.wellGap = 0.062;
                b.bubbleLiteral = parseHex("#201f1d");
                b.bubble2Literal = parseHex("#33241c");
            }
            else {
                b.frameL = 0.878;
                b.frameC = 0.008;
                b.boardL = 0.918;
                b.boardC = 0.006;
                b.cardL = 0.980;
                b.cardC = 0.004;
                b.bubbleLiteral = parseHex("#efece6");
                b.bubble2Literal = parseHex("#f6e6da");
            }
            break;
        case "sticker":
            if (dark) {
                b.boardLiteral = parseHex("#14110d");
                b.cardLiteral = parseHex("#201c16");
                b.chromeLiteral = parseHex("#1a1611");
                b.wellGap = 0.08;
                b.bubbleLiteral = parseHex("#292420");
                b.bubble2Literal = parseHex("#3b2029");
            }
            else {
                b.boardLiteral = parseHex("#f4efe8");
                b.cardLiteral = parseHex("#fffdfa");
                b.chromeLiteral = parseHex("#faf5ee");
                b.wellGap = -0.145;
                b.bubbleLiteral = parseHex("#f3ece2");
                b.bubble2Literal = parseHex("#ffdfe6");
            }
            break;
        case "doodle":
            if (dark) {
                b.boardLiteral = parseHex("#1a1e1b");
                b.cardLiteral = parseHex("#232825");
                b.chromeLiteral = parseHex("#1e2320");
                b.wellGap = 0.08;
                b.bubbleLiteral = parseHex("#262b28");
                b.bubble2Literal = parseHex("#2a3040");
            }
            else {
                b.boardLiteral = parseHex("#efe9dc");
                b.cardLiteral = parseHex("#fdfbf4");
                b.chromeLiteral = parseHex("#e8e1cf");
                b.wellGap = -0.145;
                b.bubbleLiteral = parseHex("#f1ebdd");
                b.bubble2Literal = parseHex("#e3e7f3");
            }
            break;
        case "notebook":
            if (dark) {
                b.boardLiteral = parseHex("#16130f");
                b.cardLiteral = parseHex("#221e1a");
                b.chromeLiteral = parseHex("#1b1814");
                b.wellGap = 0.075;
                b.bubbleLiteral = parseHex("#2a2621");
                b.bubble2Literal = parseHex("#232a38");
            }
            else {
                b.boardLiteral = parseHex("#dcd3c4");
                b.cardLiteral = parseHex("#fbf8f1");
                b.chromeLiteral = parseHex("#efe8d9");
                b.wellGap = -0.12;
                b.bubbleLiteral = parseHex("#f2ede1");
                b.bubble2Literal = parseHex("#e3eaf6");
            }
            break;
    }
    return b;
}
export interface ResolvedAppearance {
    hero: RGB;
    primary: RGB;
    secondary: RGB;
    buttonSolid: RGB;
    board: RGB;
    card: RGB;
    chrome: RGB;
    control: RGB;
    navbarTint: RGB;
    mtTint: RGB;
    dark: boolean;
    glassAlpha: number;
    reducedTransparency: boolean;
    bubbleNamed?: RGB;
    bubble2Named?: RGB;
    vars: Record<string, string>;
}
function bandColor(heroLch: Oklch, l: number, cCap: number, white?: {
    l: number;
    c: number;
}): RGB {
    if (white && l > 0.5)
        return oklchToSrgb(white.l, Math.min(heroLch[1], white.c), heroLch[2]);
    return oklchToSrgb(l, Math.min(heroLch[1], cCap), heroLch[2]);
}
function isReducedTransparency(): boolean {
    return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
}
function isContrastMore(): boolean {
    return typeof window !== "undefined" && window.matchMedia("(prefers-contrast: more)").matches;
}
const appearanceCache = new Map<string, ResolvedAppearance>();
const MAX_CACHE = 48;
function rolesKey(r: SpaceRoles): string {
    return `${r.board ?? ""}|${r.card ?? ""}|${r.bar ?? ""}|${r.control ?? ""}|${r.control2 ?? ""}|${r.button ?? ""}|${r.bubble ?? ""}|${r.bubble2 ?? ""}|${r.text ?? ""}|${r.text2 ?? ""}`;
}
function appearanceKey(face: ThemeFace, dark: boolean, wall: string, wallTone: WallTone | undefined, reduced: boolean, contrast: boolean): string {
    return `${dark ? 1 : 0}|${face.material ?? ""}|${face.themeId}|${face.hero ?? ""}|${face.hero2 ?? ""}|${face.opacity}|${wall}|${wallTone ?? ""}|${reduced ? 1 : 0}|${contrast ? 1 : 0}|${rolesKey(face.roles)}`;
}
export function resolveAppearanceColors(face: ThemeFace, mode: string, wall: string, wallTone?: WallTone, reduced = isReducedTransparency(), contrast = isContrastMore()): ResolvedAppearance {
    const dark = mode === "dark";
    const key = appearanceKey(face, dark, wall, wallTone, reduced, contrast);
    const hit = appearanceCache.get(key);
    if (hit)
        return hit;
    const b = bandsFor(face.material, dark);
    if (contrast) {
        b.hair = Math.max(b.hair, 0.26);
        b.edge = Math.max(b.edge, 0.44);
    }
    const palette = THEME_PRESETS[face.themeId];
    const recolor = !!(palette && (face.hero ?? "#6d3ee0") === palette.hero && face.hero2 === palette.hero2);
    const hero = parseHex(face.hero ?? "#6d3ee0");
    const heroLch = srgbToOklch(hero);
    const hero2 = face.hero2 ? parseHex(face.hero2) : oklchToSrgb(heroLch[0], heroLch[1], heroLch[2] + 60);
    const hero2Lch = srgbToOklch(hero2);
    const customHero = !!(face.hero && face.hero !== palette?.hero);
    const customHero2 = !!(face.hero2 && face.hero2 !== palette?.hero2);
    const primary = customHero
        ? hero
        : oklchToSrgb(clamp(b.accentLo, heroLch[0], b.accentHi), Math.min(heroLch[1], b.accentC), heroLch[2]);
    const primaryLch = srgbToOklch(primary);
    const onPrimary = contrastPoleColor(primary);
    const primarySoft = oklchToSrgb(b.softL, Math.min(primaryLch[1], b.softC), primaryLch[2]);
    const onPrimarySoft = contrastInkColor(primarySoft);
    const secondary = customHero2
        ? hero2
        : oklchToSrgb(clamp(b.accentLo, hero2Lch[0], b.accentHi), Math.min(hero2Lch[1], b.accentC - 0.06), hero2Lch[2]);
    const secondaryLch = srgbToOklch(secondary);
    const onSecondary = contrastPoleColor(secondary);
    const secondarySoft = oklchToSrgb(b.softL, Math.min(secondaryLch[1], b.softC), secondaryLch[2]);
    const buttonSource = face.roles.button ? parseHex(face.roles.button) : primary;
    const [btnL, btnC, btnH] = srgbToOklch(buttonSource);
    const clampedBtnL = clamp(0.45, btnL, 0.85);
    const btnHi = btnL > 0.58 ? 1 : 0;
    const btnMid = (1 - btnHi) * Math.min(clampedBtnL, 0.5) + btnHi * Math.max(clampedBtnL, 0.7);
    const greyMix = clamp(0, (0.06 - btnC) / 0.03, 1);
    const btnTargetL = 0.25 + 0.67 * (dark ? 1 : 0);
    const buttonSolid = oklchToSrgb(btnMid + (btnTargetL - btnMid) * greyMix, btnC, btnH);
    const onButton = contrastPoleColor(buttonSolid);
    const buttonHover = mixSrgb(buttonSolid, 0.92, BLACK);
    const onButtonHover = contrastPoleColor(buttonHover);
    let board = b.boardLiteral ?? bandColor(heroLch, b.boardL, b.boardC);
    let card = b.cardLiteral ?? bandColor(heroLch, b.cardL, b.cardC);
    let chrome = b.chromeLiteral ?? bandColor(heroLch, b.frameL, b.frameC);
    if (recolor) {
        board = bandColor(heroLch, b.boardL, b.boardC, palette.white ? { l: 1, c: 0 } : undefined);
        card = bandColor(heroLch, b.cardL, b.cardC, palette.white ? { l: 1, c: 0 } : undefined);
        chrome = bandColor(heroLch, b.frameL, b.frameC, palette.white ? { l: 0.955, c: 0.03 } : undefined);
    }
    if (face.roles.board)
        board = parseHex(face.roles.board);
    if (face.roles.card)
        card = parseHex(face.roles.card);
    if (face.roles.bar)
        chrome = parseHex(face.roles.bar);
    const alpha = face.opacity / 100;
    const readableAlpha = reduced ? 1 : 0;
    const glassAlpha = Math.max(readableAlpha, 0.10 + 0.05 * (dark ? 1 : 0), alpha);
    const surfaceAlpha = glassAlpha;
    const fieldAlpha = (0.34 + 0.26 * (1 - glassAlpha)) * (dark ? 0 : 1) + 0.07 * (dark ? 1 : 0);
    const disabledFillShare = dark ? 0.05 : 0.06;
    const disabledInkShare = dark ? 0.40 : 0.38;
    const backdropWorst = backdropWorstColor(wall, dark, wallTone, board);
    const chromeLch = srgbToOklch(chrome);
    const wellInk = oklchToSrgb(chromeLch[0] + b.wellGap * (1 / Math.max(0.4, surfaceAlpha) - 1), chromeLch[1], chromeLch[2]);
    const cardClip = clampRgb(card);
    const wellClip = clampRgb(wellInk);
    const cardSeen = mixSrgb(cardClip, surfaceAlpha, backdropWorst);
    const frameSeen = mixSrgb(wellClip, surfaceAlpha, backdropWorst);
    const cardInk = face.roles.text ? parseHex(face.roles.text) : contrastInkColor(cardSeen);
    const cardText = face.roles.text ? readableColorJs(cardInk, cardSeen, 4.6) : cardInk;
    const frameInk = contrastInkColor(frameSeen);
    const cardSolidInk = contrastInkColor(cardClip);
    const accent = customHero ? readableColorJs(hero, cardSeen, 4.6) : primary;
    const onAccent = contrastPoleColor(accent);
    const avatar = oklchToSrgb(Math.min(primaryLch[0], 0.5), Math.min(primaryLch[1], 0.16), primaryLch[2]);
    const onAvatar = contrastPoleColor(avatar);
    const onDanger = contrastPoleColor(b.danger);
    const cardLch = srgbToOklch(card);
    const cardRaised = oklchToSrgb(cardLch[0] + clamp(-0.03, (0.5 - cardLch[0]) * 1000, b.cardRaise), cardLch[1], cardLch[2]);
    const control = face.roles.control
        ? parseHex(face.roles.control)
        : oklchToSrgb(Math.min(chromeLch[0] + b.raise, 0.995), chromeLch[1] * 0.55, chromeLch[2]);
    const controlLch = srgbToOklch(control);
    const controlInk = contrastInkColor(control);
    const frameRaised2 = oklchToSrgb(Math.min(controlLch[0] + b.raise2, 0.995), controlLch[1], controlLch[2]);
    const frameRecess = oklchToSrgb(chromeLch[0] - 0.035, chromeLch[1] * 0.7, chromeLch[2]);
    const control2Card = face.roles.control2 ? parseHex(face.roles.control2) : mixSrgb(WHITE, fieldAlpha, card);
    const control2Frame = face.roles.control2 ? parseHex(face.roles.control2) : mixSrgb(WHITE, fieldAlpha, chrome);
    let bubbleNamed: RGB | undefined = b.bubbleLiteral;
    let bubble2Named: RGB | undefined = b.bubble2Literal;
    if (recolor) {
        bubbleNamed = mixSrgb(primary, 0.06, card);
        bubble2Named = mixSrgb(palette.white ? primary : secondary, 0.14, card);
    }
    if (face.roles.bubble)
        bubbleNamed = parseHex(face.roles.bubble);
    if (face.roles.bubble2)
        bubble2Named = parseHex(face.roles.bubble2);
    const bubbleSurface = bubbleNamed ?? mixSrgb(cardText, b.surface2, cardSeen);
    const bubble2Surface = bubble2Named ?? mixSrgb(secondary, 0.15, cardSeen);
    const bubbleInk = contrastInkColor(bubbleSurface);
    const bubble2Ink = contrastInkColor(bubble2Surface);
    const mutedCard = face.roles.text2 ? readableColorJs(parseHex(face.roles.text2), cardSeen, 4.6) : contrastMutedColor(cardSeen);
    const faintCard = contrastFaintColor(cardSeen);
    const cardMutedRole = face.roles.text2 ? readableColorJs(parseHex(face.roles.text2), cardSeen, 4.6) : contrastMutedColor(card);
    const accentInkCard = accentInkFrom(primary, mutedCard);
    const solidMuted = contrastMutedColor(cardClip);
    const solidFaint = contrastFaintColor(cardClip);
    const solidFrameClip = clampRgb(chrome);
    const solidFrameInk = contrastInkColor(solidFrameClip);
    const ctlMuted = contrastMutedColor(control);
    const ctlFaint = contrastFaintColor(control);
    const ctlDisabledBg = mixSrgb(control, 0.92, controlInk);
    const ctlDisabledInk = contrastMutedColor(ctlDisabledBg);
    const ctlAccentInk = accentInkFrom(primary, ctlMuted);
    const fldCardInk = contrastInkColor(control2Card);
    const fldCardMuted = contrastMutedColor(control2Card);
    const fldCardFaint = contrastFaintColor(control2Card);
    const fldCardDisBg = mixSrgb(control2Card, 0.92, fldCardInk);
    const fldCardDisInk = contrastMutedColor(fldCardDisBg);
    const fldCardAccentInk = accentInkFrom(primary, fldCardMuted);
    const fldFrameInk = contrastInkColor(control2Frame);
    const fldFrameMuted = contrastMutedColor(control2Frame);
    const fldFrameFaint = contrastFaintColor(control2Frame);
    const fldFrameDisBg = mixSrgb(control2Frame, 0.92, fldFrameInk);
    const fldFrameDisInk = contrastMutedColor(fldFrameDisBg);
    const fldFrameAccentInk = accentInkFrom(primary, fldFrameMuted);
    const frmMuted = contrastMutedColor(chrome);
    const frmFaint = contrastFaintColor(chrome);
    const frmAccentInk = accentInkFrom(primary, frmMuted);
    const fsnMuted = contrastMutedColor(frameSeen);
    const fsnFaint = contrastFaintColor(frameSeen);
    const fsnAccentInk = accentInkFrom(primary, fsnMuted);
    const navDepth = dark ? 0.075 : face.material === "notebook" ? 0.18 : 0.1;
    const navSurface = oklchToSrgb(clamp(0.08, chromeLch[0] + (dark ? 1 : -1) * navDepth, 0.96), chromeLch[1], chromeLch[2]);
    const navbarTint = clampRgb(navSurface);
    const navBack0 = wall === "none" ? board : backdropWorst;
    const navSeen0 = mixSrgb(navbarTint, surfaceAlpha, navBack0);
    const navText0 = contrastInkColor(navSeen0);
    const navMuted0 = contrastMutedColor(navSeen0);
    const navFaint0 = contrastFaintColor(navSeen0);
    const navAccentInk0 = accentInkFrom(primary, navMuted0);
    const mtTint = clampRgb(chrome);
    const mtSeen0 = mixSrgb(mtTint, surfaceAlpha, navBack0);
    const mtText0 = contrastInkColor(mtSeen0);
    const mtMuted0 = contrastMutedColor(mtSeen0);
    const mtFaint0 = contrastFaintColor(mtSeen0);
    const mtAccentInk0 = accentInkFrom(primary, mtMuted0);
    const mtRing0 = mobileRingColor(secondary, mtSeen0, 1);
    const mtOnRing0 = contrastPoleColor(mtRing0);
    const pLab = srgbToOklab(primary);
    const sLab = srgbToOklab(secondary);
    const aLab = srgbToOklab(accent);
    const secDistinct = Math.hypot(pLab[0] - sLab[0], pLab[1] - sLab[1], pLab[2] - sLab[2]) >= 0.08;
    const accDistinct = Math.hypot(pLab[0] - aLab[0], pLab[1] - aLab[1], pLab[2] - aLab[2]) >= 0.08;
    const grad2 = secDistinct ? fmt(secondary) : fmt(oklchToSrgb(primaryLch[0], Math.max(primaryLch[1], 0.06), primaryLch[2] + 35));
    const grad3 = accDistinct ? fmt(accent) : fmt(oklchToSrgb(primaryLch[0], Math.max(primaryLch[1], 0.06), primaryLch[2] - 35));
    const cardLine = face.material === "ruled" ? fmt(primary, 0.45) : fmt(cardText, b.line);
    const vars: Record<string, string> = {
        "--ws-hero": fmt(hero),
        "--ws-hero-2": fmt(hero2),
        "--ws-primary": fmt(primary),
        "--ws-on-primary": fmt(onPrimary),
        "--ws-primary-soft": fmt(primarySoft),
        "--ws-on-primary-soft": fmt(onPrimarySoft),
        "--ws-secondary": fmt(secondary),
        "--ws-on-secondary": fmt(onSecondary),
        "--ws-secondary-soft": fmt(secondarySoft),
        "--ws-button-source": fmt(buttonSource),
        "--ws-button-solid": fmt(buttonSolid),
        "--ws-button": fmt(buttonSolid),
        "--ws-on-button": fmt(onButton),
        "--ws-button-hover": fmt(buttonHover),
        "--ws-on-button-hover": fmt(onButtonHover),
        "--ws-accent-fill": fmt(buttonSolid),
        "--ws-on-accent-fill": fmt(onButton),
        "--ws-board": fmt(board),
        "--ws-chrome": fmt(chrome),
        "--ws-card": fmt(card),
        "--ws-card-raised": fmt(cardRaised),
        "--ws-control": fmt(control),
        "--ws-control-ink": fmt(controlInk),
        "--ws-frame-raised-2": fmt(frameRaised2),
        "--ws-frame-recess": fmt(frameRecess),
        "--ws-control-2": fmt(control2Card),
        "--ws-well-ink": fmt(wellInk),
        "--ws-well": fmt(wellInk, surfaceAlpha),
        "--ws-fill": fmt(card, surfaceAlpha),
        "--ws-backdrop-worst": fmt(backdropWorst),
        "--ws-card-seen": fmt(cardSeen),
        "--ws-frame-seen": fmt(frameSeen),
        "--ws-card-ink": fmt(cardInk),
        "--ws-card-text": fmt(cardText),
        "--ws-frame-ink": fmt(frameInk),
        "--ws-card-solid-ink": fmt(cardSolidInk),
        "--ws-accent": fmt(accent),
        "--ws-on-accent": fmt(onAccent),
        "--ws-avatar": fmt(avatar),
        "--ws-on-avatar": fmt(onAvatar),
        "--ws-accent-soft": fmt(primary, 0.14),
        "--ws-on-danger": fmt(onDanger),
        "--ws-card-muted": fmt(cardMutedRole),
        "--ws-card-line": cardLine,
        "--ws-muted": fmt(mutedCard),
        "--ws-faint": fmt(faintCard),
        "--ws-disabled-bg": fmt(cardText, disabledFillShare),
        "--ws-disabled-ink": fmt(cardText, disabledInkShare),
        "--ws-hover": fmt(cardText, b.hover),
        "--ws-hover-2": fmt(cardText, b.hover2),
        "--ws-surface-2": fmt(cardText, b.surface2),
        "--ws-hair": fmt(cardText, b.hair),
        "--ws-edge": fmt(cardText, b.edge),
        "--ws-accent-ink": fmt(accentInkCard),
        "--ws-crd-muted": fmt(mutedCard),
        "--ws-crd-faint": fmt(faintCard),
        "--ws-crd-dis-bg": fmt(cardText, disabledFillShare),
        "--ws-crd-dis-ink": fmt(cardText, disabledInkShare),
        "--ws-crd-hover": fmt(cardText, b.hover),
        "--ws-crd-hover-2": fmt(cardText, b.hover2),
        "--ws-crd-surface-2": fmt(cardText, b.surface2),
        "--ws-crd-hair": fmt(cardText, b.hair),
        "--ws-crd-edge": fmt(cardText, b.edge),
        "--ws-crd-accent-ink": fmt(accentInkCard),
        "--ws-crd-ctrl2": fmt(control2Card),
        "--ws-solid-card-seen": fmt(cardClip),
        "--ws-solid-frame-seen": fmt(solidFrameClip),
        "--ws-solid-card-ink": fmt(cardSolidInk),
        "--ws-solid-frame-ink": fmt(solidFrameInk),
        "--ws-solid-muted": fmt(solidMuted),
        "--ws-solid-faint": fmt(solidFaint),
        "--ws-solid-hair": fmt(cardSolidInk, b.hair),
        "--ws-solid-edge": fmt(cardSolidInk, b.edge),
        ...(bubbleNamed ? { "--ws-bubble-named": fmt(bubbleNamed) } : {}),
        ...(bubble2Named ? { "--ws-bubble-2-named": fmt(bubble2Named) } : {}),
        "--ws-bubble-surface": fmt(bubbleSurface),
        "--ws-bubble-2-surface": fmt(bubble2Surface),
        "--ws-bubble": bubbleNamed ? fmt(bubbleNamed) : fmt(cardText, b.surface2),
        "--ws-bubble-2": bubble2Named ? fmt(bubble2Named) : fmt(secondary, 0.15),
        "--ws-bubble-2-line": bubble2Named ? fmt(bubble2Named) : fmt(secondary, 0.28),
        "--ws-bubble-ink": fmt(bubbleInk),
        "--ws-bubble-2-ink": fmt(bubble2Ink),
        "--ws-ctl-muted": fmt(ctlMuted),
        "--ws-ctl-faint": fmt(ctlFaint),
        "--ws-ctl-disabled-bg": fmt(ctlDisabledBg),
        "--ws-ctl-disabled-ink": fmt(ctlDisabledInk),
        "--ws-ctl-hover": fmt(controlInk, b.hover),
        "--ws-ctl-hover-2": fmt(controlInk, b.hover2),
        "--ws-ctl-surface-2": fmt(controlInk, b.surface2),
        "--ws-ctl-hair": fmt(controlInk, b.hair),
        "--ws-ctl-edge": fmt(controlInk, b.edge),
        "--ws-ctl-accent-ink": fmt(ctlAccentInk),
        "--ws-control-2-ink": fmt(fldCardInk),
        "--ws-fld-muted": fmt(fldCardMuted),
        "--ws-fld-faint": fmt(fldCardFaint),
        "--ws-fld-disabled-bg": fmt(fldCardDisBg),
        "--ws-fld-disabled-ink": fmt(fldCardDisInk),
        "--ws-fld-hover": fmt(fldCardInk, b.hover),
        "--ws-fld-hover-2": fmt(fldCardInk, b.hover2),
        "--ws-fld-surface-2": fmt(fldCardInk, b.surface2),
        "--ws-fld-hair": fmt(fldCardInk, b.hair),
        "--ws-fld-edge": fmt(fldCardInk, b.edge),
        "--ws-fld-accent-ink": fmt(fldCardAccentInk),
        "--ws-frm-ctrl2": fmt(control2Frame),
        "--ws-ffld-ink": fmt(fldFrameInk),
        "--ws-ffld-muted": fmt(fldFrameMuted),
        "--ws-ffld-faint": fmt(fldFrameFaint),
        "--ws-ffld-disabled-bg": fmt(fldFrameDisBg),
        "--ws-ffld-disabled-ink": fmt(fldFrameDisInk),
        "--ws-ffld-hover": fmt(fldFrameInk, b.hover),
        "--ws-ffld-hover-2": fmt(fldFrameInk, b.hover2),
        "--ws-ffld-surface-2": fmt(fldFrameInk, b.surface2),
        "--ws-ffld-hair": fmt(fldFrameInk, b.hair),
        "--ws-ffld-edge": fmt(fldFrameInk, b.edge),
        "--ws-ffld-accent-ink": fmt(fldFrameAccentInk),
        "--ws-frm-muted": fmt(frmMuted),
        "--ws-frm-faint": fmt(frmFaint),
        "--ws-frm-dis-bg": fmt(frameInk, disabledFillShare),
        "--ws-frm-dis-ink": fmt(frameInk, disabledInkShare),
        "--ws-frm-hover": fmt(frameInk, b.hover),
        "--ws-frm-hover-2": fmt(frameInk, b.hover2),
        "--ws-frm-surface-2": fmt(frameInk, b.surface2),
        "--ws-frm-hair": fmt(frameInk, b.hair),
        "--ws-frm-edge": fmt(frameInk, b.edge),
        "--ws-frm-accent-ink": fmt(frmAccentInk),
        "--ws-fsn-muted": fmt(fsnMuted),
        "--ws-fsn-faint": fmt(fsnFaint),
        "--ws-fsn-accent-ink": fmt(fsnAccentInk),
        "--ws-navbar-surface": fmt(navSurface),
        "--ws-navbar-tint": fmt(navbarTint),
        "--ws-nav-back-0": fmt(navBack0),
        "--ws-nav-fill-0": fmt(navbarTint, surfaceAlpha),
        "--ws-nav-seen-0": fmt(navSeen0),
        "--ws-nav-text-0": fmt(navText0),
        "--ws-nav-muted-0": fmt(navMuted0),
        "--ws-nav-faint-0": fmt(navFaint0),
        "--ws-nav-accent-0": fmt(navAccentInk0),
        "--ws-nav-hover-0": fmt(navText0, b.hover),
        "--ws-nav-hover2-0": fmt(navText0, b.hover2),
        "--ws-nav-hair-0": fmt(navText0, b.hair),
        "--ws-nav-edge-0": fmt(navText0, b.edge),
        "--mt-tint": fmt(mtTint),
        "--mt-seen-0": fmt(mtSeen0),
        "--mt-text-0": fmt(mtText0),
        "--mt-muted-0": fmt(mtMuted0),
        "--mt-faint-0": fmt(mtFaint0),
        "--mt-accent-0": fmt(mtAccentInk0),
        "--mt-hover-0": fmt(mtText0, b.hover),
        "--mt-hover2-0": fmt(mtText0, b.hover2),
        "--mt-hair-0": fmt(mtText0, b.hair),
        "--mt-edge-0": fmt(mtText0, b.edge),
        "--mt-ring-0": fmt(mtRing0),
        "--mt-on-ring-0": fmt(mtOnRing0),
        "--ws-wall-ink": fmt(cardText, 0.17),
        "--ws-ghost-line": fmt(dark ? accent : primary, dark ? 0.42 : 0.38),
        "--ws-ghost-new-bg": fmt(dark ? accent : primary, dark ? 0.22 : 0.18),
        ...(dark ? {} : { "--ws-ghost-new-ink": fmt(mixSrgb(primary, 0.55, BLACK)) }),
        "--ws-chip-bg": fmt(dark ? accent : primary, dark ? 0.16 : 0.13),
        "--ws-chip-line": fmt(dark ? accent : primary, dark ? 0.50 : 0.42),
        "--ws-drag-edge": fmt(mixSrgb(cardSolidInk, 0.85, card)),
        "--ws-badge-fill": fmt(oklchToSrgb(dark ? Math.min(primaryLch[0], 0.5) : Math.max(primaryLch[0], 0.58), primaryLch[1], primaryLch[2])),
        "--ws-btn-shadow": fmt(buttonSolid, 0.28),
        "--ws-btn-ring": fmt(mixSrgb(accentInkCard, 0.7, buttonSolid)),
        "--ws-glass-ring-calc": fmt(cardText, 0.55),
        "--ws-tabhover-glass": fmt(control, 0.55),
        "--ws-wall-grad-p5": fmt(primary, 0.05),
        "--ws-wall-grad-p4": fmt(primary, 0.04),
        "--ws-wall-grad-p3": fmt(primary, 0.03),
        "--ws-wall-grad-b13": fmt(board, 0.13),
        "--ws-wall-grad-b16": fmt(board, 0.16),
        "--ws-wall-grad-b10": fmt(board, 0.10),
        "--itsha-grad-secondary": secDistinct ? "var(--ws-secondary)" : "initial",
        "--itsha-grad-accent": accDistinct ? "var(--ws-accent)" : "initial",
        "--itsha-grad-2": grad2,
        "--itsha-grad-3": grad3,
        "--ws-ctrl-fline": dark ? fmt(WHITE, 0.16) : fmt(cardText, 0.14),
        "--ws-ctrl-nline": dark ? fmt(WHITE, 0.20) : fmt(cardText, 0.16),
        "--ws-ctrl-dis-bg": dark ? fmt(WHITE, 0.05) : fmt(cardText, 0.06),
        "--ws-ctrl-dis-ink": fmt(cardText, disabledInkShare),
        "--ws-frm-ctrl-fline": dark ? fmt(WHITE, 0.16) : fmt(frameInk, 0.14),
        "--ws-frm-ctrl-nline": dark ? fmt(WHITE, 0.20) : fmt(frameInk, 0.16),
        "--ws-frm-ctrl-dis-bg": dark ? fmt(WHITE, 0.05) : fmt(frameInk, 0.06),
        "--ws-frm-ctrl-dis-ink": fmt(frameInk, disabledInkShare),
        "--ws-ctl-ctrl-fline": dark ? fmt(WHITE, 0.16) : fmt(controlInk, 0.14),
        "--ws-ctl-ctrl-nline": dark ? fmt(WHITE, 0.20) : fmt(controlInk, 0.16),
        "--ws-ctl-ctrl-dis-bg": dark ? fmt(WHITE, 0.05) : fmt(controlInk, 0.06),
        "--ws-ctl-ctrl-dis-ink": fmt(controlInk, disabledInkShare),
        "--ws-fld-ctrl-fline": dark ? fmt(WHITE, 0.16) : fmt(fldCardInk, 0.14),
        "--ws-fld-ctrl-nline": dark ? fmt(WHITE, 0.20) : fmt(fldCardInk, 0.16),
        "--ws-fld-ctrl-dis-bg": dark ? fmt(WHITE, 0.05) : fmt(fldCardInk, 0.06),
        "--ws-fld-ctrl-dis-ink": fmt(fldCardInk, disabledInkShare),
        "--ws-ffld-ctrl-fline": dark ? fmt(WHITE, 0.16) : fmt(fldFrameInk, 0.14),
        "--ws-ffld-ctrl-nline": dark ? fmt(WHITE, 0.20) : fmt(fldFrameInk, 0.16),
        "--ws-ffld-ctrl-dis-bg": dark ? fmt(WHITE, 0.05) : fmt(fldFrameInk, 0.06),
        "--ws-ffld-ctrl-dis-ink": fmt(fldFrameInk, disabledInkShare),
    };
    const result: ResolvedAppearance = {
        hero, primary, secondary, buttonSolid, board, card, chrome, control, navbarTint, mtTint,
        dark, glassAlpha, reducedTransparency: reduced, bubbleNamed, bubble2Named, vars,
    };
    if (appearanceCache.size >= MAX_CACHE) {
        const oldest = appearanceCache.keys().next().value;
        if (oldest !== undefined)
            appearanceCache.delete(oldest);
    }
    appearanceCache.set(key, result);
    return result;
}
function parseRgbGray(s: string): RGB {
    const m = /^rgb\((\d+)\s+(\d+)\s+(\d+)\)$/.exec(s);
    if (!m)
        return [0.5, 0.5, 0.5];
    return [Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255];
}
interface GlassLevel {
    s: RGB;
    cink: RGB;
    ink: RGB;
    muted: RGB;
    faint: RGB;
    accent: RGB;
    accentSoft: RGB;
    group: string;
    g85: string;
    g14: string;
    g16: string;
    raised: string;
    hover: string;
    hover2: string;
    hair: string;
    edge: string;
    fline: string;
    fedge: string;
    cfl: string;
    cnl: string;
    cdb: string;
    cdi: string;
}
function solveLevel(s: RGB, k: number, hero: RGB, primary: RGB, wash: number, hover: number, hair: number, edge: number, fieldLineShare: number, dark: boolean): GlassLevel {
    const y = srgbToXyzY(s);
    const pole = y < 0.179 ? 1 : 0;
    const y1 = pole
        ? Math.min(1, Math.max(0.88, 4.55 * k * (y + 0.05) - 0.05))
        : Math.max(0, Math.min(0.015, (y + 0.05) / (4.55 * k) - 0.05));
    const y2 = pole
        ? Math.min(y1, Math.max(0.48, 5.2 * k * (y + 0.05) - 0.05))
        : Math.max(y1, Math.min(0.09, (y + 0.05) / (5.2 * k) - 0.05));
    const y3 = pole
        ? Math.min(y2, Math.max(0.32, 5.2 * k * (y + 0.05) - 0.05))
        : Math.max(y2, Math.min(0.16, (y + 0.05) / (5.2 * k) - 0.05));
    const yc = pole
        ? Math.min(1, Math.max(0.48, 4.55 * k * (y + 0.05) - 0.05))
        : Math.max(0, Math.min(0.09, (y + 0.05) / (4.55 * k) - 0.05));
    const cink = d65GraySrgb(yc);
    const ink = mixOklab(d65GraySrgb(y1), 0.96, hero);
    const muted = mixOklab(d65GraySrgb(y2), 0.96, hero);
    const faint = mixOklab(d65GraySrgb(y3), 0.96, hero);
    const accent = accentInkFrom(primary, cink);
    const accentSoft = accentSoftFrom(primary, s);
    return {
        s, cink, ink, muted, faint, accent, accentSoft,
        group: fmt(ink, wash),
        g85: fmt(ink, wash * 0.85),
        g14: fmt(ink, wash * 1.4),
        g16: fmt(ink, wash * 1.6),
        raised: fmt(ink, wash * 2),
        hover: fmt(ink, hover),
        hover2: fmt(ink, hover * 1.6),
        hair: fmt(ink, hair),
        edge: fmt(ink, edge),
        fline: fmt(ink, fieldLineShare),
        fedge: fmt(mixOklab(faint, 0.8, s)),
        cfl: dark ? fmt(WHITE, 0.16) : fmt(ink, 0.14),
        cnl: dark ? fmt(WHITE, 0.20) : fmt(ink, 0.16),
        cdb: dark ? fmt(WHITE, 0.05) : fmt(ink, 0.06),
        cdi: fmt(ink, dark ? 0.40 : 0.38),
    };
}
function writeSurfacePalette(out: Record<string, string>, prefix: string, s1: RGB, k: number, accA: number, base: ResolvedAppearance, wash: number, hover: number, hair: number, edge: number, fieldLineShare: number, includeExtras = true) {
    const l1 = solveLevel(s1, k, base.hero, base.primary, wash, hover, hair, edge, fieldLineShare, base.dark);
    const s2 = mixSrgb(l1.ink, wash, s1);
    const l2 = solveLevel(s2, k, base.hero, base.primary, wash, hover, hair, edge, fieldLineShare, base.dark);
    const s3 = mixSrgb(l2.ink, wash, s2);
    const l3 = solveLevel(s3, k, base.hero, base.primary, wash, hover, hair, edge, fieldLineShare, base.dark);
    const onAcc1 = contrastPoleColor(l1.accent);
    const danger1 = accentInkFrom(DANGER_GLASS_SEED, l1.cink);
    const onDanger1 = contrastPoleColor(danger1);
    const bubS = base.bubbleNamed ?? mixSrgb(l1.ink, wash, s1);
    const bub2S = base.bubble2Named ?? mixSrgb(base.secondary, 0.15, s1);
    const bubInk = contrastInkColor(bubS);
    const bub2Ink = contrastInkColor(bub2S);
    const btn1S = mixSrgb(base.buttonSolid, accA, s1);
    const btn2S = mixSrgb(base.buttonSolid, accA, s2);
    const onBtn1 = contrastPoleColor(btn1S);
    const onBtn2 = contrastPoleColor(btn2S);
    const btnHoverBase = mixSrgb(base.buttonSolid, 0.9, BLACK);
    const p = `--g-p-${prefix}-`;
    out[p + "s1"] = fmt(s1);
    out[p + "cink1"] = fmt(l1.cink);
    out[p + "ink1"] = fmt(l1.ink);
    out[p + "m1"] = fmt(l1.muted);
    out[p + "f1"] = fmt(l1.faint);
    out[p + "a1"] = fmt(l1.accent);
    out[p + "oa1"] = fmt(onAcc1);
    out[p + "as1"] = fmt(l1.accentSoft, 0.9);
    out[p + "d1"] = fmt(danger1);
    out[p + "od1"] = fmt(onDanger1);
    out[p + "g1"] = l1.group;
    out[p + "g85"] = l1.g85;
    out[p + "g14"] = l1.g14;
    out[p + "g16"] = l1.g16;
    out[p + "r1"] = l1.raised;
    out[p + "h1"] = l1.hover;
    out[p + "h21"] = l1.hover2;
    out[p + "hr1"] = l1.hair;
    out[p + "e1"] = l1.edge;
    out[p + "fl1"] = l1.fline;
    out[p + "fe1"] = l1.fedge;
    out[p + "cfl1"] = l1.cfl;
    out[p + "cnl1"] = l1.cnl;
    out[p + "cdb1"] = l1.cdb;
    out[p + "cdi1"] = l1.cdi;
    if (includeExtras) {
        out[p + "bs"] = fmt(bubS);
        out[p + "b2s"] = fmt(bub2S);
        out[p + "bi"] = fmt(bubInk);
        out[p + "b2i"] = fmt(bub2Ink);
    }
    out[p + "s2"] = fmt(s2);
    out[p + "cink2"] = fmt(l2.cink);
    out[p + "ink2"] = fmt(l2.ink);
    out[p + "m2"] = fmt(l2.muted);
    out[p + "f2"] = fmt(l2.faint);
    out[p + "a2"] = fmt(l2.accent);
    out[p + "as2"] = fmt(l2.accentSoft, 0.9);
    out[p + "g2"] = l2.group;
    out[p + "r2"] = l2.raised;
    out[p + "h2"] = l2.hover;
    out[p + "h22"] = l2.hover2;
    out[p + "hr2"] = l2.hair;
    out[p + "e2"] = l2.edge;
    out[p + "fl2"] = l2.fline;
    out[p + "fe2"] = l2.fedge;
    out[p + "cfl2"] = l2.cfl;
    out[p + "cnl2"] = l2.cnl;
    out[p + "cdb2"] = l2.cdb;
    out[p + "cdi2"] = l2.cdi;
    out[p + "s3"] = fmt(s3);
    out[p + "cink3"] = fmt(l3.cink);
    out[p + "ink3"] = fmt(l3.ink);
    out[p + "m3"] = fmt(l3.muted);
    out[p + "f3"] = fmt(l3.faint);
    out[p + "a3"] = fmt(l3.accent);
    out[p + "g3"] = l3.group;
    out[p + "r3"] = l3.raised;
    out[p + "h3"] = l3.hover;
    out[p + "h23"] = l3.hover2;
    out[p + "hr3"] = l3.hair;
    out[p + "e3"] = l3.edge;
    out[p + "fl3"] = l3.fline;
    out[p + "fe3"] = l3.fedge;
    out[p + "cfl3"] = l3.cfl;
    out[p + "cnl3"] = l3.cnl;
    out[p + "cdb3"] = l3.cdb;
    out[p + "cdi3"] = l3.cdi;
    out[p + "btn"] = fmt(base.buttonSolid, accA);
    out[p + "btnh"] = fmt(btnHoverBase, Math.min(1, accA + 0.1));
    out[p + "ob1"] = fmt(onBtn1);
    out[p + "ob2"] = fmt(onBtn2);
    out[p + "dng"] = fmt(DANGER_LIGHT, accA);
    out[p + "dngh"] = fmt([0x99 / 255, 0x1b / 255, 0x1b / 255], Math.min(1, accA + 0.1));
}
const glassPaletteCache = new Map<string, Record<string, string>>();
const EMPTY: Record<string, string> = {};
export function computeGlassPaletteVars(step: number, backdrop: string, base: ResolvedAppearance): Record<string, string> {
    if (step < 1 || step > 9)
        return EMPTY;
    const table = glassTableVars(step, backdrop, base.dark);
    if (!table["--g-wash"])
        return EMPTY;
    const cacheKey = `${step}|${backdrop}|${base.dark ? 1 : 0}|${base.glassAlpha}|${base.reducedTransparency ? 1 : 0}|${base.vars["--ws-hero"]}|${base.vars["--ws-primary"]}|${base.vars["--ws-secondary"]}|${base.vars["--ws-button-solid"]}|${base.vars["--ws-card"]}|${base.vars["--ws-chrome"]}|${base.vars["--ws-bubble-named"] ?? ""}|${base.vars["--ws-bubble-2-named"] ?? ""}`;
    const hit = glassPaletteCache.get(cacheKey);
    if (hit)
        return hit;
    const wash = Number(table["--g-wash"]);
    const hover = Number(table["--g-hover"]);
    const hair = Number(table["--g-hair"]);
    const edge = Number(table["--g-edge"]);
    const accA = base.reducedTransparency ? 1 : Number(table["--g-acc-a"]);
    const accMenu = base.reducedTransparency ? 1 : Number(table["--g-acc-menu"]);
    const accOverlay = base.reducedTransparency ? 1 : Number(table["--g-acc-overlay"]);
    const backCard = parseRgbGray(table["--g-back-card"]);
    const kCard = Number(table["--g-k-card"]);
    const aCard = Number(table["--g-a-card"]);
    const backMenu = parseRgbGray(table["--g-back-menu"]);
    const kMenu = Number(table["--g-k-menu"]);
    const aMenu = Number(table["--g-a-menu"]);
    const backFrame = parseRgbGray(table["--g-back-frame"]);
    const kFrame = Number(table["--g-k-frame"]);
    const aFrame = Number(table["--g-a-frame"]);
    const backRail = parseRgbGray(table["--g-back-rail"]);
    const kRail = Number(table["--g-k-rail"]);
    const aRail = Number(table["--g-a-rail"]);
    const ga = base.glassAlpha;
    const fieldLineShare = base.dark ? 0.16 : 0.14;
    const out: Record<string, string> = { ...table };
    out["--g-p-b2"] = base.bubble2Named ? fmt(base.bubble2Named) : fmt(base.secondary, 0.15);
    out["--g-p-b2l"] = base.bubble2Named ? fmt(base.bubble2Named) : fmt(base.secondary, 0.28);
    writeSurfacePalette(out, "r", backCard, kCard, accA, base, wash, hover, hair, edge, fieldLineShare);
    const alphaCard = Math.max(ga, aCard);
    const s1Card = mixSrgb(base.card, alphaCard, backCard);
    out["--g-p-c-a"] = String(alphaCard);
    out["--g-p-c-op"] = `${f4(alphaCard * 100)}%`;
    out["--g-p-c-fill"] = fmt(base.card, alphaCard);
    writeSurfacePalette(out, "c", s1Card, kCard, accA, base, wash, hover, hair, edge, fieldLineShare);
    const alphaMenu = Math.max(ga, aMenu);
    const s1Menu = mixSrgb(base.card, alphaMenu, backMenu);
    out["--g-p-m-a"] = String(alphaMenu);
    out["--g-p-m-op"] = `${f4(alphaMenu * 100)}%`;
    out["--g-p-m-fill"] = fmt(base.card, alphaMenu);
    writeSurfacePalette(out, "m", s1Menu, kMenu, accMenu, base, wash, hover, hair, edge, fieldLineShare);
    const btnHoverBase = mixSrgb(base.buttonSolid, 0.9, BLACK);
    const s2Menu = mixSrgb(solveLevel(s1Menu, kMenu, base.hero, base.primary, wash, hover, hair, edge, fieldLineShare, base.dark).ink, wash, s1Menu);
    out["--g-p-o-btn"] = fmt(base.buttonSolid, accOverlay);
    out["--g-p-o-btnh"] = fmt(btnHoverBase, Math.min(1, accOverlay + 0.1));
    out["--g-p-o-ob1"] = fmt(contrastPoleColor(mixSrgb(base.buttonSolid, accOverlay, s1Menu)));
    out["--g-p-o-ob2"] = fmt(contrastPoleColor(mixSrgb(base.buttonSolid, accOverlay, s2Menu)));
    const alphaContent = Math.max(ga, aCard, aMenu);
    const s1Content = mixSrgb(base.card, alphaContent, backMenu);
    out["--g-p-t-a"] = String(alphaContent);
    out["--g-p-t-op"] = `${f4(alphaContent * 100)}%`;
    out["--g-p-t-fill"] = fmt(base.card, alphaContent);
    writeSurfacePalette(out, "t", s1Content, kMenu, accA, base, wash, hover, hair, edge, fieldLineShare);
    const s2Content = mixSrgb(solveLevel(s1Content, kMenu, base.hero, base.primary, wash, hover, hair, edge, fieldLineShare, base.dark).ink, wash, s1Content);
    out["--g-p-tm-btn"] = fmt(base.buttonSolid, accMenu);
    out["--g-p-tm-btnh"] = fmt(btnHoverBase, Math.min(1, accMenu + 0.1));
    out["--g-p-tm-ob1"] = fmt(contrastPoleColor(mixSrgb(base.buttonSolid, accMenu, s1Content)));
    out["--g-p-tm-ob2"] = fmt(contrastPoleColor(mixSrgb(base.buttonSolid, accMenu, s2Content)));
    const s1Mention = mixSrgb(base.card, alphaCard, backMenu);
    writeSurfacePalette(out, "n", s1Mention, kCard, accA, base, wash, hover, hair, edge, fieldLineShare);
    writeSurfacePalette(out, "b", base.card, 1, 1, base, wash, hover, hair, edge, fieldLineShare, false);
    const alphaFrame = Math.max(ga, aFrame);
    const s1Frame = mixSrgb(base.chrome, alphaFrame, backFrame);
    out["--g-p-f-a"] = String(alphaFrame);
    out["--g-p-f-op"] = `${f4(alphaFrame * 100)}%`;
    out["--g-p-f-well"] = fmt(base.chrome, alphaFrame);
    out["--g-p-f-well-ink"] = fmt(clampRgb(base.chrome));
    writeSurfacePalette(out, "f", s1Frame, kFrame, accA, base, wash, hover, hair, edge, fieldLineShare, false);
    const alphaRail = Math.max(ga, aRail);
    const s1Rail = mixSrgb(base.navbarTint, alphaRail, backRail);
    out["--g-p-l-a"] = String(alphaRail);
    out["--g-p-l-op"] = `${f4(alphaRail * 100)}%`;
    out["--g-p-l-fill"] = fmt(base.navbarTint, alphaRail);
    out["--g-p-l-seen"] = fmt(s1Rail);
    writeSurfacePalette(out, "l", s1Rail, kRail, accA, base, wash, hover, hair, edge, fieldLineShare, false);
    const s1Mrail = mixSrgb(base.mtTint, alphaRail, backRail);
    const mtRingGlass = mobileRingColor(base.secondary, s1Mrail, kRail);
    out["--g-p-d-fill"] = fmt(base.mtTint, alphaRail);
    out["--g-p-d-seen"] = fmt(s1Mrail);
    out["--g-p-d-ring"] = fmt(mtRingGlass);
    out["--g-p-d-on-ring"] = fmt(contrastPoleColor(mtRingGlass));
    writeSurfacePalette(out, "d", s1Mrail, kRail, accA, base, wash, hover, hair, edge, fieldLineShare, false);
    if (glassPaletteCache.size >= MAX_CACHE) {
        const oldest = glassPaletteCache.keys().next().value;
        if (oldest !== undefined)
            glassPaletteCache.delete(oldest);
    }
    glassPaletteCache.set(cacheKey, out);
    return out;
}
function surfaceDecls(s1: RGB, k: number, accA: number, base: ResolvedAppearance, wash: number, hover: number, hair: number, edge: number, fieldLineShare: number, includeBubbles = true, extra = ""): string {
    const l1 = solveLevel(s1, k, base.hero, base.primary, wash, hover, hair, edge, fieldLineShare, base.dark);
    const s2 = mixSrgb(l1.ink, wash, s1);
    const l2 = solveLevel(s2, k, base.hero, base.primary, wash, hover, hair, edge, fieldLineShare, base.dark);
    const s3 = mixSrgb(l2.ink, wash, s2);
    const l3 = solveLevel(s3, k, base.hero, base.primary, wash, hover, hair, edge, fieldLineShare, base.dark);
    const onAcc1 = contrastPoleColor(l1.accent);
    const danger1 = accentInkFrom(DANGER_GLASS_SEED, l1.cink);
    const onDanger1 = contrastPoleColor(danger1);
    const btnHoverBase = mixSrgb(base.buttonSolid, 0.9, BLACK);
    const onBtn1 = contrastPoleColor(mixSrgb(base.buttonSolid, accA, s1));
    const onBtn2 = contrastPoleColor(mixSrgb(base.buttonSolid, accA, s2));
    const s1s = fmt(s1), ink1 = fmt(l1.ink), m1 = fmt(l1.muted), f1 = fmt(l1.faint), a1 = fmt(l1.accent), as1 = fmt(l1.accentSoft, 0.9);
    const s2s = fmt(s2), ink2 = fmt(l2.ink), m2 = fmt(l2.muted), f2 = fmt(l2.faint), a2 = fmt(l2.accent), as2 = fmt(l2.accentSoft, 0.9);
    const s3s = fmt(s3), ink3 = fmt(l3.ink), m3 = fmt(l3.muted), f3 = fmt(l3.faint), a3 = fmt(l3.accent);
    let bub = "";
    if (includeBubbles) {
        const bubS = base.bubbleNamed ?? mixSrgb(l1.ink, wash, s1);
        const bub2S = base.bubble2Named ?? mixSrgb(base.secondary, 0.15, s1);
        const b2 = base.bubble2Named ? fmt(base.bubble2Named) : fmt(base.secondary, 0.15);
        const b2l = base.bubble2Named ? fmt(base.bubble2Named) : fmt(base.secondary, 0.28);
        bub = `--ws-bubble-surface:${fmt(bubS)};--ws-bubble-2-surface:${fmt(bub2S)};--ws-bubble:${base.bubbleNamed ? fmt(base.bubbleNamed) : l1.group};--ws-bubble-2:${b2};--ws-bubble-2-line:${b2l};--ws-bubble-ink:${fmt(contrastInkColor(bubS))};--ws-bubble-2-ink:${fmt(contrastInkColor(bub2S))};`;
    }
    return `${extra}--g-s1:${s1s};--g-s:${s1s};--g-s2:initial;--g-ink2:initial;--g-cink:${fmt(l1.cink)};--g-ink:${ink1};--g-ink1:${ink1};--ws-text:${ink1};--ws-muted:${m1};--ws-faint:${f1};--ws-card-ink:${ink1};--ws-card-text:${ink1};--ws-frame-ink:${ink1};--ws-control-ink:${ink1};--ws-control-2-ink:${ink1};--g-secondary:${m1};--ws-text2:${m1};--ws-card-muted:${m1};--ws-muted-named:initial;--ws-ink-surface:${s1s};--ws-ink-seen:${s1s};--ws-card-seen:${s1s};--ws-frame-seen:${s1s};--ws-accent:${a1};--ws-accent-ink:${a1};--g-segment-accent:${a1};--ws-on-accent:${fmt(onAcc1)};--ws-danger:${fmt(danger1)};--ws-on-danger:${fmt(onDanger1)};--g1-accent-soft:${as1};--ws-accent-soft:${as1};${bub}--g-field:var(--ws-field-material);--g-group:${l1.group};--g-g85:${l1.g85};--g-g14:${l1.g14};--g-g16:${l1.g16};--g-raised:${l1.raised};--ws-hover:${l1.hover};--ws-hover-2:${l1.hover2};--ws-surface-2:${l1.group};--ws-hair:${l1.hair};--ws-edge:${l1.edge};--ws-card-line:${l1.hair};--g-field-line:${l1.fline};--g-fedge:${l1.fedge};--ws-ctrl-fline:${l1.cfl};--ws-ctrl-nline:${l1.cnl};--ws-ctrl-dis-bg:${l1.cdb};--ws-ctrl-dis-ink:${l1.cdi};--ws-disabled-bg:transparent;--ws-disabled-ink:${f1};--ws-elev:${l1.group};--ws-elev-2:${l1.raised};--ws-frame-raised:${l1.group};--ws-frame-raised-2:${l1.raised};--ws-frame-recess:${l1.group};--ws-control-2:var(--g-field);--ws-plate:var(--ws-neutral-material);--ws-tabhover:${l1.hover2};--g-pill:${l1.raised};--ws-primary-soft:${l1.raised};--ws-on-primary-soft:${ink1};--g-cfrost:none;--ws-button:${fmt(base.buttonSolid, accA)};--ws-button-hover:${fmt(btnHoverBase, Math.min(1, accA + 0.1))};--g1-on-btn:${fmt(onBtn1)};--g2-on-btn:${fmt(onBtn2)};--g-on-btn:${fmt(onBtn1)};--g-dng:${fmt(DANGER_LIGHT, accA)};--g-dngh:${fmt([0x99 / 255, 0x1b / 255, 0x1b / 255], Math.min(1, accA + 0.1))};--g2-s:${s2s};--g2-cink:${fmt(l2.cink)};--g2-ink:${ink2};--g2-muted:${m2};--g2-faint:${f2};--g2-accent:${a2};--g2-accent-soft:${as2};--g2-group:${l2.group};--g2-raised:${l2.raised};--g2-hover:${l2.hover};--g2-hover-2:${l2.hover2};--g2-hair:${l2.hair};--g2-edge:${l2.edge};--g2-fl:${l2.fline};--g2-fe:${l2.fedge};--g2-cfl:${l2.cfl};--g2-cnl:${l2.cnl};--g2-cdb:${l2.cdb};--g2-cdi:${l2.cdi};--g3-s:${s3s};--g3-cink:${fmt(l3.cink)};--g3-ink:${ink3};--g3-muted:${m3};--g3-faint:${f3};--g3-accent:${a3};--g3-group:${l3.group};--g3-raised:${l3.raised};--g3-hover:${l3.hover};--g3-hover-2:${l3.hover2};--g3-hair:${l3.hair};--g3-edge:${l3.edge};--g3-fl:${l3.fline};--g3-fe:${l3.fedge};--g3-cfl:${l3.cfl};--g3-cnl:${l3.cnl};--g3-cdb:${l3.cdb};--g3-cdi:${l3.cdi};--g-l3-s:${s2s};--g-l3-cink:${fmt(l2.cink)};--g-l3-ink:${ink2};--g-l3-muted:${m2};--g-l3-faint:${f2};--g-l3-accent:${a2};--g-l3-accent-soft:${as1};--g-l3-group:${l2.group};--g-l3-raised:${l2.raised};--g-l3-hover:${l2.hover};--g-l3-hover-2:${l2.hover2};--g-l3-hair:${l2.hair};--g-l3-edge:${l2.edge};--g-l3-fl:${l2.fline};--g-l3-fe:${l2.fedge};--g-l3-cfl:${l2.cfl};--g-l3-cnl:${l2.cnl};--g-l3-cdb:${l2.cdb};--g-l3-cdi:${l2.cdi};color:${ink1};`;
}
const OVERLAY_LIST = [
    ".tw-menu", ".local_cb360ab3686d", ".wr-attachment-menu", ".local_63b6441a64a1", ".ms-presetmenu", ".dp-pop",
    ".todo-row-menu", ".todo-priority-menu", ".tc-daypop", ".wkw-menu", ".wn-menu", ".wk-menu",
    ".tw-spacemenu", ".sc-menu", ".rm-menu", ".cv-menu", ".local_0b591249ebcc>.account-usage-tile",
    ".wn-command-menu", ".local_f36a528f0f39", ".sl-space-actions-pop", ".row-menu", ".mpl-menu",
    ".workspace-info-pop", ".wn-pop", ".wmenu", ".tw-ps-pop", ".ot-pop", ".local_ed52fa4515a8",
    ".aia-row-menu", ".aia-sound-menu", ".aia-composer", ".set-imgpop", ".tw-submenu", ".cv-pop",
    ".lc-language-options", ".tw-share-pop", ".conversation-confirm", ".workspace-layout-dialog",
    ".workspace-arrange-dialog", ".tw-premove-dialog", ".picker-clear-dialog", ".local_2d269d2c4485",
    ".history-confirm", ".tw-ask", ".wf-confirm", ".ss-confirm", ".todo-transfer-dialog",
    ".todo-task-dialog", ".assets-delete-dialog", ".tw-gate", ".local_494fc23aa998", ".local_cba0b7a1618d",
    ".ss-sheet", ".as-sheet", ".lc-sheet", ".support-picture-dialog", ".list-image-gallery", ".ot-full",
    ".sc-modal", ".pc-daypop", ".pc-quickpop", ".pc-ghost"
];
const CARD_LIST = [
    ".tw-panel", ".tw-pb-tab", ".local_7eb078bb5d8f", ".mp-pill", ".uiw", ".fpill",
    ".fw-pop:not(.fw-toast,.wmenu)", ".tw-empty-card", ".mention-menu", ".mp-pop"
];
const FRAME_LIST = [".tw-ph", ".tw-bar", ".mt", ".tw-guest-banner", ".tw-offline-header"];
const prefixList = (prefix: string, list: readonly string[]) => list.map((s) => `${prefix}${s}`).join(",");
const sheetCssCache = new Map<string, string>();
const SCOPE_TOKEN = "@@ws-scope@@";
const withScope = (css: string, scopeAttr: string) => css.split(SCOPE_TOKEN).join(scopeAttr);
export function buildAppearanceCss(scopeAttr: string, face: ThemeFace, mode: string, wall: string, wallTone: WallTone | undefined, backdrop: string | undefined, step: number, reduced = isReducedTransparency(), contrast = isContrastMore()): {
    css: string;
    gradKey: string;
} {
    const base = resolveAppearanceColors(face, mode, wall, wallTone, reduced, contrast);
    const gradKey = `${base.vars["--ws-primary"]}|${base.vars["--itsha-grad-2"]}|${base.vars["--itsha-grad-3"]}`;
    const cacheKey = `${appearanceKey(face, base.dark, wall, wallTone, reduced, contrast)}|${step}|${backdrop ?? ""}`;
    const cached = sheetCssCache.get(cacheKey);
    if (cached !== undefined)
        return { css: withScope(cached, scopeAttr), gradKey };
    const S = `[data-ws-s="${SCOPE_TOKEN}"]`;
    const parts: string[] = [];
    const rootDecls: string[] = [];
    for (const k in base.vars)
        rootDecls.push(`${k}:${base.vars[k]}`);
    if (face.roles.control2)
        rootDecls.push(`--ws-control-2-named:${face.roles.control2}`);
    if (face.roles.text2)
        rootDecls.push(`--ws-muted-named:${base.vars["--ws-muted"]}`);
    const table = step >= 1 && step <= 9 && backdrop ? glassTableVars(step, backdrop, base.dark) : EMPTY;
    for (const k in table)
        rootDecls.push(`${k}:${table[k]}`);
    parts.push(`${S}${S}${S}${S}{${rootDecls.join(";")}}`);
    if (step >= 1 && step <= 9 && table["--g-wash"]) {
        const wash = Number(table["--g-wash"]);
        const hover = Number(table["--g-hover"]);
        const hair = Number(table["--g-hair"]);
        const edge = Number(table["--g-edge"]);
        const accA = reduced ? 1 : Number(table["--g-acc-a"]);
        const accMenu = reduced ? 1 : Number(table["--g-acc-menu"]);
        const accOverlay = reduced ? 1 : Number(table["--g-acc-overlay"]);
        const backCard = parseRgbGray(table["--g-back-card"]);
        const kCard = Number(table["--g-k-card"]);
        const aCard = Number(table["--g-a-card"]);
        const backMenu = parseRgbGray(table["--g-back-menu"]);
        const kMenu = Number(table["--g-k-menu"]);
        const aMenu = Number(table["--g-a-menu"]);
        const backFrame = parseRgbGray(table["--g-back-frame"]);
        const kFrame = Number(table["--g-k-frame"]);
        const aFrame = Number(table["--g-a-frame"]);
        const backRail = parseRgbGray(table["--g-back-rail"]);
        const kRail = Number(table["--g-k-rail"]);
        const aRail = Number(table["--g-a-rail"]);
        const ga = base.glassAlpha;
        const fieldLineShare = base.dark ? 0.16 : 0.14;
        const btnHoverBase = mixSrgb(base.buttonSolid, 0.9, BLACK);
        const alphaCard = Math.max(ga, aCard);
        const s1Card = mixSrgb(base.card, alphaCard, backCard);
        const cardFill = fmt(base.card, alphaCard);
        const alphaMenu = Math.max(ga, aMenu);
        const s1Menu = mixSrgb(base.card, alphaMenu, backMenu);
        const menuFill = fmt(base.card, alphaMenu);
        const menuL1 = solveLevel(s1Menu, kMenu, base.hero, base.primary, wash, hover, hair, edge, fieldLineShare, base.dark);
        const s2Menu = mixSrgb(menuL1.ink, wash, s1Menu);
        const alphaContent = Math.max(ga, aCard, aMenu);
        const s1Content = mixSrgb(base.card, alphaContent, backMenu);
        const contentFill = fmt(base.card, alphaContent);
        const contentL1 = solveLevel(s1Content, kMenu, base.hero, base.primary, wash, hover, hair, edge, fieldLineShare, base.dark);
        const s2Content = mixSrgb(contentL1.ink, wash, s1Content);
        const s1Mention = mixSrgb(base.card, alphaCard, backMenu);
        const alphaFrame = Math.max(ga, aFrame);
        const s1Frame = mixSrgb(base.chrome, alphaFrame, backFrame);
        const alphaRail = Math.max(ga, aRail);
        const s1Rail = mixSrgb(base.navbarTint, alphaRail, backRail);
        const s1Mrail = mixSrgb(base.mtTint, alphaRail, backRail);
        const mtRingGlass = mobileRingColor(base.secondary, s1Mrail, kRail);
        const G = `:scope[data-glass-step][data-glass-step]`;
        const scopeRules: string[] = [];
        const baseNames = new Set(rootDecls.map((d) => d.slice(0, d.indexOf(":"))));
        const rootLow: string[] = [], rootHigh: string[] = [];
        for (const d of surfaceDecls(backCard, kCard, accA, base, wash, hover, hair, edge, fieldLineShare, true, `--g-k:${kCard};`).split(";")) {
            if (d)
                (baseNames.has(d.slice(0, d.indexOf(":"))) ? rootHigh : rootLow).push(d);
        }
        scopeRules.push(`:scope{${rootLow.join(";")}}`);
        if (rootHigh.length)
            scopeRules.push(`:scope${S}${S}${S}{${rootHigh.join(";")}}`);
        scopeRules.push(`${G}.tw-panel,${G}.tw-pb-tab,${prefixList(`${G} `, CARD_LIST)},${G} .tw-ph .tw-tab.on{${surfaceDecls(s1Card, kCard, accA, base, wash, hover, hair, edge, fieldLineShare, true, `--ws-surface-alpha:${alphaCard};--ws-surface-opacity:${f4(alphaCard * 100)}%;--ws-sheet-opacity:${f4(alphaCard * 100)}%;--ws-fill:${cardFill};--g-k:${kCard};`)}}`);
        scopeRules.push(`${G}.panel-appearance,${G} .ms,${G} .tw-picker,${prefixList(`${G} `, OVERLAY_LIST)}{${surfaceDecls(s1Menu, kMenu, accMenu, base, wash, hover, hair, edge, fieldLineShare, true, `--g-acc-a:${accMenu};--ws-surface-alpha:${alphaMenu};--ws-surface-opacity:${f4(alphaMenu * 100)}%;--ws-sheet-opacity:${f4(alphaMenu * 100)}%;--ws-fill:${menuFill};--g-k:${kMenu};`)}}`);
        const oBtn = `--g-acc-a:${accOverlay};--ws-button:${fmt(base.buttonSolid, accOverlay)};--ws-button-hover:${fmt(btnHoverBase, Math.min(1, accOverlay + 0.1))};--g1-on-btn:${fmt(contrastPoleColor(mixSrgb(base.buttonSolid, accOverlay, s1Menu)))};--g2-on-btn:${fmt(contrastPoleColor(mixSrgb(base.buttonSolid, accOverlay, s2Menu)))};--g-on-btn:${fmt(contrastPoleColor(mixSrgb(base.buttonSolid, accOverlay, s1Menu)))};`;
        scopeRules.push(`${prefixList(`${G} `, OVERLAY_LIST)}{${oBtn}background:${menuFill};border-color:${menuL1.fline};backdrop-filter:var(--ws-overlay-frost);}`);
        scopeRules.push(`${G}local_a8256ae7e975${G}.panel-appearance.panel-appearance{${oBtn}}`);
        scopeRules.push(`${G} .workspace-spaces-popover.tw-menu.sl-menu{--g-acc-a:${accMenu};--ws-button:${fmt(base.buttonSolid, accMenu)};--ws-button-hover:${fmt(btnHoverBase, Math.min(1, accMenu + 0.1))};--g1-on-btn:${fmt(contrastPoleColor(mixSrgb(base.buttonSolid, accMenu, s1Menu)))};--g2-on-btn:${fmt(contrastPoleColor(mixSrgb(base.buttonSolid, accMenu, s2Menu)))};--g-on-btn:${fmt(contrastPoleColor(mixSrgb(base.buttonSolid, accMenu, s1Menu)))};}`);
        scopeRules.push(`${G}local_24d7143b61c5${G}local_61359b1cbeb1${G}.tw-mobile .workspace-spaces-popover.tw-menu.sl-menu{${surfaceDecls(s1Content, kMenu, accA, base, wash, hover, hair, edge, fieldLineShare, true, `--ws-surface-alpha:${alphaContent};--ws-surface-opacity:${f4(alphaContent * 100)}%;--ws-sheet-opacity:${f4(alphaContent * 100)}%;--ws-fill:${contentFill};--g-k:${kMenu};`)}}`);
        scopeRules.push(`${G}local_61359b1cbeb1${G}.tw-mobile .workspace-spaces-popover.tw-menu.sl-menu{--g-acc-a:${accMenu};--ws-button:${fmt(base.buttonSolid, accMenu)};--ws-button-hover:${fmt(btnHoverBase, Math.min(1, accMenu + 0.1))};--g1-on-btn:${fmt(contrastPoleColor(mixSrgb(base.buttonSolid, accMenu, s1Content)))};--g2-on-btn:${fmt(contrastPoleColor(mixSrgb(base.buttonSolid, accMenu, s2Content)))};--g-on-btn:${fmt(contrastPoleColor(mixSrgb(base.buttonSolid, accMenu, s1Content)))};}`);
        const mS1 = fmt(s1Mention);
        const mAs1 = fmt(accentSoftFrom(base.primary, s1Mention), 0.9);
        scopeRules.push(`${G} .mention-menu.mention-menu{${surfaceDecls(s1Mention, kCard, accA, base, wash, hover, hair, edge, fieldLineShare, false, `--ws-surface-alpha:${alphaCard};--ws-surface-opacity:${f4(alphaCard * 100)}%;--ws-sheet-opacity:${f4(alphaCard * 100)}%;--ws-fill:${cardFill};--g-k:${kCard};--mention-surface:${mS1};--mention-raised:${mS1};--mention-hover:${mAs1};--mention-selected:${mAs1};`)}background:${cardFill};border-color:var(--ws-hair);backdrop-filter:var(--ws-drawer-frost,var(--ws-sheet-frost));}`);
        scopeRules.push(`${G} .onboarding-surface{${surfaceDecls(base.card, 1, 1, base, wash, hover, hair, edge, fieldLineShare, false, `--ws-surface-alpha:1;--g-k:1;--g-acc-a:1;`)}}`);
        scopeRules.push(`${prefixList(`${G} `, FRAME_LIST)}{${surfaceDecls(s1Frame, kFrame, accA, base, wash, hover, hair, edge, fieldLineShare, false, `--ws-surface-alpha:${alphaFrame};--ws-surface-opacity:${f4(alphaFrame * 100)}%;--ws-sheet-opacity:${f4(alphaFrame * 100)}%;--ws-well:${fmt(base.chrome, alphaFrame)};--ws-well-ink:${fmt(clampRgb(base.chrome))};--g-k:${kFrame};`)}}`);
        scopeRules.push(`${G}.tw-unified-nav>.tw-workspace-navbar,${G}.tw-unified-nav>.workspace-navbar-reveal-area{${surfaceDecls(s1Rail, kRail, accA, base, wash, hover, hair, edge, fieldLineShare, false, `--ws-surface-alpha:${alphaRail};--ws-surface-opacity:${f4(alphaRail * 100)}%;--ws-sheet-opacity:${f4(alphaRail * 100)}%;--ws-navbar-back:${table["--g-back-rail"]};--ws-navbar-fill:${fmt(base.navbarTint, alphaRail)};--ws-navbar-seen:${fmt(s1Rail)};--g-k:${kRail};`)}}`);
        scopeRules.push(`${G}.tw-unified-nav.tw-mobile>.mt:not(.mt-embedded){${surfaceDecls(s1Mrail, kRail, accA, base, wash, hover, hair, edge, fieldLineShare, false, `--ws-surface-alpha:${alphaRail};--ws-surface-opacity:${f4(alphaRail * 100)}%;--ws-sheet-opacity:${f4(alphaRail * 100)}%;--mt-back:${table["--g-back-rail"]};--mt-bg:${fmt(base.mtTint, alphaRail)};--mt-seen:${fmt(s1Mrail)};--mt-ring:${fmt(mtRingGlass)};--mt-on-ring:${fmt(contrastPoleColor(mtRingGlass))};--g-k:${kRail};`)}}`);
        parts.push(`@scope (${S}[data-glass-step]:not([data-glass-step="0"])) to ([data-glass-step="0"], [data-ws-s]){${scopeRules.join("\n")}}`);
    }
    const css = parts.join("\n");
    if (sheetCssCache.size >= MAX_CACHE) {
        const oldest = sheetCssCache.keys().next().value;
        if (oldest !== undefined)
            sheetCssCache.delete(oldest);
    }
    sheetCssCache.set(cacheKey, css);
    return { css: withScope(css, scopeAttr), gradKey };
}
type SheetOpts = {
    theme: string;
    wall?: string;
    wallTone?: WallTone;
    backdrop?: string;
    step: number;
};
type ActiveScope = {
    el: HTMLElement;
    face: ThemeFace;
    opts: SheetOpts;
    css: string;
};
let sharedSheet: CSSStyleSheet | null = null;
let scopeSerial = 0;
const elScopeId = new WeakMap<HTMLElement, string>();
const activeScopes = new Map<string, ActiveScope>();
let lastFlushedCss = "";
let flushQueued = false;
function flushSharedSheet(): void {
    flushQueued = false;
    if (typeof document === "undefined")
        return;
    let combined = "";
    for (const scope of activeScopes.values())
        combined += combined ? `\n${scope.css}` : scope.css;
    if (combined === lastFlushedCss)
        return;
    lastFlushedCss = combined;
    if (!sharedSheet) {
        sharedSheet = new CSSStyleSheet();
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sharedSheet];
    }
    sharedSheet.replaceSync(combined);
}
function scheduleFlush(): void {
    if (flushQueued)
        return;
    flushQueued = true;
    queueMicrotask(flushSharedSheet);
}
let mediaQueries: MediaQueryList[] | null = null;
function watchAccessibilityMedia(): void {
    if (mediaQueries || typeof window === "undefined" || !window.matchMedia)
        return;
    const resync = () => {
        for (const [id, scope] of activeScopes) {
            const { face, opts } = scope;
            const { css, gradKey } = buildAppearanceCss(id, face, opts.theme, opts.wall ?? face.wall, opts.wallTone, opts.backdrop, opts.step);
            if (scope.el.dataset.wsGrad !== gradKey)
                scope.el.dataset.wsGrad = gradKey;
            scope.css = css;
        }
        scheduleFlush();
    };
    mediaQueries = ["(prefers-contrast: more)", "(prefers-reduced-transparency: reduce)"].map((query) => window.matchMedia(query));
    for (const query of mediaQueries)
        query.addEventListener("change", resync);
}
export function syncAppearanceSheet(el: HTMLElement, face: ThemeFace, opts: SheetOpts): void {
    let id = elScopeId.get(el);
    if (!id) {
        id = String(++scopeSerial);
        elScopeId.set(el, id);
    }
    if (el.dataset.wsS !== id)
        el.dataset.wsS = id;
    const { css, gradKey } = buildAppearanceCss(id, face, opts.theme, opts.wall ?? face.wall, opts.wallTone, opts.backdrop, opts.step);
    if (el.dataset.wsGrad !== gradKey)
        el.dataset.wsGrad = gradKey;
    watchAccessibilityMedia();
    const previous = activeScopes.get(id);
    activeScopes.set(id, { el, face, opts, css });
    if (previous?.css !== css)
        scheduleFlush();
}
export function releaseAppearanceSheet(el: HTMLElement): void {
    const id = elScopeId.get(el);
    if (!id)
        return;
    elScopeId.delete(el);
    delete el.dataset.wsS;
    delete el.dataset.wsGrad;
    if (activeScopes.delete(id))
        scheduleFlush();
}
export const PRECOMPUTED_GLASS_PREFIX = "--g-p-";
const appliedVars = new WeakMap<HTMLElement, Record<string, string>>();
export function syncPrecomputedStyle(el: HTMLElement, next: Record<string, string>): void {
    const prev = appliedVars.get(el);
    if (prev === next)
        return;
    const style = el.style;
    if (prev) {
        for (const k in prev)
            if (!(k in next))
                style.removeProperty(k);
        for (const k in next) {
            const v = next[k];
            if (prev[k] !== v)
                style.setProperty(k, v);
        }
    }
    else {
        for (const k in next)
            style.setProperty(k, next[k]);
    }
    appliedVars.set(el, next);
}
export function clearPrecomputedStyle(el: HTMLElement): void {
    const prev = appliedVars.get(el);
    if (!prev)
        return;
    const style = el.style;
    for (const k in prev)
        style.removeProperty(k);
    appliedVars.delete(el);
}
