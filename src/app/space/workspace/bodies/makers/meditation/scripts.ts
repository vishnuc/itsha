import type { MeditationSession } from "./model.ts";
export type Segment = {
    text: string;
    pause: number;
};
export function scriptSegments(script: string): Segment[] {
    const parts: Segment[] = [], marker = /\[pause\s+(\d{1,3}(?:\.\d)?)s\]/gi;
    let from = 0;
    const words = (text: string) => {
        const sentences = text.trim().match(/[^.!?\n]+[.!?]?/g) ?? [];
        for (const sentence of sentences) {
            const chunks = sentence.trim().match(/.{1,180}(?:\s|$)|\S{1,180}/g) ?? [];
            for (const chunk of chunks)
                if (chunk.trim())
                    parts.push({ text: chunk.trim(), pause: 0 });
        }
    };
    for (let match = marker.exec(script); match; match = marker.exec(script)) {
        words(script.slice(from, match.index));
        parts.push({ text: "", pause: Math.min(300, Math.max(1, Number(match[1]))) });
        from = match.index + match[0].length;
    }
    words(script.slice(from));
    return parts.slice(0, 1200);
}
export function approximateSeconds(script: string, rate: number): number {
    return scriptSegments(script).reduce((sum, s) => sum + s.pause + (s.text ? s.text.split(/\s+/).length * 60 / (140 * rate) : 0), 0);
}
function built(id: string, title: string, minutes: number, lines: string[]): MeditationSession {
    const spoken = lines.join(" ").split(/\s+/).length * 60 / 140;
    const silence = Math.max(lines.length * 5, minutes * 60 - spoken), pause = Math.floor(silence / lines.length);
    return { id, title, minutes, script: lines.map((line, i) => `${line}\n[pause ${pause + (i === lines.length - 1 ? Math.round(silence - pause * lines.length) : 0)}s]`).join("\n\n") };
}
const opening = "Find a comfortable position. Let your breathing stay natural. You may keep your eyes open or let them rest. Change position whenever you need to.";
const close = "Notice the support beneath you. When you are ready, take in the room around you and return to your day at your own pace.";
const breath = [opening, "Notice a breath coming in, and a breath going out. There is no need to slow or deepen it.", "Feel where breathing is easiest to notice. Perhaps the nose, chest, or belly. Let that be an anchor.", "Thoughts can come and go. When you notice a thought, gently return to the feeling of breathing.", "Let the next breath arrive on its own. You do not need to hold your breath or count it.", "Allow the shoulders and hands to rest as much as feels comfortable.", "For a little while, simply sit with the rhythm that is already here.", close];
export const BUILT_INS: MeditationSession[] = [
    ...[3, 5, 10].map(n => built(`breath-${n}`, `Breath · ${n} minutes`, n, breath)),
    built("body-scan", "Body scan", 5, [opening, "Notice your feet and their points of contact. There is nothing you need to change.", "Bring attention to the legs and hips. If an area is uncomfortable, move or rest your attention somewhere neutral.", "Notice the back and belly, and the small movements of natural breathing.", "Let attention travel to the shoulders, arms, and hands. Allow them to be supported.", "Notice the jaw and forehead. There is no need to force any sensation to go away.", "Sense the body as a whole, resting here for a moment.", close]),
    built("sleep", "Sleep wind-down", 10, [opening, "Let this time be a gentle transition. You do not have to make sleep happen.", "Notice how the bed or chair supports you. Allow your breathing to find its own rhythm.", "If plans for tomorrow appear, you can leave them for another time.", "Bring attention to a simple, neutral sensation, perhaps the warmth of a blanket or the touch of fabric.", "There is no goal to reach. You may stop listening whenever you like.", "Let the hands rest. Let the face soften if that feels natural.", "Allow quiet to take up a little more space.", "You can continue to rest. There is nothing else you need to do in this session."]),
    built("gratitude", "Gratitude", 5, [opening, "Think of one small thing you appreciated today. It might be ordinary: a meal, a kind word, or a quiet moment.", "If nothing comes to mind, that is okay. Notice something around you that supports you right now.", "Stay with the detail of that moment. No need to make a difficult day feel different.", "You might quietly acknowledge the people or effort that made that moment possible.", "Consider one small kindness you could offer yourself or someone else, with no pressure to act now.", close]),
    built("stress-reset", "Stress reset", 3, [opening, "Look around and notice a few ordinary things in the room. Let your attention settle on something neutral.", "Feel the contact of your feet or hands with a steady surface.", "You do not have to solve everything in this moment. Let breathing continue naturally.", "Notice one thing you can choose next, perhaps a glass of water, a stretch, or a short break.", close])
];
