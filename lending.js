// ============================================================================
// lending.js: lending that does not sink the group.
//   Guardrails       the group's own limits, checked before a loan is given, with a recorded reason to go beyond them
//   Guarantors       who stands behind a loan, and whether they can afford to
//   Affordability    a plain-words read on whether the instalment fits the borrower
//   Calendar         what is due, what is late, and the next step for each
//   Risk, restructuring  early warning on loans already out, and an agreed way to give a borrower room
// The rules live in rules.js; this file is the screens. Loaded BEFORE app.js.
// ============================================================================
const lnSel = new Set();

function behindByLoan(l) {
  const st = loanStats(l), expected = Math.min(l.months, Math.max(0, ymDiff(l.issued.slice(0, 7), thisMonth()) - (l.deferredMonths || 0))) * st.installment;
  return Math.max(0, Math.round(expected - st.repaid));
}
function lendingDeps() {
  return { loanBalance: (l) => loanStats(l).balance, behindBy: behindByLoan, pledgeOf, arrears, stats: loanStats, instalment: (r) => loanStats({ principal: r.amount, rate: r.rate, months: r.months, type: r.type, issued: r.date || today(), repayments: [] }).installment };
}
function loanRequest() { return { memberId: $("lMember").value, amount: Number($("lAmount").value) || 0, rate: Number($("lRate").value) || 0, months: Number($("lMonths").value) || 0, type: $("lType").value, date: $("lDate").value || today(), guarantors: [...lnSel] }; }
const AFFORD_KIND = { Comfortable: "ok", Stretching: "warn", Risky: "bad" };

function renderLoanAdvice() {
  const r = loanRequest(), box = $("lnAdvice");
  if (!r.memberId || !(r.amount > 0) || !(r.months > 0)) { box.replaceChildren(); return null; }
  const c = Rules.checkLoan(state, r, lendingDeps()), a = c.affordability, parts = [];
  const head = el("p"); head.append(badge(a.level, AFFORD_KIND[a.level]), document.createTextNode(` Instalment about ${kes(a.instalment)} a month. ${a.reasons.join(" ")}`)); parts.push(head);
  if (c.limit !== null) parts.push(el("p", `Their savings are ${kes(c.savings)}, so the group's limit lets them owe up to ${kes(c.limit)} in total. They owe ${kes(c.owed)} now.`, "hint"));
  c.guarantors.forEach((g) => parts.push(el("p", `${g.name} would stand behind ${kes(g.exposure)} in total. Their savings are ${kes(g.savings)}.`, "hint")));
  if (c.issues.length) { const ul = el("ul", undefined, "list"); c.issues.forEach((i) => ul.append(el("li", i.text, "err"))); parts.push(ul); }
  box.replaceChildren(...parts);
  return c;
}
function renderGuarantors() {
  const borrower = $("lMember").value;
  [...lnSel].forEach((id) => { if (id === borrower || !state.members.some((m) => m.id === id)) lnSel.delete(id); });
  $("lnGuarantorList").replaceChildren(...state.members.filter((m) => m.id !== borrower).map((m) => {
    const l = el("label", undefined, "check"), i = el("input"); i.type = "checkbox"; i.checked = lnSel.has(m.id);
    i.onchange = () => { i.checked ? lnSel.add(m.id) : lnSel.delete(m.id); renderLoanAdvice(); };
    l.append(i, document.createTextNode(" " + m.name)); return l;
  }));
  $("lnGuarantors").hidden = state.policy.lending.guarantors_required === 0 && !state.members.length;
}
function submitLoan(e) {
  e.preventDefault();
  const r = loanRequest(), c = Rules.checkLoan(state, r, lendingDeps()), why = $("lnOverride").value.trim(), msg = $("lnMsg");
  if (r.guarantors.length && !$("lnConsent").checked) { msg.textContent = "Tick the box to confirm every guarantor has agreed."; msg.className = "err"; return; }
  if (c.issues.length && !why) { msg.textContent = "This loan goes against the group's rules (see above). To go ahead anyway, give the reason the group agreed to. It will be recorded."; msg.className = "err"; $("lnOverrideLabel").hidden = false; $("lnOverride").focus(); return; }
  state.loans.push({ id: uid(), memberId: r.memberId, principal: r.amount, rate: r.rate, months: r.months, type: r.type, issued: r.date, repayments: [], guarantors: r.guarantors.map((id) => ({ memberId: id, consented: true, on: today() })), ...(c.issues.length ? { override: why } : {}) });
  e.target.reset(); $("lDate").value = today(); lnSel.clear(); $("lnOverrideLabel").hidden = true; msg.textContent = "";
  save(); render(); toast(c.issues.length ? "Loan saved, with the reason for going beyond the rules." : "Loan saved.");
}

// ---------- The loans table: terms, risk, actions ----------
function loanTerms(l) {
  const d = el("div", `${l.rate}% a month, ${l.type === "flat" ? "flat" : "reducing"}, ${l.months} months`);
  if ((l.guarantors || []).length) d.append(el("br"), el("small", "Guarantors: " + l.guarantors.map((g) => memberName(g.memberId)).join(", "), "hint"));
  if ((l.restructures || []).length) d.append(el("br"), el("small", `Restructured ${l.restructures.length} time${l.restructures.length === 1 ? "" : "s"}`, "hint"));
  if (l.override) d.append(el("br"), el("small", "Rules overridden: " + l.override, "hint"));
  return d;
}
function loanRiskBadge(l) {
  if (!(loanStats(l).balance > 0)) return badge("Cleared", "ok");
  const r = Rules.loanRisk(state, l, lendingDeps()), b = badge(r.level + " risk", r.level === "High" ? "bad" : r.level === "Medium" ? "warn" : "ok");
  b.title = r.reasons.length ? r.reasons.join(" ") : "Up to date."; return b;
}
function loanActions(l, del) {
  const box = el("span", undefined, "rowactions");
  if (loanStats(l).balance > 0) { const b = el("button", "Restructure", "ghost"); b.type = "button"; b.onclick = () => openRestructure(l); box.append(b); }
  box.append(del); return box;
}

// ---------- Restructuring: an agreed way to give a borrower room ----------
function openRestructure(l) {
  const dlg = el("dialog"), type = el("select"), months = el("input"), note = el("input"), by = el("select"), prev = el("p", undefined, "hint");
  [["extension", "Spread the loan over more months"], ["deferral", "Pause repayments for some months"]].forEach(([v, t]) => type.append(new Option(v === "extension" ? t : t, v)));
  months.type = "number"; months.min = 1; months.value = 2; note.placeholder = "Why, and what the group agreed";
  by.append(new Option("Agreed by (an official)", "")); state.members.filter((m) => roleOf(m) !== "member").forEach((m) => by.append(new Option(m.name + " (" + roleLabel(roleOf(m)) + ")", m.id)));
  const st = loanStats(l), draw = () => { const n = Math.max(1, Number(months.value) || 1), s2 = loanStats({ ...l, months: l.months + n }); prev.textContent = `Now: ${kes(st.installment)} a month over ${l.months} months, ${kes(st.balance)} still owed. After: ${kes(s2.installment)} a month over ${l.months + n} months, total to repay ${kes(s2.total)}. A longer loan usually costs more interest.`; };
  months.oninput = draw; draw();
  const save_ = el("button", "Save the agreement"), cancel = el("button", "Cancel", "ghost"), row = el("div", undefined, "row");
  save_.type = cancel.type = "button"; cancel.onclick = () => dlg.close(); dlg.addEventListener("close", () => dlg.remove());
  save_.onclick = () => {
    const n = Math.max(1, Math.floor(Number(months.value)) || 1);
    (l.restructures = l.restructures || []).push({ id: uid(), date: today(), type: type.value, months: n, note: note.value.trim(), approvedBy: by.value ? [by.value] : [], oldMonths: l.months, oldInstalment: st.installment });
    l.months += n; if (type.value === "deferral") l.deferredMonths = (l.deferredMonths || 0) + n;
    save(); render(); dlg.close(); toast("Loan restructured. It is recorded in the audit trail.");
  };
  row.append(save_, cancel);
  const h = el("h2", "Restructure this loan"); h.append(infoBtn("restructure"));
  dlg.append(h, el("p", `${memberName(l.memberId)}, ${kes(l.principal)}`, "hint"), field("What the group agreed", type), field("For how many months", months), field("Agreed by", by), field("Note", note), prev, row);
  document.body.append(dlg); dlg.showModal();
}

// ---------- The repayment calendar ----------
function renderCalendar() {
  const rows = Rules.upcomingDues(state, today(), { stats: loanStats }).filter((d) => d.daysLate >= -30);
  $("lnCal").replaceChildren(...(rows.length ? rows.map((d) => {
    const l = state.loans.find((x) => x.id === d.loanId), m = state.members.find((x) => x.id === d.memberId), tr = el("tr"), act = el("span", undefined, "rowactions");
    const late = d.daysLate > 0, msg = `Hello ${memberName(d.memberId)}, your loan instalment of ${kes(d.amount)} ${late ? `was due on ${d.due} and is ${d.daysLate} day${d.daysLate === 1 ? "" : "s"} late` : `is due on ${d.due}`}. ${state.settings.name || "The chama"}.`;
    if (m && m.phone) { const a = el("a", late ? "Send reminder" : "Remind", "btnlink"); a.href = `https://wa.me/${m.phone}?text=${encodeURIComponent(msg)}`; a.target = "_blank"; a.rel = "noopener"; act.append(a); }
    if (d.daysLate >= 60 && (l.guarantors || []).length) { const g = el("button", "Tell the guarantors", "ghost"); g.type = "button"; g.onclick = () => copyText(`To the guarantors of ${memberName(d.memberId)}'s loan (${l.guarantors.map((x) => memberName(x.memberId)).join(", ")}): the instalment of ${kes(d.amount)} due on ${d.due} is ${d.daysLate} days late. Please talk to them. ${state.settings.name || ""}`, g); act.append(g); }
    const st = badge(late ? `${d.stage.label}, ${d.daysLate} days late` : d.stage.label, d.daysLate >= 30 ? "bad" : late ? "warn" : "info"); if (d.stage.action) st.title = d.stage.action;
    tr.append(cell(memberName(d.memberId)), cell(d.due), cell(kes(d.amount)), cell(st), cell(act)); return tr;
  }) : [emptyRow(5, "No instalments are due in the next 30 days, and none are late.")]));
}
function renderLending() { renderGuarantors(); renderLoanAdvice(); renderCalendar(); }
function initLending() {
  ["lMember", "lAmount", "lRate", "lMonths", "lType", "lDate"].forEach((id) => { $(id).addEventListener("input", () => { if (id === "lMember") renderGuarantors(); renderLoanAdvice(); }); $(id).addEventListener("change", () => { if (id === "lMember") renderGuarantors(); renderLoanAdvice(); }); });
}
