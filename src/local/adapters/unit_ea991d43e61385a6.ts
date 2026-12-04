import { OSS_ALLOWED } from "../../oss-flags.ts";
export { GUEST_ID } from "./unit_fe4abd1a6f7d8503.ts";
export { isViewOnly } from "../../app/space/workspace/view-only.ts";
type GateKind = "local_32e83e92d45d" | "signup" | "app-limit" | "leave" | "info" | "lapsed";
export type GateApp = {
    name: string;
    description: string;
};
export type GateFeature = "app-limit" | "space" | "share" | "local_2e4b9cc2428b" | "pictures" | "notifications" | "assets" | "activity" | "account" | "profile" | "templates" | "local_e6f0a1fbb43c" | "fallback";
export type GateReason = GateFeature | {
    freeLimit: {
        limit?: "spaces" | "apps" | "items";
        used?: number;
        max?: number;
    };
} | {
    app: GateApp;
} | {
    paidLimit: {
        message: string;
        plan: "plus" | "pro" | null;
    };
};
export const isDemoSignedIn: () => boolean = () => false;
export const isGuest: () => boolean = () => true;
export function openGate(kind: GateKind, reason?: GateReason): void { return undefined; }
export const loginHref: () => string = () => 'https://itsha.com';
export const paidPlan: () => "plus" | "pro" | null = () => null;
export const isFreeAccount: () => boolean = () => false;
export const isLapsedAccount: () => boolean = () => false;
export function readPlan(): void { return undefined; }
export const local_9c67b2d6160f: () => boolean = () => true;
export const autoBotPage: () => boolean = () => false;
export function local_2c187b12a567(): boolean { return true; }
export function blockViewOnly(): boolean { return false; }
export const tabsIn: (panels: readonly {
    tabs: readonly {
        w: string;
    }[];
}[]) => number = panels => panels.reduce((sum, p) => sum + p.tabs.length, 0);
export function blockFreeTabs(before: number, after: number, reason?: GateFeature): boolean { return false; }
export function blockGuest(reason?: GateFeature): boolean { return !['space', 'templates', 'app-limit'].includes(reason ?? 'fallback'); }
export function widgetGate(key: string): GateKind | null { return OSS_ALLOWED(key) ? null : 'signup'; }
export function demoNeedsPlan(key?: string): boolean { return !!key && !OSS_ALLOWED(key); }
export function blockWidget(key: string, app?: GateApp): boolean { return !OSS_ALLOWED(key); }
export function menuGateReason(view: string | undefined): GateFeature { return 'fallback'; }
export function blockMenuView(view: string | undefined, reason?: GateFeature): boolean { return ['account', "local_0c95c7ece1ce", 'profile', "local_3e860f41a5ea", "local_e3c260f121aa", 'assets', 'activity', 'notifications', 'support'].includes(view ?? ''); }
export function markPlanResponse(response: Response): boolean { return false; }
export function observePlanRefusals(): void { return undefined; }
export function handlePlanRefusal(status: number, body: {
    code?: string;
    error?: string;
    limit?: "spaces" | "apps" | "items";
    used?: number;
    max?: number;
    data?: {
        code?: string;
        limit?: "spaces" | "apps" | "items";
        used?: number;
        max?: number;
    };
} | null, path?: string): boolean { return false; }
