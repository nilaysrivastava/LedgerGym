"""Replay every committed trajectory rather than trusting claimed aggregate scores."""

import hashlib
import json
from pathlib import Path
from ledgergym.environment import LedgerEnv

ROOT = Path(__file__).resolve().parents[1]


def test_committed_manifest_fingerprint():
    manifest = json.loads((ROOT / "artifacts/manifest.json").read_text())
    report = json.loads((ROOT / "artifacts/report.json").read_text())
    encoded = json.dumps(manifest, sort_keys=True, separators=(",", ":"))
    assert len(manifest) == 600
    assert hashlib.sha256(encoded.encode()).hexdigest() == report["manifest_sha256"]


def test_every_committed_rollout_replays():
    report = json.loads((ROOT / "artifacts/report.json").read_text())
    outcomes = {}
    with (ROOT / "artifacts/trajectories.jsonl").open() as f:
        for line in f:
            expected = json.loads(line)
            env = LedgerEnv(expected["family"], expected["split"])
            env.reset(seed=expected["seed"])
            reward_sum = 0
            for record in expected["trace"]:
                _, reward, terminated, truncated, info = env.step(record["action"])
                reward_sum += reward
                assert env.trace[-1] == record
            assert terminated or truncated
            assert info["verdict"] == expected["verdict"]
            assert round(reward_sum, 4) == expected["return"]
            k = (expected["policy"], expected["family"])
            passed, total = outcomes.get(k, (0, 0))
            outcomes[k] = (passed + int(expected["verdict"]["success"]), total + 1)
            env.close()
    assert (
        sum(total for passed, total in outcomes.values()) == report["rollouts"] == 4200
    )
    for row in report["summary"]:
        assert outcomes[(row["policy"], row["family"])] == (
            row["successes"],
            row["episodes"],
        )
