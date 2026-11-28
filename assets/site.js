"use strict";
(() => {
  const root = new URL("../", document.currentScript.src);
  const cache = new Map();
  const money = (value) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(value / 100);
  const node = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const data = (name) => {
    if (!cache.has(name))
      cache.set(
        name,
        fetch(new URL(`artifacts/${name}`, root)).then((response) => {
          if (!response.ok)
            throw Error(
              "The saved evidence could not be loaded. Please refresh, or open the source report.",
            );
          return response.json();
        }),
      );
    return cache.get(name);
  };
  window.LedgerUI = { root, money, node, data };
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector("#site-nav");
  function closeMenu() {
    toggle?.setAttribute("aria-expanded", "false");
    document.body.classList.remove("menu-open");
  }
  toggle?.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("menu-open", open);
  });
  nav?.addEventListener("click", (event) => {
    if (event.target.closest("a")) closeMenu();
  });
  document.addEventListener("keydown", (event) => {
    if (
      event.key === "Escape" &&
      document.body.classList.contains("menu-open")
    ) {
      closeMenu();
      toggle.focus();
    }
  });
  document
    .querySelectorAll("[data-back-top]")
    .forEach((a) => a.addEventListener("click", closeMenu));
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.1 },
    );
    document.querySelectorAll(".reveal").forEach((el) => {
      el.classList.add("reveal-ready");
      observer.observe(el);
    });
  }
})();
