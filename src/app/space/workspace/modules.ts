import { OSS_ALLOWED } from "../../../oss-flags.ts";
import { MAIL_PROVIDERS } from "../../../lib/mail/providers.ts";
import { MAKERS } from "./tools.ts";
import { LOCAL_UTILITIES } from "./local-utilities.ts";
import { FOCUS_MUSIC_ICON } from "./audio/focus-music/genres.ts";
import { Local_11486ab54527, local_c62cefd99018 } from "../../../local/adapters/unit_b8b762af59134be7.ts";
import { local_9d2a3d346aa0 } from "../../../local/adapters/unit_a6f9677d666480f5.ts";
export type ModuleDef = {
    key: string;
    name: string;
    cat: string;
    icon: string;
    available: boolean;
    single?: boolean;
};
export const MODULES_ALL: ModuleDef[] = ([
    ...MAKERS.map(m => ({ key: m.base, name: m.label, icon: m.icon, cat: "Others", available: true })),
    ...LOCAL_UTILITIES.map(({ key, name, icon }) => ({ key, name, icon, cat: "Others", available: true })),
    { key: "affirmations", name: "Voice affirmations", cat: "Others", available: true, icon: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8" },
    { key: "musicplayer", name: "Music player", cat: "Others", available: true, icon: "M9 18V6l10-2v12M9 18a3 3 0 1 1-3-3h3M19 16a3 3 0 1 1-3-3h3" },
    { key: "focusmusic", name: "Background music", cat: "Others", available: true, single: true, icon: FOCUS_MUSIC_ICON },
    { key: "universal", name: "Universal input", cat: "Others", available: true, single: true, icon: "M4 5h16v10H4zM8 9h5M12 15v4M5 21v-2h14v2" },
    { key: "mail", name: "Mail", cat: "Others", available: true, single: true, icon: "M3 5h18v14H3zM3 5l9 8 9-8" },
    { key: "flowchart", name: "Flowchart", cat: "Others", available: true, icon: "M3 3h6v6H3zM15 15h6v6h-6zM9 6h9v9M15 12l3 3 3-3" },
    { key: "drawing", name: "Drawing", cat: "Others", available: true, icon: "M4 20l1-6L16 3l5 5L10 19zM13 6l5 5" },
    { key: "ready", name: "Ready-made tool", cat: "Others", available: true, icon: "M4 4h16v16H4zM8 9h8M8 13h8M8 17h4" },
    { key: "flowcharts", name: "Flowchart", cat: "Others", available: true, icon: "M3 3h6v6H3zM15 15h6v6h-6zM9 6h9v9M15 12l3 3 3-3" },
    { key: "drawings", name: "Drawing", cat: "Others", available: true, icon: "M4 20l1-6L16 3l5 5L10 19zM13 6l5 5" },
    { key: "ebooks", name: "Ebook", cat: "Others", available: true, icon: "M5 3h9l5 5v13H5zM14 3v5h5M8 12h8M8 16h6" },
    { key: "youtubes", name: "YouTube", cat: "Others", available: true, icon: "M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM10 8l6 4-6 4z" },
    { key: "images", name: "Image", cat: "Others", available: true, icon: "M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M15 8h.01" },
    { key: "texts", name: "Text", cat: "Others", available: true, icon: "M4 7V4h16v3M12 4v16M8 20h8" },
    { key: "today", name: "Today", cat: "Training", available: true, single: true,
        icon: "M12 3v3M12 21v-3M3 12h3M21 12h-3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8" },
    { key: "workout", name: "Workout", cat: "Productivity", available: true,
        icon: "M4 9v6M20 9v6M7 6v12M17 6v12M7 12h10" },
    { key: "exercises", name: "Exercise Library", cat: "Training", available: true,
        icon: "M4 6h16M4 12h16M4 18h10" },
    { key: "programs", name: "Programs", cat: "Training", available: true,
        icon: "M5 4h11l3 3v13H5zM8 9h6M8 13h8M8 17h5" },
    { key: "timer", name: "Timer", cat: "Productivity", available: true,
        icon: "M12 8v4l3 2M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M9 2h6" },
    { key: "progress", name: "Progress", cat: "Insights", available: true,
        icon: "M4 18l5-6 3 2 8-9M15 5h5v5" },
    { key: "metrics", name: "Body Metrics", cat: "Insights", available: true,
        icon: "M5 20V10M12 20V4M19 20v-7" },
    { key: "streaks", name: "Streaks", cat: "Insights", available: true,
        icon: "M12 3c3 4 5 6 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3s1-4 1-8" },
    { key: "history", name: "Session History", cat: "Insights", available: true,
        icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h3" },
    { key: "music", name: "Music", cat: "Media", available: true,
        icon: "M9 18V6l10-2v12M9 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0M19 16a2 2 0 1 1-4 0 2 2 0 0 1 4 0" },
    { key: "videos", name: "Videos", cat: "Media", available: true,
        icon: "M4 6h11v12H4zM15 10l5-3v10l-5-3" },
    { key: "calendar", name: "Calendar", cat: "Productivity", available: true,
        icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2" },
    { key: "notes", name: "Notes", cat: "Productivity", available: true,
        icon: "M6 4h9l3 3v13H6zM9 10h6M9 14h6M9 18h3" },
    { key: "tracker", name: "Tracker", cat: "Insights", available: true,
        icon: "M4 19V5M4 19h16M8 15l3.5-4 3 2L20 6" },
    { key: "planner", name: "Planner", cat: "Productivity", available: true,
        icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 14h2M13 14h2M9 18h2" },
    { key: "embed", name: "Media", cat: "Media", available: true,
        icon: "M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M15 8h.01" },
    { key: "goals", name: "Goals", cat: "Productivity", available: true,
        icon: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 11v2" },
    { key: "todo", name: "To-do", cat: "Productivity", available: true,
        icon: "M4 7l2 2 3-4M4 17l2 2 3-4M13 8h7M13 17h7" },
    { key: "grocery", name: "Grocery List", cat: "Productivity", available: true,
        icon: "M3 4h2l2.4 11h11.2L21 7H6M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2M17 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2" },
    { key: "reminders", name: "Reminders", cat: "Productivity", available: true,
        icon: "M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4" },
    { key: "nav", name: "Library", cat: "Others", available: false, icon: "M4 4h4v16H4zM10 4h4v16h-4zM15.5 5.2l3.4-.9 3.6 14.5-3.4.9z" },
    { key: "coach", name: "Coach", cat: "Productivity", available: false,
        icon: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M5 20a7 7 0 0 1 14 0" }
]).filter(m => OSS_ALLOWED(m.key));
export const MODULES = MODULES_ALL.filter((m) => m.available);
export const CATS = ["All", ...new Set(MODULES.map((m) => m.cat))];
export const baseKey = (k: string): string => { const i = k.indexOf(":"); return i < 0 ? k : k.slice(0, i); };
export const toolOf = (k: string): string | null => { const i = k.indexOf(":"); return i < 0 ? null : k.slice(i + 1) || null; };
export const byKey = (k: string): ModuleDef | null => {
    const b = baseKey(k), module = MODULES_ALL.find(m => m.key === b);
    if (!module)
        return null;
    const provider = b === "mail" ? MAIL_PROVIDERS.find(p => p.id === toolOf(k)) : null;
    if (provider)
        return { ...module, name: provider.id === "other" ? "Other email" : provider.name };
    const id = b === "local_d4f0bc5a29de" ? local_c62cefd99018(toolOf(k) ?? "") : null;
    if (id)
        return { ...module, name: Local_11486ab54527[id] };
    const app = b === "local_98d4c9cb1e33" ? local_9d2a3d346aa0(toolOf(k)) : null;
    return app ? { ...module, name: app.label, icon: app.icon } : module;
};
