"""Temporal convolutional network classifier over padded batches of landmark sequences."""

import torch
from torch import nn

from sanket.landmarks import NUM_COORDS, NUM_LANDMARKS

NUM_LAYERS = 4  # layer i uses dilation 2**i, so the receptive field is 31 frames
KERNEL_SIZE = 3
DROPOUT = 0.1


class SignTCN(nn.Module):
    """Dilated 1D convolutions over time that return one score per class for each sequence."""

    def __init__(self, num_classes: int, hidden_size: int = 128) -> None:
        super().__init__()
        # Each frame has the coordinates of every point plus one detection flag per point.
        inputs = NUM_LANDMARKS * NUM_COORDS + NUM_LANDMARKS
        self.convs = nn.ModuleList(
            nn.Conv1d(
                inputs if layer == 0 else hidden_size,
                hidden_size,
                KERNEL_SIZE,
                dilation=2**layer,
                padding="same",
            )
            for layer in range(NUM_LAYERS)
        )
        self.dropout = nn.Dropout(DROPOUT)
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
        keep = real.unsqueeze(1).to(landmarks.dtype)  # (batch, 1, frames)

        features = torch.cat([landmarks.flatten(start_dim=2), mask.to(landmarks.dtype)], dim=2)
        # Conv1d wants (batch, channels, frames). Padded frames are set to zero after every
        # layer, so the zero padding of the convolution is all a real frame ever sees there.
        hidden = features.transpose(1, 2) * keep
        for conv in self.convs:
            hidden = self.dropout(torch.relu(conv(hidden))) * keep

        # Mean over the real frames only.
        pooled = hidden.sum(dim=2) / lengths.unsqueeze(1).to(hidden.dtype)
        return self.head(pooled)
