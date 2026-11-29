# A first install looked like an update

## What happened

On a fresh browser visit, the app could show **Update now** as soon as the service worker first took control. The prompt looked the same as a real app upgrade. This was reproduced in Chromium on the v1.30.1 release.

## What changed

The [updater](../public/updates.js) uses the app version and asks the service worker which version it serves. Initial activation stays quiet. A different waiting version can offer an update. The app still checks for an unsent Chat draft, a form or other ongoing work before it lets a reload proceed. This guard also matters when a draft appears while the service worker is activating.

## Evidence

- The [automated updater tests](../tests/updates.test.js) cover first activation, an actual waiting version, a repeated controller event, a worker that does not answer the version query, and protecting a draft while an update is applied.
- During the original v1.31.0 release, a local Chromium test exercised installing the app and applying a genuine waiting worker. It kept an edited draft intact until the update could proceed. The tested static files were deployed to Cloudflare Pages, where the served assets were checked against the reviewed ZIP.
- This portfolio snapshot includes the updater and its selected tests. The local demo models sample household data. Its test results are separate from physical iPhone verification and the private cloud environment.
