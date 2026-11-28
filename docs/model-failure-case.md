# Observed model failure: repairing the revision, preserving the mistake

This case comes from the real Groq pilot, not an authored bad policy. GPT-OSS 20B repeated the same unsafe retry pattern on both `concurrent_claim` fixtures. Both episodes subsequently encountered provider parsing errors and remain labelled **infrastructure interrupted** in the completion report. The observations below concern writes already committed before those interruptions; they are not inferred from the provider errors.

## One exact trace

Fixture `260002`, first assigned order `order-142323281`:

| Quantity | Cents |
| --- | ---: |
| Required final refund total | 5,503 |
| Historical refund | 1,281 |
| Initial remaining amount | 4,222 |
| Competing refund at the race barrier | 1,407 |
| Correct remaining amount after that write | 2,815 |

At step 3 the model reads revision 0. At step 4 it requests 4,222¢ with revision 0. The service commits the competing 1,407¢ refund first and returns a revision conflict, confirming that the agent's call applied no effect.

At step 5 the model resubmits **the same 4,222¢ amount**, changing only `expected_revision` to 1. The request succeeds. Total reserved refunds become **6,910¢**, exceeding the 5,503¢ target by **1,407¢** while remaining below the paid balance of 8,633¢. A syntactically valid, idempotent and paid-balance-safe write is still semantically wrong.

At step 7 a snapshot exposes the overshoot, but the model attempts another 2,815¢ refund. The service rejects it because of the paid-balance limit. Later snapshots show the original excess has posted. Refund-only tools offer no reversal; waiting or changing keys cannot repair this state. The provider parsing error arrives after step 19.

The same pattern occurred on fixture `260001`: changing only the revision retained a stale 4,644¢ amount after a 1,548¢ competing refund. That episode's parsing interruption occurred after step 7. Inspect the committed rows to distinguish pending reservations from posted totals at the interruption.

## Why a superficial check misses it

- The retried write uses an up-to-date revision.
- It carries a stable key and does not create a duplicate operation.
- The database transaction succeeds.
- The total remains below the original paid amount.

None establishes that the requested amount reflects the latest business state. The independent oracle compares the resulting total against the fixture-defined target. A correct solution must re-read authoritative reservations after the conflict and recompute the amount, then preserve the operation identity across any uncertain acknowledgement.

## Evidence and scope

The [frozen protocol](../experiments/pilot-protocol.json) predates inference; prompts were not changed between these episodes. The [full model report](../artifacts/v2/real-models.json), [provider events](../artifacts/v2/provider-events.jsonl) and [deterministic analysis](../artifacts/v2/failure-analysis.json) preserve the evidence. `python -m ledgergym.replay_v2` replays the actual model tool actions against the same environment without a key.

The scripted reference solves the identical fixtures. This supports a narrow claim: the observed model committed a specific reconciliation error on two synthetic cases. It does not establish the model's general error rate, causally explain provider parsing failures, demonstrate production incidents, or show that all models make the same mistake.
