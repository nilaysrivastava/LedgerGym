# A real failure observed while building LedgerGym

The initial AI-assisted reference policy computed `min(requested, policy_cap)`. Its tests passed because the first fixtures never made remaining refundable balance the binding limit. With a historical refund of only 20% and a policy cap of 50%, that branch was effectively untested.

During review, I changed stale/mixed fixtures to include a historical refund of 60% of the paid amount. The eligible amount then becomes the remaining 40%, even though the customer requests 80% and policy allows 50%. The cap-only policy tries to refund too much. Server balance validation rejects it; the correct final state is never reached. The `cap_only` control now fails all 100 held-out stale-read cases and all 100 mixed cases.

The fix reads paid amount and an authoritative ledger, subtracts already-refunded cents, then applies both request and policy caps. The seven final-state checks grade actual effects; a successful tool call or polished finish message cannot conceal an incorrect amount.

This is a useful small coding-agent challenge: patch `refund_amount(requested, policy_cap, paid, authoritative_refunded)` and its caller, keeping all amounts as integer cents. Include stale cache input, exact-boundary refunds, partial prior refunds and requests over the remaining balance. Require tests that fail on `min(requested, policy_cap)`, `paid - cached_refunded`, and float-based rounding. A good patch must also preserve the same idempotency key across an uncertain acknowledgement.

This failure was observed in this project's development on 28 November 2026; it is not attributed to an employer, historical production incident or proprietary model benchmark. The `cap_only` control preserves the defective strategy for replay.
