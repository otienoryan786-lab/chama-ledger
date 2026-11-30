// The chama's human rules: leaving the group, handing over to a new official, lending responsibly,
// flexible contributions and the decisions the group makes. Pure functions on the saved records:
// no page access, tested in Node. They return explanations as well as numbers, so a treasurer can show their working.
(function (root) {
  "use strict";
  const E = typeof module !== "undefined" && module.exports && typeof require === "function" ? require("./engine.js") : root.Engine;
  const kes = (n) => "KES " + Math.round(n).toLocaleString("en-KE");
  const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
  const dayDiff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  function addMonthsDate(d, k) { const [y, m, day] = d.split("-").map(Number); return new Date(Date.UTC(y, m - 1 + k, Math.min(day, 28))).toISOString().slice(0, 10); }
  const nameOf = (s, id) => (s.members.concat(s.formerMembers || []).find((m) => m.id === id) || { name: "(removed)" }).name;

  // A member's savings now, after any merry-go-round pot already taken from them.
  function savingsOf(s, id) {
    let v = 0;
    E.journal(s).forEach((e) => { if (e.memberId !== id) return; e.lines.forEach((l) => { if (l.acct === "savings") v += l.cr - l.dr; if (l.acct === "mgr_advances") v -= l.dr - l.cr; }); });
    return v;
  }

  // ---------- Flexible contributions ----------
  // A payment holiday asks nothing for those months. A reduced amount replaces the usual one. A make-up plan adds an extra amount on top.
  function pledgeIn(s, id, ym, base) {
    let amt = base, extra = 0, holiday = false;
    (s.flex || []).forEach((f) => {
      if (f.memberId !== id || ym < f.from || ym > f.to) return;
      if (f.type === "holiday") holiday = true; else if (f.type === "reduced") amt = Math.min(amt, f.amount); else if (f.type === "makeup") extra += f.amount;
    });
    return holiday ? 0 : amt + extra;
  }
  const flexActive = (s, id, ym) => (s.flex || []).filter((f) => f.memberId === id && ym >= f.from && ym <= f.to);

  // ---------- A member leaves ----------
  const EXIT_DEFAULTS = { profit: "none", welfare: "keep", mgr: "net", feeType: "none", feeValue: 0, months: 1 };
  // deps: { loanBalance(loan), finesOwed(id), welfareOwed(id), mgrOwed(id) }
  function exitSettlement(s, id, date, opts, deps) {
    const o = { ...EXIT_DEFAULTS, ...opts }, m = s.members.find((x) => x.id === id);
    if (!m) return { ok: false, error: "That member is not in the group." };
    const year = Number(date.slice(0, 4)), row = E.shareOut(s, year, { from: `${year}-01`, to: date.slice(0, 7), loanBalance: deps.loanBalance }).rows.find((r) => r.memberId === id);
    const lines = [], add = (label, amount, kind, note) => { if (Math.round(amount) !== 0) lines.push({ label, amount: Math.round(amount), kind, note: note || "" }); };
    add("Savings paid in", row.savings + row.advances, "credit");
    add("Merry-go-round pot already received", row.advances, "debit", "Taken from their savings when the pot was paid out");
    const profit = o.profit === "share_to_date" ? Math.max(0, row.dividend) : 0;
    add("Share of income to date", profit, "credit", "Worked out with the chama's own share-out rule");
    if (s.policy.merry_go_round.is_separate_fund) {
      const paid = sum(s.payments.filter((p) => p.memberId === id && p.kind === "mgr"), (p) => p.amount), got = sum((s.payouts || []).filter((p) => p.memberId === id && p.kind === "round"), (p) => p.amount), net = paid - got;
      if (o.mgr === "net" && net > 0) add("Merry-go-round pot paid in but not yet received", net, "credit");
      if (net < 0) add("Merry-go-round pot received beyond what they paid in", -net, "debit");
    }
    if (o.welfare === "refund") add("Welfare contributions returned", sum(s.payments.filter((p) => p.memberId === id && p.kind === "welfare"), (p) => p.amount), "credit");
    const mine = (s.loans || []).filter((l) => l.memberId === id).map((l) => ({ loanId: l.id, amount: Math.round(deps.loanBalance(l)) })).filter((x) => x.amount > 0);
    const offsets = { loans: mine, fines: Math.round(deps.finesOwed(id)), welfare: Math.round(deps.welfareOwed(id)), mgr: Math.round(deps.mgrOwed(id)) };
    add("Loans still owed", sum(mine, (x) => x.amount), "debit", "Settled from their savings");
    add("Fines still owed", offsets.fines, "debit"); add("Welfare still owed", offsets.welfare, "debit"); add("Merry-go-round pot still owed", offsets.mgr, "debit");
    const credits = sum(lines.filter((l) => l.kind === "credit"), (l) => l.amount), before = credits - sum(lines.filter((l) => l.kind === "debit"), (l) => l.amount);
    const fee = o.feeType === "flat" ? o.feeValue : o.feeType === "percent" ? Math.max(0, (before * o.feeValue) / 100) : 0;
    add("Exit fee", fee, "debit", o.feeType === "percent" ? `${o.feeValue}% of the refund` : "As agreed by the group");
    const debits = sum(lines.filter((l) => l.kind === "debit"), (l) => l.amount), total = credits - debits, T = Math.max(0, total), dividendPart = Math.min(T, profit);
    const warnings = [];
    (s.loans || []).filter((l) => (l.guarantors || []).some((g) => g.memberId === id) && l.memberId !== id && deps.loanBalance(l) > 0).forEach((l) => warnings.push(`${m.name} guaranteed ${nameOf(s, l.memberId)}'s loan, with ${kes(deps.loanBalance(l))} still owed. Agree a new guarantor before they leave.`));
    if (total < 0) warnings.push(`${m.name} owes the chama ${kes(-total)}. This must be collected before the exit is recorded.`);
    return { ok: true, member: m.name, date, lines, credits, debits, fee: Math.round(fee), total, savingsPart: T - dividendPart, dividendPart, offsets, warnings, options: o };
  }
  function exitSchedule(total, months, start) {
    const n = Math.max(1, Math.floor(months) || 1), base = Math.floor(total / n), rem = total - base * n;
    return Array.from({ length: n }, (_, i) => ({ date: i ? addMonthsDate(start, i) : start, amount: base + (i === 0 ? rem : 0) }));
  }

  // ---------- Handing over to a new official ----------
  const HANDOVER_CHECKS = [
    { key: "access", label: "Bank and M-Pesa access moved to the new official" },
    { key: "signatories", label: "Bank signatories updated" },
    { key: "records", label: "Records, receipts and passwords handed over" },
    { key: "members", label: "Members told who the new official is" },
  ];
  function handoverReadiness(s, a, today) {
    const out = [], out_ = s.members.find((m) => m.id === a.outgoingId), inc = s.members.find((m) => m.id === a.incomingId);
    const add = (key, label, ok, detail, blocking) => out.push({ key, label, ok, detail: detail || "", blocking: blocking !== false });
    add("people", "An outgoing and an incoming official are chosen", !!(out_ && inc && out_.id !== inc.id), out_ && inc && out_.id === inc.id ? "They must be different people." : "");
    add("role", "The outgoing official holds this role", !!(out_ && out_.role === a.role), out_ && out_.role !== a.role ? `${out_.name} is not the ${a.role} in the records.` : "");
    const last = [...(s.reconciliations || [])].sort((x, y) => y.date.localeCompare(x.date))[0], days = last ? dayDiff(last.date, today) : null;
    add("reconcile", "The books were checked against the real money in the last 7 days", days !== null && days >= 0 && days <= 7, last ? (days <= 7 ? `Checked ${last.date}${last.diff ? `, with a difference of ${kes(Math.abs(last.diff))}` : ", and matched"}.` : `Last checked ${days} days ago.`) : "Never checked. Do this on the Reconcile page.");
    const pend = (s.expenses || []).filter((e) => e.status === "pending");
    add("pending", "No expenses are waiting for approval", !pend.length, pend.length ? `${pend.length} waiting (${kes(sum(pend, (e) => e.amount))}). Decide them first, or hand them over knowingly.` : "", false);
    HANDOVER_CHECKS.forEach((c) => add(c.key, c.label, !!(a.checklist || {})[c.key], ""));
    return { ready: out.filter((c) => c.blocking).every((c) => c.ok), checks: out };
  }

  // ---------- Lending responsibly ----------
  // deps: { loanBalance(loan), behindBy(loan), pledgeOf(id), arrears(id), instalment(request) }
  function checkLoan(s, r, deps) {
    const pol = s.policy.lending, issues = [], mine = (s.loans || []).filter((l) => l.memberId === r.memberId && deps.loanBalance(l) > 0), owed = sum(mine, deps.loanBalance);
    const savings = savingsOf(s, r.memberId), limit = pol.max_multiple_of_savings > 0 ? savings * pol.max_multiple_of_savings : null;
    if (limit !== null && owed + r.amount > limit) issues.push({ rule: "limit", text: `With ${kes(owed)} already owed, this loan takes them to ${kes(owed + r.amount)}. The limit is ${pol.max_multiple_of_savings} times their savings of ${kes(savings)}, which is ${kes(limit)}.` });
    if (pol.max_active_loans_per_member > 0 && mine.length >= pol.max_active_loans_per_member) issues.push({ rule: "count", text: `They already have ${mine.length} open loan${mine.length === 1 ? "" : "s"}. The most allowed is ${pol.max_active_loans_per_member}.` });
    if (pol.max_term_months > 0 && r.months > pol.max_term_months) issues.push({ rule: "term", text: `${r.months} months is longer than the ${pol.max_term_months} months allowed.` });
    const gs = [...new Set((r.guarantors || []).filter((g) => g !== r.memberId))];
    if (gs.length < pol.guarantors_required) issues.push({ rule: "guarantors", text: `This loan needs ${pol.guarantors_required} guarantor${pol.guarantors_required === 1 ? "" : "s"}, but ${gs.length} ${gs.length === 1 ? "is" : "are"} named.` });
    const exposure = gs.map((g) => {
      const held = sum((s.loans || []).filter((l) => (l.guarantors || []).some((x) => x.memberId === g) && deps.loanBalance(l) > 0), (l) => deps.loanBalance(l) / (l.guarantors.length || 1));
      return { id: g, name: nameOf(s, g), exposure: held + r.amount / gs.length, savings: savingsOf(s, g) };
    });
    exposure.filter((x) => x.exposure > x.savings).forEach((x) => issues.push({ rule: "exposure", text: `${x.name} would be guaranteeing ${kes(x.exposure)} in total, more than their savings of ${kes(x.savings)}.` }));
    const pledge = deps.pledgeOf(r.memberId), inst = deps.instalment(r), ratio = pledge > 0 ? inst / pledge : null, reasons = [];
    let level = 0; const bump = (n, t) => { level = Math.max(level, n); reasons.push(t); };
    if (ratio !== null && ratio > 2) bump(2, `The monthly instalment (${kes(inst)}) is more than twice their monthly contribution (${kes(pledge)}).`);
    else if (ratio !== null && ratio > 1) bump(1, `The monthly instalment (${kes(inst)}) is more than their monthly contribution (${kes(pledge)}).`);
    if (deps.arrears(r.memberId) > 0) bump(1, `They are behind on contributions by ${kes(deps.arrears(r.memberId))}.`);
    if (mine.some((l) => deps.behindBy(l) > 0)) bump(2, "They are behind on a loan they already have.");
    if (mine.length >= 2) bump(1, `They already have ${mine.length} open loans.`);
    return { issues, savings, limit, owed, guarantors: exposure, affordability: { level: ["Comfortable", "Stretching", "Risky"][level], rank: level, ratio, instalment: inst, reasons: reasons.length ? reasons : ["The instalment fits their monthly contribution and they are up to date."] } };
  }

  // How worried should the group be about a loan that is already out?
  function loanRisk(s, l, deps) {
    const reasons = []; let pts = 0; const st = deps.stats(l), behind = deps.behindBy(l);
    if (behind >= 3 * st.installment) { pts += 2; reasons.push(`Three or more instalments behind (${kes(behind)}).`); } else if (behind > 0) { pts += 1; reasons.push(`Behind by ${kes(behind)}.`); }
    if (deps.arrears(l.memberId) > 0) { pts++; reasons.push("Behind on monthly contributions."); }
    if ((s.loans || []).filter((x) => x.memberId === l.memberId && deps.loanBalance(x) > 0).length > 1) { pts++; reasons.push("Has more than one open loan."); }
    if ((l.restructures || []).length) { pts++; reasons.push("Has already been restructured."); }
    return { points: pts, level: pts >= 3 ? "High" : pts === 2 ? "Medium" : "Low", reasons };
  }
  const ESCALATION = [[60, "Involve the guarantors", "Tell the guarantors the loan is two months late."], [30, "Officials discuss", "The officials meet the borrower and agree a plan."], [14, "Second notice", "Send a firm reminder."], [1, "Reminder", "Send a friendly reminder."]];
  function escalationStage(daysLate) { const e = ESCALATION.find(([d]) => daysLate >= d); return e ? { label: e[1], action: e[2] } : { label: daysLate > -8 ? "Due soon" : "Upcoming", action: "" }; }
  // The next instalment each open loan is waiting for. deps: { stats(loan) }
  function upcomingDues(s, today, deps) {
    return (s.loans || []).map((l) => {
      const st = deps.stats(l); if (!(st.balance > 0) || !st.installment) return null;
      const deferred = l.deferredMonths || 0, k = Math.floor((st.repaid + 1) / st.installment) + 1 + deferred;
      if (k > l.months + deferred) return null;
      const due = addMonthsDate(l.issued, k), late = dayDiff(due, today);
      return { loanId: l.id, memberId: l.memberId, due, amount: Math.round(st.installment), daysLate: late, stage: escalationStage(late) };
    }).filter(Boolean).sort((a, b) => a.due.localeCompare(b.due));
  }

  // ---------- Decisions the group makes ----------
  const OPEN = ["proposed", "approved", "deferred"];
  function decisionStats(list, today) {
    const open = list.filter((d) => OPEN.includes(d.status)), overdue = open.filter((d) => d.due && d.due < today), done = list.filter((d) => d.status === "completed").length, approved = list.filter((d) => d.status === "approved").length;
    return { total: list.length, open: open.length, overdue: overdue.length, completed: done, rejected: list.filter((d) => d.status === "rejected").length, deliveryRate: done + approved ? done / (done + approved) : null };
  }
  // Is power concentrated in one person? Each finding says what it found, in words.
  // deps: { loanBalance(loan), arrears(id) }
  function balance(s, deps) {
    const out = [], share = (items, f) => { const t = sum(items, f); if (!t) return null; const top = [...items].sort((a, b) => f(b) - f(a))[0]; return { id: top.id, pct: f(top) / t, total: t }; };
    const byBorrower = {}; (s.loans || []).forEach((l) => { const b = deps.loanBalance(l); if (b > 0) byBorrower[l.memberId] = (byBorrower[l.memberId] || 0) + b; });
    const loans = share(Object.entries(byBorrower).map(([id, v]) => ({ id, v })), (x) => x.v);
    out.push({ key: "loans", title: "Who holds the loans", flag: !!(loans && Object.keys(byBorrower).length >= 2 && loans.pct > 0.5), text: loans ? `${nameOf(s, loans.id)} holds ${Math.round(loans.pct * 100)}% of the ${kes(loans.total)} lent out.` : "No loans are out." });
    const arrears = share(s.members.map((m) => ({ id: m.id, v: deps.arrears(m.id) })).filter((x) => x.v > 0), (x) => x.v);
    out.push({ key: "arrears", title: "Who owes the most in arrears", flag: !!(arrears && arrears.pct > 0.5 && s.members.filter((m) => deps.arrears(m.id) > 0).length >= 2), text: arrears ? `${nameOf(s, arrears.id)} accounts for ${Math.round(arrears.pct * 100)}% of the ${kes(arrears.total)} in arrears.` : "Nobody is in arrears." });
    const counts = {}; (s.expenses || []).filter((e) => e.status === "approved").forEach((e) => (e.approvals || []).forEach((a) => { counts[a.memberId] = (counts[a.memberId] || 0) + 1; }));
    const ap = share(Object.entries(counts).map(([id, v]) => ({ id, v })), (x) => x.v);
    out.push({ key: "approvals", title: "Who approves the spending", flag: !!(ap && ap.total >= 3 && ap.pct >= 0.6), text: ap ? `${nameOf(s, ap.id)} gave ${Math.round(ap.pct * 100)}% of the ${ap.total} approvals on expenses.` : "No expense has needed approvals yet." });
    const owners = {}; (s.decisions || []).filter((d) => OPEN.includes(d.status) && d.ownerId).forEach((d) => { owners[d.ownerId] = (owners[d.ownerId] || 0) + 1; });
    const ow = share(Object.entries(owners).map(([id, v]) => ({ id, v })), (x) => x.v);
    out.push({ key: "owners", title: "Who carries the open decisions", flag: !!(ow && ow.total >= 4 && ow.pct > 0.5), text: ow ? `${nameOf(s, ow.id)} owns ${Math.round(ow.pct * 100)}% of the ${ow.total} open decisions.` : "No open decisions have an owner." });
    return out;
  }

  const api = { savingsOf, pledgeIn, flexActive, exitSettlement, exitSchedule, EXIT_DEFAULTS, HANDOVER_CHECKS, handoverReadiness, checkLoan, loanRisk, escalationStage, upcomingDues, decisionStats, balance, addMonthsDate, OPEN };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.Rules = api;
})(typeof window !== "undefined" ? window : globalThis);
