import {
    AnimationMixer,
    Color,
    DataTexture,
    DirectionalLight,
    DoubleSide,
    HemisphereLight,
    Mesh,
    MeshStandardMaterial,
    MeshToonMaterial,
    NearestFilter,
    PerspectiveCamera,
    Scene,
    SkinnedMesh,
    Texture,
    Vector3,
    WebGLRenderer,
    type AnimationClip,
    type Material,
    type Object3D,
} from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

import { addFaceTracks } from "./face";
import type { AvatarView, FailReason } from "./state";

/** This file brings in three.js. Load it only with `import()`, on the pages with an avatar. */

export class AvatarError extends Error {
    constructor(
        readonly reason: FailReason,
        message: string,
    ) {
        super(message);
    }
}

export type SceneOptions = {
    /** The box that the avatar fills. */
    box: HTMLElement;
    model: string;
    clip: string;
    /** Null for no background, so that the page shows behind the avatar. */
    background: string | null;
    /** For a small picture: the camera is nearer, and leaves out the hands at rest. */
    close?: boolean;
    signal: AbortSignal;
    /** The browser took the 3D away, for example to save memory. */
    onLost: () => void;
};

export type AvatarScene = {
    duration: number;
    /** Shows the avatar at a time of the clip, in seconds. */
    show(time: number): void;
    setView(view: AvatarView): void;
    /** Where these bones are in the box now, in pixels. A bone that the avatar does not have is left out. */
    points(names: readonly string[]): Map<string, [x: number, y: number]>;
    dispose(): void;
};

const LOAD_TIMEOUT_MS = 60_000;

async function parse(url: string) {
    const response = await fetch(url, { signal: AbortSignal.timeout(LOAD_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`${url} answered ${response.status}.`);
    return new GLTFLoader().parseAsync(await response.arrayBuffer(), "");
}

/** Keeps each file after the first load. A file that did not load is asked for again. */
function remember<T>(load: (url: string) => Promise<T>) {
    const files = new Map<string, Promise<T>>();
    return (url: string) => {
        const known = files.get(url);
        if (known) return known;
        const file = load(url);
        files.set(url, file);
        file.catch(() => files.delete(url));
        return file;
    };
}

/** Two flat tones, light and shade, for the cartoon look. */
function twoTones() {
    const tones = Array.from({ length: 16 }, (_, i) => (i < 7 ? 190 : 255));
    const texture = new DataTexture(new Uint8Array(tones.flatMap((v) => [v, v, v, 255])), 16, 1);
    texture.minFilter = texture.magFilter = NearestFilter;
    texture.needsUpdate = true;
    return texture;
}

const loadModel = remember(async (url) => {
    const { scene } = await parse(url);
    const gradientMap = twoTones();
    scene.traverse((child) => {
        if (!(child instanceof Mesh)) return;
        // The arms move out of the box that three.js computed for the first pose.
        child.frustumCulled = false;
        const from = child.material;
        if (!(from instanceof MeshStandardMaterial)) return;
        child.material = new MeshToonMaterial({
            name: from.name,
            color: from.color,
            map: from.map,
            gradientMap,
            transparent: from.transparent,
            opacity: from.opacity,
            alphaTest: from.alphaTest,
            vertexColors: from.vertexColors,
            depthWrite: !from.transparent,
            // The inside of the collar is visible in the view of the signer.
            side: DoubleSide,
        });
    });
    return scene as Object3D;
});

const loadClip = remember(async (url): Promise<AnimationClip> => {
    const [clip] = (await parse(url)).animations;
    if (!clip) throw new Error(`${url} has no animation.`);
    return clip;
});

const FIELD = 28;
/** What the camera shows at the avatar, in metres: from the hands at rest to above the hair. */
const SPAN = 1.32;
const CENTRE = 1.13;

type Camera = {
    /** Where the camera stands, and the point it looks at, in metres. The avatar looks to +Z. */
    from: [number, number, number];
    to: [number, number, number];
    /** How wide it sees, in degrees. */
    field: number;
    /** Leave out the head, which would hide the hands from behind. */
    headless?: boolean;
};

const FAR = SPAN / 2 / Math.tan((FIELD * Math.PI) / 360);

const CAMERAS: Record<AvatarView, Camera> = {
    front: { from: [0, CENTRE + 0.05, FAR], to: [0, CENTRE, 0], field: FIELD },
    // The signer's right side, because the right hand leads.
    side: { from: [-FAR, CENTRE + 0.05, 0], to: [0, CENTRE, 0], field: FIELD },
    // From above and behind the signer, so that the learner sees the hands like their own.
    signer: { from: [0, 2.12, -0.5], to: [0, 1.17, 0.27], field: 56, headless: true },
};

/** How much nearer the camera is in a small picture (0 to 1), and how much higher, in metres. */
const NEARER = 0.22;
const HIGHER = 0.09;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/**
 * Lets go of the graphics memory of an avatar. The players share the shapes and the colours of a
 * model, and each one holds on to every renderer that drew it until this runs. A player that is
 * still open sends them to the graphics card again on its next frame.
 */
function release(avatar: Object3D) {
    avatar.traverse((child) => {
        if (child instanceof SkinnedMesh) child.skeleton.dispose();
        if (!(child instanceof Mesh)) return;
        child.geometry.dispose();
        for (const material of [child.material].flat() as Material[]) {
            for (const value of Object.values(material)) {
                if (value instanceof Texture) value.dispose();
            }
            material.dispose();
        }
    });
}

/** Loads the avatar and one clip, and draws them in `box`. */
export async function openScene(options: SceneOptions): Promise<AvatarScene> {
    const { box, background, close = false, signal, onLost } = options;
    const [model, clip] = await Promise.all([loadModel(options.model), loadClip(options.clip)]);
    signal.throwIfAborted();

    const avatar = clone(model);
    const mixer = new AnimationMixer(avatar);
    mixer.clipAction(addFaceTracks(clip, clip, avatar)).play();

    // Only now, because a browser allows only a few 3D canvases at a time. A player that closed
    // while its files were on the way must not hold one.
    let renderer: WebGLRenderer;
    try {
        renderer = new WebGLRenderer({ antialias: true, alpha: background === null });
    } catch (error) {
        throw new AvatarError("no-webgl", String(error));
    }
    const canvas = renderer.domElement;

    const scene = new Scene();
    scene.background = background === null ? null : new Color(background);
    const light = new DirectionalLight("#ffffff", 2.1);
    light.position.set(-1.1, 2, 3);
    scene.add(avatar, light, new HemisphereLight("#ffffff", "#d8d4e8", 1.15));

    const camera = new PerspectiveCamera(FIELD, 1, 0.1, 20);
    const draw = () => renderer.render(scene, camera);
    let field = FIELD;
    const resize = () => {
        const { clientWidth: width, clientHeight: height } = box;
        if (width === 0 || height === 0) return;
        renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
        renderer.setSize(width, height);
        camera.aspect = width / height;
        // In a narrow box, show more height, so that the hands stay inside at the sides.
        const half = Math.tan(radians(field / 2)) / Math.min(1, camera.aspect);
        camera.fov = (Math.atan(half) * 360) / Math.PI;
        camera.updateProjectionMatrix();
        draw();
    };

    canvas.style.display = "block";
    canvas.addEventListener("webglcontextlost", onLost);
    box.append(canvas);
    const watcher = new ResizeObserver(resize);
    watcher.observe(box);

    return {
        duration: clip.duration,
        show(time) {
            // At the very end the mixer would start again from 0.
            mixer.setTime(Math.min(time, clip.duration - 0.001));
            draw();
        },
        setView(view) {
            const { from, to, field: wide, headless = false } = CAMERAS[view];
            const target = new Vector3(...to);
            camera.position.set(...from);
            if (close) {
                camera.position.lerp(target, NEARER);
                camera.position.y += HIGHER;
                target.y += HIGHER;
            }
            camera.lookAt(target);
            // Too small to see. The clips never change the size of a bone.
            avatar.getObjectByName("head")?.scale.setScalar(headless ? 0.001 : 1);
            // The light is always on the side that the camera sees.
            light.position.set(-1.1, 2, headless ? -1.5 : 3);
            field = wide;
            resize();
        },
        points(names) {
            avatar.updateMatrixWorld(true);
            const { clientWidth: width, clientHeight: height } = box;
            const at = new Vector3();
            return new Map(
                names.flatMap((name) => {
                    const bone = avatar.getObjectByName(name);
                    if (!bone) return [];
                    bone.getWorldPosition(at).project(camera);
                    return [[name, [((at.x + 1) * width) / 2, ((1 - at.y) * height) / 2]]];
                }),
            );
        },
        dispose() {
            watcher.disconnect();
            mixer.stopAllAction();
            release(avatar);
            canvas.removeEventListener("webglcontextlost", onLost);
            canvas.remove();
            renderer.dispose();
            // Do not wait for the browser to give the canvas back.
            renderer.forceContextLoss();
        },
    };
}
