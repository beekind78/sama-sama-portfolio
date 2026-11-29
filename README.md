# sama-sama

A mobile-first shared organizer for two people, built with HTML, CSS and JavaScript. The portfolio edition opens as a fictional household with sample tasks, expenses, bills and chat.

[Run the demo](#run-the-demo) · [Read the update case study](docs/update-case-study.md) · [Review the source snapshot](scripts/public-files.txt)

<img src="docs/demo-home.png" alt="The sama-sama demo home with fictional names, an expense shortcut and a shared task" width="350">

## Run the demo

Run this command from the repository on a computer with Python 3.

```sh
python scripts/serve.py
```

Open [the local demo](http://127.0.0.1:8792/) in a browser. It opens as Maya. Changes persist in that browser, and **Reset demo** restores the starting records. On Home, Planner and Finance, the bottom navigation provides the main routes. Inside Chat, use its Back button to return to the navigation.

1. On **Home**, add a coffee expense for RM18.50 and choose Adam as the payer. The monthly total grows and the entry is saved under Finance → Expenses.
2. In **Finance**, open **Paid bills** and select **Home internet**. Compare **Paid on** with **Due on**. The bill is paid in the calendar month before its due date but appears in the selected pay cycle.
3. In **Chat**, open **Pinned**, select **Show in chat**, then go Back. The highlighted row appears alongside the neighbouring messages. An unsent text draft is kept while you move between those views.

## Design and implementation

- The UI and business rules are based on the private app's v1.31.0 release. The demo uses a local adapter for storage and fictional profiles. It does not demonstrate Google sign-in, cloud access controls or multi-device sync.
- Finance stores amounts in integer sen and uses Malaysia dates. Paid bills are grouped by actual payment date in the dashboard. The bill's due date remains available for planning.
- Navigation stores view snapshots in memory, preserving context as you go Back. Chat jump-to-message uses the same view logic as the original app.
- The separate demo service worker caches the app shell. The sample records use browser storage under the `sama-sama-demo:` prefix. The source includes the version-aware updater and tests for its genuinely waiting update and draft guard.

## Run the checks

```sh
npm test
python scripts/check_snapshot.py --staged
```

Use Node.js 22 for the tests. For an already committed repository, run the checker without `--staged` to inspect `HEAD`. The GitHub Actions workflow runs the same tests and checks its checkout. The v1.31.0 production verification described in the case study comes from the separate private app. See [local portfolio verification](docs/validation.md) for what was checked in this demo.

## Credits

The project owner defined the workflows, reviewed designs, and exercised earlier app releases on iPhone. Codex assisted with implementation, tests and documentation. Third-party font and icon notices accompany the [Fraunces font](public/fonts/OFL.txt) and [IconMCP icons](public/THIRD-PARTY-LICENSES.txt). Demo names, messages, bills and amounts are fictional.
