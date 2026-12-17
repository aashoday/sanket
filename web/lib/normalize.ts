// Same rules as `normalize` in src/sanket/normalization.py.

// Same indices as src/sanket/landmarks.py.
export const LEFT_SHOULDER = 11;
export const RIGHT_SHOULDER = 12;

// Shoulders closer than this (in input units) cannot give a usable scale.
const MIN_SHOULDER_WIDTH = 1e-6;

/** A video: `points[frame][landmark]` is [x, y, z], `mask[frame][landmark]` is true if found. */
export type Landmarks = {
    points: number[][][];
    mask: boolean[][];
};

/** Median like `np.median`: the mean of the two middle values for an even count. */
export function median(values: number[]): number {
    if (values.length === 0) throw new Error("median of an empty list");
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * Centre a video on its shoulders and scale it by shoulder width.
 *
 * One centre and one scale are used for the whole video: the median shoulder
 * midpoint (x, y) and the median shoulder width (x-y distance) over the frames
 * where both shoulders are found. x and y are centred and then divided by the
 * scale. z is only divided by the scale. Missing points stay 0 and the mask is
 * copied. The input is not changed.
 */
export function normalize({ points, mask }: Landmarks): Landmarks {
    const centreX: number[] = [];
    const centreY: number[] = [];
    const widths: number[] = [];
    points.forEach((frame, f) => {
        if (!mask[f][LEFT_SHOULDER] || !mask[f][RIGHT_SHOULDER]) return;
        const [lx, ly] = frame[LEFT_SHOULDER];
        const [rx, ry] = frame[RIGHT_SHOULDER];
        centreX.push((lx + rx) / 2);
        centreY.push((ly + ry) / 2);
        widths.push(Math.hypot(lx - rx, ly - ry));
    });
    if (widths.length === 0) {
        throw new Error("cannot normalise: no frame has both shoulders detected");
    }

    const cx = median(centreX);
    const cy = median(centreY);
    const scale = median(widths);
    if (scale <= MIN_SHOULDER_WIDTH) {
        throw new Error(`cannot normalise: shoulder width ${scale} is too small`);
    }

    return {
        points: points.map((frame, f) =>
            frame.map(([x, y, z], i) =>
                mask[f][i] ? [(x - cx) / scale, (y - cy) / scale, z / scale] : [0, 0, 0],
            ),
        ),
        mask: mask.map((frame) => [...frame]),
    };
}
