import type { ComponentType } from "react";
import type { TrackerLook } from "../../tracker-format.ts";
import type { HeroProps } from "./types.ts";
import { FillHero } from "./fill.tsx";
import { MeasureHero, SitesHero } from "./measure.tsx";
import { BudgetHero, SavingsHero, SpendHero } from "./money.tsx";
import { CollectionHero, LimitHero, TallyHero, TotalHero } from "./counts.tsx";
import { DaysHero, HabitsHero, LogHero } from "./yesno.tsx";
import { SleepHero } from "./sleep.tsx";
import { MoodHero } from "./mood.tsx";
import { FocusHero } from "./focus.tsx";
export type { HeroProps } from "./types.ts";
export const HEROES: Record<TrackerLook, ComponentType<HeroProps>> = {
    fill: FillHero, measure: MeasureHero, sites: SitesHero,
    budget: BudgetHero, savings: SavingsHero, spend: SpendHero,
    tally: TallyHero, limit: LimitHero, collection: CollectionHero, total: TotalHero,
    habits: HabitsHero, log: LogHero, days: DaysHero,
    sleep: SleepHero, mood: MoodHero, focus: FocusHero,
};
