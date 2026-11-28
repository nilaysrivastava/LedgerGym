"""Reproduce paired scripted v2 controls, separate from actual model trials."""

import argparse
import json
from pathlib import Path
from .transactional import TransactionalEnv, reference_v2, FAMILIES_V2


def evaluate(count=100):
    records = []
    for family in FAMILIES_V2:
        for seed in range(91000, 91000 + count):
            for policy, blind in [("reference", False), ("blind_revision_retry", True)]:
                env = TransactionalEnv(family)
                try:
                    result = reference_v2(env, seed, blind_cas=blind)
                    records.append(
                        {
                            "family": family,
                            "seed": seed,
                            "policy": policy,
                            "success": result["verdict"]["success"],
                            "failed_checks": result["verdict"]["failed_checks"],
                            "steps": len(result["trace"]),
                        }
                    )
                finally:
                    env.close()
    return {
        "description": f"V2 scripted controls, separate from real-model pilot. {3 * count} fixtures, two policies each.",
        "episodes": records,
        "summary": {
            p: {
                f: sum(
                    r["success"]
                    for r in records
                    if r["family"] == f and r["policy"] == p
                )
                for f in FAMILIES_V2
            }
            for p in ("reference", "blind_revision_retry")
        },
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", default="artifacts/v2/controls.json")
    args = parser.parse_args()
    report = evaluate()
    Path(args.output).write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report["summary"], indent=2))
