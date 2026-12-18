/** Repeat a video's frames in order until it has `frames` frames. */
export function repeatFrames<T>(video: T[], frames: number): T[] {
    if (video.length === 0) throw new Error("the video has no frames");
    return Array.from({ length: frames }, (_, i) => video[i % video.length]);
}

/** Round a time in milliseconds for the report. */
export function ms(value: number): string {
    return value >= 100 ? value.toFixed(0) : value.toFixed(1);
}
