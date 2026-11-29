# Local portfolio verification

The demo was exercised locally on 29 November 2026. Its UI is based on the reviewed v1.31.0 website release. It uses a separate browser-storage adapter, a local media transport and a service worker dedicated to the demo.

## Checks

- `npm test` passed 59 tests with Node.js 22. The suite covers finance boundaries, sample records, chat logic, view navigation and app updates.
- Independent Chromium review passed five journeys at phone widths. Home began at RM84.20. Adding RM18.50 with Adam as payer moved it to RM102.70, and both the amount and payer persisted across a reload.
- Finance reconciled the RM110.00 sample internet bill on the same payment date in its pay cycle and calendar month. Payment details showed 25 November as Paid on and 3 December as Due on.
- Chat opened the pinned row in context and restored the Pinned view and unsent draft on Back. Reset restored the initial records and preserved unrelated test keys in local and session storage.
- During the exercised flows at 320 and 390 CSS pixels, Chromium recorded 184 local HTTP requests, zero external HTTP attempts and zero uncaught JavaScript errors. The server binds to the local machine and serves only `public/`.
- The README screenshot was captured from a clean 390 × 844 Light demo session. Its visible content was inspected and the saved PNG contains no ancillary metadata.
- The publication checker passed on the 70-file Git index. The staged files match the local working files, and the repository has no configured remote.

## Scope

This is a local, staged review. The included workflow is configured for GitHub Actions and has yet to run there. Native Safari and Home Screen behaviour on physical iPhones, Google sign-in, Firestore rules, and cross-device synchronisation are outside the demo checks.
