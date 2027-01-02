"use client";

import { Anek_Latin } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { AvatarScene, SceneOptions } from "@/lib/avatar/scene";
import { reducedMotion } from "@/lib/motion";
import { buttonVariants } from "../ui/button";
import { part, soft, useNear, useProgressOf } from "./scroll";
import styles from "./story.module.css";

/** The heading font with its width, only for the large word. So the other pages do not load it. */
const wide = Anek_Latin({ subsets: ["latin"], axes: ["wdth"], preload: false });

const SIDES = ["left", "right"];
const FINGERS = ["Index", "Middle", "Ring", "Little"];
/** The lines between the dots, as names of bones of the avatar. */
const LINES = [
    ["head", "neck", "upperChest"],
    ...SIDES.flatMap((side) => [
        ["upperChest", `${side}UpperArm`, `${side}LowerArm`, `${side}Hand`],
        ["Hand", "ThumbMetacarpal", "ThumbProximal", "ThumbDistal"].map((name) => side + name),
        ...FINGERS.map((finger) => [
            `${side}Hand`,
            ...["Proximal", "Intermediate", "Distal"].map((name) => side + finger + name),
        ]),
    ]),
];
const DOTS = [...new Set(LINES.flat())];
const FINGER = /Thumb|Index|Middle|Ring|Little/;

/** When each of the three texts comes and goes, as a part of the scene. */
const TEXTS = [
    [-1, 0.12],
    [0.24, 0.6],
    [0.76, 2],
];
/** A moment when the last text, with its link, is on the screen. */
const LAST_TEXT = 0.9;

/** Where the clip is at a moment of the scene, from 0 to 1. At the end the hand comes up again. */
export function clipAt(progress: number): number {
    if (progress < 0.62) return part(0.24, 0.6, progress);
    return 1 - 0.55 * part(0.62, 0.78, progress) + 0.12 * part(0.8, 1, progress);
}

const openWithThree = async (options: SceneOptions) =>
    (await import("@/lib/avatar/scene")).openScene(options);

type Props = {
    /** The addresses of Noor and of the clip of "Hello". Without them the scene has a picture. */
    model: string | null;
    clip: string | null;
    /** Tests pass their own. The default loads three.js. */
    open?: (options: SceneOptions) => Promise<AvatarScene>;
};

/** "Hello" as a word, then as a sign that moves with the scroll, and then as the dots of a camera. */
export function Hand({ model, clip, open = openWithThree }: Props) {
    const section = useRef<HTMLElement>(null);
    const pin = useRef<HTMLDivElement>(null);
    const box = useRef<HTMLDivElement>(null);
    const canvas = useRef<HTMLCanvasElement>(null);
    const noor = useRef<AvatarScene | null>(null);
    const progress = useRef(0);
    const near = useNear(section);
    const [failed, setFailed] = useState(false);
    const [dark, setDark] = useState(false);
    const picture = failed || !model || !clip;

    function draw() {
        const style = pin.current?.style;
        if (!style) return;
        const p = progress.current;
        const still = reducedMotion();
        const seen = soft(part(0.66, 0.78, p));
        const come = still ? part(0.14, 0.2, p) : soft(part(0.1, 0.26, p));
        style.setProperty("--dark", seen.toFixed(3));
        style.setProperty("--come", still ? "1" : come.toFixed(3));
        style.setProperty("--word", (1 - part(0.62, 0.7, p)).toFixed(3));
        style.setProperty("--noor", ((still ? come : 1) * (1 - 0.88 * seen)).toFixed(3));
        for (let i = 0; i < 5; i++) {
            const width = still ? 100 : 75 + 50 * (0.5 + 0.5 * Math.sin(p * 16 - i * 0.9));
            style.setProperty(`--width-${i}`, `${width.toFixed(1)}%`);
        }
        TEXTS.forEach(([from, to], i) => {
            const shown = part(from, from + 0.05, p) * (1 - part(to, to + 0.05, p));
            style.setProperty(`--text-${i}`, shown.toFixed(3));
        });
        setDark(p > 0.66);
        const scene = noor.current;
        if (!scene) return;
        scene.show((still ? 0.5 : clipAt(p)) * scene.duration);
        drawDots(scene, seen);
    }

    function drawDots(scene: AvatarScene, seen: number) {
        const { clientWidth: width, clientHeight: height } = box.current!;
        const sharp = Math.min(2, devicePixelRatio);
        const to = canvas.current!;
        const pen = to.getContext("2d");
        if (!pen) return;
        if (to.width !== Math.round(width * sharp) || to.height !== Math.round(height * sharp)) {
            to.width = width * sharp;
            to.height = height * sharp;
        }
        pen.setTransform(sharp, 0, 0, sharp, 0, 0);
        pen.clearRect(0, 0, width, height);
        if (seen < 0.02) return;
        const points = scene.points(DOTS);
        const unit = Math.min(width, height) / 800;
        pen.globalAlpha = seen;
        pen.lineCap = pen.lineJoin = "round";
        pen.strokeStyle = "#00b8a6";
        pen.lineWidth = 4 * unit;
        for (const line of LINES) {
            pen.beginPath();
            for (const name of line) {
                const point = points.get(name);
                if (point) pen.lineTo(...point);
            }
            pen.stroke();
        }
        for (const [name, [x, y]] of points) {
            const small = FINGER.test(name);
            pen.beginPath();
            pen.arc(x, y, (small ? 6.5 : 11) * unit * (0.4 + 0.6 * seen), 0, 7);
            pen.fillStyle = small ? "#ffd23f" : "#fff";
            pen.fill();
        }
    }

    useProgressOf(section, (now) => {
        progress.current = now;
        draw();
    });

    const latest = useRef(draw);
    useEffect(() => {
        latest.current = draw;
    });
    useEffect(() => {
        if (!near || picture) return;
        const stop = new AbortController();
        const lost = () => {
            if (!stop.signal.aborted) setFailed(true);
        };
        let opened: AvatarScene | null = null;
        open({
            box: box.current!,
            model,
            clip,
            background: null,
            signal: stop.signal,
            onLost: lost,
        })
            .then((scene) => {
                if (stop.signal.aborted) return scene.dispose();
                opened = noor.current = scene;
                scene.setView("front");
                latest.current();
            })
            .catch((error: unknown) => {
                if (!stop.signal.aborted) console.error(error);
                lost();
            });
        return () => {
            stop.abort();
            opened?.dispose();
            noor.current = null;
        };
    }, [near, picture, model, clip, open]);

    /** The link is in the page from the start, so the keyboard can reach it before the scroll does. */
    function showLastText() {
        if (progress.current > TEXTS[2][0] + 0.05) return;
        // After the browser scrolled to the link by itself.
        requestAnimationFrame(() => {
            const box = section.current?.getBoundingClientRect();
            if (!box) return;
            const top = window.scrollY + box.top + (box.height - innerHeight) * LAST_TEXT;
            window.scrollTo({ top });
        });
    }

    return (
        <section ref={section} data-mood={dark ? "wave" : "think"} className={styles.hand}>
            <div ref={pin} className={styles.pin}>
                <p aria-hidden="true" className={`${styles.word} ${wide.className}`}>
                    {[..."Hello"].map((letter, i) => (
                        <span key={i} style={{ fontStretch: `var(--width-${i}, 100%)` }}>
                            {letter}
                        </span>
                    ))}
                </p>
                {picture ? (
                    <div className={styles.noor}>
                        <Image
                            src="/signers/noor-hello.webp"
                            alt="Noor signs “Hello”"
                            width={720}
                            height={720}
                            unoptimized
                            className={styles.picture}
                        />
                    </div>
                ) : (
                    <>
                        <div
                            ref={box}
                            role="img"
                            aria-label="Noor signs “Hello” as you scroll"
                            className={styles.noor}
                        />
                        <canvas ref={canvas} aria-hidden="true" className={styles.dots} />
                    </>
                )}
                <div className={styles.text} data-text="0">
                    <h2>You can say it.</h2>
                </div>
                <div className={styles.text} data-text="1">
                    <h2>Now sign it.</h2>
                </div>
                <div className={styles.text} data-text="2">
                    <h2>Sanket sees dots.</h2>
                    <p className={styles.lead}>Your camera video stays on your device.</p>
                    <Link
                        href="/practice/hello"
                        onFocus={showLastText}
                        className={buttonVariants({ size: "lg", className: "rounded-full" })}
                    >
                        Practise “Hello”
                    </Link>
                </div>
            </div>
        </section>
    );
}
