#!/usr/bin/env python3
"""Reproduce Tomorrow Unpacked's invented workspace-rewind example.

Run: python3 replay.py
Requires Python 3.9+ and only the standard library. Prints the complete JSON
traces after checking the expected outcomes. It sends no messages, makes no
network calls, and does not run an AI model, Substrate, or Mistral.

Model assumptions:
- A checkpoint saves only the local workspace.
- The separate messaging service retains its deliveries and key registry.
- The toy service processes requests sequentially and atomically: when a key
  is new, accepting the message and remembering the key are one operation.
- Reusing that key with the same text returns the original receipt. A new key
  means a new request. Keys do not expire in this example.

These assumptions illustrate a boundary, not a production implementation or
a universal exactly-once delivery guarantee.
"""

from copy import deepcopy
import json

MESSAGE = "The workshop starts at 10."
ACTION_ID = "notice-001"
CHECKPOINT = {
    "draft": MESSAGE,
    "logical_action_id": ACTION_ID,
    "sent": False,
    "receipt": None,
}


class InventedService:
    """A separate in-memory record with explicitly assumed deduplication."""

    def __init__(self):
        self.deliveries = []
        self.keys = {}

    def accept(self, text, key=None):
        if key is not None and key in self.keys:
            previous = self.keys[key]
            if previous["text"] != text:
                raise ValueError("A reused key must identify the same message.")
            return previous["receipt"], False
        receipt = "message-" + str(len(self.deliveries) + 1).zfill(3)
        self.deliveries.append(
            {"receipt": receipt, "text": text, "request_key": key}
        )
        if key is not None:
            self.keys[key] = {"text": text, "receipt": receipt}
        return receipt, True

    def state(self):
        return {
            "deliveries": deepcopy(self.deliveries),
            "remembered_keys": deepcopy(self.keys),
            "message_count": len(self.deliveries),
        }


def run_scenario(failure_position, retry_mode):
    """Return every intermediate state for one invented execution."""
    if failure_position not in {"before_effect", "after_effect"}:
        raise ValueError("Unknown failure position.")
    if retry_mode not in {"blind", "stable_key", "changed_key"}:
        raise ValueError("Unknown retry mode.")
    if retry_mode == "changed_key" and failure_position != "after_effect":
        raise ValueError("The changed-key comparison starts after an effect.")

    service = InventedService()
    workspace = deepcopy(CHECKPOINT)
    steps = []
    initial_key = None if retry_mode == "blind" else ACTION_ID
    retry_key = (
        None if retry_mode == "blind"
        else "notice-retry-002" if retry_mode == "changed_key"
        else ACTION_ID
    )

    def record(phase, explanation, request_key=None, new_message=None):
        steps.append(
            {
                "step": len(steps) + 1,
                "phase": phase,
                "explanation": explanation,
                "workspace": deepcopy(workspace),
                "service": service.state(),
                "request_key": request_key,
                "new_message": new_message,
            }
        )

    record("checkpoint_saved", "Save the local draft with sent:false.")
    record(
        "send_requested",
        "Begin the logical send; no local acknowledgement has been recorded.",
        initial_key,
    )
    if failure_position == "before_effect":
        record(
            "effect_not_applied",
            "The simulated failure happens before the service accepts a message.",
            initial_key,
            False,
        )
    else:
        service.accept(workspace["draft"], initial_key)
        record(
            "effect_applied",
            "The service accepts one message, but the local acknowledgement is absent.",
            initial_key,
            True,
        )
    workspace = None
    record("local_process_lost", "The local process is unavailable; the service record remains.")
    workspace = deepcopy(CHECKPOINT)
    record(
        "checkpoint_restored",
        "Restore only the local checkpoint. Its sent:false says nothing about remote delivery.",
    )
    receipt, created = service.accept(workspace["draft"], retry_key)
    record(
        "retry_processed",
        (
            "The service accepts another message for this request."
            if created else
            "The service recognizes the stable key and returns the existing receipt."
        ),
        retry_key,
        created,
    )
    workspace["sent"] = True
    workspace["receipt"] = receipt
    record(
        "local_acknowledgement_recorded",
        "Now record the returned receipt in the local workspace.",
        retry_key,
    )
    return {
        "id": failure_position + "__" + retry_mode,
        "failure_position": failure_position,
        "retry_mode": retry_mode,
        "checkpoint": deepcopy(CHECKPOINT),
        "initial_request_key": initial_key,
        "retry_request_key": retry_key,
        "steps": steps,
        "final_message_count": len(service.deliveries),
        "final_receipt": receipt,
    }


# Hand-specified expected counts at all seven stages, independent of the
# calculation in run_scenario. The receipt is also specified explicitly.
EXPECTED = {
    "before_effect__blind": ([0, 0, 0, 0, 0, 1, 1], "message-001", [0, 0, 0, 0, 0, 0, 0]),
    "after_effect__blind": ([0, 0, 1, 1, 1, 2, 2], "message-002", [0, 0, 0, 0, 0, 0, 0]),
    "before_effect__stable_key": ([0, 0, 0, 0, 0, 1, 1], "message-001", [0, 0, 0, 0, 0, 1, 1]),
    "after_effect__stable_key": ([0, 0, 1, 1, 1, 1, 1], "message-001", [0, 0, 1, 1, 1, 1, 1]),
    "after_effect__changed_key": ([0, 0, 1, 1, 1, 2, 2], "message-002", [0, 0, 1, 1, 1, 2, 2]),
}


def check_scenario(scenario):
    counts, final_receipt, key_counts = EXPECTED[scenario["id"]]
    assert len(scenario["steps"]) == 7
    assert scenario["checkpoint"] == CHECKPOINT
    assert scenario["final_message_count"] == counts[-1]
    assert scenario["final_receipt"] == final_receipt
    for index, step in enumerate(scenario["steps"]):
        state = step["service"]
        assert step["step"] == index + 1
        assert state["message_count"] == counts[index]
        assert len(state["deliveries"]) == counts[index]
        assert len(state["remembered_keys"]) == key_counts[index]
        for number, delivery in enumerate(state["deliveries"], 1):
            assert delivery["receipt"] == "message-" + str(number).zfill(3)
            assert delivery["text"] == MESSAGE
        if index == 3:
            assert step["workspace"] is None
        elif index == 6:
            expected_workspace = dict(CHECKPOINT, sent=True, receipt=final_receipt)
            assert step["workspace"] == expected_workspace
        else:
            assert step["workspace"] == CHECKPOINT
    # A local restore changes neither of the separate service records.
    assert scenario["steps"][3]["service"] == scenario["steps"][4]["service"]


def check_service_contract():
    service = InventedService()
    assert service.accept(MESSAGE, ACTION_ID) == ("message-001", True)
    assert service.accept(MESSAGE, ACTION_ID) == ("message-001", False)
    assert len(service.deliveries) == 1
    try:
        service.accept("Different text.", ACTION_ID)
    except ValueError:
        pass
    else:
        raise AssertionError("A conflicting payload reused a key without rejection.")
    assert len(service.deliveries) == 1
    assert service.accept(MESSAGE, "new-key") == ("message-002", True)
    assert len(service.deliveries) == 2

    # Invalid teaching scenarios must fail explicitly.
    for position, mode in [
        ("unknown", "blind"), ("before_effect", "unknown"),
        ("before_effect", "changed_key"),
    ]:
        try:
            run_scenario(position, mode)
        except ValueError:
            pass
        else:
            raise AssertionError("Invalid scenario was accepted.")


def build_examples():
    scenarios = [
        run_scenario("before_effect", "blind"),
        run_scenario("after_effect", "blind"),
        run_scenario("before_effect", "stable_key"),
        run_scenario("after_effect", "stable_key"),
        run_scenario("after_effect", "changed_key"),
    ]
    for scenario in scenarios:
        check_scenario(scenario)
    check_service_contract()
    # Both failure positions leave the same restored local view.
    restored = [item["steps"][4]["workspace"] for item in scenarios]
    assert all(item == CHECKPOINT for item in restored)
    return {
        "schema_version": 1,
        "title": "A workspace checkpoint and a separate message record",
        "kind": "invented deterministic teaching example",
        "real_messages_sent": 0,
        "ai_models_tested": 0,
        "runtime_products_tested": [],
        "assumptions": [
            "Only the local workspace is restored.",
            "The service retains deliveries and deduplication keys outside that checkpoint.",
            "Requests are processed sequentially; acceptance and key registration are atomic in this toy service.",
            "Keys do not expire, and a stable key denotes the same logical action and message.",
            "The service has no cancellation or recall operation in this example.",
        ],
        "limits": [
            "This is not a Substrate or Mistral implementation or test.",
            "Real services differ in retry, retention, concurrency, deduplication and cancellation behavior.",
            "Stable keys prevent a duplicate only when the receiving service enforces their semantics.",
            "A stable key cannot unsend a message or turn incorrect content into correct content.",
            "These results do not establish universal exactly-once delivery.",
        ],
        "scenarios": scenarios,
    }


if __name__ == "__main__":
    print(json.dumps(build_examples(), indent=2))

