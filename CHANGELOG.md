# Changelog

Notable changes to Sanket are listed here. Versions follow
[Semantic Versioning](https://semver.org).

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
