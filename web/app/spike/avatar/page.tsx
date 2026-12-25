"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { Bounds, OrbitControls, useGLTF } from "@react-three/drei";

// CC0 1.0, model by Tomás Laulhé, changes by Don McCurdy (three.js examples, r188).
const MODEL = "/spike/RobotExpressive.glb";

function Model() {
    const { scene } = useGLTF(MODEL, false);
    return <primitive object={scene} />;
}

export default function AvatarSpikePage() {
    return (
        <main className="mx-auto max-w-sm p-4">
            <h1>Avatar spike</h1>
            <div className="h-[400px]">
                <Canvas camera={{ position: [0, 2, 6], fov: 45 }}>
                    <ambientLight intensity={1.5} />
                    <directionalLight position={[3, 5, 4]} intensity={2} />
                    <Suspense fallback={null}>
                        <Bounds fit clip observe>
                            <Model />
                        </Bounds>
                    </Suspense>
                    <OrbitControls makeDefault />
                </Canvas>
            </div>
        </main>
    );
}
