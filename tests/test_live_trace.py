from sahayak.db import Store
from sahayak.graph import Assistant
from sahayak.model import Route
from sahayak.retrieval import LexicalSearch
from sahayak.tools import Tools


def test_policy_trace_records_model_entry_exit_and_verifier_retry(tmp_path):
    class Model:
        def classify(self, query):
            return Route("check_refund_policy", "REFUND", 1.0)

        def policy_draft(self, query, approved):
            return "An unsupported draft."

    store = Store(tmp_path / "trace.sqlite3")
    store.seed()
    assistant = Assistant(Tools(store, LexicalSearch()), model=Model())
    stream = list(assistant.stream("C0001", "How long does a UPI refund take?"))
    events = [event for mode, event in stream if mode == "custom"]
    starts = [event for event in events if event["type"] == "stage_started"]
    assert [event["stage"] for event in starts] == [
        "router", "qwen", "knowledge", "tool", "qwen", "verifier", "knowledge", "verifier",
    ]
    assert [event["purpose"] for event in starts if event["stage"] == "qwen"] == ["classify", "draft"]
    assert [event["parent"] for event in starts if event["stage"] == "qwen"] == ["router:0", "knowledge:1"]
    ends = [event for event in events if event["type"] == "stage_finished"]
    assert {event["key"] for event in ends} == {event["key"] for event in starts}
    assert all(event["ms"] >= 0 for event in ends)
    assert [event["verdict"] for event in ends if event["stage"] == "verifier"] == ["REVISE", "PASS"]
    assert events.index(next(event for event in ends if event["key"] == "qwen:1")) < events.index(starts[5])
    assert stream[-1][1]["answer"] == assistant.ask("C0001", "How long does a UPI refund take?")["answer"]
