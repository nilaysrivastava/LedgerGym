"use strict";
const $ = (id) => document.getElementById(id);
const node = (tag, text, className) => {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
};
const pretty = (value) => JSON.stringify(value, null, 2);
const human = (text) => text.replaceAll("_", " ");
let findings = [];
function renderEpisode(record) {
  $("trace").replaceChildren();
  $("step-count").textContent = `${record.steps} / 30 STEPS`;
  for (const step of record.trace) {
    const li = node("li");
    const head = node("div", undefined, "step-head");
    head.append(
      node(
        "strong",
        `${String(step.step).padStart(2, "0")} / ${step.action.tool || "invalid action"}`,
      ),
      node("span", step.result.error || "OK", step.result.error ? "error" : ""),
    );
    const details = node("details");
    const summary = node("summary", "Arguments & observation");
    details.append(
      summary,
      node(
        "pre",
        pretty({ arguments: step.action.arguments, result: step.result }),
      ),
    );
    // Open decisive operations, keep long traces manageable.
    details.open = ["refund", "finish"].includes(step.action.tool);
    li.append(head, details);
    $("trace").append(li);
  }
  $("verdict").replaceChildren(
    node(
      "p",
      human(record.status),
      `verdict-title ${record.status === "agent_failure" ? "error" : ""}`,
    ),
    node(
      "p",
      `${human(record.reason)} · ${record.worker_reopens} worker reopens`,
      "small",
    ),
  );
  for (const [check, pass] of Object.entries(record.verdict.checks)) {
    const row = node("div", undefined, `check ${pass ? "" : "error"}`);
    row.append(
      node("span", human(check)),
      node("span", pass ? "PASS" : "FAIL"),
    );
    $("verdict").append(row);
  }
  const finding = findings.find((f) => f.episode_id === record.episode_id);
  if (finding?.first_irreversible_over_refund) {
    const fault = finding.first_irreversible_over_refund;
    $("verdict").prepend(
      node(
        "p",
        `Observed committed mistake: step ${fault.step} left ${fault.order_id} ${fault.excess_cents.toLocaleString()}¢ above target. This remains an observed state error even if the episode later hit a provider interruption.`,
        "error",
      ),
    );
  }
  const totals = node(
    "pre",
    pretty({
      target_totals: record.verdict.target_totals,
      observed_totals: record.verdict.observed_totals,
    }),
  );
  $("verdict").append(totals);
  $("ledger").textContent = pretty({
    effects: record.final_rows,
    durable_operations: record.journal,
  });
}
async function start() {
  const [report, audit, analysis] = await Promise.all(
    ["real-models.json", "verifier-audit.json", "failure-analysis.json"].map(
      async (name) => {
        const response = await fetch(`../../artifacts/v2/${name}`);
        if (!response.ok)
          throw Error(`Evidence unavailable (${response.status})`);
        return response.json();
      },
    ),
  );
  findings = analysis.findings;
  $("n").textContent = report.episodes.length;
  $("negatives").textContent = audit.rejected.toLocaleString();
  $("valid").textContent = audit.accepted.toLocaleString();
  $("audit-description").textContent =
    `${audit.rejected} / ${audit.negative_states} authored invalid states rejected; ${audit.accepted} / ${audit.valid_states} valid states accepted. Mutations include balanced peer forgery, missing journals, pending effects, rewritten history, duplicate records and malformed fields. A grader checking only posted totals would falsely accept ${audit.totals_only_false_accepts} of these invalid states. This finite audit does not establish completeness.`;
  $("results").replaceChildren();
  for (const [model, counts] of Object.entries(report.summary)) {
    const episodes = report.episodes.filter((r) => r.model === model);
    const card = node("article", undefined, "result-card");
    card.append(
      node("p", "OPEN-WEIGHT MODEL / GROQ", "small"),
      node("h3", model.split("/")[1]),
    );
    const score = node("div", String(counts.success), "score");
    score.append(node("span", ` / ${episodes.length} completed`));
    card.append(score);
    const correct = episodes.filter((r) => r.verdict.success).length;
    card.append(
      node(
        "p",
        `${correct} / ${episodes.length} final states pass all checks`,
        "small",
      ),
    );
    card.append(
      node(
        "p",
        `${counts.agent_failure} agent failures · ${counts.infrastructure_interrupted} infrastructure interruptions`,
        "small",
      ),
    );
    const table = node("table");
    const caption = node("caption", "Paired fixture outcomes");
    caption.className = "small";
    table.append(caption);
    const headings = node("tr");
    for (const label of ["Family", "Verified", "Failed", "Interrupted"])
      headings.append(node("th", label));
    const thead = node("thead");
    thead.append(headings);
    table.append(thead);
    const tbody = node("tbody");
    for (const family of ["concurrent_claim", "restart_replay", "composed"]) {
      const row = node("tr");
      row.append(node("td", human(family)));
      for (const status of [
        "success",
        "agent_failure",
        "infrastructure_interrupted",
      ])
        row.append(
          node(
            "td",
            String(
              episodes.filter((r) => r.family === family && r.status === status)
                .length,
            ),
          ),
        );
      tbody.append(row);
    }
    table.append(tbody);
    card.append(table);
    $("results").append(card);
  }
  for (const record of report.episodes) {
    const option = node(
      "option",
      `${record.model.split("/")[1]} / ${human(record.family)} / ${record.seed} / ${human(record.status)}`,
    );
    option.value = record.episode_id;
    $("episode").append(option);
  }
  const failureId =
    findings.find(
      (f) =>
        f.first_irreversible_over_refund &&
        report.episodes.find((r) => r.episode_id === f.episode_id)?.verdict
          .checks.all_effects_settled,
    )?.episode_id ||
    findings.find((f) => f.first_irreversible_over_refund)?.episode_id;
  const selected =
    report.episodes.find((r) => r.episode_id === failureId) ||
    report.episodes.find((r) => r.status === "agent_failure") ||
    report.episodes[0];
  $("episode").value = selected.episode_id;
  renderEpisode(selected);
  $("episode").addEventListener("change", () =>
    renderEpisode(
      report.episodes.find((r) => r.episode_id === $("episode").value),
    ),
  );
}
start().catch((error) => {
  $("results").textContent = "The evidence could not be loaded.";
  $("load-error").textContent = error.message;
});
