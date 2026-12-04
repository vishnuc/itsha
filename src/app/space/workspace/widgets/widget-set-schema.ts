export const FLOATING_WIDGETS_KEY = "floating_widgets";
export const WIDGET_IDS = ["itsha", "universal-input", "focus-timer"] as const;
export type WidgetId = typeof WIDGET_IDS[number];
export const isWidgetId = (value: unknown): value is WidgetId => typeof value === "string" && (WIDGET_IDS as readonly string[]).includes(value);
export function cleanFloatingWidgets(value: unknown): WidgetId[] | undefined {
    if (!Array.isArray(value))
        return undefined;
    return WIDGET_IDS.filter(id => value.includes(id));
}
