import type { Checker } from "./checker";

/** Gives the one checker of the Practice pages. */
export interface CheckerSource<T> {
    /** The checker. The first call loads it, and later calls share it. */
    get(onProgress: (percent: number) => void): Promise<Checker<T>>;
    /** Stops the checker. The next `get` loads a new one. */
    reset(): void;
}

type Load<T> = (onProgress: (percent: number) => void, signal: AbortSignal) => Promise<Checker<T>>;

/** Keeps the checker between two signs, so that the learner waits for it only once. */
export function shareChecker<T>(load: Load<T>): CheckerSource<T> {
    let current: { promise: Promise<Checker<T>>; stop: AbortController } | null = null;
    let percent = 0;
    const listeners = new Set<(percent: number) => void>();

    const start = () => {
        const stop = new AbortController();
        percent = 0;
        const promise = load((next) => {
            if (stop.signal.aborted) return;
            percent = next;
            for (const listener of listeners) listener(next);
        }, stop.signal);
        return { promise, stop };
    };

    return {
        async get(onProgress) {
            current ??= start();
            const mine = current;
            onProgress(percent);
            listeners.add(onProgress);
            try {
                return await mine.promise;
            } catch (error) {
                // The next call must load again, and not get the same failure.
                if (current === mine) current = null;
                throw error;
            } finally {
                listeners.delete(onProgress);
            }
        },
        reset() {
            const old = current;
            current = null;
            if (!old) return;
            old.stop.abort();
            old.promise.then(
                (checker) => checker.close(),
                () => {},
            );
        },
    };
}
