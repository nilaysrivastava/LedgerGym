const $ = (id) => document.getElementById(id);
const human = (s) => s.replaceAll("_", " ");
const op = [
  "read_case",
  "read_order",
  "read_policy",
  "refund",
  "lookup_refund",
  "wait",
  "finish",
];
let report;
function node(tag, text, cls) {
  const e = document.createElement(tag);
  e.textContent = text;
  if (cls) e.className = cls;
  return e;
}
function render() {
  const episode = report.examples.find(
    (e) => e.policy === $("policy").value && e.family === $("family").value,
  );
  if (!episode) return;
  $("episode-note").textContent =
    `Seed ${episode.seed} · ${episode.steps} steps · return ${episode.return}`;
  $("trace-count").textContent = `${episode.trace.length} EVENTS`;
  $("trace").replaceChildren();
  for (const step of episode.trace) {
    const li = node("li", "");
    const title = node(
      "div",
      `${String(step.step).padStart(2, "0")} / ${op[step.action.op]}`,
      "step-title",
    );
    title.append(node("span", `reward ${step.reward}`));
    li.append(
      title,
      node(
        "pre",
        JSON.stringify({ action: step.action, result: step.result }, null, 2),
      ),
    );
    $("trace").append(li);
  }
  const verdict = episode.verdict;
  $("verdict").replaceChildren(
    node(
      "p",
      verdict.success ? "PASS" : "FAIL",
      `verdict-heading ${verdict.success ? "" : "fail"}`,
    ),
  );
  $("verdict").append(
    node(
      "p",
      `Target ${verdict.target}¢ · observed delta ${verdict.refund_delta}¢`,
    ),
  );
  for (const [check, passed] of Object.entries(verdict.checks)) {
    const row = node("div", human(check), "check");
    row.append(node("span", passed ? "PASS" : "FAIL", passed ? "" : "fail"));
    $("verdict").append(row);
  }
  $("scenario").textContent = JSON.stringify(episode.scenario, null, 2);
}
async function start() {
  const response = await fetch("../artifacts/report.json");
  if (!response.ok) throw Error("Run the evaluation first.");
  report = await response.json();
  $("tasks").textContent = report.task_instances.toLocaleString();
  $("rollouts").textContent = report.rollouts.toLocaleString();
  const ref = report.summary.filter((r) => r.policy === "reference");
  $("reference").textContent =
    `${Math.round((100 * ref.reduce((n, r) => n + r.successes, 0)) / ref.reduce((n, r) => n + r.episodes, 0))}%`;
  $("false-accepts").textContent =
    report.weak_finish_judge_false_accepts.toLocaleString();
  $("fingerprint").textContent = report.manifest_sha256;
  const policies = [...new Set(report.summary.map((r) => r.policy))],
    families = [...new Set(report.summary.map((r) => r.family))];
  for (const [id, values] of [
    ["policy", policies],
    ["family", families],
  ]) {
    for (const value of values) {
      const option = node("option", human(value));
      option.value = value;
      $(id).append(option);
    }
    $(id).addEventListener("change", render);
  }
  const params = new URLSearchParams(location.search);
  $("policy").value = policies.includes(params.get("policy"))
    ? params.get("policy")
    : "fresh_key_retry";
  $("family").value = families.includes(params.get("family"))
    ? params.get("family")
    : "lost_ack";
  const header = node("tr", "");
  for (const label of ["Policy", ...families])
    header.append(node("th", human(label)));
  $("scores").append(header);
  for (const policy of policies) {
    const row = node("tr", "");
    row.append(node("th", human(policy)));
    for (const family of families) {
      const result = report.summary.find(
        (r) => r.policy === policy && r.family === family,
      );
      const cell = node(
        "td",
        `${Math.round(result.success_rate * 100)}%`,
        result.success_rate === 1 ? "strong" : "weak",
      );
      cell.title = `${result.successes}/${result.episodes}; Wilson 95% interval ${(result.wilson_95[0] * 100).toFixed(1)}–${(result.wilson_95[1] * 100).toFixed(1)}%`;
      row.append(cell);
    }
    $("scores").append(row);
  }
  render();
}
start().catch((e) => {
  $("trace").replaceChildren(node("li", e.message));
});
