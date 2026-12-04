"use client";
import type { Item } from "../../items.ts";
import type { ToolOptions } from "../../tools.ts";
import { listSection } from "../../list-data.ts";
import { plannerLook } from "../../planner-format.ts";
import { hueHex } from "../../tool-palette.ts";
import { PlannerHistoryPage, PlannerStatsPage, type PlanGroup, type PlanLine, type PlanRange } from "./pages.tsx";
const SECTION_HUES = ["amber", "mint", "sky", "violet", "rose", "teal", "orange", "pink"];
export default function ListPlannerPages({ page, items, opts, sections, range, onRange, fixedRange }: {
    page: "history" | "stats";
    items: Item[];
    opts: ToolOptions;
    sections: string[] | null;
    range: PlanRange;
    fixedRange?: boolean;
    onRange: (r: PlanRange) => void;
}) {
    const lines = items.filter((it) => !it.parentId && !it.id.startsWith("tmp_")) as PlanLine[];
    const repeats = (opts.features ?? []).includes("routine");
    const reset = repeats ? opts.reset ?? "daily" : null;
    const look = plannerLook(opts);
    const groupOf = sections && sections.length > 1 ? (it: PlanLine): PlanGroup => {
        const name = listSection(sections, it.section), i = sections.indexOf(name);
        return { key: name, name, hue: hueHex(SECTION_HUES[i % SECTION_HUES.length]) };
    } : undefined;
    const props = {
        lines, groupOf, repeats, range, onRange, fixedRange, daily: reset === "daily",
        groupWord: look === "budget" ? "By group" : look === "content" ? "By stage" : look === "board" ? "By column" : "By section",
    };
    if (page === "history")
        return <PlannerHistoryPage {...props}/>;
    const label = reset === "monthly" ? "This month" : reset === "weekly" ? "This week" : reset === "daily" ? "Today" : "On the plan";
    return <PlannerStatsPage {...props} now={{ label, done: lines.filter((it) => it.done).length, total: lines.length }}/>;
}
