const chromeStyles = () => import("./shared-chrome-styles.ts");
const dateStyles = () => import("./shared-date-styles.ts");
const mediaStyles = () => import("./shared-media-styles.ts");
const WITHOUT_MEDIA = new Set([
    "affirmations", "local_4e904c2bdd61", "musicplayer", "focusmusic", "voice-notes",
    "universal", "local_e6f0a1fbb43c", "flowchart", "drawing", "flowcharts", "drawings",
    "local_31e06f7d89fe", "img", "vid", "local_ac7c16fba407", "todo", "grocery", "reminders", "tracker",
    "notes", "timer", "embed", "planner", "workout", "local_2e4b9cc2428b", "profile", "room",
    "local_665b7ab379f3", "nav"
]);
const DATE_BODIES = new Set(["local_e6f0a1fbb43c", "local_31e06f7d89fe", "img", "vid", "local_ac7c16fba407", "todo", "grocery", "reminders", "tracker", "planner", "nav"]);
export function withSharedBodyStyles<T>(load: () => Promise<T>, bodyKey?: string, dateFields = false): Promise<T> {
    return Promise.all([
        chromeStyles(),
        import("./shared-body-styles.ts"),
        dateFields || (bodyKey !== undefined && DATE_BODIES.has(bodyKey)) ? dateStyles() : undefined,
        bodyKey !== undefined && !WITHOUT_MEDIA.has(bodyKey) ? mediaStyles() : undefined,
        load()
    ]).then(([, , , , module]) => module);
}
export function withSharedChromeStyles<T>(load: () => Promise<T>): Promise<T> {
    return Promise.all([chromeStyles(), load()]).then(([, module]) => module);
}
export function withSharedDateStyles<T>(load: () => Promise<T>): Promise<T> {
    return Promise.all([dateStyles(), load()]).then(([, module]) => module);
}
export function withSharedMediaStyles<T>(load: () => Promise<T>): Promise<T> {
    return Promise.all([mediaStyles(), load()]).then(([, module]) => module);
}
