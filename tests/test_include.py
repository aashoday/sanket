from collections import Counter

from sanket.include50 import FULL_MANIFEST, MANIFEST, class_list, load_manifest


def test_committed_full_manifest_counts() -> None:
    videos = load_manifest(FULL_MANIFEST)

    assert Counter(v.split for v in videos) == {"train": 3101, "val": 340, "test": 816}
    assert len(class_list(videos)) == 262


def test_full_manifest_is_valid_and_labels_match_folders() -> None:
    videos = load_manifest(FULL_MANIFEST)

    assert videos
    assert all(v.path.split("/")[1] == v.label for v in videos)


def test_include50_videos_are_in_the_full_manifest_with_the_same_label() -> None:
    full = {v.path: v for v in load_manifest(FULL_MANIFEST)}
    include50 = load_manifest(MANIFEST)

    assert [v.path for v in include50 if v.path not in full] == []
    assert [v.path for v in include50 if full[v.path].label != v.label] == []


def test_include50_videos_that_have_another_split_in_the_full_manifest() -> None:
    # The metadata lists each INCLUDE-50 video twice. The full-dataset split wins, so 424
    # INCLUDE-50 videos are in another split here than in include50.csv.
    full = {v.path: v for v in load_manifest(FULL_MANIFEST)}

    different = [v for v in load_manifest(MANIFEST) if full[v.path].split != v.split]

    assert len(different) == 424


def test_each_label_belongs_to_one_category() -> None:
    categories: dict[str, set[str]] = {}
    for video in load_manifest(FULL_MANIFEST):
        categories.setdefault(video.label, set()).add(video.path.split("/")[0])

    assert {label: found for label, found in categories.items() if len(found) > 1} == {}


def test_every_class_is_in_train() -> None:
    videos = load_manifest(FULL_MANIFEST)

    assert class_list([v for v in videos if v.split == "train"]) == class_list(videos)
