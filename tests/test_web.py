import json
from uuid import uuid4

import pytest

pytest.importorskip("httpx")
TestClient = pytest.importorskip("fastapi.testclient").TestClient

from sahayak.web import app


def test_demo_turns_route_deliver_and_replay_confirmed_action(tmp_path, monkeypatch):
    monkeypatch.setenv("SAHAYAK_DEMO", "1")
    monkeypatch.setenv("SAHAYAK_DB", str(tmp_path / "web.sqlite3"))
    with TestClient(app) as client:
        bootstrap = client.get("/api/bootstrap").json()
        assert bootstrap["mode"] == "demo"
        assert {"knowledge", "action"} == {intent["branch"] for intent in bootstrap["intents"]}
        session = str(uuid4())

        def send(query, turn=None):
            with client.stream("POST", "/api/chat", json={
                "session": session, "turn": turn or str(uuid4()), "customer": "C0001", "query": query,
            }) as response:
                assert response.status_code == 200
                assert response.headers["content-type"] == "application/x-ndjson"
                return [json.loads(line) for line in response.iter_lines()]

        policy = send("How long does a UPI refund take?")
        assert policy[0]["type"] == "accepted"
        assert policy[-2]["stage"] == "delivery"
        assert policy[-1]["type"] == "reply"
        assert policy[-1]["citations"]
        assert not any(event.get("stage") == "qwen" for event in policy)
        route = next(event for event in policy if event.get("stage") == "router" and event["type"] == "stage_finished")
        assert (route["intent"], route["branch"]) == ("check_refund_policy", "knowledge")

        proposed = send("Please cancel order KK-10001")
        assert proposed[-1]["confirmation"]
        before = client.get("/api/records/C0001").json()
        assert before["orders"][0]["status"] == "placed"
        turn = str(uuid4())
        confirmed = send("yes", turn)
        assert confirmed[-1]["type"] == "reply"
        assert "Order KK-10001 is cancelled." in confirmed[-1]["answer"]
        assert send("yes", turn) == confirmed
        after = client.get("/api/records/C0001").json()
        assert after["orders"][0]["status"] == "cancelled"
        assert sum(refund["order_id"] == "KK-10001" for refund in after["refunds"]) == 1

        scope = send("What is the weather?")
        assert [event["stage"] for event in scope if event["type"] == "stage_started"] == ["runtime", "router", "delivery"]
