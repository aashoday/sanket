# The Transformer in ONNX

The browser cannot run PyTorch, so the released Transformer (v0.3.0, seed 2) is
exported to [ONNX](https://onnx.ai) with `scripts/export_onnx.py`. The ONNX file is
not in the repository: it is made from the checkpoint with one command.

## Make the file

Install the optional ONNX packages (they are installed by default with `uv sync`;
`uv sync --no-group onnx` leaves them out), then run:

    uv run python scripts/export_onnx.py \
      --checkpoint data/include50/checkpoints/transformer-colab/seed2.pt \
      --output data/include50/onnx/transformer-seed2.onnx \
      --manifest src/sanket/include.csv --compare 50 --golden web/lib/fixtures/onnx-golden.json

| | |
|---|---|
| Checkpoint SHA-256 | `0c5f2980090664b53cd2ac413b3223b12ea03d9c16c59cdbf8f0fa61f969ea5d` |
| ONNX file | `transformer-seed2.onnx`, one file, 2,079,453 bytes |
| ONNX SHA-256 | `ba7d44b12f032210bf1f1f3ef5d07665350428f2d43aa08208c46cdd866a4e2b` |
| Opset | 18 (made with torch 2.15.0, the dynamo exporter) |

The SHA-256 of the ONNX file can change with another version of torch or onnx.
The check below is what must hold.

## Inputs and output

The same as for the PyTorch model. `batch` and `frames` can be any size.

| Name | Type | Shape | Meaning |
|---|---|---|---|
| `landmarks` | float32 | `(batch, frames, 75, 3)` | x, y, z of the 75 landmarks; 0 where missing |
| `mask` | bool | `(batch, frames, 75)` | true where a landmark was found |
| `lengths` | int64 | `(batch,)` | the real number of frames of each video |
| `scores` (output) | float32 | `(batch, 262)` | one score (logit) per sign; the largest is the prediction |

The order of the 262 signs is the `classes` list in
[`onnx-golden.json`](../../web/lib/fixtures/onnx-golden.json).

## Check: ONNX gives the same scores as PyTorch

The first 50 videos of the **validation** split were scored by PyTorch and by
ONNX Runtime (CPU). The test split was not used.

| | Result | Needed |
|---|---|---|
| Largest difference of a score | 1.53e-05 | 1e-04 or less |
| Same top-1 sign | 50 of 50 (100%) | 100% |

## Golden vectors for the web code

[`web/lib/fixtures/onnx-golden.json`](../../web/lib/fixtures/onnx-golden.json)
(162,679 bytes) holds 5 validation videos, cut to their first 12 frames, with
coordinates rounded to 6 decimals. For each video it gives the
inputs (`landmarks`, `mask` as 0/1, `frames`), the expected `scores` from PyTorch
and the `top1` sign. The web code can run the ONNX file on these inputs and check
that its scores are within 1e-4 of `scores`.
