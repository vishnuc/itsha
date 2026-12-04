import { make, type El, type GeoKind, type Point, type Side } from "./doc.ts";
export const STARTERS = [
    { id: "process", name: "Basic process", icon: "rounded" },
    { id: "decision", name: "Yes / no decision", icon: "diamond" },
    { id: "user", name: "User flow", icon: "pill" },
    { id: "lanes", name: "Swimlanes", icon: "lines" },
    { id: "order", name: "Order fulfillment", icon: "subprocess" }
] as const;
export type StarterId = (typeof STARTERS)[number]["id"];
export function starter(id: StarterId, at: Point): El[] {
    const out: El[] = [];
    const node = (kind: GeoKind | "sticky" | "text", x: number, y: number, text: string, extra: Partial<El> = {}) => {
        const w = extra.w ?? (kind === "diamond" ? 150 : 140), h = extra.h ?? (kind === "diamond" ? 90 : 60);
        const e = make(kind, { x, y, w, h, text, ...extra });
        out.push(e);
        return e;
    };
    const link = (a: El, b: El, fromSide?: Side, toSide?: Side, text?: string) => { out.unshift(make("arrow", { from: a.id, to: b.id, fromSide, toSide, color: "gray", ...(text ? { text } : {}) })); };
    if (id === "process") {
        const a = node("pill", 0, 0, "Start", { color: "green" }), b = node("rounded", 220, 0, "Plan it"), c = node("rounded", 440, 0, "Do it"), d = node("pill", 660, 0, "Done", { color: "violet" });
        link(a, b, "r", "l");
        link(b, c, "r", "l");
        link(c, d, "r", "l");
    }
    else if (id === "decision") {
        const a = node("pill", 5, 0, "Start", { color: "green" });
        const q = node("diamond", 0, 130, "Is it ready?", { color: "yellow" });
        const yes = node("rounded", 260, 145, "Ship it", { color: "green" });
        const no = node("rounded", 5, 320, "Fix what's missing", { color: "red" });
        link(a, q, "b", "t");
        link(q, yes, "r", "l", "Yes");
        link(q, no, "b", "t", "No");
        link(no, q, "l", "l");
    }
    else if (id === "user") {
        const a = node("pill", 0, 0, "Visitor lands", { color: "teal" });
        const b = node("rounded", 220, 0, "Signs up");
        const c = node("diamond", 440, -15, "Email verified?", { color: "yellow", w: 160 });
        const d = node("rounded", 680, 0, "Dashboard", { color: "green" });
        const e = node("rounded", 450, 150, "Resend email", { color: "orange" });
        link(a, b, "r", "l");
        link(b, c, "r", "l");
        link(c, d, "r", "l", "Yes");
        link(c, e, "b", "t", "No");
        link(e, b, "l", "b");
    }
    else if (id === "order") {
        const a = node("pill", 0, 0, "Order received", { color: "green" });
        const b = node("subprocess", 220, 0, "Check inventory");
        const c = node("diamond", 440, -15, "In stock?", { color: "yellow" });
        const d = node("docs", 660, 0, "Pick & pack", { color: "teal" });
        const e = node("delay", 440, 160, "Wait for stock", { color: "orange" });
        const f = node("merge", 880, 0, "Dispatch", { color: "violet", h: 80 });
        const g = node("pill", 1100, 0, "Delivered", { color: "green" });
        link(a, b, "r", "l");
        link(b, c, "r", "l");
        link(c, d, "r", "l", "Yes");
        link(c, e, "b", "t", "No");
        link(e, d, "r", "b");
        link(d, f, "r", "l");
        link(f, g, "r", "l");
    }
    else {
        const lanes = ["Customer", "Team", "System"];
        lanes.forEach((name, i) => {
            out.push(make("section", { x: 0, y: i * 190, w: 760, h: 140, color: "gray", text: name }));
        });
        const a = node("rounded", 160, 40, "Places order", { color: "blue" });
        const b = node("rounded", 360, 230, "Reviews order", { color: "violet" });
        const c = node("rounded", 560, 420, "Sends receipt", { color: "teal" });
        const d = node("rounded", 560, 40, "Gets receipt", { color: "blue" });
        link(a, b, "r", "t");
        link(b, c, "r", "t");
        link(c, d, "t", "b");
    }
    const xs = out.filter(e => e.w).map(e => [e.x, e.x + e.w]).flat(), ys = out.filter(e => e.h).map(e => [e.y, e.y + e.h]).flat();
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const dx = Math.round(at.x - cx), dy = Math.round(at.y - cy);
    return out.map(e => e.kind === "arrow" ? e : { ...e, x: e.x + dx, y: e.y + dy });
}
