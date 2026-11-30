# From the strategy text to the product

This maps each idea in the strategy text to what exists in Chama Ledger today, what is only partly possible without a server, and what comes next. It is deliberately honest about the limits of an app that runs on a phone with no server, because members' trust is the whole point.

## A note on the numbers

The text opens with a claim that over 10% of chamas fail because of mismanagement or theft. I could not find a source for that figure. The nearest number in the research is a statistic quoted by one vendor's blog (13% of members having had a financial dispute), and that is a vendor claim. Do not quote either figure as fact in marketing until you have a source you can name.

## What each idea became

| Challenge | Idea in the text | Status | What was built, or what is needed |
|---|---|---|---|
| **Trust and embezzlement** | Live bank and paybill reconciliation | **Interim built** | The **Reconcile** page: count the bank, paybill and cash, compare with what the ledger says should be there, keep a history of checks, and compare a pasted M-Pesa statement with the records (missing, different amount, not in statement). A true live connection needs a server plus Safaricom Daraja or bank APIs and their approvals. |
| | Immutable, time-stamped audit log with user ID | **Built (tamper-evident)** | The **Audit trail**: every change is logged with time and who, in a chain where each entry holds a fingerprint (SHA-256) of the one before. Changing, removing or reordering an entry breaks the chain, and changes made outside the app are found when it opens. **Checkpoint codes** shared on WhatsApp let anyone later prove the past was not rewritten. A device cannot offer true immutability, because a determined person can rebuild a chain. The checkpoint is what makes that detectable. A server is needed for real immutability. |
| | One-tap WhatsApp verification | **Built** | A **receipt** for every payment, sent to the member on WhatsApp in one tap. Approval requests and checkpoint messages use the same one-tap pattern. |
| **Legal identity and banking** | One-click compliance reporting | **Built** | **Documents:** a member list with space for ID numbers and signatures, founding minutes, a bank-account resolution, financial statements (money received and paid, and position), and an annual report. Requirements and fees are set by the office or bank, so each document is a starting point to check with them. National ID numbers are never stored. |
| | Digital constitution engine | **Built** | A constitution drafted **from the group's own rules**, so the app and the document cannot disagree. Edit it, adopt it (who approved, which date, a fingerprint of the exact text) and print it for signatures. The adoption is a record, not a claim of legally valid e-signatures. |
| **Credit score and capital** | Group reliability score | **Built** | A **track record** with a 0 to 100 score, six measures, a statement of how many months of records it rests on, and a printable report that names no members. It is not a credit rating. It rewards an intact audit trail. |
| | Sharing the score with SACCOs and banks | **Needs partners and a server** | Needs agreements with lenders and a way to confirm records independently. For now the printed report points the lender to the group's bank statements and checkpoints. |
| **Investments** | Asset tracker and due-diligence checklist | **Planned next** | Needs ledger changes (assets, income, valuations, unit ownership per member) and careful wording so it is not mistaken for financial advice. |
| **Literacy and access** | USSD and SMS for basic phones | **Needs a server and a partner** | Needs a shortcode, a telecom or aggregator account and a backend. |
| | Kiswahili and English | **Planned next** | The visual signals already exist (the circle, bars and status badges). Translation should be done with a native speaker, because financial words matter. |
| **Welfare crises** | Reserve buffer, claim controls | **Built** | Welfare **reserve**, **claim cap** and **claims per member per year**. A claim that breaks a rule shows which one, and goes ahead only with a recorded reason. The Funds page shows the months of cover at the recent pace, and the health panel warns when the fund is below its reserve. |

## Phases, adjusted to what is true

| Phase | Focus | Already built | Still to do |
|---|---|---|---|
| **1: Trust and governance** | Approvals, audit, verification | Multi-signature and majority approvals, tamper-evident audit trail with checkpoints, WhatsApp receipts and requests, reconciliation | Verified approvals from each official's own phone (needs logins) |
| **2: Automation and inclusion** | Money in, wider access | Auto share-out, calculators, statement checks | A backend with logins, M-Pesa collection and live matching, USSD and SMS, Kiswahili |
| **3: Ecosystem** | Capital and growth | Track record report, constitution and registration pack | Lender integrations, investments tracker, a signed and verifiable track record |

## Privacy

Everything above runs on the user's own device. When a server arrives, the Kenya Data Protection Act, 2019 applies to the member data it holds: a privacy notice, member consent and, depending on size, registration with the Office of the Data Protection Commissioner. Take legal advice before then.


---

# Second strategy text: the human failure modes

This text looks beyond bookkeeping to what actually breaks chamas: unclear exits, leadership changes, loans that sink a group, conflict, fraud and a weak meeting culture. Its claims about FinAccess and savings-group research are the author's, and I did not re-verify them, so treat them as a reading list rather than as cited facts.

| Idea | Status | What was built, or what is needed |
|---|---|---|
| **Exit and refund engine** | **Built** | A settlement for a member who leaves, using the group's own choices (share of income or not, welfare returned or kept, pot treatment, exit fee, instalments). Every line is shown, what they owe is settled from savings, a printable agreement is produced, and the ledger stays balanced. A member who owes more than they saved cannot be recorded as leaving until it is collected. |
| **Succession and handover kit** | **Built, with a limit** | A handover pack, a checklist, a required recent reconciliation, typed acceptance, role transfer and an audit checkpoint. Time-limited read-only access for the former official needs logins and a server, so the checklist covers bank and device access instead. |
| **Responsible lending** | **Built** | Loan limits, open-loan and term limits, a guarantor register with exposure checks, an affordability read, a repayment calendar with an escalation ladder, risk ratings, restructuring, and recorded overrides. Checking whether a member borrows from other groups is not possible without shared data. |
| **Governance balance dashboard** | **Built** | Flags when one person holds most of the loans, arrears, expense approvals or open decisions. Voting power is equal in a chama, so it is not measured. |
| **Decision registry** | **Built** | Decisions with owners, due dates, statuses and links to meetings, loans and expenses. Open ones carry into the next meeting. |
| **Contribution flexibility** | **Built** | Payment holidays, reduced amounts and make-up plans, agreed by an official, kept out of arrears and fines, and explained to the member. |
| **Plain-language money school** | **Built (draft)** | Fifteen explainers in English and Kiswahili, attached to the labels that cause questions. The Kiswahili needs review by a fluent speaker. |
| **Welfare claims register** | **Partly built** | The reserve, claim cap and yearly limit exist. Still to do: claim types, an evidence checklist, a cooling-off period and vote tallies. Claim history visible only to officials needs logins. |
| **Investment decision room** | **Planned next** | A proposal, risk checklist, required documents, a vote, an ownership register, valuations and reviews. It needs ledger changes so money leaving the group is recorded correctly, so it deserves its own release. |
| **Independent verification** | **Partly built** | Members can already open their own statement from a link, and the audit checkpoints let anyone confirm the past was not rewritten. A group summary link is the next step. Requesting a statement through the app needs logins. |

## What to avoid for now, which the text also warns about

Automatic investment recommendations, credit scores shared with lenders without consent, holding group money, public member profiles, and features that need every member to have a smartphone. The app records and reconciles. It does not hold money or tell a group what to buy.
