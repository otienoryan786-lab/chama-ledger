// ============================================================================
// lifecycle.js: the moments that break chamas if they are handled badly.
//   Flexible contributions   an agreed payment holiday, a reduced amount or a make-up plan
//   A member leaves          a settlement that shows every line, a refund schedule and a paper to sign
//   Handover                 passing a role to a new official, with a checked, recorded pack
// The rules live in rules.js; this file is the screens. Loaded BEFORE app.js.
// ============================================================================

// ---------- Flexible contributions ----------
const FLEX_LABELS = { holiday: "Payment holiday", reduced: "Reduced amount", makeup: "Make-up plan" };
const flexText = (f) => `${FLEX_LABELS[f.type]}, ${f.from} to ${f.to}${f.type !== "holiday" ? `, ${kes(f.amount)} ${f.type === "makeup" ? "extra a month" : "a month"}` : ""}${f.approvedBy && f.approvedBy.length ? `, agreed by ${f.approvedBy.map(memberName).join(", ")}` : ""}${f.note ? `. ${f.note}` : ""}`;

function flexBlock(id) {
  const d = el("details", undefined, "why"), sum = el("summary", "Payment holiday or reduced amount");
  sum.append(infoBtn("holiday")); d.append(sum);
  const mine = state.flex.filter((f) => f.memberId === id).sort((a, b) => a.from.localeCompare(b.from)), ul = el("ul", undefined, "list");
  (mine.length ? mine : [null]).forEach((f) => {
    const li = el("li", f ? flexText(f) : "None. Use this when a member has lost income, is ill or has a family emergency, and the group agrees to give them room.", f ? "" : "empty");
    if (f) { const rm = el("button", "Remove", "del"); rm.onclick = () => { state.flex = state.flex.filter((x) => x.id !== f.id); save(); render(); openMember(id); }; li.append(rm); }
    ul.append(li);
  });
  const type = el("select"); Object.entries(FLEX_LABELS).forEach(([k, v]) => type.append(new Option(v, k)));
  const from = el("input"), to = el("input"), amt = el("input"), by = el("select"), note = el("input"), add = el("button", "Save agreement");
  from.type = to.type = "month"; amt.type = "number"; amt.min = 0; from.value = to.value = thisMonth(); note.placeholder = "Reason (kept private to officials)";
  by.append(new Option("Agreed by (an official)", "")); state.members.filter((m) => roleOf(m) !== "member").forEach((m) => by.append(new Option(m.name + " (" + roleLabel(roleOf(m)) + ")", m.id)));
  const amtLabel = field("Amount a month (KES)", amt), sync = () => { amtLabel.hidden = type.value === "holiday"; }; type.onchange = sync; sync();
  add.type = "button";
  add.onclick = () => {
    if (from.value > to.value) { toast("The end month cannot be before the start month."); return; }
    if (type.value !== "holiday" && !(Number(amt.value) > 0)) { toast("Enter the monthly amount."); return; }
    state.flex.push({ id: uid(), memberId: id, type: type.value, from: from.value, to: to.value, amount: type.value === "holiday" ? 0 : Number(amt.value), approvedBy: by.value ? [by.value] : [], note: note.value.trim(), on: today() });
    save(); render(); openMember(id); toast("Agreement saved. What is due has been adjusted.");
  };
  const row = el("div", undefined, "row"); row.append(field("Kind", type), field("From", from), field("To", to), amtLabel, field("Agreed by", by), field("Note", note), add);
  d.append(ul, row); return d;
}

// ---------- A member leaves ----------
function exitDeps() { return { loanBalance: (l) => loanStats(l).balance, finesOwed, welfareOwed, mgrOwed }; }
const savedAgreement = (rec) => rec.schedule.reduce((t, s) => t + (s.paidOn ? s.amount : 0), 0);

function exitDoc(res, schedule, memberName_, agreed) {
  const parts = [el("h1", `${groupName()}: settlement for a member who is leaving`), el("p", `Member: ${memberName_}      Date: ${res.date}`),
    docTable(["What", "Amount", "Note"], [...res.lines.map((l) => [l.label, (l.kind === "debit" ? "- " : "") + kes(l.amount), l.note]), [res.total >= 0 ? "Refund to the member" : "Owed by the member", kes(Math.abs(res.total)), ""]], "fs")];
  if (res.dividendPart) parts.push(el("p", `Of the refund, ${kes(res.savingsPart)} is savings and ${kes(res.dividendPart)} is a share of income.`));
  if (schedule.length) parts.push(el("h2", "How it will be paid"), docTable(["Date", "Amount"], schedule.map((s) => [s.date, kes(s.amount)]), "fs"));
  if (res.warnings.length) parts.push(el("h2", "To settle first"), (() => { const ul = el("ul"); res.warnings.forEach((w) => ul.append(el("li", w))); return ul; })());
  parts.push(el("p", agreed ? "The member and the officials agree that this settles everything between the member and the chama." : "Draft for discussion. It becomes final when signed by the member and the officials."), sigLine(["Member", "Chairperson", "Treasurer"]), docFoot());
  return parts;
}

function openExit(id) {
  const m = state.members.find((x) => x.id === id); if (!m) return;
  const dlg = el("dialog", undefined, "wide"), out = el("div");
  const mk = (tag, opts) => { const x = el(tag); (opts || []).forEach(([v, t]) => x.append(new Option(t, v))); return x; };
  const date = el("input"); date.type = "date"; date.value = today();
  const profit = mk("select", [["none", "No share of the income"], ["share_to_date", "A share of the income earned so far"]]);
  const welfare = mk("select", [["keep", "Welfare stays with the group"], ["refund", "Welfare contributions are returned"]]);
  const mgr = mk("select", [["net", "Pot paid in, less pot received, is settled"], ["forfeit", "Pot paid in stays with the group"]]);
  const feeType = mk("select", [["none", "No exit fee"], ["flat", "A flat fee"], ["percent", "A percentage"]]), fee = el("input"), months = el("input"), paidToday = el("input");
  fee.type = months.type = "number"; fee.min = 0; months.min = 1; months.value = 1; paidToday.type = "checkbox"; paidToday.checked = true;
  const sep = state.policy.merry_go_round.is_separate_fund;
  const opts = () => ({ profit: profit.value, welfare: welfare.value, mgr: mgr.value, feeType: feeType.value, feeValue: Number(fee.value) || 0, months: Number(months.value) || 1 });
  const buttons = el("div", undefined, "row"), rec = el("button", "Record the exit"), print = el("button", "Print the settlement", "ghost"), cancel = el("button", "Cancel", "ghost");
  [rec, print, cancel].forEach((b) => { b.type = "button"; }); buttons.append(rec, print, cancel);
  const chk = el("label", undefined, "check"); chk.append(paidToday, document.createTextNode(" The first payment is made today"));
  let res = null, sched = [];
  const draw = () => {
    res = Rules.exitSettlement(state, id, date.value || today(), opts(), exitDeps());
    sched = res.total > 0 ? Rules.exitSchedule(res.total, opts().months, date.value || today()) : [];
    const t = docTable(["What", "Amount", "Note"], [...res.lines.map((l) => [l.label, (l.kind === "debit" ? "- " : "") + kes(l.amount), l.note]), [res.total >= 0 ? "Refund to the member" : "Owed by the member", kes(Math.abs(res.total)), ""]]);
    const parts = [t];
    if (res.warnings.length) { const ul = el("ul", undefined, "list"); res.warnings.forEach((w) => ul.append(el("li", w, "err"))); parts.push(ul); }
    if (sched.length > 1) parts.push(el("p", "Paid in " + sched.length + " instalments: " + sched.map((s) => `${s.date} ${kes(s.amount)}`).join(", ") + ".", "hint"));
    out.replaceChildren(...parts);
    rec.disabled = res.total < 0;
  };
  [date, profit, welfare, mgr, feeType, fee, months].forEach((x) => { x.oninput = x.onchange = draw; });
  print.onclick = () => printNodes(exitDoc(res, sched, m.name, false));
  cancel.onclick = () => dlg.close(); dlg.addEventListener("close", () => dlg.remove());
  rec.onclick = () => {
    if (!confirm(`Record that ${m.name} has left? What they owe is settled from their savings, they leave the member list, and the refund is scheduled. This is kept in the audit trail.`)) return;
    recordExit(m, res, sched, paidToday.checked); dlg.close(); closeMemberDialog();
  };
  const controls = el("div", undefined, "row");
  controls.append(field("Date they leave", date), field("Share of income", profit), field("Welfare", welfare));
  if (sep) controls.append(field("Merry-go-round pot", mgr));
  controls.append(field("Exit fee", feeType), field("Fee (KES or %)", fee), field("Pay over (months)", months));
  const h = el("h2", `${m.name} is leaving`); h.append(infoBtn("exit"));
  dlg.append(h, el("p", "Every line is shown, so the member and the group can agree. Nothing changes until you record the exit.", "hint"), controls, out, chk, buttons);
  document.body.append(dlg); draw(); dlg.showModal();
}
const closeMemberDialog = () => { const d = $("memberDialog"); if (d.open) d.close(); };

function recordExit(m, res, sched, paidNow) {
  const date = res.date, month = date.slice(0, 7), id = m.id;
  res.offsets.loans.forEach((o) => { const l = state.loans.find((x) => x.id === o.loanId); if (l) (l.repayments = l.repayments || []).push({ id: uid(), amount: o.amount, date, method: "offset" }); });
  const post = (kind, amount) => { if (amount > 0) state.payments.push({ id: uid(), memberId: id, month, amount, kind, ref: "EXIT-" + uid().slice(-4).toUpperCase(), source: "exit", date, paidOn: date }); };
  post("fine", res.offsets.fines); post("welfare", res.offsets.welfare); post("mgr", res.offsets.mgr);
  const exit = { id: uid(), memberId: id, name: m.name, date, options: res.options, lines: res.lines, total: res.total, savingsPart: res.savingsPart, dividendPart: res.dividendPart, schedule: sched.map((s) => ({ ...s, paidOn: "" })) };
  state.exits.push(exit);
  state.formerMembers.push({ ...m, exitedOn: date, exitId: exit.id });
  state.members = state.members.filter((x) => x.id !== id);
  if (paidNow && exit.schedule.length) payExitInstalment(exit.id, 0, date);
  save(); render(); toast(`${m.name} has left. ${res.total > 0 ? `A refund of ${kes(res.total)} is scheduled.` : "Nothing is owed either way."}`);
}
function payExitInstalment(exitId, i, date) {
  const x = state.exits.find((e) => e.id === exitId), s = x && x.schedule[i]; if (!s || s.paidOn) return;
  const paidSav = state.payouts.filter((p) => p.exitId === exitId).reduce((t, p) => t + (p.savings || 0), 0), remainSav = Math.max(0, x.savingsPart - paidSav), sav = Math.min(s.amount, remainSav);
  s.paidOn = date; state.payouts.push({ id: uid(), kind: "exit", exitId, memberId: x.memberId, date, savings: sav, dividend: s.amount - sav });
}
function renderExits() {
  $("exitRows").replaceChildren(...(state.exits.length ? [...state.exits].sort((a, b) => b.date.localeCompare(a.date)).map((x) => {
    const tr = el("tr"), paid = savedAgreement(x), next = x.schedule.findIndex((s) => !s.paidOn), act = el("span", undefined, "rowactions");
    if (next >= 0) { const b = el("button", `Record payment of ${kes(x.schedule[next].amount)}`, "ghost"); b.onclick = () => { payExitInstalment(x.id, next, today()); save(); render(); toast("Refund payment recorded."); }; act.append(b); }
    const pr = el("button", "Print settlement", "ghost"); pr.onclick = () => printNodes(exitDoc({ date: x.date, lines: x.lines, total: x.total, savingsPart: x.savingsPart, dividendPart: x.dividendPart, warnings: [] }, x.schedule, x.name, true)); act.append(pr);
    tr.append(cell(x.name), cell(x.date), cell(kes(Math.max(0, x.total))), cell(badge(x.total <= 0 ? "Nothing to pay" : paid >= x.total ? "Paid in full" : `Paid ${kes(paid)} of ${kes(x.total)}`, x.total <= 0 || paid >= x.total ? "ok" : "warn")), cell(act));
    return tr;
  }) : [emptyRow(5, "Nobody has left the chama.")]));
}

// ---------- Handover ----------
let hoChecks = {};
function handoverPack() {
  const b = Engine.balances(Engine.journal(state)), open = state.loans.filter((l) => loanStats(l).balance > 0), pend = state.expenses.filter((e) => e.status === "pending");
  const rc = [...state.reconciliations].sort((a, c) => c.date.localeCompare(a.date))[0], cp = auditStore.log.length ? Audit.checkpoint(auditStore.log) : null, v = Audit.verify(auditStore.log);
  return [["Cash the records say the chama holds", kes(b.cash)], ["Member savings", kes(b.savings)], ["Loans out", `${open.length} loan${open.length === 1 ? "" : "s"}, ${kes(open.reduce((t, l) => t + loanStats(l).balance, 0))} still owed`], ["Welfare fund", kes(welfareBalance())], ["Expenses waiting for approval", pend.length ? `${pend.length} (${kes(pend.reduce((t, e) => t + e.amount, 0))})` : "None"], ["Members behind on contributions", String(state.members.filter((m) => arrears(m.id) > 0).length)], ["Open decisions and action items", `${state.decisions.filter((d) => Rules.OPEN.includes(d.status)).length} decisions, ${Engine.openActions(state, today()).length} actions`], ["Last check of the books against the real money", rc ? `${rc.date}, ${rc.diff ? "difference " + kes(Math.abs(rc.diff)) : "matched"}` : "Never"], ["Audit trail", `${v.ok ? "Intact" : "Broken"}, ${auditStore.log.length} entries${cp ? ", latest checkpoint " + cp.code : ""}`]];
}
const holderOf = (role) => state.members.find((m) => m.role === role);
function renderHandover() {
  const role = $("hoRole").value, out = holderOf(role), keep = $("hoIn").value;
  $("hoOut").textContent = out ? out.name : "Nobody holds this role yet";
  $("hoIn").replaceChildren(new Option("Choose a member", ""), ...state.members.filter((m) => !out || m.id !== out.id).map((m) => new Option(m.name + (roleOf(m) !== "member" ? ` (${roleLabel(roleOf(m))})` : ""), m.id)));
  if (keep) $("hoIn").value = keep;
  const r = Rules.handoverReadiness(state, { role, outgoingId: out && out.id, incomingId: $("hoIn").value, checklist: hoChecks }, today());
  $("hoList").replaceChildren(...Rules.HANDOVER_CHECKS.map((c) => { const l = el("label", undefined, "check"), i = el("input"); i.type = "checkbox"; i.checked = !!hoChecks[c.key]; i.onchange = () => { hoChecks[c.key] = i.checked; renderHandover(); }; l.append(i, document.createTextNode(" " + c.label)); return l; }));
  $("hoReady").replaceChildren(...r.checks.filter((c) => !Rules.HANDOVER_CHECKS.some((h) => h.key === c.key)).map((c) => { const li = el("li"), left = el("span"); left.append(badge(c.ok ? "Done" : c.blocking ? "Needed" : "Note", c.ok ? "ok" : c.blocking ? "bad" : "warn"), document.createTextNode(" " + c.label)); if (c.detail) left.append(el("br"), el("small", c.detail, "hint")); li.append(left); return li; }));
  $("hoPack").replaceChildren(...handoverPack().map(([k, v]) => { const tr = el("tr"); tr.append(cell(k), cell(v)); return tr; }));
  $("hoDone").disabled = !r.ready;
  $("hoRows").replaceChildren(...(state.handovers.length ? [...state.handovers].reverse().map((h) => { const tr = el("tr"); tr.append(cell(h.date), cell(roleLabel(h.role)), cell(h.fromName || "-"), cell(h.toName), cell(h.checkpoint || "")); return tr; }) : [emptyRow(5, "No handovers yet.")]));
  return r;
}
function handoverDoc(h) {
  return [el("h1", `${groupName()}: handover of the ${roleLabel(h.role).toLowerCase()}`), el("p", `From ${h.fromName || "(vacant)"} to ${h.toName}, on ${h.date}.`), el("h2", "What the group owns, owes and expects"), docTable(["", ""], h.pack, "fs"),
    el("h2", "Checked before handing over"), (() => { const ul = el("ul"); Rules.HANDOVER_CHECKS.forEach((c) => ul.append(el("li", (h.checklist[c.key] ? "Done: " : "Not done: ") + c.label))); return ul; })(),
    el("p", `The incoming official accepted the handover by typing their name: ${h.acceptedBy}.${h.checkpoint ? ` A checkpoint was made at the moment of handover: ${h.checkpoint}.` : ""}`), sigLine(["Outgoing", "Incoming", "Chairperson"]), docFoot()];
}
function initHandover() {
  $("hoRole").onchange = () => { hoChecks = {}; renderHandover(); }; $("hoIn").onchange = renderHandover;
  $("hoPrint").onclick = () => { const out = holderOf($("hoRole").value), inc = state.members.find((m) => m.id === $("hoIn").value); if (!inc) { toast("Choose the incoming official first."); return; } printNodes(handoverDoc({ role: $("hoRole").value, fromName: out && out.name, toName: inc.name, date: today(), pack: handoverPack(), checklist: hoChecks, acceptedBy: "(to be typed on completion)" })); };
  $("hoDone").onclick = () => {
    const role = $("hoRole").value, out = holderOf(role), inc = state.members.find((m) => m.id === $("hoIn").value), r = renderHandover();
    if (!r.ready || !inc) return;
    if ($("hoAccept").value.trim().toLowerCase() !== inc.name.toLowerCase()) { toast(`${inc.name} must type their name to accept the handover.`); $("hoAccept").focus(); return; }
    const pack = handoverPack(); if (out) out.role = "member"; inc.role = role;
    save(); flushAudit(); const cp = Audit.checkpoint(auditStore.log); auditStore.checkpoints.push({ code: cp.code, on: new Date().toISOString(), n: cp.n, by: actorName() }); persistAudit();
    state.handovers.push({ id: uid(), role, fromId: out && out.id, fromName: out && out.name, toId: inc.id, toName: inc.name, date: today(), pack, checklist: { ...hoChecks }, acceptedBy: $("hoAccept").value.trim(), checkpoint: cp.code });
    hoChecks = {}; $("hoAccept").value = ""; save(); render(); copyText(checkpointMessage(cp.code, new Date().toISOString()), $("hoDone")); toast(`${inc.name} is now the ${roleLabel(role).toLowerCase()}. A checkpoint was made and copied.`);
  };
}
