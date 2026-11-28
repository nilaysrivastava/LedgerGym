# Frontend verification — connected narrative redesign

## Scope

All three public pages use one design system: shared navigation, colors, typography, controls and footer. Research artifacts and evaluation logic are unchanged. [Design decisions, installed skill and reference sites](../design-system/ledgergym/MASTER.md).

## User journeys checked in the in-app browser

- Enter the overview and follow the refund case through its four chapters.
- Read the competing $14.07 refund, the stale $42.22 retry, and the resulting $69.10 total against a $55.03 target.
- Use the final case action to open the actual recorded episode at step 5. The exact selected action and its independent overshoot finding agree with the guided case.
- Select the successful 120B restart case, advance through steps and inspect the final-state verdict.
- Open the control study, expand the original single-order study and select the reference/lost-acknowledgement matrix cell. The matching eight-step trace passes, with required and actual new refund both $14.33.
- Existing `?policy=...&family=...` links remain supported. Model deep links carry `episode` and `step` plus the replay anchor.
- Mobile menu opens, exposes route links and closes with Escape. Arrow-key navigation changes the case tab and its associated panel.
- Advancing a chapter moves focus and scrolls to the new panel. Timeline navigation keeps the selected action inside the timeline's own scroll area.

## Layout and accessibility checks

- At 375px, visually reviewed the overview and its interactive case.
- At 320px, document width equals viewport width on the overview, model trials and expanded control study. Intentional wide tables and the compact timeline scroll inside their containers.
- At 768px, the expanded control page has no horizontal document overflow. At 812×375 landscape, every navigation link fits inside the viewport. Temporary viewport overrides were reset.
- Shared skip links, one H1 per page, labelled selects, native disclosures, selected-state semantics and visible focus.
- Normal text color pairs measured between 7.29:1 and 17.39:1; primary action pair 14.54:1; select/button boundary against the surface 3.15:1.
- Reduced-motion media rules disable animation and smooth scrolling. No autoplaying narrative or forced scroll progression.
- Font files and licenses are local. No external graphics runtime or tracking script is needed.

- Local screenshots were refreshed for the overview, full narrative, measured-trial page and control study.

## Integrity

- JavaScript syntax checks for the shared script and all three pages.
- The 50 research tests pass; no model scores, task fixtures or verifier code were edited for this redesign.
- Frontend-only wording distinguishes valid state, explicit completion, provider interruption and an observed committed error.
- The original and new control studies remain separate from real-model results.
