import { DEFAULT_GRID, isPlannerLook, lookFits, plannerModules, presetIn, type PlannerLookId, type ToolOptions } from "./tools.ts";
export type PlannerLook = PlannerLookId;
export function plannerLook(o: ToolOptions): PlannerLook {
    if (isPlannerLook(o.look) && lookFits(o.look, o))
        return o.look;
    const view = o.listView ?? "grid";
    if (view === "board")
        return "board";
    if (view === "calendar")
        return "calendar";
    if (view !== "grid")
        return (o.features ?? []).includes("due") ? "milestones" : "list";
    const g = o.grid ?? DEFAULT_GRID, m = plannerModules(o);
    if (g.rows === "day") {
        if (g.cols.length === 1 && m.has("time"))
            return "timeblock";
        return !m.has("colour") && m.has("progress") ? "routine" : "day";
    }
    if (m.has("grocery"))
        return g.cols.length === 1 ? "dinners" : "meals";
    if (m.has("place") || g.workweek)
        return "timetable";
    return g.cols.length === 1 ? "week" : "grid";
}
export const PLANNER_BODY_LOOKS: ReadonlySet<PlannerLook> = new Set<PlannerLook>([
    "week", "grid", "meals", "dinners", "timetable", "day", "timeblock", "routine", "trip", "milestones", "event"
]);
export const isCountdownLook = (look: PlannerLook) => look === "milestones" || look === "event";
export const LOOK_NAMES: Record<PlannerLook, string> = {
    week: "Week, day by day", grid: "Table", meals: "Meal table", dinners: "One a night", timetable: "Timetable",
    day: "Parts of the day", timeblock: "Timeline", routine: "Routine steps", board: "Board", milestones: "Countdown",
    list: "List", calendar: "Month", trip: "Trip days", event: "Event checklist", budget: "Budget groups", content: "Social media planner",
};
export function looksThatFit(o: ToolOptions, current: PlannerLook): PlannerLook[] {
    const offered: PlannerLook[] = ["week", "grid", "meals", "dinners", "timetable", "day", "timeblock", "routine", "board", "list", "milestones", "calendar"];
    if ((o.listView ?? "grid") === "calendar" && (o.features ?? []).includes("sections") && (o.sections?.length ?? 0) > 1)
        offered.push("content");
    const own = o.basedOn ? presetIn("planner", o.basedOn)?.options.look : undefined;
    if (own && isPlannerLook(own) && !offered.includes(own))
        offered.push(own);
    const all = offered.includes(current) ? offered : [...offered, current];
    return all.filter((l) => l === current || lookFits(l, o));
}
export function finishedStage(o: ToolOptions, look: PlannerLook): string | null {
    if (look !== "board" && look !== "content")
        return null;
    const stages = o.sections?.length ? o.sections : look === "board" ? ["To do", "Doing", "Done"] : [];
    if (stages.length < 2)
        return null;
    return stages.find((s) => /^(done|completed?|finished)$/i.test(s.trim())) ?? (look === "content" || o.look === "content" ? stages[stages.length - 1] : null);
}
