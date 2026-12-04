export function readableColor(hex: string, surface: string, ratio = 4.6): string {
    if (!/^#[\da-f]{6}$/i.test(hex))
        return hex;
    const [r, g, b] = [1, 3, 5].map(i => {
        const n = parseInt(hex.slice(i, i + 2), 16) / 255;
        return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
    });
    const xyz = [.4124564 * r + .3575761 * g + .1804375 * b, .2126729 * r + .7151522 * g + .072175 * b, .0193339 * r + .119192 * g + .9503041 * b];
    const n = (v: number) => Number(v.toFixed(7));
    const y = n(xyz[1]);
    const light = `clamp(0, (${ratio} * (y + .05) - .05 - ${y}) / ${Math.max(.000001, n(1 - y))}, 1)`;
    const dark = `clamp(0, ((y + .05) / ${ratio} - .05) / ${Math.max(.000001, y)}, 1)`;
    const channels = xyz.map((v, i) => `calc(var(--ws-contrast-pole) * (${n(v)} + ${n([.95047, 1, 1.08883][i] - v)} * ${light}) + (1 - var(--ws-contrast-pole)) * ${n(v)} * ${dark})`);
    return `color(from ${surface} xyz-d65 ${channels.join(' ')})`;
}
