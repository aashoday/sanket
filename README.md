<p align="center">
  <img src="assets/brand/github/readme-banner.svg" alt="Sanket: Indian Sign Language recognition, first for people who learn ISL" width="100%">
</p>

<p align="center">
  <a href="https://github.com/aashoday/sanket/actions/workflows/ci.yml"><img src="https://github.com/aashoday/sanket/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://github.com/aashoday/sanket/releases/latest"><img src="https://img.shields.io/github/v/release/aashoday/sanket?sort=semver" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/aashoday/sanket" alt="License: AGPL-3.0"></a>
  <img src="https://img.shields.io/badge/Open%20Source-yes-brightgreen" alt="Open Source">
  <img src="https://img.shields.io/badge/Python-3.11%20%7C%203.12%20%7C%203.13-blue" alt="Python 3.11, 3.12 and 3.13">
  <a href="https://github.com/aashoday/sanket/discussions"><img src="https://img.shields.io/github/discussions/aashoday/sanket" alt="Discussions"></a>
</p>

**Sanket** is an open source project for Indian Sign Language (ISL) recognition. The goal is
a recognition tool that is useful first for people who learn ISL, built in the open and
checked by fluent ISL signers.

> **Early stage:** `v0.3.0` is a research model. It recognizes 262 isolated signs from the
> INCLUDE dataset (test top-1 0.922). It is not a translator, and the results are not
> signer independent. See the [model card](docs/model-card.md).

## How it works

```mermaid
flowchart LR
    A[Video] --> B[MediaPipe Holistic landmarks]
    B --> C[Normalization]
    C --> D[Sequence model]
    D --> E[Sign class]
```

1. MediaPipe Holistic finds 75 body points in each frame: 33 pose points and 21 points for
   each hand.
2. The landmarks are centered and scaled by the signer's shoulders.
3. A sequence model reads all frames of one video and scores each of the 262 signs.

## Results

`v0.3.0`, full INCLUDE (262 signs). Four models were compared on the validation split with
3 seeds each. The Transformer won.

| Model | Parameters | Val top-1 |
|---|---:|---|
| `SignTransformer` | 468,870 | **0.929 ± 0.018** |
| `SignGRU` | 198,918 | 0.889 ± 0.016 |
| `SignTCN` | 296,966 | 0.870 ± 0.018 |
| `SignSTGCN` | 346,118 | 0.760 ± 0.024 |

The test split was used one time, for the Transformer only (816 videos, 3 seeds):

| Top-1 | Top-5 | Macro-F1 |
|---|---|---|
| 0.922 ± 0.007 | 0.984 ± 0.001 | 0.927 ± 0.007 |

The released checkpoint (seed 2) has test top-1 0.930.

**Not signer independent.** The metadata has no signer column, so the same signer can be in
the train, val and test splits. Expect lower accuracy for a new signer, camera or room. Quote
the test numbers. See the [model card](docs/model-card.md) for the weakest classes and all
limits.

## Intended use and limits

- **Use it** as a baseline for ISL recognition research and as the first step towards a
  practice tool for people who learn ISL.
- **Do not use it** to translate for Deaf people, or in a hospital, a police station or a
  court. A wrong word can cause harm. No fluent ISL signer has reviewed the model yet.
- It recognizes **isolated signs** only (one word per video), from a fixed list of 262 words.
  It cannot read a sentence and has no "not sure" answer.

## Data and attribution

The data come from [INCLUDE](https://zenodo.org/records/4010759) (AI4Bharat and IIT Madras),
licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). From v0.3.0,
Sanket uses the full dataset (262 signs). Version v0.2.0 used the 50-sign subset INCLUDE-50.
See [docs/include.md](docs/include.md) and [docs/include50.md](docs/include50.md). Please
cite:

> Sridhar, Ganesan, Kumar and Khapra. INCLUDE: A Large Scale Dataset for Indian Sign
> Language Recognition. ACM Multimedia 2020. https://doi.org/10.1145/3394171.3413528

## Help wanted

Sanket needs people who know ISL. If you are one of these, please
[start a discussion](https://github.com/aashoday/sanket/discussions):

- **Fluent ISL signers:** to check our signs, labels and results.
- **Deaf schools and associations:** to tell us what a learning tool should do, and to help
  us test it.
- **Interpreters:** to tell us where the model is wrong or unsafe.

Developers can help too. See [Contributing](#contributing).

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

This needs the INCLUDE landmarks. See [docs/landmarks.md](docs/landmarks.md) to get them and
[docs/model-card.md](docs/model-card.md) for the full steps and results.

```bash
uv run python scripts/run_experiment.py --model transformer --manifest src/sanket/include.csv --learning-rate 0.0003
uv run python scripts/compare_models.py docs/results/v0.3.0
```

The INCLUDE-50 scripts of v0.2.0 still work (`scripts/train_include50.py`,
`scripts/evaluate_include50.py`).

To add and compare your own model, see [docs/experiments.md](docs/experiments.md).

## What works today

- **Landmark format:** pose and hand landmarks with validation (`sanket.landmarks`)
- **Data:** INCLUDE-50 manifest, landmark extraction and normalization
  (`sanket.include50`, `sanket.extraction`, `sanket.normalization`), and the full INCLUDE
  manifest ([docs/include.md](docs/include.md))
- **Models:** GRU, Transformer, TCN and ST-GCN style classifiers that use the detection mask
  (`sanket.model`, `sanket.model_transformer`, `sanket.model_tcn`, `sanket.model_stgcn`)
- **Training and evaluation:** dataset loader, training loop, metrics and an evaluation script
  (`sanket.dataset`, `sanket.training`, `sanket.metrics`, `sanket.evaluation`)
- **Model comparison:** a fixed protocol to run and compare models over several seeds
  (`sanket.experiment`, `sanket.comparison`, `sanket.registry`)
- **Repeatable runs:** seeding and a typed configuration (`sanket.seeding`, `sanket.config`)

## Project structure

```text
sanket/
├── assets/      # README banner
├── docs/        # Model card, dataset and how-to documents
├── scripts/     # Command line tools for data, training and evaluation
├── src/sanket/  # The Python package
└── tests/       # Automated tests (CPU only, synthetic data)
```

## Roadmap

The current work is **isolated** signs (one word at a time). Continuous recognition comes
later.

| Version | Plan | Status |
|---|---|---|
| `v0.1.0` | Runnable skeleton on synthetic data | Done |
| `v0.2.0` | INCLUDE-50 baseline | Done |
| `v0.3.0` | Compare models on the full INCLUDE dataset; AGPL-3.0 | Planned |
| `v0.4.0` | Website for ISL learners | Planned |
| `v0.5.0` | Test with new signers | Proposed |
| `v1.0.0` | Public practice tool, reviewed by fluent ISL signers | Proposed |

Planned and proposed versions may change.

## Documentation

[Model card](docs/model-card.md) · [INCLUDE-50 dataset](docs/include50.md) ·
[Full INCLUDE dataset](docs/include.md) · [Add and run a model](docs/experiments.md) ·
[Shared landmarks](docs/landmarks.md) · [Landmark check](docs/landmark-check.md) ·
[Contributing](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md) ·
[Security](SECURITY.md) · [Changelog](CHANGELOG.md) ·
[Releases](https://github.com/aashoday/sanket/releases) · [License](LICENSE)

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, checks and the
workflow. Everyone taking part must follow the [Code of Conduct](CODE_OF_CONDUCT.md). For
questions and ideas, open a [discussion](https://github.com/aashoday/sanket/discussions).

## Maintainers

[@aashoday](https://github.com/aashoday), [@harishwargad](https://github.com/harishwargad),
[@SanskarShinde07](https://github.com/SanskarShinde07) and
[@ParthSuryawanshi2728](https://github.com/ParthSuryawanshi2728).

## How to cite

Use the "Cite this repository" button on GitHub, which reads [CITATION.cff](CITATION.cff). If
you use the INCLUDE data, please also cite the INCLUDE paper (see "Data and attribution").

## Security

Please do **not** report vulnerabilities in public issues. See [SECURITY.md](SECURITY.md) for how
to report one privately.

## License

From v0.3.0, Sanket is licensed under the [GNU Affero General Public License v3.0](LICENSE)
(AGPL-3.0-only). Version v0.2.0 and earlier stay under Apache License 2.0.

The INCLUDE dataset, the manifests made from it and the shared landmarks are not covered by
this license. They stay under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The avatars and the sign clips are also under CC BY 4.0. See
[docs/web/avatar-licence.md](docs/web/avatar-licence.md).
