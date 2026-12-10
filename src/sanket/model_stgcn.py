"""ST-GCN style classifier: graph convolutions over the skeleton, then convolutions over time."""

import torch
from torch import nn

from sanket.landmarks import NUM_COORDS
from sanket.skeleton import adjacency_matrix

NUM_BLOCKS = 2
TEMPORAL_KERNEL = 9  # frames seen by each temporal convolution
DROPOUT = 0.1


def normalized_adjacency() -> torch.Tensor:
    """Return ``D^-1/2 A D^-1/2`` for the skeleton, where ``A`` includes self-loops.

    Each node then takes a weighted mean of itself and its neighbours, so nodes
    with many edges do not get larger values.
    """
    adjacency = torch.from_numpy(adjacency_matrix())
    scale = adjacency.sum(dim=1).rsqrt()
    return scale.unsqueeze(1) * adjacency * scale.unsqueeze(0)


class _Block(nn.Module):
    """One spatial graph convolution followed by one temporal convolution."""

    def __init__(self, inputs: int, outputs: int) -> None:
        super().__init__()
        self.spatial = nn.Conv2d(inputs, outputs, kernel_size=1)
        self.temporal = nn.Conv2d(
            outputs, outputs, kernel_size=(TEMPORAL_KERNEL, 1), padding="same"
        )
        self.dropout = nn.Dropout(DROPOUT)

    def forward(
        self, hidden: torch.Tensor, adjacency: torch.Tensor, keep: torch.Tensor
    ) -> torch.Tensor:
        # hidden is (batch, channels, frames, nodes). Mix each node with its neighbours.
        hidden = torch.einsum("bctv,vw->bctw", hidden, adjacency)
        hidden = torch.relu(self.spatial(hidden)) * keep
        hidden = torch.relu(self.temporal(hidden))
        return self.dropout(hidden) * keep


class SignSTGCN(nn.Module):
    """ST-GCN style model that returns one score per class for each padded sequence."""

    adjacency: torch.Tensor

    def __init__(self, num_classes: int, hidden_size: int = 128) -> None:
        super().__init__()
        self.register_buffer("adjacency", normalized_adjacency())
        # Each node has x, y, z and its detection flag.
        self.blocks = nn.ModuleList(
            _Block(NUM_COORDS + 1 if block == 0 else hidden_size, hidden_size)
            for block in range(NUM_BLOCKS)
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
        keep = real[:, None, :, None].to(landmarks.dtype)  # (batch, 1, frames, 1)

        nodes = torch.cat([landmarks, mask.unsqueeze(3).to(landmarks.dtype)], dim=3)
        # Conv2d wants (batch, channels, frames, nodes). Padded frames are set to zero
        # after every layer, so the zero padding of the temporal convolution is all a
        # real frame ever sees there.
        hidden = nodes.permute(0, 3, 1, 2) * keep
        for block in self.blocks:
            hidden = block(hidden, self.adjacency, keep)

        # Mean over all nodes and the real frames only.
        pooled = hidden.sum(dim=(2, 3)) / (lengths.unsqueeze(1).to(hidden.dtype) * hidden.shape[3])
        return self.head(pooled)
