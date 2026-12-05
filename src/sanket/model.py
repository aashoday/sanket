"""GRU classifier over padded batches of landmark sequences."""

import torch
from torch import nn
from torch.nn.utils.rnn import pack_padded_sequence

from sanket.landmarks import NUM_COORDS, NUM_LANDMARKS


class SignGRU(nn.Module):
    """GRU that returns one score per class for each padded sequence."""

    def __init__(self, num_classes: int, hidden_size: int = 128) -> None:
        super().__init__()
        self.gru = nn.GRU(NUM_LANDMARKS * NUM_COORDS, hidden_size, batch_first=True)
        self.head = nn.Linear(hidden_size, num_classes)

    def forward(self, landmarks: torch.Tensor, lengths: torch.Tensor) -> torch.Tensor:
        features = landmarks.flatten(start_dim=2)
        packed = pack_padded_sequence(
            features, lengths.cpu(), batch_first=True, enforce_sorted=False
        )
        _, hidden = self.gru(packed)
        return self.head(hidden[-1])
