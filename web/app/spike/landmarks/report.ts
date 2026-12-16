import type { FrameArrays } from "@/lib/landmarks";

/** Download the recorded frames as JSON and return the hand detection rates. */
export function saveFrames(frames: FrameArrays[], label: string, name: string) {
    const sample = {
        landmarks: frames.map((f) => f.points),
        mask: frames.map((f) => f.mask),
        label,
    };
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(sample)]));
    link.download = `${name}.json`;
    link.click();
    URL.revokeObjectURL(link.href);

    const rate = (first: number) =>
        ((100 * frames.filter((f) => f.mask[first]).length) / frames.length).toFixed(1);
    return `left hand ${rate(33)}%, right hand ${rate(54)}%`;
}
