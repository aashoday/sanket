from collections import Counter
from pathlib import Path

import pytest

from sanket.include50 import Video, class_list, load_manifest

HEADER = "video_path,label,split\n"


def test_committed_manifest_counts() -> None:
    videos = load_manifest()

    assert Counter(v.split for v in videos) == {"train": 675, "val": 77, "test": 191}
    assert len(class_list(videos)) == 50
    assert all(v.path.split("/")[1] == v.label for v in videos)


def test_every_class_is_in_train() -> None:
    videos = load_manifest()

    assert class_list([v for v in videos if v.split == "train"]) == class_list(videos)


def test_class_list_does_not_depend_on_row_order() -> None:
    videos = [Video("b", "2. b", "train"), Video("a", "1. a", "test")]

    assert class_list(videos) == class_list(videos[::-1]) == ["1. a", "2. b"]


@pytest.mark.parametrize(
    ("text", "match"),
    [
        ("path,label,split\n", "columns"),
        (HEADER + "a.MOV,x,dev\n", "unknown split"),
        (HEADER + "a.MOV,,train\n", "empty path or label"),
        (HEADER + "a.MOV,x,train\na.MOV,x,test\n", "duplicate"),
    ],
)
def test_bad_manifest(tmp_path: Path, text: str, match: str) -> None:
    manifest = tmp_path / "manifest.csv"
    manifest.write_text(text)

    with pytest.raises(ValueError, match=match):
        load_manifest(manifest)
