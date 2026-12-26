import { COURSE_UNITS } from "@/lib/course-outline";
import { awardBadges } from "@/lib/progress/badges";
import { localDay } from "@/lib/progress/day";
import { createInitialState, type ProgressState } from "@/lib/progress/state";
import { createProgressStore, type LoadResult, type ProgressStore } from "@/lib/progress/storage";
import { awardXp, type XpEvent } from "@/lib/progress/xp";

export type ProgressSnapshot = {
    /**
     * False until the saved progress is read. The server and the first paint in the browser have
     * no progress, so show no numbers then. A zero would be wrong for a returning learner.
     */
    ready: boolean;
    state: ProgressState;
    status: LoadResult["status"];
    /** Why the saved progress was not read, for `unreadable` and `unavailable`. */
    problem?: string;
    /** The saved text that we cannot read. Offer it to the learner before you replace it. */
    raw?: string;
    /** False if the progress is only in memory. The learner loses it when the page closes. */
    persistent: boolean;
    /** The local day, as YYYY-MM-DD. */
    today: string;
};

/** The same on the server and in the browser, so the first paint is the same on both. */
export const NOT_LOADED: ProgressSnapshot = {
    ready: false,
    state: createInitialState(),
    status: "empty",
    persistent: true,
    today: "1970-01-01",
};

/**
 * The one copy of the progress on a page. It saves every change at once.
 *
 * If the saved progress is unreadable, nothing is saved over it. Changes stay in memory until the
 * learner decides: `replace` and `reset` are that decision.
 */
export class ProgressController {
    private snapshot = NOT_LOADED;
    private readonly listeners = new Set<() => void>();

    constructor(
        private readonly store: ProgressStore = createProgressStore(),
        private readonly now: () => Date = () => new Date(),
    ) {}

    readonly getSnapshot = (): ProgressSnapshot => this.snapshot;

    readonly subscribe = (listener: () => void): (() => void) => {
        this.listeners.add(listener);
        return () => void this.listeners.delete(listener);
    };

    /** Loads the progress and keeps it up to date. Returns a function that stops this. */
    readonly start = (): (() => void) => {
        let timer: ReturnType<typeof setTimeout>;
        const waitForMidnight = () => {
            const midnight = this.now();
            midnight.setHours(24, 0, 0, 0);
            timer = setTimeout(() => {
                this.checkDay();
                waitForMidnight();
            }, midnight.getTime() - this.now().getTime());
        };
        // Another tab saved. The timer can be late in a sleeping tab, so also check the day.
        const onVisible = () => this.checkDay();
        window.addEventListener("storage", this.load);
        document.addEventListener("visibilitychange", onVisible);
        this.load();
        waitForMidnight();
        return () => {
            clearTimeout(timer);
            window.removeEventListener("storage", this.load);
            document.removeEventListener("visibilitychange", onVisible);
        };
    };

    readonly load = (): void => {
        const result = this.store.load();
        const { status, state } = this.snapshot;
        // Nothing new was saved, so keep what the learner did in memory.
        const same = status === "unreadable" && result.status === "unreadable";
        // After a failed read, the store gives back its own copy. The saved progress is unknown.
        const unknown = status === "unavailable" && !this.store.persistent;
        this.show({
            ...result,
            state: same ? state : result.state,
            status: unknown ? "unavailable" : result.status,
            problem: unknown ? this.snapshot.problem : result.problem,
        });
    };

    /**
     * Changes the progress. `change` gets the newest state and returns a new one. Then it adds the
     * badges that the learner earned with the change.
     */
    readonly update = (change: (state: ProgressState) => ProgressState): void => {
        // Read again first, because another tab can have saved a moment ago.
        this.load();
        const changed = change(this.snapshot.state);
        const { state } = awardBadges(changed, COURSE_UNITS, localDay(this.now()));
        const { status, problem, raw } = this.snapshot;
        if (status === "unreadable") {
            this.show({ state, status, problem, raw });
            return;
        }
        this.store.save(state);
        this.show({ state, status: status === "unavailable" ? status : "ok", problem });
    };

    /** Gives the XP of one event on the local day. Returns the XP earned. */
    readonly award = (event: XpEvent): number => {
        let earned = 0;
        this.update((state) => {
            const result = awardXp(state, event, localDay(this.now()));
            earned = result.earned;
            return result.state;
        });
        return earned;
    };

    /** Puts `state` in the place of all progress ("Load a copy"). Ask the learner first. */
    readonly replace = (state: ProgressState): void => {
        this.store.save(state);
        this.show({ state, status: "ok" });
    };

    /** Deletes all progress. Returns false if the browser did not delete the saved copy. */
    readonly reset = (): boolean => {
        const { deleted } = this.store.reset();
        this.show(this.store.load());
        return deleted;
    };

    private checkDay(): void {
        if (localDay(this.now()) !== this.snapshot.today) this.load();
    }

    private show(result: LoadResult): void {
        this.snapshot = {
            ...result,
            ready: true,
            persistent: this.store.persistent,
            today: localDay(this.now()),
        };
        this.listeners.forEach((listener) => listener());
    }
}
