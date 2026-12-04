const LAST_IDENTITY = "itsha-guest-last";
export const DEMO_STORES = "itsha-guest-stores";
const LEGACY_DEMO_ACCOUNT = "itsha-demo-import-account";
const SIGNUP_HERE = "itsha-demo-signup-at";
const SIGNUP_WINDOW_MS = 60 * 60 * 1000;
const read = (key: string): string | null => {
    try {
        return localStorage.getItem(key);
    }
    catch {
        return null;
    }
};
export const previousDemoIdentity = () => read(LAST_IDENTITY);
export const demoStoreKey = (accountId: string) => accountId ? `acct:${accountId}` : "main";
export function demoStores(): string[] {
    try {
        const list = JSON.parse(read(DEMO_STORES) ?? "[]");
        return Array.isArray(list) ? list.filter((k): k is string => typeof k === "string") : [];
    }
    catch {
        return [];
    }
}
export function noteDemoStore(key: string, present: boolean) {
    const list = demoStores().filter(k => k !== key);
    if (present)
        list.push(key);
    try {
        localStorage.setItem(DEMO_STORES, JSON.stringify(list));
    }
    catch { }
}
export const hasOwnDemo = (accountId: string) => demoStores().includes(demoStoreKey(accountId));
export function noteDemoIdentity(accountId: string) {
    try {
        localStorage.setItem(LAST_IDENTITY, accountId || "anon");
        localStorage.removeItem(LEGACY_DEMO_ACCOUNT);
    }
    catch { }
}
export function cameFromAnonymousDemo(): boolean {
    if (read(LAST_IDENTITY) === "anon")
        return true;
    try {
        return new URLSearchParams(location.search).get("import") === "1";
    }
    catch {
        return false;
    }
}
export function noteSignupHere() {
    try {
        localStorage.setItem(SIGNUP_HERE, String(Date.now()));
    }
    catch { }
}
export async function claimDemo(userId: string): Promise<void> {
    const { openGuestStore } = await import("../../../local/adapters/unit_100dedbde118171d.ts");
    await openGuestStore(userId, true);
}
export function demoBelongsTo(opened: "own" | "moved" | "fresh", newAccount: boolean): boolean {
    if (opened === "own")
        return true;
    const at = Number(read(SIGNUP_HERE));
    return opened === "moved" && newAccount && at > 0 && Date.now() - at < SIGNUP_WINDOW_MS;
}
export function releaseDemo() {
    try {
        localStorage.removeItem(SIGNUP_HERE);
    }
    catch { }
}
