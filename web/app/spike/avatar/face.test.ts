import { AnimationClip, BufferGeometry, Group, Mesh, NumberKeyframeTrack } from "three";
import { describe, expect, it } from "vitest";

import { addFaceTracks } from "./face";

function avatar() {
    const head = new Group();
    head.name = "Head";
    for (const name of ["Head_1", "Head_2"]) {
        const mesh = new Mesh(new BufferGeometry());
        mesh.name = name;
        mesh.morphTargetInfluences = [0, 0];
        head.add(mesh);
    }
    return head;
}

const body = new AnimationClip("Wave", -1, []);
const face = (node: string, values: number[]) =>
    new AnimationClip("Face", -1, [
        new NumberKeyframeTrack(`${node}.morphTargetInfluences`, [0], values),
    ]);

describe("addFaceTracks", () => {
    it("copies the face track to every mesh of the group", () => {
        const clip = addFaceTracks(body, face("Head", [0, 1]), avatar());
        expect(clip.tracks.map((track) => track.name)).toEqual([
            "Head_1.morphTargetInfluences",
            "Head_2.morphTargetInfluences",
        ]);
    });

    it("refuses a clip for a node that the avatar does not have", () => {
        expect(() => addFaceTracks(body, face("Face", [0, 1]), avatar())).toThrow(/Face/);
    });

    it("refuses a clip with another number of targets", () => {
        expect(() => addFaceTracks(body, face("Head", [0, 1, 0]), avatar())).toThrow(/3/);
    });
});
