import io
import json
from ledgergym.environment import LedgerEnv
from ledgergym.policies import rollout
from ledgergym.model_agent import run_model


def test_model_adapter_offline_protocol(monkeypatch):
    env = LedgerEnv("mixed", "heldout")
    reference = rollout(env, "reference", 100000)
    env.close()
    actions = iter(r["action"] for r in reference["trace"])
    monkeypatch.setenv("LEDGERGYM_API_KEY", "test-placeholder-not-a-real-key")
    monkeypatch.setenv("LEDGERGYM_MODEL", "offline-protocol-fixture")
    monkeypatch.setenv(
        "LEDGERGYM_MODEL_URL", "https://provider.invalid/chat/completions"
    )

    def fake(request, timeout):
        assert request.full_url == "https://provider.invalid/chat/completions"
        body = json.loads(request.data)
        assert body["model"] == "offline-protocol-fixture"
        assert body["messages"][-1]["role"] == "user"
        content = json.dumps(next(actions))
        return io.BytesIO(
            json.dumps({"choices": [{"message": {"content": content}}]}).encode()
        )

    monkeypatch.setattr("urllib.request.urlopen", fake)
    result = run_model()
    assert result["verdict"]["success"]
    assert len(result["trace"]) == len(reference["trace"])


def test_malformed_model_output_is_bounded(monkeypatch):
    monkeypatch.setenv("LEDGERGYM_API_KEY", "test-placeholder")
    monkeypatch.setenv("LEDGERGYM_MODEL", "invalid-protocol-fixture")
    monkeypatch.setattr(
        "urllib.request.urlopen",
        lambda *a, **k: io.BytesIO(
            json.dumps({"choices": [{"message": {"content": "not json"}}]}).encode()
        ),
    )
    result = run_model()
    assert len(result["trace"]) == 18 and not result["verdict"]["success"]
