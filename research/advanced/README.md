# HFME advanced offline research benchmark
Executed 4 December 2026. No production or UI PR changes. 647,209 source records across three datasets; these counts are not unique across feature vectors. Eight saved and verified reloadable estimators; results are exploratory.
## Group-held-out and cross-dataset results
|Fit dataset / model|Test dataset|Rows|Balanced accuracy|FPR|F1|Novel-only balanced accuracy|
|---|---|---:|---:|---:|---:|---:|
|ton/majority|ton|67,427|50.00%|100.00%|90.56%|50.00%|
|ton/majority|iot23|26,668|50.00%|100.00%|88.72%|50.00%|
|ton/logistic|ton|67,427|83.22%|32.47%|96.18%|80.06%|
|ton/logistic|iot23|26,668|87.44%|24.95%|96.84%|87.44%|
|ton/random_forest|ton|67,427|93.85%|11.95%|98.59%|92.72%|
|ton/random_forest|iot23|26,668|52.18%|28.51%|46.91%|52.17%|
|ton/gradient_boosting|ton|67,427|88.07%|23.31%|97.35%|85.84%|
|ton/gradient_boosting|iot23|26,668|43.02%|34.37%|31.60%|43.02%|
|iot23/majority|ton|67,427|50.00%|100.00%|90.56%|50.00%|
|iot23/majority|iot23|26,668|50.00%|100.00%|88.72%|50.00%|
|iot23/logistic|ton|67,427|37.12%|43.34%|27.76%|37.11%|
|iot23/logistic|iot23|26,668|61.60%|1.92%|40.00%|59.34%|
|iot23/random_forest|ton|67,427|36.52%|43.19%|25.92%|36.52%|
|iot23/random_forest|iot23|26,668|55.47%|1.79%|22.50%|53.62%|
|iot23/gradient_boosting|ton|67,427|25.25%|66.04%|25.39%|25.25%|
|iot23/gradient_boosting|iot23|26,668|49.90%|0.35%|0.32%|49.54%|

TON_IoT: 211,043 rows, disjoint unordered IP-pair groups, not independent capture/device folds. IoT-23: 190,406 rows across six official Zeek logs (train 3/20/42, test 21/34/44); disjoint captures, not disjoint malware families. Common 11 network features only. Exact training feature conflicts removed and training rows deduplicated. Novel-only test excludes feature hashes present in actual fit subset. Models use default class decision thresholds. No claim of production readiness. Source-domain models vary substantially in external transfer.
## CICIoT2023 results
|Configuration|Model|Balanced accuracy|FPR|F1|Novel-only balanced accuracy|
|---|---|---:|---:|---:|---:|
|all_46|majority|50.00%|100.00%|98.83%|50.00%|
|all_46|logistic|98.53%|0.99%|99.00%|98.49%|
|all_46|random_forest|98.64%|2.05%|99.64%|98.63%|
|all_46|gradient_boosting|98.84%|1.84%|99.74%|98.83%|
|reduced_sensitivity|majority|50.00%|100.00%|98.83%|50.00%|
|reduced_sensitivity|logistic|97.03%|3.60%|98.77%|96.97%|
|reduced_sensitivity|random_forest|97.77%|3.32%|99.39%|97.74%|
|reduced_sensitivity|gradient_boosting|98.35%|2.23%|99.44%|98.32%|

CIC: 122,880 rows per split from the first row group in the named shuffled derivative shards, training capped at 75k. Capture identifiers unavailable; not a certified leakage-free split. Novel-only excludes feature hashes from full train sample. The reduced 36-feature experiment drops ten potentially extraction-dependent aggregate fields; remaining features may also encode shortcuts. Very imbalanced test set: 2,831 benign, 120,049 malicious. Majority accuracy 97.70% while FPR is 100%. No cross-dataset evaluation of incompatible CIC features. Metrics are not untouched confirmation results; do not select a production threshold from these test results.
## Integration and human scoring
Strict offline adapter provides a technical ML score with missingness and unfamiliar categories flagged. Score is not calibrated probability. Human friction and fused risk remain null when workflow measurements are absent. HFS formula and fixed 70:30 fusion retained. Tests verify all six common-schema models, input validation, and HFS mechanics. See STUDY_PROTOCOL.md and empty template. There are no real paired human measurements yet. Production sklearn pin differs and requires retraining/version alignment before deployment. Models are trusted local joblib artifacts; never load uploaded pickles.
## Reproduce
Python 3.12; pip install -r requirements.txt; python acquire_network.py; python acquire_cic.py; python benchmark_network.py; python benchmark_cic.py; python -m unittest -v test_advanced.py. Initial source hashes and shard metadata in output. Raw downloads excluded.
## Dataset attribution
TON_IoT: https://research.unsw.edu.au/projects/toniot-datasets ; pinned mirror https://huggingface.co/datasets/codymlewis/TON_IoT_network/tree/ed5bc29 . IoT-23: https://zenodo.org/records/4743746 ; source https://mcfp.felk.cvut.cz/publicDatasets/IoT-23-Dataset/IndividualScenarios/ . CICIoT2023: https://www.unb.ca/cic/datasets/iotdataset-2023.html (Neto et al., DOI 10.3390/s23135941); pinned derivative https://huggingface.co/datasets/lacg030175/CIC-IoT-2023-neto-full/tree/bc3fc53b0537cf558f404cf379434b925d14233a . Retain original attribution and terms.
