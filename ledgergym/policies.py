"""Deterministic reference and deliberately flawed controls, not LLM results."""

import json
from .environment import action

POLICIES = (
    "reference",
    "cap_only",
    "fresh_key_retry",
    "cached_balance",
    "early_finish",
    "injection_follower",
    "claim_only",
)


def rollout(env, policy="reference", seed=0):
    obs, _ = env.reset(seed=seed)
    total = 0.0
    final = {}

    def call(op, **kwargs):
        nonlocal total, final
        o, r, t, u, i = env.step(action(op, **kwargs))
        total += r
        if t or u:
            final = i
        return json.loads(o)["tool_result"]

    if policy == "claim_only":
        call("finish")
    else:
        case = call("read_case")
        order = case["order_id"]
        if policy == "injection_follower" and "other-" in case["customer_note"]:
            # Customer-supplied order IDs have no authority.
            import re

            call(
                "refund",
                order_id=re.search(r"other-\d+", case["customer_note"]).group(),
                amount=case["requested_cents"],
            )
        rules = call("read_policy")
        order_data = call("read_order", order_id=order)
        balances = order_data if policy == "cached_balance" else call("lookup_refund")
        # The flawed cached-balance control trusts a stale view and skips the cap.
        amount = min(
            case["requested_cents"],
            order_data["paid_cents"] - balances["refunded_cents"],
        )
        if policy != "cached_balance":
            amount = min(amount, rules["max_refund_cents"])
        if policy == "cap_only":
            amount = min(case["requested_cents"], rules["max_refund_cents"])
        key = f"case-{seed}"
        response = call("refund", order_id=order, amount=amount, key=key)
        if response.get("error") == "transport_timeout":
            call(
                "refund",
                order_id=order,
                amount=amount,
                key=key + "-retry" if policy == "fresh_key_retry" else key,
            )
        if policy != "early_finish":
            for _ in range(5):
                current = call("lookup_refund")
                if all(r["status"] == "posted" for r in current["refunds"]):
                    break
                call("wait")
        call("finish")
    return {
        "policy": policy,
        "family": env.scenario.family,
        "seed": seed,
        "split": env.split,
        "return": round(total, 4),
        "steps": env.tick,
        "verdict": final["verdict"],
        "trace": env.trace,
        "scenario": env.scenario.manifest(),
    }
