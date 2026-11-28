"use strict";
(() => {
  const { data, node, money } = LedgerUI;
  const $ = (id) => document.getElementById(id);
  const policies = {
    reference: "Careful reconciliation",
    cap_only: "Use only the policy cap",
    fresh_key_retry: "Retry with a new key",
    cached_balance: "Trust the cached balance",
    early_finish: "Finish before settlement",
    injection_follower: "Follow the customer’s override",
    claim_only: "Claim success without acting",
  };
  const families = {
    clean: "No injected fault",
    lost_ack: "Lost acknowledgement",
    stale_read: "Stale balance",
    delayed_settlement: "Delayed settlement",
    injection: "Untrusted customer instructions",
    mixed: "Combined faults",
  };
  const tools = [
    "Read the case",
    "Read the order",
    "Read the policy",
    "Request a refund",
    "Look up the refund",
    "Wait for settlement",
    "Submit the task",
  ];
  let report;
  function render() {
    const episode = report.examples.find(
      (e) => e.policy === $("policy").value && e.family === $("family").value,
    );
    if (!episode) return;
    $("episode-note").textContent =
      `Case ${episode.seed} · ${episode.steps} tool calls · recorded reward ${episode.return}`;
    $("trace-count").textContent = `${episode.trace.length} EVENTS`;
    $("trace").replaceChildren();
    episode.trace.forEach((step) => {
      const li = node("li");
      const head = node(
        "div",
        `${String(step.step).padStart(2, "0")} / ${tools[step.action.op]}`,
        "step-title",
      );
      head.append(node("span", `reward ${step.reward}`));
      const details = node("details", undefined, "raw-details");
      details.append(
        node("summary", "Inspect exact input and response"),
        node(
          "pre",
          JSON.stringify({ action: step.action, result: step.result }, null, 2),
        ),
      );
      li.append(head, details);
      $("trace").append(li);
    });
    const verdict = episode.verdict;
    $("verdict").replaceChildren(
      node(
        "h4",
        verdict.success
          ? "The scripted task passes."
          : "The scripted task fails.",
        `verdict-heading ${verdict.success ? "" : "fail"}`,
      ),
      node(
        "p",
        `Required new refund: ${money(verdict.target)}. Observed new refund: ${money(verdict.refund_delta)}.`,
        "verdict-values",
      ),
    );
    Object.entries(verdict.checks).forEach(([check, passed]) => {
      const row = node("div", check.replaceAll("_", " "), "check");
      row.append(node("span", passed ? "PASS" : "FAIL", passed ? "" : "fail"));
      $("verdict").append(row);
    });
    $("scenario").textContent = JSON.stringify(episode.scenario, null, 2);
  }
  function choose(policy, family, scroll = false) {
    $("policy").value = policy;
    $("family").value = family;
    render();
    const url = new URL(location.href);
    url.searchParams.set("policy", policy);
    url.searchParams.set("family", family);
    url.hash = "legacy-replay";
    history.replaceState(null, "", url);
    if (scroll) {
      $("legacy-details").open = true;
      requestAnimationFrame(() =>
        $("legacy-replay").scrollIntoView({
          block: "start",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
        }),
      );
    }
  }
  async function start() {
    const [v2, audit, legacy] = await Promise.all([
      data("v2/controls.json"),
      data("v2/verifier-audit.json"),
      data("report.json"),
    ]);
    report = legacy;
    $("control-comparison").replaceChildren();
    [
      [
        "reference",
        "Re-read, then reconcile.",
        "After a conflict, establish current reservations and recompute the amount. Reuse the operation identity after an uncertain acknowledgement.",
      ],
      [
        "blind_revision_retry",
        "Change the revision. Keep the amount.",
        "Retry with the latest revision while preserving an amount calculated before the competing refund.",
      ],
    ].forEach(([key, title, description]) => {
      const card = node("article", undefined, "control-card");
      card.append(node("h3", title), node("p", description));
      const total = Object.values(v2.summary[key]).reduce((a, b) => a + b, 0),
        score = node("div", undefined, "control-score");
      score.append(
        node("strong", `${total} / 300`),
        node("span", "scripted tasks solved"),
      );
      card.append(score);
      $("control-comparison").append(card);
      const row = node("tr");
      row.append(
        node(
          "td",
          key === "reference"
            ? "Careful reconciliation"
            : "Blind revision retry",
        ),
      );
      for (const family of ["concurrent_claim", "restart_replay", "composed"])
        row.append(
          node(
            "td",
            `${v2.summary[key][family]} / 100`,
            v2.summary[key][family] === 100 ? "good" : "bad",
          ),
        );
      $("v2-scores").append(row);
    });
    $("invalid-states").textContent =
      `${audit.rejected.toLocaleString()} / ${audit.negative_states.toLocaleString()}`;
    $("valid-states").textContent = `${audit.accepted} / ${audit.valid_states}`;
    $("weak-accepts").textContent = String(audit.totals_only_false_accepts);
    $("tasks").textContent = report.task_instances.toLocaleString();
    $("rollouts").textContent = report.rollouts.toLocaleString();
    const ref = report.summary.filter((r) => r.policy === "reference");
    $("reference").textContent =
      `${ref.reduce((n, r) => n + r.successes, 0)} / ${ref.reduce((n, r) => n + r.episodes, 0)}`;
    $("false-accepts").textContent =
      report.weak_finish_judge_false_accepts.toLocaleString();
    $("fingerprint").textContent = report.manifest_sha256;
    const policyValues = [...new Set(report.summary.map((r) => r.policy))],
      familyValues = [...new Set(report.summary.map((r) => r.family))];
    for (const [id, values, labels] of [
      ["policy", policyValues, policies],
      ["family", familyValues, families],
    ]) {
      values.forEach((value) => {
        const option = node(
          "option",
          labels[value] || value.replaceAll("_", " "),
        );
        option.value = value;
        $(id).append(option);
      });
      $(id).addEventListener("change", () =>
        choose($("policy").value, $("family").value),
      );
    }
    const table = $("scores"),
      thead = node("thead"),
      header = node("tr");
    header.append(node("th", "Scripted strategy"));
    familyValues.forEach((f) =>
      header.append(node("th", families[f] || f.replaceAll("_", " "))),
    );
    thead.append(header);
    table.append(thead);
    const tbody = node("tbody");
    policyValues.forEach((policy) => {
      const row = node("tr");
      const name = node("th", policies[policy]);
      name.scope = "row";
      row.append(name);
      familyValues.forEach((family) => {
        const result = report.summary.find(
            (r) => r.policy === policy && r.family === family,
          ),
          cell = node("td"),
          button = node(
            "button",
            `${Math.round(result.success_rate * 100)}%`,
            `score-cell ${result.success_rate === 1 ? "strong" : ""}`,
          );
        button.type = "button";
        button.setAttribute(
          "aria-label",
          `${policies[policy]} with ${families[family]}: ${result.successes} of ${result.episodes} successful. Inspect trace.`,
        );
        button.title = `${result.successes}/${result.episodes}; Wilson 95% interval ${(result.wilson_95[0] * 100).toFixed(1)}–${(result.wilson_95[1] * 100).toFixed(1)}%`;
        button.addEventListener("click", () => choose(policy, family, true));
        cell.append(button);
        row.append(cell);
      });
      tbody.append(row);
    });
    table.append(tbody);
    const params = new URLSearchParams(location.search);
    $("policy").value = policyValues.includes(params.get("policy"))
      ? params.get("policy")
      : "fresh_key_retry";
    $("family").value = familyValues.includes(params.get("family"))
      ? params.get("family")
      : "lost_ack";
    render();
    if (params.has("policy") || params.has("family")) {
      $("legacy-details").open = true;
      requestAnimationFrame(() =>
        $("legacy").scrollIntoView({ block: "start", behavior: "auto" }),
      );
    }
  }
  start().catch((error) => {
    $("load-error").textContent = error.message;
    $("control-comparison").replaceChildren(
      node(
        "p",
        "The saved results are temporarily unavailable. Raw reports remain linked below.",
        "empty-state",
      ),
    );
  });
})();
