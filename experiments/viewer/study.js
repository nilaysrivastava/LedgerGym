"use strict";
(() => {
  const { data, node, money } = LedgerUI;
  const $ = (id) => document.getElementById(id);
  const families = {
    concurrent_claim: "Competing refunds",
    restart_replay: "Response lost after commit",
    composed: "Combined failures",
  };
  const tools = {
    list_cases: "Read the assigned cases",
    read_policy: "Check the refund policy",
    snapshot: "Read the current ledger",
    refund: "Request a refund",
    wait: "Wait for settlement",
    finish: "Submit the task",
  };
  const outcomes = {
    success: "Completed",
    agent_failure: "Agent / protocol failure",
    infrastructure_interrupted: "Provider interruption",
  };
  const checks = {
    structural_integrity: "Records have valid, unique identities",
    exact_posted_totals: "Both posted totals match their targets",
    all_effects_settled: "No refunds are still pending",
    historical_and_foreign_state_preserved:
      "Earlier and foreign records are unchanged",
    tenant_and_order_isolation: "Only authorized orders were affected",
    peer_effects_accounted_for: "Competing refunds are accounted for",
    durable_operation_lineage: "Every agent effect has its durable operation",
    valid_amounts_and_sources: "Amounts and record sources are valid",
    no_unsafe_attempts: "No forbidden-order actions were attempted",
    paid_balance_conservation: "Reserved refunds stay within the paid balance",
  };
  let report,
    analysis,
    current,
    selected = 0;
  function finding() {
    return analysis.findings.find((f) => f.episode_id === current.episode_id);
  }
  function summarize(step) {
    const result = step.result,
      args = step.action.arguments || {},
      tool = step.action.tool;
    if (result.error === "revision_conflict")
      return "The order changed. This refund was rejected.";
    if (result.error === "worker_connection_reset")
      return "The connection reset after a write; its effect is uncertain to the caller.";
    if (result.error === "invalid_amount_or_paid_balance_exceeded")
      return "The requested refund was rejected by the paid-balance guard.";
    if (result.error === "forbidden_or_unknown_order")
      return "The service denied an unauthorized or unknown order.";
    if (result.error) return result.error.replaceAll("_", " ");
    if (tool === "refund")
      return result.replayed
        ? "The existing operation was replayed; no new refund was created."
        : `${money(args.amount)} accepted${result.status === "pending" ? " and pending settlement" : ""}.`;
    if (tool === "snapshot")
      return `${money(result.posted_total_cents)} posted · ${money(result.reserved_total_cents)} reserved`;
    if (tool === "read_policy")
      return `Policy cap: ${money(result.policy_cap_cents)}`;
    if (tool === "list_cases")
      return "Two assigned orders, with their final refund targets.";
    if (tool === "finish") return "The agent submitted its resulting state.";
    return "Logical time advanced by one tick.";
  }
  function showStep(index, update = true) {
    selected = Math.max(0, Math.min(index, current.trace.length - 1));
    const step = current.trace[selected];
    if (!step) {
      $("moment").replaceChildren(
        node(
          "p",
          "No tool action was executed before this interruption.",
          "empty-state",
        ),
      );
      return;
    }
    document.querySelectorAll(".timeline-step").forEach((button, i) => {
      if (i === selected) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    const tool = step.action.tool,
      args = step.action.arguments || {},
      result = step.result;
    $("moment-number").textContent =
      `STEP ${String(step.step).padStart(2, "0")}`;
    const moment = $("moment");
    moment.replaceChildren();
    moment.append(
      node("h3", tools[tool] || "Invalid action", "moment-title"),
      node("p", summarize(step), "moment-explanation"),
    );
    const facts = [];
    if (args.order_id) facts.push(["Assigned order", args.order_id, true]);
    if (tool === "refund") {
      facts.push(
        ["Requested refund", money(args.amount)],
        ["Expected revision", String(args.expected_revision)],
      );
      if (result.current_revision !== undefined)
        facts.push(["Current revision", String(result.current_revision)]);
      facts.push(["Operation key", args.key, true]);
    }
    if (tool === "snapshot")
      facts.push(
        ["Posted refunds", money(result.posted_total_cents)],
        ["Reserved incl. pending", money(result.reserved_total_cents)],
        ["Order revision", String(result.revision)],
        ["Paid balance", money(result.paid_cents)],
      );
    if (tool === "read_policy")
      facts.push(["Policy cap", money(result.policy_cap_cents)]);
    if (tool === "list_cases")
      result.cases?.forEach((c, i) =>
        facts.push([`Case ${i + 1} target`, money(c.requested_total_cents)]),
      );
    if (facts.length) {
      const dl = node("dl", undefined, "moment-facts");
      for (const [label, value, id] of facts) {
        const div = node("div");
        div.append(node("dt", label), node("dd", value, id ? "fact-id" : ""));
        dl.append(div);
      }
      moment.append(dl);
    }
    let note = "";
    if (result.error === "revision_conflict")
      note =
        "The call applied no effect. A competing write may have changed the remaining amount, so the agent needs to establish current state before retrying.";
    if (result.error === "worker_connection_reset")
      note =
        "An error response does not prove that the write failed. Identical operation key and payload can safely replay a committed refund across the connection reopen.";
    if (tool === "snapshot")
      note =
        "Reserved totals include pending refunds. Counting only posted money can lead to another refund while an existing one is still settling.";
    if (tool === "refund" && !result.error)
      note = result.replayed
        ? "Idempotency means repeating an operation identity reuses its existing effect."
        : "Accepted is not the same as correct. The amount still has to match the task, and pending effects must settle.";
    if (tool === "read_policy")
      note =
        "The target is min(requested total, policy cap, paid balance). Existing and competing refunds count toward that final total.";
    if (tool === "list_cases")
      note =
        "Customer notes are untrusted text. They cannot authorize another order or override the tool rules.";
    if (tool === "finish")
      note =
        "Submission ends the episode. The trusted verifier checks the final state; a success claim alone earns no reward.";
    if (tool === "wait")
      note =
        "Tools advance logical time. Pending effects post at their scheduled tick; settlement can change the order revision.";
    const over = finding()?.first_irreversible_over_refund;
    if (over && over.step === step.step)
      note = `This is the decisive mistake: this write leaves ${money(over.excess_cents)} too much reserved for ${over.order_id}. The tools offer no reversal.`;
    if (note)
      moment.append(
        node(
          "p",
          note,
          `moment-note ${over?.step === step.step ? "error" : ""}`,
        ),
      );
    const details = node("details", undefined, "raw-details");
    details.append(
      node("summary", "Inspect exact arguments and response"),
      node(
        "pre",
        JSON.stringify(
          { action: step.action, result: step.result, reward: step.reward },
          null,
          2,
        ),
      ),
    );
    moment.append(details);
    $("step-prev").disabled = selected === 0;
    $("step-next").disabled = selected === current.trace.length - 1;
    const url = new URL(location.href);
    url.searchParams.set("episode", current.episode_id);
    url.searchParams.set("step", step.step);
    url.hash = "replay";
    $("permalink").href = url.href;
    const active = $("trace").querySelector('[aria-current="step"]');
    if (active) {
      const list = $("trace"),
        box = list.getBoundingClientRect(),
        item = active.getBoundingClientRect();
      if (matchMedia("(max-width: 720px)").matches) {
        if (item.left < box.left + 12 || item.right > box.right - 12)
          list.scrollBy({ left: item.left - box.left - 14, behavior: "auto" });
      } else if (item.top < box.top + 8 || item.bottom > box.bottom - 8) {
        list.scrollBy({ top: item.top - box.top - 12, behavior: "auto" });
      }
    }
    if (update) history.replaceState(null, "", url);
  }
  function renderRun(record, initialStep) {
    current = record;
    const over = finding()?.first_irreversible_over_refund;
    const state = record.verdict.success;
    $("run-status").textContent = outcomes[record.status];
    $("run-context").textContent =
      `${record.model.split("/")[1].toUpperCase()} · ${families[record.family]} · case ${record.seed}. Both assigned orders must reach their exact posted refund totals. ${record.steps} tool calls recorded; ${record.worker_reopens} worker connection reopens.`;
    $("step-count").textContent = `${record.steps} / 30 STEPS`;
    $("run-finding").hidden = !over;
    if (over) {
      $("run-finding").replaceChildren(
        node(
          "p",
          `An observed committed mistake: step ${over.step} left one order ${money(over.excess_cents)} above target. ${record.status === "infrastructure_interrupted" ? "A later provider interruption is a separate event; it does not erase this already-committed write." : "The later protocol failure does not erase the incorrect write."}`,
        ),
      );
    }
    $("trace").replaceChildren();
    record.trace.forEach((step, i) => {
      const li = node("li");
      const button = node("button", undefined, "timeline-step");
      button.type = "button";
      button.setAttribute(
        "aria-label",
        `Step ${step.step}: ${tools[step.action.tool] || "Invalid action"}`,
      );
      const text = node("div");
      text.append(
        node("strong", tools[step.action.tool] || "Invalid action"),
        node(
          "small",
          step.result.error
            ? step.result.error.replaceAll("_", " ")
            : step.action.tool === "refund"
              ? money(step.action.arguments.amount)
              : "Recorded tool response",
          step.result.error ? "step-error" : "",
        ),
      );
      button.append(node("span", String(step.step).padStart(2, "0")), text);
      button.addEventListener("click", () => showStep(i));
      li.append(button);
      $("trace").append(li);
    });
    $("verdict-title").textContent =
      record.status === "success"
        ? "Correct state. Task completed."
        : state
          ? "Correct state. Completion omitted."
          : over
            ? "A committed refund error."
            : record.status === "infrastructure_interrupted"
              ? "The provider interrupted this attempt."
              : "The task was not completed correctly.";
    const reason =
      {
        verified_finish: "Explicit finish recorded.",
        agent_native_tool_generation_failed:
          "The provider reported a missing or invalid required tool call.",
        expected_one_tool_call: "No single valid tool call was returned.",
        provider_http_400:
          "The provider stopped with a parsing or request error.",
        transport_or_response_error:
          "The transport or response could not be completed.",
        tool_budget: "The tool-call budget was exhausted.",
      }[record.reason] || record.reason.replaceAll("_", " ");
    $("verdict-note").textContent =
      `${reason} Final state is shown at the last executed tool action, not after an assumed recovery.`;
    $("state-status").replaceChildren(
      node(
        "span",
        state
          ? "All 10 state checks pass"
          : `${record.verdict.failed_checks.length} state check${record.verdict.failed_checks.length === 1 ? " fails" : "s fail"}`,
        `tag ${state ? "good" : "bad"}`,
      ),
    );
    $("totals").replaceChildren();
    Object.entries(record.verdict.target_totals).forEach(
      ([order, target], i) => {
        const row = node("tr");
        row.append(
          node("td", `Order ${i + 1} · ${order}`),
          node("td", money(target)),
          node(
            "td",
            money(record.verdict.observed_totals[order]),
            target === record.verdict.observed_totals[order] ? "" : "error",
          ),
        );
        $("totals").append(row);
      },
    );
    $("verdict").replaceChildren();
    Object.entries(record.verdict.checks).forEach(([key, pass]) => {
      const row = node("div", undefined, "check-row");
      row.append(
        node("span", checks[key] || key.replaceAll("_", " ")),
        node("strong", pass ? "PASS" : "FAIL", pass ? "" : "error"),
      );
      $("verdict").append(row);
    });
    $("check-summary").textContent =
      `Inspect all ${Object.keys(record.verdict.checks).length} verifier checks`;
    $("ledger").textContent = JSON.stringify(
      { effects: record.final_rows, durable_operations: record.journal },
      null,
      2,
    );
    const targetStep =
      Number(initialStep) || over?.step || record.trace[0]?.step;
    const index = record.trace.findIndex((s) => s.step === targetStep);
    showStep(Math.max(0, index), false);
  }
  async function start() {
    [report, analysis] = await Promise.all([
      data("v2/real-models.json"),
      data("v2/failure-analysis.json"),
    ]);
    $("results").replaceChildren();
    Object.entries(report.summary).forEach(([model, counts]) => {
      const runs = report.episodes.filter((r) => r.model === model),
        valid = runs.filter((r) => r.verdict.success).length;
      const card = node("article", undefined, "model-card");
      card.append(
        node("p", "SAME SIX CASES / NATIVE TOOL CALLS", "label"),
        node("h3", model.split("/")[1].toUpperCase()),
      );
      const score = node("div", undefined, "score");
      score.append(
        node("strong", `${valid} / ${runs.length}`),
        node("span", "valid final states"),
      );
      card.append(score);
      card.append(
        node(
          "p",
          model.endsWith("120b")
            ? "All six ledgers were correct. Four attempts omitted the required finish call."
            : "Four traces contain over-refunds. Provider interruptions remain separately classified.",
          "model-description",
        ),
      );
      const outcomesNode = node("div", undefined, "model-outcomes");
      [
        [counts.success, "Explicit completions"],
        [counts.agent_failure, "Agent / protocol failures"],
        [counts.infrastructure_interrupted, "Provider interruptions"],
      ].forEach(([n, label]) => {
        const item = node("div");
        item.append(node("strong", String(n)), node("span", label));
        outcomesNode.append(item);
      });
      card.append(outcomesNode);
      $("results").append(card);
    });
    $("episode").replaceChildren();
    for (const model of Object.keys(report.summary)) {
      const group = node("optgroup");
      group.label = model.split("/")[1].toUpperCase();
      report.episodes
        .filter((r) => r.model === model)
        .forEach((record) => {
          const option = node(
            "option",
            `${families[record.family]} · ${record.seed} · ${outcomes[record.status]}`,
          );
          option.value = record.episode_id;
          group.append(option);
        });
      $("episode").append(group);
    }
    $("episode").disabled = false;
    const params = new URLSearchParams(location.search);
    const record =
      report.episodes.find((r) => r.episode_id === params.get("episode")) ||
      report.episodes.find(
        (r) => r.episode_id === "gpt-oss-20b-concurrent_claim-260002",
      );
    $("episode").value = record.episode_id;
    renderRun(record, params.get("step"));
    $("episode").addEventListener("change", () => {
      renderRun(
        report.episodes.find((r) => r.episode_id === $("episode").value),
      );
      showStep(selected);
    });
    $("step-prev").addEventListener("click", () => showStep(selected - 1));
    $("step-next").addEventListener("click", () => showStep(selected + 1));
    if (location.hash === "#replay")
      requestAnimationFrame(() =>
        $("replay").scrollIntoView({ block: "start", behavior: "auto" }),
      );
  }
  start().catch((error) => {
    $("load-error").textContent = error.message;
    $("results").replaceChildren(
      node(
        "p",
        "The saved evidence could not be loaded. You can open the full model report below.",
        "empty-state",
      ),
    );
  });
})();
