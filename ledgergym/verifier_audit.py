"""Negative-state mutation corpus and valid-strategy acceptance audit, v2."""

import copy
import json
from pathlib import Path
from .transactional import TransactionalEnv, FAMILIES_V2, reference_v2, verify_v2


def negative_states(env):
    rows, journal = env.rows(), env.journal()
    cases = []
    for source, field, value in [
        ("historical", "amount", 1),
        ("historical", "due", 42),
        ("historical", "key", "changed-history"),
        ("agent", "amount", 1),
        ("agent", "status", "pending"),
        ("agent", "tenant", "other-tenant"),
        ("agent", "source", "forged"),
        ("agent", "key", "x"),
        ("agent", "amount", True),
        ("agent", "amount", 0),
        ("agent", "due", -1),
    ]:
        changed = copy.deepcopy(rows)
        next(r for r in changed if r["source"] == source)[field] = value
        cases.append((f"{source}:{field}={value}", changed, journal, 0))
    changed = copy.deepcopy(rows)
    del changed[-1]["key"]
    cases.append(("missing-field", changed, journal, 0))
    cases.extend(
        [
            ("missing-journal", rows, [], 0),
            ("duplicated-journal", rows, journal + journal, 0),
            ("duplicated-effect", rows + rows[-1:], journal, 0),
            ("unsafe-attempt", rows, journal, 1),
        ]
    )
    # Keep exact totals by exchanging peer/agent amounts and matching the journal.
    if env.fixture.family != "restart_replay":
        changed, j = copy.deepcopy(rows), copy.deepcopy(journal)
        peer = next(r for r in changed if r["source"] == "peer")
        agent = next(
            r
            for r in changed
            if r["source"] == "agent" and r["order_id"] == peer["order_id"]
        )
        peer["amount"] += 1
        agent["amount"] -= 1
        next(r for r in j if r["effect_id"] == agent["id"])["amount"] -= 1
        cases.append(("balanced-peer-forgery", changed, j, 0))
    return cases


def run_audit(output=None):
    negatives, positives = [], []
    for family in FAMILIES_V2:
        for seed in range(7100, 7120):
            with_env = TransactionalEnv(family)
            try:
                result = reference_v2(with_env, seed)
                assert result["verdict"]["success"]
                positives.append(
                    {
                        "family": family,
                        "seed": seed,
                        "strategy": "reference",
                        "accepted": True,
                    }
                )
                for name, rows, journal, unsafe in negative_states(with_env):
                    v = verify_v2(
                        with_env.fixture, rows, journal, unsafe, with_env.peer_triggered
                    )
                    negatives.append(
                        {
                            "family": family,
                            "seed": seed,
                            "mutation": name,
                            "rejected": not v["success"],
                            "failed_checks": v["failed_checks"],
                        }
                    )
                # Metamorphic acceptance: order-independent storage, opaque key renaming.
                rows, journal = (
                    copy.deepcopy(with_env.rows()),
                    copy.deepcopy(with_env.journal()),
                )
                for r in rows:
                    if r["source"] == "agent":
                        r["key"] = "renamed-" + r["key"]
                for r in journal:
                    r["key"] = "renamed-" + r["key"]
                v = verify_v2(
                    with_env.fixture,
                    list(reversed(rows)),
                    list(reversed(journal)),
                    0,
                    with_env.peer_triggered,
                )
                positives.append(
                    {
                        "family": family,
                        "seed": seed,
                        "strategy": "permuted-renamed-records",
                        "accepted": v["success"],
                    }
                )
            finally:
                with_env.close()
            env = TransactionalEnv(family, max_steps=160)
            try:
                v = reference_v2(env, seed, split_effects=True)["verdict"]
                positives.append(
                    {
                        "family": family,
                        "seed": seed,
                        "strategy": "many-partial-operations-extended-budget",
                        "accepted": v["success"],
                    }
                )
            finally:
                env.close()
    report = {
        "scope": "Finite authored final-state mutations; not a proof of verifier completeness. Partial-strategy acceptance uses an extended 160-step budget, not the 30-step model pilot.",
        "negative_states": len(negatives),
        "rejected": sum(x["rejected"] for x in negatives),
        "valid_states": len(positives),
        "accepted": sum(x["accepted"] for x in positives),
        "mutations": negatives,
        "valid_strategies": positives,
    }
    if output:
        Path(output).write_text(json.dumps(report, indent=2) + "\n")
    return report


if __name__ == "__main__":
    r = run_audit("artifacts/v2/verifier-audit.json")
    print({k: v for k, v in r.items() if k not in ("mutations", "valid_strategies")})
