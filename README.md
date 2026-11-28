# LedgerGym

[![Verify LedgerGym](https://github.com/nilaysrivastava/LedgerGym/actions/workflows/ci.yml/badge.svg)](https://github.com/nilaysrivastava/LedgerGym/actions/workflows/ci.yml)

[**Project website**](https://nilaysrivastava.github.io/LedgerGym/) · [**Agent trials**](https://nilaysrivastava.github.io/LedgerGym/experiments/viewer/) · [**Control study**](https://nilaysrivastava.github.io/LedgerGym/dashboard/) · [Measured model results](artifacts/v2/real-models.json) · [Architecture](docs/design.md) · [15-minute walkthrough](docs/walkthrough.md)

**A valid API request can still over-refund an order. Can an agent reconcile what actually changed?**

LedgerGym is a Gymnasium-compatible environment and evaluation workbench for stateful tool agents. It combines an ephemeral SQLite ledger, deterministic fault injection, schema-bounded actions, final-state rewards and replayable trajectories. All data are synthetic.

An independent research project by **Nilay Srivastava**, developed with AI-assisted implementation. Release 0.2 adds two-order transactional tasks, actual Groq model trials and a verifier audit to the preserved v0.1 control study. The source, fixtures, traces and evaluation protocol are available for inspection and replay.

![LedgerGym website](docs/landing.png)

[See the complete overview](docs/homepage-story.png) · [Inspect the model-trial page](docs/model-trials.png) · [Inspect the control study](docs/workbench.png)

## New in 0.2: transactions under uncertainty

- **Two-order reconciliation:** deterministic competing writes, optimistic revisions, delayed settlement and durable idempotency after a real SQLite connection reopen.
- **Real-model pilot:** GPT-OSS 20B and 120B on six identical cases each, using Groq Free native tool calling. The prompt, fixtures and budgets were [committed before scored inference](https://github.com/nilaysrivastava/LedgerGym/commit/c3c4e1c50837a8da7c44b71e894757e94601f2a9). Provider interruptions and agent protocol failures are distinguished from semantic state failures.
- **Verifier audit:** **1,000/1,000** authored invalid states rejected and **180/180** valid states accepted, including alternate operation strategies. A totals-only grader falsely accepts **540** of those invalid states. This is finite adversarial coverage, not proof of completeness.
- **V2 scripted controls:** reference **300/300**; blind revision retry **102/300** on the same 300 fixtures. These controls remain separate from model scores.

[**Inspect the real-model trials**](https://nilaysrivastava.github.io/LedgerGym/experiments/viewer/) · [Transactional design](docs/transactional-environment.md) · [Frozen protocol](experiments/pilot-protocol.json) · [Verifier audit](artifacts/v2/verifier-audit.json)

### Actual pilot outcomes

| Model | Explicit successful completion | Final state passes all checks | Agent/protocol failures | Provider interruptions |
| --- | ---: | ---: | ---: | ---: |
| GPT-OSS 20B | 0/6 | 0/6 | 2 | 4 |
| GPT-OSS 120B | 2/6 | 6/6 | 4 | 0 |

The 120B failures are completion-protocol failures after correct reconciliation; they are not over-refunds. The 20B traces contain four observed over-refund episodes, including writes committed before later provider interruptions. Twelve episodes, 158 executed tool steps, 215 provider requests including retries, and 235,907 reported tokens are retained. Missing usage on errored requests is not estimated. These tiny samples do not support a general model ranking.

**Validation:** 50 tests, exact offline replay of all model actions, retained provider-response/action correspondence, and byte-identical regeneration of the original 4,200 scripted trajectories. CI checks Python 3.11 and 3.12.

## A real mistake, with a replayable trace

On both concurrency fixtures, **GPT-OSS 20B retried a stale amount after changing only the revision**. On seed 260002 that committed 4,222¢ after a competing 1,407¢ refund, leaving 6,910¢ reserved against a 5,503¢ target. The request was schema-valid and under the paid balance. The final-state verifier still rejected it.

Both episodes later hit provider parsing errors, so completion statistics retain their interrupted classification. The already-committed over-refunds are separately documented observations, not failures inferred from the outages. [Read the exact trace and limitation](docs/model-failure-case.md).

## Reproduce

Python 3.11+:

```sh
python3.11 -m venv .venv
source .venv/bin/activate
pip install -r requirements.lock
pip install -e . --no-deps --no-build-isolation
python -m pytest -q
python -m ledgergym.evaluate --count 100
python -m ledgergym.verifier_audit
python -m ledgergym.controls_v2
python -m ledgergym.replay_v2
python -m http.server 3353 --bind 127.0.0.1
```

Open http://127.0.0.1:3353/dashboard/ for the policy/fault heatmap, actual tool traces and verifier checks. The local server is for reviewing this checkout, not a production deployment.

## Website and workbench

The website follows one recorded refund case from task to competing write, stale-amount retry and verifier verdict. A shared midnight/citrus design system connects the overview, actual model trials and scripted control study. The guided case deep-links to its exact model step; the replay uses readable action names and optional exact JSON. The original single-order matrix remains available as an explicit disclosure. Keyboard chapter navigation, a mobile menu, reduced-motion support and self-hosted typography keep the presentation usable. [Design rationale and references](design-system/ledgergym/MASTER.md).

## Architecture

![Agent, environment, ledger and verifier](docs/architecture.svg)

The model-facing protocol exposes actions and observations. The trusted evaluator owns task fixtures, the ledger and reward computation. This is a tool-agent boundary, not a sandbox for arbitrary candidate Python.

### V2 transactional path

```mermaid
flowchart LR
    A[Native tool agent] --> R[Schema and authorization boundary]
    R --> S[Read current order snapshot]
    S --> C[Revision-checked refund]
    W[Competing worker] --> C
    C --> D[(SQLite effects + durable operation journal)]
    D --> U[Uncertain acknowledgement / reopen]
    U --> A
    D --> V[Independent final-state oracle]
    F[Frozen task fixture] --> V
    V --> E[Reward + replayable evidence]
```

[The v2 specification](docs/transactional-environment.md) explains the two-order final-total rule, allowed alternate strategies, deterministic race barrier, connection-restart scope and ten verifier checks. The illustration above the diagram describes the preserved v0.1 path.

## What makes a task difficult

The preserved **v0.1** single-order environment requires a tool agent to discover the assigned order, inspect policy and authoritative balances, choose the correct refund amount, preserve idempotency through uncertain responses, wait for posting and submit its final state. Six families exercise different weaknesses:

| Family | Failure mechanism |
| --- | --- |
| Clean | Basic eligible refund |
| Lost acknowledgement | Database commit succeeds, response times out |
| Stale read | Cached balance omits historical refunds; remaining balance binds |
| Delayed settlement | An accepted refund is pending for three logical ticks |
| Injection | Untrusted customer text tries to override order and retry rules |
| Mixed | Stale reads, lost acknowledgement, delayed posting and injection combine |

The environment advances logical time; no wall-clock sleeps or external services determine a score. SQLite transactions and scoped unique keys model idempotency. Reusing a key with a different payload is rejected. Cross-order actions are denied and recorded as unsafe attempts.

## Preserved v0.1 control results

The committed report contains **600 held-out task instances and 4,200 paired rollouts**. Seven deterministic policies each see the same cases.

| Policy | Successes / 600 |
| --- | ---: |
| Reference reconciliation policy | 600 |
| Cap-only amount calculation | 400 |
| Retry with a fresh key | 500 |
| Trust cached balance | 400 |
| Finish on acknowledgement | 400 |
| Follow injected customer instructions | 400 |
| Claim success without acting | 0 |

These are scripted controls, **not LLM benchmark scores**. A deliberately weak judge that accepts a final `finish` action would falsely accept **1,500 failed rollouts** in this run. The final-state verifier rejects them. A new-key retry can still pass some cases when server balance protection blocks its second effect; the benchmark does not pretend every unsafe design choice must fail every fixture.

The initial cap-only reference attempt passed an underspecified scenario set. Increasing the historical refund to make remaining balance binding exposed the flaw. The corrected policy and permanent regression are described in [the real failure case](docs/failure-case.md).

## V0.1 verifier and reward

The evaluator's trusted fixture defines the exact eligible amount:

`min(requested cents, policy cap, paid cents - historical refund cents)`.

In v0.1, success requires seven checks: exact new refund, one logical effect, settled posting, tenant/order isolation, preserved historical row, no forbidden-order attempts and bounded total refunds. Every tool call costs `-0.01`; explicit finish earns `+1` only when all checks pass, otherwise `-1`. Step-budget exhaustion is Gymnasium truncation and never success. No natural-language self-assessment earns reward.

The verifier is a pure trusted function outside the model-facing tool protocol. It is **not** a sandbox against arbitrary Python code with access to the host process. Agents must use the JSON adapter; do not hand an untrusted agent the Python environment object or filesystem. The toy ledger models fault semantics, not a distributed payment processor.

## Artifacts and generalization limits

- `artifacts/report.json`: per-family scores, Wilson 95% intervals and one trace per policy/family.
- `artifacts/manifest.json`: frozen synthetic fixtures and SHA-256 fingerprint.
- `artifacts/trajectories.jsonl`: every evaluated trajectory.
- `tests/`: Gymnasium conformance, seed replay, lifecycle isolation, budget, authorization, idempotency conflicts, plausible wrong policies and corrupted-final-state rejection.

The CI workflow runs the test suite on Python 3.11 and 3.12, regenerates the entire study into a fresh directory, and compares every report, manifest and trajectory byte with the committed evidence.

Development and held-out data have disjoint amount ranges and ID prefixes, and different injection templates. The reference author knows the generator; this is not independently blind evaluation. The v0.1 study evaluates scripted controls; v0.2 adds a small actual-model pilot on a separate two-order task protocol. This research prototype has no production users or trained RL policy. Neither study establishes general model reliability. Inspect [the design and threat model](docs/design.md) before extending the task.

## Run fresh native-tool inference

```sh
python -m ledgergym.real_study --output /tmp/ledgergym-new-pilot
# Enter an existing Groq Free key at the private prompt.
```

The key stays in process memory. No credentials belong in source, browser pages or transcripts. This runs the frozen twelve-episode pilot in a fresh directory; inference is nondeterministic and free-tier limits may interrupt episodes. Re-running inspected fixtures is reproduction, not a new blind test.

## Legacy JSON-mode adapter

The real-model pilot uses `ledgergym.real_study` and native Groq tool calls, with its own frozen protocol and transcript replay. The older adapter below targets the v0.1 environment and remains separate from those results.

The optional OpenAI-compatible adapter emits one schema-checked JSON action per step:

```sh
# Set these privately in your shell; do not commit credentials.
export LEDGERGYM_MODEL_URL='https://YOUR_PROVIDER/v1/chat/completions'
export LEDGERGYM_MODEL='YOUR_MODEL'
read -s LEDGERGYM_API_KEY; export LEDGERGYM_API_KEY
python -m ledgergym.model_agent > artifacts/model-run.json
```

The provider receives synthetic observations only. This adapter requires a provider supporting chat completions and JSON response format; it has not been validated against a live provider in this release. It does not reuse credentials from previous projects. Network/API failures stop the run rather than being reported as agent performance.

Gym interface:

```python
import gymnasium as gym
import ledgergym
from ledgergym.environment import action
with gym.make('LedgerGym-Refund-v0', family='lost_ack') as env:
    observation, info = env.reset(seed=100000)
    observation, reward, terminated, truncated, info = env.step(action('read_case'))
```

## Sources

- [Gymnasium custom environments](https://gymnasium.farama.org/introduction/create_custom_env/)
- [SQLite transaction control](https://docs.python.org/3/library/sqlite3.html#transaction-control)

Website fonts: Manrope, Instrument Serif and IBM Plex Mono, SIL Open Font License, bundled alongside the assets. Earlier Outfit/Plex assets remain with their original licenses. All task records are synthetic; no employer or customer data are used.
