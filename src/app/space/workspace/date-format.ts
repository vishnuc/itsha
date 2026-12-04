const cache = new Map<string, Intl.DateTimeFormat>();
export function formatDate(date: Date, options: Intl.DateTimeFormatOptions): string {
    const key = JSON.stringify(options);
    let format = cache.get(key);
    if (!format) {
        format = new Intl.DateTimeFormat(undefined, options);
        cache.set(key, format);
    }
    return format.format(date);
}
