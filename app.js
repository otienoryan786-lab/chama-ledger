// ---------- State: one object per mode, saved in the browser's localStorage ----------
// "mine" is your chama's real records. "demo" is a made-up group kept in its own slot,
// so switching between them never changes or erases anything.
const KEYS = { mine: "chamaLedger.v1", demo: "chamaLedger.demo" };
const MODE_KEY = "chamaLedger.mode";
let policyProblems = [];
const blank = () => ({
  settings: { name: "", amount: 0, start: "", dueDay: 5, graceDays: 0, fineType: "none", fineValue: 0, welfareAmount: 0 },
  members: [], payments: [], loans: [], payouts: [], rotation: [], expenses: [], meetings: [], charges: [], reconciliations: [], constitution: null, formerMembers: [], exits: [], flex: [], decisions: [], handovers: [], policy: Engine.defaultPolicy(),
});
// The welcome page links here with ?mode=mine or ?mode=demo. Otherwise we reuse the last mode.
const qs = new URLSearchParams(location.search);
let mode = qs.get("mode") === "demo" || qs.get("demo") === "1" ? "demo" : qs.get("mode") === "mine" ? "mine" : localStorage.getItem(MODE_KEY) === "demo" ? "demo" : "mine";
localStorage.setItem(MODE_KEY, mode);
let rawStored = null; // the records exactly as saved, before any upgrade (the audit trail compares against this)
function loadState() {
  rawStored = localStorage.getItem(KEYS[mode]);
  const st = JSON.parse(rawStored || "null") || blank();
  // Older saved data may lack the newer fields, so fill in the gaps
  st.settings = { ...blank().settings, ...st.settings };
  st.loans = st.loans || []; st.payouts = st.payouts || []; st.rotation = st.rotation || []; st.expenses = st.expenses || [];
  policyProblems = migrateState(st).problems; // brings older saved data up to date and checks the policy
  return st;
}
let state = loadState();
const save = () => { localStorage.setItem(KEYS[mode], JSON.stringify(state)); queueAudit(); }; // every save is noticed and logged a moment later (safeguards.js)
const today = () => new Date().toISOString().slice(0, 10);

// ---------- Helpers ----------
const $ = (id) => document.getElementById(id);
const kes = (n) => "KES " + Number(n).toLocaleString("en-KE");
const thisMonth = () => new Date().toISOString().slice(0, 7);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const memberName = (id) => (state.members.concat(state.formerMembers || []).find((m) => m.id === id) || { name: "(removed)" }).name;
const addMonths = (ym, n) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};
const monthLabel = (ym) => new Date(ym + "-01T00:00:00Z").toLocaleString("en-KE", { month: "short", timeZone: "UTC" });

// Months owed from the start month to now, inclusive
function monthsDue() {
  if (!state.settings.start) return 0;
  const [sy, sm] = state.settings.start.split("-").map(Number);
  const [cy, cm] = thisMonth().split("-").map(Number);
  return Math.max(0, (cy - sy) * 12 + (cm - sm) + 1);
}
// ---------- Money rules ----------
const kindOf = (p) => p.kind || "contribution"; // contribution | fine | welfare
// Each member can have their own monthly amount ("pledge"); otherwise the group amount applies
const pledgeOf = (id) => { const m = state.members.find((x) => x.id === id); return (m && m.pledge) || state.settings.amount || 0; };
const sumKind = (id, kind, month) =>
  state.payments.filter((p) => p.memberId === id && kindOf(p) === kind && (!month || p.month === month)).reduce((s, p) => s + p.amount, 0);
// "opening" is money paid before the group started using the app (from the old book or Word file)
const paidBy = (id, month) => {
  const m = state.members.find((x) => x.id === id);
  const base = sumKind(id, "contribution", month);
  return month ? base : base + ((m && m.opening) || 0);
};
// What a member must pay in a month, after any agreed payment holiday, reduced amount or make-up plan (rules.js)
const pledgeIn = (id, ym) => Rules.pledgeIn(state, id, ym, pledgeOf(id));
const dueTo = (id) => { const st = state.settings.start; if (!st) return 0; let t = 0; for (let ym = st; ym <= thisMonth(); ym = addMonths(ym, 1)) t += pledgeIn(id, ym); return t; };
const arrears = (id) => Math.max(0, dueTo(id) - paidBy(id));
const hasPaid = (id, month) => { if (!(pledgeOf(id) > 0)) return false; const need = pledgeIn(id, month); return need === 0 ? true : paidBy(id, month) >= need; };
const collected = (month) => state.payments.filter((p) => kindOf(p) === "contribution" && p.month === month).reduce((s, p) => s + p.amount, 0);

const addDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const dayDiff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const dueDate = (ym) => `${ym}-${String(Math.min(28, state.settings.dueDay || 5)).padStart(2, "0")}`;

// Late fines, worked out month by month from the date each contribution was completed.
// One entry per late month, so a fine can be explained as well as totalled.
function fineBreakdown(id) {
  const s = state.settings, base = pledgeOf(id), out = [];
  if (!s.start || !base || s.fineType === "none" || !s.fineValue) return out;
  for (let ym = s.start; ym <= thisMonth(); ym = addMonths(ym, 1)) {
    const pledge = pledgeIn(id, ym); if (!pledge) continue; // a payment holiday carries no fine
    const limit = addDays(dueDate(ym), s.graceDays || 0);
    const pays = state.payments.filter((p) => p.memberId === id && kindOf(p) === "contribution" && p.month === ym)
      .sort((x, y) => (x.paidOn || x.date).localeCompare(y.paidOn || y.date));
    let sum = 0, doneOn = null;
    for (const p of pays) { sum += p.amount; if (sum >= pledge) { doneOn = p.paidOn || p.date; break; } }
    const late = dayDiff(limit, doneOn || today()); // not fully paid yet: the fine keeps growing until it is
    if (late > 0) out.push({ month: ym, limit, doneOn, late, fine: s.fineType === "flat" ? s.fineValue : s.fineType === "daily" ? s.fineValue * late : (pledge * s.fineValue) / 100 });
  }
  return out;
}
const fineFor = (id) => Math.round(fineBreakdown(id).reduce((t, x) => t + x.fine, 0));
// Attendance fines come from closed meetings (see meetings.js); a waived one is not owed.
const chargesFor = (id) => state.charges.filter((c) => c.memberId === id && !c.waived).reduce((t, c) => t + c.amount, 0);
const finesOwed = (id) => Math.max(0, fineFor(id) + chargesFor(id) - sumKind(id, "fine"));
const welfareOwed = (id) => Math.max(0, monthsDue() * (state.settings.welfareAmount || 0) - sumKind(id, "welfare"));
const totalDue = (id) => arrears(id) + finesOwed(id) + welfareOwed(id) + mgrOwed(id);

// Safe element builders (textContent never runs user input as HTML)
function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}
const svg = (tag, attrs = {}, text) => {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (text !== undefined) e.textContent = text;
  return e;
};
function cell(content) {
  const td = document.createElement("td");
  td.append(content instanceof Node ? content : document.createTextNode(content));
  return td;
}
function say(text, ok) {
  $("msg").textContent = text;
  $("msg").className = ok ? "good" : "err";
}
function remindLink(m, amount) {
  const text = `Hello ${m.name}, friendly reminder from ${state.settings.name || "our chama"}: your outstanding balance is ${kes(amount)}. Please pay and send the M-Pesa code. Thank you!`;
  const a = el("a", "Remind on WhatsApp", "btnlink");
  a.href = `https://wa.me/${m.phone}?text=${encodeURIComponent(text)}`;
  a.target = "_blank";
  a.rel = "noopener";
  return a;
}
const emptyRow = (cols, text) => {
  const tr = el("tr"), td = el("td", text, "empty");
  td.colSpan = cols;
  tr.append(td);
  return tr;
};

// ---------- Navigation ----------
const titles = { overview: "Overview", members: "Members", payments: "Payments", settings: "Settings", import: "Import records", loans: "Loans", funds: "Funds", yearend: "Year-end share-out", calc: "Calculators", expenses: "Expenses", ledger: "Ledger", meetings: "Meetings", reconcile: "Reconcile", audit: "Audit trail", documents: "Documents", decisions: "Decisions", handover: "Handover", learn: "Money school" };
function showView() {
  const v = titles[location.hash.slice(1)] ? location.hash.slice(1) : "overview";
  document.querySelectorAll(".view").forEach((s) => (s.hidden = s.id !== "view-" + v));
  document.querySelectorAll("#nav button").forEach((b) => b.classList.toggle("on", b.dataset.view === v));
  $("pageTitle").textContent = v === "overview" ? greeting() : titles[v];
  syncTabs(v); renderSubtitle();
  if (v === "audit") renderAudit();
  if (v === "documents") renderDocuments();
  if (v === "handover") renderHandover();
  if (v === "learn") renderLearn();
}
$("nav").onclick = (e) => { const b = e.target.closest("button[data-view]"); if (b) location.hash = b.dataset.view; };
window.onhashchange = showView;

// ---------- Render: Overview ----------
function renderOverview(month) {
  const n = state.members.length;
  const paidCount = state.members.filter((m) => hasPaid(m.id, month)).length;
  const pot = state.payments.filter((p) => kindOf(p) === "contribution").reduce((s, p) => s + p.amount, 0) + state.members.reduce((s, m) => s + (m.opening || 0), 0);
  const totalArrears = state.members.reduce((s, m) => s + arrears(m.id), 0);
  const target = state.members.reduce((s, m) => s + pledgeIn(m.id, month), 0);

  $("stats").replaceChildren(
    ...statCards(month, n, paidCount, pot, totalArrears).map(([big, small]) => {
      const d = el("div", undefined, "stat");
      d.append(el("b", big), el("span", small));
      return d;
    })
  );

  // Bar chart: six months ending at the selected month, with a dashed target line
  const months = [-5, -4, -3, -2, -1, 0].map((k) => addMonths(month, k));
  const values = months.map(collected);
  const max = Math.max(target, ...values, 1);
  const W = 520, H = 230, base = 190, top = 20, bw = 50, gap = (W - 6 * bw) / 7;
  const chart = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Collections per month" });
  months.forEach((m, i) => {
    const h = (values[i] / max) * (base - top), x = gap + i * (bw + gap);
    chart.append(
      svg("rect", { x, y: base - h, width: bw, height: h, rx: 3, fill: m === month ? "var(--accent)" : "var(--bar)" }),
      svg("text", { x: x + bw / 2, y: base + 20, "text-anchor": "middle", "font-size": 13, fill: "var(--muted)" }, monthLabel(m)),
      svg("text", { x: x + bw / 2, y: base - h - 6, "text-anchor": "middle", "font-size": 12, fill: "var(--ink)" }, values[i] ? Math.round(values[i] / 1000 * 10) / 10 + "k" : "")
    );
  });
  if (target) {
    const y = base - (target / max) * (base - top);
    chart.append(svg("line", { x1: 0, x2: W, y1: y, y2: y, stroke: "var(--bad)", "stroke-dasharray": "5 5" }), svg("text", { x: W - 2, y: y - 5, "text-anchor": "end", "font-size": 12, fill: "var(--bad)" }, "Target"));
  }
  $("chart").replaceChildren(chart);

  // Progress ring: share of members who have paid
  const pct = n ? Math.round((paidCount / n) * 100) : 0, C = 2 * Math.PI * 52;
  const ring = svg("svg", { viewBox: "0 0 140 140", role: "img", "aria-label": pct + " percent paid" });
  ring.append(
    svg("circle", { cx: 70, cy: 70, r: 52, fill: "none", stroke: "var(--line)", "stroke-width": 14 }),
    svg("circle", { cx: 70, cy: 70, r: 52, fill: "none", stroke: "var(--ok)", "stroke-width": 14, "stroke-linecap": pct ? "round" : "butt", "stroke-dasharray": `${(pct / 100) * C} ${C}`, transform: "rotate(-90 70 70)" }),
    svg("text", { x: 70, y: 78, "text-anchor": "middle", "font-size": 26, "font-weight": 800, fill: "var(--ink)" }, pct + "%")
  );
  $("ring").replaceChildren(ring);

  // Lists
  const top5 = state.members.map((m) => ({ m, a: totalDue(m.id) })).filter((x) => x.a > 0).sort((a, b) => b.a - a.a).slice(0, 5);
  $("topArrears").replaceChildren(...(top5.length ? top5.map(({ m, a }) => {
    const li = el("li");
    const open = el("button", m.name, "del");
    open.style.color = "var(--ink)";
    open.onclick = () => openMember(m.id);
    li.append(open, el("strong", kes(a)));
    return li;
  }) : [el("li", n ? "Nobody is in arrears. Well done." : "Add members to start tracking.", "empty")]));

  const last = [...state.payments].sort((a, b) => (b.paidOn || b.date).localeCompare(a.paidOn || a.date)).slice(0, 5);
  $("recent").replaceChildren(...(last.length ? last.map((p) => {
    const li = el("li"), left = el("span", memberName(p.memberId));
    left.append(el("br"), el("small", `${p.ref} · for ${p.month}`));
    li.append(left, el("strong", kes(p.amount)));
    return li;
  }) : [el("li", "No payments recorded yet.", "empty")]));
}

// ---------- Render: Members ----------
function renderMembers(month) {
  const q = $("search").value.trim().toLowerCase(), f = $("statusFilter").value;
  const list = state.members.filter((m) => {
    if (q && !m.name.toLowerCase().includes(q)) return false;
    if (f === "paid") return hasPaid(m.id, month);
    if (f === "unpaid") return !hasPaid(m.id, month);
    if (f === "arrears") return totalDue(m.id) > 0;
    return true;
  });
  $("rows").replaceChildren(...(list.length ? list.map((m) => {
    const tr = el("tr", undefined, "click"), ok = hasPaid(m.id, month);
    tr.tabIndex = 0;
    tr.onclick = () => openMember(m.id);
    tr.onkeydown = (e) => { if (e.key === "Enter") openMember(m.id); };
    tr.append(nameCell(m.name, roleOf(m) !== "member" ? ` (${roleLabel(roleOf(m))})` : ""), cell(badge(ok ? "Paid " + kes(paidBy(m.id, month)) : "Not paid", ok ? "ok" : "bad")), cell(kes(paidBy(m.id))), cell(kes(arrears(m.id))), cell(kes(finesOwed(m.id) + welfareOwed(m.id) + mgrOwed(m.id))));
    return tr;
  }) : [emptyRow(5, state.members.length ? "No member matches that filter." : "No members yet. Add your first member above.")]));
}

function openMember(id) {
  const m = state.members.find((x) => x.id === id);
  if (!m) return;
  const d = $("memberDialog"), arr = totalDue(id);
  const hist = el("ul", undefined, "list");
  const mine = state.payments.filter((p) => p.memberId === id).reverse();
  hist.replaceChildren(...(mine.length ? mine.map((p) => {
    const li = el("li");
    li.append(el("span", `${p.month} · ${kindOf(p)} · ${p.ref}`), el("strong", kes(p.amount)));
    return li;
  }) : [el("li", "No payments yet.", "empty")]));
  const actions = el("div", undefined, "row");
  if (arr > 0 && m.phone) actions.append(remindLink(m, arr));
  const remove = el("button", "Remove member", "danger");
  remove.onclick = () => {
    if (confirm(`Remove ${m.name}? Their payments stay in the history.`)) { state.members = state.members.filter((x) => x.id !== id); save(); d.close(); render(); }
  };
  const close = el("button", "Close", "ghost");
  close.onclick = () => d.close();
  actions.append(remove, close);
  const pledge = el("input"); pledge.type = "number"; pledge.min = 0; pledge.value = m.pledge || ""; pledge.placeholder = String(state.settings.amount);
  const pl = el("label", "Own monthly amount (KES)"); pl.append(pledge);
  const roleSel = el("select"); ROLE_OPTIONS.forEach(([v, l]) => roleSel.append(new Option(l, v))); roleSel.value = roleOf(m);
  const rl = el("label", "Role"); rl.append(roleSel);
  const savePledge = el("button", "Save", "ghost");
  savePledge.onclick = () => { m.pledge = Number(pledge.value) || 0; m.role = roleSel.value; save(); render(); openMember(id); };
  const plRow = el("div", undefined, "row"); plRow.append(pl, rl, savePledge);
  plRow.style.marginBottom = ".8rem";
  d.replaceChildren(el("h2", m.name),
    el("p", `${m.phone ? "+" + m.phone + " · " : "No phone yet · "}pays ${kes(pledgeOf(id))} a month · paid ${kes(paidBy(id))}${m.opening ? ` (includes ${kes(m.opening)} brought forward)` : ""}`, "hint"),
    el("p", `Owes: contributions ${kes(arrears(id))} · fines ${kes(finesOwed(id))} · welfare ${kes(welfareOwed(id))}${mgrOwed(id) ? " · merry-go-round " + kes(mgrOwed(id)) : ""}`, "hint"),
    plRow, trustBlock(id), hist, actions);
  d.showModal();
}

// ---------- Render: Payments & settings ----------
function renderPayments() {
  const opts = () => state.members.map((m) => new Option(m.name, m.id));
  const keep = $("pMember").value, keepF = $("fMember").value;
  $("pMember").replaceChildren(...opts());
  if (keep) $("pMember").value = keep;
  $("fMember").replaceChildren(new Option("Everyone", "all"), ...opts());
  if (keepF) $("fMember").value = keepF;

  const f = $("fMember").value || "all";
  const rows = [...state.payments].reverse().filter((p) => f === "all" || p.memberId === f);
  $("history").replaceChildren(...(rows.length ? rows.map((p) => {
    const del = el("button", "Delete", "del");
    del.onclick = () => { const snap = JSON.stringify(state); state.payments = state.payments.filter((x) => x.id !== p.id); save(); render(); toast("Payment deleted.", () => { state = JSON.parse(snap); save(); render(); }); };
    const tr = el("tr");
    tr.append(cell(p.paidOn || p.date), cell(memberName(p.memberId)), cell(p.month), cell(kes(p.amount)), cell(p.ref), cell(kindOf(p) + " · " + (p.source || "mpesa")), cell(rowActions(p, del)));
    return tr;
  }) : [emptyRow(7, "No payments to show.")]));
}
function fillSettings() {
  $("setName").value = state.settings.name;
  $("setAmount").value = state.settings.amount || "";
  $("setStart").value = state.settings.start;
  $("setDue").value = state.settings.dueDay; $("setGrace").value = state.settings.graceDays;
  $("setFineType").value = state.settings.fineType; $("setFineValue").value = state.settings.fineValue || "";
  $("setWelfare").value = state.settings.welfareAmount || "";
  const pol = state.policy;
  $("setMgrMode").value = pol.merry_go_round.is_separate_fund ? "independent" : "integrated"; $("setMgrAmount").value = pol.merry_go_round.amount_per_member || "";
  $("setApproval").value = pol.expense_governance.approval_policy; $("setSigs").value = pol.expense_governance.signatories_required; $("setThreshold").value = pol.expense_governance.approval_threshold || "";
  $("setAbsentFine").value = pol.meetings.absent_fine || ""; $("setLateFine").value = pol.meetings.late_fine || "";
  $("setApology").value = pol.meetings.apology_excused ? "excused" : "fined"; $("setQuorum").value = pol.meetings.quorum_percent;
  $("setMaxMultiple").value = pol.lending.max_multiple_of_savings || ""; $("setMaxLoans").value = pol.lending.max_active_loans_per_member || ""; $("setGuarantors").value = pol.lending.guarantors_required || ""; $("setMaxTerm").value = pol.lending.max_term_months || "";
  $("setReserve").value = pol.welfare.reserve_min || ""; $("setClaimCap").value = pol.welfare.claim_cap || ""; $("setMaxClaims").value = pol.welfare.max_claims_per_year || "";
  if (policyProblems.length) policyMessage(`Some saved policy values were not valid and were replaced with defaults: ${policyProblems.join(" ")}`, false);
}
function render() {
  updateModeUI();
  const month = $("viewMonth").value || thisMonth();
  $("groupName").textContent = state.settings.name || "Set your group name in Settings";
  renderOverview(month);
  renderMembers(month);
  renderPayments();
  renderLoans();
  renderFunds(month);
  renderYearEnd();
  renderExpenses();
  renderBuckets();
  renderMeetings();
  renderReconcile();
  renderLending();
  renderDecisions();
  renderExits();
  if (location.hash === "#handover") renderHandover();
  renderHealth();
  renderLedger();
  renderCircle();
  decorateStats();
  syncFolds();
  autoLabel();
  renderSubtitle();
  animateStats();
}

// ---------- Events ----------
$("viewMonth").onchange = render;
$("search").oninput = render;
$("statusFilter").onchange = render;
$("fMember").onchange = renderPayments;

$("saveSettings").onclick = () => {
  state.settings = {
    name: $("setName").value.trim(), amount: Number($("setAmount").value) || 0, start: $("setStart").value,
    dueDay: Number($("setDue").value) || 5, graceDays: Number($("setGrace").value) || 0,
    fineType: $("setFineType").value, fineValue: Number($("setFineValue").value) || 0, welfareAmount: Number($("setWelfare").value) || 0,
  };
  save(); render();
};
function policyMessage(text, ok) { $("policyMsg").textContent = text; $("policyMsg").className = ok ? "good" : "err"; }
$("savePolicy").onclick = () => {
  const r = Engine.mergePolicy({
    merry_go_round: { is_separate_fund: $("setMgrMode").value === "independent", amount_per_member: Number($("setMgrAmount").value) || 0 },
    expense_governance: { approval_policy: $("setApproval").value, signatories_required: Number($("setSigs").value) || 2, approval_threshold: Number($("setThreshold").value) || 0 },
    meetings: { absent_fine: Number($("setAbsentFine").value) || 0, late_fine: Number($("setLateFine").value) || 0, apology_excused: $("setApology").value === "excused", quorum_percent: Number($("setQuorum").value) || 50 },
    lending: { max_multiple_of_savings: Number($("setMaxMultiple").value) || 0, max_active_loans_per_member: Math.floor(Number($("setMaxLoans").value)) || 0, guarantors_required: Math.floor(Number($("setGuarantors").value)) || 0, max_term_months: Math.floor(Number($("setMaxTerm").value)) || 0 },
    welfare: { reserve_min: Number($("setReserve").value) || 0, claim_cap: Number($("setClaimCap").value) || 0, max_claims_per_year: Number($("setMaxClaims").value) || 0 },
  }, state.policy);
  if (r.problems.length) return policyMessage(r.problems.join(" "), false); // nothing is saved until the policy is valid
  state.policy = r.policy; policyProblems = [];
  resettlePending();
  save(); render(); policyMessage("Policy saved. It applies from now on; past records are not changed.", true);
};
$("applyPreset").onclick = () => {
  const p = Engine.PRESETS.find((x) => x.id === $("setPreset").value);
  if (!p) return policyMessage("Choose a template first.", false);
  state.policy = Engine.mergePolicy(p.policy, state.policy).policy; // a template sets rules only; amounts are kept
  resettlePending();
  save(); fillSettings(); loadYearEndControls(); render(); policyMessage(`Applied "${p.label}": ${p.text}`, true);
};
$("memberForm").onsubmit = (e) => {
  e.preventDefault();
  state.members.push({ id: uid(), name: $("mName").value.trim(), phone: $("mPhone").value.trim(), role: $("mRole").value, opening: Number($("mOpening").value) || 0, pledge: Number($("mPledge").value) || 0 });
  e.target.reset(); save(); render(); toast("Member added.");
};
$("payForm").onsubmit = (e) => {
  e.preventDefault();
  const cash = $("pMethod").value === "cash";
  const ref = cash ? "CASH-" + uid().slice(-5).toUpperCase() : $("pRef").value.trim().toUpperCase();
  // The rule that prevents most chama disputes: one M-Pesa code can only be used once.
  if (state.payments.some((p) => p.ref === ref)) return say("That M-Pesa code is already recorded.", false);
  if (!state.members.length) return say("Add a member first.", false);
  state.payments.push({ id: uid(), memberId: $("pMember").value, month: $("pMonth").value, amount: Number($("pAmount").value), ref, source: cash ? "cash" : "mpesa", kind: $("pKind").value, paidOn: $("pDate").value || today(), date: new Date().toISOString().slice(0, 10) });
  save(); render(); say("Payment saved.", true); toast("Payment saved.", null, receiptAction(state.payments[state.payments.length - 1]));
  $("pRef").value = "";
};
$("exportBtn").onclick = () => {
  const lines = ["DatePaid,Member,Month,Amount,Type,Code", ...state.payments.map((p) => [p.paidOn || p.date, `"${memberName(p.memberId)}"`, p.month, p.amount, kindOf(p), p.ref].join(","))];
  const a = el("a");
  a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
  a.download = "chama-payments.csv";
  a.click();
};
$("resetBtn").onclick = () => {
  if (confirm("Erase all members and payments? This cannot be undone.")) { state = blank(); save(); fillSettings(); render(); }
};
// Demo data so you (and anyone viewing your portfolio) can see the dashboard working
function buildDemo() {
  const start = addMonths(thisMonth(), -5);
  const people = [["Wanjiku Kamau", "254712000001", 2000], ["Otieno Odhiambo", "254712000002", 3000], ["Achieng Atieno", "254712000003", 1500], ["Kiprono Koech", "254712000004", 2000], ["Mwende Mutua", "254712000005", 1000], ["Njeri Mwangi", "254712000006", 2500], ["Hassan Ali", "254712000007", 2000], ["Naliaka Wekesa", "254712000008", 1500]];
  state = blank();
  state.policy.merry_go_round = { ...state.policy.merry_go_round, is_separate_fund: true, amount_per_member: 1000 }; // a separate pot on top of savings
  state.settings = { ...state.settings, name: "Donholm Vijana Chama", amount: 2000, start, dueDay: 5, graceDays: 2, fineType: "daily", fineValue: 50, welfareAmount: 100 };
  let n = 1;
  const ref = () => "DEMO" + String(n++).padStart(4, "0");
  people.forEach(([name, phone, pledge], i) => {
    const id = uid();
    state.members.push({ id, name, phone, pledge: pledge === 2000 ? 0 : pledge });
    for (let k = 0; k < 6; k++) {
      if (((i * 3 + k) % 7 === 0 && k > 2) || (k === 5 && i % 3 === 2)) continue; // a few missed months
      const ym = addMonths(start, k), day = (i + k) % 4 === 0 ? "14" : "04"; // some pay late
      state.payments.push({ id: uid(), memberId: id, month: ym, amount: pledge, ref: ref(), source: "mpesa", kind: "contribution", paidOn: `${ym}-${day}`, date: `${ym}-${day}` });
    }
    if (i < 6) state.payments.push({ id: uid(), memberId: id, month: start, amount: 600, ref: ref(), source: "cash", kind: "welfare", paidOn: start + "-05", date: start + "-05" });
  });
  // Each member also pays a separate merry-go-round pot contribution (a few miss a month)
  state.members.forEach((m, i) => {
    for (let k = 0; k < 6; k++) {
      if ((i * 5 + k) % 9 === 0) continue;
      const ym = addMonths(start, k);
      state.payments.push({ id: uid(), memberId: m.id, month: ym, amount: 1000, ref: ref(), source: "mpesa", kind: "mgr", paidOn: ym + "-06", date: ym + "-06" });
    }
  });
  // Some fines have been collected
  [[0, 700], [1, 350], [2, 350], [3, 700]].forEach(([i, amt]) => state.payments.push({ id: uid(), memberId: state.members[i].id, month: addMonths(start, 2), amount: amt, ref: ref(), source: "cash", kind: "fine", paidOn: addMonths(start, 2) + "-20", date: addMonths(start, 2) + "-20" }));
  const M = state.members;
  state.loans = [
    { id: uid(), memberId: M[1].id, principal: 20000, rate: 2, months: 6, type: "flat", issued: addMonths(start, 1) + "-10", repayments: [{ id: uid(), amount: 3733, date: addMonths(start, 2) + "-10" }, { id: uid(), amount: 3733, date: addMonths(start, 3) + "-10" }] },
    { id: uid(), memberId: M[4].id, principal: 10000, rate: 1.5, months: 4, type: "reducing", issued: addMonths(start, 2) + "-03", repayments: [{ id: uid(), amount: 2600, date: addMonths(start, 3) + "-03" }] },
  ];
  state.rotation = M.map((m) => m.id);
  for (let k = 0; k < 4; k++) { const ym = addMonths(start, k); state.payouts.push({ id: uid(), kind: "round", month: ym, memberId: M[k].id, amount: potFor(ym), date: ym + "-28" }); }
  state.payouts.push({ id: uid(), kind: "welfare", memberId: M[3].id, amount: 1500, reason: "Family support", date: addMonths(start, 3) + "-20" });
  // Roles, an expense policy and a few expenses, so the approval flow can be explored
  M[0].role = "chair"; M[1].role = "secretary"; M[5].role = "treasurer";
  state.policy.expense_governance = { approval_policy: "multi_sig", signatories_required: 2, approval_threshold: 1000 };
  state.policy.meetings = { absent_fine: 200, late_fine: 100, apology_excused: true, quorum_percent: 50 };
  // Three meetings that took place (the last one had too few people) and one coming up
  const patterns = [["present", "present", "late", "present", "apology", "present", "absent", "present"], ["present", "late", "present", "absent", "present", "present", "present", "apology"], ["present", "absent", "absent", "present", "absent", "present", "apology", "absent"]];
  patterns.forEach((pat, k) => {
    const date = addMonths(start, 2 + k) + "-20", m = Engine.createMeeting(state, { id: uid(), title: `Monthly meeting, ${date}`, type: "monthly", date, time: "14:00", venue: "Chair's home" });
    m.agenda = [{ id: uid(), title: "Call to order and apologies", notes: "", decision: "" }, { id: uid(), title: "Contributions and arrears", notes: k === 0 ? "Three members were behind. Reminders will be sent." : "", decision: k === 0 ? "Members behind pay before the next meeting." : "" }, { id: uid(), title: "Any other business", notes: "", decision: "" }];
    if (k === 0) m.actions.push({ id: uid(), text: "Send reminders to members who are behind", ownerId: M[5].id, due: addMonths(start, 3) + "-05", done: true });
    if (k === 1) m.actions.push({ id: uid(), text: "Get a quote for the AGM venue", ownerId: M[1].id, due: addMonths(start, 3) + "-30", done: false });
    if (k === 2) { m.actions.push({ id: uid(), text: "Meet the advocate about loan agreements", ownerId: M[0].id, due: addMonths(start, 5) + "-15", done: false }); m.minutes = "Attendance was low. The group agreed to start meetings on time."; }
    M.forEach((mem, i) => Engine.setAttendance(state, m.id, mem.id, pat[i]));
    Engine.closeMeeting(state, m.id, date);
  });
  const upcoming = Engine.createMeeting(state, { id: uid(), title: `Monthly meeting, ${thisMonth()}-27`, type: "monthly", date: thisMonth() + "-27", time: "14:00", venue: "Chair's home" });
  upcoming.agenda = [{ id: uid(), title: "Call to order and apologies", notes: "", decision: "" }, { id: uid(), title: "Expenses awaiting approval", notes: "", decision: "" }, { id: uid(), title: "Any other business", notes: "", decision: "" }];
  const spend = (d) => Engine.createExpense(state, { id: uid(), draftedBy: M[5].id, ...d });
  spend({ date: addMonths(start, 2) + "-12", amount: 400, description: "Stationery and printing", category: "Administration", receipt: "0412" });
  const venue = spend({ date: addMonths(start, 4) + "-03", amount: 1500, description: "Venue hire for the AGM", category: "Meeting" });
  Engine.approveExpense(state, venue.id, M[0].id, addMonths(start, 4) + "-04");
  Engine.approveExpense(state, venue.id, M[1].id, addMonths(start, 4) + "-05");
  const legal = spend({ date: addMonths(start, 5) + "-01", amount: 2500, description: "Legal fees for loan agreements", category: "Legal", receipt: "Quote from the advocate" });
  Engine.approveExpense(state, legal.id, M[0].id, addMonths(start, 5) + "-02");
  // Welfare limits, two checks of the books against the real money, and an adopted constitution
  state.policy.welfare = { reserve_min: 1000, claim_cap: 1500, max_claims_per_year: 2 };
  const rcDate = (k) => addMonths(thisMonth(), -k) + "-28", rcExp = (d) => Engine.reconcileCash(state, d, 0).expected;
  state.reconciliations = [
    { id: uid(), date: rcDate(2), bank: rcExp(rcDate(2)) - 6000, mpesa: 4000, cash: 2000, statement: rcExp(rcDate(2)), expected: rcExp(rcDate(2)), diff: 0, status: "matched", note: "", by: M[5].name + " (treasurer)" },
    { id: uid(), date: rcDate(1), bank: rcExp(rcDate(1)) - 4200, mpesa: 3000, cash: 1000, statement: rcExp(rcDate(1)) - 200, expected: rcExp(rcDate(1)), diff: -200, status: "statement_lower", note: "Cash not yet banked", by: M[5].name + " (treasurer)" },
  ];
  const DEMO_FILL = { "bank or M-Pesa account name and number": "Demo SACCO account 0000-0000", "pays a penalty of ...": "pays a penalty of 5% of the late amount" };
  const DEMO_PHRASES = [["[number] times", "three times"], ["[number] months", "12 months"], ["[rate]% a month", "2% a month"], ["[flat or reducing balance]", "flat"], ["[amount]", "KES 1,000"]];
  const sections = Constitution.buildConstitution(constitutionContext()).map((x) => ({ ...x, text: DEMO_PHRASES.reduce((t, [from, to]) => t.split(from).join(to), x.text).replace(/\[([^\]]+)\]/g, (m, t) => DEMO_FILL[t] || t) }));
  const adopted = { version: 1, on: addMonths(start, 1) + "-15", hash: Audit.sha256(Constitution.fullText(sections)), approvedBy: M.slice(0, 7).map((x) => x.id), note: "Adopted at the first meeting" };
  state.constitution = { sections, version: 1, adopted, history: [adopted] };
  // Lending rules, guarantors, a payment holiday and a few decisions
  state.policy.lending = { max_multiple_of_savings: 3, max_active_loans_per_member: 2, guarantors_required: 1, max_term_months: 12 };
  state.loans.forEach((l, i) => { l.guarantors = [{ memberId: M[(i * 3 + 2) % M.length].id, consented: true, on: l.issued }]; });
  state.flex = [{ id: uid(), memberId: M[4].id, type: "holiday", from: addMonths(thisMonth(), -1), to: addMonths(thisMonth(), 1), amount: 0, approvedBy: [M[0].id], note: "Lost casual work", on: today() }];
  const mt0 = state.meetings.find((x) => x.status === "held");
  const dec = (text, status, owner, due, extra) => ({ id: uid(), text, status, ownerId: owner ? owner.id : "", due: due || "", meetingId: mt0 ? mt0.id : "", link: "", createdOn: addMonths(start, 2) + "-20", decidedOn: status === "proposed" ? "" : addMonths(start, 2) + "-20", completedOn: status === "completed" ? addMonths(start, 3) + "-05" : "", ...extra });
  state.decisions = [dec("Members who are behind pay before the next meeting", "completed", M[5], addMonths(start, 3) + "-05"), dec("Get a quote for the AGM venue", "approved", M[1], addMonths(thisMonth(), -1) + "-30"), dec("Meet the advocate about the loan agreements", "approved", M[0], addMonths(thisMonth(), 1) + "-15"), dec("Start every meeting on time", "approved", M[0], ""), dec("Raise the monthly contribution to KES 2,500", "rejected", null, ""), dec("Look at opening a money market fund account", "deferred", M[5], addMonths(thisMonth(), 2) + "-01")];
  save();
}

// ---------- Import: bring in records from WhatsApp, Word, Excel or a ledger book ----------
let pending = [];

// Find which member a line of text refers to: phone number first, then name words.
function findMember(text, phone) {
  if (phone) { const byPhone = state.members.find((m) => m.phone === phone); if (byPhone) return byPhone; }
  const t = text.toLowerCase();
  let best = null, bestScore = 0, tie = false;
  state.members.forEach((m) => {
    const score = m.name.toLowerCase().split(/\s+/).filter((w) => w.length >= 3 && t.includes(w)).length;
    if (score > bestScore) { best = m; bestScore = score; tie = false; } else if (score === bestScore && score > 0) tie = true;
  });
  return tie ? null : best;
}

// Chat lines. M-Pesa codes are 10 characters mixing letters and digits, e.g. SJK4X9ABCD.
function parseChat(text) {
  const codeRe = /\b(?=[A-Z0-9]*[A-Z])(?=[A-Z0-9]*\d)[A-Z0-9]{10}\b/i;
  return text.split(/\n/).map((l) => l.trim()).filter(Boolean).map((line) => {
    const code = (line.match(codeRe) || [])[0];
    if (!code) return null;
    const phoneM = line.match(/\b(?:254|0)([71]\d{8})\b/);
    const phone = phoneM ? "254" + phoneM[1] : "";
    let amount = 0;
    const ksh = line.match(/(?:ksh|kes)\.?\s*([\d,]+(?:\.\d{1,2})?)/i);
    if (ksh) amount = parseFloat(ksh[1].replace(/,/g, ""));
    else {
      const rest = line.replace(codeRe, "").replace(/\b(?:254|0)[71]\d{8}\b/g, "").replace(/\d{1,2}\/\d{1,2}\/\d{2,4}/g, "");
      const n = rest.match(/\b\d{3,6}\b/);
      if (n) amount = Number(n[0]);
    }
    let month = $("viewMonth").value || thisMonth();
    let paidOn = today();
    const d = line.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
    if (d && +d[2] >= 1 && +d[2] <= 12) {
      const yr = +d[3] < 100 ? 2000 + +d[3] : d[3];
      month = `${yr}-${String(d[2]).padStart(2, "0")}`;
      paidOn = `${month}-${String(d[1]).padStart(2, "0")}`;
    }
    const m = findMember(line, phone);
    return { use: true, memberId: m ? m.id : "", newName: "", month, amount, ref: code.toUpperCase(), source: "chat", paidOn };
  }).filter(Boolean);
}

// Tables copied from Word or Excel arrive tab-separated. Months across the top, names down the side.
const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
function monthFromHeading(h, year) {
  h = h.trim().toLowerCase();
  if (/^\d{4}-\d{2}$/.test(h)) return h;
  const i = MON.findIndex((x) => h.startsWith(x));
  return i >= 0 ? `${year}-${String(i + 1).padStart(2, "0")}` : null;
}
function parseGrid(text, year) {
  const rows = text.split(/\n/).map((r) => r.replace(/\s+$/, "")).filter((r) => r.trim()).map((r) => r.split(r.includes("\t") ? "\t" : ","));
  if (rows.length < 2) return [];
  const months = rows[0].map((h) => monthFromHeading(h, year));
  const out = [];
  rows.slice(1).forEach((r) => {
    const name = (r[0] || "").trim();
    if (!name) return;
    const m = findMember(name, "");
    months.forEach((mo, i) => {
      if (!mo || i === 0) return;
      const amount = Number(String(r[i] || "").replace(/[^\d.]/g, ""));
      if (amount > 0) out.push({ use: true, memberId: m ? m.id : "", newName: m ? "" : name, month: mo, amount, ref: "", source: "ledger", paidOn: dueDate(mo) });
    });
  });
  return out;
}

function renderPreview() {
  $("preview").hidden = !pending.length;
  const names = [...new Set(pending.map((p) => p.newName).filter(Boolean))];
  $("previewRows").replaceChildren(...pending.map((p) => {
    const tr = el("tr");
    const use = el("input"); use.type = "checkbox"; use.checked = p.use; use.onchange = () => (p.use = use.checked);
    const sel = el("select");
    sel.append(new Option("Choose member", ""));
    state.members.forEach((m) => sel.append(new Option(m.name, m.id)));
    if (p.newName) sel.append(new Option("New member: " + p.newName, "__new__"));
    sel.value = p.memberId || (p.newName ? "__new__" : "");
    sel.onchange = () => { p.memberId = sel.value === "__new__" ? "" : sel.value; };
    const month = el("input"); month.type = "month"; month.value = p.month; month.onchange = () => (p.month = month.value);
    const amt = el("input"); amt.type = "number"; amt.value = p.amount; amt.onchange = () => (p.amount = Number(amt.value));
    const ref = el("input"); ref.value = p.ref; ref.placeholder = "Cash"; ref.onchange = () => (p.ref = ref.value.trim().toUpperCase());
    const dupe = p.ref && state.payments.some((x) => x.ref === p.ref);
    if (dupe) use.checked = p.use = false;
    tr.append(cell(use), cell(sel), cell(month), cell(amt), cell(ref), cell(el("span", dupe ? "Already recorded" : !p.amount ? "Amount missing" : "", "note")));
    return tr;
  }));
  $("importMsg").textContent = pending.length ? `${pending.length} payment(s) found. Fix anything that looks wrong, then save.` : "";
  $("importMsg").className = "good";
}

$("importTabs").onclick = (e) => {
  const t = e.target.dataset.tab;
  if (!t) return;
  document.querySelectorAll("#importTabs button").forEach((b) => b.classList.toggle("on", b === e.target));
  $("tab-chat").hidden = t !== "chat";
  $("tab-grid").hidden = t !== "grid";
  pending = []; renderPreview();
};
$("parseChat").onclick = () => {
  pending = parseChat($("chatText").value);
  renderPreview();
  if (!pending.length) { $("preview").hidden = false; $("previewRows").replaceChildren(emptyRow(6, "No M-Pesa codes found. Each line needs a 10-character code like SJK4X9ABCD. Use the table import for cash records.")); $("importMsg").textContent = ""; }
};
$("parseGrid").onclick = () => {
  pending = parseGrid($("gridText").value, $("gridYear").value || new Date().getFullYear());
  renderPreview();
  if (!pending.length) { $("preview").hidden = false; $("previewRows").replaceChildren(emptyRow(6, "Nothing found. Check that the first row has months and the first column has names.")); $("importMsg").textContent = ""; }
};
$("cancelImport").onclick = () => { pending = []; renderPreview(); };
$("commitImport").onclick = () => {
  const created = {};
  let saved = 0, skipped = 0;
  pending.filter((p) => p.use).forEach((p) => {
    let id = p.memberId;
    if (!id && p.newName) {
      if (!created[p.newName]) { created[p.newName] = uid(); state.members.push({ id: created[p.newName], name: p.newName, phone: "", opening: 0 }); }
      id = created[p.newName];
    }
    const ref = p.ref || "LEDGER-" + uid().slice(-5).toUpperCase();
    if (!id || !p.amount || !p.month || state.payments.some((x) => x.ref === ref)) { skipped++; return; }
    state.payments.push({ id: uid(), memberId: id, month: p.month, amount: p.amount, ref, source: p.source, kind: "contribution", paidOn: p.paidOn || dueDate(p.month), date: new Date().toISOString().slice(0, 10) });
    saved++;
  });
  save(); render();
  pending = []; renderPreview();
  $("preview").hidden = false;
  $("previewRows").replaceChildren();
  $("importMsg").textContent = `Saved ${saved} payment(s)${skipped ? `, skipped ${skipped} (missing member, amount or duplicate code)` : ""}. New members have no phone yet: add it later for WhatsApp reminders.`;
  $("importMsg").className = "good";
};
$("pDate").value = today();
$("lDate").value = today();
$("pMethod").onchange = () => {
  const cash = $("pMethod").value === "cash";
  $("pRef").disabled = cash; $("pRef").required = !cash;
  if (cash) $("pRef").value = "";
};
$("gridYear").value = new Date().getFullYear();

// ---------- Overview cards ----------
function statCards(month, n, paidCount, pot, totalArrears) {
  const s = state.settings, cards = [[kes(pot), "Contributions to date"], [kes(collected(month)), `Collected for ${month}`], [`${paidCount} of ${n}`, "Members paid this month"], [kes(totalArrears), "Outstanding arrears"]];
  if (s.fineType !== "none" && s.fineValue) cards.push([kes(state.members.reduce((t, m) => t + finesOwed(m.id), 0)), "Late fines owed"]);
  if (s.welfareAmount || state.payouts.some((p) => p.kind === "welfare")) cards.push([kes(welfareBalance()), "Welfare fund balance"]);
  if (state.loans.length) cards.push([kes(state.loans.reduce((t, l) => t + loanStats(l).balance, 0)), "Loans outstanding"]);
  const r = recipientFor(month);
  if (r) cards.push([memberName(r), `Takes the pot for ${month}`]);
  return cards;
}

// ---------- Loans ----------
// flat: interest on the full amount for every month. reducing: interest on what is still owed each month.
function loanStats(l) {
  const r = l.rate / 100, n = l.months, reps = l.repayments || [];
  const repaid = reps.reduce((t, x) => t + x.amount, 0);
  let total, installment, balance;
  if (l.type === "flat") { total = l.principal * (1 + r * n); installment = total / n; balance = total - repaid; }
  else {
    installment = r ? (l.principal * r) / (1 - Math.pow(1 + r, -n)) : l.principal / n;
    total = installment * n;
    let bal = l.principal;
    const first = l.issued.slice(0, 7);
    for (let ym = first; ym <= thisMonth(); ym = addMonths(ym, 1)) {
      if (ym > first) bal += bal * r;
      bal -= reps.filter((x) => x.date.slice(0, 7) === ym).reduce((t, x) => t + x.amount, 0);
    }
    balance = bal;
  }
  return { total: Math.round(total), installment: Math.round(installment), repaid, balance: Math.max(0, Math.round(balance)) };
}
function renderLoans() {
  const sel = $("lMember"), keep = sel.value;
  sel.replaceChildren(...state.members.map((m) => new Option(m.name, m.id)));
  if (keep) sel.value = keep;
  $("loanRows").replaceChildren(...(state.loans.length ? state.loans.map((l) => {
    const st = loanStats(l), tr = el("tr");
    const amt = el("input"); amt.type = "number"; amt.min = 1; amt.placeholder = String(st.installment);
    const go = el("button", "Save", "ghost");
    go.onclick = () => { const a = Number(amt.value); if (!a) return; (l.repayments = l.repayments || []).push({ id: uid(), amount: a, date: today() }); save(); render(); };
    const box = el("div", undefined, "row"); box.append(amt, go);
    const del = el("button", "Delete", "del");
    del.onclick = () => { if (confirm("Delete this loan and its repayments?")) { state.loans = state.loans.filter((x) => x.id !== l.id); save(); render(); } };
    tr.append(cell(memberName(l.memberId)), cell(kes(l.principal)), cell(loanTerms(l)), cell(kes(st.installment)), cell(kes(st.repaid)), cell(el("strong", st.balance ? kes(st.balance) : "Cleared")), cell(box), cell(loanRiskBadge(l)), cell(loanActions(l, del)));
    return tr;
  }) : [emptyRow(9, "No loans yet.")]));
}
$("loanForm").onsubmit = submitLoan;

// ---------- Funds: merry-go-round and welfare ----------
function rotationOrder() {
  state.rotation = state.rotation.filter((id) => state.members.some((m) => m.id === id));
  state.members.forEach((m) => { if (!state.rotation.includes(m.id)) state.rotation.push(m.id); });
  return state.rotation;
}
function recipientFor(ym) {
  const order = rotationOrder();
  if (!order.length || !state.settings.start) return null;
  const [sy, sm] = state.settings.start.split("-").map(Number), [y, m] = ym.split("-").map(Number);
  const k = (y - sy) * 12 + (m - sm);
  return k < 0 ? null : order[k % order.length];
}
const welfareCollected = () => state.payments.filter((p) => kindOf(p) === "welfare").reduce((t, p) => t + p.amount, 0);
const welfareBalance = () => welfareCollected() - state.payouts.filter((p) => p.kind === "welfare").reduce((t, p) => t + p.amount, 0);

function renderFunds(month) {
  const order = rotationOrder();
  $("orderList").replaceChildren(...(order.length ? order.map((id, i) => {
    const li = el("li"), btns = el("span");
    const move = (d) => () => { const j = i + d; if (j < 0 || j >= order.length) return; [order[i], order[j]] = [order[j], order[i]]; save(); render(); };
    const up = el("button", "Up", "del"), down = el("button", "Down", "del");
    up.style.color = down.style.color = "var(--ink)"; up.onclick = move(-1); down.onclick = move(1);
    btns.append(up, down);
    li.append(el("span", `${i + 1}. ${memberName(id)}`), btns);
    return li;
  }) : [el("li", "Add members to build the order.", "empty")]));

  const target = potTarget();
  const months = [-2, -1, 0, 1, 2, 3].map((k) => addMonths(month, k));
  $("roundRows").replaceChildren(...(order.length ? months.map((ym) => {
    const r = recipientFor(ym), paid = state.payouts.find((p) => p.kind === "round" && p.month === ym), tr = el("tr");
    const amount = potFor(ym) || (ym > thisMonth() ? target : 0);
    let status;
    if (!r) status = el("span", "Before the group started", "empty");
    else if (paid) status = el("span", `Paid out on ${paid.date}`, "paid");
    else if (!potFor(ym)) status = el("span", ym > thisMonth() ? "Upcoming" : "Nothing collected yet", "empty");
    else {
      status = el("button", "Record payout", "ghost");
      status.onclick = () => { state.payouts.push({ id: uid(), kind: "round", month: ym, memberId: r, amount: potFor(ym), date: today() }); save(); render(); };
    }
    tr.append(cell(ym), cell(r ? memberName(r) : "-"), cell(paid ? kes(paid.amount) : amount ? kes(amount) : "-"), cell(status));
    return tr;
  }) : [emptyRow(4, "Add members to see the rounds.")]));

  $("welfareStats").replaceChildren(...welfareStatsCards().map(([big, small]) => {
    const d = el("div", undefined, "stat"); d.append(el("b", big), el("span", small)); return d;
  }));
  const sel = $("wMember"), keep = sel.value;
  sel.replaceChildren(...state.members.map((m) => new Option(m.name, m.id)));
  if (keep) sel.value = keep;
  const wp = state.payouts.filter((p) => p.kind === "welfare").reverse();
  $("welfareList").replaceChildren(...(wp.length ? wp.map((p) => {
    const li = el("li"), left = el("span", memberName(p.memberId));
    left.append(el("br"), el("small", `${p.reason} · ${p.date}`));
    li.append(left, el("strong", kes(p.amount)));
    return li;
  }) : [el("li", "No welfare payouts yet. Set a monthly welfare amount in Settings to start collecting.", "empty")]));
}
$("shuffleBtn").onclick = () => {
  if (!confirm("Draw a new random order? This changes who takes the pot in every month, including past ones.")) return;
  const o = rotationOrder();
  for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
  save(); render();
};
$("welfareForm").onsubmit = submitWelfare;

// ---------- Switching between your chama and the demo ----------
function updateModeUI() {
  const demo = mode === "demo";
  document.body.classList.toggle("demo", demo);
  [["modeMine", !demo], ["modeDemo", demo]].forEach(([id, on]) => { $(id).classList.toggle("on", on); $(id).setAttribute("aria-pressed", String(on)); });
  $("demoBanner").hidden = !demo;
  $("demoBtn").textContent = demo ? "Back to my chama" : "View demo data";
  $("resetBtn").hidden = demo;
  document.title = demo ? "Chama Ledger (demo)" : "Chama Ledger";
  $("onboard").hidden = demo || state.members.length > 0 || !!state.settings.name;
}
function setMode(next) {
  if (next === mode) return;
  flushAudit(); // log anything not yet logged before switching
  mode = next;
  localStorage.setItem(MODE_KEY, mode);
  if (mode === "demo" && !localStorage.getItem(KEYS.demo)) { state = blank(); buildDemo(); } else state = loadState();
  loadAudit();
  $("yeFrom").value = ""; $("yeTo").value = "";
  resetFolds();
  loadYearEndControls();
  fillSettings(); render(); renderCalc();
  location.hash = "overview";
  window.scrollTo(0, 0);
}
$("modeMine").onclick = () => setMode("mine");
$("modeDemo").onclick = () => setMode("demo");
$("demoBtn").onclick = () => setMode(mode === "demo" ? "mine" : "demo");
$("backToMine").onclick = () => setMode("mine");
$("resetDemo").onclick = () => { if (confirm("Reset the demo group to its starting data?")) { state = blank(); buildDemo(); localStorage.removeItem(auditKey()); loadAudit(); loadYearEndControls(); fillSettings(); render(); } };
$("onboardSetup").onclick = () => (location.hash = "settings");
$("onboardDemo").onclick = () => setMode("demo");

// ---------- Start ----------
// Drop ?mode=... from the address so a refresh keeps whichever mode you switch to
try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {}
if (mode === "demo" && !localStorage.getItem(KEYS.demo)) buildDemo();
loadAudit();
$("viewMonth").value = thisMonth();
$("pMonth").value = thisMonth();
fillSettings();
Engine.PRESETS.forEach((p) => $("setPreset").append(new Option(p.label, p.id)));
initDesign();
initAudit();
initReconcile();
initDocuments();
initLending();
initDecisions();
initHandover();
initLearn();
initUI();
attachInfo();
initMeetings();
initLedger();
initProjection();
initYearEnd();
initExpenses();
initCalc();
showView();
render();
