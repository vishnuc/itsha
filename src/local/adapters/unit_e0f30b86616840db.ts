import { type Local_ad5f9d9d307f, type Preferences } from "./unit_8636b9f6e4887382.ts";
export type Local_a46087ece064 = {
    id: string;
    label: string;
    provider?: string;
    description: string;
    available: boolean;
    local_03a7370cf96e: number;
    local_4842f7855478?: number;
    source: string;
    maxSeconds: number;
};
export function local_a477d3c11a6b(): Promise<Local_a46087ece064[]> { return Promise.resolve([]); }
export const local_29bbf7276afd: (n: number) => string = ((n: number): string => { return ''; });
export function chosenVoice(voices: Local_a46087ece064[], prefs: Preferences): Local_a46087ece064 | undefined { return undefined; }
export function useVoiceChoice(passive?: boolean): {
    voices: Local_a46087ece064[];
    voice: Local_a46087ece064 | undefined;
    voiceId: string;
    error: string;
} { return { voices: [], voice: undefined, voiceId: '', error: '' }; }
export function local_bdcfdd021d4a(local_9372c470eead?: Local_ad5f9d9d307f): string { return ''; }
export function local_dc84271f5dbb(local_9372c470eead?: Local_ad5f9d9d307f): "Price unavailable" | import("react").FunctionComponentElement<{
    amount: string;
    approx?: boolean;
    per?: string;
    words?: string;
    meterOverride?: import("./unit_839a028c80d3a51c.ts").Local_e1161fb8baf1;
    className?: string;
}> { return "Price unavailable"; }
export function local_f8b29ab352dd(): {
    local_8edcc26c0f6c: Local_ad5f9d9d307f[];
    voices: Local_a46087ece064[];
    prefs: Preferences;
    defaultText: string;
    voiceId: string;
    voice: Local_a46087ece064 | undefined;
    error: string;
} { return { local_8edcc26c0f6c: [], voices: [], prefs: {} as Preferences, defaultText: '', voiceId: '', voice: undefined, error: '' }; }
