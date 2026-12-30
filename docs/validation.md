# Portfolio verification

## Selected PWA v1.37.9 workflows · PR candidate

- `npm test` passed 97 tests. The new parity coverage includes fictional Baby profile and pumping-side seed data, breastfeeding timer persistence, grocery cash versus card treatment and Undo, savings balance history, and editable statement parsing.
- JavaScript syntax checks passed for the updated app, demo adapter and feature modules. Python bytecode compilation passed for the publication checker, and `git diff --check` found no whitespace errors.
- The candidate uses a browser-local adapter and synthetic Maya, Adam and Mika records. Statement OCR assets are self-hosted and run in the browser. Notification controls state that push alerts are paused in the demo.
- The publication checker pins SHA-256 hashes for the six bundled OCR runtime and language-model assets. This avoids slow, misleading secret scans over minified vendor code while rejecting any changed asset until it is reviewed and re-pinned.
- A fresh-origin localhost smoke check showed the seeded Mika profile, breastfeeding side durations, the both-sides pump record, and Today totals (1 feed, 1 diaper, 75 ml pumped). Browser-driven timer interaction was not confirmed during this pass; its switch, pause and restore logic is covered by tests. Physical iPhone/Safari checks remain pending.

## Home, Restock, and Planner · v1.32.5 local candidate

- Chromium Light at 390 CSS pixels and WebKit Dark at 320 CSS pixels verified the centered Home tab, More menu, direct active-trip shortcut, single-item category review and bulk categories. Both runs exercised short, medium and full row drags, confirmation, completion, and Undo.
- Copying Oats from the fictional past trip preserved the original and added it once to the active trip. The review skipped Rice because the destination already contained it. The copied item survived a reload.
- Focused regression tests cover Malay quantity parsing, batch saves and duplicate protection, past-trip copy retries, and task removal and restoration. These checks use the browser-local demo and mobile emulation.

## Shopee purchases · v1.32.4 local candidate

- The 86-test suite passed. Four regression cases cover atomic purchase storage, stale saves, linking an existing Expense once, keeping an edited Expense during Undo, and adding the sample to existing demo storage while preserving saved records.
- Chromium Light at 390 CSS pixels and WebKit Dark at 320 CSS pixels accepted an HTTPS Shopee Malaysia link and rejected an unrelated host. A fictional RM29.90 purchase increased Money out from RM194.20 to RM224.10. The purchase survived reload, and Undo restored RM194.20.
- Both browser checks caught an existing Expense with the same payment date and amount. Linking it and undoing the link left Money out unchanged. Reset demo restored the original sample list. No requests left the local demo, and there were no uncaught JavaScript errors.
- This is a browser-local demo. These checks use fictional records and mobile emulation. They do not test Shopee checkout, the household database, or Safari on a physical iPhone.

## Pay-cycle bill planning · v1.32.2 local candidate

- The 82-test suite passed. Seven new regression cases cover forecasting across months and years, recurring and edited occurrences, cycle boundaries, the sample ledger, and preserving the original billing month when recording a payment.
- At 390 CSS pixels in Chromium Light and 320 CSS pixels in WebKit Dark, the fresh demo started with RM194.20 in Money out, RM450.00 still to pay, and RM750.00 estimated after bills. Marking the previous-month water bill paid increased Money out to RM294.20 and reduced unpaid bills to RM350.00. Cancel, Undo, reload, and Reset demo behaved as expected. Linking a previously logged expense to the rent payment kept Money out unchanged for that payment. Both browser runs completed with zero external requests, failed responses, or page errors.
- An independent Chromium upgrade check served the published v1.32.1 snapshot and this candidate at the same project path. The v1.32.2 service worker waited while a Calendar draft was open. After the draft closed and Update now was applied, the new worker controlled the page and browser storage retained the saved expense and event without adding the new fixtures to that store.
- The Finance screenshot uses a fresh fictional household. The proposed Git snapshot passed the publication checker. Native iPhone review and GitHub Actions for this candidate are pending.

## Calendar, Chat Reply, and Back

- The demo suite passed 75 Node.js tests. It covers custom event duration, midnight and year boundaries, old same-day events, reply storage and retries, and hierarchical browser history.
- Sixteen independent Chromium and WebKit journeys at 320 and 390 CSS pixels exercised Calendar, Chat, Back, and Finance under `/sama-sama-portfolio/`. The tests saved and reopened an overnight event and a quoted photo reply, jumped to the original message from its quote, and checked Back from Calendar, Bills, Chat Pinned, and Search.
- The Chromium upgrade journey started with the previous demo's installed worker and saved records. A dirty Calendar form blocked the update. After the form closed, the v1.32.1 worker activated and the existing records were still available. An already open demo showed the saved photo offline. A cold offline reload showed the reconnect screen, and the records returned when the connection resumed.
- All 1,727 HTTP requests observed across those 17 journeys stayed within the demo path.
- These browser checks use fictional records. The iPhone's interactive edge preview and native Camera flow remain for device testing in the portfolio demo.

## Initial portfolio snapshot

The demo was exercised locally on 29 November 2026. Its UI is based on the reviewed v1.31.0 website release. It uses a separate browser-storage adapter, a local media transport and a service worker dedicated to the demo.

## Checks

- `npm test` passed 59 tests with Node.js 22. The suite covers finance boundaries, sample records, chat logic, view navigation and app updates.
- Independent Chromium review passed five journeys at phone widths. Home began at RM84.20. Adding RM18.50 with Adam as payer moved it to RM102.70, and both the amount and payer persisted across a reload.
- Finance reconciled the RM110.00 sample internet bill on the same payment date in its pay cycle and calendar month. Payment details showed 25 November as Paid on and 3 December as Due on.
- Chat opened the pinned row in context and restored the Pinned view and unsent draft on Back. Reset restored the initial records and preserved unrelated test keys in local and session storage.
- During the exercised flows at 320 and 390 CSS pixels, Chromium recorded 184 local HTTP requests, zero external HTTP attempts and zero uncaught JavaScript errors. The server binds to the local machine and serves only `public/`.
- The README screenshot was captured from a clean 390 × 844 Light demo session. Its visible content was inspected and the saved PNG contains no ancillary metadata.
- The publication checker passed for the 70 files in the first public commit. The [first GitHub Actions run](https://github.com/beekind78/sama-sama-portfolio/actions/runs/46258999482) verified commit `59401e4` and passed all 59 tests.

## Scope

The checks above cover the first portfolio snapshot. Native Safari and Home Screen behaviour on physical iPhones, Google sign-in, Firestore rules, and cross-device synchronisation are outside that review.

## GitHub Pages candidate

- The 61-test suite includes checks for a manifest served from the project subdirectory and a service worker that caches only its own site files.
- Fresh Chromium sessions at 320 and 390 CSS pixels exercised the demo mounted under `/sama-sama-portfolio/`. The local root served by Python was checked at 390 CSS pixels.
- Adding RM18.50 for Adam increased the logged expenses from RM84.20 to RM102.70. The entry, amount, and payer survived refresh. Reset restored the sample amount. The cached app shell loaded offline, and reconnecting restored the expense view.
- Each run finished with no uncaught JavaScript errors, failed HTTP responses, or requests outside the demo URL. The Finance screenshot was taken before any test edits.
