"use client";
type Mediabunny = typeof import("mediabunny");
type Host = typeof globalThis & {
    Mediabunny?: Mediabunny;
    MediabunnyMp3Encoder?: {
        registerMp3Encoder?: () => void;
    };
};
const src = "/vendor/mp3-encoder/1.63.0/mediabunny-mp3-encoder.min.js";
let ready: Promise<void> | undefined;
export function loadMp3Encoder(): Promise<void> {
    return ready ??= register().catch(cause => {
        throw new Error("MP3 export isn't available right now. Reload and try again, or choose WAV.", { cause });
    });
}
async function register(): Promise<void> {
    if (typeof document === "undefined")
        throw new Error("MP3 export needs a browser.");
    const host = globalThis as Host, previous = host.Mediabunny;
    host.Mediabunny = await import("mediabunny");
    try {
        await new Promise<void>((resolve, reject) => {
            const script = document.createElement("script");
            script.src = src;
            script.async = true;
            const nonce = document.querySelector<HTMLScriptElement>("script[nonce]")?.nonce;
            if (nonce)
                script.nonce = nonce;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error(`Could not load ${src}`));
            document.head.appendChild(script);
        });
        const register = host.MediabunnyMp3Encoder?.registerMp3Encoder;
        if (typeof register !== "function")
            throw new Error("The MP3 encoder module is unavailable.");
        register();
    }
    finally {
        if (previous)
            host.Mediabunny = previous;
        else
            delete host.Mediabunny;
    }
}
