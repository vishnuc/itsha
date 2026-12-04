export const UNIVERSAL_INPUT_PRESET = { key: "universal", name: "Universal input", line: "Type once, send to every app." } as const;
export const PROFILE_CARD_PRESET = { key: "profile", name: "Profile card", line: "Show who you are on your Space",
    icon: "M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM9 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4M5.5 17v-1a3.5 3.5 0 0 1 7 0v1M15 9h3M15 13h3M15 17h3" } as const;
export const MAKERS = [{ "kind": "websnippet", "base": "websnippets", "label": "Web snippet", "plural": "web snippets", "icon": "m8 5-6 7 6 7M16 5l6 7-6 7M14 3l-4 18", "section": "design", "line": "Build a mini web page with HTML, CSS and JavaScript.", "free": true, "longContent": true, "local_32e83e92d45d": "no" }, { "kind": "invoice", "base": "invoices", "label": "Invoice", "plural": "invoices", "icon": "M5 3h14v18l-3-2-4 2-4-2-3 2zM8 7h8M8 11h8M8 15h4", "section": "work", "line": "Bill a client in minutes.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "resume", "base": "resumes", "label": "Resume", "plural": "resumes", "icon": "M6 3h12v18H6zM9 7h6M9 11h6M9 15h6M9 18h3", "section": "work", "line": "A clean resume, ready to send.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "businessplan", "base": "businessplans", "label": "Business plan", "plural": "business plans", "icon": "M5 3h14v18H5zM8 7h8M8 17v-4M12 17v-6M16 17v-8", "section": "work", "line": "Plan it out, section by section.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "timecard", "base": "timecards", "label": "Time card", "plural": "time cards", "icon": "M4 5h16v16H4zM4 9h16M8 3v4M16 3v4M12 12v4l3 1", "section": "work", "line": "Hours, breaks and overtime, added up.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "citation", "base": "citations", "label": "Citations", "plural": "citation documents", "icon": "M4 6h6v6H5c0 3 1 5 4 6M14 6h6v6h-5c0 3 1 5 4 6", "section": "study", "line": "MLA, APA and Chicago, formatted for you.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "businesscard", "base": "businesscards", "label": "Business card", "plural": "business cards", "icon": "M3 5h18v14H3zM6 9h5M6 13h8M16 9h2M16 13h2", "section": "design", "line": "Design and print your card.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "qrcode", "base": "qrcodes", "label": "QR code", "plural": "QR codes", "icon": "M3 3h6v6H3zM15 3h6v6h-6zM3 15h6v6H3zM15 15h2v2h-2zM20 14v7h-5M12 3v3M12 11h6M3 12h6M12 16v5", "section": "design", "line": "Links, contacts and Wi-Fi as a QR code.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "coverletter", "base": "coverletters", "label": "Cover letter", "plural": "cover letters", "icon": "M5 3h10l4 4v14H5zM15 3v5h4M8 11h8M8 15h8M8 18h4", "section": "work", "line": "A letter for each job, from your resume.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "agenda", "base": "agendas", "label": "Meeting agenda", "plural": "meeting agendas", "icon": "M4 5h16v16H4zM8 3v4M16 3v4M7 11h2M11 11h6M7 16h2M11 16h6", "section": "work", "line": "Topics, times and owners for your next meeting.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "handbook", "base": "handbooks", "label": "SOP & handbook", "plural": "handbooks", "icon": "M4 3h13v18H4zM17 5h3v16H7M8 7h5M8 11h5M8 15h5", "section": "work", "line": "Step-by-step procedures and team handbooks.", "free": true, "longContent": true, "local_32e83e92d45d": "no" }, { "kind": "slides", "base": "presentations", "label": "Presentation", "plural": "presentations", "icon": "M3 4h18v12H3zM12 16v5M7 21l5-3 5 3M7 8h4M7 12h9", "section": "work", "line": "Slides you can edit, present and export.", "free": true, "longContent": true, "local_32e83e92d45d": "no" }, { "kind": "chart", "base": "datacharts", "label": "Data chart", "plural": "data charts", "icon": "M4 3v17h17M8 16V9h3v7M14 16V5h3v11", "section": "work", "line": "Turn a table of numbers into a clear chart.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "story", "base": "stories", "label": "Story workshop", "plural": "stories", "icon": "M3 5h7l2 2 2-2h7v15h-7l-2 2-2-2H3zM12 7v15M6 10h3M15 10h3", "section": "writing", "line": "Write stories chapter by chapter.", "free": true, "longContent": true, "local_32e83e92d45d": "no" }, { "kind": "letter", "base": "letters", "label": "Letter", "plural": "letters", "icon": "M3 6h18v14H3zM3 7l9 7 9-7M3 20l6-7M21 20l-6-7", "section": "writing", "line": "Everyday letters, formatted and ready to print.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "poster", "base": "posters", "label": "Poster", "plural": "posters", "icon": "M5 3h14v18H5zM8 7h8M9 11h6M8 18l4-5 4 5", "section": "design", "line": "Big, bold posters to print.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "flyer", "base": "flyers", "label": "Flyer", "plural": "flyers", "icon": "M5 3h14v18H5zM8 7h8M8 11h8M8 15h3M13 15h3M8 18h8", "section": "design", "line": "One-page flyers for events and offers.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "brochure", "base": "brochures", "label": "Brochure", "plural": "brochures", "icon": "M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16", "section": "design", "line": "Folded brochures, ready to print.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "printcalendar", "base": "printcalendars", "label": "Printable calendar", "plural": "printable calendars", "icon": "M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 18h2M14 18h2", "section": "design", "line": "Month and year calendars to print.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "giftcert", "base": "giftcerts", "label": "Gift certificate", "plural": "gift certificates", "icon": "M3 7h18v13H3zM3 11h18M12 7v13M12 7C2 7 7-2 12 7ZM12 7c10 0 5-9 0 0", "section": "design", "line": "Printable gift certificates and vouchers.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "contactcard", "base": "contactcards", "label": "Digital business card", "plural": "digital business cards", "icon": "M3 5h18v14H3zM7 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4M5 16v-1a2 2 0 0 1 4 0v1M13 9h5M13 13h5M13 16h3", "section": "design", "line": "A contact card to share by QR code or file.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "emailsig", "base": "emailsigs", "label": "Email signature", "plural": "email signatures", "icon": "M3 5h18v14H3zM3 6l9 7 9-7M6 16h4M12 16l3-3 2 2 3-3", "section": "design", "line": "A signature for Gmail, Outlook and Apple Mail.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "timeline", "base": "timelines", "label": "Timeline", "plural": "timelines", "icon": "M3 12h18M6 9v6M12 9v6M18 9v6M4 4h4M10 20h4M16 4h4", "section": "study", "line": "Dates and events on one clear line.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "meditation", "base": "meditations", "label": "Guided meditation", "plural": "guided meditations", "icon": "M12 20c-5 0-8-4-8-8 4 0 6 2 8 8ZM12 20c5 0 8-4 8-8-4 0-6 2-8 8ZM12 16c-4-4-4-8 0-13 4 5 4 9 0 13", "section": "mindful", "line": "Calm sessions, read aloud by your device.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "trip", "base": "trips", "label": "Trip planner", "plural": "trip plans", "icon": "M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16M5 8h2", "section": "home", "line": "A day-by-day plan for your trip.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "seating", "base": "seatingcharts", "label": "Seating chart", "plural": "seating charts", "icon": "M8 8h8v8H8zM3 9v6M21 9v6M9 3h6M9 21h6", "section": "home", "line": "Tables and guests, arranged.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "familytree", "base": "familytrees", "label": "Family tree", "plural": "family trees", "icon": "M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4", "section": "home", "line": "Your family, generation by generation.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "floorplan", "base": "floorplans", "label": "Floor plan", "plural": "floor plans", "icon": "M3 3h18v18H3zM3 11h8V3M11 21v-6M15 11h6M15 16h6", "section": "home", "line": "Sketch rooms and furniture to scale.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }, { "kind": "lease", "base": "leases", "label": "Lease agreement", "plural": "lease agreements", "icon": "M5 3h14v18H5zM8 7h8M8 11h8M8 17l2-2 2 2 4-4", "section": "home", "line": "A simple rental agreement to fill in and print.", "free": true, "longContent": false, "local_32e83e92d45d": "no" }] as readonly {
    "kind": "websnippet" | "invoice" | "resume" | "businessplan" | "timecard" | "citation" | "businesscard" | "qrcode" | "logo" | "coverletter" | "agenda" | "minutes" | "handbook" | "slides" | "chart" | "resumecheck" | "draft" | "rewrite" | "story" | "letter" | "transcript" | "poster" | "flyer" | "brochure" | "sticker" | "printcalendar" | "giftcert" | "contactcard" | "emailsig" | "quiz" | "timeline" | "meditation" | "trip" | "seating" | "familytree" | "floorplan" | "lease";
    "base": "websnippets" | "invoices" | "resumes" | "businessplans" | "timecards" | "citations" | "businesscards" | "qrcodes" | "logos" | "coverletters" | "agendas" | "meetingminutes" | "handbooks" | "presentations" | "datacharts" | "resumechecks" | "drafts" | "rewrites" | "stories" | "letters" | "transcripts" | "posters" | "flyers" | "brochures" | "stickers" | "printcalendars" | "giftcerts" | "contactcards" | "emailsigs" | "quizzes" | "timelines" | "meditations" | "trips" | "seatingcharts" | "familytrees" | "floorplans" | "leases";
    "label": string;
    "plural": string;
    "icon": string;
    "section": "design" | "work" | "study" | "writing" | "mindful" | "home";
    "line": string;
    "free": boolean;
    "longContent": boolean;
    "local_32e83e92d45d": "optional" | "no" | "images" | "yes" | "speech";
}[];
export type MakerKind = (typeof MAKERS)[number]["kind"];
export const MAKER_KINDS = MAKERS.map(m => m.kind);
export const makerRecord = <T,>(value: (maker: typeof MAKERS[number]) => T): Record<MakerKind, T> => Object.fromEntries(MAKERS.map(m => [m.kind, value(m)])) as Record<MakerKind, T>;
export const lowerLabel = (label: string) => {
    const first = label.split(" ")[0];
    return /[A-Z].*[A-Z]|\d/.test(first) || /^Itsha\b/.test(first) ? label : label.charAt(0).toLowerCase() + label.slice(1);
};
export const isMakerKind = (kind: unknown): kind is MakerKind => (MAKER_KINDS as readonly unknown[]).includes(kind);
export function contentMax(key: string): number {
    const kind = key.replace(/^ready:/, "").split(":")[0];
    return MAKERS.some(m => m.longContent && (m.kind === kind || m.base === kind))
        ? appConfig.toolDataLimits.longContentCharacters : appConfig.toolDataLimits.widgetContentCharacters;
}
export const TOOL_KINDS = [
    "todo", "reminder", "planner", "tracker", "note", "timer", "embed", "workout",
    "flowchart", "drawing", "ebook", "youtube", "image", "text", ...MAKER_KINDS
] as const;
export type ToolKind = (typeof TOOL_KINDS)[number];
export const isToolKind = (v: unknown): v is ToolKind => typeof v === "string" && (TOOL_KINDS as readonly string[]).includes(v);
export const KIND_LABEL: Record<ToolKind, string> = {
    todo: "List", reminder: "Reminder", planner: "Planner", tracker: "Tracker",
    note: "Note", timer: "Timer", embed: "Media", workout: "Program",
    flowchart: "Flowchart", drawing: "Drawing", ebook: "Ebook", youtube: "YouTube", image: "Image", text: "Text",
    ...makerRecord(m => m.label),
};
export const KIND_PLURAL: Record<ToolKind, string> = {
    todo: "to-do lists", reminder: "reminder lists", planner: "planners", tracker: "trackers",
    note: "notebooks", timer: "timers", embed: "media apps", workout: "workout programs",
    flowchart: "flowcharts", drawing: "drawings", ebook: "ebooks", youtube: "videos", image: "image apps", text: "text blocks",
    ...makerRecord(m => m.plural),
};
export const TOOL_TYPES = ["list", "log", "note", "timer", "embed", "workout", "doc"] as const;
export type ToolType = (typeof TOOL_TYPES)[number];
export const TYPE_OF: Record<ToolKind, ToolType> = {
    todo: "list", reminder: "list", planner: "list",
    tracker: "log", note: "note", timer: "timer", embed: "embed", workout: "workout",
    flowchart: "doc", drawing: "doc", ebook: "doc", youtube: "doc", image: "doc", text: "doc",
    ...makerRecord(() => "doc" as const),
};
export const typeOfKind = (k: ToolKind): ToolType => TYPE_OF[k];
export type ClientTool = {
    id: string;
    kind: ToolKind;
    type: ToolType;
    preset: string;
    name: string;
    options: ToolOptions;
    position: number;
    favourite: boolean;
    createdAt: number;
};
export type ToolSummary = Omit<ClientTool, "options"> & {
    options?: ToolOptions;
    basedOn?: string;
};
export const LIST_FEATURES = [
    { id: "qty", name: "Quantity", hint: "Add an amount or count beside each task.",
        icon: "M3 4h2l2.4 11h11.2L21 7H6M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2M17 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2" },
    { id: "due", name: "Deadline", hint: "Set a due date for each task.",
        icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4" },
    { id: "sections", name: "Sections", hint: "Group tasks under your own headings.",
        icon: "M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v7h-4z" },
    { id: "progress", name: "Progress & reset", hint: "Show a progress bar; reset ticks to reuse the list.",
        icon: "M4 8h16v12H4zM9 8V5h6v3M4 13h16" },
    { id: "routine", name: "Repeat", hint: "Repeat on selected days or after completion.",
        icon: "M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M17 3v4h-4M7 21v-4h4" },
    { id: "priority", name: "Priority", hint: "Put important tasks first.",
        icon: "M5 21V4M5 4h11l-2 3 2 3H5" },
    { id: "subtasks", name: "Subtasks", hint: "Break a task into steps.", icon: "M4 5h16M4 12h16M4 19h16" },
    { id: "notes", name: "Notes & links", hint: "Keep instructions and references together.", icon: "M4 5h16M4 12h16M4 19h16" },
    { id: "images", name: "Images", hint: "Attach pictures to each task.", icon: "M4 5h16v14H4zM4 15l4-4 3 3 4-4 5 5" },
    { id: "tags", name: "Tags", hint: "Label and filter your tasks.", icon: "M4 5h16M4 12h16M4 19h16" },
    { id: "schedule", name: "Schedule", hint: "Choose when to work on a task.", icon: "M4 5h16M4 12h16M4 19h16" },
    { id: "remind", name: "Remind me", hint: "Get an alert, with snooze, while the list is open.", icon: "M4 5h16M4 12h16M4 19h16" },
    { id: "assign", name: "Assigned to", hint: "Give a task to someone with list access.", icon: "M4 5h16M4 12h16M4 19h16" },
    { id: "dependencies", name: "Dependencies", hint: "Show what needs to happen first.", icon: "M4 5h16M4 12h16M4 19h16" }
] as const;
export type Feature = (typeof LIST_FEATURES)[number]["id"];
export const isFeature = (v: unknown): v is Feature => LIST_FEATURES.some((f) => f.id === v);
export const featureOf = (id: Feature) => LIST_FEATURES.find((f) => f.id === id)!;
export const CHECKLIST_ICON = "M4 7l2 2 3-4M4 17l2 2 3-4M13 8h7M13 17h7";
const KIND_ICON_GRID = "M3 5h18v14H3zM3 10h18M3 15h18M9 5v14M15 5v14";
export const BOARD_SECTIONS = ["To do", "Doing", "Done"];
export const LIST_VIEWS = ["list", "board", "calendar", "grid"] as const;
export type ListView = (typeof LIST_VIEWS)[number];
export const isListView = (v: unknown): v is ListView => (LIST_VIEWS as readonly string[]).includes(v as string);
export const TODO_VIEWS = ["list", "board", "calendar"] as const satisfies readonly ListView[];
export const todoViews = (current?: ListView): ListView[] => current && !(TODO_VIEWS as readonly string[]).includes(current) ? [...TODO_VIEWS, current] : [...TODO_VIEWS];
export const GRID_ROWS = ["week", "day"] as const;
export type GridRows = (typeof GRID_ROWS)[number];
export type ColMeta = {
    hue?: string;
    start?: string;
    end?: string;
    days?: string[];
};
export type Grid = {
    rows: GridRows;
    cols: string[];
    workweek?: boolean;
    colMeta?: Record<string, ColMeta>;
};
export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const DEFAULT_GRID: Grid = { rows: "week", cols: ["Plan"] };
export const gridWeekdays = (g: Grid) => (g.workweek ? WEEKDAYS.slice(0, 5) : WEEKDAYS);
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
export const isIsoDay = (v: unknown): boolean => typeof v === "string" && ISO_DAY.test(v) && !Number.isNaN(Date.parse(`${v}T12:00:00Z`)) && new Date(`${v}T12:00:00Z`).toISOString().startsWith(v);
export const weekdayName = (v: string): string | null => {
    const m = /^(?:(mon)(?:day)?|(tue)(?:s|sday)?|(wed)(?:s|nesday)?|(thu)(?:r|rs|rsday)?|(fri)(?:day)?|(sat)(?:urday)?|(sun)(?:day)?)\.?$/.exec(v.trim().toLowerCase());
    const k = m?.slice(1).find(Boolean);
    return k ? k[0].toUpperCase() + k.slice(1) : null;
};
export const weekdayOf = (iso: string) => WEEKDAYS[(new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7];
export const PLANNER_PERIODS = ["day", "week", "month", "range", "none"] as const;
export type PlannerPeriod = (typeof PLANNER_PERIODS)[number];
export const isPlannerPeriod = (v: unknown): v is PlannerPeriod => (PLANNER_PERIODS as readonly unknown[]).includes(v);
export const RANGE_MAX_DAYS = 62;
const dayNumber = (iso: string) => Date.parse(`${iso}T00:00:00Z`) / 86400000;
export const isoPlusDays = (iso: string, n: number) => new Date((dayNumber(iso) + n) * 86400000).toISOString().slice(0, 10);
export function cleanRange(v: unknown): {
    start: string;
    end: string;
} | null {
    if (!v || typeof v !== "object")
        return null;
    const { start, end } = v as Record<string, unknown>;
    if (!isIsoDay(start) || !isIsoDay(end) || (end as string) < (start as string))
        return null;
    const s = start as string, e = end as string;
    return { start: s, end: dayNumber(e) - dayNumber(s) >= RANGE_MAX_DAYS ? isoPlusDays(s, RANGE_MAX_DAYS - 1) : e };
}
export const rangeDays = (r: {
    start: string;
    end: string;
}): string[] => Array.from({ length: dayNumber(r.end) - dayNumber(r.start) + 1 }, (_, i) => isoPlusDays(r.start, i));
export function periodOf(o: ToolOptions): PlannerPeriod {
    if (isPlannerPeriod(o.period))
        return o.period;
    const view = o.listView ?? "grid";
    return view === "grid" ? ((o.grid ?? DEFAULT_GRID).rows === "day" ? "day" : "week") : view === "calendar" ? "month" : "none";
}
export const SOMEDAY = "Someday";
export function slotRenames(oldCols: readonly string[], typed: readonly string[]): Record<string, string> {
    const low = (x: string) => x.trim().toLowerCase();
    const olds = new Set(oldCols.map(low)), news = typed.map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
    if (news.length !== oldCols.length)
        return {};
    const count = (name: string) => news.filter((x) => low(x) === low(name)).length;
    const out: Record<string, string> = {};
    for (let i = 0; i < Math.min(oldCols.length, news.length); i++) {
        const was = oldCols[i], now = news[i];
        if (low(was) === low(now) || news.some((x) => low(x) === low(was)))
            continue;
        if (!olds.has(low(now)) || count(now) > 1)
            out[was] = now;
    }
    return out;
}
export function renameColMeta(meta: Record<string, ColMeta> | undefined, renames: Record<string, string>): Record<string, ColMeta> | undefined {
    if (!meta)
        return meta;
    const out: Record<string, ColMeta> = {};
    for (const [k, v] of Object.entries(meta))
        out[renames[k] ?? k] = { ...out[renames[k] ?? k], ...v };
    return out;
}
export const gridCell = (g: Grid, day: unknown, slot: unknown, f: {
    dated?: boolean;
    someday?: boolean;
} = {}) => {
    const rows = g.rows === "week" ? WEEKDAYS : ["Today"];
    let d: string | null = null;
    if (typeof day === "string") {
        const t = day.trim();
        if (f.someday && t.toLowerCase() === SOMEDAY.toLowerCase())
            d = SOMEDAY;
        else if (isIsoDay(t))
            d = f.dated ? t : g.rows === "week" ? weekdayOf(t) : "Today";
        else
            d = rows.find((x) => x.toLowerCase() === t.toLowerCase()) ?? (g.rows === "week" ? weekdayName(t) : null);
    }
    const c = typeof slot === "string" ? g.cols.find((x) => x.toLowerCase() === slot.trim().toLowerCase()) : null;
    return { day: d ?? rows[0], slot: c ?? g.cols[0] };
};
export const gridDayKnown = (g: Grid, day: unknown, f: {
    dated?: boolean;
    someday?: boolean;
    norows?: boolean;
} = {}) => {
    if (g.rows !== "week" || f.norows || typeof day !== "string" || !day.trim())
        return true;
    const t = day.trim();
    return /^(?:today|tomorrow|someday)$/i.test(t) || isIsoDay(t) || !!weekdayName(t);
};
export const GRID_DAY_ERROR = "Choose a day from this app's grid: Mon, Tue, Wed, Thu, Fri, Sat or Sun.";
export const WORKOUT_UNITS = ["kg", "lb"] as const;
export type WorkoutUnit = (typeof WORKOUT_UNITS)[number];
export const isWorkoutUnit = (v: unknown): v is WorkoutUnit => v === "kg" || v === "lb";
export const SET_TAGS = ["warmup", "normal", "failure"] as const;
export type SetTag = (typeof SET_TAGS)[number];
export const isSetTag = (v: unknown): v is SetTag => (SET_TAGS as readonly string[]).includes(v as string);
export const WORKOUT_SECTIONS = ["Warm-up", "Main"];
export const mainSection = (sections: string[]): string => sections.find((x) => /^(main|work|workout)$/i.test(x)) ?? sections[sections.length - 1] ?? "Main";
export const PLATES: Record<WorkoutUnit, number[]> = {
    kg: [25, 20, 15, 10, 5, 2.5, 1.25],
    lb: [45, 35, 25, 10, 5, 2.5],
};
export const BAR: Record<WorkoutUnit, number> = { kg: 20, lb: 45 };
export function platesFor(total: number, unit: WorkoutUnit, bar = BAR[unit]) {
    const each = (total - bar) / 2;
    if (!(each > 0))
        return null;
    const out: {
        plate: number;
        n: number;
    }[] = [];
    let left = each;
    for (const p of PLATES[unit]) {
        const n = Math.floor((left + 1e-9) / p);
        if (n > 0) {
            out.push({ plate: p, n });
            left -= n * p;
        }
    }
    if (!out.length)
        return null;
    return { bar, each, plates: out, short: Math.round(left * 100) / 100 };
}
export const REST_DEFAULT = 90;
import appConfig from "../../../local/adapters/unit_cd9adae733bcf7e7.ts";
import { isHue } from "./tool-palette.ts";
import { cleanFieldDefs, type FieldDef } from "./planner-fields.ts";
import { NOTE_STARTERS, isNoteStarter } from "./note-templates.ts";
import { nicheOf } from "./bodies/reminders/niches.ts";
import { isReminderRepeat, type ReminderRepeat } from "./list-data.ts";
export const USER_TEMPLATE_ID = /^pl_[0-9a-f]{16}$/;
const CLOCK_HM = /^([01]\d|2[0-3]):[0-5]\d$/;
export const WORKOUT_ROWS_MAX = appConfig.toolDataLimits.rowsPerWorkout;
export const LOG_VALUES = [
    { id: "count", name: "Count", unit: "", step: 1, dp: 0, sums: true, quick: [1, 2, 5] },
    { id: "ml", name: "Milliliters", unit: "ml", step: 50, dp: 0, sums: true, quick: [200, 250, 500] },
    { id: "kg", name: "Kilograms", unit: "kg", step: 0.1, dp: 1, sums: false, quick: [] },
    { id: "cm", name: "Centimeters", unit: "cm", step: 0.5, dp: 1, sums: false, quick: [] },
    { id: "minutes", name: "Minutes", unit: "min", step: 5, dp: 0, sums: true, quick: [15, 30, 60] },
    { id: "km", name: "Kilometers", unit: "km", step: 0.5, dp: 2, sums: true, quick: [1, 3, 5] },
    { id: "pages", name: "Pages", unit: "pages", step: 1, dp: 0, sums: true, quick: [10, 20, 50] },
    { id: "amount", name: "Amount", unit: "", step: 1, dp: 2, sums: true, quick: [] },
    { id: "scale", name: "Scale 1–5", unit: "", step: 1, dp: 0, sums: false, quick: [1, 2, 3, 4, 5] },
    { id: "yesno", name: "Done / not", unit: "", step: 1, dp: 0, sums: true, quick: [1] }
] as const;
export type LogValue = (typeof LOG_VALUES)[number]["id"];
export const isLogValue = (v: unknown): v is LogValue => LOG_VALUES.some((x) => x.id === v);
export const logValueOf = (id: LogValue | undefined) => LOG_VALUES.find((x) => x.id === id) ?? LOG_VALUES[0];
const MEASURE_WHAT: Partial<Record<LogValue, string>> = { kg: "Weight", cm: "Length", km: "Distance", ml: "Volume" };
export function logValueName(id: LogValue | undefined, unit?: string | null): string {
    const v = logValueOf(id), own = (unit ?? "").trim(), what = MEASURE_WHAT[v.id];
    return what && own && own !== v.unit ? `${what} (${own})` : v.name;
}
export const LOG_VIEWS = ["ring", "trend", "bars", "calendar", "list"] as const;
export type LogView = (typeof LOG_VIEWS)[number];
export type ExpenseEntryFields = {
    description?: string | null;
    payer?: string | null;
};
export const isLogView = (v: unknown): v is LogView => (LOG_VIEWS as readonly string[]).includes(v as string);
export const GOAL_PERIODS = ["day", "week", "month", "year", "total"] as const;
export const QUICK_MAX = 6;
export const GOAL_KINDS = ["min", "max", "reach"] as const;
export type GoalKind = (typeof GOAL_KINDS)[number];
export const isGoalKind = (v: unknown): v is GoalKind => (GOAL_KINDS as readonly string[]).includes(v as string);
export type GoalPeriod = (typeof GOAL_PERIODS)[number];
export type Goal = {
    per: GoalPeriod;
    target: number;
    kind?: GoalKind;
    from?: number;
};
export const TRACKER_MODULES = [
    { id: "quick", name: "Quick add", group: "Logging", hint: "One-tap buttons for the amounts you log most." },
    { id: "tally", name: "Big counter", group: "Logging", hint: "Large − and + buttons, like a hand clicker.", only: ["count"] },
    { id: "faces", name: "Faces", group: "Logging", hint: "Pick a face instead of a number.", only: ["scale"] },
    { id: "duration", name: "Start & end time", group: "Logging", hint: "Log from and to; the length is worked out.", only: ["minutes"] },
    { id: "rating", name: "Rating", group: "Logging", hint: "Give each entry one to five stars, like sleep quality." },
    { id: "categories", name: "Categories", group: "Organize", hint: "Split entries by category and see the breakdown." },
    { id: "notes", name: "Notes", group: "Organize", hint: "Add a short note to any entry." },
    { id: "streaks", name: "Streaks", group: "Insights", hint: "Days in a row, and your best run." },
    { id: "stats", name: "Stats", group: "Insights", hint: "The Stats page: averages, best days and change over time." }
] as const;
export type TrackerModule = (typeof TRACKER_MODULES)[number]["id"];
export const isTrackerModule = (v: unknown): v is TrackerModule => TRACKER_MODULES.some((m) => m.id === v);
export const trackerModulesFor = (value: LogValue | undefined) => TRACKER_MODULES.filter((m) => !("only" in m) || (m.only as readonly string[]).includes(value ?? "count"));
export const trackerModuleName = (id: TrackerModule, value: LogValue | undefined, streaks = true): {
    name: string;
    hint: string;
} => {
    const m = TRACKER_MODULES.find((x) => x.id === id)!;
    if (id === "categories" && value === "yesno" && streaks)
        return { name: "Habits", hint: "A checklist of named habits, each with its own streak." };
    return { name: m.name, hint: m.hint };
};
export function legacyTrackerModules(o: ToolOptions): TrackerModule[] {
    const out: TrackerModule[] = [];
    if (logValueOf(o.value).quick.length || o.quick?.length)
        out.push("quick");
    if (o.tags?.length)
        out.push("categories");
    out.push("notes", "streaks");
    return out;
}
export const PLANNER_MODULES = [
    { id: "dated", name: "Dated weeks", group: "Calendar", hint: "Page through real weeks. A line without a date repeats every week." },
    { id: "someday", name: "Someday", group: "Calendar", hint: "A row for things with no day yet — move them in when you’re ready." },
    { id: "time", name: "Times", group: "Lines", hint: "A start time and a length on each line, in time order." },
    { id: "colour", name: "Colors", group: "Lines", hint: "Highlight a line in a color." },
    { id: "notes", name: "Notes & links", group: "Lines", hint: "A recipe, a link or a detail on any line." },
    { id: "place", name: "Place & person", group: "Lines", hint: "A room and who’s there — classes, appointments." },
    { id: "progress", name: "Day progress", group: "Lines", hint: "How much of each day is done." },
    { id: "grocery", name: "Shopping list", group: "Lines", hint: "Send a meal’s ingredients to one of your lists." }
] as const;
export type PlannerModule = (typeof PLANNER_MODULES)[number]["id"];
export const isPlannerModule = (v: unknown): v is PlannerModule => PLANNER_MODULES.some((m) => m.id === v);
export const plannerModuleName = (id: PlannerModule, rows: GridRows | undefined) => {
    const m = PLANNER_MODULES.find((x) => x.id === id)!;
    if (id === "dated" && rows === "day")
        return { name: "Dated days", hint: "Page through real days. A line without a date repeats every day." };
    return { name: m.name, hint: m.hint };
};
export const plannerModules = (o: ToolOptions | undefined): Set<PlannerModule> => new Set((o?.modules ?? []).filter(isPlannerModule));
export const PLANNER_LOOK_IDS = [
    "week", "grid", "meals", "dinners", "timetable", "day", "timeblock", "routine", "board", "milestones", "list",
    "calendar", "trip", "event", "budget", "content"
] as const;
export type PlannerLookId = (typeof PLANNER_LOOK_IDS)[number];
export const isPlannerLook = (v: unknown): v is PlannerLookId => (PLANNER_LOOK_IDS as readonly unknown[]).includes(v);
const LOOK_SHAPE: Record<PlannerLookId, {
    view: ListView;
    rows?: GridRows | "range";
    oneCol?: true;
}> = {
    week: { view: "grid", rows: "week", oneCol: true }, grid: { view: "grid", rows: "week" },
    meals: { view: "grid", rows: "week" }, dinners: { view: "grid", rows: "week", oneCol: true },
    timetable: { view: "grid", rows: "week" }, day: { view: "grid", rows: "day" },
    timeblock: { view: "grid", rows: "day", oneCol: true }, routine: { view: "grid", rows: "day" },
    trip: { view: "grid", rows: "range", oneCol: true },
    board: { view: "board" }, milestones: { view: "list" }, event: { view: "list" }, budget: { view: "list" }, list: { view: "list" },
    calendar: { view: "calendar" }, content: { view: "calendar" },
};
export function lookFits(look: PlannerLookId, o: ToolOptions): boolean {
    const s = LOOK_SHAPE[look], view = o.listView ?? "grid";
    if (s.view !== view)
        return false;
    if (view !== "grid")
        return true;
    const g = o.grid ?? DEFAULT_GRID, range = o.period === "range";
    if (s.rows === "range" ? !range : range || s.rows !== g.rows)
        return false;
    return !s.oneCol || g.cols.length === 1;
}
export const WORKOUT_MODULES = [
    { id: "days", name: "Program days", group: "Program", hint: "Each block is a day. See one at a time; the next comes up after each session." }
] as const;
export type WorkoutModule = (typeof WORKOUT_MODULES)[number]["id"];
export const isWorkoutModule = (v: unknown): v is WorkoutModule => WORKOUT_MODULES.some((m) => m.id === v);
export const NOTE_MODULES = [
    { id: "audio", name: "Audio notes", group: "Notes", hint: "Keep voice recordings or transcribe them into editable text." }
] as const;
export type NoteModule = (typeof NOTE_MODULES)[number]["id"];
export const isNoteModule = (v: unknown): v is NoteModule => NOTE_MODULES.some((m) => m.id === v);
export const noteModules = (o: ToolOptions | undefined): Set<NoteModule> => new Set((o?.modules ?? []).filter(isNoteModule));
export const NOTE_VIEWS = ["sticky", "page", "template", "sheet"] as const;
export type NoteView = (typeof NOTE_VIEWS)[number];
export const isNoteView = (v: unknown): v is NoteView => (NOTE_VIEWS as readonly string[]).includes(v as string);
export const PAGE_MAX = appConfig.toolDataLimits.noteCharacters;
export const TIMER_MODES = ["countdown", "stopwatch", "intervals", "cycles"] as const;
export type TimerMode = (typeof TIMER_MODES)[number];
export const isTimerMode = (v: unknown): v is TimerMode => (TIMER_MODES as readonly string[]).includes(v as string);
export const TIMER_FACES = ["classic", "flip", "minimal", "digital", "ring", "bar", "serif"] as const;
export type TimerFace = (typeof TIMER_FACES)[number];
export const timerFaceOf = (v: unknown): TimerFace => (TIMER_FACES as readonly unknown[]).includes(v) ? v as TimerFace : "classic";
export const TIMER_COUNT_DIRECTIONS = ["remaining", "elapsed"] as const;
export type TimerCountDirection = (typeof TIMER_COUNT_DIRECTIONS)[number];
export const timerCountDirectionOf = (v: unknown): TimerCountDirection => v === "elapsed" ? "elapsed" : "remaining";
export type TimerRun = {
    id?: string;
    at: number;
    until: number | null;
    round?: number;
    phase?: "work" | "rest";
    revision?: number;
    pausedAt?: number | null;
    pausedSeconds?: number;
};
export const TIMER_MAX_SECONDS = 24 * 3600;
export const TIMER_RUN_REVISION_MAX = Number.MAX_SAFE_INTEGER - 1;
export const timerRunId = (run: TimerRun): string => run.id ?? `${run.at}:${run.until}`;
export const timerIsPaused = (run: TimerRun): boolean => run.pausedAt !== undefined && run.pausedAt !== null;
export function timerRunElapsed(run: TimerRun, now: number): number {
    const elapsed = Math.max(0, (run.pausedAt ?? now) - run.at - (run.pausedSeconds ?? 0));
    return run.until === null ? elapsed : Math.min(Math.max(0, run.until - run.at), elapsed);
}
export const timerRunRemaining = (run: TimerRun, now: number): number | null => run.until === null ? null : Math.max(0, run.until - run.at - timerRunElapsed(run, now));
export const timerRunDeadline = (run: TimerRun): number | null => timerIsPaused(run) || run.until === null ? null : run.until + (run.pausedSeconds ?? 0);
export type TimerPhase = {
    phase: "work" | "rest" | "run";
    round: number;
    rounds: number;
    left: number;
    length: number;
    done: boolean;
};
export function timerPhase(o: ToolOptions, elapsed: number): TimerPhase {
    const mode = o.mode ?? "countdown";
    const e = Math.max(0, Math.floor(elapsed));
    if (mode === "stopwatch")
        return { phase: "run", round: 1, rounds: 1, left: e, length: 0, done: false };
    if (mode === "countdown") {
        const len = o.seconds ?? 300;
        return { phase: "run", round: 1, rounds: 1, left: Math.max(0, len - e), length: len, done: e >= len };
    }
    const on = mode === "intervals" ? (o.work ?? 20) : (o.focus ?? 25 * 60);
    const off = mode === "intervals" ? (o.rest ?? 10) : (o.break ?? 5 * 60);
    const rounds = Math.max(1, o.rounds ?? (mode === "intervals" ? 8 : 4));
    const cycle = Math.max(1, on + off);
    const total = cycle * rounds;
    if (e >= total)
        return { phase: "rest", round: rounds, rounds, left: 0, length: off, done: true };
    const round = Math.floor(e / cycle) + 1;
    const into = e % cycle;
    return into < on
        ? { phase: "work", round, rounds, left: on - into, length: on, done: false }
        : { phase: "rest", round, rounds, left: cycle - into, length: off, done: false };
}
export function timerLength(o: ToolOptions): number | null {
    const mode = o.mode ?? "countdown";
    if (mode === "stopwatch")
        return null;
    if (mode === "countdown")
        return o.seconds ?? 300;
    const on = mode === "intervals" ? (o.work ?? 20) : (o.focus ?? 25 * 60);
    const off = mode === "intervals" ? (o.rest ?? 10) : (o.break ?? 5 * 60);
    return Math.max(1, on + off) * Math.max(1, o.rounds ?? (mode === "intervals" ? 8 : 4));
}
export const EMBED_KINDS = ["image", "youtube", "url", "pdf"] as const;
export type EmbedKind = (typeof EMBED_KINDS)[number];
export const isEmbedKind = (v: unknown): v is EmbedKind => (EMBED_KINDS as readonly string[]).includes(v as string);
export const EMBED_MAX = 12;
export function cleanUrl(v: unknown): string | null {
    if (typeof v !== "string")
        return null;
    const t = v.trim().slice(0, 2000);
    if (!t)
        return null;
    try {
        const u = new URL(t);
        return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
    }
    catch {
        return null;
    }
}
export const DOC_KINDS = ["flowchart", "drawing", "ebook", "youtube", "image", "text", ...MAKER_KINDS] as const satisfies readonly ToolKind[];
export type DocKind = (typeof DOC_KINDS)[number];
export const isDocKind = (k: unknown): k is DocKind => (DOC_KINDS as readonly string[]).includes(k as string);
export const docContentKey = (kind: DocKind) => kind === "flowchart" || kind === "drawing" ? kind : `ready:${kind}`;
export function legacyDocKind(key: string): DocKind | null {
    if (key === "flowchart" || key === "drawing")
        return key;
    const kind = key.startsWith("ready:") ? key.slice(6) : null;
    return isDocKind(kind) && kind !== "flowchart" && kind !== "drawing" ? kind : null;
}
export const DOC_STARTERS = ["process", "decision", "user", "lanes"] as const;
export type DocStarter = (typeof DOC_STARTERS)[number];
export const DOC_BACKGROUNDS = ["dots", "lines", "grid", "none"] as const;
export type DocBackground = (typeof DOC_BACKGROUNDS)[number];
export function youtubeId(v: string): string | null {
    const m = v.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/) ?? v.match(/^([A-Za-z0-9_-]{11})$/);
    return m ? m[1] : null;
}
export const PRIORITIES = [
    { n: 3, id: "high", name: "High" },
    { n: 2, id: "medium", name: "Medium" },
    { n: 1, id: "low", name: "Low" }
] as const;
export const cleanPriority = (v: unknown): number | null => {
    if (v === null || v === "" || v === "none")
        return null;
    if (typeof v === "number")
        return PRIORITIES.some((p) => p.n === v) ? v : null;
    if (typeof v === "string") {
        const hit = PRIORITIES.find((p) => p.id === v.trim().toLowerCase() || p.name.toLowerCase() === v.trim().toLowerCase());
        return hit ? hit.n : null;
    }
    return null;
};
export type ToolOptions = {
    features?: Feature[];
    sections?: string[];
    reset?: "daily" | "weekly" | "monthly";
    listView?: ListView;
    grid?: Grid;
    wip?: number;
    look?: PlannerLookId | null;
    period?: PlannerPeriod;
    range?: {
        start: string;
        end: string;
    } | null;
    fields?: FieldDef[];
    madeFrom?: string;
    basedOn?: string;
    defaultRepeat?: ReminderRepeat | "once";
    defaultLead?: number;
    value?: LogValue;
    unit?: string;
    goal?: Goal | null;
    tags?: string[];
    view?: LogView | NoteView;
    quick?: number[];
    payers?: string[];
    modules?: string[];
    template?: string[];
    colour?: string;
    affirmation?: {
        gap: number;
        sound: string;
        voice: number;
        music: number;
        noise: boolean;
    };
    local_0154264b9851?: {
        speaker: string;
        mood: string;
        direction: string;
        pace: number;
        gap: number;
        sound: string;
        voiceVolume: number;
        music: number;
        spent: number;
        clips: Record<string, {
            speaker: string;
            mood: string;
            direction: string;
            pace: number;
            chars: number;
            local_be379a30f1aa: number;
            estimated: boolean;
            at: number;
            sig: string;
        }>;
        order?: string[];
        scene?: "leaves" | "meditation" | "ocean" | "night";
    };
    voiceNotes?: {
        noise: boolean;
    };
    music?: {
        tracks: MusicTrack[];
        shuffle: boolean;
        repeat: MusicRepeat;
    };
    noteStarter?: string;
    sort?: "edited" | "created" | "title";
    mode?: TimerMode;
    face?: TimerFace;
    countDirection?: TimerCountDirection;
    seconds?: number;
    work?: number;
    rest?: number;
    rounds?: number;
    focus?: number;
    break?: number;
    run?: TimerRun | null;
    media?: EmbedKind;
    src?: string[];
    layout?: "weekly" | "table" | "standard";
    autoReset?: boolean;
    weekStart?: string;
    canvasStart?: DocStarter;
    canvasBg?: DocBackground;
};
const LEGACY_TYPES: Record<string, Feature[]> = {
    checklist: [], shopping: ["qty"], packing: ["progress"], deadlines: ["due"], board: ["sections"], routine: ["routine"],
};
export type MusicTrack = {
    id: string;
    title: string;
    artist?: string;
    ms: number;
    mime: string;
    bytes: number;
    at: number;
};
export type MusicRepeat = "off" | "all" | "one";
export const MUSIC_TRACKS_MAX = 300;
const MUSIC_TRACK_ID = /^at_[0-9a-f]{20}$/;
const cleanMusic = (value: unknown): ToolOptions["music"] | undefined => {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return undefined;
    const m = value as Record<string, unknown>, seen = new Set<string>(), tracks: MusicTrack[] = [];
    const text = (v: unknown, cap: number) => typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, cap) : "";
    for (const raw of Array.isArray(m.tracks) ? m.tracks : []) {
        if (tracks.length >= MUSIC_TRACKS_MAX)
            break;
        if (!raw || typeof raw !== "object" || Array.isArray(raw))
            continue;
        const t = raw as Record<string, unknown>, id = typeof t.id === "string" ? t.id : "";
        if (!MUSIC_TRACK_ID.test(id) || seen.has(id))
            continue;
        const mime = typeof t.mime === "string" && /^audio\/[a-z0-9.+-]{1,32}$/.test(t.mime) ? t.mime : "";
        const title = text(t.title, 200), artist = text(t.artist, 120);
        if (!mime || !title)
            continue;
        seen.add(id);
        tracks.push({ id, title, ...(artist ? { artist } : {}),
            ms: Math.round(Math.max(0, Math.min(86400000, num(t.ms) ?? 0))), mime,
            bytes: Math.round(Math.max(0, Math.min(appConfig.storage.musicTrackMaxBytes, num(t.bytes) ?? 0))),
            at: Math.round(Math.max(0, num(t.at) ?? 0)) });
    }
    return { tracks, shuffle: m.shuffle === true, repeat: m.repeat === "all" || m.repeat === "one" ? m.repeat : "off" };
};
const strList = (v: unknown, max: number, cap: number): string[] | undefined => {
    if (!Array.isArray(v))
        return undefined;
    const xs = v.filter((x): x is string => typeof x === "string")
        .map((x) => x.replace(/\s+/g, " ").trim().slice(0, max)).filter(Boolean);
    return xs.length ? [...new Set(xs)].slice(0, cap) : undefined;
};
const secs = (v: unknown, max = TIMER_MAX_SECONDS): number | undefined => {
    const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
    return Number.isFinite(n) && n >= 1 ? Math.min(max, Math.round(n)) : undefined;
};
const num = (v: unknown): number | undefined => {
    const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
    return Number.isFinite(n) ? n : undefined;
};
export function cleanOptions(kind: ToolKind, v: unknown): ToolOptions {
    const out = cleanTypeOptions(kind, v);
    const from = v && typeof v === "object" ? (v as {
        basedOn?: unknown;
    }).basedOn : undefined;
    if (typeof from === "string" && from !== CUSTOM_PRESET && presetIn(kind, from))
        out.basedOn = from;
    const app = v && typeof v === "object" ? (v as {
        madeFrom?: unknown;
    }).madeFrom : undefined;
    if (typeof app === "string" && USER_TEMPLATE_ID.test(app))
        out.madeFrom = app;
    return out;
}
function cleanTypeOptions(kind: ToolKind, v: unknown): ToolOptions {
    if (!v || typeof v !== "object")
        return {};
    const o = v as Record<string, unknown>;
    const out: ToolOptions = {};
    switch (TYPE_OF[kind]) {
        case "list": {
            if (Array.isArray(o.features))
                out.features = [...new Set(o.features.filter(isFeature).filter(f => kind === "todo" || ["qty", "due", "sections", "progress", "routine", "priority"].includes(f) || (kind === "reminder" && f === "images")))];
            else if (typeof o.type === "string" && o.type in LEGACY_TYPES)
                out.features = LEGACY_TYPES[o.type];
            const secs2 = strList(o.sections, 24, 8);
            if (secs2)
                out.sections = secs2;
            if (o.reset === "daily" || o.reset === "weekly" || (kind === "planner" && o.reset === "monthly"))
                out.reset = o.reset;
            const wip = num(o.wip);
            if (wip !== undefined && wip >= 0)
                out.wip = Math.min(99, Math.round(wip));
            if (isListView(o.listView))
                out.listView = o.listView;
            const g = o.grid && typeof o.grid === "object" ? (o.grid as Record<string, unknown>) : null;
            if (g) {
                const cols = strList(g.cols, 20, 8);
                out.grid = { rows: g.rows === "day" ? "day" : "week", cols: cols ?? DEFAULT_GRID.cols };
                if (g.workweek === true && out.grid.rows === "week")
                    out.grid.workweek = true;
                const cm = g.colMeta && typeof g.colMeta === "object" ? (g.colMeta as Record<string, unknown>) : null;
                if (cm && kind === "planner") {
                    const meta: Record<string, ColMeta> = {};
                    for (const c of out.grid.cols) {
                        const key = c in cm ? c : Object.keys(cm).find((k) => k.trim().toLowerCase() === c.toLowerCase());
                        const v = key !== undefined && cm[key] && typeof cm[key] === "object" ? (cm[key] as Record<string, unknown>) : null;
                        if (!v)
                            continue;
                        const m: ColMeta = {};
                        if (isHue(v.hue))
                            m.hue = v.hue;
                        if (typeof v.start === "string" && CLOCK_HM.test(v.start))
                            m.start = v.start;
                        if (typeof v.end === "string" && CLOCK_HM.test(v.end))
                            m.end = v.end;
                        if (Array.isArray(v.days)) {
                            const d = WEEKDAYS.filter((w) => (v.days as unknown[]).includes(w));
                            if (d.length && d.length < 7)
                                m.days = d;
                        }
                        if (Object.keys(m).length)
                            meta[c] = m;
                    }
                    if (Object.keys(meta).length)
                        out.grid.colMeta = meta;
                }
            }
            if (kind === "planner" && Array.isArray(o.modules))
                out.modules = [...new Set(o.modules.filter(m => m === "images" || isPlannerModule(m)))];
            if (kind === "planner") {
                if (isPlannerLook(o.look))
                    out.look = o.look;
                if (isPlannerPeriod(o.period))
                    out.period = o.period;
                const range = cleanRange(o.range);
                if (range)
                    out.range = range;
                const fields = cleanFieldDefs(o.fields);
                if (fields)
                    out.fields = fields;
            }
            if (kind === "reminder") {
                if (o.defaultRepeat === "once" || isReminderRepeat(o.defaultRepeat))
                    out.defaultRepeat = o.defaultRepeat;
                const lead = num(o.defaultLead);
                if (lead !== undefined && Number.isInteger(lead) && (lead === 0 || (lead >= 60 && lead <= 60 * 86400)))
                    out.defaultLead = lead;
            }
            return out;
        }
        case "workout": {
            if (isWorkoutUnit(o.unit))
                out.unit = o.unit;
            const rest = secs(o.rest, 900);
            if (rest !== undefined)
                out.rest = rest;
            const ws = strList(o.sections, 24, 6);
            if (ws)
                out.sections = ws;
            if (Array.isArray(o.modules))
                out.modules = [...new Set(o.modules.filter(isWorkoutModule))];
            if (o.layout === "weekly")
                out.layout = "weekly";
            if (typeof o.autoReset === "boolean")
                out.autoReset = o.autoReset;
            if (typeof o.weekStart === "string" && isIsoDay(o.weekStart))
                out.weekStart = o.weekStart;
            if (o.run === null)
                out.run = null;
            else if (o.run && typeof o.run === "object") {
                const r = o.run as Record<string, unknown>;
                const at = num(r.at);
                if (at !== undefined && at > 0) {
                    out.run = { at: Math.round(at), until: null };
                    if (typeof r.id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(r.id))
                        out.run.id = r.id;
                }
            }
            return out;
        }
        case "log": {
            if (isLogValue(o.value))
                out.value = o.value;
            const unit = typeof o.unit === "string" ? o.unit.replace(/\s+/g, " ").trim().slice(0, 12) : "";
            if (unit)
                out.unit = unit;
            const g = o.goal && typeof o.goal === "object" ? (o.goal as Record<string, unknown>) : null;
            if (o.goal === null)
                out.goal = null;
            if (g) {
                const target = num(g.target);
                const per = (GOAL_PERIODS as readonly string[]).includes(String(g.per)) ? (g.per as GoalPeriod) : "day";
                if (target !== undefined && target > 0 && target <= 1e9) {
                    out.goal = { per, target };
                    if (isGoalKind(g.kind) && g.kind !== "min")
                        out.goal.kind = g.kind;
                    const from = num(g.from);
                    if (out.goal.kind === "reach" && from !== undefined && Math.abs(from) <= 1e9)
                        out.goal.from = Math.round(from * 100) / 100;
                }
            }
            if (Array.isArray(o.modules))
                out.modules = [...new Set(o.modules.filter(isTrackerModule))];
            const tags = strList(o.tags, 24, 12);
            if (Array.isArray(o.tags))
                out.tags = tags ?? [];
            if (isLogView(o.view))
                out.view = o.view;
            if (o.layout === "table" || o.layout === "standard")
                out.layout = o.layout;
            if (Array.isArray(o.payers))
                out.payers = strList(o.payers, 40, 20) ?? [];
            if (Array.isArray(o.quick)) {
                const q = o.quick.map(num).filter((n): n is number => n !== undefined && n > 0 && n <= 1e6).map(n => Math.round(n * 100) / 100);
                out.quick = [...new Set(q)].slice(0, QUICK_MAX);
            }
            return out;
        }
        case "note": {
            if (o.voiceNotes && typeof o.voiceNotes === "object" && !Array.isArray(o.voiceNotes)) {
                const v = o.voiceNotes as Record<string, unknown>;
                out.voiceNotes = { noise: v.noise !== false };
            }
            if (o.affirmation && typeof o.affirmation === "object" && !Array.isArray(o.affirmation)) {
                const a = o.affirmation as Record<string, unknown>;
                out.affirmation = {
                    gap: Math.round(Math.max(0, Math.min(10, num(a.gap) ?? 3))),
                    sound: typeof a.sound === "string" ? a.sound.slice(0, 80) : "",
                    voice: Math.max(0, Math.min(1, num(a.voice) ?? 1)),
                    music: Math.max(0, Math.min(1, num(a.music) ?? 0.3)),
                    noise: a.noise !== false,
                };
            }
            if (o.local_0154264b9851 && typeof o.local_0154264b9851 === "object" && !Array.isArray(o.local_0154264b9851)) {
                const a = o.local_0154264b9851 as Record<string, unknown>;
                const voice = (v: unknown) => typeof v === "string" && /^[A-Za-z]{2,24}$/.test(v.trim()) ? v.trim() : null;
                const mood = (v: unknown) => typeof v === "string" && ["natural", "calm", "gentle", "whisper", "confident", "joyful", "sleepy"].includes(v.trim()) ? v.trim() : null;
                const direction = (v: unknown) => typeof v === "string" ? v.trim().slice(0, 80) : "";
                const pace = (v: unknown, fallback: number) => Math.round(Math.max(0.8, Math.min(1.2, num(v) ?? fallback)) * 20) / 20;
                const clips: NonNullable<ToolOptions["local_0154264b9851"]>["clips"] = {};
                if (a.clips && typeof a.clips === "object" && !Array.isArray(a.clips)) {
                    for (const [id, value] of Object.entries(a.clips)) {
                        if (Object.keys(clips).length >= 12)
                            break;
                        if (!/^au_[0-9a-f]{20}$/.test(id) || !value || typeof value !== "object" || Array.isArray(value))
                            continue;
                        const c = value as Record<string, unknown>, speaker = voice(c.speaker), clipMood = mood(c.mood);
                        if (!speaker || !clipMood || typeof c.direction !== "string" || typeof c.pace !== "number" || !Number.isFinite(c.pace)
                            || typeof c.chars !== "number" || !Number.isInteger(c.chars) || c.chars < 1 || c.chars > 2000
                            || typeof c.local_be379a30f1aa !== "number" || !Number.isFinite(c.local_be379a30f1aa) || c.local_be379a30f1aa < 0
                            || typeof c.estimated !== "boolean" || typeof c.at !== "number" || !Number.isFinite(c.at) || c.at < 0
                            || typeof c.sig !== "string" || !/^[0-9a-f]{8}$/.test(c.sig))
                            continue;
                        clips[id] = { speaker, mood: clipMood, direction: direction(c.direction), pace: pace(c.pace, 0.9), chars: c.chars,
                            local_be379a30f1aa: c.local_be379a30f1aa, estimated: c.estimated, at: c.at, sig: c.sig };
                    }
                }
                out.local_0154264b9851 = {
                    speaker: voice(a.speaker) ?? "Ashley", mood: mood(a.mood) ?? "calm", direction: direction(a.direction), pace: pace(a.pace, 0.9),
                    gap: Math.max(0, Math.min(10, num(a.gap) ?? 3)), sound: typeof a.sound === "string" ? a.sound.trim().slice(0, 80) : "",
                    voiceVolume: Math.max(0, Math.min(1, num(a.voiceVolume) ?? 1)), music: Math.max(0, Math.min(1, num(a.music) ?? 0.3)),
                    spent: Math.max(0, Math.min(10000000, num(a.spent) ?? 0)), clips,
                    ...(a.scene === "leaves" || a.scene === "meditation" || a.scene === "ocean" || a.scene === "night" ? { scene: a.scene } : {}),
                    ...(Array.isArray(a.order) ? { order: [...new Set(a.order.filter((id): id is string => typeof id === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(id)))].slice(0, 100) } : {}),
                };
            }
            const music = cleanMusic(o.music);
            if (music)
                out.music = music;
            if (isNoteView(o.view))
                out.view = o.view;
            if (o.noteStarter === "" || isNoteStarter(o.noteStarter))
                out.noteStarter = o.noteStarter;
            if (o.sort === "edited" || o.sort === "created" || o.sort === "title")
                out.sort = o.sort;
            if (Array.isArray(o.modules)) {
                const m = new Set(o.modules.filter(isNoteModule));
                out.modules = [...m];
            }
            const t = strList(o.template, 32, 8);
            if (Array.isArray(o.template))
                out.template = t ?? [];
            return out;
        }
        case "timer": {
            if (isTimerMode(o.mode))
                out.mode = o.mode;
            if ("face" in o)
                out.face = timerFaceOf(o.face);
            if (o.countDirection === "remaining" || o.countDirection === "elapsed")
                out.countDirection = o.countDirection;
            for (const k of ["seconds", "work", "rest", "focus", "break"] as const) {
                const n = secs(o[k]);
                if (n !== undefined)
                    out[k] = n;
            }
            const rounds = num(o.rounds);
            if (rounds !== undefined && rounds >= 1)
                out.rounds = Math.min(99, Math.round(rounds));
            if (o.run === null)
                out.run = null;
            else if (o.run && typeof o.run === "object") {
                const r = o.run as Record<string, unknown>;
                const at = num(r.at), until = r.until === null ? null : num(r.until);
                if (at !== undefined && at > 0) {
                    out.run = { at: Math.round(at), until: until === null || until === undefined ? null : Math.round(until) };
                    if (typeof r.id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(r.id))
                        out.run.id = r.id;
                    const round = num(r.round);
                    if (round !== undefined && round >= 1)
                        out.run.round = Math.min(99, Math.round(round));
                    if (r.phase === "work" || r.phase === "rest")
                        out.run.phase = r.phase;
                    if (typeof r.revision === "number" && Number.isSafeInteger(r.revision) && r.revision >= 0 && r.revision <= TIMER_RUN_REVISION_MAX)
                        out.run.revision = r.revision;
                    if (r.pausedAt === null)
                        out.run.pausedAt = null;
                    else if (typeof r.pausedAt === "number" && Number.isSafeInteger(r.pausedAt) && r.pausedAt >= out.run.at)
                        out.run.pausedAt = r.pausedAt;
                    if (typeof r.pausedSeconds === "number" && Number.isSafeInteger(r.pausedSeconds) && r.pausedSeconds >= 0 && r.pausedSeconds <= Number.MAX_SAFE_INTEGER - out.run.at)
                        out.run.pausedSeconds = r.pausedSeconds;
                }
            }
            return out;
        }
        case "embed": {
            if (isEmbedKind(o.media))
                out.media = o.media;
            if (Array.isArray(o.src)) {
                const xs = o.src.map(cleanUrl).filter((x): x is string => !!x);
                out.src = [...new Set(xs)].slice(0, EMBED_MAX);
            }
            return out;
        }
        case "doc":
            if (kind === "flowchart" && (DOC_STARTERS as readonly string[]).includes(o.canvasStart as string))
                out.canvasStart = o.canvasStart as DocStarter;
            if ((kind === "flowchart" || kind === "drawing") && (DOC_BACKGROUNDS as readonly string[]).includes(o.canvasBg as string))
                out.canvasBg = o.canvasBg as DocBackground;
            return out;
    }
}
export function effectiveOptions(kind: ToolKind, preset: string, options: ToolOptions): ToolOptions {
    const base = presetIn(kind, preset)?.options ?? {};
    const out: ToolOptions = { ...options };
    switch (TYPE_OF[kind]) {
        case "list": {
            let features = options.features ?? base.features ?? [];
            if (options.listView === "calendar" && !features.includes("due"))
                features = [...features, "due"];
            out.features = features;
            out.listView = (isListView(out.listView) ? out.listView : null) ?? (isListView(base.listView) ? base.listView : null) ?? "list";
            if (out.listView === "grid")
                out.grid = out.grid ?? base.grid ?? DEFAULT_GRID;
            if ((features.includes("sections") || out.listView === "board") && !out.sections?.length)
                out.sections = BOARD_SECTIONS;
            if (features.includes("routine") && !out.reset)
                out.reset = base.reset ?? "daily";
            if (kind === "planner")
                out.modules = options.modules ?? [];
            return out;
        }
        case "workout":
            out.unit = isWorkoutUnit(out.unit) ? out.unit : isWorkoutUnit(base.unit) ? base.unit : "kg";
            out.rest = out.rest ?? base.rest ?? REST_DEFAULT;
            out.sections = out.sections ?? base.sections ?? WORKOUT_SECTIONS;
            out.modules = out.modules ?? base.modules ?? [];
            return out;
        case "log": {
            out.value = out.value ?? base.value ?? "count";
            out.goal = out.goal === undefined ? base.goal : out.goal;
            out.tags = out.tags ?? base.tags;
            out.view = (isLogView(out.view) ? out.view : null) ?? (isLogView(base.view) ? base.view : null)
                ?? (out.goal ? "ring" : "bars");
            out.unit = out.unit ?? base.unit ?? logValueOf(out.value).unit;
            out.quick = out.quick ?? base.quick;
            out.layout = out.layout ?? base.layout;
            out.payers = out.payers ?? base.payers;
            out.modules = out.modules ?? base.modules ?? legacyTrackerModules(out);
            return out;
        }
        case "note":
            out.view = (isNoteView(out.view) ? out.view : null) ?? (isNoteView(base.view) ? base.view : null) ?? "sticky";
            out.template = out.template ?? base.template;
            out.noteStarter = out.noteStarter ?? (options.template && JSON.stringify(options.template) !== JSON.stringify(base.template) ? "" : base.noteStarter);
            out.modules = out.modules ?? base.modules;
            out.affirmation = out.affirmation ?? base.affirmation;
            out.local_0154264b9851 = out.local_0154264b9851 ?? base.local_0154264b9851;
            out.music = out.music ?? base.music;
            out.voiceNotes = out.voiceNotes ?? base.voiceNotes ?? (options.basedOn === "voice" ? { noise: true } : undefined);
            return out;
        case "timer":
            out.mode = out.mode ?? base.mode ?? "countdown";
            out.face = timerFaceOf(out.face);
            out.countDirection = timerCountDirectionOf(out.countDirection);
            out.seconds = out.seconds ?? base.seconds ?? 300;
            out.work = out.work ?? base.work ?? 20;
            out.rest = out.rest ?? base.rest ?? 10;
            out.focus = out.focus ?? base.focus ?? 25 * 60;
            out.break = out.break ?? base.break ?? 5 * 60;
            out.rounds = out.rounds ?? base.rounds ?? 4;
            return out;
        case "embed":
            out.media = out.media ?? base.media ?? "image";
            out.src = out.src ?? base.src ?? [];
            return out;
        case "doc":
            return out;
    }
}
export const hasFeature = (o: ToolOptions | undefined, f: Feature) => !!o?.features?.includes(f);
export const featuresIcon = (features: Feature[] | undefined) => features?.length ? featureOf(features[0]).icon : CHECKLIST_ICON;
export const featuresLabel = (features: Feature[] | undefined) => features?.length ? features.map((f) => featureOf(f).name).join(" · ") : "Plain list";
export const KIND_ICON: Record<ToolKind, string> = {
    todo: CHECKLIST_ICON,
    reminder: "M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4",
    planner: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 14h2M13 14h2M9 18h2",
    workout: "M4 9v6M20 9v6M7 6v12M17 6v12M7 12h10",
    tracker: "M4 19V5M4 19h16M8 15l3.5-4 3 2L20 6",
    note: "M6 4h9l3 3v13H6zM9 10h6M9 14h6M9 18h3",
    timer: "M12 8v4l3 2M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M9 2h6",
    embed: "M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M15 8h.01",
    flowchart: "M3 3h6v6H3zM15 15h6v6h-6zM9 6h9v9M15 12l3 3 3-3",
    drawing: "M4 20l1-6L16 3l5 5L10 19zM13 6l5 5",
    ebook: "M5 3h9l5 5v13H5zM14 3v5h5M8 12h8M8 16h6",
    youtube: "M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM10 8l6 4-6 4z",
    image: "M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M15 8h.01",
    text: "M4 7V4h16v3M12 4v16M8 20h8",
    ...makerRecord(m => m.icon),
};
const LOG_VIEW_ICON: Record<LogView, string> = {
    ring: "M12 3a9 9 0 1 0 9 9M12 3a9 9 0 0 1 9 9M12 8v4l3 2",
    trend: "M4 19V5M4 19h16M7 15l4-5 3 2 5-6",
    bars: "M5 20v-7M10 20V8M15 20v-5M20 20V4",
    calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h2M12 14h2M16 14h2M8 18h2M12 18h2",
    list: "M6 3h12v18H6zM9 8h6M9 12h6M9 16h3",
};
const NOTE_VIEW_ICON: Record<NoteView, string> = {
    sticky: "M5 4h14v11l-4 4H5zM19 15h-4v4",
    page: "M6 4h9l3 3v13H6zM9 10h6M9 14h6M9 18h3",
    template: "M5 4h14v16H5zM5 9h14M9 9v11",
    sheet: "M3 4h18v16H3zM3 9h18M3 14h18M8 4v16M14 4v16",
};
const TIMER_MODE_ICON: Record<TimerMode, string> = {
    countdown: "M12 8v4l3 2M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M9 2h6",
    stopwatch: "M12 8v5M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16M9 2h6M18 6l2-2",
    intervals: "M4 12h4l2-5 3 10 2-5h5",
    cycles: "M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M17 3v4h-4M7 21v-4h4",
};
const EMBED_KIND_ICON: Record<EmbedKind, string> = {
    image: "M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M15 8h.01",
    youtube: "M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM10 8l6 4-6 4z",
    url: "M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18",
    pdf: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
};
const LIST_VIEW_ICON: Record<ListView, string> = {
    list: CHECKLIST_ICON,
    grid: KIND_ICON_GRID,
    board: "M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v7h-4z",
    calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2",
};
export function toolIcon(kind: ToolKind, options: ToolOptions | undefined, preset?: string): string {
    switch (TYPE_OF[kind]) {
        case "workout": return KIND_ICON.workout;
        case "list":
            if (kind === "reminder")
                return preset ? nicheOf(preset).icon : KIND_ICON.reminder;
            if (options?.listView && options.listView !== "list")
                return LIST_VIEW_ICON[options.listView];
            return kind === "planner" ? KIND_ICON.planner : featuresIcon(options?.features);
        case "log": return LOG_VIEW_ICON[(isLogView(options?.view) ? options.view : "bars")];
        case "note": return (options?.basedOn ?? preset) === "musicplayer"
            ? "M9 18V6l10-2v12M9 18a3 3 0 1 1-3-3h3M19 16a3 3 0 1 1-3-3h3"
            : (options?.basedOn ?? preset) === "local_4e904c2bdd61"
                ? "M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8.5 9.5v2M12 8v5M15.5 9.5v2"
                : (options?.basedOn ?? preset) === "affirmations"
                    ? "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"
                    : NOTE_VIEW_ICON[(isNoteView(options?.view) ? options.view : "sticky")];
        case "timer": return TIMER_MODE_ICON[options?.mode ?? "countdown"];
        case "embed": return EMBED_KIND_ICON[options?.media ?? "image"];
        case "doc": return KIND_ICON[kind];
    }
}
export function fmtSeconds(total: number): string {
    const s = Math.max(0, Math.round(total));
    if (s < 60)
        return `${s}s`;
    if (s < 600 && s % 60)
        return `${Math.floor(s / 60)}m ${s % 60}s`;
    const m = Math.round(s / 60);
    if (m < 60)
        return `${m} min`;
    return `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}`;
}
export const PARENT_LABEL: Record<ToolKind, string> = {
    todo: "To-do", reminder: "Reminder", planner: "Planner", tracker: "Tracker",
    note: "Notes", timer: "Timer", embed: "Media", workout: "Planner",
    flowchart: "Flowchart", drawing: "Drawing", ebook: "Ebook", youtube: "YouTube", image: "Image", text: "Text",
    ...makerRecord(m => m.label),
};
export function kindLine(kind: ToolKind, preset: string): string {
    const parent = PARENT_LABEL[kind], name = preset !== CUSTOM_PRESET ? presetIn(kind, preset)?.name : null;
    if (!name)
        return parent;
    return name.toLowerCase().includes(parent.toLowerCase()) ? name : `${parent} · ${name}`;
}
export function templateOf(tool: {
    kind: ToolKind;
    preset: string;
    basedOn?: string;
    options?: ToolOptions;
}): string | null {
    const id = tool.preset !== CUSTOM_PRESET ? tool.preset : tool.basedOn ?? tool.options?.basedOn;
    return id && presetIn(tool.kind, id) ? id : null;
}
export const saysParent = (kind: ToolKind, title: string) => title.toLowerCase().includes(PARENT_LABEL[kind].toLowerCase());
export function toolWhat(kind: ToolKind, preset: string, options: ToolOptions | undefined): string {
    const named = preset !== CUSTOM_PRESET ? presetIn(kind, preset)?.title : null;
    switch (TYPE_OF[kind]) {
        case "workout": {
            const n = options?.sections?.length ?? 0;
            return `${named ?? "Workout"} · ${options?.unit ?? "kg"}${n ? ` · ${n} ${n === 1 ? "block" : "blocks"}` : ""}`;
        }
        case "list":
            if (kind === "reminder")
                return "Reminders";
            if (options?.listView === "grid" && options.grid) {
                return `${named ?? "Planner"} · ${options.grid.rows === "week" ? "week" : "day"} × ${options.grid.cols.length}`;
            }
            if (options?.listView === "board")
                return `${named ?? "Board"} · ${(options.sections ?? BOARD_SECTIONS).length} ${((options.sections ?? BOARD_SECTIONS).length) === 1 ? "column" : "columns"}`;
            return named ?? featuresLabel(options?.features);
        case "log": {
            const v = logValueOf(options?.value);
            const unit = options?.unit || v.unit;
            const goal = options?.goal ? ` · ${options.goal.target}${unit ? ` ${unit}` : ""} a ${options.goal.per === "total" ? "goal" : options.goal.per}` : "";
            return `${named ?? v.name}${unit && !named ? ` · ${unit}` : ""}${goal}`;
        }
        case "note": return named ?? (options?.view === "page" ? "Pages" : options?.view === "template" ? "Template" : options?.view === "sheet" ? "Sheet notes" : "Sticky notes");
        case "timer": {
            const m = options?.mode ?? "countdown";
            if (m === "stopwatch")
                return "Stopwatch";
            if (m === "intervals")
                return `${fmtSeconds(options?.work ?? 20)} on, ${fmtSeconds(options?.rest ?? 10)} off × ${options?.rounds ?? 8}`;
            if (m === "cycles")
                return `${fmtSeconds(options?.focus ?? 1500)} focus, ${fmtSeconds(options?.break ?? 300)} break × ${options?.rounds ?? 4}`;
            return fmtSeconds(options?.seconds ?? 300);
        }
        case "embed": {
            const n = options?.src?.length ?? 0;
            const what = options?.media === "youtube" ? "YouTube" : options?.media === "url" ? "Web page"
                : options?.media === "pdf" ? "PDF" : "Image";
            return n ? `${what} · ${n}` : what;
        }
        case "doc": return KIND_LABEL[kind];
    }
}
const ALIASES: Record<string, {
    kind: ToolKind;
    preset?: string;
}> = {
    grocery: { kind: "todo", preset: "grocery" },
    groceries: { kind: "todo", preset: "grocery" },
    tasks: { kind: "todo" },
    reminders: { kind: "reminder" },
    trackers: { kind: "tracker" },
    water: { kind: "tracker", preset: "water" },
    weight: { kind: "tracker", preset: "weight" },
    habits: { kind: "tracker", preset: "habits" },
    notes: { kind: "note" },
    timers: { kind: "timer" },
    pomodoro: { kind: "timer", preset: "pomodoro" },
    stopwatch: { kind: "timer", preset: "stopwatch" },
    media: { kind: "embed" },
    embeds: { kind: "embed" },
    planner: { kind: "planner" },
    planners: { kind: "planner" },
    meals: { kind: "planner", preset: "meals" },
    workout: { kind: "workout" },
    workouts: { kind: "workout" },
    exercise: { kind: "workout" },
};
export function toolRef(v: unknown): {
    kind: ToolKind;
    preset?: string;
} | null {
    if (typeof v !== "string")
        return null;
    const t = v.trim().toLowerCase();
    if (ALIASES[t])
        return ALIASES[t];
    const dot = t.indexOf(".");
    if (dot > 0) {
        const kind = t.slice(0, dot), preset = t.slice(dot + 1);
        return isToolKind(kind) && preset ? { kind, preset } : null;
    }
    return isToolKind(t) ? { kind: t } : null;
}
export function savedToolCaps(plan: unknown): {
    perKind: number;
    total: number;
} | null {
    return plan === "plus" || plan === "pro"
        ? { perKind: appConfig.plans[plan].savedToolsPerKind, total: appConfig.plans[plan].savedToolsTotal } : null;
}
export const TOOL_NAME_MAX = 40;
export const TOOL_BODY_MAX_BYTES = appConfig.toolDataLimits.actionBodyBytes;
export function cleanToolName(v: unknown): string | null {
    if (typeof v !== "string")
        return null;
    const t = v.replace(/\s+/g, " ").trim().slice(0, TOOL_NAME_MAX);
    return t ? t : null;
}
export type Preset = {
    id: string;
    name: string;
    title: string;
    description: string;
    options: ToolOptions;
    noun?: string;
    example?: string;
    group?: string;
    retired?: true;
};
export const REMINDER_PRESETS: Preset[] = [
    { id: "reminders", name: "One-time", title: "Reminders", noun: "reminder list", example: "Reminders", description: "A reminder for a specific date and time.", options: {} },
    { id: "daily", name: "Daily", title: "Daily reminders", noun: "daily reminder list", example: "Every day", description: "Repeat at your chosen time every day.", options: {} },
    { id: "weekly", name: "Weekly", title: "Weekly reminders", noun: "weekly reminder list", example: "Every week", description: "Repeat on your chosen weekday and time.", options: {} },
    { id: "appointments", name: "Appointments", title: "Appointments", noun: "list of appointments", example: "Appointments", description: "Visits and meetings, with an early reminder the day before.", options: {} },
    { id: "bills", name: "Bills & renewals", title: "Bills & renewals", noun: "bills list", example: "Bills", description: "Monthly by default, 3 days’ warning, and this month’s total.", options: {} },
    { id: "medicine", name: "Medicine", title: "Medicine", noun: "medicine list", example: "Medicine", description: "Doses at set times — Taken or Skip, several times in one line.", options: {} },
    { id: "birthdays", name: "Birthdays", title: "Birthdays & anniversaries", noun: "birthday list", example: "Birthdays", description: "Every year, a week’s notice, and the age they turn.", options: {} },
    { id: "events", name: "Countdowns", title: "Countdowns", noun: "countdown list", example: "Countdowns", description: "Trips, weddings, exams — each counts down in days.", options: {} },
    { id: "care", name: "Plants & pets", title: "Plants & pets", noun: "care list", example: "Plants & pets", description: "Watering, flea treatments, boosters — every few days or months, with when each was last done.", options: {} },
    { id: "documents", name: "Documents & expiry", title: "Documents & expiry", noun: "documents list", example: "Documents", description: "Passports, licenses, warranties — a month’s warning before each one expires.", options: {} }
];
export const reminderRepeatForPreset = (preset: string): ReminderRepeat | "once" => nicheOf(preset).repeat ?? "once";
export const reminderDefaults = (preset: string, options?: ToolOptions | null): {
    repeat: ReminderRepeat | "once";
    lead: number;
} => ({
    repeat: options?.defaultRepeat ?? reminderRepeatForPreset(preset),
    lead: options?.defaultLead ?? nicheOf(preset).lead ?? 0,
});
export const TODO_PRESETS: Preset[] = [
    { id: "general", name: "Tasks", title: "Tasks", description: "Tick things off. The plain list.", options: { features: [] } },
    { id: "grocery", name: "Grocery", title: "Grocery", description: "Quantities beside each item, tick as you shop.", options: { features: ["qty"] } },
    { id: "packing", name: "Packing", title: "Packing", description: "Progress as you pack, one-tap reset for the next trip.", options: { features: ["progress"] } },
    { id: "assignments", name: "Study", title: "Study", description: "Assignments, steps and reference links.", options: { features: ["due", "subtasks", "notes"] } },
    { id: "project", name: "Project", title: "Project", description: "To do, Doing, Done. Move lines between sections.", options: { features: ["sections", "priority", "subtasks", "notes", "dependencies"], sections: BOARD_SECTIONS } },
    { id: "chores", name: "Routine", title: "Routine", description: "Recurring chores with progress and history.", options: { features: ["routine", "progress"], reset: "daily" } }
];
const MONEY = ["🍔 Food", "🚌 Transport", "🏠 Home", "💡 Bills", "🛍 Shopping", "🎉 Fun"];
export const TRACKER_PRESETS: Preset[] = [
    { id: "counter", name: "Counter", title: "Counter", group: "Everyday", noun: "counter", example: "Push-ups",
        description: "One big number. Tap to count; undo any time.",
        options: { value: "count", view: "bars", modules: ["tally", "stats"] } },
    { id: "limit", name: "Daily limit", title: "Daily limit", group: "Everyday", noun: "daily limit", example: "Coffee",
        description: "Stay under a number a day — coffee, snacks, screens.",
        options: { value: "count", unit: "cups", goal: { per: "day", target: 3, kind: "max" }, view: "bars", quick: [1], modules: ["quick", "stats"] } },
    { id: "water", name: "Water", title: "Water", group: "Health", noun: "water tracker", example: "Daily water",
        description: "Every glass toward a daily goal, one tap each.",
        options: { value: "ml", goal: { per: "day", target: 2000 }, view: "ring", quick: [250, 350, 500], modules: ["quick", "streaks", "stats", "notes"] } },
    { id: "weight", name: "Weight", title: "Weight", group: "Health", noun: "weight tracker", example: "My weight",
        description: "Weigh-ins as a trend, toward a goal weight you choose.",
        options: { value: "kg", view: "trend", modules: ["stats", "notes"] } },
    { id: "measurements", name: "Body measurements", title: "Body measurements", group: "Health", noun: "body measurements tracker", example: "Measurements",
        description: "Waist, hips, chest and more, each with its own trend.",
        options: { value: "cm", tags: ["Waist", "Hips", "Chest", "Arm", "Thigh", "Neck"], view: "trend", modules: ["categories", "stats", "notes"] } },
    { id: "sleep", name: "Sleep", title: "Sleep", group: "Health", noun: "sleep tracker", example: "Sleep",
        description: "Bedtime to wake-up against eight hours, with how it felt.",
        options: { value: "minutes", goal: { per: "day", target: 480 }, view: "bars", modules: ["duration", "rating", "stats", "streaks", "notes"] } },
    { id: "mood", name: "Mood", title: "Mood", group: "Health", noun: "mood tracker", example: "Daily mood",
        description: "One tap a day on a face; the calendar fills with color.",
        options: { value: "scale", view: "calendar", modules: ["faces", "notes", "stats", "streaks"] } },
    { id: "cycle", name: "Period & symptoms", title: "Period & symptoms", group: "Health", noun: "period and symptoms log", example: "Cycle",
        description: "Tick period days and symptoms; nothing is predicted.",
        options: { value: "yesno", tags: ["Period", "Spotting", "Cramps", "Headache", "Bloating", "Low energy"], view: "calendar", modules: ["categories", "notes", "stats"] } },
    { id: "steps", name: "Walk & run", title: "Walk & run", group: "Fitness", noun: "walking and running tracker", example: "Morning runs",
        description: "Distance a day, against a weekly goal.",
        options: { value: "km", goal: { per: "week", target: 20 }, view: "bars", modules: ["quick", "streaks", "stats", "notes"] } },
    { id: "active", name: "Active days", title: "Active days", group: "Fitness", noun: "active days tracker", example: "Workouts",
        description: "Tick the days you move; keep the week going.",
        options: { value: "yesno", view: "calendar", modules: ["streaks", "stats", "notes"] } },
    { id: "habits", name: "Habits", title: "Habits", group: "Habits & learning", noun: "habit tracker", example: "Morning habits",
        description: "Tick each habit a day; each keeps its own streak.",
        options: { value: "yesno", tags: ["Exercise", "Read", "Meditate"], view: "calendar", modules: ["categories", "streaks", "stats", "notes"] } },
    { id: "mindful", name: "Mindful minutes", title: "Mindful minutes", group: "Habits & learning", noun: "mindfulness tracker", example: "Meditation",
        description: "A few quiet minutes a day, and the streak they build.",
        options: { value: "minutes", goal: { per: "day", target: 10 }, view: "bars", quick: [5, 10, 20], modules: ["quick", "streaks", "stats", "notes"] } },
    { id: "reading", name: "Reading", title: "Reading", group: "Habits & learning", noun: "reading tracker", example: "Reading",
        description: "Pages read, day by day, with the streak.",
        options: { value: "pages", view: "bars", modules: ["quick", "streaks", "stats", "notes"] } },
    { id: "books", name: "Books this year", title: "Books this year", group: "Habits & learning", noun: "reading goal", example: "2026 reading goal",
        description: "Every finished book, rated, against a yearly goal.",
        options: { value: "count", unit: "books", goal: { per: "year", target: 24 }, view: "list", modules: ["rating", "notes", "stats"] } },
    { id: "study", name: "Study hours", title: "Study hours", group: "Habits & learning", noun: "study tracker", example: "Exam revision",
        description: "Focus time by subject, against a weekly goal.",
        options: { value: "minutes", tags: ["Math", "Science", "Language"], goal: { per: "week", target: 600 }, view: "bars", quick: [25, 45, 60], modules: ["quick", "categories", "streaks", "stats", "notes"] } },
    { id: "expenses", name: "Expenses", title: "Expenses", group: "Money", noun: "expense tracker", example: "Spending",
        description: "Spending, categories and people, with monthly totals and expense history.",
        options: { value: "amount", tags: ["⛽ Fuel", "🍔 Food", "🚌 Transport", "🏠 Home", "💡 Bills", "🛍 Shopping", "🩺 Health", "🎉 Fun", "📦 Other"], view: "bars", layout: "standard", modules: ["categories", "stats", "notes"] } },
    { id: "budget", name: "Monthly budget", title: "Monthly budget", group: "Money", noun: "monthly budget", example: "September budget",
        description: "What’s left of the month’s budget, and a daily allowance.",
        options: { value: "amount", tags: MONEY, goal: { per: "month", target: 1000, kind: "max" }, view: "bars", modules: ["categories", "stats", "notes"] } },
    { id: "savings", name: "Savings goal", title: "Savings goal", group: "Money", noun: "savings goal", example: "Holiday fund",
        description: "Put money aside toward a target, a little at a time.",
        options: { value: "amount", goal: { per: "total", target: 1000 }, view: "bars", quick: [10, 20, 50], modules: ["quick", "stats", "notes"] } },
    { id: "food", name: "Food diary", title: "Food diary", group: "Logs", noun: "food diary", example: "My meals",
        description: "Dated meal notes, grouped by breakfast, lunch, dinner or snack. No calorie estimates.",
        options: { value: "count", view: "list", tags: ["Breakfast", "Lunch", "Dinner", "Snack"], modules: ["categories", "notes"] } },
    { id: "dailyactivity", name: "Daily activity", title: "Daily activity", group: "Logs", noun: "daily activity log", example: "My days",
        description: "A dated journal of what happened. Write an entry, then browse, edit or reuse it.",
        options: { value: "count", view: "list", modules: ["notes"] } },
    { id: "log", name: "Custom log", title: "Custom log", group: "Logs", noun: "log", example: "Field notes",
        description: "Start with dated notes. Customize the value, categories and view when you need them.",
        options: { value: "count", view: "list", modules: ["notes"] } }
];
export const NOTE_PRESETS: Preset[] = [
    { id: "sticky", name: "Sticky notes", title: "Sticky notes", noun: "sticky-note board", example: "Ideas", description: "Small cards on a wall. The plain note.",
        options: { view: "sticky" } },
    { id: "pages", name: "Notes", title: "Notes", noun: "notebook", example: "Journal", description: "One long page at a time.",
        options: { view: "page" } },
    { id: "recipe", name: "Recipe cards", title: "Recipe cards", noun: "recipe box", example: "Recipes", description: "Ingredients and steps, every time.",
        options: { view: "template", noteStarter: "recipe", template: ["Ingredients", "Steps"] } },
    { id: "meeting", name: "Meeting notes", title: "Meeting notes", noun: "meeting notebook", example: "Team meetings", description: "Decisions, actions, notes.",
        options: { view: "template", noteStarter: "meeting", template: ["Decisions", "Actions", "Notes"] } },
    { id: "study", name: "Study notes", title: "Study notes", noun: "study notebook", example: "Biology", description: "Summary, questions, to review.",
        options: { view: "template", noteStarter: "study", template: ["Summary", "Questions", "To review"] } },
    { id: "voice", name: "Voice notes", title: "Voice notes", noun: "voice notebook", example: "Voice memos", description: "Say it instead of typing it; recordings kept with your notes.",
        options: { view: "page", modules: ["audio"], voiceNotes: { noise: true } } },
    { id: "affirmations", name: "Voice affirmations", title: "Voice affirmations", noun: "affirmation library", example: "My affirmations", description: "Record your voice and loop it with gentle background music.",
        options: { view: "page", modules: ["audio"], affirmation: { gap: 3, sound: "", voice: 1, music: 0.3, noise: true } } },
    { id: "musicplayer", name: "Music player", title: "Music player", noun: "music library", example: "My music", description: "Play your own music, from this device or Itsha storage.",
        options: { view: "page", music: { tracks: [], shuffle: false, repeat: "off" } } },
    ...NOTE_STARTERS.filter(s => s.preset).map((s): Preset => ({
        id: s.id, name: s.name, title: s.name, group: s.group, noun: s.noun, example: s.example, description: s.description,
        options: s.columns ? { view: "sheet", template: s.columns } : { view: "template", noteStarter: s.id },
    })),
    { id: "checklists", name: "Checklists", title: "Checklists", noun: "checklist notebook", example: "Opening checklist",
        description: "Tickable Markdown lists, with progress, search and pinned pages.",
        options: { view: "template", template: ["Checklist"] } },
    { id: "bookmarks", name: "Bookmarks", title: "Bookmarks", noun: "bookmark notebook", example: "Useful links",
        description: "Keep a link and your context on each page. Open or copy the source; search and pin pages.",
        options: { view: "template", template: ["Source", "Context"] } },
    { id: "quotes", name: "Motivation Quotes", title: "Motivation Quotes", noun: "quote notebook", example: "Words I keep",
        description: "Your own quote collection, with attribution and context. Search or pin a favorite.",
        options: { view: "template", template: ["Quote", "Attribution", "Context"] } }
];
export const TIMER_PRESETS: Preset[] = [
    { id: "countdown", name: "Countdown", title: "Countdown", noun: "countdown timer", example: "Tea timer", description: "A simple timer for anything.",
        options: { mode: "countdown", seconds: 300 } },
    { id: "pomodoro", name: "Pomodoro", title: "Pomodoro", noun: "Pomodoro timer", example: "Deep work", description: "Focus, take a break, repeat.",
        options: { mode: "cycles", focus: 25 * 60, break: 5 * 60, rounds: 4 } },
    { id: "hiit", name: "HIIT", title: "HIIT", noun: "HIIT timer", example: "Evening HIIT", description: "Work, rest, and repeat for rounds.",
        options: { mode: "intervals", work: 20, rest: 10, rounds: 8 } },
    { id: "stopwatch", name: "Stopwatch", title: "Stopwatch", noun: "stopwatch", example: "Run stopwatch", description: "Count up until you stop it.",
        options: { mode: "stopwatch" } },
    { id: "flip-clock", name: "Flip clock", title: "Flip clock", noun: "flip clock", example: "Flip clock", description: "A big flip-style countdown or count-up, full screen.",
        options: { mode: "countdown", seconds: 300, face: "flip" } },
    { id: "rest", name: "Rest timer", title: "Rest timer", noun: "rest timer", example: "Rest timer", description: "Ninety seconds between sets.",
        options: { mode: "countdown", seconds: 90 } },
    { id: "meditation", name: "Meditation timer", title: "Meditation timer", noun: "meditation timer", example: "Morning sit", description: "A soft bell to begin and three to end.",
        options: { mode: "countdown", seconds: 600 } },
    { id: "reading", name: "Reading timer", title: "Reading timer", noun: "reading timer", example: "Evening reading",
        description: "Twenty minutes to read, with adjustable duration and saved sessions.",
        options: { mode: "countdown", seconds: 1200 } },
    { id: "study", name: "Study timer", title: "Study timer", noun: "study timer", example: "Revision session",
        description: "Forty-five minutes of study, with adjustable duration and saved sessions.",
        options: { mode: "countdown", seconds: 2700 } }
];
export const EMBED_PRESETS: Preset[] = [
    { id: "image", name: "Image", title: "Image", noun: "picture app", example: "Mood board", description: "A picture, a moodboard, a slideshow.",
        options: { media: "image", src: [] } },
    { id: "youtube", name: "YouTube", title: "YouTube", noun: "video app", example: "Watch later", description: "Keep a video beside your apps.",
        options: { media: "youtube", src: [] } },
    { id: "web", name: "Web page", title: "Web page", noun: "web page app", example: "Docs", description: "A page you want in sight.",
        options: { media: "url", src: [] } },
    { id: "pdf", name: "PDF", title: "PDF", noun: "PDF reader", example: "Reading", description: "Read a PDF beside your apps.",
        options: { media: "pdf", src: [] } }
];
const docPreset = (name: string, noun: string, example: string, description: string): Preset[] => [{ id: "blank", name, title: name, noun, example, description, options: {} }];
export const FLOWCHART_PRESETS = docPreset("Flowchart", "flowchart", "Product launch", "Connected shapes, decisions, and workflows.");
export const DRAWING_PRESETS = docPreset("Drawing", "drawing", "Room layout", "Freehand, shapes, text, and images.");
export const EBOOK_PRESETS = docPreset("Ebook", "ebook reader", "Course reader", "Read a PDF beside your work.");
export const YOUTUBE_PRESETS = docPreset("YouTube", "video player", "Morning stretch", "Watch a video in your space.");
export const IMAGE_PRESETS = docPreset("Image", "image app", "Mood board", "Keep a picture in sight.");
export const TEXT_PRESETS = docPreset("Text", "text block", "Weekly focus", "Write a note or a heading.");
export const PLANNER_PRESETS: Preset[] = [
    { id: "week", name: "Weekly planner", title: "Weekly planner", group: "Your time", noun: "weekly planner", example: "This week",
        description: "Your week, every week. Ticks clear each Monday.",
        options: { listView: "grid", look: "week", grid: { rows: "week", cols: ["Plan"] }, features: ["routine"], reset: "weekly", modules: ["someday", "colour", "progress", "notes"] } },
    { id: "day", name: "Daily planner", title: "Daily planner", group: "Your time", noun: "daily planner", example: "My day",
        description: "Your day in four parts, with times if you want them.",
        options: { listView: "grid", look: "day", grid: { rows: "day", cols: ["Anytime", "Morning", "Afternoon", "Evening"] }, features: ["routine"], reset: "daily", modules: ["time", "colour", "progress", "notes"] } },
    { id: "calendar", name: "Calendar planner", title: "Calendar planner", group: "Your time", noun: "calendar planner", example: "Family calendar",
        description: "Your month at a glance, with plans on their days.",
        options: { listView: "calendar", look: "calendar", period: "month", features: ["due"] } },
    { id: "meals", name: "Meal planner", title: "Meal planner", group: "Home & life", noun: "meal planner", example: "Family meals",
        description: "Breakfast, lunch and dinner for this week.",
        options: { listView: "grid", look: "meals", grid: { rows: "week", cols: ["Breakfast", "Lunch", "Dinner"],
                colMeta: { Breakfast: { hue: "amber" }, Lunch: { hue: "mint" }, Dinner: { hue: "sky" } } }, features: ["routine"], reset: "weekly", modules: ["someday", "notes", "grocery"] } },
    { id: "trip", name: "Travel planner", title: "Travel planner", group: "Home & life", noun: "travel planner", example: "Lisbon in October",
        description: "Your trip day by day, with times and places.",
        options: { listView: "grid", look: "trip", period: "range", grid: { rows: "week", cols: ["Plan"] }, modules: ["dated", "someday", "time", "place", "notes", "colour"] } },
    { id: "event", name: "Event planner", title: "Event planner", group: "Home & life", noun: "event planner", example: "Our wedding",
        description: "Everything to do before the big day, counted down.",
        options: { listView: "list", look: "event", features: ["due"] } },
    { id: "budgetplan", name: "Budget planner", title: "Budget planner", group: "Home & life", noun: "budget planner", example: "Household budget",
        description: "Your month in groups: income, bills, everyday and savings. Ticks clear each month.",
        options: { listView: "list", look: "budget", period: "month", features: ["sections", "routine"], sections: ["Income", "Bills", "Everyday", "Savings"], reset: "monthly" } },
    { id: "wedding", name: "Wedding planner", title: "Wedding planner", group: "Home & life", noun: "wedding planner", example: "Our wedding",
        description: "A checklist by months before, a budget and a guest list.",
        options: { listView: "list", look: "list", features: ["sections", "due"], sections: ["12 months before", "9 months before", "6 months before", "3 months before", "1 month before", "Wedding week", "Budget", "Guest list"], modules: ["notes", "place"] } },
    { id: "content", name: "Social media planner", title: "Social media planner", group: "Work", noun: "local_3e860f41a5ea media planner", example: "Instagram posts",
        description: "Plan posts for Instagram, YouTube, X and more on a calendar.",
        options: { listView: "calendar", look: "content", period: "month", features: ["due", "sections"], sections: ["Idea", "Draft", "Scheduled", "Posted"] } },
    { id: "projectplan", name: "Project planner", title: "Project planner", group: "Work", noun: "project planner", example: "Website launch",
        description: "To do, doing, done, with due dates.",
        options: { listView: "board", look: "board", features: ["sections", "due", "priority"], sections: BOARD_SECTIONS } },
    { retired: true, id: "study", name: "Revision grid", title: "Revision grid", group: "School & work", noun: "revision grid", example: "Exam revision",
        description: "A cell per subject per day — what to revise.",
        options: { listView: "grid", grid: { rows: "week", cols: ["Maths", "Science", "Language"] }, features: ["routine"], reset: "weekly", modules: ["progress", "notes"] } },
    { retired: true, id: "board", name: "Board", title: "Board", group: "School & work", noun: "board", example: "Side project",
        description: "To do, doing, done — move cards as you go.",
        options: { listView: "board", features: ["sections"], sections: BOARD_SECTIONS } },
    { retired: true, id: "dates", name: "Milestones", title: "Milestones", group: "School & work", noun: "milestone plan", example: "Product launch",
        description: "Key dates for a goal, counted down.",
        options: { listView: "list", features: ["due"] } },
    { retired: true, id: "timeblock", name: "Time-blocked day", title: "Time-blocked day", group: "Your week", noun: "time-blocked day", example: "Deep work day",
        description: "Block the day out by the clock, in time order.",
        options: { listView: "grid", grid: { rows: "day", cols: ["Day"] }, features: ["routine"], reset: "daily", modules: ["time", "colour", "notes"] } },
    { retired: true, id: "routine", name: "Daily routine", title: "Daily routine", group: "Your week", noun: "daily routine", example: "Morning routine",
        description: "The same steps every day; ticks clear overnight.",
        options: { listView: "grid", grid: { rows: "day", cols: ["Morning", "Evening"] }, features: ["routine"], reset: "daily", modules: ["time", "progress"] } },
    { retired: true, id: "dinners", name: "Dinner plan", title: "Dinner plan", group: "Food", noun: "dinner plan", example: "Weeknight dinners",
        description: "One dinner a night, and the shopping it needs.",
        options: { listView: "grid", grid: { rows: "week", cols: ["Dinner"] }, features: ["routine"], reset: "weekly", modules: ["someday", "notes", "grocery"] } },
    { retired: true, id: "timetable", name: "Class timetable", title: "Class timetable", group: "School & work", noun: "class timetable", example: "Autumn term",
        description: "Your weekly classes, rooms and teachers.",
        options: { listView: "grid", grid: { rows: "week", cols: ["1", "2", "3", "4", "5", "6"], workweek: true }, modules: ["time", "colour", "place", "notes"] } }
];
export const WORKOUT_PRESETS: Preset[] = [
    { id: "weekly", name: "Workout planner", title: "Workout planner", noun: "workout planner", example: "My Program",
        description: "Workouts on the days you train: exercises, sets, reps and a rest timer.",
        options: { layout: "weekly", unit: "kg" } },
    { retired: true, id: "program", name: "Workout", title: "Workout", noun: "workout", example: "Monday session",
        description: "Warm-up and main. Sets, reps and weight.",
        options: { unit: "kg", rest: REST_DEFAULT, sections: WORKOUT_SECTIONS } },
    { retired: true, id: "strength", name: "Strength", title: "Strength", group: "Start simple", noun: "strength workout", example: "Strength block",
        description: "Longer rests, with a cool-down.",
        options: { unit: "kg", rest: 150, sections: ["Warm-up", "Main", "Cool-down"] } },
    { retired: true, id: "circuit", name: "Circuit", title: "Circuit", group: "Start simple", noun: "circuit", example: "Home circuit",
        description: "One block, short rests.",
        options: { unit: "kg", rest: 30, sections: ["Main"] } },
    { retired: true, id: "fivebyfive", name: "5×5 strength", title: "5×5 strength", group: "Programs", noun: "5×5 program", example: "StrongLifts 5×5",
        description: "Two barbell days, A and B, three times a week.",
        options: { unit: "kg", rest: 180, sections: ["Workout A", "Workout B"], modules: ["days"] } },
    { retired: true, id: "fullbody", name: "Beginner full body", title: "Beginner full body", group: "Programs", noun: "full-body program", example: "Beginner routine",
        description: "Three barbell lifts a day, alternating A and B.",
        options: { unit: "kg", rest: 150, sections: ["Day A", "Day B"], modules: ["days"] } },
    { retired: true, id: "ppl", name: "Push / Pull / Legs", title: "Push / Pull / Legs", group: "Programs", noun: "push, pull, legs split", example: "PPL",
        description: "Three gym days in turn; run it twice a week.",
        options: { unit: "kg", rest: 90, sections: ["Push", "Pull", "Legs"], modules: ["days"] } },
    { retired: true, id: "upperlower", name: "Upper / Lower", title: "Upper / Lower", group: "Programs", noun: "upper and lower split", example: "PHUL",
        description: "Four days: upper and lower, power and size.",
        options: { unit: "kg", rest: 120, sections: ["Upper power", "Lower power", "Upper size", "Lower size"], modules: ["days"] } },
    { retired: true, id: "dumbbell", name: "Home dumbbells", title: "Home dumbbells", group: "At home", noun: "dumbbell program", example: "Home workouts",
        description: "Full body with one pair of dumbbells, A and B.",
        options: { unit: "kg", rest: 60, sections: ["Day A", "Day B"], modules: ["days"] } },
    { retired: true, id: "bodyweight", name: "Bodyweight", title: "Bodyweight", group: "At home", noun: "bodyweight routine", example: "Bodyweight routine",
        description: "No gym: a warm-up, strength pairs and core.",
        options: { unit: "kg", rest: 90, sections: ["Warm-up", "Strength", "Core"] } }
];
export const offeredPresets = (kind: ToolKind): Preset[] => PRESETS_OF[kind].filter((p) => !p.retired);
export const PRESETS_OF: Record<ToolKind, Preset[]> = {
    todo: TODO_PRESETS, reminder: REMINDER_PRESETS, planner: PLANNER_PRESETS, tracker: TRACKER_PRESETS,
    note: NOTE_PRESETS, timer: TIMER_PRESETS, embed: EMBED_PRESETS, workout: WORKOUT_PRESETS,
    flowchart: FLOWCHART_PRESETS, drawing: DRAWING_PRESETS, ebook: EBOOK_PRESETS, youtube: YOUTUBE_PRESETS, image: IMAGE_PRESETS, text: TEXT_PRESETS,
    ...makerRecord(m => docPreset(m.label, lowerLabel(m.label), `My ${lowerLabel(m.label)}`, m.line)),
};
export const CUSTOM_PRESET = "custom";
export const DEFAULT_PRESET: Record<ToolKind, string> = {
    todo: "general", reminder: "reminders", planner: "week", tracker: "counter",
    note: "sticky", timer: "countdown", embed: "image", workout: "weekly",
    flowchart: "blank", drawing: "blank", ebook: "blank", youtube: "blank", image: "blank", text: "blank",
    ...makerRecord(() => "blank"),
};
const ALL_PRESETS = () => Object.values(PRESETS_OF).flat();
export const presetOf = (id: string): Preset | null => ALL_PRESETS().find((p) => p.id === id) ?? null;
export const presetIn = (kind: ToolKind, id: string): Preset | null => PRESETS_OF[kind].find((p) => p.id === id) ?? null;
export function presetName(kind: ToolKind, preset: string): string {
    if (kind === "reminder")
        return presetIn(kind, preset)?.title ?? "Reminders";
    return presetIn(kind, preset)?.name ?? PRESETS_OF[kind][0]?.name ?? "Tool";
}
export const LEGACY_KEYS: Record<string, {
    kind: ToolKind;
    preset: string;
}> = {
    todo: { kind: "todo", preset: "general" },
    grocery: { kind: "todo", preset: "grocery" },
    reminders: { kind: "reminder", preset: "reminders" },
    planner: { kind: "planner", preset: "week" },
    tracker: { kind: "tracker", preset: "counter" },
    workout: { kind: "workout", preset: "weekly" },
    notes: { kind: "note", preset: "sticky" },
    affirmations: { kind: "note", preset: "affirmations" },
    local_4e904c2bdd61: { kind: "note", preset: "local_4e904c2bdd61" },
    musicplayer: { kind: "note", preset: "musicplayer" },
    timer: { kind: "timer", preset: "rest" },
    embed: { kind: "embed", preset: "image" },
    flowcharts: { kind: "flowchart", preset: "blank" },
    drawings: { kind: "drawing", preset: "blank" },
    ebooks: { kind: "ebook", preset: "blank" },
    youtubes: { kind: "youtube", preset: "blank" },
    images: { kind: "image", preset: "blank" },
    texts: { kind: "text", preset: "blank" },
    ...Object.fromEntries(MAKERS.map(m => [m.base, { kind: m.kind, preset: "blank" }])),
};
export const legacyRef = (base: string): string => `preset:${LEGACY_KEYS[base]?.preset ?? "general"}`;
export const BASE_KEY_OF: Record<ToolKind, string> = {
    todo: "todo", reminder: "reminders", planner: "planner", tracker: "tracker",
    note: "notes", timer: "timer", embed: "embed", workout: "workout",
    flowchart: "flowcharts", drawing: "drawings", ebook: "ebooks", youtube: "youtubes", image: "images", text: "texts",
    ...makerRecord(m => m.base),
};
export const instanceKey = (base: string, toolId: string) => `${base}:${toolId}`;
export const NOTE_APP_KEYS: readonly string[] = ["affirmations", "local_4e904c2bdd61", "musicplayer"];
export const toolKey = (tool: {
    kind: ToolKind;
    id: string;
    preset?: string;
    basedOn?: string;
}) => instanceKey(tool.kind === "note" && NOTE_APP_KEYS.includes(tool.basedOn ?? tool.preset ?? "") ? (tool.basedOn ?? tool.preset)! : BASE_KEY_OF[tool.kind], tool.id);
export const PRESET_REF = "preset:";
export const TODO_CREATE_REF = "create:";
export const CREATE_FORM_KINDS = ["todo", "tracker", "planner", "workout", "note", "timer", "reminder", "embed", ...DOC_KINDS] as const satisfies readonly ToolKind[];
export type CreateFormKind = (typeof CREATE_FORM_KINDS)[number];
export const isCreateFormKind = (k: unknown): k is CreateFormKind => (CREATE_FORM_KINDS as readonly string[]).includes(k as string);
export const createKey = (kind: CreateFormKind, preset: string) => `${BASE_KEY_OF[kind]}:${TODO_CREATE_REF}${preset}`;
export const todoCreateKey = (preset: string) => createKey("todo", preset);
export function createTarget(key: string): {
    kind: CreateFormKind;
    preset: string;
} | null {
    const i = key.indexOf(":");
    if (i < 0)
        return null;
    const kind = LEGACY_KEYS[key.slice(0, i)]?.kind;
    const rest = key.slice(i + 1);
    if (!isCreateFormKind(kind) || BASE_KEY_OF[kind] !== key.slice(0, i) || !rest.startsWith(TODO_CREATE_REF))
        return null;
    const preset = rest.slice(TODO_CREATE_REF.length);
    if (USER_TEMPLATE_ID.test(preset))
        return { kind, preset };
    return preset === CUSTOM_PRESET || presetIn(kind, preset) ? { kind, preset } : null;
}
export const todoCreatePreset = (key: string): string | null => {
    const target = createTarget(key);
    return target?.kind === "todo" ? target.preset : null;
};
const LEGACY_OF_PAIR = new Map<string, string>(Object.entries(LEGACY_KEYS).map(([key, v]) => [`${v.kind}/${v.preset}`, key]));
export const presetKey = (kind: ToolKind, preset: string): string => LEGACY_OF_PAIR.get(`${kind}/${preset}`) ?? `${BASE_KEY_OF[kind]}:${PRESET_REF}${preset}`;
export const pairKey = (kind: ToolKind, preset: string) => `${kind}/${preset}`;
export const instanceOf = (key: string): string | null => {
    const i = key.indexOf(":");
    const id = i < 0 ? "" : key.slice(i + 1);
    return id && !id.startsWith(PRESET_REF) && !id.startsWith(TODO_CREATE_REF) ? id : null;
};
