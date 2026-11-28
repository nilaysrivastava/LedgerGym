"""Replay real model actions against the frozen environment, without inference."""

import json
from pathlib import Path
from .transactional import TransactionalEnv


def replay(record):
    env = TransactionalEnv(record["family"])
    try:
        env.reset(seed=record["seed"])
        for step in record["trace"]:
            action = step["action"]
            env.step(json.dumps(action) if "invalid" not in action else "{}")
            assert env.trace[-1] == step, (record["episode_id"], step["step"])
        assert env.rows() == record["final_rows"]
        assert env.journal() == record["journal"]
        assert env.verdict() == record["verdict"]
        assert env.restarts == record["worker_reopens"]
        if record["status"] == "success":
            assert record["terminated"] and env.verdict()["success"]
        return len(env.trace)
    finally:
        env.close()


if __name__ == "__main__":
    report = json.loads(Path("artifacts/v2/real-models.json").read_text())
    steps = sum(replay(record) for record in report["episodes"])
    print(
        f"Replayed {len(report['episodes'])} episodes and {steps} tool steps exactly."
    )
