import type { CSSProperties, ReactNode } from "react";
import type { Item } from "../../items.ts";
import type { Grid, PlannerModule, ToolSummary } from "../../tools.ts";
import type { PlannerLook } from "../../planner-format.ts";
export type PlannerRow = {
    key: string;
    weekday: string;
    label: string;
    sub?: string;
    today: boolean;
    date?: Date;
};
export type LineVariant = "plan" | "row" | "block" | "card" | "chip" | "step" | "bar";
export type LineOptions = {
    variant?: LineVariant;
    style?: CSSProperties;
    showTime?: boolean;
    className?: string;
    tick?: "start" | "end" | "none";
    index?: number;
    sub?: ReactNode;
    over?: ReactNode;
    aside?: ReactNode;
    hue?: string | null;
};
export type AdderOptions = {
    text?: string;
    time?: string;
    className?: string;
};
export type PlannerPageLayout = (content: ReactNode, head?: ReactNode, foot?: ReactNode) => ReactNode;
export type PlannerLookProps = {
    tabbed: boolean;
    renderPage: PlannerPageLayout;
    look: PlannerLook;
    grid: Grid;
    rows: PlannerRow[];
    linesIn: (row: PlannerRow, slot: string) => Item[];
    someday: Item[] | null;
    modules: ReadonlySet<PlannerModule>;
    width: number;
    canEdit: boolean;
    nowMin: number;
    dateOf: (row: PlannerRow) => Date;
    slotHue: (index: number) => string | null;
    progress: (row: PlannerRow) => {
        done: number;
        total: number;
    } | null;
    renderLine: (it: Item, options?: LineOptions) => ReactNode;
    renderAdder: (row: PlannerRow | null, slot: string, label: string, options?: AdderOptions) => ReactNode;
    laneProps: (row: PlannerRow | null, slot: string, label: string) => Record<string, string | boolean | undefined>;
    lists: ToolSummary[];
    sendShopping: (listId: string, lines: string[]) => Promise<boolean>;
    shopKey?: string;
};
