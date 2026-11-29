# <img src="public/icons/butterfly.png" alt="" width="36"> sama-sama

A shared organizer for couples to track tasks, bills, and everyday spending. The interactive demo opens as Maya in a fictional household.

**[Try the demo](https://beekind78.github.io/sama-sama-portfolio/)** · [Read the case study](docs/update-case-study.md) · [View tests](https://github.com/beekind78/sama-sama-portfolio/actions/workflows/verify.yml)

<a href="docs/demo-home.png"><img src="docs/demo-home.png" alt="Home showing the quick expense button and the shared tasks for Maya and Adam" width="245"></a>
<a href="docs/demo-finance.png"><img src="docs/demo-finance.png" alt="Finance showing money in, money out, and paid bills for the selected pay cycle" width="245"></a>

*Home for everyday actions. Finance for the pay-cycle totals.*

## Try it in 30 seconds

1. On **Home**, tap **Add expense**. Log a coffee for RM18.50 and select Adam as the payer.
2. Open **Finance → Expenses** to find the coffee and the updated total. Reload to see the entry persist in the same browser.

To see how the app handles bills around payday, open **Finance → Paid bills → Home internet** and compare **Paid on** with **Due on**. For Chat, open **Pinned → Show in chat** to see a pinned message in context.

Changes stay in this browser. **Reset demo** restores the fictional starting records.

## Run locally

From the repository, start the demo with Python 3.

```sh
python scripts/serve.py
```

Open [the local demo](http://127.0.0.1:8792/) in a browser.

## Design and implementation

- The HTML, CSS, and JavaScript are based on the private app's v1.31.0 release. The demo uses a local storage adapter with fictional profiles and browser-only data.
- Finance stores amounts in integer sen and uses Malaysia dates. Paid bills are grouped by actual payment date in the dashboard. The bill's due date remains available for planning.
- Navigation stores view snapshots in memory, preserving context as you go Back. Chat jump-to-message uses the same view logic as the original app.
- The separate demo service worker caches the app shell. The sample records use browser storage under the `sama-sama-demo:` prefix. The source includes the version-aware updater and tests for its genuinely waiting update and draft guard.
- GitHub Pages serves the reviewed `public/` contents from the `gh-pages` branch. The demo loads its files relative to the project URL so its icons, manifest, and service worker stay under `/sama-sama-portfolio/`.

## Run the checks

```sh
npm test
python scripts/check_snapshot.py --staged
```

Use Node.js 22 for the tests. For an already committed repository, run the checker without `--staged` to inspect `HEAD`. GitHub Actions runs both checks. See [verification notes](docs/validation.md) for the evidence behind the demo and [the source allowlist](scripts/public-files.txt) for what is reviewed before publication.

## Credits

The project owner defined the workflows, reviewed designs, and exercised earlier app releases on iPhone. Codex assisted with implementation, tests and documentation. Third-party font and icon notices accompany the [Fraunces font](public/fonts/OFL.txt) and [IconMCP icons](public/THIRD-PARTY-LICENSES.txt). Demo names, messages, bills and amounts are fictional.
