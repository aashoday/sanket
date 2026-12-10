# Changelog

Notable changes to Sanket are listed here. Versions follow
[Semantic Versioning](https://semver.org).

## [Unreleased]

### Changed

- The license changes from Apache-2.0 to AGPL-3.0-only. It applies to v0.3.0 and later.
  v0.2.0 and earlier stay under Apache-2.0.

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
