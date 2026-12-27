import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CaptureView, TEXTS } from "@/components/capture/camera-capture";
import type { CaptureState } from "@/lib/capture/controller";

const render = (state: CaptureState<string>) =>
    renderToStaticMarkup(createElement(CaptureView<string>, { state }))
        .replaceAll("&#x27;", "'")
        .replaceAll("&quot;", '"');

describe("CaptureView", () => {
    it.each<[string, CaptureState<string>, string[]]>([
        [
            "asking for the camera",
            { status: "asking" },
            [
                "Sanket needs your camera",
                "Choose <strong>Allow</strong>",
                "Turn on camera",
                "Not now: keep learning",
            ],
        ],
        [
            "camera blocked",
            { status: "blocked" },
            [
                "Camera is blocked",
                "Click the lock icon next to the web address.",
                "Reload this page.",
                "Learn without a camera",
            ],
        ],
        [
            "no camera",
            { status: "no-camera" },
            [
                "No camera found",
                "Learning with the avatar works without a camera.",
                "Try again",
                "Go to Learn",
            ],
        ],
        [
            "the camera did not start",
            { status: "failed" },
            ["The camera did not start", "Try again"],
        ],
        ["waiting for permission", { status: "starting" }, ["Waiting for the camera…"]],
    ])("%s shows its texts", (_, state, texts) => {
        const html = render(state);
        for (const text of texts) expect(html).toContain(text);
    });

    it("links the other button to Learn", () => {
        expect(render({ status: "blocked" })).toContain('href="/learn"');
    });

    it("can leave out the link to Learn, for a lesson", () => {
        for (const status of ["asking", "blocked", "no-camera", "failed"] as const) {
            const html = renderToStaticMarkup(
                createElement(CaptureView<string>, { state: { status }, leave: false }),
            );
            expect(html).not.toContain("href=");
            expect(html).toContain(status === "asking" ? "Turn on camera" : "Try again");
        }
    });

    it("does not ask for a reload in a lesson, which would lose its answers", () => {
        const html = renderToStaticMarkup(
            createElement(CaptureView<string>, { state: { status: "blocked" }, leave: false }),
        );
        expect(html).not.toContain("Reload this page");
        expect(html).toContain("Do not reload the page: that ends the lesson.");
        expect(html).toContain("skip");
        // Practice keeps its steps.
        expect(render({ status: "blocked" })).toContain("Reload this page.");
    });

    it("errors are announced, the first screen is not", () => {
        expect(render({ status: "blocked" })).toContain('role="alert"');
        expect(render({ status: "asking" })).not.toContain('role="alert"');
    });

    it("hides the preview until the camera is on", () => {
        expect(render({ status: "asking" })).toMatch(/aspect-\[4\/3\][^"]* hidden/);
        expect(render({ status: "ready", tooDark: false })).not.toMatch(
            /aspect-\[4\/3\][^"]* hidden/,
        );
    });

    it("when ready, shows the hint, the privacy badge and the record button", () => {
        const html = render({ status: "ready", tooDark: false });
        expect(html).toContain(TEXTS.hint);
        expect(html).toContain(TEXTS.badge);
        expect(html).toContain(TEXTS.record);
        expect(html).not.toMatch(/\sdisabled=""/);
        expect(html).not.toContain("It is too dark");
    });

    it("when too dark, says so and the recording waits", () => {
        const html = render({ status: "ready", tooDark: true });
        expect(html).toContain("It is too dark");
        expect(html).toContain("Turn on a light or face a window.");
        expect(html).toMatch(/\sdisabled=""/);
    });

    it.each(["Get ready", "3", "2", "1"] as const)("counts down: %s", (step) => {
        const html = render({ status: "countdown", step });
        expect(html).toContain(`>${step}</span>`);
        expect(html).toContain(TEXTS.countdownBusy);
        expect(html).toMatch(/\sdisabled=""/);
    });

    it("animates the countdown only without reduced motion", () => {
        const html = render({ status: "countdown", step: "3" });
        expect(html).toContain("motion-safe:animate-in");
        expect(html).not.toMatch(/(?<!motion-safe:)\banimate-in\b/);
    });

    it.each<[number, string, number]>([
        [3, "Recording 3 s", 0],
        [2, "2 s", 33],
        [1, "1 s", 67],
    ])("recording with %s s left shows %s", (secondsLeft, badge, percent) => {
        const html = render({ status: "recording", secondsLeft });
        expect(html).toContain(`>${badge}</span>`);
        expect(html).toContain(`aria-valuenow="${percent}"`);
        expect(html).toContain(TEXTS.recordingBusy);
    });

    it("fills the bar at the end of the recording, with no badge", () => {
        const html = render({ status: "recording", secondsLeft: 0 });
        expect(html).toContain('aria-valuenow="100"');
        expect(html).toContain("width:100%");
        expect(html).not.toMatch(/>\d s<\/span>/);
    });

    it("lets the countdown be announced politely", () => {
        expect(render({ status: "countdown", step: "2" })).not.toContain("aria-live");
    });
});
