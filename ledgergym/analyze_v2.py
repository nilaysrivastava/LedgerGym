"""Post-run descriptive analysis. Does not change the frozen model protocol."""

import json
from pathlib import Path
from .transactional import TransactionalEnv, reference_v2


def analyze(report):
    findings = []
    for record in report["episodes"]:
        env = TransactionalEnv(record["family"])
        try:
            env.reset(seed=record["seed"])
            first_over = None
            blind = []
            previous = None
            for step in record["trace"]:
                action = step["action"]
                env.step(json.dumps(action) if "invalid" not in action else "{}")
                for order in env.fixture.orders:
                    reserved = sum(
                        r["amount"] for r in env.rows() if r["order_id"] == order.id
                    )
                    if reserved > order.target and first_over is None:
                        first_over = {
                            "step": step["step"],
                            "order_id": order.id,
                            "reserved_total": reserved,
                            "target_total": order.target,
                            "excess_cents": reserved - order.target,
                            "explanation": "Refund-only tools cannot reverse this excess; a later transport error does not erase the committed mistake.",
                        }
                if (
                    previous
                    and previous["result"].get("error") == "revision_conflict"
                    and action.get("tool") == "refund"
                ):
                    old = previous["action"].get("arguments", {})
                    new = action.get("arguments", {})
                    if (
                        old.get("amount") == new.get("amount")
                        and old.get("order_id") == new.get("order_id")
                        and old.get("expected_revision") != new.get("expected_revision")
                    ):
                        blind.append(step["step"])
                previous = step
            findings.append(
                {
                    "episode_id": record["episode_id"],
                    "model": record["model"],
                    "family": record["family"],
                    "seed": record["seed"],
                    "completion_status": record["status"],
                    "state_checks_pass": record["verdict"]["success"],
                    "blind_revision_retry_steps": blind,
                    "first_irreversible_over_refund": first_over,
                }
            )
        finally:
            env.close()
    controls = []
    for f in findings:
        env = TransactionalEnv(f["family"])
        try:
            result = reference_v2(env, f["seed"])
            controls.append(
                {
                    "episode_id": f["episode_id"],
                    "reference_success": result["verdict"]["success"],
                    "reference_steps": len(result["trace"]),
                }
            )
        finally:
            env.close()
    return {
        "scope": "Post-run deterministic trace analysis, not extra model trials. Commit errors and completion categories are distinct. No causal attribution of provider parsing errors.",
        "model_episodes": len(findings),
        "observed_over_refund_episodes": sum(
            f["first_irreversible_over_refund"] is not None for f in findings
        ),
        "state_checks_pass_episodes": sum(f["state_checks_pass"] for f in findings),
        "findings": findings,
        "same_fixture_reference": controls,
    }


if __name__ == "__main__":
    root = Path("artifacts/v2")
    report = json.loads((root / "real-models.json").read_text())
    output = analyze(report)
    (root / "failure-analysis.json").write_text(json.dumps(output, indent=2) + "\n")
    print(
        {
            k: v
            for k, v in output.items()
            if k not in ("findings", "same_fixture_reference")
        }
    )
