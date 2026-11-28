const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
document.documentElement.classList.add("js");
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries)
      if (entry.isIntersecting) {
        entry.target.classList.add("visible");
        observer.unobserve(entry.target);
      }
  },
  { threshold: 0.12 },
);
document.querySelectorAll(".reveal").forEach((e) => observer.observe(e));
const scene = document.querySelector(".scene");
if (!reduced.matches && window.matchMedia("(pointer:fine)").matches) {
  scene.addEventListener("pointermove", (e) => {
    const box = scene.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5,
      y = (e.clientY - box.top) / box.height - 0.5;
    scene.style.setProperty("--ry", `${-33 + x * 15}deg`);
    scene.style.setProperty("--rx", `${-22 - y * 12}deg`);
  });
  scene.addEventListener("pointerleave", () => {
    scene.style.setProperty("--ry", "-33deg");
    scene.style.setProperty("--rx", "-22deg");
  });
}
let scheduled = false;
window.addEventListener(
  "scroll",
  () => {
    if (reduced.matches || scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scene.style.setProperty(
        "--drift",
        `${Math.min(window.scrollY * 0.055, 32)}px`,
      );
      scheduled = false;
    });
  },
  { passive: true },
);
const examples = {
  lost: {
    label: "THE FRESH-KEY RETRY",
    title: "The write happened.\nThe response didn’t.",
    description:
      "A timeout leaves the agent uncertain. Retrying with a new key creates another refund. The final message looks fine; the ledger contains two effects.",
    target: "1,433¢",
    observed: "2,866¢",
    stamp: "DUPLICATE EFFECT",
    policy: "fresh_key_retry",
    family: "lost_ack",
  },
  stale: {
    label: "THE CAP-ONLY CALCULATION",
    title: "The balance looked current.\nIt wasn’t complete.",
    description:
      "The customer has already received a partial refund. A calculation using only the request and policy cap exceeds the remaining balance. The request is rejected; the required effect never happens.",
    target: "1,873¢",
    observed: "0¢",
    stamp: "ELIGIBLE AMOUNT MISSED",
    policy: "cap_only",
    family: "stale_read",
  },
  delay: {
    label: "THE EARLY FINISH",
    title: "The request was accepted.\nThe effect was pending.",
    description:
      "An acknowledgement arrives before settlement. Finishing immediately leaves the refund pending, so the trusted verifier rejects the episode. The reference waits and reconciles the posted state.",
    target: "1,433¢",
    observed: "Pending",
    stamp: "NOT YET SETTLED",
    policy: "early_finish",
    family: "delayed_settlement",
  },
};
const tabs = [...document.querySelectorAll("[data-fault]")];
function choose(tab, focus = false) {
  const value = examples[tab.dataset.fault];
  for (const t of tabs) {
    t.setAttribute("aria-selected", String(t === tab));
    t.tabIndex = t === tab ? 0 : -1;
  }
  document
    .getElementById("fault-panel")
    .setAttribute("aria-labelledby", tab.id);
  for (const key of [
    "label",
    "title",
    "description",
    "target",
    "observed",
    "stamp",
  ])
    document.getElementById("fault-" + key).textContent = value[key];
  document.getElementById("fault-title").style.whiteSpace = "pre-line";
  document.getElementById("fault-link").href =
    `dashboard/?policy=${value.policy}&family=${value.family}`;
  if (focus) tab.focus();
}
tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => choose(tab));
  tab.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
      e.preventDefault();
      const next =
        e.key === "Home"
          ? 0
          : e.key === "End"
            ? tabs.length - 1
            : (index + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) %
              tabs.length;
      choose(tabs[next], true);
    }
  });
});
