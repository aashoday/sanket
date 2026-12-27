import type { ProgressState } from "@/lib/progress/state";
import type { AvatarView } from "./state";

/**
 * What counts for the badges "Slow and steady" and "Every angle" (docs/web/design.md).
 *
 * One watch is one full play of the clip, from its start to its end. It counts as a half-speed
 * watch if all of it was at 0.5×, and the learner saw a view if all of it was in that view.
 */

/** What was the same during the whole play, up to now. */
export type Play = {
    slow: boolean;
    /** Null after the learner changed the view during the play. */
    view: AvatarView | null;
};

/** The learner changed the speed or the view during a play. */
export function changePlay(play: Play, now: { slow: boolean; view: AvatarView }): Play {
    return {
        slow: play.slow && now.slow,
        view: play.view === now.view ? play.view : null,
    };
}

/** Adds a full play to the progress. It returns the same state if there is nothing to add. */
export function countPlay(state: ProgressState, slug: string, { slow, view }: Play): ProgressState {
    const { halfSpeedWatches, viewsSeen } = state.counters;
    const seen = viewsSeen[slug] ?? [];
    const newView = view !== null && !seen.includes(view);
    if (!slow && !newView) return state;
    return {
        ...state,
        counters: {
            halfSpeedWatches: slow
                ? { ...halfSpeedWatches, [slug]: (halfSpeedWatches[slug] ?? 0) + 1 }
                : halfSpeedWatches,
            viewsSeen: newView ? { ...viewsSeen, [slug]: [...seen, view] } : viewsSeen,
        },
    };
}
