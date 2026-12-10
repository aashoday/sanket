import numpy as np
import pytest
import torch
from helpers import assert_finite_array

from sanket.batching import collate
from sanket.landmarks import NUM_LANDMARKS, LandmarkSample
from sanket.model_stgcn import SignSTGCN, normalized_adjacency

CLASSES = [f"sign_{i}" for i in range(4)]
NUM_CLASSES = len(CLASSES)


@pytest.fixture
def model() -> SignSTGCN:
    torch.manual_seed(0)
    return SignSTGCN(num_classes=NUM_CLASSES, hidden_size=16).eval()


def _tensors(samples: list[LandmarkSample]) -> tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
    batch = collate(samples, CLASSES)
    return (
        torch.from_numpy(batch.landmarks),
        torch.from_numpy(batch.mask),
        torch.from_numpy(batch.lengths),
    )


def test_output_shape_and_finite(model: SignSTGCN, batch: list[LandmarkSample]) -> None:
    landmarks, mask, lengths = _tensors(batch)

    with torch.no_grad():
        scores = model(landmarks, mask, lengths)

    assert_finite_array(scores, (len(batch), NUM_CLASSES), np.float32)


def test_padding_does_not_change_output(model: SignSTGCN, batch: list[LandmarkSample]) -> None:
    landmarks, mask, lengths = _tensors(batch)

    with torch.no_grad():
        together = model(landmarks, mask, lengths)
        for index, sample in enumerate(batch):
            alone = model(*_tensors([sample]))
            torch.testing.assert_close(together[index], alone[0])


def test_mask_changes_output(model: SignSTGCN, batch: list[LandmarkSample]) -> None:
    landmarks, mask, lengths = _tensors(batch)

    with torch.no_grad():
        with_mask = model(landmarks, mask, lengths)
        without_mask = model(landmarks, torch.zeros_like(mask), lengths)

    assert not torch.equal(with_mask, without_mask)


def test_normalized_adjacency() -> None:
    adjacency = normalized_adjacency()

    assert adjacency.shape == (NUM_LANDMARKS, NUM_LANDMARKS)
    torch.testing.assert_close(adjacency, adjacency.T)
    # Self-loops keep every diagonal entry above zero.
    assert (adjacency.diagonal() > 0).all()
