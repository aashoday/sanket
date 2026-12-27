import { AnimationClip, Mesh, type Object3D } from "three";

const SUFFIX = ".morphTargetInfluences";

/**
 * Adds the face tracks of a clip file to a body clip. An avatar mesh with several materials loads
 * as a group, so a track for the group is copied to each of its meshes.
 */
export function addFaceTracks(body: AnimationClip, face: AnimationClip, avatar: Object3D) {
    const faceTracks = face.tracks.flatMap((track) => {
        if (!track.name.endsWith(SUFFIX)) return [];
        const meshes: Mesh[] = [];
        avatar.getObjectByName(track.name.slice(0, -SUFFIX.length))?.traverse((child) => {
            if (child instanceof Mesh && child.morphTargetInfluences) meshes.push(child);
        });
        if (meshes.length === 0) {
            throw new Error(`The avatar has no morph targets for "${track.name}".`);
        }
        const targets = track.values.length / track.times.length;
        return meshes.map((mesh) => {
            const count = mesh.morphTargetInfluences?.length;
            if (count !== targets) {
                throw new Error(`"${mesh.name}" has ${count} morph targets, the clip ${targets}.`);
            }
            const copy = track.clone();
            copy.name = mesh.name + SUFFIX;
            return copy;
        });
    });
    // One file can hold both. Then its own track, for the group, has no mesh to move.
    const replaced = new Set(
        [...faceTracks, ...face.tracks.filter(({ name }) => name.endsWith(SUFFIX))].map(
            (track) => track.name,
        ),
    );
    const bodyTracks = body.tracks.filter((track) => !replaced.has(track.name));
    return new AnimationClip(body.name, -1, [...bodyTracks, ...faceTracks]);
}
