import json
from pathlib import Path
from ledgergym.real_study import protocol
from ledgergym.replay_v2 import replay


def test_pilot_protocol_matches_frozen_json():
    assert json.loads(
        Path("experiments/pilot-protocol.json").read_text()
    ) == json.loads(json.dumps(protocol()))


def test_committed_real_model_episodes_replay_exactly():
    path = Path("artifacts/v2/real-models.json")
    if not path.exists():
        # Before the first inference run there are no real results to replay.
        return
    report = json.loads(path.read_text())
    assert len(report["episodes"]) == 12
    for record in report["episodes"]:
        replay(record)


def test_failure_analysis_matches_committed_actions():
    from ledgergym.analyze_v2 import analyze

    report_path = Path("artifacts/v2/real-models.json")
    if not report_path.exists():
        return
    expected = json.loads(Path("artifacts/v2/failure-analysis.json").read_text())
    assert analyze(json.loads(report_path.read_text())) == expected
    assert all(r["reference_success"] for r in expected["same_fixture_reference"])
