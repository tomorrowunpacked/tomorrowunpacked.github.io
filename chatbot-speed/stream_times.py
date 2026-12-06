"""Generate fictional streaming times for the Tomorrow Unpacked example.

Run with Python 3: python stream_times.py > reply-times.csv
Times are in integer milliseconds from sending one request. Each trace has
a fixed first-token time and fixed gaps between subsequent tokens.
"""

import csv
import sys

PROFILES = {"early_start": (400, 50), "fast_stream": (1600, 10)}
MAX_TOKENS = 101


def arrival_times(first_ms, gap_ms, count):
    """Return the arrival time of each emitted token, including the first."""
    return range(first_ms, first_ms + count * gap_ms, gap_ms)


def main():
    traces = [arrival_times(*timing, MAX_TOKENS) for timing in PROFILES.values()]
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(["reply_tokens", "early_start_finish_ms", "fast_stream_finish_ms"])
    for count, (early, fast) in enumerate(zip(*traces), start=1):
        writer.writerow([count, early, fast])


if __name__ == "__main__":
    main()
