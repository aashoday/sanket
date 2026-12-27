"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { freeCanvas } from "@/lib/capture/free-canvas";
import { createBrowserCapture } from "@/lib/capture/use-capture";
import { PracticeController } from "@/lib/practice/controller";
import { savePractice } from "@/lib/practice/save";
import type { PracticeSign } from "@/lib/practice/signs";
import { localDay } from "@/lib/progress/day";
import { useProgress } from "../progress-provider";
import { useChecker } from "./checker-provider";

/**
 * The Practice of one sign with the real camera and checker. With `save: false` the result is not
 * saved as Practice and gives no Practice XP: a lesson ("Sign it yourself") gives its own XP.
 */
export function usePractice(
    { slug, includeClass }: Pick<PracticeSign, "slug" | "includeClass">,
    { save = true }: { save?: boolean } = {},
) {
    const { update } = useProgress();
    const checker = useChecker();
    const [{ capture, setVideo, practice }] = useState(() => {
        const { controller: capture, setVideo } = createBrowserCapture();
        const practice = new PracticeController<HTMLCanvasElement>({
            capture,
            checker,
            includeClass,
            release: freeCanvas,
            onResult: (outcome) => {
                if (!save) return 0;
                let earned = 0;
                update((state) => {
                    const saved = savePractice(state, slug, outcome, localDay(new Date()));
                    earned = saved.earned;
                    return saved.state;
                });
                return earned;
            },
        });
        return { capture, setVideo, practice };
    });
    const camera = useSyncExternalStore(capture.subscribe, capture.getState, capture.getState);
    const state = useSyncExternalStore(practice.subscribe, practice.getState, practice.getState);
    // The camera and the checks stop when the learner leaves the page.
    useEffect(() => practice.connect(), [practice]);
    return { camera, state, practice, videoRef: setVideo };
}
