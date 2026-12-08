"""GRU classifier over padded batches of landmark sequences."""

import torch
from torch import nn
from torch.nn.utils.rnn import pack_padded_sequence

from sanket.landmarks import NUM_COORDS, NUM_LANDMARKS


class SignGRU(nn.Module):
    """GRU that returns one score per class for each padded sequence."""

    def __init__(self, num_classes: int, hidden_size: int = 128) -> None:
        super().__init__()
        # Each frame has the coordinates of every point plus one detection flag per point.
        self.gru = nn.GRU(NUM_LANDMARKS * NUM_COORDS + NUM_LANDMARKS, hidden_size, batch_first=True)
        self.head = nn.Linear(hidden_size, num_classes)

    def forward(
        self, landmarks: torch.Tensor, mask: torch.Tensor, lengths: torch.Tensor
    ) -> torch.Tensor:
        """Score each padded sequence.

        Parameters
        ----------
        landmarks : torch.Tensor
            ``float32`` tensor of shape ``(batch, max_frames, 75, 3)``, zero-padded
            after each sequence's last frame. This is ``Batch.landmarks``.
        mask : torch.Tensor
            ``bool`` tensor of shape ``(batch, max_frames, 75)``. It is true where
            the detector found the point. This is ``Batch.mask``.
        lengths : torch.Tensor
            ``int64`` tensor of shape ``(batch,)`` with the number of real frames
            of each sequence, each between 1 and ``max_frames``. It may be on any
            device. This is ``Batch.lengths``.

        Returns
        -------
        torch.Tensor
            ``float32`` tensor of shape ``(batch, num_classes)`` with one raw score
            per class. Padding does not change a sequence's scores.
        """
        features = torch.cat([landmarks.flatten(start_dim=2), mask.to(landmarks.dtype)], dim=2)
        packed = pack_padded_sequence(
            features, lengths.cpu(), batch_first=True, enforce_sorted=False
        )
        _, hidden = self.gru(packed)
        return self.head(hidden[-1])
