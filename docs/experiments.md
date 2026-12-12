# Add and run a model

This page shows how to add a model to Sanket, run it with the shared protocol and send the
result. Follow it exactly. A run that uses other settings cannot be compared with the others.

## Before you start

You need the landmarks in `data/include50` (the default for `--data`). INCLUDE-50 runs need the
INCLUDE-50 landmarks. v0.3.0 runs with `--manifest src/sanket/include.csv` need the full
landmarks, because the full manifest lists videos outside INCLUDE-50. See
[landmarks.md](landmarks.md) and [include50.md](include50.md). The `data/` folder is never
committed.

## The model contract

A model is a `torch.nn.Module` with this interface:

| | |
|---|---|
| Constructor | `Model(num_classes, hidden_size)` |
| `landmarks` | `float32`, shape `(B, F, 75, 3)` |
| `mask` | `bool`, shape `(B, F, 75)`: `True` where a landmark was detected |
| `lengths` | `int64`, shape `(B,)`: number of real frames of each sample |
| Output | `float32` scores, shape `(B, num_classes)` |

Call it as `model(landmarks, mask, lengths)`.

**Devices.** The runner can use `--device mps` or `--device cuda`. It moves `landmarks` and `mask` to that device
and keeps `lengths` on the CPU. If your model combines `lengths` with a tensor on the device
(for example to build a padding mask), move it first with `lengths.to(landmarks.device)`
inside `forward`. If you pass `lengths` to `pack_padded_sequence`, it must stay on the CPU.
The tests run on the CPU, so they do not catch this.

**The padding rule.** Shorter videos in a batch are padded with extra frames. `lengths` tells
you which frames are real. `mask` is a different thing: it tells you which landmarks were
missed inside a real frame. Do not mix them up. The padding must not change the output: the
scores of a video must be the same with or without padded frames. Respect `lengths` inside
the model, not only at the end.

`hidden_size` is the shared size setting. If your model needs a rule for it (for example,
it must be divisible by 4), check it in the constructor and raise a `ValueError` that
contains the bad value.

## Register a model

1. Put the class in `src/sanket/model_<name>.py`.
2. Add it to `MODELS` in `src/sanket/registry.py`:

   ```python
   from sanket.model_<name> import MyModel

   MODELS: dict[str, Callable[[int, int], nn.Module]] = {
       "gru": SignGRU,
       "<name>": MyModel,
   }
   ```

3. Add a test with small synthetic data that checks the output shape, that padding does not
   change the scores, and that the model runs on the CPU. Report the parameter count in
   your pull request.

Use only this registry. `Config.model` stores the name, and checkpoints depend on it.

## Run an experiment

Set `NAME` to the name you added to `MODELS`, for example `gru`, and run:

```bash
NAME=gru
uv run python scripts/run_experiment.py --model "$NAME" --manifest src/sanket/include.csv --output "docs/results/v0.3.0/$NAME-summary.json"
```

The defaults are the shared protocol (`ExperimentProtocol` in `src/sanket/experiment.py`):
seeds `0 1 2`, and the epochs, batch size and hidden size set there. Do not change them for a
comparison run. `compare_models.py` refuses a summary with fewer than 3 seeds.

For v0.3.0, pass `--manifest src/sanket/include.csv` (the full INCLUDE dataset). Summaries
made with different manifests are refused by `compare_models.py`.

The learning rate has two allowed values, `1e-3` (the default) and `3e-4`. Run your model
with one of them, using `--learning-rate`, and write the value in your pull request.
`compare_models.py` ignores the learning rate, because each model can need its own.

Other options: `--manifest`, `--data`, `--device {cpu,mps,cuda}`. Run with `--help` to see all of
them.

Each seed trains one model and prints its best epoch and validation scores. The score of a
seed is the one of its best-validation checkpoint, not of the last epoch.

## Where the files go

| File | Location |
|---|---|
| Checkpoint | `<data>/checkpoints/<name>/seed<N>.pt` (never committed) |
| Summary | the path given by `--output` |

`<data>` is the `--data` option, `data/include50` by default. Without `--output`, the summary
goes to `<data>/results/<name>_experiment.json`. That folder is ignored by Git when it is
under `data/`, and `compare_models.py` does not read that name. Always pass
`--output docs/results/v0.3.0/<name>-summary.json`. The folder `v0.3.0` holds the
summaries of one version. Do not mix versions in one folder, because they use different
manifests.

The summary has the model name, parameter count, protocol, manifest SHA-256, per-seed results,
and the mean and sample standard deviation (`ddof=1`) of top-1, top-5, macro-F1 and
seconds per epoch.

## Send the result

1. Open an issue, then a branch `enh/<issue>-<short-name>`.
2. Commit the code, the test and `docs/results/v0.3.0/<name>-summary.json` (run with `--output`
   as shown above). Do not commit checkpoints or any file from `data/`.
3. Run `uv run pytest -q` and `uv run pre-commit run --all-files`.
4. Open a pull request with the title `[ENH] Add the <name> model` and `Closes #N`.

To compare the summaries of several models:

```bash
uv run python scripts/compare_models.py docs/results/v0.3.0
```

It refuses to compare fewer than 3 seeds, different protocols (the learning rate may
differ) or different manifest checksums.

## The test split

A comparison run loads only the `train` and `val` videos. `run_experiment.py` never opens a
test video, and the test split must not be used to pick a model. It does read the labels of
all manifest rows, including test rows, to build the class list. The class list therefore
comes from the whole manifest.
The test split is kept for the final evaluation of the
chosen model.
