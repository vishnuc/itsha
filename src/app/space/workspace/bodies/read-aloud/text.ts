export type Phrase = {
    text: string;
    start: number;
};
export type Word = {
    start: number;
    end: number;
};
export function phrases(text: string, language = ""): Phrase[] {
    if (!text)
        return [];
    let segments: string[];
    try {
        segments = typeof Intl.Segmenter === "function"
            ? Array.from(new Intl.Segmenter(language || undefined, { granularity: "sentence" }).segment(text), s => s.segment)
            : text.match(/[^.!?。！？\n]+(?:[.!?。！？]+\s*|\n+|$)|[\s\S]/g) ?? [text];
    }
    catch {
        segments = [text];
    }
    const chunks: string[] = [];
    for (const segment of segments) {
        let rest = segment;
        while (rest.length > 320) {
            const space = rest.lastIndexOf(" ", 320);
            let end = space > 120 ? space + 1 : 320;
            if (/[\uD800-\uDBFF]/.test(rest[end - 1]))
                end--;
            chunks.push(rest.slice(0, end));
            rest = rest.slice(end);
        }
        if (rest)
            chunks.push(rest);
    }
    const packed: string[] = [];
    if (chunks.length > 3000) {
        let carry = "";
        for (const chunk of chunks) {
            if (carry.length + chunk.length > 320) {
                packed.push(carry);
                carry = "";
            }
            carry += chunk;
        }
        if (carry)
            packed.push(carry);
    }
    let start = 0;
    return (packed.length ? packed : chunks).map(text => { const part = { text, start }; start += text.length; return part; });
}
export function phraseAt(parts: Phrase[], offset: number): number {
    let lo = 0, hi = parts.length - 1;
    while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        if (parts[mid].start <= offset)
            lo = mid;
        else
            hi = mid - 1;
    }
    return lo;
}
export function wordAt(text: string, offset: number, language: string, length = 0): Word | null {
    if (offset < 0 || offset >= text.length)
        return null;
    try {
        if (typeof Intl.Segmenter === "function") {
            for (const word of new Intl.Segmenter(language || undefined, { granularity: "word" }).segment(text)) {
                if (word.index <= offset && word.index + word.segment.length > offset && word.isWordLike)
                    return { start: word.index, end: word.index + word.segment.length };
            }
        }
    }
    catch { }
    if (/\s/.test(text[offset]))
        return null;
    if (length > 0 && length <= 64 && !/\s/.test(text.slice(offset, offset + length)))
        return { start: offset, end: Math.min(text.length, offset + length) };
    const before = text.slice(0, offset).match(/\S*$/)?.[0].length ?? 0;
    const after = text.slice(offset).match(/^\S*/)?.[0].length ?? 1;
    return { start: offset - before, end: offset + after };
}
export function languageName(code: string): string {
    if (!code)
        return "No device voices";
    try {
        return new Intl.DisplayNames(undefined, { type: "language" }).of(code.replace(/_/g, "-")) ?? code;
    }
    catch {
        return code;
    }
}
export function estimate(text: string, rate: number): string {
    const words = text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
    const cjk = text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu)?.length ?? 0;
    const minutes = Math.ceil((words + cjk / 2) / (170 * rate));
    return minutes <= 1 ? "Under 1 min" : `About ${minutes} min`;
}
