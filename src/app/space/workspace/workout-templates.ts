import { WORKOUT_ROWS_MAX } from "./tools.ts";
export type Seed = {
    section: string;
    text: string;
    sets: number;
    reps?: number;
    rest: number;
};
const ex = (section: string, text: string, sets: number, reps: number | undefined, rest: number): Seed => ({ section, text, sets, reps, rest });
export const WORKOUT_TEMPLATES: Record<string, Seed[]> = {
    fivebyfive: [
        ex('Workout A', 'Squat', 5, 5, 180), ex('Workout A', 'Bench press', 5, 5, 180), ex('Workout A', 'Barbell row', 5, 5, 180),
        ex('Workout B', 'Squat', 5, 5, 180), ex('Workout B', 'Overhead press', 5, 5, 180), ex('Workout B', 'Deadlift', 1, 5, 180)
    ],
    fullbody: [
        ex('Day A', 'Barbell row', 3, 5, 150), ex('Day A', 'Bench press', 3, 5, 150), ex('Day A', 'Squat', 3, 5, 150),
        ex('Day B', 'Chin-up', 3, 5, 150), ex('Day B', 'Overhead press', 3, 5, 150), ex('Day B', 'Deadlift', 3, 5, 150)
    ],
    ppl: [
        ex('Push', 'Bench press', 5, 5, 180), ex('Push', 'Overhead press', 3, 8, 90), ex('Push', 'Incline dumbbell press', 3, 8, 90),
        ex('Push', 'Triceps pushdown', 3, 8, 60), ex('Push', 'Lateral raise', 6, 15, 60), ex('Push', 'Overhead triceps extension', 3, 8, 60),
        ex('Pull', 'Deadlift', 1, 5, 180), ex('Pull', 'Lat pulldown', 3, 8, 90), ex('Pull', 'Seated cable row', 3, 8, 90),
        ex('Pull', 'Face pull', 5, 15, 60), ex('Pull', 'Hammer curl', 4, 8, 60), ex('Pull', 'Dumbbell curl', 4, 8, 60),
        ex('Legs', 'Squat', 3, 5, 180), ex('Legs', 'Romanian deadlift', 3, 8, 120), ex('Legs', 'Leg press', 3, 8, 90),
        ex('Legs', 'Leg curl', 3, 8, 60), ex('Legs', 'Calf raise', 5, 8, 60)
    ],
    upperlower: [
        ex('Upper power', 'Bench press', 3, 3, 180), ex('Upper power', 'Incline dumbbell press', 3, 6, 120), ex('Upper power', 'Barbell row', 3, 3, 180),
        ex('Upper power', 'Lat pulldown', 3, 6, 120), ex('Upper power', 'Overhead press', 2, 5, 120), ex('Upper power', 'Barbell curl', 2, 6, 90),
        ex('Upper power', 'Skull crusher', 2, 6, 90),
        ex('Lower power', 'Squat', 3, 3, 180), ex('Lower power', 'Deadlift', 3, 3, 180), ex('Lower power', 'Leg press', 3, 10, 120),
        ex('Lower power', 'Leg curl', 3, 6, 90), ex('Lower power', 'Calf raise', 4, 6, 60),
        ex('Upper size', 'Incline bench press', 3, 8, 120), ex('Upper size', 'Dumbbell fly', 3, 8, 90), ex('Upper size', 'Seated cable row', 3, 8, 90),
        ex('Upper size', 'One-arm dumbbell row', 3, 8, 90), ex('Upper size', 'Lateral raise', 3, 8, 60), ex('Upper size', 'Incline dumbbell curl', 3, 8, 60),
        ex('Upper size', 'Cable triceps extension', 3, 8, 60),
        ex('Lower size', 'Front squat', 3, 8, 120), ex('Lower size', 'Barbell lunge', 3, 8, 90), ex('Lower size', 'Leg extension', 3, 10, 60),
        ex('Lower size', 'Leg curl', 3, 10, 60), ex('Lower size', 'Seated calf raise', 3, 8, 60), ex('Lower size', 'Standing calf raise', 3, 8, 60)
    ],
    dumbbell: [
        ex('Day A', 'Bulgarian split squat', 3, 10, 60), ex('Day A', 'Dumbbell floor press', 3, 10, 60),
        ex('Day A', 'Straight-leg deadlift', 3, 10, 60), ex('Day A', 'Plank — hold 30 s', 3, undefined, 60),
        ex('Day B', 'Bulgarian split squat', 3, 10, 60), ex('Day B', 'Seated dumbbell shoulder press', 3, 10, 60),
        ex('Day B', 'Two-dumbbell bent-over row', 3, 10, 60), ex('Day B', 'Plank — hold 30 s', 3, undefined, 60)
    ],
    bodyweight: [
        ex('Warm-up', 'Shoulder band warm-up', 1, 10, 30), ex('Warm-up', 'Squat sky reaches', 1, 10, 30), ex('Warm-up', 'Wrist prep', 1, 10, 30),
        ex('Warm-up', 'Deadbugs — 30 s', 1, undefined, 30), ex('Warm-up', 'Arch hangs', 1, 10, 30), ex('Warm-up', 'Support hold — 30 s', 1, undefined, 30),
        ex('Strength', 'Scapular pulls', 3, 5, 90), ex('Strength', 'Assisted squat', 3, 5, 90),
        ex('Strength', 'Parallel-bar support hold — 60 s', 3, undefined, 90), ex('Strength', 'Bodyweight Romanian deadlift', 3, 5, 90),
        ex('Strength', 'Vertical rows', 3, 5, 90), ex('Strength', 'Wall push-ups', 3, 5, 90),
        ex('Core', 'Plank — hold 30 s', 3, undefined, 60), ex('Core', 'Banded Pallof press', 3, 8, 60), ex('Core', 'Reverse hyperextension', 3, 8, 60)
    ],
};
export const seedRows = (seeds: readonly Seed[]) => seeds.reduce((n, s) => n + 1 + s.sets, 0);
export function seedRequest(preset: string, sections: readonly string[]): {
    items: Record<string, unknown>[];
} | null {
    const seeds = WORKOUT_TEMPLATES[preset];
    if (!seeds?.length || seedRows(seeds) > WORKOUT_ROWS_MAX)
        return null;
    const own = [...new Set(seeds.map((s) => s.section))];
    return { items: seeds.map((s) => ({ text: s.text, section: sections[own.indexOf(s.section)] ?? s.section, sets: s.sets, reps: s.reps, rest: s.rest || undefined })) };
}
