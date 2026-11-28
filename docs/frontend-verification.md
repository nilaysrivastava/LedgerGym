# Frontend verification — 28 November 2026

- Dedicated landing page with a six-face CSS 3D ledger, floating verification cards and self-hosted Outfit/Plex typography.
- Pointer input changes the 3D rotation properties; scrolling updates bounded scene parallax through a passive listener and requestAnimationFrame.
- IntersectionObserver reveals introduce the evidence and methodology sections. Reduced-motion CSS disables animations, transitions, smooth scrolling and scene drift.
- Scenario tabs support click, Left/Right/Home/End keyboard navigation, selected state, labelled tab panels and focus management.
- The stale-balance tab links to `dashboard/?policy=cap_only&family=stale_read`; the workbench selected the correct actual trace and displayed the expected failing verifier.
- The workbench links back to the landing page and to the formatted GitHub methodology.
- 320px and 390px iframe viewports showed no horizontal document overflow or heading overflow. Controls and text were visually checked.
- JavaScript syntax checks passed for the landing page and workbench; the data/model backend and committed study are unchanged.
- Browser console showed no errors during the checked scenario workflow. The server-side Python suite and full-trajectory replay remain covered independently in CI.

The 3D illustration is explanatory artwork. The workbench contains the measured task data and final-state checks; the landing page explicitly labels results as deterministic control results.
