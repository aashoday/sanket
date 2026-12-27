# The Transformer in ONNX

The browser cannot run PyTorch, so the Transformer is exported to
[ONNX](https://onnx.ai) with `scripts/export_onnx.py`. Since #169 this is the model
trained with frame-rate augmentation, seed 2 (validation top-1 0.959), which still works
at about 5 frames per second; the v0.3.0 model does not (see `frame-rate.md`). The ONNX
file and the checkpoint are not in the repository: the file is made from the checkpoint
with one command.

## Make the file

The trial at learning rate 1e-3 saves to the same folder name
(`transformer-frame-step6`), so check first that the checkpoint is the chosen 3e-4 one.
The SHA-256 must be the one in the table below:

    shasum -a 256 data/include50/checkpoints/transformer-frame-step6/seed2.pt

Install the optional ONNX packages (they are installed by default with `uv sync`;
`uv sync --no-group onnx` leaves them out), then run:

    uv run python scripts/export_onnx.py \
      --checkpoint data/include50/checkpoints/transformer-frame-step6/seed2.pt \
      --output data/include50/onnx/transformer-frame-step6-seed2.onnx \
      --manifest src/sanket/include.csv --compare 50 --golden web/lib/fixtures/onnx-golden.json

| | |
|---|---|
| Checkpoint SHA-256 | `2109ffc69c0c33a18360d094ebd3b03686a907d24f3f0d58040879c6ba2648e7` |
| ONNX file | `transformer-frame-step6-seed2.onnx`, one file, 2,081,721 bytes |
| ONNX SHA-256 | `628ee102fd015a469dd3a2ec8173a13375f9ee05f441dbbbe19c40c3df46d9e8` |
| Opset | 18 (made with torch 2.15.0, the dynamo exporter) |

The SHA-256 of the ONNX file can change with another version of torch or onnx.
The check below is what must hold. The site uses the file with the SHA-256 of the table, from the
GitHub release `web-files-1` (`deploy.md`, section 9).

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
| Largest difference of a score | 1.34e-05 | 1e-04 or less |
| Same top-1 sign | 50 of 50 (100%) | 100% |

## Golden vectors for the web code

[`web/lib/fixtures/onnx-golden.json`](../../web/lib/fixtures/onnx-golden.json)
(162,615 bytes) holds 5 validation videos, cut to their first 12 frames, with
coordinates rounded to 6 decimals. For each video it gives the
inputs (`landmarks`, `mask` as 0/1, `frames`), the expected `scores` from PyTorch
and the `top1` sign. The web code can run the ONNX file on these inputs and check
that its scores are within 1e-4 of `scores`.
