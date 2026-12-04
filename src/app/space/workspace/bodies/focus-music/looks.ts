import type { CSSProperties } from "react";
import type { FocusGenreId } from "../../audio/focus-music/genres.ts";
export type FocusPalette = {
    sky: readonly [
        string,
        string,
        string
    ];
    a: string;
    b: string;
    c: string;
    d: string;
};
export type FocusLook = {
    light: FocusPalette;
    dark: FocusPalette;
};
export const FOCUS_LOOKS: Record<FocusGenreId, FocusLook> = {
    study: {
        dark: { sky: ["#101824", "#1b2432", "#473527"], a: "#f2ad68", b: "#58708d", c: "#ffe9cc", d: "#d48d52" },
        light: { sky: ["#d4ccb8", "#e8dfd0", "#f4e9d6"], a: "#fff2d4", b: "#c8b99c", c: "#fff8eb", d: "#b8a07a" },
    },
    focus: {
        dark: { sky: ["#263954", "#354965", "#15252b"], a: "#8ca4c2", b: "#5d7a8e", c: "#d4e1f0", d: "#1c3338" },
        light: { sky: ["#d8d6d2", "#ebe3d8", "#7e8e7e"], a: "#f7ede0", b: "#cad4cc", c: "#fffaf2", d: "#4e6252" },
    },
    work: {
        dark: { sky: ["#1c1512", "#261d19", "#17110e"], a: "#f2a65a", b: "#d97a54", c: "#ffe8c8", d: "#6db8be" },
        light: { sky: ["#b59e83", "#d1be9f", "#8a6846"], a: "#ffe7bd", b: "#e6b87c", c: "#fff6e5", d: "#8ba69a" },
    },
    workout: {
        dark: { sky: ["#071832", "#263654", "#d97b4c"], a: "#f2945a", b: "#d96a54", c: "#ffd8b0", d: "#1b2c4a" },
        light: { sky: ["#4d6e80", "#b6b5aa", "#f5d7b0"], a: "#ffe2b5", b: "#e3b482", c: "#fff6e2", d: "#39525e" },
    },
    meditate: {
        dark: { sky: ["#2b2d47", "#232542", "#0f1426"], a: "#e6b992", b: "#9e8ec2", c: "#f2e6f5", d: "#212642" },
        light: { sky: ["#dfd0cf", "#efd9cc", "#647a78"], a: "#ffe3c9", b: "#e8c4be", c: "#fff8f0", d: "#4d6766" },
    },
    sleep: {
        dark: { sky: ["#02040f", "#070d2a", "#121b46"], a: "#dfe6ff", b: "#26346e", c: "#e9ecff", d: "#04071a" },
        light: { sky: ["#6f7ac0", "#9e93d0", "#dcb2c9"], a: "#fffaf0", b: "#8a8ed2", c: "#fff6ea", d: "#3f4488" },
    },
    rain: {
        dark: { sky: ["#142231", "#0b1520", "#05090f"], a: "#7fb2ff", b: "#ffae63", c: "#cfe4ff", d: "#03060a" },
        light: { sky: ["#dde4ea", "#bfcbd6", "#9eadbd"], a: "#6b95c6", b: "#f2b06a", c: "#ffffff", d: "#3b4f63" },
    },
    code: {
        dark: { sky: ["#0c121e", "#172233", "#1e2e3d"], a: "#63b8c9", b: "#9a7ec2", c: "#d8eef5", d: "#f0c88c" },
        light: { sky: ["#5d6f80", "#9fb0bd", "#c6d3d8"], a: "#8fc4cf", b: "#a9b7cc", c: "#f0f7fa", d: "#d6e0e6" },
    },
};
export function lookVars(genre: FocusGenreId): CSSProperties {
    const { light, dark } = FOCUS_LOOKS[genre];
    return { "--fl-s0": light.sky[1], "--fd-s0": dark.sky[1] } as CSSProperties;
}
