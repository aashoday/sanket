"""Export a model to ONNX and check that ONNX Runtime gives the same scores.

The browser runs ONNX, not PyTorch. The packages ``onnx``, ``onnxruntime`` and
``onnxscript`` are in the optional ``onnx`` dependency group, so they are imported
inside the functions that need them.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
import torch
from torch import nn

from sanket.batching import collate
from sanket.landmarks import NUM_COORDS, NUM_LANDMARKS, LandmarkSample

INPUT_NAMES = ("landmarks", "mask", "lengths")
OUTPUT_NAME = "scores"
DEFAULT_OPSET = 18


def export_onnx(model: nn.Module, path: Path, opset: int = DEFAULT_OPSET) -> None:
    """Write ``model`` as one ONNX file with a dynamic batch size and frame count.

    The inputs are the same as for the PyTorch model: ``landmarks`` (float32,
    ``(batch, frames, 75, 3)``), ``mask`` (bool, ``(batch, frames, 75)``) and
    ``lengths`` (int64, ``(batch,)``). The output ``scores`` has the shape
    ``(batch, num_classes)``.
    """
    import onnx

    model = model.cpu().eval()
    example = (
        torch.zeros(2, 3, NUM_LANDMARKS, NUM_COORDS),
        torch.zeros(2, 3, NUM_LANDMARKS, dtype=torch.bool),
        torch.tensor([3, 2]),
    )
    dynamic = torch.export.Dim.DYNAMIC
    program = torch.onnx.export(
        model,
        example,
        input_names=list(INPUT_NAMES),
        output_names=[OUTPUT_NAME],
        dynamic_shapes=({0: dynamic, 1: dynamic}, {0: dynamic, 1: dynamic}, {0: dynamic}),
        opset_version=opset,
        dynamo=True,
        verbose=False,
    )
    if program is None:  # pragma: no cover - the dynamo exporter always returns one
        raise RuntimeError("torch.onnx.export returned no program")
    path.parent.mkdir(parents=True, exist_ok=True)
    program.save(str(path), external_data=False)

    # Give the dynamic axes readable names for the web code.
    proto = onnx.load(str(path))
    dims = proto.graph.input[0].type.tensor_type.shape.dim
    names = {dims[0].dim_param: "batch", dims[1].dim_param: "frames"}
    for value in [*proto.graph.input, *proto.graph.output, *proto.graph.value_info]:
        for dim in value.type.tensor_type.shape.dim:
            if dim.dim_param in names:
                dim.dim_param = names[dim.dim_param]
    onnx.checker.check_model(proto)
    onnx.save(proto, str(path))


def onnx_session(path: Path) -> Any:
    """Open an ONNX Runtime session on the CPU."""
    import onnxruntime

    return onnxruntime.InferenceSession(str(path), providers=["CPUExecutionProvider"])


def _inputs(samples: Sequence[LandmarkSample], classes: Sequence[str]) -> dict[str, np.ndarray]:
    batch = collate(samples, classes)
    return {"landmarks": batch.landmarks, "mask": batch.mask, "lengths": batch.lengths}


def torch_scores(model: nn.Module, inputs: dict[str, np.ndarray]) -> np.ndarray:
    """Scores of the PyTorch model on the CPU, shape ``(batch, num_classes)``."""
    model = model.cpu().eval()
    with torch.no_grad():
        scores = model(*(torch.from_numpy(inputs[name]) for name in INPUT_NAMES))
    return np.asarray(scores.numpy(), dtype=np.float32)


def onnx_scores(session: Any, inputs: dict[str, np.ndarray]) -> np.ndarray:
    """Scores of the ONNX model, shape ``(batch, num_classes)``."""
    return np.asarray(session.run([OUTPUT_NAME], inputs)[0], dtype=np.float32)


@dataclass(frozen=True)
class Comparison:
    """How closely the ONNX scores match the PyTorch scores."""

    videos: int
    max_abs_diff: float
    top1_agreement: float


def compare(
    model: nn.Module, session: Any, samples: Sequence[LandmarkSample], classes: Sequence[str]
) -> Comparison:
    """Score every sample alone with both runtimes and compare the scores."""
    if not samples:
        raise ValueError("samples must not be empty")
    diffs = []
    agree = 0
    for sample in samples:
        inputs = _inputs([sample], classes)
        expected = torch_scores(model, inputs)
        actual = onnx_scores(session, inputs)
        if not (np.isfinite(expected).all() and np.isfinite(actual).all()):
            raise ValueError("scores must be finite")
        diffs.append(float(np.abs(actual - expected).max()))
        agree += int(actual.argmax() == expected.argmax())
    return Comparison(len(samples), max(diffs), agree / len(samples))


def golden_vectors(
    model: nn.Module,
    samples: Sequence[LandmarkSample],
    classes: Sequence[str],
    max_frames: int,
) -> dict[str, object]:
    """Inputs and expected PyTorch scores, for tests of the web code.

    Each sample is cut to its first ``max_frames`` frames and its coordinates are
    rounded to 6 decimals, to keep the file small. The expected scores are those of
    exactly this input, so the pair stays exact.
    """
    vectors = []
    for sample in samples:
        rounded = np.round(sample.landmarks[:max_frames].astype(np.float64), 6)
        cut = LandmarkSample(rounded.astype(np.float32), sample.mask[:max_frames], sample.label)
        inputs = _inputs([cut], classes)
        scores = torch_scores(model, inputs)[0]
        vectors.append(
            {
                "label": cut.label,
                "frames": len(cut.landmarks),
                "landmarks": rounded.tolist(),
                "mask": inputs["mask"][0].astype(np.int8).tolist(),
                "scores": scores.round(6).tolist(),
                "top1": classes[int(scores.argmax())],
            }
        )
    return {
        "inputs": list(INPUT_NAMES),
        "output": OUTPUT_NAME,
        "classes": list(classes),
        "vectors": vectors,
    }
