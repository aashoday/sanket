/**
 * Pick camera frames on a fixed schedule (issue #191).
 *
 * The model was checked at a steady rate of about 5 fps (`docs/web/frame-rate.md`): uneven
 * frames lose more accuracy. So Practice keeps, for every 200 ms of the recording, the
 * camera frame nearest to that time. Each time owns the frames from half an interval (100 ms)
 * before it up to, but not including, half an interval after it. So each frame can serve one
 * time at most, and a time with no frame in its part is missing.
 */

/** One frame every 200 ms: about 5 fps. */
export const FRAME_INTERVAL_MS = 200;
/** The recording lasts 3 seconds. */
export const RECORD_MS = 3000;

export type ScheduleOptions = { durationMs?: number; intervalMs?: number };

/** A time of the schedule, with the frame picked for it, or none if it is missing. */
export type FramePick<T> =
    { target: number; time: number; item: T } | { target: number; time: null; item: null };

/** The times of the schedule: start, start + interval, … before start + duration. */
export function scheduleTimes(start: number, options: ScheduleOptions = {}): number[] {
    const { durationMs = RECORD_MS, intervalMs = FRAME_INTERVAL_MS } = options;
    if (!(intervalMs > 0) || !(durationMs > 0)) {
        throw new RangeError("the interval and the duration must be more than 0");
    }
    const count = Math.ceil(durationMs / intervalMs);
    return Array.from({ length: count }, (_, k) => start + k * intervalMs);
}

/**
 * Picks frames while they arrive, so that only the best frame so far needs a copy.
 *
 * Call `offer` for each camera frame, in order, then `finish`. `take` is called only when
 * the frame is the nearest so far to its time: copy the frame there. `drop` is called with a
 * copy that a nearer frame replaced. On a tie, the earlier frame stays.
 */
export class FramePicker<T> {
    private readonly times: number[];
    private readonly half: number;
    private open = 0;
    private best: { time: number; distance: number; item: T } | null = null;
    private last = -Infinity;
    private readonly picks: FramePick<T>[] = [];

    constructor(
        start: number,
        options: ScheduleOptions = {},
        private readonly drop: (item: T) => void = () => {},
    ) {
        this.times = scheduleTimes(start, options);
        this.half = (options.intervalMs ?? FRAME_INTERVAL_MS) / 2;
    }

    /** Offer one frame. Frames whose time is not after the last one are ignored. */
    offer(time: number, take: () => T): void {
        if (!(time > this.last)) return;
        this.last = time;
        while (this.open < this.times.length && time >= this.times[this.open] + this.half) {
            this.close();
        }
        if (this.open >= this.times.length) return;
        const target = this.times[this.open];
        if (time < target - this.half) return;
        const distance = Math.abs(time - target);
        if (this.best === null || distance < this.best.distance) {
            if (this.best !== null) this.drop(this.best.item);
            this.best = { time, distance, item: take() };
        }
    }

    /** True when every time of the schedule is closed: later frames change nothing. */
    get complete(): boolean {
        return this.open >= this.times.length;
    }

    /** Close the times that are left and give one pick for each time of the schedule. */
    finish(): FramePick<T>[] {
        while (this.open < this.times.length) this.close();
        return [...this.picks];
    }

    private close(): void {
        const target = this.times[this.open];
        this.picks.push(
            this.best === null
                ? { target, time: null, item: null }
                : { target, time: this.best.time, item: this.best.item },
        );
        this.best = null;
        this.open += 1;
    }
}

/** The same picks for a list of frame times; the item is the index of the frame. */
export function pickFrames(
    times: readonly number[],
    start: number,
    options: ScheduleOptions = {},
): FramePick<number>[] {
    for (let i = 1; i < times.length; i += 1) {
        if (!(times[i] > times[i - 1])) throw new RangeError("frame times must go up");
    }
    const picker = new FramePicker<number>(start, options);
    times.forEach((time, index) => picker.offer(time, () => index));
    return picker.finish();
}

export type GapStats = {
    picked: number;
    missing: number;
    /** Gaps between picked frames that follow each other, in ms. */
    meanGap: number | null;
    minGap: number | null;
    maxGap: number | null;
    /** The largest distance of a picked frame from its time, in ms. */
    maxOffset: number | null;
};

/** How even the picked frames are. */
export function gapStats<T>(picks: readonly FramePick<T>[]): GapStats {
    const times = picks.flatMap((pick) => (pick.time === null ? [] : [pick.time]));
    const gaps = times.slice(1).map((time, i) => time - times[i]);
    const round = (value: number) => Math.round(value * 10) / 10;
    return {
        picked: times.length,
        missing: picks.length - times.length,
        meanGap: gaps.length ? round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null,
        minGap: gaps.length ? round(Math.min(...gaps)) : null,
        maxGap: gaps.length ? round(Math.max(...gaps)) : null,
        maxOffset: times.length
            ? round(
                  Math.max(
                      ...picks.map((pick) =>
                          pick.time === null ? 0 : Math.abs(pick.time - pick.target),
                      ),
                  ),
              )
            : null,
    };
}
