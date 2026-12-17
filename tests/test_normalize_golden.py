import importlib.util
import json
import sys
from collections.abc import Callable
from pathlib import Path
from types import ModuleType

import numpy as np
import pytest
from helpers import make_sample

from sanket.extraction import save_sample
from sanket.landmarks import LEFT_SHOULDER, RIGHT_SHOULDER, LandmarkSample
from sanket.normalization import normalization_golden, normalize

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "make_normalize_golden.py"


def _sample(rng: np.random.Generator, frames: int = 10, label: str = "sign_0") -> LandmarkSample:
    """Raw-looking sample: x up to 1.78 (16:9 aspect), some points missing."""
    sample = make_sample(rng, frames=frames, missing=0.3, label=label)
    sample.landmarks[..., 0] *= 1.78
    sample.mask[:, [LEFT_SHOULDER, RIGHT_SHOULDER]] = True
    sample.landmarks[:, LEFT_SHOULDER, :2] = (0.7, 0.5)
    sample.landmarks[:, RIGHT_SHOULDER, :2] = (1.1, 0.52)
    sample.landmarks[~sample.mask] = 0
    return sample


def test_golden_pairs_are_exact_and_cut(rng: np.random.Generator) -> None:
    sample = _sample(rng)

    golden = normalization_golden([sample], max_frames=4)

    assert golden["decimals"] == 6
    vectors = golden["vectors"]
    assert isinstance(vectors, list)
    (vector,) = vectors
    assert vector["frames"] == 4
    raw = np.asarray(vector["landmarks"])
    mask = np.asarray(vector["mask"]).astype(bool)
    assert raw.shape == (4, 75, 3)
    np.testing.assert_array_equal(raw, np.round(raw, 6))
    expected = normalize(LandmarkSample(raw.astype(np.float32), mask, sample.label))
    np.testing.assert_allclose(vector["expected"], expected.landmarks, atol=1e-6)
    np.testing.assert_array_equal(mask, sample.mask[:4])


def test_golden_rejects_zero_frames(rng: np.random.Generator) -> None:
    with pytest.raises(ValueError, match="max_frames"):
        normalization_golden([_sample(rng)], max_frames=0)


def test_golden_fails_when_the_cut_has_no_shoulders(rng: np.random.Generator) -> None:
    sample = _sample(rng)
    sample.mask[:3, LEFT_SHOULDER] = False
    sample.landmarks[:3, LEFT_SHOULDER] = 0

    with pytest.raises(ValueError, match="both shoulders"):
        normalization_golden([sample], max_frames=3)


def _load_script() -> ModuleType:
    spec = importlib.util.spec_from_file_location("make_normalize_golden_script", SCRIPT)
    assert spec is not None
    assert spec.loader is not None
    script = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(script)
    return script


@pytest.fixture
def run_script(
    rng: np.random.Generator, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> Callable[..., tuple[int, Path]]:
    """Run the script on fake videos: 3 train, 4 val (the second has no shoulders), 2 test."""
    data = tmp_path / "data"
    manifest = tmp_path / "manifest.csv"
    rows = ["video_path,label,split"]
    for split, count in (("train", 3), ("val", 4), ("test", 2)):
        for index in range(count):
            label = f"sign_{index}"
            path = f"{split}/{label}.mp4"
            rows.append(f"{path},{label},{split}")
            if split == "test":
                continue  # the script must never read these files
            sample = _sample(rng, label=label)
            if split == "val" and index == 1:
                sample.mask[:, LEFT_SHOULDER] = False
                sample.landmarks[:, LEFT_SHOULDER] = 0
            save_sample(sample, (data / "landmarks" / path).with_suffix(".npz"))
    manifest.write_text("\n".join(rows) + "\n", encoding="utf-8")
    output = tmp_path / "out" / "golden.json"

    def run(*extra: str, max_bytes: int | None = None) -> tuple[int, Path]:
        script = _load_script()
        if max_bytes is not None:
            monkeypatch.setattr(script, "MAX_BYTES", max_bytes)
        argv = ["make_normalize_golden.py", "--data", str(data), "--manifest", str(manifest)]
        monkeypatch.setattr(sys, "argv", [*argv, "--output", str(output), *extra])
        return script.main(), output

    return run


def test_script_writes_val_videos_and_skips_unusable_ones(
    run_script: Callable[..., tuple[int, Path]], capsys: pytest.CaptureFixture[str]
) -> None:
    status, output = run_script("--videos", "3", "--frames", "5")

    assert status == 0
    golden = json.loads(output.read_text(encoding="utf-8"))
    assert [vector["label"] for vector in golden["vectors"]] == ["sign_0", "sign_2", "sign_3"]
    assert {vector["frames"] for vector in golden["vectors"]} == {5}
    assert "skipped val/sign_1.mp4" in capsys.readouterr().out


def test_script_needs_enough_usable_val_videos(
    run_script: Callable[..., tuple[int, Path]],
) -> None:
    status, output = run_script("--videos", "4")

    assert status == 1
    assert not output.exists()


def test_script_refuses_a_file_that_is_too_large(
    run_script: Callable[..., tuple[int, Path]],
) -> None:
    status, output = run_script("--videos", "1", max_bytes=100)

    assert status == 1
    assert not output.exists()


@pytest.mark.parametrize("extra", [("--videos", "0"), ("--frames", "0")])
def test_script_rejects_counts_below_one(
    run_script: Callable[..., tuple[int, Path]], extra: tuple[str, ...]
) -> None:
    with pytest.raises(SystemExit):
        run_script(*extra)
