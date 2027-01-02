import { useEffect, useRef, useState, type RefObject } from "react";

const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** How much of the way from `a` to `b` is done at `x`, from 0 to 1. */
export const part = (a: number, b: number, x: number) => clamp((x - a) / (b - a));
/** The same way, with a slow start and a slow end. */
export const soft = (x: number) => x * x * (3 - 2 * x);

/** Calls `draw` with how far the learner is in a scene, from 0 to 1, each time that changes. */
export function useProgressOf(
    scene: RefObject<HTMLElement | null>,
    draw: (progress: number) => void,
) {
    const latest = useRef(draw);
    useEffect(() => {
        latest.current = draw;
    });
    useEffect(() => {
        const update = () => {
            const box = scene.current?.getBoundingClientRect();
            // A scene that is far away does not change.
            if (!box || box.top > 2 * innerHeight || box.bottom < -innerHeight) return;
            latest.current(clamp(-box.top / Math.max(1, box.height - innerHeight)));
        };
        update();
        window.addEventListener("scroll", update, { passive: true });
        window.addEventListener("resize", update);
        return () => {
            window.removeEventListener("scroll", update);
            window.removeEventListener("resize", update);
        };
    }, [scene]);
}

/** True while an element is on the screen or a little way from it. Then it is time to load its 3D. */
export function useNear(element: RefObject<HTMLElement | null>): boolean {
    const [near, setNear] = useState(false);
    useEffect(() => {
        // Without it (in tests), the pictures stay.
        if (!element.current || !("IntersectionObserver" in window)) return;
        const watcher = new IntersectionObserver(
            (entries) => setNear(entries.at(-1)!.isIntersecting),
            { rootMargin: "60% 0px" },
        );
        watcher.observe(element.current);
        return () => watcher.disconnect();
    }, [element]);
    return near;
}
