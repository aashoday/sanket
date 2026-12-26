/** A source of random numbers from 0 (included) to 1 (not included), like `Math.random`. */
export type Random = () => number;

/**
 * A small seeded random source (mulberry32). The same seed always gives the same numbers, so a
 * lesson plan can be repeated in tests and after a reload.
 */
export function seededRandom(seed: number): Random {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** A shuffled copy of `items` (Fisher–Yates). `items` is not changed. */
export function shuffle<T>(items: readonly T[], random: Random): T[] {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
