// Writes a stub face clip: one triangle with morph targets and a weights animation.
// Run in the repo root: node web/app/spike/avatar/make-face-clip.mjs
import { writeFileSync } from "node:fs";

const names = ["Angry", "Surprised", "Sad"];
const times = [0, 0.5, 1];
const weights = [0, 0, 0, 0, 1, 0, 0, 0, 0]; // "Surprised" goes up and down
const zeros = new Array(9).fill(0); // one triangle, also used for every morph target
const bin = Buffer.from(new Float32Array([...zeros, ...times, ...weights]).buffer);
const view = (byteOffset, byteLength) => ({ buffer: 0, byteOffset, byteLength });
const gltf = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: "Head", mesh: 0 }],
    meshes: [
        {
            primitives: [
                { attributes: { POSITION: 0 }, targets: names.map(() => ({ POSITION: 0 })) },
            ],
            extras: { targetNames: names },
        },
    ],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [view(0, 36), view(36, 12), view(48, 36)],
    accessors: [
        {
            bufferView: 0,
            componentType: 5126,
            count: 3,
            type: "VEC3",
            min: [0, 0, 0],
            max: [0, 0, 0],
        },
        { bufferView: 1, componentType: 5126, count: 3, type: "SCALAR", min: [0], max: [1] },
        { bufferView: 2, componentType: 5126, count: 9, type: "SCALAR" },
    ],
    animations: [
        {
            name: "Face",
            samplers: [{ input: 1, output: 2 }],
            channels: [{ sampler: 0, target: { node: 0, path: "weights" } }],
        },
    ],
};
let json = JSON.stringify(gltf);
json = json.padEnd(Math.ceil(json.length / 4) * 4);
const chunk = (type, data) => {
    const head = Buffer.alloc(8);
    head.writeUInt32LE(data.length, 0);
    head.writeUInt32LE(type, 4);
    return Buffer.concat([head, data]);
};
const body = Buffer.concat([chunk(0x4e4f534a, Buffer.from(json)), chunk(0x004e4942, bin)]);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + body.length, 8);
writeFileSync("web/public/spike/face-stub.glb", Buffer.concat([header, body]));
