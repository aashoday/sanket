"""Check the file of an avatar sign clip against ``docs/web/avatar-spec.md``, section 6.

A clip is a glTF binary file (``.glb``) with the skeleton, one animation and a one-triangle
stub mesh that carries the face weights. The checks need only NumPy.
"""

import json
import struct
from collections.abc import Iterator
from dataclasses import dataclass
from typing import Any

import numpy as np

MAX_BYTES = 100_000
FPS = 30
MIN_SECONDS = 0.5
MAX_SECONDS = 4.0
FACE_NODE = "Face"

_SIDES = ("left", "right")
_BODY = ("hips", "spine", "chest", "upperChest", "neck", "head")
_ARM = ("Shoulder", "UpperArm", "LowerArm", "Elbow", "LowerArmTwist", "Hand")
_LEG = ("UpperLeg", "LowerLeg", "Foot")
_FINGERS = ("Index", "Middle", "Ring", "Little")
BONES = frozenset(
    [
        *_BODY,
        *(side + part for side in _SIDES for part in (*_ARM, *_LEG)),
        *(side + "Thumb" + n for side in _SIDES for n in ("Metacarpal", "Proximal", "Distal")),
        *(
            side + finger + n
            for side in _SIDES
            for finger in _FINGERS
            for n in ("Proximal", "Intermediate", "Distal")
        ),
    ]
)

FACE_TARGETS = (
    *("browInnerUp", "browDownLeft", "browDownRight", "browOuterUpLeft", "browOuterUpRight"),
    *("eyeBlinkLeft", "eyeBlinkRight"),
    *("eyeLookUpLeft", "eyeLookUpRight", "eyeLookDownLeft", "eyeLookDownRight"),
    *("eyeLookInLeft", "eyeLookInRight", "eyeLookOutLeft", "eyeLookOutRight"),
    *("jawOpen", "mouthClose", "mouthSmileLeft", "mouthSmileRight"),
    *("mouthFrownLeft", "mouthFrownRight", "mouthPucker", "cheekPuff"),
    *("eyeSquintLeft", "eyeSquintRight", "eyeWideLeft", "eyeWideRight"),
)

_TIME_TOLERANCE = 1e-3
# About 1 degree. The rotations are stored with 16 bits.
_REST_TOLERANCE = 4e-5
_POSITION_TOLERANCE = 1e-4

_GLB_MAGIC = 0x46546C67
_JSON_CHUNK = 0x4E4F534A
_BIN_CHUNK = 0x004E4942
_COMPONENTS = {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
_WIDTHS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


@dataclass(frozen=True)
class Glb:
    """The two parts of a glTF binary file."""

    gltf: dict[str, Any]
    binary: bytes

    def items(self, name: str) -> list[dict[str, Any]]:
        """A list of the file, for example ``nodes``. It is empty if the file has none."""
        found: list[dict[str, Any]] = self.gltf.get(name, [])
        return found

    def values(self, index: int) -> np.ndarray:
        """The numbers of one accessor, shape ``(count, width)``, as floats."""
        accessor = self.items("accessors")[index]
        width = _WIDTHS[accessor["type"]]
        shape = (accessor["count"], width)
        if "bufferView" not in accessor:
            return np.zeros(shape)
        view = self.items("bufferViews")[accessor["bufferView"]]
        if "byteStride" in view or "sparse" in accessor:
            raise ValueError("a clip must not have strided or sparse data")
        dtype = np.dtype(_COMPONENTS[accessor["componentType"]])
        start = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        raw = np.frombuffer(self.binary, dtype, accessor["count"] * width, start)
        numbers = raw.reshape(shape).astype(float)
        if accessor.get("normalized"):
            numbers = np.maximum(numbers / np.iinfo(dtype).max, -1.0)
        return numbers


def read_glb(data: bytes) -> Glb:
    """Split a glTF binary file into its JSON and its numbers.

    Raises
    ------
    ValueError
        If the file is not a complete glTF 2.0 binary file.
    """
    if len(data) < 20:
        raise ValueError("the file is too short for a .glb file")
    magic, version, length = struct.unpack_from("<III", data)
    if magic != _GLB_MAGIC or version != 2:
        raise ValueError("the file is not a glTF 2.0 binary file (.glb)")
    if length != len(data):
        raise ValueError(f"the file says it has {length} bytes, but it has {len(data)}")
    chunks: dict[int, bytes] = {}
    offset = 12
    while offset + 8 <= length:
        size, kind = struct.unpack_from("<II", data, offset)
        chunks.setdefault(kind, data[offset + 8 : offset + 8 + size])
        offset += 8 + size
    if _JSON_CHUNK not in chunks:
        raise ValueError("the file has no JSON part")
    return Glb(json.loads(chunks[_JSON_CHUNK]), chunks.get(_BIN_CHUNK, b""))


def _skeleton(glb: Glb) -> dict[str, tuple[str | None, list[float]]]:
    """For each bone: its parent bone and its place at the parent."""
    nodes = glb.items("nodes")
    parents = {
        child: node.get("name") for node in nodes for child in node.get("children", []) or []
    }
    return {
        node["name"]: (
            parents[i] if parents.get(i) in BONES else None,
            node.get("translation", [0.0, 0.0, 0.0]),
        )
        for i, node in enumerate(nodes)
        if node.get("name") in BONES
    }


def _face_targets(glb: Glb) -> tuple[str, ...] | None:
    for node in glb.items("nodes"):
        if node.get("name") == FACE_NODE and "mesh" in node:
            mesh = glb.items("meshes")[node["mesh"]]
            return tuple(mesh.get("extras", {}).get("targetNames", ()))
    return None


def _check_skeleton(clip: Glb, avatar: Glb | None) -> Iterator[str]:
    bones = _skeleton(clip)
    if missing := sorted(BONES - bones.keys()):
        yield f"bones are missing: {', '.join(missing)}"
        return
    if avatar is None:
        return
    for name, (parent, place) in _skeleton(avatar).items():
        clip_parent, clip_place = bones[name]
        if clip_parent != parent:
            yield f"the bone {name} is on {clip_parent}, but on {parent} in the avatar"
        elif not np.allclose(clip_place, place, atol=_POSITION_TOLERANCE):
            yield f"the bone {name} is in another place than in the avatar"


def _check_face(clip: Glb, avatar: Glb | None) -> Iterator[str]:
    expected = FACE_TARGETS if avatar is None else _face_targets(avatar)
    targets = _face_targets(clip)
    if targets is None:
        yield f"there is no node {FACE_NODE} with a mesh"
    elif targets != expected:
        yield f"the {len(targets)} face targets are not the {len(expected or ())} of the avatar"
    if len(clip.items("meshes")) > 1:
        yield "there is real geometry in the file; only the stub mesh of the face is allowed"


def _check_times(times: np.ndarray) -> Iterator[str]:
    seconds = float(times[-1])
    if not MIN_SECONDS - _TIME_TOLERANCE <= seconds <= MAX_SECONDS + _TIME_TOLERANCE:
        yield f"the clip has {seconds:.2f} s, not {MIN_SECONDS} to {MAX_SECONDS} s"
    if not np.allclose(times, np.arange(len(times)) / FPS, atol=_TIME_TOLERANCE):
        yield f"the clip does not have {FPS} frames per second from 0"


def _check_animation(clip: Glb) -> Iterator[str]:
    animations = clip.items("animations")
    if len(animations) != 1:
        yield f"there are {len(animations)} animations, not 1"
        return
    nodes = clip.items("nodes")
    samplers = animations[0]["samplers"]
    weights = 0
    checked_times: set[int] = set()
    for channel in animations[0]["channels"]:
        path = channel["target"]["path"]
        node = nodes[channel["target"]["node"]]
        name = node.get("name", "?")
        sampler = samplers[channel["sampler"]]
        if sampler["input"] not in checked_times:
            checked_times.add(sampler["input"])
            yield from _check_times(clip.values(sampler["input"])[:, 0])
        if path == "weights":
            weights += 1
            if name != FACE_NODE:
                yield f"the face weights are on {name}, not on {FACE_NODE}"
            values = clip.values(sampler["output"])
            frames = len(clip.values(sampler["input"]))
            if len(values) != frames * len(FACE_TARGETS):
                yield "the number of face weights does not fit the frames"
        elif path != "rotation" or name not in BONES:
            yield f"{name} has a {path} channel; only the rotation of bones is allowed"
        else:
            yield from _check_rotation(name, clip.values(sampler["output"]), node)
    if weights != 1:
        yield f"there are {weights} channels for the face weights, not 1"


def _check_rotation(name: str, values: np.ndarray, node: dict[str, Any]) -> Iterator[str]:
    if not np.allclose(np.linalg.norm(values, axis=1), 1, atol=1e-3):
        yield f"the bone {name} has a rotation that is not valid"
        return
    rest = np.array(node.get("rotation", [0.0, 0.0, 0.0, 1.0]))
    # q and -q are the same rotation.
    for when, value in (("start", values[0]), ("end", values[-1])):
        if 1 - abs(float(value @ rest)) > _REST_TOLERANCE:
            yield f"the bone {name} does not {when} in the rest pose"


def check_clip(data: bytes, avatar: Glb | None = None) -> list[str]:
    """List what is wrong with a clip. The list is empty if the clip follows the spec.

    With ``avatar``, the skeleton and the face targets are also compared with that model.
    Without it, only their names are checked. It cannot see if a sign is correct.
    """
    problems: list[str] = []
    if len(data) > MAX_BYTES:
        problems.append(f"the file has {len(data)} bytes, more than {MAX_BYTES}")
    try:
        clip = read_glb(data)
        problems += _check_skeleton(clip, avatar)
        problems += _check_face(clip, avatar)
        problems += _check_animation(clip)
    except (ValueError, KeyError, IndexError, TypeError) as error:
        return [*problems, f"the file cannot be read: {error}"]
    if clip.items("images") or clip.items("textures"):
        problems.append("there are textures in the file")
    if not clip.gltf.get("asset", {}).get("copyright"):
        problems.append("there is no credit line in asset.copyright")
    return problems
