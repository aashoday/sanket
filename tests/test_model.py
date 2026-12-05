import numpy as np
import pytest
import torch
from helpers import assert_finite_array

from sanket.batching import collate
from sanket.landmarks import LandmarkSample
from sanket.model import SignGRU

CLASSES = [f"sign_{i}" for i in range(4)]
NUM_CLASSES = len(CLASSES)


@pytest.fixture
def model() -> SignGRU:
    torch.manual_seed(0)
    return SignGRU(num_classes=NUM_CLASSES, hidden_size=16).eval()


def _tensors(samples: list[LandmarkSample]) -> tuple[torch.Tensor, torch.Tensor]:
    batch = collate(samples, CLASSES)
    return torch.from_numpy(batch.landmarks), torch.from_numpy(batch.lengths)


def test_output_shape_and_finite(model: SignGRU, batch: list[LandmarkSample]) -> None:
    landmarks, lengths = _tensors(batch)

    with torch.no_grad():
        scores = model(landmarks, lengths)

    assert_finite_array(scores, (len(batch), NUM_CLASSES), np.float32)


def test_padding_does_not_change_output(model: SignGRU, batch: list[LandmarkSample]) -> None:
    landmarks, lengths = _tensors(batch)

    with torch.no_grad():
        together = model(landmarks, lengths)
        for index, sample in enumerate(batch):
            alone = model(*_tensors([sample]))
            torch.testing.assert_close(together[index], alone[0])
