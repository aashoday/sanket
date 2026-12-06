# INCLUDE-50 dataset

## What INCLUDE-50 is

INCLUDE is a dataset of Indian Sign Language (ISL) videos made by AI4Bharat and
IIT Madras. It has about 4,300 videos of 263 signs in 15 categories (for
example Adjectives, Animals, Greetings). The videos were recorded with students
of the St. Louis School for the Deaf in Chennai.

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
       unzip -q "$zip" -d data/include50/videos
   done
   ```

Keep the zip files until you have checked that the videos are complete. You
can delete them afterwards to free disk space.

## Folder layout

## Disk space

## Manifest and splits

## The 15 removed rows

## Known limits
