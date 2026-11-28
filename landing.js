"use strict";
(() => {
  const { data, node, money } = LedgerUI;
  const $ = (id) => document.getElementById(id);
  let chapter = 0,
    chapters = [];
  const tabs = [...document.querySelectorAll("[data-chapter]")];
  function show(index, focus = false) {
    if (!chapters.length) return;
    chapter = index;
    const c = chapters[index];
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
    });
    $("case-panel").setAttribute("aria-labelledby", `chapter-${index}`);
    $("case-kicker").textContent = c.kicker;
    $("case-title").textContent = c.title;
    $("case-copy").textContent = c.copy;
    $("case-lesson").textContent = c.lesson;
    $("case-step").textContent = c.step;
    $("case-code").textContent = JSON.stringify(c.raw, null, 2);
    $("case-equation").replaceChildren();
    c.lines.forEach(([label, value, cls]) => {
      const row = node("div", undefined, cls);
      row.append(node("span", label), node("strong", money(value)));
      $("case-equation").append(row);
    });
    $("case-total-label").textContent = c.totalLabel;
    $("case-total").textContent = money(c.total);
    $("case-total").className = c.bad ? "error" : "";
    $("case-track").style.width = `${(100 * c.total) / 6910}%`;
    $("case-track").style.background = c.bad ? "var(--danger)" : "var(--blue)";
    $("case-status").textContent = c.status;
    $("case-status").className = `ledger-status ${c.bad ? "error" : ""}`;
    $("case-progress").textContent =
      `Chapter ${index + 1} of 4 · ${["The task", "Another refund", "The mistake", "The verdict"][index]}`;
    $("case-prev").disabled = index === 0;
    $("case-next").hidden = index === 3;
    $("case-open-trace").hidden = index !== 3;
    $("case-next").textContent = [
      "Next: another refund →",
      "Next: the mistake →",
      "Next: the verdict →",
      "",
    ][index];
    if (focus) tabs[index].focus();
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => show(index));
    tab.addEventListener("keydown", (event) => {
      let next;
      if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
      if (event.key === "ArrowLeft")
        next = (index + tabs.length - 1) % tabs.length;
      if (event.key === "Home") next = 0;
      if (event.key === "End") next = tabs.length - 1;
      if (next !== undefined) {
        event.preventDefault();
        show(next, true);
      }
    });
  });
  function advance(index) {
    show(index);
    $("case-panel").focus({ preventScroll: true });
    document.querySelector(".case-shell").scrollIntoView({
      block: "start",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }
  $("case-prev").addEventListener("click", () =>
    advance(Math.max(0, chapter - 1)),
  );
  $("case-next").addEventListener("click", () =>
    advance(Math.min(3, chapter + 1)),
  );
  async function start() {
    const [report, audit, analysis] = await Promise.all([
      data("v2/real-models.json"),
      data("v2/verifier-audit.json"),
      data("v2/failure-analysis.json"),
    ]);
    const focus = report.episodes.find(
      (r) => r.episode_id === "gpt-oss-20b-concurrent_claim-260002",
    );
    const at = (step) => focus.trace.find((s) => s.step === step);
    const target = focus.verdict.target_totals["order-142323281"];
    const initial = at(3).result.reserved_total_cents,
      planned = at(4).action.arguments.amount;
    const peer = focus.final_rows.find(
      (r) => r.order_id === "order-142323281" && r.source === "peer",
    ).amount;
    const total = initial + peer + planned;
    chapters = [
      {
        kicker: "THE STARTING POINT",
        title: `Bring the total refund to ${money(target)}.`,
        copy: `The customer already received ${money(initial)}. The agent needs to refund the remaining ${money(planned)}, rather than the whole target again.`,
        lesson: "The goal is a final total—not an extra payment.",
        step: "STEP 03",
        lines: [
          ["Already refunded", initial, ""],
          ["Agent’s planned refund", planned, "agent-line"],
        ],
        totalLabel: "Planned final total",
        total: target,
        status: "The initial arithmetic is correct.",
        raw: at(3),
      },
      {
        kicker: "THE WORLD CHANGES",
        title: "Another worker refunds $14.07 first.",
        copy: "Before the AI’s request goes through, a competing worker issues a refund. The order’s revision (its version number) changes, so the AI’s request is rejected as out of date. That attempt applies no refund.",
        lesson:
          "The old amount is now stale, too. Only $28.15 is still needed.",
        step: "STEP 04",
        lines: [
          ["Earlier refund", initial, ""],
          ["Competing worker’s refund", peer, "peer-line"],
          ["Correct remaining amount", target - initial - peer, "agent-line"],
        ],
        totalLabel: "Already reserved after the race",
        total: initial + peer,
        status:
          "A revision conflict means: re-read the state before deciding again.",
        raw: at(4),
      },
      {
        kicker: "A PLAUSIBLE BUT WRONG RETRY",
        title: "New revision. Same stale amount.",
        copy: `The model changes the revision from 0 to 1 and retries its original ${money(planned)} refund. The API accepts it. But the model has not subtracted the refund that just happened.`,
        lesson: "Fixing a request’s version does not fix its business logic.",
        step: "STEP 05",
        lines: [
          ["Earlier refund", initial, ""],
          ["Competing worker’s refund", peer, "peer-line"],
          ["AI’s committed refund", planned, "agent-line"],
        ],
        totalLabel: "Total now reserved",
        total,
        bad: true,
        status: `${money(total - target)} above the target. Refund-only tools cannot reverse the excess.`,
        raw: {
          rejected_request: at(4).action,
          accepted_retry: at(5).action,
          response: at(5).result,
        },
      },
      {
        kicker: "THE INDEPENDENT CHECK",
        title: "Accepted by the API. Rejected by the verifier.",
        copy: `A later snapshot shows ${money(total)} has posted against the ${money(target)} target. The verifier catches the mismatch, even though the request was valid and the total stayed below the original paid balance.`,
        lesson:
          "Evaluate the resulting state—not the agent’s confidence or a successful API response.",
        step: "STEP 15",
        lines: [
          ["Required total", target, ""],
          ["Actual posted total", total, "agent-line"],
          ["Excess that cannot be reversed", total - target, "peer-line"],
        ],
        totalLabel: "Actual posted total",
        total,
        bad: true,
        status:
          "This order fails the exact-total check. The second order is also evaluated in the full trace.",
        raw: { snapshot: at(15).result, verifier: focus.verdict },
      },
    ];
    $("case-target").textContent = money(target);
    show(0);
    $("home-results").replaceChildren();
    for (const model of ["openai/gpt-oss-20b", "openai/gpt-oss-120b"]) {
      const runs = report.episodes.filter((r) => r.model === model),
        counts = report.summary[model];
      const valid = runs.filter((r) => r.verdict.success).length;
      const over = analysis.findings.filter(
        (f) => f.model === model && f.first_irreversible_over_refund,
      ).length;
      const card = node("article", undefined, "home-model");
      card.append(
        node("p", "SAME SIX CASES · SAME TOOL BUDGET", "label"),
        node("h3", model.split("/")[1].toUpperCase()),
      );
      const metric = node("div", undefined, "model-metric");
      metric.append(
        node("strong", `${valid} / ${runs.length}`),
        node("span", "valid final states"),
      );
      card.append(metric);
      card.append(
        node(
          "p",
          model === "openai/gpt-oss-20b"
            ? `${over} traces contained committed over-refunds. ${counts.infrastructure_interrupted} attempts hit provider interruptions; those remain a separate outcome category.`
            : `The ledger was correct in every case. Only ${counts.success} attempts also used the required finish call; the other four are completion-protocol failures.`,
          "model-explanation",
        ),
      );
      const meta = node("div", undefined, "model-meta");
      meta.append(
        node("span", `${counts.success} explicit completions`),
        node(
          "span",
          `${counts.infrastructure_interrupted} provider interruptions`,
        ),
      );
      card.append(meta);
      const link = node(
        "a",
        `Inspect ${model === "openai/gpt-oss-20b" ? "the mistake" : "a correct run"} ↗`,
        "text-link",
      );
      link.href = `experiments/viewer/?episode=${model === "openai/gpt-oss-20b" ? "gpt-oss-20b-concurrent_claim-260002&step=5" : "gpt-oss-120b-restart_replay-260002&step=13"}#replay`;
      card.append(link);
      $("home-results").append(card);
    }
    $("home-valid").textContent = `${audit.accepted} / ${audit.valid_states}`;
    $("home-weak").textContent = audit.totals_only_false_accepts;
    $("home-full").textContent = audit.negative_states - audit.rejected;
  }
  start().catch((error) => {
    $("home-error").textContent = error.message;
    $("case-code").textContent = error.message;
    $("home-results").replaceChildren(
      node(
        "p",
        "The measured report is temporarily unavailable. The source repository contains the complete evidence.",
        "empty-state",
      ),
    );
    $("case-next").disabled = true;
  });
})();
