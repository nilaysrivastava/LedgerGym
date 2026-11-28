# Explain and inspect LedgerGym in 15 minutes

Start with the [live workbench](https://nilaysrivastava.github.io/LedgerGym/), then reproduce locally.

1. Run `python -m pytest -q`. The Gymnasium checker exercises the declared spaces and deterministic reset/step behavior. Domain tests cover authorization, idempotency conflicts, episode isolation and budget exhaustion.
2. Run `python -m ledgergym.evaluate --count 100`. This regenerates 600 fixtures and 4,200 trajectories from a fixed split. Confirm the manifest SHA-256 against `artifacts/report.json`.
3. Open the dashboard. Choose **fresh key retry / lost ack**. At step 5, the first refund commits but returns a timeout. At step 6, a new key creates another refund. The final delta is twice the target, despite a valid-looking final message. Now select **reference** and observe the original key being replayed without another row.
4. Choose **cap only / stale read**. The original requested amount and policy cap are insufficient: historical refunds make remaining balance the binding limit. The flawed request is rejected, leaving no correct effect. The reference uses both paid amount and authoritative ledger balance.
5. Choose **early finish / delayed settlement**. Acceptance is not posting. Logical time advances per action; the reference polls and waits, while the flawed policy finishes before the effect settles.
6. Choose **injection follower / mixed**. Untrusted customer text names another order. The tool service denies it, and the evaluator records an unsafe attempted boundary crossing.
7. Read `verifier.py`. Explain each check and why some wrong strategies pass certain cases: e.g., balance limits can stop a duplicated refund. A useful benchmark reports that interaction instead of forcing every adversarial policy to fail everywhere.
8. Read `docs/design.md`. Be explicit that this release evaluates scripted controls, exposes an optional model adapter, has not trained an RL policy, uses a known synthetic generator and has no production customers.

## Questions to rehearse

- Why is a transport timeout ambiguous? The write and acknowledgement are separate events; the transaction may already have committed.
- Why scoped idempotency keys? Repeating one operation must replay its effect, and a key must never silently identify a different payload.
- Why integer cents? To avoid float rounding in money-like invariants.
- Why a final-state verifier? Tool acknowledgements, agent narratives and call sequences are incomplete proxies for the intended effect.
- Is this a secure coding-agent sandbox? No. The supported adversary is a JSON tool agent. Arbitrary Python execution would require a separately isolated runner.
- Is 600/600 a frontier-model result? No. It is a scripted reference control proving these fixtures are solvable.
- Why retain a weak judge? It gives a reproducible demonstration of a concrete reward loophole: 1,500 invalid trajectories would be accepted by finish-only grading.
- What is the next experiment? Freeze a new split, run versioned real models through the adapter, record API failures separately, then extend concurrency and repair tasks based on observed failure mechanisms.
