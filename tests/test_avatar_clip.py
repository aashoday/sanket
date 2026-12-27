"""The clip checks, on small files that the tests make."""

import importlib.util
import json
import struct
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any

import numpy as np
import pytest

from sanket.avatar_clip import BONES, FACE_TARGETS, FPS, check_clip, read_glb

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "check_avatar_clips.py"
Change = Callable[[dict[str, Any]], object]


def make_clip(
    change: Change = lambda _: None,
    *,
    frames: int = 31,
    fps: float = FPS,
    turn: float = 0.5,
    last: float = 0.0,
    extra: int = 0,
) -> bytes:
    """A clip in which one hand turns by ``turn`` radians and comes back to ``last``."""
    angles = turn * np.sin(np.linspace(0, np.pi, frames))
    angles[-1] = last
    zero = np.zeros(frames)
    rotation = np.stack([np.sin(angles / 2), zero, zero, np.cos(angles / 2)], axis=1)
    parts = [
        (np.arange(frames) / fps).astype("<f4").tobytes(),
        np.round(rotation * 32767).astype("<i2").tobytes(),
        np.zeros(frames * len(FACE_TARGETS), "u1").tobytes(),
        b"\0" * extra,
    ]
    views, binary = [], b""
    for part in parts:
        views.append({"buffer": 0, "byteOffset": len(binary), "byteLength": len(part)})
        binary += part + b"\0" * (-len(part) % 4)

    bones = ["hips", *sorted(BONES - {"hips"})]
    hand, face = bones.index("rightHand"), len(bones)
    nodes: list[dict[str, Any]] = [{"name": name, "translation": [0, 0.1, 0]} for name in bones]
    nodes[0]["children"] = list(range(1, len(bones)))
    nodes.append({"name": "Face", "mesh": 0})
    gltf = {
        "asset": {"version": "2.0", "copyright": "A test"},
        "nodes": nodes,
        "meshes": [{"primitives": [], "extras": {"targetNames": list(FACE_TARGETS)}}],
        "animations": [
            {
                "samplers": [{"input": 0, "output": 1}, {"input": 0, "output": 2}],
                "channels": [
                    {"sampler": 0, "target": {"node": hand, "path": "rotation"}},
                    {"sampler": 1, "target": {"node": face, "path": "weights"}},
                ],
            }
        ],
        "accessors": [
            {"bufferView": 0, "componentType": 5126, "count": frames, "type": "SCALAR"},
            {
                "bufferView": 1,
                "componentType": 5122,
                "normalized": True,
                "count": frames,
                "type": "VEC4",
            },
            {
                "bufferView": 2,
                "componentType": 5121,
                "normalized": True,
                "count": frames * len(FACE_TARGETS),
                "type": "SCALAR",
            },
        ],
        "bufferViews": views,
        "buffers": [{"byteLength": len(binary)}],
    }
    change(gltf)
    text = json.dumps(gltf).encode()
    text += b" " * (-len(text) % 4)
    body = struct.pack("<II", len(text), 0x4E4F534A) + text
    body += struct.pack("<II", len(binary), 0x004E4942) + binary
    return struct.pack("<III", 0x46546C67, 2, 12 + len(body)) + body


def test_a_good_clip_has_no_problems() -> None:
    clip = make_clip()
    assert check_clip(clip) == []
    assert check_clip(clip, read_glb(clip)) == []


def test_the_spec_has_54_bones_and_27_face_targets() -> None:
    assert len(BONES) == 54
    assert len(set(FACE_TARGETS)) == 27


@pytest.mark.parametrize(
    ("options", "problem"),
    [
        ({"extra": 100_000}, "more than 100000"),
        ({"frames": 13}, "0.40 s"),
        ({"frames": 130}, "4.30 s"),
        ({"fps": 25}, "30 frames per second"),
        ({"last": 0.1}, "rightHand does not end in the rest pose"),
    ],
)
def test_size_time_and_rest_pose(options: dict[str, Any], problem: str) -> None:
    (found,) = check_clip(make_clip(**options))
    assert problem in found


def test_the_shortest_and_the_longest_clip_are_allowed() -> None:
    assert check_clip(make_clip(frames=16)) == []
    assert check_clip(make_clip(frames=121)) == []


def _rename_bone(gltf: dict[str, Any]) -> None:
    gltf["nodes"][5]["name"] = "mixamorig:Bone"


def _move_root(gltf: dict[str, Any]) -> None:
    channel = {"sampler": 0, "target": {"node": 0, "path": "translation"}}
    gltf["animations"][0]["channels"].append(channel)


def _swap_targets(gltf: dict[str, Any]) -> None:
    names = gltf["meshes"][0]["extras"]["targetNames"]
    names[0], names[1] = names[1], names[0]


def _face_without_mesh(gltf: dict[str, Any]) -> None:
    del gltf["nodes"][-1]["mesh"]


def _no_face_channel(gltf: dict[str, Any]) -> None:
    del gltf["animations"][0]["channels"][1]


def _short_weights(gltf: dict[str, Any]) -> None:
    gltf["accessors"][2]["count"] -= 1


def _bad_rotation(gltf: dict[str, Any]) -> None:
    gltf["accessors"][1]["normalized"] = False


def _start_away_from_rest(gltf: dict[str, Any]) -> None:
    hand = gltf["animations"][0]["channels"][0]["target"]["node"]
    gltf["nodes"][hand]["rotation"] = [0, 0, 1, 0]


@pytest.mark.parametrize(
    ("change", "problem"),
    [
        (_rename_bone, "bones are missing"),
        (_move_root, "hips has a translation channel"),
        (_swap_targets, "face targets are not the 27"),
        (_face_without_mesh, "no node Face with a mesh"),
        (_no_face_channel, "0 channels for the face weights"),
        (_short_weights, "does not fit the frames"),
        (_bad_rotation, "rotation that is not valid"),
        (_start_away_from_rest, "does not start in the rest pose"),
        (lambda g: g["animations"].append(g["animations"][0]), "2 animations"),
        (lambda g: g["animations"].clear(), "0 animations"),
        (lambda g: g["meshes"].append({"primitives": []}), "real geometry"),
        (lambda g: g.update(images=[{}]), "textures"),
        (lambda g: g["asset"].pop("copyright"), "no credit line"),
        (lambda g: g["bufferViews"][1].update(byteStride=12), "cannot be read"),
        (lambda g: g.pop("accessors"), "cannot be read"),
    ],
)
def test_what_is_wrong_in_the_file(change: Change, problem: str) -> None:
    assert any(problem in found for found in check_clip(make_clip(change)))


def test_the_same_rotation_with_the_other_sign_is_the_rest_pose() -> None:
    def negate(gltf: dict[str, Any]) -> None:
        hand = gltf["animations"][0]["channels"][0]["target"]["node"]
        gltf["nodes"][hand]["rotation"] = [0, 0, 0, -1]

    assert check_clip(make_clip(negate)) == []


def test_the_skeleton_must_be_the_one_of_the_avatar() -> None:
    def move_and_hang(gltf: dict[str, Any]) -> None:
        gltf["nodes"][3]["translation"] = [0, 0.2, 0]
        gltf["nodes"][0]["children"].remove(4)
        gltf["nodes"][5]["children"] = [4]

    problems = check_clip(make_clip(move_and_hang), read_glb(make_clip()))
    assert len(problems) == 2
    assert "in another place" in problems[0]
    assert "on hips in the avatar" in problems[1]


@pytest.mark.parametrize(
    "data",
    [b"", b"not a glb file at all, only text", make_clip()[:-4], b"glTF" + make_clip()[4:12]],
)
def test_a_broken_file_is_a_problem_and_not_a_crash(data: bytes) -> None:
    (found,) = check_clip(data)
    assert "cannot be read" in found


def test_a_file_without_json_is_a_problem() -> None:
    data = struct.pack("<III", 0x46546C67, 2, 20) + struct.pack("<II", 0, 0x004E4942)
    assert "no JSON" in check_clip(data)[0]


def _run(monkeypatch: pytest.MonkeyPatch, *args: object) -> int:
    spec = importlib.util.spec_from_file_location("check_avatar_clips_script", SCRIPT)
    assert spec is not None
    assert spec.loader is not None
    script = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(script)
    monkeypatch.setattr(sys, "argv", [str(SCRIPT), *map(str, args)])
    code = script.main()
    assert isinstance(code, int)
    return code


def test_the_script_checks_each_file(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    good, short, name = (tmp_path / n for n in ("thank-you.glb", "hello.glb", "Thank You.glb"))
    good.write_bytes(make_clip())
    short.write_bytes(make_clip(frames=13))
    name.write_bytes(make_clip())

    assert _run(monkeypatch, good, "--avatar", good) == 0
    assert "1 of 1 clips follow the spec" in capsys.readouterr().out

    assert _run(monkeypatch, good, short, name, tmp_path / "missing.glb") == 1
    out = capsys.readouterr().out
    assert "ok   thank-you.glb" in out
    assert "FAIL hello.glb" in out
    assert "the name is not <slug>.glb" in out
    assert "1 of 4 clips follow the spec" in out


def test_the_script_stops_when_the_avatar_cannot_be_read(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    clip = tmp_path / "hello.glb"
    clip.write_bytes(make_clip())
    with pytest.raises(SystemExit) as stop:
        _run(monkeypatch, clip, "--avatar", tmp_path / "missing.glb")
    assert stop.value.code == 2
