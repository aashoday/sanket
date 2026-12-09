"""Transformer encoder classifier over padded batches of landmark sequences."""

import math

import torch
from torch import nn

from sanket.landmarks import NUM_COORDS, NUM_LANDMARKS

NUM_LAYERS = 2
NUM_HEADS = 4
FEEDFORWARD_FACTOR = 4  # width of each layer's feed-forward part, times hidden_size
DROPOUT = 0.1


def position_encoding(frames: int, size: int, device: torch.device | None = None) -> torch.Tensor:
    """Return the sinusoidal position encoding of shape ``(frames, size)``.

    It is computed for each call, so there is no limit on the number of frames.
    ``size`` must be even.
    """
    position = torch.arange(frames, dtype=torch.float32, device=device).unsqueeze(1)
    step = torch.arange(0, size, 2, dtype=torch.float32, device=device)
    angle = position * torch.exp(step * (-math.log(10000.0) / size))
    encoding = torch.empty(frames, size, device=device)
    encoding[:, 0::2] = torch.sin(angle)
    encoding[:, 1::2] = torch.cos(angle)
    return encoding


class SignTransformer(nn.Module):
    """Transformer encoder that returns one score per class for each padded sequence."""

    def __init__(self, num_classes: int, hidden_size: int = 128) -> None:
        super().__init__()
        if hidden_size % NUM_HEADS or hidden_size % 2:
            raise ValueError(
                f"hidden_size must be even and divisible by {NUM_HEADS}, got {hidden_size}"
            )
        self.hidden_size = hidden_size
        # Each frame has the coordinates of every point plus one detection flag per point.
        self.embed = nn.Linear(NUM_LANDMARKS * NUM_COORDS + NUM_LANDMARKS, hidden_size)
        self.layers = nn.ModuleList(
            nn.TransformerEncoderLayer(
                hidden_size,
                NUM_HEADS,
                dim_feedforward=FEEDFORWARD_FACTOR * hidden_size,
                dropout=DROPOUT,
                batch_first=True,
            )
            for _ in range(NUM_LAYERS)
        )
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
        frames = landmarks.shape[1]
        lengths = lengths.to(landmarks.device)
        real = torch.arange(frames, device=landmarks.device) < lengths.unsqueeze(1)
        keep = real.unsqueeze(2).to(landmarks.dtype)

        features = torch.cat([landmarks.flatten(start_dim=2), mask.to(landmarks.dtype)], dim=2)
        position = position_encoding(frames, self.hidden_size, landmarks.device)
        # Padded frames are set to zero after every layer, so they never carry values.
        hidden = (self.embed(features) + position) * keep
        for layer in self.layers:
            hidden = layer(hidden, src_key_padding_mask=~real) * keep

        # Mean over the real frames only.
        pooled = hidden.sum(dim=1) / lengths.unsqueeze(1).to(hidden.dtype)
        return self.head(pooled)
