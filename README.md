<p align="center">
  <img src="logo.svg" alt="Chama Ledger logo" width="96">
</p>

<h1 align="center">Chama Ledger</h1>

<p align="center"><em>Every shilling, in the open.</em></p>

<p align="center">
  One shared, trustworthy record for Kenyan chamas: contributions, fines, loans, welfare and the merry-go-round.
</p>

<p align="center">
  <a href="https://otienoryan786-lab.github.io/chama-ledger/">Live demo</a> · <a href="https://otienoryan786-lab.github.io/chama-ledger/app.html?mode=demo">Try the app with demo data</a>
</p>

![Dashboard screenshot](docs/dashboard.png)

## Screenshots

| Loans | Merry-go-round and welfare |
|---|---|
| ![Loans](docs/loans.png) | ![Funds](docs/funds.png) |

| Members | On a phone |
|---|---|
| ![Members](docs/members.png) | <img src="docs/mobile.png" alt="Dashboard on a phone" width="260"> |

The screenshots show the built-in demo data (a made-up group), not real members.

## The problem

Chamas (savings groups) move a lot of money every month, but most keep their records in three places: **ledger books, WhatsApp chats and Word documents**. That causes the same problems again and again:

- Members dispute whether they paid, and nobody can prove it.
- M-Pesa codes get lost in message threads.
- The treasurer calculates fines, loan interest and the merry-go-round by hand.
- When a treasurer leaves, the history leaves with them.

Chama Ledger replaces the notebook with one record that anyone in the group can check.

## Features

**Contributions**
- Fixed contributions, or an **own monthly amount for each member** for groups where people pay what they can afford.
- Arrears worked out per member from the group's start month.
- Payments by **M-Pesa or cash**. A **duplicate M-Pesa code is rejected**, which prevents most disputes.
- **Balance brought forward** for members who paid before the group started using the app.

**Fines, welfare and loans**
- **Late fines** with rules set per chama: due day, grace days, and a flat amount, an amount per day late, or a percent of the contribution.
- **Welfare fund** with monthly collection, a balance and payouts with reasons.
- **Loans with interest**, either flat or reducing balance, with instalments, repayments and the balance still owed.

**The moments that break chamas**
- **A member leaves:** a settlement that shows every line (savings, any pot already received, loans, fines, welfare, an optional share of income and an optional exit fee), a refund paid in instalments, and a printable agreement. What they owe is settled from their savings, and the books stay balanced.
- **Handing over to a new official:** a pack of what the group owns, owes and expects, a checklist, a required recent check of the books, and an acceptance the incoming official types in. The handover is recorded in the audit trail with a checkpoint.
- **Lending that does not sink the group:** limits as a multiple of savings, open loans per member, longest term and guarantors, all set by the group. Guarantors are checked against what they can afford, each loan gets a plain-words affordability read, and going beyond a rule needs a recorded reason.
- **Repayment calendar and escalation:** what is due and late, with a ladder from a friendly reminder to telling the guarantors. Loans already out are rated Low, Medium or High risk, and a loan can be restructured (spread over more months, or paused) with the agreement recorded.
- **Flexible contributions:** an agreed payment holiday, a reduced amount or a make-up plan. The months are not counted as arrears and carry no fine, and the member's explanation shows why.
- **Decision registry:** every decision with an owner, a due date, a status and the meeting or loan it came from. Approved decisions carry into the next meeting, and the app says plainly when one person holds most of the loans, arrears, approvals or open work.
- **Money school:** short explainers in English and Kiswahili, attached to the labels that cause questions. The Kiswahili is a first draft for a fluent speaker to check.

**Safeguards**
- **Audit trail:** every change is logged with the time and who made it, in a chain where each entry carries a fingerprint of the one before. A change, removal or reordering breaks the chain, a deleted payment stays in the trail, and changes made outside the app are found when it opens.
- **Checkpoints:** a short code (for example `CL-120-A1B2C3D4E5F6`) to send to the group's WhatsApp after each meeting. Anyone can later check that the records before it were not rewritten.
- **Receipts:** a receipt for every payment, sent to the member on WhatsApp in one tap.
- **Reconcile:** compare the books with the real money (bank, paybill and cash), keep a history of checks, and compare a pasted M-Pesa statement with the records.
- **Welfare protection:** a reserve, a claim limit and a limit on claims per member per year. A claim that breaks a rule shows which one and needs a recorded reason.

**Documents**
- **Constitution** drafted from the group's own rules, edited, adopted (who approved, when, with a fingerprint of the text) and printed for signing.
- **Registration pack:** member list for signatures, founding minutes and a bank-account resolution. National ID numbers are never stored.
- **Financial statements** for any period (money received and paid, and the position), and an annual report.
- **Track record:** a reliability score with six measures, and a printable report that names no members.
- The reasoning, and what needs a server or a partner, is in [docs/STRATEGY.md](docs/STRATEGY.md).

**Meetings**
- **Schedule** monthly, annual general or special meetings. A notice with the agenda can be copied for the group's WhatsApp.
- **Suggested agenda from the books:** contributions and arrears, loans behind schedule, who takes the merry-go-round pot, and expenses waiting for approval. You can add, reorder and remove items.
- **Register** with Present, Late, Apology and Absent, and a live **quorum** check against the group's own quorum rule.
- **Attendance fines** from the group's policy (absent fine, late fine, apology excused or fined). Closing the meeting posts them to each member's dues. Correcting the register later re-works the fines, and a fine can be waived.
- **Minutes and decisions** under each agenda item, **action items** with an owner and a due date, and **matters arising** carried into the next meeting.
- **Copy or print the minutes**, with space for signatures.

**Trust and transparency**
- **Group health:** a score out of 100 and a short, plain-language list of what needs attention (members behind, late loans, expenses waiting). The scoring is tested.
- **Every figure explained:** open a member and expand **Why is this the amount?** to see contributions, fines, welfare, the pot and loans worked out line by line.
- **Ledger:** every payment, loan, payout and expense as a balanced entry. Search by name, code or date, filter by fund, and export it, so a dispute can be settled in a minute.
- **Statements:** a printable statement for each member, and a **link** a member can open on their own phone with no account. The statement travels inside the link (after the `#`), so it is never sent to a server.
- **Projection:** on the Year-end page, see what each member gets if the period ended today and what they get if members keep paying. Slide the payment rate to see the effect.

**Designed to be used on a phone**
- **The circle:** the Overview shows every member as a dot in a ring, like the logo. Green has paid, gold is part paid, red is not yet, and the person who takes this month's pot is ringed. Select a dot to open that member.
- **Clear navigation:** pages grouped under Money, Group, Records and Your chama, each with an icon. On a phone, a tab bar for the four most-used pages and a sheet for the rest.
- **Headline figures** with a trend line and a progress meter, initial avatars, plain-text status badges, and add-forms that fold away once you have data.
- **Tables become cards** on a phone, so nothing scrolls sideways.
- The thinking behind it is in [docs/DESIGN.md](docs/DESIGN.md).

**An app that feels like one**
- **Works offline and installs** on a phone's home screen (a progressive web app).
- **Quick search and actions** with `Ctrl+K` (or `/`, or the + button on a phone): jump to a page, open a member or record a payment.
- Light, dark and automatic themes, figures that count up when they change, and **Undo** after deleting a payment.

**Group policy**
- Each chama sets its own rules in **Settings** and on the **Year-end** page: merry-go-round as its own pot or paid from the contributions, how expenses are approved, and how the year-end share-out works. The app follows the policy instead of forcing one way.
- **Templates:** start from a ready-made policy (small friends' chama, savings and investment group, formal group with votes) and adjust it.
- **Expenses with approvals:** the treasurer records them directly, officials sign off (multi-signature), or members vote. Smaller amounts can skip approval. The person who recorded an expense cannot approve it, each expense shows who approved or declined it, and a WhatsApp message asks an approver to review. Approved expenses are taken off the year-end income automatically.
- **A balanced ledger:** every payment, fine, loan, payout and expense is worked out as a balanced entry between named funds (savings, fines, welfare, the merry-go-round pot, loans owed, loan interest, expenses and cash). The **Funds** page shows each fund, checks that the books balance, and estimates the cash that should be in the account. Nothing is stored twice, so the ledger cannot drift out of step with the records.

**Year-end and calculators**
- **Year-end share-out** from your own records. Choose how your chama shares: by savings, by savings and time, or equally. It can add loan interest and fines, add other income, take off expenses and unpaid loans, and return savings or only the share. Print it, copy it or download it as CSV.
- **Calculators** for any chama, with no setup: loan schedules (flat or reducing balance), late fines, merry-go-round plans, a quick year-end, savings goals and loan limits.

**Merry-go-round**
- Rotation order you can reorder or draw at random, a list of past and coming rounds with the pot, and a record of each payout.

**Dashboard**
- Overview cards, a six-month collections chart with a target line, a progress ring, biggest arrears and latest payments.
- Member search and filters (paid, not paid, in arrears), plus a member profile with history.
- **WhatsApp reminder** button that opens a ready-written message for a member who owes money.

**Bringing in existing records**
- **Paste WhatsApp or M-Pesa messages.** The app finds the M-Pesa code, amount, date and sender, with a preview before saving.
- **Paste a table from Word or Excel**, with months across the top and member names down the side.
- Every import shows a preview where you can fix details, and duplicates are flagged and skipped.

**Data**
- CSV export of all payments.
- A **My chama / Demo data switch** in the top bar. Explore a made-up group any time, then switch back. The demo is stored separately, so your real records are never touched.

## How to run

No install and no build step. You only need a browser.

1. Download or clone the repository.
2. Open `index.html`, the welcome page, and click **Open the app**. You can also open `app.html` directly.
3. Click **Explore with demo data** to look around, or use **Open the app** and go to **Settings** to enter your group's details. Inside the app, the **My chama / Demo data** switch and the **Welcome page** link are in the top bar.

```bash
git clone https://github.com/otienoryan786-lab/chama-ledger.git
cd chama-ledger
# then open index.html in your browser
```

## Tests

The rules in `engine.js` (policy, ledger, share-out, expense approvals) have automated tests. They need only Node.js:

```bash
node tests/engine.test.js
# or: npm test
```

The browser smoke test (`python3 tests/smoke.py`) opens the real app and exercises the main features end to end. The same unit tests run automatically on GitHub whenever code is pushed. `tests/site.test.js` checks that every script, stylesheet, image, icon and offline-cache entry the pages point to actually exists, so a file that was forgotten during an upload shows up as a failed check instead of a blank page.

## How data is stored

Everything is saved in your browser's `localStorage`. There is no server, and nothing leaves your device. This is fine for trying the app out, but it means:

- Data lives on one device and one browser only.
- Clearing browser data erases it, so use **Download payments (CSV)** to keep a copy.
- Please don't commit real member names, phone numbers or exported CSV files to this repository.

A shared database with logins is the next phase (see the roadmap).

## Importing your records

**WhatsApp or M-Pesa messages.** Paste one message per line. Each line needs a 10-character M-Pesa code, for example `SJK4X9ABCD`:

```
SJK4X9ABCD Confirmed. Ksh2,000.00 received from WANJIKU KAMAU 0712000001 on 5/11/26
```

**Tables from Word or Excel.** The first row has the months (`Jan`, `Feb` or `2026-01`), the first column has names, and the cells hold the amount paid:

```
Name              Jan    Feb    Mar
Wanjiku Kamau     2000   2000
Otieno Odhiambo   2000          2000
```

Records imported from a table have no payment date, so they are treated as paid on the due date and don't produce late fines.

## Project structure

```
chama-ledger/
├── index.html   Welcome page: what Chama Ledger is, who it is for, project status
├── welcome.css  Styling for the welcome page
├── app.html     The app: dashboard, members, payments, loans, funds, expenses, year-end, calculators, import, settings
├── style.css    Styling for the app, including the mobile layout
├── app.js       Logic: data, money rules, rendering, import, demo data
├── engine.js    The rules: policy, balanced ledger, share-out and expense approvals (no page code, tested in Node)
├── governance.js   Screens and helpers on top of the engine: roles, merry-go-round pot, Expenses, fund balances
├── calculators.js  Calculators and the year-end share-out
├── _headers     Security headers for hosts that support them
├── LICENSE      Terms of use
├── SECURITY.md  What must never be committed, and how to report problems
├── tests/
│   ├── engine.test.js    Node tests for policy, ledger, share-out, approvals and meetings
│   ├── insights.test.js  Node tests for the health score and insights
│   ├── audit.test.js     Node tests for the audit chain, checkpoints and tampering
│   ├── record.test.js    Node tests for the track record and the constitution builder
│   ├── rules.test.js     Node tests for exits, handover, lending, flexibility and decisions
│   ├── smoke.py          Browser smoke test (needs Python and Playwright)
│   └── site.test.js      Checks that every file the pages need exists
├── package.json  Lets `npm test` run the tests
├── .github/workflows/test.yml  Runs the tests on every push
├── meetings.js  The Meetings page: agenda, register, minutes, action items, notice and printing
├── rules.js     Exit settlements, handover, lending rules, flexible contributions, decisions (pure, tested)
├── lifecycle.js   Payment holidays, a member leaving, handover
├── lending.js     Lending guardrails, guarantors, repayment calendar, restructuring
├── decisions.js   Decision registry and the balance of power
├── learn.js       Money school (English and Kiswahili)
├── audit.js     Tamper-evident audit chain and checkpoints (pure, tested)
├── record.js    Track record score (pure, tested)
├── constitution.js  Builds a constitution draft from the group's rules (pure, tested)
├── safeguards.js  Audit trail screen, receipts, reconciliation, welfare checks
├── documents.js   Constitution, registration pack, statements and track record
├── insights.js  Group health score and insights (pure, tested)
├── ui.js        Theme, quick search, toasts with undo, install and offline status
├── trust.js     Group health panel, ledger, explanations, statements and projection
├── statement.html, statement.js, statement.css  The member statement page
├── welcome.js   Hides a welcome-page screenshot that fails to load
├── design.css   The design system: tokens, components, phone layout
├── design.js    Icons, avatars, the circle, figure decorations, phone tab bar and sheet
├── theme.js     Applies the saved theme before the page draws
├── manifest.webmanifest, sw.js, icons/  Install and offline support
├── docs/COMPETITORS.md  Competitor research and where Chama Ledger is different
├── docs/DESIGN.md       Design principles, tokens and components
├── docs/STRATEGY.md     What the strategy ideas became, and what needs a server or partner
├── logo.svg     Logo and favicon
├── docs/        Screenshots used in this README
└── README.md
```

Plain HTML, CSS and JavaScript, with no frameworks or libraries. The charts are drawn as SVG by `app.js`.

## Security and ownership

- The repository contains **no secrets and no real member data**. A chama's records stay in the user's own browser. See [SECURITY.md](SECURITY.md).
- Pages carry a Content-Security-Policy that blocks scripts and requests from anywhere but this site. `_headers` adds more protections on hosts that support it.
- The code is published to be read, not reused. See [LICENSE](LICENSE): all rights reserved, with no copying, hosting or commercial use without permission.
- Expense approvals are local records against member roles, not verified signatures. The app has no sign-in or identity verification yet, so approvals rely on honesty until logins arrive.
- A statement link contains that member's figures inside the link. Anyone who has the link can read it, so send it only to the member. It is not signed, so it is a convenience copy and not proof.
- Kenya's Data Protection Act, 2019 applies to anyone who holds members' personal data. Today the data stays on the user's own device. A server-based version will need a privacy notice, member consent and legal advice (see [docs/COMPETITORS.md](docs/COMPETITORS.md)).
- The audit trail makes changes visible but cannot make them impossible. Someone with access to the device could rebuild it, which is why checkpoint codes should be shared with the group. A server is needed for real immutability.
- Front-end code can always be read by anyone who opens the app, so anything that must be trusted (logins, who sees which chama, M-Pesa) will live on a server in the next phase, with secrets kept in environment variables.

## Roadmap

- [x] Dashboard, members, payments and CSV export
- [x] Import from WhatsApp messages and Word or Excel tables
- [x] Own monthly amounts, late fines, welfare fund, loans and merry-go-round
- [x] Welcome page that explains the project and links into the app
- [x] Switch between your own records and demo data
- [x] Group policy with templates: merry-go-round modes, expense approvals and remembered year-end choices
- [x] Balanced ledger with fund balances and an estimated cash position
- [x] Automated tests for the rules, run on every push
- [x] Group health, ledger search, explanations, statement links and projection
- [x] Installable, offline-capable app with quick search and dark mode
- [x] Competitor research ([docs/COMPETITORS.md](docs/COMPETITORS.md))
- [x] Meetings: agenda, register, quorum, attendance fines, minutes and action items
- [x] Design system: the circle, grouped navigation, icons, avatars, badges and a phone tab bar
- [x] Tamper-evident audit trail with checkpoints, WhatsApp receipts and reconciliation
- [x] Welfare reserve and claim controls
- [x] Constitution builder, registration pack, financial statements and track record
- [x] Member exit and refund, handover, responsible lending, flexible contributions, decision registry, Money school
- [ ] Investments decision room with a due-diligence checklist
- [ ] Welfare claims register (claim types, evidence, cooling-off, vote tallies)
- [ ] A group summary link members can open without asking the treasurer
- [ ] Kiswahili
- [ ] Fine cap setting
- [ ] Loan limits and guarantors
- [x] Year-end share-out of savings and interest
- [x] Calculators for loans, fines, rotations, year-end, savings goals and loan limits
- [ ] Backend and database, so a whole group shares one record
- [ ] Member logins and roles (treasurer, official, member)
- [ ] M-Pesa STK push for contributions
- [ ] Automatic SMS and WhatsApp reminders
- [ ] Printable monthly statements

## Built from field research

The features come from conversations with real chamas. So far:

- Records are kept in ledger books, WhatsApp chats and Word documents.
- Some chamas fix the contribution and others set it by what each member can afford.
- Late fines exist and differ from one chama to the next.
- Most chamas run a merry-go-round, some have a welfare fund, and most give loans with interest.

More research is under way, and the rules in the app will keep following what chamas actually do.

## Author

**Ryan Otieno**, graphic designer and software development student, Nairobi, Kenya. Chama Ledger is a portfolio project built to solve a real problem for community savings groups.

## Contributing and feedback

Treasurers and chama members: if the rules in your group are not covered here, please open an issue and describe how your chama handles them.
