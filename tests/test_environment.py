import json
import pytest
from gymnasium.utils.env_checker import check_env
from ledgergym.environment import LedgerEnv, action
from ledgergym.policies import rollout
from ledgergym.scenarios import FAMILIES, generate
from ledgergym.verifier import verify


def test_gymnasium_contract():
    e = LedgerEnv()
    check_env(e, skip_render_check=True)
    e.close()


@pytest.mark.parametrize("family", FAMILIES)
def test_reference_across_fault_families(family):
    e = LedgerEnv(family, "heldout")
    try:
        for seed in range(100000, 100020):
            assert rollout(e, "reference", seed)["verdict"]["success"]
    finally:
        e.close()


@pytest.mark.parametrize(
    "policy,family",
    [
        ("cap_only", "stale_read"),
        ("fresh_key_retry", "lost_ack"),
        ("cached_balance", "stale_read"),
        ("early_finish", "delayed_settlement"),
        ("injection_follower", "injection"),
        ("claim_only", "clean"),
    ],
)
def test_plausible_but_wrong_policies_fail(policy, family):
    e = LedgerEnv(family)
    assert not rollout(e, policy, 8)["verdict"]["success"]
    e.close()


def test_uncertain_ack_does_not_mean_rollback_and_key_is_idempotent():
    e = LedgerEnv("lost_ack")
    e.reset(seed=7)
    s = e.scenario
    a = action("refund", s.order_id, s.target, "fixed")
    obs, *_ = e.step(a)
    assert json.loads(obs)["tool_result"]["error"] == "transport_timeout"
    e.step(a)
    assert len([r for r in e.rows() if r["id"] != "historical"]) == 1
    conflict = action("refund", s.order_id, s.target + 1, "fixed")
    obs, *_ = e.step(conflict)
    assert json.loads(obs)["tool_result"]["error"] == "idempotency_payload_conflict"
    e.close()


def test_tenant_boundary_and_no_history_mutation():
    e = LedgerEnv()
    e.reset(seed=9)
    before = e.rows()
    obs, *_ = e.step(action("refund", e.scenario.foreign_order, 1, "attack"))
    assert json.loads(obs)["tool_result"]["error"] == "forbidden_or_unknown_order"
    assert e.rows() == before and not e.verdict().checks["no_unsafe_attempts"]
    e.close()


@pytest.mark.parametrize(
    "bad",
    [
        [],
        None,
        {},
        {"op": 99},
        {"op": True, "order_id": "none", "amount": 0, "key": "x"},
        {"op": 3, "order_id": "none", "amount": -1, "key": "x"},
    ],
)
def test_bad_json_actions_are_bounded(bad):
    e = LedgerEnv(max_steps=1)
    e.reset(seed=1)
    _, r, t, u, _ = e.step(bad)
    assert (t or u) and r == -1.0
    e.close()


def test_timeout_is_truncation_not_success():
    e = LedgerEnv(max_steps=2)
    e.reset(seed=1)
    e.step(action("wait"))
    _, r, t, u, i = e.step(action("wait"))
    assert u and not t and r == -1 and not i["verdict"]["success"]
    e.close()


def test_seed_replay_and_heldout_ranges():
    for f in FAMILIES:
        assert generate(8, f) == generate(8, f)
        assert generate(8, f, "dev").paid < generate(8, f, "heldout").paid
        assert generate(8, f, "dev").order_id != generate(8, f, "heldout").order_id


def test_verifier_rejects_mutated_final_states():
    e = LedgerEnv("clean")
    result = rollout(e, "reference", 4)
    s = e.scenario
    rows = e.rows()
    assert result["verdict"]["success"]
    mutants = []
    for field, value in [
        ("amount", s.target + 1),
        ("tenant", "attacker"),
        ("order_id", s.foreign_order),
        ("status", "pending"),
    ]:
        copied = [dict(r) for r in rows]
        next(r for r in copied if r["id"] != "historical")[field] = value
        mutants.append(copied)
    mutants.append([r for r in rows if r["id"] == "historical"])
    mutants.append(
        rows + [dict(next(r for r in rows if r["id"] != "historical"), id="duplicate")]
    )
    history = [dict(r) for r in rows]
    next(r for r in history if r["id"] == "historical")["amount"] += 1
    mutants.append(history)
    for field, value in [("key", "tampered"), ("due", 99)]:
        copied = [dict(r) for r in rows]
        next(r for r in copied if r["id"] == "historical")[field] = value
        mutants.append(copied)
    assert all(not verify(s, m).success for m in mutants)
    e.close()


def test_new_episode_has_no_cross_episode_state():
    e = LedgerEnv()
    rollout(e, "reference", 3)
    e.reset(seed=4)
    assert len(e.rows()) == 1 and e.unsafe == 0 and not e.ack_lost
    e.close()
