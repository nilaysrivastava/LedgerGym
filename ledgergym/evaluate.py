"""Paired deterministic evaluation with Wilson intervals and replayable trajectories."""

import argparse
import hashlib
import json
import math
from pathlib import Path
from .environment import LedgerEnv
from .policies import rollout, POLICIES
from .scenarios import FAMILIES


def wilson(k, n):
    z = 1.96
    p = k / n
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return [round(max(0, c - h), 4), round(min(1, c + h), 4)]


def run(count=100, output="artifacts", split="heldout"):
    out = Path(output)
    out.mkdir(parents=True, exist_ok=True)
    summaries = []
    examples = []
    episodes = []
    manifest = []
    for policy in POLICIES:
        for family in FAMILIES:
            env = LedgerEnv(family, split)
            results = []
            for index in range(count):
                seed = (100000 if split == "heldout" else 0) + index
                result = rollout(env, policy, seed)
                results.append(result)
                episodes.append(result)
                if index == 0:
                    examples.append(result)
                if policy == "reference":
                    manifest.append(result["scenario"])
            passed = sum(r["verdict"]["success"] for r in results)
            summaries.append(
                {
                    "policy": policy,
                    "family": family,
                    "successes": passed,
                    "episodes": count,
                    "success_rate": passed / count,
                    "wilson_95": wilson(passed, count),
                    "mean_steps": round(sum(r["steps"] for r in results) / count, 2),
                }
            )
            env.close()
    encoded = json.dumps(manifest, sort_keys=True, separators=(",", ":"))
    report = {
        "name": "LedgerGym",
        "version": "0.1.0",
        "split": split,
        "kind": "deterministic control policies; no frontier-model evaluation claimed",
        "task_instances": len(manifest),
        "rollouts": len(episodes),
        "weak_finish_judge_false_accepts": sum(
            (not e["verdict"]["success"]) and e["trace"][-1]["action"].get("op") == 6
            for e in episodes
        ),
        "manifest_sha256": hashlib.sha256(encoded.encode()).hexdigest(),
        "summary": summaries,
        "examples": examples,
    }
    (out / "report.json").write_text(json.dumps(report, indent=2))
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2))
    with (out / "trajectories.jsonl").open("w") as f:
        for e in episodes:
            f.write(json.dumps(e) + "\n")
    print(
        json.dumps(
            {
                k: report[k]
                for k in ("task_instances", "rollouts", "manifest_sha256", "kind")
            },
            indent=2,
        )
    )
    for policy in POLICIES:
        values = [r for r in summaries if r["policy"] == policy]
        print(
            policy,
            sum(r["successes"] for r in values),
            "/",
            sum(r["episodes"] for r in values),
        )
    return report


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--count", type=int, default=100)
    p.add_argument("--output", default="artifacts")
    p.add_argument("--split", choices=["dev", "heldout"], default="heldout")
    a = p.parse_args()
    if a.count < 1:
        p.error("count must be positive")
    run(a.count, a.output, a.split)
