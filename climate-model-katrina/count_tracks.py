"""Count distinct cyclone tracks in 17 published GenFocal study files.

Run with Python 3: python3 count_tracks.py > track-counts.csv
The only downloads are public CSVs from the study's Google Cloud Storage bucket.
Member numbers are local to each source collection.
"""
import csv
import io
import sys
from urllib.request import urlopen

ROOT = "https://storage.googleapis.com/genfocal/results/cyclones/"
COLLECTIONS = (
    ("Coarse climate model", "lens2_nao_tracks_aso2010s", range(8)),
    ("GenFocal", "genfocal_filtered_nao_tracks_aso2010s", range(8)),
    ("ERA5 reanalysis", "era5_reference_nao_tracks_aso2010s", (0,)),
)


def count_tracks(url):
    with urlopen(url, timeout=30) as response:
        rows = csv.DictReader(io.TextIOWrapper(response, encoding="utf-8"))
        track_ids = set()
        for row in rows:
            if not (2010 <= int(row["year"]) <= 2019 and 8 <= int(row["month"]) <= 10):
                raise ValueError("Record outside the stated study period in " + url)
            track_id = int(row["track_id"])
            track_ids.add(track_id)
    if not track_ids:
        raise ValueError("Empty track file at " + url)
    return len(track_ids)


def main():
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(("series", "member", "track_count", "source_url"))
    for series, directory, members in COLLECTIONS:
        for member in members:
            url = f"{ROOT}{directory}/member_{member}.csv"
            writer.writerow((series, member, count_tracks(url), url))


if __name__ == "__main__":
    main()
