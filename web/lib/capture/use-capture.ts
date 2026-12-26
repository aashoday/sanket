"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { CaptureController } from "./controller";
import { freeCanvas } from "./free-canvas";
import { videoSource } from "./video-source";

/** A capture with the real camera, and a callback ref for its video element. */
export function createBrowserCapture() {
    let video: HTMLVideoElement | null = null;
    const controller = new CaptureController<HTMLCanvasElement>({
        mediaDevices: () => (typeof navigator === "undefined" ? undefined : navigator.mediaDevices),
        attach: (stream) =>
            video
                ? videoSource(video, stream)
                : Promise.reject(new Error("the video element is missing")),
        now: () => performance.now(),
        release: freeCanvas,
    });
    const setVideo = (element: HTMLVideoElement | null) => {
        video = element;
    };
    return { controller, setVideo };
}

/** The camera capture for a component: its state, the video element and the actions. */
export function useCapture() {
    const [{ controller, setVideo }] = useState(createBrowserCapture);
    const state = useSyncExternalStore(
        controller.subscribe,
        controller.getState,
        controller.getState,
    );
    // The camera stops when the component goes away.
    useEffect(() => () => controller.dispose(), [controller]);
    return {
        state,
        videoRef: setVideo,
        start: () => void controller.start(),
        record: () => controller.record(),
        /** Turn the camera on again and record at once (if it is not too dark). */
        again: async () => {
            await controller.start();
            controller.record();
        },
    };
}
