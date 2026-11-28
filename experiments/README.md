# V2 pilot: freeze before inference

`pilot-protocol.json` fixes the prompt, native function schemas, twelve model/fixture pairs and budgets before the first scored inference. This is a descriptive pilot of two open-weight models served through Groq Free, not a frontier-model leaderboard or a blind independent benchmark.

Each model gets six episodes: three families × two seeds. Models are interleaved on each fixture. Temperature is zero, reasoning effort low, completion budget 4,096 tokens per response, and environment budget 30 tool calls. Tool choice is required: this measures execution through the provided interface, not whether the model elects to use tools. Responses, usage, latency, errors and tool observations are retained. Provider credentials are never included. Maximum 480 provider requests including bounded 429 retries and 1.5 million reported tokens. The free plan may interrupt the run. Transport and rate-limit errors are not scored as agent failures; native-tool generation failures are identified separately.

## Why the second environment exists

V1 isolates individual single-order failure modes. V2 composes two orders, optimistic revision checks, competing writes and durable operation journals. A competing refund commits at a deterministic barrier before the first agent write. Blindly replacing the revision while keeping the old amount can over-refund even though the API request is syntactically valid. Workers close and reopen a temporary SQLite connection after committing, before acknowledging. This tests durable idempotency across a connection restart; it is not a process-crash or distributed-systems simulator.

The independent state verifier accepts multiple partial operations. It checks exact final totals, settlement, immutable historical and foreign records, tenant isolation, peer accounting, durable lineage, record integrity, valid amounts, unsafe attempts and paid-balance conservation. The finite mutation audit attacks final-state checks and also tests acceptance of alternate valid strategies. It is not proof against all reward hacking. The Python implementation and grader are trusted; the JSON tool boundary is not an operating-system sandbox.

## Reproduction

```sh
python -m pytest -q
python -m ledgergym.verifier_audit
```

The committed model transcripts can be replayed without an API key. Fresh inference is nondeterministic and provider/model versions may change. Use an existing Groq Free key in memory via `run_study(api_key, root)` only in a fresh output directory; it refuses to overwrite evidence. Synthetic data only is sent to Groq. This study does not train an RL policy and has no production users.
