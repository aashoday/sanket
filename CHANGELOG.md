# Changelog

Notable changes to Sanket are listed here. Versions follow
[Semantic Versioning](https://semver.org).

## [0.3.0] - 2026-12-13

Four models compared on the full INCLUDE dataset (262 signs, 4,257 videos). The Transformer
won on validation and is the released model: test top-1 0.922 ± 0.007 over 3 seeds
(816 videos). The results are not signer independent. See `docs/model-card.md`.

### Added

- Full INCLUDE manifest and its documentation (`src/sanket/include.csv`, `docs/include.md`)
- `--manifest` option for `scripts/extract_include50.py` and `scripts/evaluate_include50.py`
- Shared landmarks for the full dataset, with a checksum (`docs/landmarks.md`)
- Transformer, TCN and ST-GCN style models, and the skeleton edge list
- Model registry and the `--model` option (`sanket.registry`)
- Multi-seed experiment runner (`scripts/run_experiment.py`, `--device cpu|mps|cuda`)
- Model comparison table and fixed selection rule (`scripts/compare_models.py`)
- Result summaries for the four models and the one-time test evaluation
  (`docs/results/v0.3.0/`)
- Guide to add and run a model (`docs/experiments.md`)
- Code of conduct, `CITATION.cff` and a new README
- Stricter checks: mypy, warnings as errors, random test order, a coverage floor, macOS and
  Windows runners, a package check, workflow lint, a PR title check, and one required gate
  job (`ci-ok`)

### Changed

- **License:** from Apache-2.0 to AGPL-3.0-only. It applies to v0.3.0 and later. v0.2.0 and
  earlier stay under Apache-2.0. The INCLUDE data stay under CC BY 4.0.
- The model card describes the v0.3.0 Transformer. The v0.2.0 card is in the Git history.
- For 424 videos that are in INCLUDE-50, the full manifest uses the split of the full
  dataset. Do not compare v0.2.0 and v0.3.0 results.

### Release file

The released checkpoint `transformer-seed2.pt` is attached to the GitHub release. SHA-256:
`0c5f2980090664b53cd2ac413b3223b12ea03d9c16c59cdbf8f0fa61f969ea5d`. It was trained on
[INCLUDE](https://zenodo.org/records/4010759) (CC BY 4.0).

## [0.2.0] - 2026-12-08

First trained baseline: it recognizes 50 isolated Indian Sign Language signs from pose
landmarks (INCLUDE-50). Test top-1 is 0.885 on 191 videos. The results are not signer
independent. See `docs/model-card.md`.

### Added

- INCLUDE-50 manifest, class list and dataset documentation
- Landmark extraction with MediaPipe (optional `extract` extra)
- Landmark normalization by shoulder width
- Visual check for extracted landmarks
- Dataset loader and training script (`scripts/train_include50.py`)
- Classification metrics: top-1, top-5, macro-F1 and per-class accuracy
- Evaluation script that writes a JSON results file (`scripts/evaluate_include50.py`)
- Model card with results and limits

### Changed

- **Breaking:** `SignGRU.forward` now takes the detection mask: `model(landmarks, mask, lengths)`

## [0.1.0] - 2026-12-05

First release: a runnable skeleton on synthetic data. The model is untrained and cannot
recognize signs.

### Added

- Pose landmark sample format with validation
- Batch collation for sequences of different lengths
- Baseline GRU classifier
- Random seeding and typed configuration
- Synthetic test fixtures and an end-to-end test
- Project tooling: uv, Ruff, pytest, pre-commit, CI, dependency audit and contribution docs
