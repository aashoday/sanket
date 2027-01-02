"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MorFigure, type Mood } from "../mor";
import { buttonVariants } from "../ui/button";
import { useScrolledAway } from "../use-scrolled-away";
import styles from "./story.module.css";

/** The part of the drawing with all of Mor, so that he fills the small circle. */
const WHOLE = "20 32 361 372";
const VIEWS: Partial<Record<Mood, string>> = {
    think: "112 62 281 342",
    miss: "112 142 279 262",
};

/**
 * Mor follows the learner through the story, with the main button. Each scene says with `data-mood`
 * how he feels. He is there only while the header is away, because they use the same place.
 */
export function Follow() {
    const away = useScrolledAway();
    const [mood, setMood] = useState<Mood>("wave");
    const [inside, setInside] = useState(false);

    useEffect(() => {
        const story = document.querySelector("[data-story]");
        if (!story) return;
        const scenes = [...story.querySelectorAll<HTMLElement>("[data-mood]")];
        const update = () => {
            const top = (scene: HTMLElement) => scene.getBoundingClientRect().top;
            const now = scenes.findLast((scene) => top(scene) < innerHeight / 2) ?? scenes[0];
            setMood(now.dataset.mood as Mood);
            // In the first and in the last scene, Mor himself is on the screen.
            setInside(
                top(scenes[1]) < innerHeight * 0.6 && top(scenes.at(-1)!) > innerHeight * 0.35,
            );
        };
        update();
        // An answer changes the mood without a scroll.
        const watcher = new MutationObserver(update);
        watcher.observe(story, { subtree: true, attributeFilter: ["data-mood"] });
        window.addEventListener("scroll", update, { passive: true });
        window.addEventListener("resize", update);
        return () => {
            watcher.disconnect();
            window.removeEventListener("scroll", update);
            window.removeEventListener("resize", update);
        };
    }, []);

    return (
        <div className={styles.follow} data-shown={away && inside}>
            <svg viewBox={VIEWS[mood] ?? WHOLE} aria-hidden="true" className={styles.face}>
                <MorFigure key={mood} mood={mood} animated />
            </svg>
            <Link href="/learn" className={buttonVariants({ className: "rounded-full px-5" })}>
                Start learning
            </Link>
        </div>
    );
}
