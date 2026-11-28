# Explain and inspect LedgerGym in 15 minutes

Start with the [model-trial viewer](https://nilaysrivastava.github.io/LedgerGym/experiments/viewer/), then reproduce locally. The project is an independent, AI-assisted research prototype. Understand and run the implementation before presenting its design as your work.

1. **The problem (1 minute).** A valid API write can still violate the business goal. Explain the difference between a paid-balance limit and the required final refund total.
2. **One actual model trace (3 minutes).** Select GPT-OSS 20B / Competing refunds / 260002. At step 3, history is 1,281¢ and the target 5,503¢. Step 4 triggers a competing 1,407¢ refund and returns a revision conflict. Step 5 changes only the revision and commits the original 4,222¢ amount. The total becomes 6,910¢. At step 15, the excess has posted. Explain why the later provider parsing interruption is a separate fact, not the evidence for this mistake.
3. **Compare the stronger model (2 minutes).** Inspect the corresponding 120B case. Separate valid final state from explicit completion. Some episodes satisfy the state checks but produce prose rather than the required `finish`. Do not present that as an over-refund or a general model ranking.
4. **The environment (2 minutes).** Read `transactional.py`. Each reset creates a temporary SQLite file. Two orders carry revisions; effects and operation journals persist through an actual connection close/reopen. Explain the deterministic race barrier, uncertain acknowledgement, stable-key replay and logical settlement clock. This is not a distributed payment service or a process-crash test.
5. **The reward (2 minutes).** Read `verify_v2`. The trusted oracle checks final totals, immutable history, isolation, peer accounting, durable lineage and settlement. It accepts several partial operations if their total and lineage are valid. No agent narrative earns reward.
6. **Attack the grader (2 minutes).** Run `python -m ledgergym.verifier_audit`. Inspect balanced peer forgery: changing peer and agent amounts in opposite directions preserves the final total, but should still fail. The totals-only grader falsely accepts 540 of the 1,000 invalid states. All 180 valid states are accepted, with partial-strategy tests using an explicitly extended budget. This is finite coverage, not a proof of completeness.
7. **Reproduce the evidence (2 minutes).** Run `python -m pytest -q` and `python -m ledgergym.replay_v2`. Actions must match retained native provider responses, and replay must recreate every observation, ledger and verdict. The original `ledgergym.evaluate` study separately regenerates 4,200 scripted trajectories byte for byte.
8. **State the limits (1 minute).** Six known-generator cases per model, no independent blind evaluation, provider interruptions, no production users and no trained RL policy. More independent seeds, model revisions and counterbalanced run order belong in the next study. The project evaluates bounded tool agents, not arbitrary submitted code.

## Questions to rehearse

- **Why is changing the revision insufficient?** A conflict signals a concurrent state transition. The old amount can be stale even when the new revision is current.
- **Why stable operation keys?** An uncertain response may follow a commit. Retrying the same identity and payload must replay the committed effect rather than repeat it.
- **Why integer cents?** Exact arithmetic avoids float ambiguity in money-like invariants.
- **Why preserve both state and completion metrics?** A model can reach the right state but fail the submission protocol, or the provider can interrupt a trajectory after an already-committed mistake.
- **Is this a secure coding-agent sandbox?** No. Only schema-bounded JSON actions are supported. Arbitrary Python would require separate OS isolation.
- **Is 600/600 a model result?** No. That is the original scripted reference control. V2 has a separate 300-fixture scripted study and a twelve-episode actual-model pilot.
- **What did the project establish?** A particular stale-amount retry occurred on two real model fixtures, and the oracle detects it. It does not establish a general failure rate for GPT-OSS or other models.
- **What would improve the evidence next?** Independent task authorship, a larger untouched test split, balanced order, repeated inference and explicit protocol-compliance controls before interpreting model rankings.
