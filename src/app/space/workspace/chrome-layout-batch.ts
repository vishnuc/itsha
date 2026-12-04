export type ChromeMeasure = () => void | (() => void);
const pending = new Set<ChromeMeasure>();
let frame = 0;
export function flushChromeMeasures() {
    if (frame)
        cancelAnimationFrame(frame);
    frame = 0;
    const reads = Array.from(pending);
    pending.clear();
    const writes = reads.map(read => read());
    for (const write of writes)
        if (typeof write === "function")
            write();
}
export function queueChromeMeasure(read: ChromeMeasure, initial = false) {
    pending.add(read);
    if (!initial && !frame)
        frame = requestAnimationFrame(flushChromeMeasures);
}
export function cancelChromeMeasure(read: ChromeMeasure) {
    pending.delete(read);
    if (!pending.size && frame) {
        cancelAnimationFrame(frame);
        frame = 0;
    }
}
