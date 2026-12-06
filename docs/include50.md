# INCLUDE-50 dataset

## What INCLUDE-50 is

INCLUDE is a dataset of Indian Sign Language (ISL) videos made by AI4Bharat and
IIT Madras. The Zenodo record lists 4,292 videos (the paper reports 4,287, and
five were added later). They show 263 signs in 15 categories (for example
Adjectives, Animals, Greetings). Each video is one sign, signed by deaf
students of the St. Louis School for the Deaf, Adyar, Chennai.

Sources: the [Zenodo record](https://zenodo.org/records/4010759) for the video
count and the school, and the paper (cited below) for the 263 signs and 15
categories.

INCLUDE-50 is a 50-sign subset of INCLUDE. It covers all 15 categories and is
the dataset Sanket trains on first.

## Source and licence

| What | Where |
|---|---|
| Videos | Zenodo, record 4010759: https://zenodo.org/records/4010759 |
| Metadata (labels, splits) | Hugging Face: https://huggingface.co/datasets/ai4bharat/INCLUDE |
| Original code | https://github.com/AI4Bharat/INCLUDE |

Both the videos and the metadata are licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). If you use them,
credit the authors and cite the paper:

> Sridhar, Ganesan, Kumar and Khapra. INCLUDE: A Large Scale Dataset for Indian
> Sign Language Recognition. ACM Multimedia 2020.
> https://doi.org/10.1145/3394171.3413528

Sanket does not contain any videos. The repository only stores a manifest of
video paths, labels and splits (`src/sanket/include50.csv`), built from the
Hugging Face metadata. See `src/sanket/include50.SOURCE.md` for the exact
source revision.

## Download

The videos are large (the Zenodo record is 56.8 GB in 44 zip files). INCLUDE-50
has videos in all 15 categories, so you need every zip file.

1. Install `unzip` with your package manager if it is missing.
2. Create the folders. Everything under `data/` is ignored by git, so none of
   it can be committed by accident:

   ```bash
   mkdir -p data/include50/zips data/include50/videos
   ```

3. Download all 44 zip files from https://zenodo.org/records/4010759 into
   `data/include50/zips/`. You can use the browser, or the helper script that
   the record links to. The script saves files in the folder you run it from,
   so run it inside `data/include50/zips/`.
4. Unzip every file into `data/include50/videos/`:

   ```bash
   for zip in data/include50/zips/*.zip; do
       unzip -q -n "$zip" -d data/include50/videos
   done
   ```

The `-n` option makes `unzip` skip files that already exist, so it is safe to
run the loop again after an interrupted unzip.

Keep the zip files until you have checked that the videos are complete. You
can delete them afterwards to free disk space.

## Folder layout

After downloading and unzipping, the videos should sit at the paths listed in
the manifest:

```text
data/
  include50/
    zips/        the downloaded zip files
    videos/
      <Category>/<label>/<file>     for example Adjectives/1. loud/MVI_0001.MOV
```

`data/` is ignored by git. Nothing in it is ever committed.

Every one of the 44 zip files unpacks directly into `<Category>/<label>/<file>`
with no extra top-level folder. (A few archives contain occasional deeper
subfolders in the full dataset, but all 943 INCLUDE-50 manifest paths sit at
`<Category>/<label>/<file>`.)

## Disk space

Measured across all 44 zip files:

- **All 44 zip files (full INCLUDE dataset):** 56.75 GB zipped, 57.81 GB
  unzipped (114.56 GB peak while both are on disk; delete the zip files after
  checking the videos to free 56.75 GB).

- **INCLUDE-50 subset (943 videos):** 12.54 GB zipped, 12.78 GB unzipped.
  Because those videos are spread across all 44 archives, you still need to
  download the full set first.

## Manifest and splits

Sanket reads the list of videos from `src/sanket/include50.csv`. It has one row
per video and three columns:

| Column | Meaning |
|---|---|
| `video_path` | Path under `data/include50/videos/`, as `<Category>/<label>/<file>` |
| `label` | The sign, for example `1. loud`. It matches the folder name. |
| `split` | `train`, `val` or `test` |

The manifest has 943 videos, 50 classes and 15 categories:

| Split | Videos |
|---|---|
| train | 675 |
| val | 77 |
| test | 191 |

A class id is the position of its label in the sorted list of labels. See
`class_list` in `src/sanket/include50.py`.

The splits come from the Hugging Face metadata. They are not the same as the
original train/test split published with the paper, which has no validation set.

Of the 943 paths, 857 end in `.MOV` and 86 end in `.MP4`. Every path in
`src/sanket/include50.csv` exists verbatim in the 44 zip files—including exact
case and `.MOV`/`.MP4` extension—and each appears in only one zip file.

To rebuild the manifest, see `scripts/make_include50_manifest.py`. The source
revision is in `src/sanket/include50.SOURCE.md`.

## The 15 removed rows

The original INCLUDE-50 split lists 958 videos (766 train and 192 test), and
the manifest has 943. The script that builds the manifest removes rows in two
cases:

- the `label` does not match the folder in `video_path`, which means the
  metadata row is wrong;
- the same `(video_path, label, split)` appears more than once.

Of the 15 removed rows, 14 had a label that did not match the folder and 1
was a repeated row.

## Known limits

- **Small.** INCLUDE-50 has 943 usable videos for 50 signs, so only a few
  videos per sign are available, and most of the 15 categories have just 2 to 4
  signs.
- **Isolated signs.** Each video shows a single sign. It is not continuous
  signing, so it cannot teach a model sentence-level recognition by itself.
- **No signer information.** The metadata does not say who signed each video,
  so a split by signer is not possible.
- **One place.** The videos were recorded in Chennai. ISL varies by region, so
  a model trained on this data may not work as well elsewhere.
- **Noisy metadata.** Some metadata rows had labels that did not match their
  video folder. The manifest drops those it could detect, but this does not
  prove that every remaining row is correct.
- **Real people.** The videos show real signers. Follow the licence and the
  terms on the Zenodo record and the dataset card, and use them only for sign
  recognition work.
