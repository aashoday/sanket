`include.csv` is derived from the metadata of the INCLUDE dataset by AI4Bharat
(https://huggingface.co/datasets/ai4bharat/INCLUDE), licensed CC BY 4.0.
All rows (the full INCLUDE dataset) and the path, label and split columns are kept.
Rows whose label does not match the video's folder, and repeated rows, are removed.
A video that is also in INCLUDE-50 keeps its split from the full dataset.

Source revision: `9530511747c03569465c6c217102ec3bbcce2fc1`
