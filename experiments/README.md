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
python -m ledgergym.controls_v2
python -m ledgergym.replay_v2
```

The committed model transcripts can be replayed without an API key. Fresh inference is nondeterministic and provider/model versions may change. To run fresh inference, use `python -m ledgergym.real_study --output /tmp/ledgergym-new-pilot` and enter an existing Groq Free key at the private terminal prompt. The key stays in process memory; the runner refuses to overwrite evidence. It preserves the exact frozen prompt and fixtures, but an evaluation repeated after examining these cases is a reproduction, not an unseen test. Synthetic data only is sent to Groq. This study does not train an RL policy and has no production users.

## Measured pilot result

GPT-OSS 20B: 0/6 explicit successes, 0/6 valid final states, 2 agent/protocol failures and 4 provider interruptions. GPT-OSS 120B: 2/6 explicit successes, 6/6 valid final states, 4 completion-protocol failures and no provider interruptions. The 20B traces contain four over-refund episodes. The run retained 158 tool steps, 215 requests including retries and 235,907 reported tokens. Failed provider requests can lack usage, so reported tokens are not a billing estimate.

See [the concrete failure](../docs/model-failure-case.md), [source provenance](../artifacts/v2/provenance.json), [post-run state analysis](../artifacts/v2/failure-analysis.json) and [the complete report](../artifacts/v2/real-models.json).
