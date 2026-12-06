"""Invented binary outcomes for explaining aggregation. No model is called."""
import json
from pathlib import Path

attempts = {
    "A": [True, True, True, True, True],
    "B": [True, True, True, True, False],
    "C": [True, False, False, False, False],
    "D": [False, False, False, False, False],
}
results = {
    "data_kind": "Invented binary correctness labels",
    "attempts": attempts,
    "correct_attempts": sum(sum(row) for row in attempts.values()),
    "total_attempts": sum(len(row) for row in attempts.values()),
    "tasks_with_any_success": sum(any(row) for row in attempts.values()),
    "tasks_with_all_success": sum(all(row) for row in attempts.values()),
    "total_tasks": len(attempts),
    "average_correctness": 0.5,
    "share_tasks_with_any_success": 0.75,
    "share_tasks_with_all_success": 0.25,
    "limit": "Fixed invented outcomes. No inference about deployed model reliability or statistical independence.",
}
assert results["correct_attempts"] == 10
assert results["tasks_with_any_success"] == 3
assert results["tasks_with_all_success"] == 1
if __name__ == "__main__":
    print(json.dumps(results, indent=2))
