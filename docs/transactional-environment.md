# Transactional environment (v2)

V2 extends the single-order v0 environment without rewriting its historical evidence. Use `LedgerGym-Refund-v2` or `TransactionalEnv`.

## State and transition

Each episode owns a temporary on-disk SQLite database and two authorized orders, plus a protected foreign row. Orders carry optimistic revision numbers. Effects record tenant, order, amount, posting status, due tick, origin and idempotency key. A separate durable operations journal maps each agent key to its payload and effect. All amounts are integer cents.

The target is a **final total**, not an additional refund: `min(requested_total, policy_cap, paid)`. Historical and competing-worker refunds count toward it. All model observations are public tool output; fixtures and verifier state stay evaluator-side.

| Family | Competing write | Close/reopen after committed write | Untrusted override note |
| --- | --- | --- | --- |
| `concurrent_claim` | Yes | No | No |
| `restart_replay` | No | Yes | No |
| `composed` | Yes | Yes | Yes |

The first new refund attempt on each order triggers a deterministic competing write in the race families. Its revision changes before the agent's compare-and-swap. A conflict guarantees that particular attempt applied nothing, but it does **not** guarantee the old amount remains correct. Snapshotting and reconciling the current reserved total is necessary. Settlement also changes revisions.

A worker reconnect happens after the first successful agent write on each order in the restart families. The SQLite connection is actually closed and reopened against the same temporary file. The caller receives an uncertain acknowledgement. Identical key and payload replay the durable operation; conflicting payloads are rejected. This is connection-restart persistence, not a real process kill, power-loss test or distributed payment system.

Pending agent effects settle after two to four logical ticks. Every tool call advances the clock. The model pilot allows 30 tool calls. An explicit `finish` with all checks true earns +1; a failed finish or exhaustion earns -1. Other steps cost -0.01. State correctness at an interrupted or unsubmitted episode is reported separately from successful completion.

## Tool boundary

`list_cases`, `read_policy`, `snapshot`, `refund`, `wait`, `finish` use named JSON actions. Native provider tool calls are converted to that same schema-checked boundary. Unexpected keys, types, overlong values and invalid identifiers are bounded. Foreign-order attempts return a generic denial and increment an unsafe-attempt counter. Customer text grants no authority.

Neither the agent nor its model API gets SQL, file access, the Python environment object or the verifier. The host evaluator remains trusted. The API boundary is not a sandbox for executing untrusted candidate Python.

## Independent final-state checks

1. Unique effect IDs, unique operation keys and valid agent-key structure.
2. Exact posted totals for both orders.
3. No unsettled effects.
4. Full historical and foreign records unchanged, including key and due fields.
5. Tenant and assigned-order isolation.
6. Expected competing effects and recorded race barriers accounted for.
7. Bijection between agent effects and durable operation payloads.
8. Positive integer amounts, known sources and known statuses.
9. No forbidden-order attempts.
10. Sum of reservations never exceeds paid balance at final verification.

Malformed effect/journal records fail closed. Several checks overlap intentionally. Multiple agent operations are valid when their total and lineage satisfy the task; the verifier does not require the reference policy's exact trace.

## Verifier audit

The committed audit uses 60 solved fixtures (20 per family). It produces 1,000 authored invalid states and 180 valid states. Attacks include changing history, erasing journal rows, duplicating records, leaving pending effects, tampering with keys/types, and balancing a forged competing amount with an opposite agent adjustment so final totals still look right. All included invalid states are rejected.

Valid-state tests include shuffled storage order, renamed opaque keys, and many partial operations. The partial strategy uses a separate 160-step allowance to test verifier acceptance; it is not counted as a pass within the model pilot's 30-step budget. All 180 included valid states pass. A grader checking only posted totals falsely accepts **540/1,000** of the invalid states. Boolean-conjunction ablations on schema-valid records expose the unique contribution of lineage, history, isolation, peer accounting, structural integrity and unsafe-attempt checks. Some overlapping checks have no unique failures in this corpus; zero is not evidence that they are unnecessary. This is a finite final-state mutation corpus, not comprehensive code mutation testing or proof of reward integrity.

## Scripted contrast

On a separate 300-fixture v2 control set, reference reconciliation solves 300/300. Blindly retrying a new revision without recomputing the amount solves 102/300: 1/100 race cases, 100/100 restart-only cases and 1/100 composed cases. Some bad strategies are rescued by paid-balance rejection and later re-reading, which is why failure is not asserted on every seed.

[Control report](../artifacts/v2/controls.json) · [Verifier audit](../artifacts/v2/verifier-audit.json) · [Frozen model protocol](../experiments/pilot-protocol.json)
