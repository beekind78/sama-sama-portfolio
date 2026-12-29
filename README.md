# <img src="public/icons/butterfly.png" alt="" width="36"> sama-sama

A shared organizer for couples to track tasks, bills, and everyday spending. The interactive demo opens as Maya in a fictional household.

**[Try the demo](https://beekind78.github.io/sama-sama-portfolio/)** · [Read the case study](docs/update-case-study.md) · [View tests](https://github.com/beekind78/sama-sama-portfolio/actions/workflows/verify.yml)

<a href="docs/demo-home.png"><img src="docs/demo-home.png" alt="Home showing the quick expense button and the shared tasks for Maya and Adam" width="245"></a>
<a href="docs/demo-finance.png"><img src="docs/demo-finance.png" alt="Finance showing RM450 in unpaid bills and RM750 estimated after bills" width="245"></a>

*Home for everyday actions. Finance for planning the current pay cycle.*

## Try it in 30 seconds

1. Open **Finance → Pay cycle** on a fresh demo. The example shows **RM450.00** still to pay and **RM750.00** estimated after bills.
2. Tap the circle beside **Sample water bill** and choose **Mark paid** with today's date. **Money out** goes from RM194.20 to RM294.20, and **Bills still to pay** drops to RM350.00. The estimate stays at RM750.00 because the RM100.00 bill moves from unpaid bills into recorded payments.
3. Tap **Undo** to restore the bill, or reload to see the saved payment.

To try the other flows:

- **Restock**. Use the **Weekly shop** card on Home to open the active list. Paste a list such as `kentang 1 biji, bawang merah 2 biji` and review the categories before saving. From **More → Restock → Past trips**, open **Last week’s shop** and copy **Oats** to **Weekly shop**. Rice is skipped because the active trip already has it.
- **Planner**. Open **More → Planner**. Switch between Notes and Tasks using the bottom control or by swiping across the content. Swipe right on a task or shopping item to change its status. Swipe left to reveal Remove, then confirm or cancel.
- **Shopee purchase**. Open **Home → Restock → Shopee**. Mark **Foldable shopping bag** bought for RM29.90 on today’s date. On a fresh demo, **Finance → Pay cycle** shows Money out increasing from RM194.20 to RM224.10. Refresh to see the saved purchase. In **Shopee → Bought**, tap the checkmark and confirm **Undo purchase** to return to RM194.20. The example link opens a Shopee Malaysia search.
- **Calendar**. Open **New event** and set **Starts** to 23:30. **Ends** moves to 00:30 with the next day's date. Set your own end time to keep that duration when you move the start.
- **Chat**. Swipe right on Adam's message, or open its options and choose **Reply**. Send a reply and tap the quote to find the original message. The **+** button opens the photo controls.
- **Back**. Go to **Home → Finance → Calendar**, then use browser Back to reach Home. From **Bills**, Back goes to Finance first.
- **Expenses**. On **Home**, tap **Add expense**, log a coffee for RM18.50 with Adam as payer, and find it under **Finance → Expenses** after reloading.
- **Finance**. Open **Paid bills → Home internet** and compare **Paid on** with **Due on**.
- **Baby · Today**. Open **More → Baby → Today**. The fresh demo includes fictional profile Mika and sample feed, diaper and pumping records. Choose **New log → Feed → Breastfeeding timer** to switch between Left and Right, pause, then save. Choose **Pump** to log an amount and side. All Baby records are made up for this demo.
- **Restock totals**. Open **More → Restock**. The collapsed **Groceries by month** card separates Cash and Credit card. Open **Weekly shop**, then **Finish trip** to record a total. Cash links or creates one Food expense; a card total stays out of Expenses for you to record later from its statement. Undo restores the trip and any generated Expense.
- **Savings across accounts**. Open **More → Savings**. Add an asset and record a balance; the total uses each asset's latest balance. Expand **Balance history** to see earlier snapshots. These balances do not change Money out or goal contributions.
- **Statement review**. Open **Finance → Expenses → Scan transactions**, then choose **Try a fictional sample**. Edit descriptions, dates, amounts, categories and payer, skip rows you do not want, and save the selected examples. You can also choose your own PNG, JPEG or WebP transaction screenshot. Recognition runs locally in the browser; the screenshot is not uploaded.

Changes stay in this browser. **Reset demo** clears your edits and loads a fresh set of fictional records.

## Run locally

From the repository, start the demo with Python 3.

```sh
python scripts/serve.py
```

Open [the local demo](http://127.0.0.1:8792/) in a browser.

## Design and implementation

- The portfolio demo mirrors selected workflows from the private PWA's v1.37.9 release. It uses a local storage adapter with fictional profiles and browser-only data. It does not connect to the household's Firebase, Supabase, notification service or production app.
- Finance stores amounts in integer sen and uses Malaysia dates. Payments count on the date they were made. The bill planning card uses each occurrence's due date, even when a pay cycle crosses a month boundary. The estimate subtracts the displayed unpaid bills from recorded net cash flow.
- A Shopee purchase and its new Expense are saved together in the browser. Linking an existing Expense keeps its original date and amount and does not add a ledger entry. Undo removes the generated Expense if it is unchanged and unused by a paid bill.
- Restock trip totals separate Cash, Credit card and No purchase. Only Cash creates or links a Food expense. Credit card totals remain in the grocery chart until someone records a statement separately.
- Savings assets are balance snapshots, not transfers or expenses. Statement screenshots are reduced to on-device OCR data, shown for row-by-row review and saved only after the visitor confirms the selected rows. The OCR runtime and English language data are self-hosted in the reviewed demo snapshot; notifications remain paused.
- Calendar stores local dates and times with a separate end date for overnight events. Chat saves a short quote from the original message so the reply survives a reload.
- Navigation stores view snapshots in memory and uses the nearest parent screen for Back. Switching main tabs reuses one browser history entry when there is no Forward history to clear.
- The separate demo service worker caches the app shell. The sample records use browser storage under the `sama-sama-demo:` prefix. The source includes the version-aware updater and tests for its genuinely waiting update and draft guard.
- GitHub Pages serves the reviewed `public/` contents from the `gh-pages` branch. The demo loads its files relative to the project URL so its icons, manifest, and service worker stay under `/sama-sama-portfolio/`.

## Run the checks

```sh
npm test
python scripts/check_snapshot.py --staged
```

Use Node.js 22 for the tests. For an already committed repository, run the checker without `--staged` to inspect `HEAD`. GitHub Actions runs both checks. See [verification notes](docs/validation.md) for the evidence behind the demo and [the source allowlist](scripts/public-files.txt) for what is reviewed before publication. The offline screenshot reader adds about 15 MB of local OCR runtime and language-model files to the sample site.

## Credits

The project owner defined the workflows, reviewed designs, and exercised earlier app releases on iPhone. Codex assisted with implementation, tests and documentation. Third-party font and icon notices accompany the [Fraunces font](public/fonts/OFL.txt) and [IconMCP icons](public/THIRD-PARTY-LICENSES.txt). Demo names, messages, bills and amounts are fictional.
