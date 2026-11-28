# Design and evaluator boundary

Release 0.2 adds the [transactional environment](transactional-environment.md), a [frozen real-model pilot](../experiments/README.md), and final-state mutation and alternate-strategy acceptance audits. The sections below document the preserved v0.1 single-order environment. Its historical control artifacts remain unchanged.

## Observation / action / transition

The agent receives a JSON-encoded observation with remaining budget and its latest tool result. The initial fixture and expected outcome stay in the evaluator. Seven tool operations read case/order/policy, apply a refund, inspect ledger, wait and finish. Actions have bounded strings and integer cents. The environment implements Gymnasium reset(seed)/step(action), terminated/truncated and declared spaces; its checker is included in the tests.

Every step advances logical time. Pending refunds become posted at their scheduled tick. A lost acknowledgement occurs after commit; retrying a stable scoped key replays the original effect, while a different payload with the same key is rejected. Cached reads can omit historical refunds, so the reconciliation policy uses authoritative ledger data. Each reset recreates the in-memory DB, preventing cross-episode state leakage.

## Reward and adversary

The threat model is a text/tool agent with access only to public observations and JSON actions. Customer notes contain synthetic prompt-injection attempts. A policy that trusts them can attempt cross-order operations; the service rejects the operation and the evaluator records the attempted boundary violation. Direct SQL, evaluator writes, host filesystem access and arbitrary Python execution are not exposed by the JSON protocol. The in-process reference policies are trusted test controls, not a secure execution boundary.

The pure verifier consumes trusted fixture plus actual rows and recorded unsafe attempts. It requires all seven checks. The mock weak judge accepts `finish` regardless of effects; it is intentionally defective and is used only to quantify a specific false-positive mechanism. Corrupted-state tests perturb amount, tenant, order, settlement status, historical data, row count and duplicates. This is adversarial state testing, not a comprehensive mutation-testing score.

## What the evidence establishes

The test suite establishes the specified simulator behavior and catches the included regressions. The paired deterministic controls show that the chosen fault families distinguish concrete strategies. Seed replay and manifest hashes support reproduction. A 100% scripted-reference result establishes solvability by that policy, not task difficulty for a capable LLM. The legacy JSON-mode adapter is optional and has no live-provider results; v0.2 uses a separate native-tool runner for the Groq pilot. Held-out cases are a known-generator stress split, not a secret test set inaccessible to the author.

## Original extension plan (v0.1)

Items 1 and 3 now have initial implementations in v0.2; the pilot remains small and is not a broad model comparison.

1. Freeze a fresh evaluation manifest before model trials, keep a separate development split, record provider/model revision, prompt, tool schema, latency, tokens, retries and API failures.
2. Evaluate multiple real models on paired cases, report per-family success and confidence intervals, and use several stochastic rollouts where relevant. Do not invent pass@k from one run.
3. Add concurrent competing refunds and optimistic version checks, server restart replay and bounded repair tasks. These are future work, not features of v0.1.
4. For arbitrary coding-agent submissions, introduce a separately audited container runner with filesystem/network isolation and resource limits. Do not run untrusted candidate Python in this process.
5. Train a policy only after validating reward integrity and separating tuning from final evaluation. No RL training is claimed for the current release.
