<p align="center">
  <img src="assets/readme-banner.svg" alt="Sanket: Indian Sign Language recognition and translation" width="100%">
</p>

<p align="center">
  <a href="https://github.com/aashoday/sanket/actions/workflows/ci.yml"><img src="https://github.com/aashoday/sanket/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://github.com/aashoday/sanket/releases/latest"><img src="https://img.shields.io/github/v/release/aashoday/sanket?sort=semver" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/aashoday/sanket" alt="License: AGPL-3.0"></a>
  <a href="https://github.com/aashoday/sanket/discussions"><img src="https://img.shields.io/github/discussions/aashoday/sanket" alt="Discussions"></a>
</p>

**Sanket** is an open source project for Indian Sign Language (ISL) recognition and translation.
The goal is to recognize continuous ISL and translate it into Marathi text, and later to support
more languages and spoken output.

> **Early stage:** `v0.2.0` is a research baseline. It recognizes 50 isolated signs from the
> INCLUDE-50 dataset (test top-1 0.885) and is not a translator. The results are not signer
> independent. See the [model card](docs/model-card.md).

## Quick start

You need [uv](https://docs.astral.sh/uv/) and Git.

```bash
git clone https://github.com/aashoday/sanket.git
cd sanket
uv sync
uv run pytest
```

## Usage

This runs random data through the untrained model. The scores have no meaning.

```python
import numpy as np
import torch

from sanket.batching import collate
from sanket.landmarks import LandmarkSample
from sanket.model import SignGRU

classes = ["sign_0", "sign_1"]
rng = np.random.default_rng(0)

samples = [
    LandmarkSample(
        landmarks=rng.random((frames, 75, 3), dtype=np.float32),
        mask=np.ones((frames, 75), dtype=bool),
        label=label,
    )
    for frames, label in zip((8, 12), classes)
]
batch = collate(samples, classes)

model = SignGRU(num_classes=len(classes)).eval()
with torch.no_grad():
    scores = model(
        torch.from_numpy(batch.landmarks),
        torch.from_numpy(batch.mask),
        torch.from_numpy(batch.lengths),
    )

print(scores.shape)  # torch.Size([2, 2])
```
## Train and evaluate

This needs the INCLUDE-50 videos and their extracted landmarks. See
[docs/include50.md](docs/include50.md) for the data and [docs/model-card.md](docs/model-card.md)
for the full steps and results.

```bash
uv run python scripts/train_include50.py
uv run python scripts/evaluate_include50.py --split val
```

## What works today

- **Landmark format:** pose and hand landmarks with validation (`sanket.landmarks`)
- **Data:** INCLUDE-50 manifest, landmark extraction and normalization
  (`sanket.include50`, `sanket.extraction`, `sanket.normalization`)
- **Baseline model:** a GRU classifier that uses the detection mask (`sanket.model`)
- **Training and evaluation:** dataset loader, training loop, metrics and an evaluation script
  (`sanket.dataset`, `sanket.training`, `sanket.metrics`, `sanket.evaluation`)
- **Repeatable runs:** seeding and a typed configuration (`sanket.seeding`, `sanket.config`)

## Roadmap

The first demo narrows the goal to **isolated** signs (one word at a time), using pose landmarks
and the INCLUDE-50 dataset. Continuous recognition comes later.

| Version | Plan |
|---|---|
| `v0.1.0` | Runnable skeleton on synthetic data |
| `v0.2.0` | INCLUDE-50 data, training and evaluation |
| `v0.3.0` | Recorded-video demo with Marathi output |

Later versions are plans and may change.

## Documentation

[Model card](docs/model-card.md) · [Full dataset](docs/include.md) · [Contributing](CONTRIBUTING.md) ·
[Security](SECURITY.md) · [Changelog](CHANGELOG.md) · [Releases](https://github.com/aashoday/sanket/releases) · [License](LICENSE)

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, checks and the
workflow. For questions and ideas, open a
[discussion](https://github.com/aashoday/sanket/discussions).

## Security

Please do **not** report vulnerabilities in public issues. See [SECURITY.md](SECURITY.md) for how
to report one privately.

## License

From v0.3.0, Sanket is licensed under the [GNU Affero General Public License v3.0](LICENSE)
(AGPL-3.0-only). Version v0.2.0 and earlier stay under Apache License 2.0.

The INCLUDE dataset, the manifests made from it and the shared landmarks are not covered by
this license. They stay under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
