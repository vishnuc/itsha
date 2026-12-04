import { OSS_ALLOWED } from "../../../oss-flags.ts";
import { MAIL_PROVIDERS } from "../../../lib/mail/providers.ts";
import { Local_bd975f18c271 } from "../../../local/adapters/unit_8d4d634ab5cefb83.ts";
import { Local_cf404fcc855e } from "../../../local/adapters/unit_b235d1ca4bb3f890.ts";
import { local_2c24f1ad554a } from "../../../local/adapters/unit_ccf28b7de106210a.ts";
import { baseKey, byKey } from "./modules.ts";
import { LOCAL_UTILITIES, LOCAL_UTILITY_KEYS, LOCAL_UTILITY_FAMILIES } from "./local-utilities.ts";
import type { WidgetId } from "./widgets/widget-set-schema.ts";
import { MAKERS, CUSTOM_PRESET, DEFAULT_PRESET, KIND_ICON, LEGACY_KEYS, PROFILE_CARD_PRESET, REMINDER_PRESETS, UNIVERSAL_INPUT_PRESET, createKey, isCreateFormKind, legacyDocKind, offeredPresets, presetIn, presetKey, toolIcon, toolKey, type ToolSummary, type Preset, type ToolKind } from "./tools.ts";
export type PickerCategory = "Others" | "Local_7520d9e41447" | "Logs" | "Trackers" | "Planners" | "Reminders" | "To-do" | "Notes" | "Timers" | "Study" | "Local_f1b7505afa5c" | "Local_913101023d6a" | "Media" | "Widgets";
export const PICKER_CATEGORIES: PickerCategory[] = ["Logs", "Trackers", "Planners", "Reminders", "To-do", "Notes", "Timers", "Local_f1b7505afa5c", "Local_913101023d6a", "Others"];
const WIDGETS_ICON = "M4 9h11v11H4zM18 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z";
export const CATEGORY_INFO: Record<PickerCategory, {
    description: string;
    icon: string;
    types: string[];
}> = {
    "Local_7520d9e41447": { description: "Local_64bbd24ca58c", icon: "M20 15a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z", types: ["Local_eb56412e5f98", "Connected apps"] },
    Logs: { description: "Capture what happened. Enter it once, see it everywhere.", icon: "M6 3h12v18H6zM9 7h6M9 11h6M9 15h3", types: ["Simple dated list", "Structured entries", "Timeline"] },
    Trackers: { description: "See your progress, patterns, and small wins.", icon: "M4 19V5M4 19h16M7 14l4-4 4 2 5-7", types: ["Simple counter", "Goal & progress ring", "Trends & charts"] },
    Planners: { description: "Make room for what comes next.", icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2", types: ["Simple list", "Day / week calendar", "Detailed schedule"] },
    Reminders: { description: "A gentle nudge at the right time.", icon: "M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4", types: ["One-time", "Repeating schedule", "Snooze & history"] },
    "To-do": { description: "From a quick errand to a bigger project.", icon: "M4 7l2 2 3-4M4 17l2 2 3-4M13 8h7M13 17h7", types: ["Checklist", "Sections & priorities", "Board"] },
    Notes: { description: "Capture ideas, collect important information, and organize it in pages or sheets.", icon: "M5 3h14v13l-5 5H5zM14 21v-5h5M8 7h8M8 11h6", types: ["Sticky note", "Pages", "Structured template", "Sheet notes"] },
    Timers: { description: "Find your focus. Set your own pace.", icon: "M12 8v4l3 2M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M9 2h6", types: ["Countdown", "Stopwatch", "Intervals & rounds"] },
    Study: { description: "Read and learn alongside your notes and apps.", icon: "M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1ZM12 6v14", types: ["Compact card", "Expanded view"] },
    Local_f1b7505afa5c: { description: "Local_ea135d82815d", icon: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 5", types: ["Local_bd104d1b98d0", "Local_895ce927db2e", "Local_28c7d3f8b75d", "Local_3f83859d3774", "Profile card"] },
    Local_913101023d6a: { description: "Not available in this edition.", icon: "M12 3l2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z", types: ["Avatar & name", "Prompt", "Local_5e2c614c23f0"] },
    Others: { description: "Apps for your Space.", icon: "M4 4h16v16H4zM8 9h8M8 13h8", types: ["Ebook", "YouTube", "Image", "Text", "Flowchart", "Drawing", ...MAKERS.map(m => m.label), ...LOCAL_UTILITIES.map(u => u.name)] },
    Media: { description: "Images, videos, music, and useful embeds.", icon: "M9 18V6l10-2v12M9 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0M19 16a2 2 0 1 1-4 0 2 2 0 0 1 4 0", types: ["Library", "Player"] },
    Widgets: { description: "Small helpers that float over every Space and tab.", icon: WIDGETS_ICON, types: ["Universal input", "Itsha", "Focus timer"] },
};
export type PickerItem = {
    id: string;
    name: string;
    category: PickerCategory;
    sub: string;
    description: string;
    runtimeKey?: string;
    preset?: string;
    kind?: ToolKind;
    charts?: boolean;
    custom?: boolean;
    types?: string[];
    keywords?: string;
    widget?: WidgetId;
};
const item = (category: PickerCategory, sub: string, name: string, description: string, runtimeKey?: string, charts = false): PickerItem => ({ id: `${category}/${name}`, category, sub, name, description, runtimeKey, charts });
const ITSHA_WIDGET_LINE = "Ask Itsha from anywhere, in one tap.";
const FOCUS_WIDGET_LINE = "A countdown that keeps running as you work.";
const MAKER_CARDS = MAKERS.map(m => ({ id: m.kind, name: m.label, line: m.line, group: m.section }));
const MAIL_CARDS = MAIL_PROVIDERS.map(p => ({ id: `mail:${p.id}`, name: p.id === "other" ? "Other email" : p.name, line: p.id === "other" ? "Any mail server with IMAP." : `Read your ${p.name.replace(/ Mail$/, "")} inbox.`, runtimeKey: `mail:${p.id}`, keywords: `${p.name} mail email inbox imap` }));
const ALL_PICKER_ITEMS: PickerItem[] = [
    { ...item("Planners", "Home & life", "Wedding planner", "A checklist, budget and guests for your big day."), preset: "wedding", kind: "planner" },
    ...MAKER_CARDS.map(c => ({ ...item("Others", c.group === "design" ? "Design" : "Documents", c.name, c.line, `ready:${c.id}`), ...(c.id === "websnippet" ? { keywords: "html css javascript js code sandbox website mini web module" } : {}) })),
    ...LOCAL_UTILITIES.map(c => ({ ...item("Others", c.section === "editors" ? "Editors" : c.section === "converters" ? "Converters" : c.section === "study" ? "Study" : "Utilities", c.name, c.line, c.key), keywords: c.keywords })),
    item("Others", "Create", "Flowchart", "Connected shapes, decisions, and workflows", "flowchart"),
    item("Others", "Create", "Drawing", "Freehand, shapes, text, and images", "drawing"),
    item("Others", "Create", "Voice affirmations", "Your voice, on repeat. A little calm.", "affirmations"),
    { ...item("Others", "Create", "Music player", "Your own music, on any device, even offline.", "musicplayer"), keywords: "music songs mp3 audio player playlist tracks offline listen" },
    { ...item("Others", "Create", "Background music", "Endless music for work, study and rest.", "focusmusic"), keywords: "background music focus music study work workout gym meditation meditate sleep coding concentration deep work lofi lo-fi beats jazz cafe café house ambient piano synthwave rain thunder singing bowls background calm instrumental endless relax live stream" },
    { ...item("Logs", "Health & food", "Food diary", "Dated meal notes, grouped by meal"), kind: "tracker", preset: "food" },
    { ...item("Logs", "Health & food", "Water log", "A quick entry for every drink", undefined, true), kind: "tracker", preset: "water" },
    { ...item("Logs", "Health & food", "Weight & measurements", "Weigh-ins in kg. Choose Body measurements in Tracker for cm.", undefined, true), name: "Weight log", keywords: "weight measurements body kg cm", kind: "tracker", preset: "weight" },
    { ...item("Logs", "Health & food", "Sleep log", "Bedtime, wake time, and quality", undefined, true), kind: "tracker", preset: "sleep" },
    { ...item("Logs", "Health & food", "Mood log", "Check in with how you feel", undefined, true), kind: "tracker", preset: "mood" },
    { ...item("Logs", "Fitness & learning", "Walking & running", "Distance in km, with dated route notes", undefined, true), kind: "tracker", preset: "steps" },
    { ...item("Logs", "Fitness & learning", "Study log", "Minutes by subject, with session notes", undefined, true), kind: "tracker", preset: "study" },
    { ...item("Logs", "Fitness & learning", "Reading log", "Pages read, with a note about the book", undefined, true), kind: "tracker", preset: "reading" },
    { ...item("Logs", "Daily life", "Daily activity", "What happened in your day"), kind: "tracker", preset: "dailyactivity" },
    { ...item("Trackers", "Health", "Water tracker", "Every glass toward a daily goal", undefined, true), preset: "water" },
    { ...item("Trackers", "Health", "Weight tracker", "Your weight trend, toward a goal weight", undefined, true), preset: "weight" },
    { ...item("Trackers", "Health", "Body measurements", "Waist, hips, chest — each with its own trend", undefined, true), preset: "measurements" },
    { ...item("Trackers", "Health", "Sleep tracker", "Bedtime to wake-up, and how it felt", undefined, true), preset: "sleep" },
    { ...item("Trackers", "Health", "Mood tracker", "One face a day; a calendar of color", undefined, true), preset: "mood" },
    { ...item("Trackers", "Health", "Period & symptoms", "Tick period days and symptoms privately", undefined, true), preset: "cycle" },
    { ...item("Trackers", "Fitness", "Walk & run", "Distance a day, against a weekly goal", undefined, true), preset: "steps" },
    { ...item("Trackers", "Fitness", "Active days", "Tick the days you move", undefined, true), preset: "active" },
    { ...item("Trackers", "Habits & learning", "Habit tracker", "Each habit with its own streak", undefined, true), preset: "habits" },
    { ...item("Trackers", "Habits & learning", "Mindful minutes", "A few quiet minutes a day", undefined, true), preset: "mindful" },
    { ...item("Trackers", "Habits & learning", "Reading progress", "Pages read, day by day", undefined, true), preset: "reading" },
    { ...item("Trackers", "Habits & learning", "Books this year", "Every finished book, against a yearly goal", undefined, true), preset: "books" },
    { ...item("Trackers", "Habits & learning", "Study hours", "Focus time by subject", undefined, true), preset: "study" },
    { ...item("Trackers", "Money", "Expenses", "What you spent, by category", undefined, true), preset: "expenses" },
    { ...item("Trackers", "Money", "Monthly budget", "What’s left this month, and a daily allowance", undefined, true), preset: "budget" },
    { ...item("Trackers", "Money", "Savings goal", "Put money aside toward a target", undefined, true), preset: "savings" },
    { ...item("Trackers", "Everyday", "Counter", "One big number. Tap to count", undefined, true), preset: "counter" },
    { ...item("Trackers", "Everyday", "Daily limit", "Stay under a number a day", undefined, true), preset: "limit" },
    { ...item("Planners", "Your time", "Weekly planner", "Plan the week ahead, week by week"), preset: "week" },
    { ...item("Planners", "Your time", "Daily planner", "Your day in four parts, with times"), preset: "day" },
    { ...item("Planners", "Your time", "Calendar planner", "Your month at a glance"), preset: "calendar" },
    { ...item("Planners", "Work", "Social media planner", "Plan posts for every network on a calendar"), preset: "content" },
    { ...item("Planners", "Home & life", "Meal planner", "Breakfast, lunch and dinner for this week"), preset: "meals" },
    { ...item("Planners", "Home & life", "Travel planner", "Your trip, day by day"), preset: "trip" },
    { ...item("Planners", "Home & life", "Event planner", "Everything before the big day, counted down"), preset: "event" },
    { ...item("Planners", "Home & life", "Budget planner", "Your month in groups: income, bills, everyday, savings"), preset: "budgetplan" },
    { ...item("Planners", "Work", "Project planner", "To do, doing, done, with due dates"), preset: "projectplan" },
    { ...item("Planners", "Training", "Workout planner", "Workouts on the days you train, with a rest timer"), kind: "workout", preset: "weekly" },
    ...REMINDER_PRESETS.map(p => ({ id: `reminder-${p.id}`, name: p.name, category: "Reminders" as const, sub: "Ready-made", description: p.description, preset: p.id, kind: "reminder" as const })),
    { ...item("To-do", "Everyday", "Tasks", "Tick things off. The plain list"), preset: "general" },
    { ...item("To-do", "Everyday", "Grocery", "Quantities beside each item, tick as you shop"), preset: "grocery" },
    { ...item("To-do", "Everyday", "Packing", "Progress as you pack, one-tap reset for the next trip"), preset: "packing" },
    { ...item("To-do", "Work & study", "Study", "Assignments, steps and reference links"), preset: "assignments" },
    { ...item("To-do", "Work & study", "Project", "To do, Doing, Done. Move lines between sections"), preset: "project" },
    { ...item("To-do", "Everyday", "Routine", "Chores that come back: ticks clear every day"), preset: "chores" },
    { ...item("Notes", "Quick capture", "Sticky notes", "A small thought, always in sight"), preset: "sticky" },
    { ...item("Notes", "Quick capture", "Notes", "A clean page for your ideas"), preset: "pages" },
    { ...item("Notes", "Quick capture", "Voice notes", "Record a thought; each recording is its own note"), preset: "voice" },
    { ...item("Notes", "Quick capture", "Checklists", "Tickable steps and reference lists"), preset: "checklists" },
    { ...item("Notes", "Quick capture", "Bookmarks", "Save links with a little context"), preset: "bookmarks" },
    { ...item("Notes", "Organized notes", "Daily journal", "Make a little room for reflection"), preset: "journal" },
    { ...item("Notes", "Organized notes", "Study notes", "Summary, questions, to review"), preset: "study" },
    { ...item("Notes", "Organized notes", "Meeting notes", "Decisions, actions, notes"), preset: "meeting" },
    { ...item("Notes", "Organized notes", "Recipe cards", "Ingredients and steps, every time"), preset: "recipe" },
    { ...item("Notes", "Organized notes", "Sheet notes", "One table for details, comparisons or links"), preset: "sheets" },
    { ...item("Notes", "Organized notes", "Web clippings", "An excerpt with its source and your context"), preset: "clippings" },
    { ...item("Timers", "Focus", "Pomodoro", "Focus, take a break, repeat", undefined, true), preset: "pomodoro" },
    { ...item("Timers", "Focus", "Reading timer", "Set aside time for a good book", undefined, true), preset: "reading" },
    { ...item("Timers", "Focus", "Study timer", "A focused session for your studies", undefined, true), preset: "study" },
    { ...item("Timers", "Fitness & everyday", "HIIT / Tabata", "Work, rest, and repeat for rounds", undefined, true), preset: "hiit" },
    { ...item("Timers", "Fitness & everyday", "Rest timer", "Ninety seconds between sets"), preset: "rest" },
    { ...item("Timers", "Fitness & everyday", "Countdown", "A simple timer for anything"), preset: "countdown" },
    { ...item("Timers", "Fitness & everyday", "Stopwatch", "Count up until you stop it"), preset: "stopwatch" },
    { ...item("Timers", "Fitness & everyday", "Flip clock", "A big flip-style countdown or count-up, full screen"), preset: "flip-clock" },
    { ...item("Timers", "Fitness & everyday", "Meditation timer", "A quiet moment on your terms", undefined, true), preset: "meditation" },
    { ...item("Media", "Images", "Image", "A picture, a moodboard, a slideshow"), preset: "image" },
    { ...item("Media", "Video", "YouTube", "Keep a lesson or a video beside your apps"), preset: "youtube" },
    { ...item("Notes", "Inspiration", "Motivation Quotes", "Keep your own quotes, attribution and context"), preset: "quotes", types: ["Your own quotes", "Attribution", "Search & pin"] },
    { ...item("Notes", "Quick capture", "Text Block", "Display a message, instructions, or a heading"), kind: "text", preset: "blank", types: ["Plain text", "Formatted text", "Heading / callout"] },
    { ...item("Media", "Embeds", "Web page", "A page you want in sight"), preset: "web" },
    { ...item("Study", "Reading", "PDF Reader", "Study a document alongside your notes"), types: ["Page view", "Continuous reading", "Bookmarks & highlights"] },
    ...Local_bd975f18c271.map((a) => ({ ...item(a.id === "p_language" ? "Study" : "Local_913101023d6a", a.id === "p_language" ? "Languages" : "Local_6dca14f915dc", a.name, a.description ?? "", `local_ac7c16fba407:${a.id}`), id: `Local_913101023d6a/${a.name}` })),
    ...Local_cf404fcc855e.map((a) => ({ ...item(a.tool ? "Others" : "Local_913101023d6a", a.tool ? "Editors" : "Local_a021c1fc1e28", a.name, a.description, `img:${a.id}`), id: `Local_913101023d6a/${a.name}`, keywords: local_2c24f1ad554a(a.id).keywords })),
    item("Study", "Fitness guides", "Exercise Library", "Browse exercises and form guides", "exercises"),
    item("Media", "Library", "Music", "A soundtrack for your Space", "music"),
    item("Media", "Library", "Videos", "Watch, learn, and find inspiration", "videos")
];
export const PICKER_ITEMS: PickerItem[] = ALL_PICKER_ITEMS.filter(i => i.category !== "Media" && (i.category !== "Study" || i.runtimeKey === "local_ac7c16fba407:p_language") && (i.category !== "Local_f1b7505afa5c" || !!i.runtimeKey));
for (const [id, name, description] of [["ebook", "Ebook", "Read a PDF beside your work"], ["youtube", "YouTube", "Keep a video in your space"], ["image", "Image", "Show a picture"], ["text", "Text", "A simple block of text"]]) {
    PICKER_ITEMS.push(item("Others", "Apps", name, description, `ready:${id}`));
}
PICKER_ITEMS.push({ ...item("Widgets", "Widgets", UNIVERSAL_INPUT_PRESET.name, UNIVERSAL_INPUT_PRESET.line, UNIVERSAL_INPUT_PRESET.key), id: `Others/${UNIVERSAL_INPUT_PRESET.name}`, widget: "universal-input", keywords: "universal input type once send every panel broadcast floating widget" }, { ...item("Widgets", "Widgets", "Itsha", ITSHA_WIDGET_LINE), widget: "itsha", keywords: "local_87843f8bc4cd" }, { ...item("Widgets", "Widgets", "Focus timer", FOCUS_WIDGET_LINE), widget: "focus-timer", keywords: "focus timer pomodoro countdown rounds break floating widget" });
for (const category of ["Logs", "Trackers", "Planners", "Reminders", "To-do", "Notes", "Timers"] as PickerCategory[]) {
    const names: Partial<Record<PickerCategory, string>> = { Logs: "Custom log", Trackers: "Custom tracker", Planners: "Custom planner", Reminders: "Custom reminder", "To-do": "Custom to-do", Notes: "Custom notes", Timers: "Custom timer", Local_913101023d6a: "Local_67bbbbb38f11" };
    const kind = category === "Logs" || category === "Trackers" ? "tracker" : category === "Planners" ? "planner" : category === "Reminders" ? "reminder" : category === "To-do" ? "todo" : category === "Notes" ? "note" : "timer";
    PICKER_ITEMS.push({ ...item(category, "Make it yours", names[category]!, "Make your own version of an app, then add it from Templates."), name: "Create template", kind, preset: category === "Logs" ? "log" : CUSTOM_PRESET, custom: true });
}
const local_0e214acdb54e: Record<string, string[]> = {
    "Profile card": ["Name, photo and @ID", "About, hobbies and city", "Visitors can add you as a friend"],
    Local_bd104d1b98d0: ["Add by Itsha ID", "Accept or decline", "Local_940cda9d25e6"],
    "Local_895ce927db2e": ["Every conversation", "Unread counts", "Messages arrive live"],
    "Local_28c7d3f8b75d": ["Local_fed2d67c2776", "Name the group", "Add more later"],
    "Local_3f83859d3774": ["Everyone on this space", "Local_351ce0a9d41c", "Only in shared spaces"],
};
for (const entry of PICKER_ITEMS) {
    if (entry.category === "Local_f1b7505afa5c")
        entry.types = local_0e214acdb54e[entry.name];
}
const contentIcons: Record<string, string> = {
    Itsha: CATEGORY_INFO["Local_7520d9e41447"].icon,
    "Focus timer": "M12 8v4l2.5 1.5M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M10 2h4",
    ...Object.fromEntries(MAKER_CARDS.map(c => [c.name, KIND_ICON[c.id as ToolKind]])),
    ...Object.fromEntries(LOCAL_UTILITIES.map(c => [c.name, c.icon])),
    "Profile card": PROFILE_CARD_PRESET.icon,
    "Image Gallery": "M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M15 8h.01",
    Image: KIND_ICON.image,
    "YouTube Player": "M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM10 8l6 4-6 4z",
    "Web Embed": "M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18",
    "Text Block": "M4 7V4h16v3M12 4v16M8 20h8",
    "Motivation Quotes": "M4 7h6v6H5c0 3 1 4 3 5M14 7h6v6h-5c0 3 1 4 3 5",
    "PDF Reader": "M5 3h9l5 5v13H5zM14 3v5h5M8 12h8M8 16h6",
};
export const pickerIcon = (entry: PickerItem) => contentIcons[entry.name]
    || (entry.preset && entry.kind && toolIcon(entry.kind, presetIn(entry.kind, entry.preset)?.options, entry.preset))
    || (entry.runtimeKey && byKey(entry.runtimeKey)?.icon) || CATEGORY_INFO[entry.category].icon;
const REAL_KEYS = ["mail", "affirmations", "local_4e904c2bdd61", "musicplayer", "focusmusic", "universal", "local_e6f0a1fbb43c", "flowchart", "drawing", "ready", "local_31e06f7d89fe", "img", "vid", "local_ac7c16fba407", "todo", "grocery", "reminders", "planner", "tracker", "notes", "timer", "embed", "workout", "local_2e4b9cc2428b", "room", "local_665b7ab379f3", "profile",
    "flowcharts", "drawings", "ebooks", "youtubes", "images", "texts", ...MAKERS.map(m => m.base), ...LOCAL_UTILITY_KEYS];
export const pickerRuntimeKey = (entry: Pick<PickerItem, "runtimeKey"> | null) => {
    const key = entry?.runtimeKey;
    return key && REAL_KEYS.includes(baseKey(key)) ? key : undefined;
};
export const pickerStatus = (entry: PickerItem) => entry.preset || pickerRuntimeKey(entry)
    ? "Ready" : entry.runtimeKey ? "Preview" : "Planned";
export type PickerGroup = "mine" | "mail" | "tools" | "local_8edcc26c0f6c" | "widgets" | "local_3e860f41a5ea" | "local_eea82f53ecae" | "others" | "editors" | "converters" | "work" | "writing" | "design" | "study" | "mindful" | "music" | "home";
export const PICKER_GROUPS: {
    id: PickerGroup;
    name: string;
    icon: string;
    description: string;
}[] = [
    { id: "mine", name: "My Apps", icon: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M5 20a7 7 0 0 1 14 0", description: "Local_8676c7145c8c" },
    { id: "mail", name: "Mail", icon: "M3 5h18v14H3zM3 5l9 8 9-8", description: "Read your email beside your apps." },
    { id: "tools", name: "Organize", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z", description: "Lists, plans, notes and everyday tracking." },
    { id: "widgets", name: "Widgets", icon: WIDGETS_ICON, description: CATEGORY_INFO.Widgets.description },
    { id: "editors", name: "Editors", icon: "M4 20l1-6L16 3l5 5L10 19zM13 6l5 5", description: "Local_2167b66547c2" },
    { id: "converters", name: "Converters", icon: "M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4", description: "Change file formats on your device." },
    { id: "work", name: "Work", icon: "M3 7h18v14H3zM8 7V3h8v4M3 12h18M10 12v3h4v-3", description: "Documents for your work and business." },
    { id: "writing", name: "Writing", icon: CATEGORY_INFO.Notes.icon, description: "Make room for words and ideas." },
    { id: "design", name: "Design", icon: "M12 3l9 17H3zM8 16h8M10 12h4", description: "Create a visual identity and share it." },
    { id: "study", name: "Study", icon: CATEGORY_INFO.Study.icon, description: "Read, learn and keep your references together." },
    { id: "music", name: "Music & audio", icon: "M9 18V6l10-2v12M9 18a3 3 0 1 1-3-3h3M19 16a3 3 0 1 1-3-3h3", description: "Your music and spoken audio, playing on as you work." },
    { id: "mindful", name: "Mindfulness", icon: "M12 20c-5 0-9-3-9-8 4 0 7 1 9 5 2-4 5-5 9-5 0 5-4 8-9 8ZM12 17C7 12 8 7 12 3c4 4 5 9 0 14Z", description: "A little calm, in your own time." },
    { id: "home", name: "Home & life", icon: "M3 11l9-8 9 8M5 9v12h14V9M9 21v-7h6v7", description: "Apps for home and life beyond work." },
    { id: "local_3e860f41a5ea", name: "Local_f1b7505afa5c", icon: CATEGORY_INFO.Local_f1b7505afa5c.icon, description: CATEGORY_INFO.Local_f1b7505afa5c.description },
    { id: "others", name: "Utilities", icon: "M5 12h.01M12 12h.01M19 12h.01M4 5h16v14H4z", description: "Useful little apps for your Space." }
];
export const UTILITY_PARTS: readonly PickerGroup[] = ["others", "widgets", "editors", "converters", "work", "writing", "design", "study", "music", "mindful", "home"];
export const displayGroup = <G extends string>(group: G): G | "others" => (UTILITY_PARTS as readonly string[]).includes(group) ? "others" : group;
export const groupOf = (c: PickerCategory, runtimeKey?: string): PickerGroup => (runtimeKey && PICKER_TOOLS.find(t => t.runtimeKey === runtimeKey)?.group)
    || (c === "Widgets" ? "widgets" : c === "Local_f1b7505afa5c" ? "local_3e860f41a5ea" : c === "Local_913101023d6a" || c === "Local_7520d9e41447" ? "local_eea82f53ecae"
        : c === "Study" ? "study" : c === "Others" || c === "Media" ? "others" : "tools");
export type PickerTool = {
    id: string;
    name: string;
    line: string;
    starts: string;
    category: PickerCategory;
    group: PickerGroup;
    runtimeKey?: string;
    kind?: ToolKind;
    preset?: string;
    members?: string[];
    widget?: WidgetId;
};
export const isWebOnlyWidget = (entry: {
    widget?: WidgetId;
    runtimeKey?: string;
}) => !!entry.widget && !entry.runtimeKey;
export const PICKER_TOOLS: PickerTool[] = [
    ...MAIL_CARDS.map(c => ({ ...c, starts: "connect your email", category: "Others" as const, group: "mail" as const })),
    ...MAKER_CARDS.map(c => ({ ...c, starts: "drag or click to add", category: "Others" as const, runtimeKey: `ready:${c.id}` })),
    ...LOCAL_UTILITIES.map(c => ({ id: c.key, name: c.name, line: c.line, starts: "Files stay on this device", category: "Others" as const, group: c.section, runtimeKey: c.key })),
    ...Local_cf404fcc855e.filter(a => a.tool).map(a => ({ id: a.id, name: a.name, line: a.description, starts: "Choose a photo", category: "Others" as const, group: "editors" as const, runtimeKey: `img:${a.id}` })),
    { id: "wedding", name: "Wedding planner", line: "A checklist, budget and guests for your big day.", starts: "starts with wedding sections", category: "Planners", group: "home", kind: "planner", preset: "wedding" },
    { id: "meditation-timer", name: "Meditation timer", line: "A quiet moment on your terms.", starts: "a soft bell to begin and end", category: "Timers", group: "mindful", kind: "timer", preset: "meditation" },
    { id: "mindful", name: "Mindful minutes", line: "A few quiet minutes a day.", starts: "starts with mindful minutes", category: "Trackers", group: "mindful", kind: "tracker", preset: "mindful" },
    { id: "musicplayer", name: "Music player", line: "Your own music, on any device, even offline.", starts: "add music", category: "Others", group: "music", runtimeKey: "musicplayer" },
    { id: "focusmusic", name: "Background music", line: "Endless music for work, study and rest.", starts: "pick a genre", category: "Others", group: "music", runtimeKey: "focusmusic" },
    { id: "affirmations", name: "Voice affirmations", line: "Your voice, on repeat. A little calm.", starts: "record or add audio", category: "Others", group: "music", runtimeKey: "affirmations" },
    { id: "flowchart", name: "Flowchart", line: "Map out your next idea.", starts: "drag or click to add", category: "Others", group: "others", runtimeKey: "flowchart" },
    { id: "drawing", name: "Drawing", line: "Sketch, design, and make it yours.", starts: "drag or click to add", category: "Others", group: "others", runtimeKey: "drawing" },
    { id: "todo", name: "To-do", line: "Tasks, groceries, packing.", starts: "starts as a checklist", category: "To-do", group: "tools", runtimeKey: "todo" },
    { id: "tracker", name: "Tracker", line: "Logs, values and progress.", starts: "starts as a counter", category: "Trackers", group: "tools", runtimeKey: "tracker" },
    { id: "planner", name: "Planner", line: "The week, meals, workouts.", starts: "starts as a week grid", category: "Planners", group: "tools", runtimeKey: "planner" },
    { id: "reminder", name: "Reminder", line: "Once or repeating.", starts: "starts as a reminder list", category: "Reminders", group: "tools", runtimeKey: "reminders" },
    { id: "notes", name: "Notes", line: "Pages, journals, clippings and sheets.", starts: "choose a note template", category: "Notes", group: "tools", runtimeKey: "notes" },
    { id: "timer", name: "Timer", line: "Countdown, Pomodoro.", starts: "starts as a rest timer", category: "Timers", group: "tools", runtimeKey: "timer" },
    { id: "expenses", name: "Expense tracker", line: "What you spent, by category.", starts: "starts with expenses", category: "Trackers", group: "tools", kind: "tracker", preset: "expenses" },
    ...([["ebook", "Ebook", "Read a PDF beside your work."], ["youtube", "YouTube", "Watch a video in your space."], ["image", "Image", "Keep a picture in sight."], ["text", "Text", "Write a note or a heading."]].map(([id, name, line]) => ({ id, name, line, starts: "drag or click to add", category: "Others" as const, group: id === "ebook" ? "study" as const : "others" as const, runtimeKey: `ready:${id}` }))),
    { id: UNIVERSAL_INPUT_PRESET.key, name: UNIVERSAL_INPUT_PRESET.name, line: UNIVERSAL_INPUT_PRESET.line, starts: "click to add", category: "Widgets", group: "widgets", runtimeKey: UNIVERSAL_INPUT_PRESET.key, widget: "universal-input" },
    { id: "itsha-widget", name: "Itsha", line: ITSHA_WIDGET_LINE, starts: "click to add", category: "Widgets", group: "widgets", widget: "itsha" },
    { id: "focus-timer", name: "Focus timer", line: FOCUS_WIDGET_LINE, starts: "click to add", category: "Widgets", group: "widgets", widget: "focus-timer" }
];
export const KINDS_OF: Partial<Record<PickerCategory, ToolKind[]>> = {
    "To-do": ["todo"], Reminders: ["reminder"], Planners: ["planner", "workout"],
    Logs: ["tracker"], Trackers: ["tracker"], Notes: ["note", "text"], Timers: ["timer"], Media: ["embed"],
};
export type Sub = {
    kind: ToolKind;
    preset: Preset;
};
const subCache = new Map<string, Sub[]>();
export function subsOf(t: PickerTool): Sub[] {
    if (t.preset)
        return [];
    let list = subCache.get(t.id);
    if (!list) {
        const [first, ...others] = (KINDS_OF[t.category] ?? []).map((k) => offeredPresets(k).filter(preset => k !== "note" || !["affirmations", "local_4e904c2bdd61", "musicplayer"].includes(preset.id)).map((preset) => ({ kind: k, preset })));
        list = first ? [...first.slice(0, 1), ...others.flat(), ...first.slice(1)] : [];
        const custom = PICKER_ITEMS.find(entry => entry.category === t.category && entry.custom);
        if (custom?.kind && custom.preset === CUSTOM_PRESET)
            list.push({ kind: custom.kind, preset: {
                    id: CUSTOM_PRESET, name: custom.name, title: custom.name, description: custom.description, options: {},
                } });
        subCache.set(t.id, list);
    }
    return list;
}
export const defaultSub = (t: PickerTool, list: Sub[]): Sub => {
    if (t.id === "notes")
        return list.find((s) => s.kind === "note" && s.preset.id === "pages") || list[0];
    const legacy = t.runtimeKey ? LEGACY_KEYS[t.runtimeKey] : undefined;
    return (legacy && list.find((s) => s.kind === legacy.kind && s.preset.id === legacy.preset)) || list[0];
};
export const defaultToolOf = (tools: ToolSummary[], kind: ToolKind, preset: string): ToolSummary | null => tools.filter((t) => t.kind === kind && t.preset === preset)
    .sort((a, b) => a.position - b.position || a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))[0] ?? null;
export type CardTarget = {
    key: string;
    create?: {
        kind: ToolKind;
        preset: string;
    };
};
export function savedDocKey<K extends string | undefined>(key: K, savedDocs: boolean): K | string {
    const doc = savedDocs && key ? legacyDocKind(key) : null;
    return doc ? createKey(doc, DEFAULT_PRESET[doc]) : key;
}
export const presetTarget = (kind: ToolKind, preset: string): CardTarget => isCreateFormKind(kind)
    ? { key: createKey(kind, preset) } : { key: presetKey(kind, preset), create: { kind, preset } };
export function cardTarget(card: PickerTool, sub: Sub | null, tools: ToolSummary[], savedDocs = false): CardTarget | null {
    if (card.kind && card.preset)
        return presetTarget(card.kind, card.preset);
    if (!sub) {
        const key = savedDocKey(card.runtimeKey, savedDocs);
        return key ? { key } : null;
    }
    const kind = sub.kind, preset = sub.preset.id;
    if (isCreateFormKind(kind))
        return { key: createKey(kind, preset) };
    const existing = defaultToolOf(tools, kind, preset);
    return existing ? { key: toolKey(existing) } : { key: presetKey(kind, preset), create: { kind, preset } };
}
export const PICKER_FAMILIES = [
    ...LOCAL_UTILITY_FAMILIES,
    { id: "job-applications", name: "Job applications", members: ["resume", "coverletter", "resumecheck"] },
    { id: "meetings", name: "Meeting documents", members: ["agenda", "minutes"] },
    { id: "business-documents", name: "Business documents", members: ["invoice", "businessplan", "handbook"] },
    { id: "writing-tools", name: "Writing apps", members: ["draft", "rewrite", "story", "letter"] },
    { id: "print-design", name: "Print design", members: ["poster", "flyer", "brochure", "printcalendar", "giftcert"] },
    { id: "contact-tools", name: "Contact apps", members: ["businesscard", "contactcard", "emailsig", "qrcode"] },
    { id: "brand-makers", name: "Brand makers", members: ["logo", "sticker"] },
    { id: "learning-tools", name: "Learning apps", members: ["quiz", "timeline"] },
    { id: "home-layouts", name: "Home layouts", members: ["floorplan", "seating"] },
    { id: "display-panels", name: "Display apps", members: ["youtube", "image", "text"] }
] as const;
const familyMembers = new Set<string>(PICKER_FAMILIES.flatMap(f => [...f.members]));
const duplicateTemplates = new Set(["wedding", "mindful", "meditation-timer", "expenses"]);
export const PICKER_CARDS: PickerTool[] = [
    ...PICKER_TOOLS.filter(card => !familyMembers.has(card.id) && !duplicateTemplates.has(card.id) && card.id !== "trip")
        .map(card => card.id === "planner" ? { ...card, members: ["trip"] } : card),
    ...PICKER_FAMILIES.map(family => {
        const first = PICKER_TOOLS.find(card => card.id === family.members[0])!;
        return { ...first, id: family.id, name: family.name, members: [...family.members], runtimeKey: undefined };
    })
];
export function gateAppForKey(key: string): {
    name: string;
    description: string;
} | null {
    const base = baseKey(key);
    const ref = key.slice(base.length + 1);
    const legacy = LEGACY_KEYS[base];
    const preset = ref.startsWith("create:") ? ref.slice(7) : ref.startsWith("preset:") ? ref.slice(7) : legacy?.preset;
    const variant = legacy && preset ? presetIn(legacy.kind, preset) : null;
    if (variant && (ref.startsWith("create:") || ref.startsWith("preset:")))
        return { name: variant.name, description: variant.description };
    const runtime = key.split("~")[0];
    const doc = legacyDocKind(key) ?? legacy?.kind;
    const card = PICKER_TOOLS.find(t => t.runtimeKey === runtime || doc && t.runtimeKey === `ready:${doc}`);
    if (card)
        return { name: card.name, description: card.line };
    const entry = ALL_PICKER_ITEMS.find(t => t.runtimeKey === runtime) ?? ALL_PICKER_ITEMS.find(t => t.runtimeKey === base);
    if (entry)
        return { name: entry.name, description: entry.description };
    if (variant)
        return { name: variant.name, description: variant.description };
    const family = PICKER_TOOLS.find(t => t.runtimeKey === base);
    if (family)
        return { name: family.name, description: family.line };
    if (ref.startsWith("m_"))
        return { name: ref.slice(2).split("~")[0].replace(/[-_]/g, " "), description: base === "img" ? "Local_c1329b9fbe25" : base === "vid" ? "Local_4a46611bea62" : "Local_3ba1d4be10bf" };
    const module = byKey(key);
    return module ? { name: module.name, description: "" } : null;
}
export type PickerChoice = {
    id: string;
    name: string;
    description: string;
    group?: string;
    icon: string;
    preview: string;
    card: PickerTool;
    sub: Sub | null;
};
const builtInChoices = new WeakMap<PickerTool, PickerChoice[]>();
export function choicesOf(card: PickerTool): PickerChoice[] {
    const cached = builtInChoices.get(card);
    if (cached)
        return cached;
    const choices = subsOf(card).map(sub => choiceForSub(card, sub));
    for (const id of card.members ?? []) {
        const member = PICKER_TOOLS.find(t => t.id === id);
        if (member)
            choices.push({ id: `tool/${id}`, name: member.name, description: member.line,
                icon: member.runtimeKey ? pickerIcon(item(member.category, "", member.name, member.line, member.runtimeKey)) : KIND_ICON[member.kind!],
                preview: member.id, card: member, sub: null });
    }
    builtInChoices.set(card, choices);
    return choices;
}
export function choiceForSub(card: PickerTool, sub: Sub): PickerChoice {
    return { id: `${sub.kind}/${sub.preset.id}`, name: sub.preset.name, description: sub.preset.description, group: sub.preset.group,
        icon: toolIcon(sub.kind, sub.preset.options, sub.preset.id), preview: card.id, card, sub };
}
export function defaultChoice(card: PickerTool, choices: PickerChoice[]): PickerChoice {
    if (card.members && !choices.some(choice => choice.sub))
        return choices[0];
    const initial = defaultSub(card, choices.flatMap(c => c.sub ? [c.sub] : []));
    return choices.find(c => c.sub === initial) ?? choices[0];
}
export const choiceTarget = (choice: PickerChoice, tools: ToolSummary[], savedDocs = false) => cardTarget(choice.card, choice.sub, tools, savedDocs);
export function countBrowseApps(rows: readonly {
    id?: string;
    card?: PickerTool;
    choices?: PickerChoice[];
    extra?: number;
    exclude?: boolean;
}[]): number {
    return rows.reduce((total, row) => {
        if (row.exclude)
            return total;
        if (!row.card)
            return total + 1;
        const choices = row.choices ?? choicesOf(row.card);
        const apps = choices.filter(choice => choice.sub?.preset.id !== CUSTOM_PRESET).length + (row.extra ?? 0);
        return total + (choices.length || row.extra ? apps : 1);
    }, 0);
}
export function searchRank(query: string, name: string, tags = ""): 1 | 2 | 3 | 4 | 5 | 6 {
    const fold = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
    const split = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    const single = (s: string) => s.length > 1 && s.endsWith("s") ? s.slice(0, -1) : s;
    const q = fold(query), n = fold(name), words = split(query), nameWords = split(name);
    if (!q)
        return 6;
    if (single(n) === single(q))
        return 1;
    if (n.startsWith(q))
        return 2;
    if (words.every(word => nameWords.some(w => w.startsWith(word))))
        return 3;
    if (n.includes(q) || words.every(word => n.includes(word)))
        return 4;
    const tagged = fold(`${name} ${tags}`);
    return words.every(word => tagged.includes(word)) ? 5 : 6;
}
for (const rows of [PICKER_ITEMS, PICKER_TOOLS]) {
    for (let i = rows.length - 1; i >= 0; i--) {
        const row = rows[i];
        if (row.runtimeKey ? !OSS_ALLOWED(row.runtimeKey) : !row.kind)
            rows.splice(i, 1);
    }
}
for (let i = PICKER_CATEGORIES.length - 1; i >= 0; i--)
    if (!PICKER_ITEMS.some(item => item.category === PICKER_CATEGORIES[i]))
        PICKER_CATEGORIES.splice(i, 1);
for (let i = PICKER_GROUPS.length - 1; i >= 0; i--)
    if (!['mine', 'tools', 'others'].includes(PICKER_GROUPS[i].id) && !PICKER_TOOLS.some(item => item.group === PICKER_GROUPS[i].id))
        PICKER_GROUPS.splice(i, 1);
