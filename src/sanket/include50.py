"""Split manifests and class lists for INCLUDE-50 and for the full INCLUDE dataset.

``MANIFEST`` lists the INCLUDE-50 videos and ``FULL_MANIFEST`` lists all INCLUDE videos.
See ``include50.SOURCE.md`` and ``include.SOURCE.md`` for the source and licence.
"""

import csv
from dataclasses import dataclass
from pathlib import Path

MANIFEST = Path(__file__).with_name("include50.csv")
FULL_MANIFEST = Path(__file__).with_name("include.csv")
SPLITS = ("train", "val", "test")
_COLUMNS = ["video_path", "label", "split"]


@dataclass(frozen=True)
class Video:
    """One manifest row. ``path`` is relative to the dataset folder."""

    path: str
    label: str
    split: str


def load_manifest(manifest: Path = MANIFEST) -> list[Video]:
    """Read and check a manifest. Each video path may appear only once."""
    with manifest.open(newline="", encoding="utf-8") as file:
        reader = csv.DictReader(file)
        if reader.fieldnames != _COLUMNS:
            raise ValueError(f"manifest columns must be {_COLUMNS}, got {reader.fieldnames}")
        videos = [Video(row["video_path"], row["label"], row["split"]) for row in reader]

    seen = set()
    for video in videos:
        if not video.path or not video.label:
            raise ValueError(f"empty path or label: {video}")
        if video.split not in SPLITS:
            raise ValueError(f"unknown split: {video.split!r}")
        if video.path in seen:
            raise ValueError(f"duplicate video path: {video.path}")
        seen.add(video.path)
    return videos


def class_list(videos: list[Video]) -> list[str]:
    """Labels in a fixed (sorted) order. A label's position is its class index."""
    return sorted({video.label for video in videos})
