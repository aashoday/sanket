# Full INCLUDE dataset

From v0.3.0, Sanket compares models on the full INCLUDE dataset. For the source, the
licence, the citation and the video download, see [include50.md](include50.md). One
download serves both manifests. The folder is `data/include50/`, also for the full dataset.

## Manifest

`src/sanket/include.csv` lists one video per row, with the columns `video_path`, `label`
and `split`. It has 4,257 videos, 262 classes and 15 categories.

| Split | Videos | Videos per class | Classes with no video |
|---|---|---|---|
| train | 3,101 | 3 to 16 | 0 |
| val | 340 | 0 to 2 | 18 |
| test | 816 | 1 to 7 | 0 |

Validation covers only 244 of the 262 classes. A validation score says nothing about the
other 18. The set is also small: one video is about 0.3 points of top-1 accuracy.

A class id is the position of its label in the sorted list of labels. The number at the
start of a label is not a class id.

## How the manifest is built

The Hugging Face metadata has 5,250 rows. The build script removes:

| Rows removed | Reason |
|---|---|
| 49 | The label does not match the folder of the video |
| 520 | Repeated rows |
| 424 | INCLUDE-50 copy of a video that the full dataset puts in another split |

To rebuild it, download the metadata and run this from the repository root:

```bash
uv run --with pandas --with pyarrow python scripts/make_include50_manifest.py META_DIR --subset all
```

Without `--subset all`, the script rewrites the INCLUDE-50 manifest instead. The source
revision is in `src/sanket/include.SOURCE.md`.

## Difference from INCLUDE-50

All 943 INCLUDE-50 videos are in the full manifest with the same label. For 424 of them
the split is different, because the metadata gives each dataset its own split. Sanket
uses the split of the full dataset.

| The two splits | Videos |
|---|---|
| train and test | 277 |
| train and val | 120 |
| val and test | 27 |

Do not compare v0.2.0 results with v0.3.0 results. Do not evaluate a v0.2.0 checkpoint on
the full test split, because it trained on some of those videos.

## Open differences

- The Zenodo record lists 4,292 videos and 263 signs. The metadata and the video folders
  have 262 signs.
- The 44 zip files contain 4,284 videos. The manifest leaves out 27 of them, because they
  are not in the metadata.

The cause of the difference with the Zenodo numbers is not known.

## Limits

The [limits of INCLUDE-50](include50.md#known-limits) about signers, place and isolated
signs also apply here. The results are not signer independent.
