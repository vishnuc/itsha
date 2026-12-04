import type { FocusGenreId } from "./genres.ts";
import { STYLE_LEVEL, STYLES } from "./styles.ts";
import { above, Comp, mulberry32, type NoteEvent, type SongPlan } from "./theory.ts";
export { mulberry32 };
export type { Bed, Chord, Group, Inst, KitName, Mix, NoteEvent, SongInfo, SongPlan } from "./theory.ts";
const WORDS: Record<FocusGenreId, [
    string[],
    string[]
]> = {
    study: [
        ["Amber", "Dusty", "Velvet", "Paper", "Sleepy", "Hazy", "Faded", "Honey", "Copper", "Rainy", "Mellow", "Late", "Quiet", "Cozy", "Worn", "Lazy", "Warm", "Sunday", "Attic", "Corner", "Cassette", "Linen", "Cinnamon", "Muted", "Little", "Smoky", "Rusty", "Teatime", "Pencil", "Tangerine"],
        ["Window", "Notebook", "Afternoon", "Library", "Balcony", "Sweater", "Records", "Kettle", "Streetlight", "Diary", "Rooftop", "Bookshop", "Postcard", "Bus Stop", "Sketch", "Polaroid", "Corridor", "Margins", "Letters", "Blanket", "Study", "Tram", "Lamp", "Desk", "Hallway", "Porch", "Radio", "Mug", "Pages", "Stairwell"]
    ],
    focus: [
        ["Slow", "Silver", "Distant", "Pale", "Floating", "Open", "Endless", "Glass", "Still", "Soft", "Blue", "Weightless", "Hollow", "Northern", "Hidden", "Faint", "Wide", "Gentle", "Cloud", "Misty", "Lunar", "Polar", "Clear", "Deep", "Hushed", "Morning", "Tidal", "Opal", "Vast", "Steady"],
        ["Orbit", "Horizon", "Tide", "Meadow", "Aurora", "Current", "Shoreline", "Field", "Haze", "Lantern", "Reverie", "Atlas", "Harbor", "Glacier", "Signal", "Bloom", "Nebula", "Expanse", "Echoes", "Plains", "Veil", "Halo", "Lagoon", "Dunes", "Canopy", "Skyline", "Estuary", "Snowfall", "Light", "Waters"]
    ],
    work: [
        ["Blue", "Late", "Easy", "Midtown", "Corner", "Velvet", "Sunday", "Uptown", "Smoky", "Golden", "Lazy", "Quiet", "Rainy", "Mellow", "Second", "Amber", "Evening", "Parisian", "Copper", "Slow", "Side Street", "Morning", "After Hours", "Warm", "Little", "Crosstown", "Autumn", "Soft", "Half-Past", "Downtown"],
        ["Espresso", "Table", "Cortado", "Stroll", "Waltz", "Bistro", "Saucer", "Menu", "Booth", "Terrace", "Matinee", "Refill", "Croissant", "Chalkboard", "Counter", "Napkin", "Barista", "Macchiato", "Window Seat", "Doorbell", "Teaspoon", "Standard", "Ballad", "Swing", "Trio", "Chorus", "Bridge", "Turnaround", "Tip Jar", "Awning"]
    ],
    workout: [
        ["Rising", "Electric", "Solar", "Bright", "Kinetic", "Golden", "Wild", "Open", "Faster", "Higher", "Summer", "Burning", "Running", "Endless", "Neon", "Morning", "Stronger", "Racing", "Vivid", "Magnetic", "Radiant", "Bold", "Pulse", "Peak", "Clear", "Fearless", "Airborne", "Infinite", "Lifted", "Restless"],
        ["Stride", "Tempo", "Momentum", "Sprint", "Horizon", "Energy", "Heartbeat", "Skyline", "Motion", "Drive", "Surge", "Circuit", "Lift", "Ascent", "Daybreak", "Rush", "Flight", "Summit", "Velocity", "Spark", "Wave", "Fire", "Ground", "Run", "Power", "Climb", "Breakaway", "Second Wind", "Finish Line", "Miles"]
    ],
    meditate: [
        ["Still", "Inner", "Quiet", "Open", "Gentle", "Clear", "Rooted", "Calm", "Golden", "Soft", "Deep", "Patient", "Empty", "Sacred", "Morning", "Slow", "Even", "Warm", "Silent", "Present", "Boundless", "Kind", "Settled", "Light", "Steady", "Tender", "Ancient", "Mindful", "Resting", "Whole"],
        ["Breath", "Stillness", "Lake", "Mountain", "Lotus", "Dawn", "Garden", "Presence", "Circle", "Temple", "River", "Sky", "Stone", "Silence", "Flame", "Ground", "Horizon", "Mist", "Bowl", "Path", "Heart", "Water", "Sanctuary", "Clearing", "Valley", "Light", "Body", "Tide", "Space", "Return"]
    ],
    sleep: [
        ["Midnight", "Astral", "Velvet", "Winter", "Quiet", "Lunar", "Floating", "Slow", "Starlit", "Linen", "Celestial", "Gentle", "Cosmic", "Silent", "Tender", "Drifting", "Fading", "Drowsy", "Silver", "Northern", "Evening", "Soft", "Weightless", "Infinite", "Lilac", "Nebula", "Hushed", "Distant", "Moonlit", "Deep"],
        ["Galaxy", "Nebula", "Orbit", "Drift", "Prelude", "Starlight", "Cosmos", "Hours", "Horizon", "Reverie", "Aurora", "Solstice", "Stardust", "Promise", "Eclipse", "Rain", "Silence", "Hymn", "Velvet", "Harbor", "Lullaby", "Dream", "Mirror", "Tide", "Interlude", "Shadow", "Breath", "Voyage", "Nightlight", "Sky"]
    ],
    rain: [
        ["Grey", "Wet", "Misty", "Silver", "Slow", "Gentle", "Drizzly", "Cloudy", "Evening", "Quiet", "Soft", "Distant", "Steady", "Cool", "Damp", "Hushed", "Late", "Dim", "Pale", "Low", "Foggy", "Mossy", "Stormy", "Blue", "Autumn", "Muted", "Patient", "Washed", "Night", "Grey-Green"],
        ["Pane", "Roof", "Street", "Garden", "Umbrella", "Gutter", "Sidewalk", "Porch", "Afternoon", "Forest", "Harbor", "Platform", "Awning", "Library", "Cabin", "Valley", "Lane", "Courtyard", "Station", "Hillside", "Attic", "Meadow", "Doorway", "Window", "Bridge", "Canopy", "Alley", "Terrace", "Orchard", "Puddles"]
    ],
    code: [
        ["Neon", "Midnight", "Chrome", "Electric", "Violet", "Coastal", "Silver", "Night", "Crimson", "Analog", "Starlit", "Velvet", "Distant", "Magenta", "Sunset", "Pacific", "Laser", "Cobalt", "Glowing", "Endless", "Lucid", "Retro", "Static", "Infinite", "Golden", "Ultra", "Hyper", "Turbo", "Holo", "Satellite"],
        ["Highway", "Skyline", "Drive", "Boulevard", "Arcade", "Horizon", "Grid", "Runner", "Coast", "City", "Overpass", "Motel", "Tunnel", "Avenue", "Signal", "Dream", "Lights", "Cruise", "Circuit", "Mirage", "Palms", "Frequency", "Terminal", "District", "Freeway", "Marina", "Express", "Heights", "Transit", "Sunrise"]
    ],
};
const FLATS = ["C", "D♭", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
const SHARPS = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "G♯", "A", "B♭", "B"];
export function styleOf(genre: FocusGenreId, seed: number): string {
    const list = STYLES[genre];
    return list[(seed >>> 0) % list.length].id;
}
export const stylesOf = (genre: FocusGenreId) => STYLES[genre].map(s => ({ id: s.id, name: s.name }));
function opening(genre: FocusGenreId, seed: number) {
    let h = 2166136261;
    for (let k = 0; k < genre.length; k++)
        h = Math.imul(h ^ genre.charCodeAt(k), 16777619);
    const c = new Comp(mulberry32((seed ^ h) >>> 0), genre);
    const [left, right] = WORDS[genre];
    const first = c.pick(left);
    let second = c.pick(right);
    while (second === first)
        second = c.pick(right);
    c.root = c.int(0, 11);
    const list = STYLES[genre], style = list[(seed >>> 0) % list.length];
    if (style.keys)
        c.root = c.pick(style.keys);
    return { c, style, title: `${first} ${second}` };
}
export function nextSong(genre: FocusGenreId, seed: number, previous: SongPlan | null): SongPlan {
    if (previous?.genre !== genre)
        return composeSong(genre, seed);
    let fallback = seed;
    for (let i = 0; i < 96; i++) {
        const candidate = (seed + i) >>> 0;
        const { c, style } = opening(genre, candidate);
        if (style.id === previous.style)
            continue;
        fallback = candidate;
        const interval = (c.root - previous.endingRoot + 12) % 12;
        if (genre === "rain" || interval === 0 || interval === 5 || interval === 7)
            return composeSong(genre, candidate);
    }
    return composeSong(genre, fallback);
}
const TIEABLE = new Set(["pad", "cinpad", "galaxy", "strings", "cello", "horn", "glass", "choir"]);
function tieCommonTones(ordered: NoteEvent[]) {
    const voices = new Map<string, NoteEvent>();
    return ordered.filter(note => {
        if (!TIEABLE.has(note.i) || note.d < 1.2)
            return true;
        const key = [note.i, note.n, note.p, note.g ?? "pad"].join("/");
        const previous = voices.get(key);
        if (previous) {
            const gap = note.t - (previous.t + previous.d);
            const end = note.t + note.d;
            if (gap >= -Math.min(3.5, note.d * .22) && gap <= .08 &&
                end - previous.t < 75 && Math.abs(note.v - previous.v) < .10) {
                previous.d = Math.max(previous.d, end - previous.t);
                return false;
            }
        }
        voices.set(key, note);
        return true;
    });
}
export function composeSong(genre: FocusGenreId, seed: number): SongPlan {
    const { c, style, title } = opening(genre, seed);
    c.info.name = style.name;
    const shape = style.make(c);
    if (genre !== "rain") {
        const low = above(c.root, 48), end = above((c.root + c.endShift) % 12, 48), length = shape.length;
        const bridgeInst = genre === "sleep" || genre === "meditate" || genre === "focus" ? "galaxy" : "cinpad";
        const chord = (r: number) => [r, r + 7];
        chord(low).forEach((n, j) => c.add(j * .18, 9.5, bridgeInst, n, .26, [-.28, .28][j], "pad"));
        chord(end).forEach((n, j) => c.add(length - 10.5 + j * .18, 11, bridgeInst, n, .26, [-.28, .28][j], "pad"));
    }
    const events = tieCommonTones(c.events.sort((x, y) => x.t - y.t));
    const pulse = c.pulse && genre !== "rain";
    const quiet = genre === "rain" || genre === "sleep" || genre === "meditate" || genre === "focus";
    const overlap = quiet ? 14 : shape.length - Math.floor((shape.length - 3.5) / c.bar + 1e-8) * c.bar;
    return {
        title, genre, seed, style: style.id, overlap, endingRoot: (c.root + c.endShift) % 12, info: c.info, bpm: pulse ? Math.round(60 / c.beat) : 0,
        key: genre === "rain" ? "" : `${(c.minor ? SHARPS : FLATS)[c.root]} ${c.minor ? "minor" : "major"}`,
        beat: pulse ? c.beat : 0, events, ...shape, level: shape.level * (STYLE_LEVEL[style.id] ?? 1),
    };
}
export function newSeed() {
    const cryptoApi = typeof crypto !== "undefined" ? crypto : null;
    if (cryptoApi?.getRandomValues)
        return cryptoApi.getRandomValues(new Uint32Array(1))[0];
    return Math.floor(Math.random() * 4294967296);
}
