export async function imageDimensions(file: File): Promise<{
    width: number;
    height: number;
} | null> {
    const data = new DataView(await file.slice(0, 1024 * 1024).arrayBuffer()), length = data.byteLength;
    const text = (at: number, size: number) => at + size <= length ? Array.from({ length: size }, (_, i) => String.fromCharCode(data.getUint8(at + i))).join("") : "";
    if (length >= 24 && data.getUint32(0) === 0x89504e47 && data.getUint32(4) === 0x0d0a1a0a)
        return { width: data.getUint32(16), height: data.getUint32(20) };
    if (length >= 10 && /^GIF8[79]a$/.test(text(0, 6)))
        return { width: data.getUint16(6, true), height: data.getUint16(8, true) };
    if (length >= 26 && text(0, 2) === "BM") {
        const header = data.getUint32(14, true);
        if (header === 12)
            return { width: data.getUint16(18, true), height: data.getUint16(20, true) };
        if (header >= 40)
            return { width: data.getInt32(18, true), height: Math.abs(data.getInt32(22, true)) };
    }
    if (length >= 4 && data.getUint16(0) === 0xffd8) {
        let at = 2;
        while (at + 4 <= length && data.getUint8(at) === 0xff) {
            while (at < length && data.getUint8(at) === 0xff)
                at++;
            if (at + 3 > length)
                break;
            const marker = data.getUint8(at++);
            if (marker === 0xda || marker === 0xd9)
                break;
            if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8))
                continue;
            const size = data.getUint16(at);
            if (size < 2 || at + size > length)
                break;
            if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker) && size >= 7)
                return { width: data.getUint16(at + 5), height: data.getUint16(at + 3) };
            at += size;
        }
    }
    if (length >= 30 && text(0, 4) === "RIFF" && text(8, 4) === "WEBP") {
        const chunk = text(12, 4);
        const uint24 = (at: number) => data.getUint8(at) + data.getUint8(at + 1) * 256 + data.getUint8(at + 2) * 65536;
        if (chunk === "VP8X")
            return { width: uint24(24) + 1, height: uint24(27) + 1 };
        if (chunk === "VP8L" && data.getUint8(20) === 0x2f)
            return { width: (data.getUint8(21) | (data.getUint8(22) & 0x3f) << 8) + 1, height: ((data.getUint8(22) >> 6) | data.getUint8(23) << 2 | (data.getUint8(24) & 0xf) << 10) + 1 };
        if (chunk === "VP8 " && text(23, 3) === "\x9d\x01\x2a")
            return { width: data.getUint16(26, true) & 0x3fff, height: data.getUint16(28, true) & 0x3fff };
    }
    return null;
}
