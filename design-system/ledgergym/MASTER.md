# LedgerGym — Connected research narrative

## Purpose

A first-time visitor should understand what the project evaluates, see one actual mistake, understand the verifier, and navigate into reproducible evidence. The site serves both curious non-specialists and technical reviewers. It is a static frontend over immutable synthetic research artifacts, not a production payment interface.

## Direction

Midnight research studio: ink navy, citrus actions, ice-blue explanation and warm coral for incorrect effects. Editorial Instrument Serif display accents with Manrope text, and IBM Plex Mono only for technical labels and exact data. Fonts are self-hosted with licenses. Avoid the previous forest/paper palette, abstract slogans, repeated metric walls and unrelated page treatments.

Source tokens live in `assets/site.css`. The global header, route names, footer, focus treatment, form controls and spacing language remain consistent across all three pages.

## Narrative

1. **The case:** a valid request can create the wrong refund. Four interactive chapters explain target, competing write, stale-amount retry and verifier verdict.
2. **The idea:** task → disruption → independent final-state check. Define “agent gym” in plain language before using implementation terminology.
3. **The model trials:** same six cases per model. Distinguish valid final states, explicit completion and provider interruptions.
4. **Testing the test:** reject invalid states and accept legitimate alternate strategies. Explain why a totals-only grader can fail.
5. **Scope and continuation:** small known-generator pilot, no production or RL-training claims; link directly into inspectable evidence.

## Routes and continuity

- `index.html`: explanation and guided case, with the same case used by the hero and the detailed viewer.
- `experiments/viewer/`: actual model runs; a readable timeline and selected-moment explanation precede optional exact JSON.
- `dashboard/`: scripted controls and verifier audit. The older single-order matrix is an optional disclosure, with its different task definition explicit.

Deep links use `?episode=<public synthetic ID>&step=<number>#replay`. The guided case opens its exact step 5; the correct-model link opens its successful finish. V0.1 `?policy=...&family=...` links continue to work. Backlinks and next actions connect every route. Filters replace the current URL rather than creating a long browser-history chain.

## Interaction and accessibility

- A four-tab case follows the ARIA tab pattern; arrows/Home/End change chapters. Next/Previous move attention to the new panel, while retaining a visible path through the case.
- Mobile navigation has an expanded state and Escape closes it and returns focus.
- Real buttons and links, labelled selects, visible focus, skip links, one H1 per page and sequential heading structure.
- Meaning is conveyed in words and numbers as well as color. Raw IDs and code can wrap.
- Normal text contrast at least 4.5:1. Primary touch actions at least 44px tall. No essential hover-only behavior.
- No autoplaying story or scroll hijack. CSS depth belongs to the hero illustration; state transitions and gentle reveals are the primary motion. Reduced-motion disables animation and smooth scrolling.
- Test 320/375/768/1280 widths, narrow landscape and expanded disclosures. Intentional data-table/timeline scrolling stays inside its own container.

## Evidence discipline

The frontend reads committed reports. It never invents model results or merges scripted rollouts with model trials. Currency display is simulated USD from integer cents; no real financial action is possible. Four interrupted 20B runs remain interruptions even when earlier committed errors are separately visible. The 120B model’s correct states and missing-finish failures remain distinct. Finite verifier coverage is not described as proof of completeness.

## Research and skill use

Installed UI UX Pro Max v2.15.0 from the upstream repository using Codex's skill installer. Its priority rules for navigation, disclosure, contrast, focus, reduced motion and responsive layout informed this implementation. Its automated portfolio/FAQ layout matches were unsuitable, so those structures were not adopted or persisted as recommendations. The custom narrative above is a deliberate project-specific design decision.

References inspected in the in-app browser:

- [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/v2.15.0): accessibility and design-system guidance.
- [Resend](https://resend.com/): direct product explanation and restrained technical detail.
- [Metrivo – Untangle](https://www.framer.com/marketplace/templates/metrivo-untangle/): connected how-it-works pacing and cause/effect composition.
- [Overtake](https://www.framer.com/marketplace/templates/overtake/): evidence-led storytelling and varied section rhythm.

References inform principles, not copied template code, imagery, branding or claims.
