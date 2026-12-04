import type { ComponentType } from "react";
import type { PlannerLook } from "../../planner-format.ts";
import type { PlannerLookProps } from "./types.ts";
import { TripPlan } from "./trip.tsx";
import { PaperWeek, DinnerNights } from "./week.tsx";
import { MealMenu, RevisionGrid, Timetable } from "./table.tsx";
import { DayPartsLook, Routine, TimeRail } from "./day.tsx";
import "./looks.css";
export type GridLook = Exclude<PlannerLook, "board" | "milestones" | "list" | "calendar" | "event" | "budget" | "content">;
export const PLANNER_LOOKS: Record<GridLook, ComponentType<PlannerLookProps>> = {
    week: PaperWeek,
    dinners: DinnerNights,
    grid: RevisionGrid,
    meals: MealMenu,
    timetable: Timetable,
    day: DayPartsLook,
    routine: Routine,
    timeblock: TimeRail,
    trip: TripPlan,
};
