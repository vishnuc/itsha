export const RAIN_PACK_URL = "/m/app/audio/rain-pack-v3.m4a";
export type RainSampleEntry = {
    id: string;
    kind: "bed" | "thunder";
    at: number;
    dur: number;
};
export const RAIN_SAMPLES: readonly RainSampleEntry[] = [
    { id: "rain-roof", kind: "bed", at: 0.1, dur: 22.0 },
    { id: "rain-soft", kind: "bed", at: 22.2, dur: 22.0 },
    { id: "rain-leaves", kind: "bed", at: 44.3, dur: 22.0 },
    { id: "rain-heavy", kind: "bed", at: 66.4, dur: 14.4 },
    { id: "ocean", kind: "bed", at: 80.9, dur: 26.0 },
    { id: "fire", kind: "bed", at: 107.0, dur: 20.0 },
    { id: "water", kind: "bed", at: 127.1, dur: 18.0 },
    { id: "wind", kind: "bed", at: 145.2, dur: 13.8 },
    { id: "thunder_0", kind: "thunder", at: 159.1, dur: 11.0 },
    { id: "thunder_1", kind: "thunder", at: 170.2, dur: 11.0 },
    { id: "thunder_2", kind: "thunder", at: 181.3, dur: 11.0 },
    { id: "thunder_3", kind: "thunder", at: 192.4, dur: 11.0 },
    { id: "birds", kind: "bed", at: 203.6, dur: 26.0 },
    { id: "crickets", kind: "bed", at: 229.7, dur: 24.0 }
];
