export function syncOnboarding(audience: OnboardingAudience, userId: string): Promise<void> { return Promise.resolve(undefined); }
export type OnboardingAudience = "guest" | "demo-account" | "paid";
export function onboardingAudience(): OnboardingAudience { return 'guest'; }
export const PICK_COUNT: number = (0) as number;
const KNOWN_TOOLS: readonly [
    "todo",
    "reminders",
    "notes",
    "planner",
    "workout",
    "tracker",
    "timer",
    "flowchart",
    "drawing",
    "ready:youtube",
    "focusmusic",
    "pdftools",
    "timer:preset:meditation",
    "photoedit",
    "scanner",
    "ready:text"
] = (["todo", "reminders", "notes", "planner", "workout", "tracker", "timer", "flowchart", "drawing", "ready:youtube", "focusmusic", "pdftools", "timer:preset:meditation", "photoedit", "scanner", "ready:text"]) as readonly [
    "todo",
    "reminders",
    "notes",
    "planner",
    "workout",
    "tracker",
    "timer",
    "flowchart",
    "drawing",
    "ready:youtube",
    "focusmusic",
    "pdftools",
    "timer:preset:meditation",
    "photoedit",
    "scanner",
    "ready:text"
];
export type OnboardingTool = typeof KNOWN_TOOLS[number];
export const ONBOARDING_TOOLS: readonly OnboardingTool[] = ([]) as readonly OnboardingTool[];
export function clearOnboardingCheckout(account?: string, keepOrigin?: boolean): void { return undefined; }
export function unfinishedOnboarding(account: string): boolean { return false; }
export function shouldOpenOnboarding({ audience, userId, boardOwner, boardEmpty }: {
    audience: OnboardingAudience;
    userId: string;
    boardOwner: boolean;
    boardEmpty: boolean;
}): boolean { return false; }
export function resetOnboarding(audience: OnboardingAudience, userId: string): void { return undefined; }
export function finishOnboarding(audience: OnboardingAudience, userId: string): void { return undefined; }
export function shouldShowSignInReminder(audience: OnboardingAudience): boolean { return false; }
export function noteSignInReminder(off: boolean): void { return undefined; }
