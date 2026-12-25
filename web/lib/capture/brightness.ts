/**
 * The "too dark" check on the camera preview (issue #191).
 *
 * The preview is drawn small (for example 32 × 24 pixels) and the mean brightness of its
 * pixels is compared with a limit. Brightness is the luma of Rec. 601:
 * 0.299 R + 0.587 G + 0.114 B, from 0 (black) to 255 (white).
 */

/**
 * Below this mean luma the preview is too dark. A first value, to be checked on real
 * cameras: a lit room is usually far above it, a dark room below it.
 */
export const TOO_DARK_LUMA = 40;

/** The mean luma of RGBA pixels (4 numbers for each pixel). The alpha is not used. */
export function meanLuma(rgba: ArrayLike<number>): number {
    if (rgba.length === 0 || rgba.length % 4 !== 0) {
        throw new RangeError("rgba must hold 4 numbers for each pixel, and at least 1 pixel");
    }
    let sum = 0;
    for (let i = 0; i < rgba.length; i += 4) {
        sum += 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
    }
    return sum / (rgba.length / 4);
}

export function isTooDark(luma: number, limit: number = TOO_DARK_LUMA): boolean {
    return luma < limit;
}
