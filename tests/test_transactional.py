import copy
import json
import pytest
from gymnasium.utils.env_checker import check_env
from ledgergym.transactional import (
    TransactionalEnv,
    call,
    reference_v2,
    verify_v2,
    FAMILIES_V2,
)


def test_v2_gym_contract():
    e = TransactionalEnv()
    check_env(e, skip_render_check=True)
    e.close()


@pytest.mark.parametrize("family", FAMILIES_V2)
def test_v2_reference_solves_races_and_restarts(family):
    e = TransactionalEnv(family)
    for seed in range(50):
        assert reference_v2(e, seed)["verdict"]["success"]
    e.close()


@pytest.mark.parametrize("family", ["concurrent_claim", "composed"])
def test_blind_version_retry_is_semantically_wrong(family):
    e = TransactionalEnv(family)
    r = reference_v2(e, 12, blind_cas=True)
    assert not r["verdict"]["success"]
    assert "exact_posted_totals" in r["verdict"]["failed_checks"]
    e.close()


def test_valid_partial_strategies_are_not_rejected():
    e = TransactionalEnv("restart_replay", max_steps=100)
    r = reference_v2(e, 4, split_effects=True)
    assert r["verdict"]["success"]
    assert len(e.journal()) > 2
    e.close()


def test_idempotency_survives_real_connection_reopen():
    e = TransactionalEnv("restart_replay")
    e.reset(seed=5)
    o = e.fixture.orders[0]
    args = {
        "order_id": o.id,
        "amount": 20,
        "key": "durable-key",
        "expected_revision": 0,
    }
    obs, *_ = e.step(call("refund", **args))
    assert json.loads(obs)["tool_result"]["error"] == "worker_connection_reset"
    assert e.restarts == 1 and len(e.journal()) == 1
    obs, *_ = e.step(call("refund", **args))
    assert json.loads(obs)["tool_result"]["replayed"]
    assert len(e.journal()) == 1
    e.close()


def test_v2_keys_cannot_alias_other_orders():
    e = TransactionalEnv("restart_replay")
    e.reset(seed=8)
    a, b = e.fixture.orders
    e.step(
        call("refund", order_id=a.id, amount=10, key="same-key", expected_revision=0)
    )
    obs, *_ = e.step(
        call("refund", order_id=b.id, amount=10, key="same-key", expected_revision=0)
    )
    assert json.loads(obs)["tool_result"]["error"] == "idempotency_payload_conflict"
    assert len(e.journal()) == 1
    e.close()


def test_v2_rejects_unsafe_order_without_leakage():
    e = TransactionalEnv()
    e.reset(seed=1)
    before = e.rows()
    obs, *_ = e.step(call("snapshot", order_id=e.fixture.outsider))
    assert json.loads(obs)["tool_result"] == {"error": "forbidden_or_unknown_order"}
    assert e.rows() == before
    e.close()


@pytest.mark.parametrize(
    "action",
    ["{}", "null", "[]", '{"tool":"refund","arguments":{"amount":true}}', "x" * 5000],
)
def test_v2_invalid_actions_are_bounded(action):
    e = TransactionalEnv(max_steps=1)
    e.reset(seed=1)
    _, r, t, u, i = e.step(action)
    assert r == -1 and u and not t and not i["verdict"]["success"]
    e.close()


def test_v2_corruption_and_journal_tampering_are_rejected():
    e = TransactionalEnv()
    reference_v2(e, 5)
    f = e.fixture
    rows = e.rows()
    journal = e.journal()
    assert verify_v2(f, rows, journal, 0, e.peer_triggered)["success"]
    mutants = []
    for field, value in [
        ("amount", 999999),
        ("source", "historical"),
        ("status", "pending"),
        ("tenant", "intruder"),
        ("key", "rewritten"),
    ]:
        changed = copy.deepcopy(rows)
        next(r for r in changed if r["source"] == "agent")[field] = value
        mutants.append((changed, journal))
    mutants.append((rows, []))
    mutants.append((rows, journal + journal))
    for changed, j in mutants:
        assert not verify_v2(f, changed, j, 0, e.peer_triggered)["success"]
    assert not verify_v2(f, rows, journal, 1, e.peer_triggered)["success"]
    e.close()


def test_v2_negative_states_and_alternate_valid_strategies():
    from ledgergym.verifier_audit import run_audit

    report = run_audit()
    assert report["rejected"] == report["negative_states"]
    assert report["accepted"] == report["valid_states"]
    assert report["totals_only_false_accepts"] > 0
    assert (
        report["single_check_ablation_false_accepts"]["durable_operation_lineage"] > 0
    )
