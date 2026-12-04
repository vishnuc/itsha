import { serializeTable } from "./bodies/notes/table.ts";
const table = (headings: string[], rows = 3) => serializeTable({
    head: true, rows: [headings, ...Array.from({ length: rows }, () => headings.map(() => ""))],
});
type Starter = {
    id: string;
    name: string;
    group: string;
    noun: string;
    example: string;
    description: string;
    columns?: string[];
    body?: string;
    preset?: boolean;
};
export const NOTE_STARTERS: Starter[] = [
    { id: "sheets", name: "Sheet notes", group: "Organize", noun: "sheet notebook", example: "Important information",
        description: "One flexible table for important details, comparisons or links. Paste from Excel or Sheets.",
        columns: ["Item", "Details", "Source", "Notes"], preset: true },
    { id: "journal", name: "Daily journal", group: "Reflect", noun: "daily journal", example: "My days",
        description: "Reflect on highlights, gratitude, lessons and tomorrow.", preset: true,
        body: "## Today\n\nDate: \nMood: \n\n## Highlights\n\n## What I’m grateful for\n\n## What I learned\n\n## Tomorrow\n- [ ] " },
    { id: "clippings", name: "Web clippings", group: "Research", noun: "clipping notebook", example: "Things worth keeping",
        description: "Keep an excerpt with its source and your own context.", preset: true,
        body: "## Source\n\nURL: \nAuthor: \n\n## Pasted excerpt\n\n## Why this matters\n\n## My notes\n\n## Follow up\n- [ ] " },
    { id: "study", name: "Study notes", group: "Learn", noun: "study notebook", example: "Course notes",
        description: "Questions beside notes, with a summary and review checklist.",
        body: `## Topic & source\n\n## Questions and notes\n${table(["Questions / cues", "Notes"], 5)}\n\n## Summary\n\n## Review\n- [ ] Explain without looking\n- [ ] Revisit the questions` },
    { id: "meeting", name: "Meeting notes", group: "Work", noun: "meeting notebook", example: "Team meetings",
        description: "An agenda, decisions and actions with owners and dates.",
        body: `Date: \nAttendees: \n\n## Agenda\n- \n\n## Notes\n\n## Decisions\n- \n\n## Actions\n${table(["Action", "Owner", "Due", "Status"])}\n\n## Next meeting\n` },
    { id: "recipe", name: "Recipe cards", group: "Life", noun: "recipe box", example: "Recipes",
        description: "Ingredients, preparation and steps, ready to cook from.",
        body: `Serves: \nPrep time: \nCook time: \n\n## Ingredients\n${table(["Ingredient", "Amount"])}\n\n## Steps\n1. \n2. \n3. \n\n## Notes & variations\n` }
];
export const isNoteStarter = (id: unknown): id is string => typeof id === "string" && NOTE_STARTERS.some(s => s.id === id && s.body !== undefined);
export function noteScaffold(options: {
    view?: unknown;
    template?: string[];
    noteStarter?: string;
}): string {
    if (options.view === "sheet")
        return table(options.template?.length ? options.template : ["Item", "Details", "Source", "Notes"], 8);
    if (options.view !== "template")
        return "";
    const starter = NOTE_STARTERS.find(s => s.id === options.noteStarter);
    return starter?.body ?? (options.template ?? []).map(h => `## ${h}\n`).join("\n");
}
