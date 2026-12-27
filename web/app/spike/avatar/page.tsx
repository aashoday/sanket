"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Bounds, OrbitControls, useAnimations, useGLTF } from "@react-three/drei";
import { LoopOnce, LoopRepeat } from "three";

import { addFaceTracks } from "@/lib/avatar/face";
import { Fps, type FpsReading } from "./fps";

// CC0 1.0, model by Tomás Laulhé, changes by Don McCurdy (three.js examples, r188).
const MODEL = "/spike/RobotExpressive.glb";
const FACE = "/spike/face-stub.glb";
const CLIP = "Wave";

type ModelProps = { playing: boolean; loop: boolean; slow: boolean; onEnd: () => void };

function Model({ playing, loop, slow, onEnd }: ModelProps) {
    const { scene, animations } = useGLTF(MODEL, false);
    const face = useGLTF(FACE, false).animations[0];
    const clips = useMemo(
        () =>
            animations.map((clip) =>
                clip.name === CLIP ? addFaceTracks(clip, face, scene) : clip,
            ),
        [animations, face, scene],
    );
    const { actions, mixer } = useAnimations(clips, scene);

    useEffect(() => {
        mixer.addEventListener("finished", onEnd);
        return () => mixer.removeEventListener("finished", onEnd);
    }, [mixer, onEnd]);

    useEffect(() => {
        const clip = actions[CLIP]?.getClip();
        if (!clip) return;
        const action = mixer.clipAction(clip, scene);
        action.setLoop(loop ? LoopRepeat : LoopOnce, Infinity);
        action.clampWhenFinished = true;
        action.setEffectiveTimeScale(slow ? 0.5 : 1);
        // A clip that ran once stays paused at its end, so Play starts it again.
        if (playing && action.paused && action.time >= clip.duration) action.reset();
        action.play();
        action.paused = !playing;
    }, [actions, mixer, scene, playing, loop, slow]);

    return <primitive object={scene} />;
}

export default function AvatarSpikePage() {
    const [playing, setPlaying] = useState(true);
    const [loop, setLoop] = useState(true);
    const [slow, setSlow] = useState(false);
    const [fps, setFps] = useState<FpsReading | null>(null);
    const [onEnd] = useState(() => () => setPlaying(false));
    const button =
        "rounded-md border px-4 py-2 aria-pressed:bg-foreground aria-pressed:text-background";

    return (
        <main className="mx-auto max-w-sm p-4">
            <h1>Avatar spike</h1>
            <div className="h-[400px]">
                <Canvas camera={{ position: [0, 2, 6], fov: 45 }}>
                    <ambientLight intensity={1.5} />
                    <directionalLight position={[3, 5, 4]} intensity={2} />
                    <Suspense fallback={null}>
                        <Bounds fit clip observe>
                            <Model playing={playing} loop={loop} slow={slow} onEnd={onEnd} />
                        </Bounds>
                        <Fps onReading={setFps} />
                    </Suspense>
                    <OrbitControls makeDefault />
                </Canvas>
            </div>
            <div className="flex gap-2">
                <button type="button" className={button} onClick={() => setPlaying(!playing)}>
                    {playing ? "Pause" : "Play"}
                </button>
                <button
                    type="button"
                    className={button}
                    aria-pressed={loop}
                    onClick={() => setLoop(!loop)}
                >
                    Loop
                </button>
                <button
                    type="button"
                    className={button}
                    aria-pressed={slow}
                    onClick={() => setSlow(!slow)}
                >
                    0.5×
                </button>
            </div>
            <p>
                {fps
                    ? `FPS ${fps.now.toFixed(0)}, average ${fps.average.toFixed(1)}, lowest ${fps.lowest.toFixed(1)} (${fps.seconds} s)`
                    : "Measuring FPS…"}
            </p>
        </main>
    );
}
