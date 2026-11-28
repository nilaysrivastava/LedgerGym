"""Tie scored actions to retained native provider responses, not just a replay."""

import hashlib
import json
from pathlib import Path


def test_provider_evidence_and_usage_agree_with_report():
    root = Path("artifacts/v2")
    if not (root / "real-models.json").exists():
        return
    report = json.loads((root / "real-models.json").read_text())
    events = [
        json.loads(line)
        for line in (root / "provider-events.jsonl").read_text().splitlines()
    ]
    responses = {}
    actions = {}
    requests = []
    usage = 0
    for event in events:
        if "request" in event:
            requests.append(event["request"])
        eid = event["episode_id"]
        if "response" in event:
            response = event["response"]
            assert response["model"] in ("openai/gpt-oss-20b", "openai/gpt-oss-120b")
            usage += response["usage"]["total_tokens"]
            responses[eid] = response
        if "environment_step" in event:
            step = event["environment_step"]
            native = responses[eid]["choices"][0]["message"]["tool_calls"]
            assert len(native) == 1
            fn = native[0]["function"]
            assert step["action"] == {
                "tool": fn["name"],
                "arguments": json.loads(fn["arguments"]),
            }
            actions.setdefault(eid, []).append(step)
    assert requests == list(range(1, report["requests"] + 1))
    assert usage == report["reported_total_tokens"]
    for episode in report["episodes"]:
        assert actions.get(episode["episode_id"], []) == episode["trace"]
    assert (
        report["protocol_sha256"]
        == hashlib.sha256(
            Path("experiments/pilot-protocol.json").read_bytes()
        ).hexdigest()
    )
    assert "gsk_" not in (root / "provider-events.jsonl").read_text()
