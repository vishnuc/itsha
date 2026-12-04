export function useStreamingText(busy: boolean): {
    text: string;
    append: (delta: string) => void;
    clear: () => void;
} { return { text: '', append: (delta: string): void => { return undefined; }, clear: (): void => { return undefined; } }; }
