// ============================================================================
// decisions.js: who decided what, who is doing it, and did it happen.
// Meetings record decisions; this page keeps them, so they are not lost between meetings.
// Open decisions carry forward into the next meeting's "matters arising". Loaded BEFORE app.js.
// ============================================================================
const DEC_STATUS = { proposed: "Proposed", approved: "Approved", deferred: "Deferred", rejected: "Rejected", completed: "Completed" };
const DEC_KIND = { proposed: "info", approved: "warn", deferred: "info", rejected: "bad", completed: "ok" };
let decSearch = "", decFilter = "";

function decisionLinkText(link) {
  if (!link) return "";
  const [type, id] = link.split(":");
  if (type === "loan") { const l = state.loans.find((x) => x.id === id); return l ? `Loan: ${memberName(l.memberId)}, ${kes(l.principal)}` : "Loan (removed)"; }
  if (type === "expense") { const e = state.expenses.find((x) => x.id === id); return e ? `Expense: ${e.description}` : "Expense (removed)"; }
  return "";
}
function recordDecision(d) {
  state.decisions.push({ id: uid(), text: d.text, status: d.status || "approved", ownerId: d.ownerId || "", due: d.due || "", meetingId: d.meetingId || "", link: d.link || "", createdOn: today(), decidedOn: d.status && d.status !== "proposed" ? today() : "", completedOn: d.status === "completed" ? today() : "" });
}
function setDecisionStatus(d, status) {
  d.status = status; if (status !== "proposed" && !d.decidedOn) d.decidedOn = today(); d.completedOn = status === "completed" ? today() : "";
  save(); render();
}

function renderDecisions() {
  const st = Rules.decisionStats(state.decisions, today()), yr = today().slice(0, 4);
  $("dcStats").replaceChildren(...[[String(st.open), "Open decisions"], [String(st.overdue), "Overdue"], [st.deliveryRate === null ? "-" : Math.round(st.deliveryRate * 100) + "%", "Approved decisions carried out"], [String(state.decisions.filter((d) => d.decidedOn && d.decidedOn.slice(0, 4) === yr).length), `Decided in ${yr}`]].map(([big, small]) => { const d = el("div", undefined, "stat"); d.append(el("b", big), el("span", small)); return d; }));
  const keepO = $("dcOwner").value, keepM = $("dcMeeting").value, keepL = $("dcLink").value;
  $("dcOwner").replaceChildren(new Option("Nobody yet", ""), ...state.members.map((m) => new Option(m.name, m.id)));
  $("dcMeeting").replaceChildren(new Option("Not from a meeting", ""), ...[...state.meetings].sort((a, b) => b.date.localeCompare(a.date)).map((m) => new Option(`${m.date}: ${m.title}`, m.id)));
  $("dcLink").replaceChildren(new Option("No linked record", ""), ...state.loans.map((l) => new Option(`Loan: ${memberName(l.memberId)}, ${kes(l.principal)}`, "loan:" + l.id)), ...state.expenses.map((e) => new Option(`Expense: ${e.description}`, "expense:" + e.id)));
  $("dcOwner").value = keepO; $("dcMeeting").value = keepM; $("dcLink").value = keepL;
  const q = decSearch.toLowerCase(), list = [...state.decisions].filter((d) => (!decFilter || (decFilter === "open" ? Rules.OPEN.includes(d.status) : d.status === decFilter)) && (!q || (d.text + " " + memberName(d.ownerId || "")).toLowerCase().includes(q))).sort((a, b) => (b.createdOn || "").localeCompare(a.createdOn || ""));
  $("dcRows").replaceChildren(...(list.length ? list.map((d) => {
    const tr = el("tr"), sel = el("select"), over = d.due && Rules.OPEN.includes(d.status) && d.due < today(), mt = state.meetings.find((m) => m.id === d.meetingId);
    Object.entries(DEC_STATUS).forEach(([k, v]) => sel.append(new Option(v, k))); sel.value = d.status; sel.onchange = () => setDecisionStatus(d, sel.value);
    const del = el("button", "Delete", "del"); del.onclick = () => { if (confirm("Delete this decision? It stays in the audit trail.")) { state.decisions = state.decisions.filter((x) => x.id !== d.id); save(); render(); } };
    const what = el("div", d.text), sub = [mt ? `${mt.date} meeting` : "", decisionLinkText(d.link)].filter(Boolean).join(" · "); if (sub) what.append(el("br"), el("small", sub, "hint"));
    tr.append(cell(what), cell(d.ownerId ? memberName(d.ownerId) : "-"), cell(d.due ? (over ? badge(d.due + ", overdue", "bad") : d.due) : "-"), cell(sel), cell(del));
    return tr;
  }) : [emptyRow(5, "No decisions recorded yet. Record each decision with who will do it and by when.")]));
  const items = Rules.balance(state, { loanBalance: (l) => loanStats(l).balance, arrears });
  $("dcBalance").replaceChildren(...items.map((i) => { const li = el("li"), left = el("span"); left.append(el("strong", i.title), el("br"), document.createTextNode(i.text)); li.append(left, badge(i.flag ? "Look at this" : "Balanced", i.flag ? "warn" : "ok")); return li; }));
}
function initDecisions() {
  $("decisionForm").onsubmit = (e) => {
    e.preventDefault();
    recordDecision({ text: $("dcText").value.trim(), status: $("dcStatus").value, ownerId: $("dcOwner").value, due: $("dcDue").value, meetingId: $("dcMeeting").value, link: $("dcLink").value });
    e.target.reset(); save(); render(); toast("Decision recorded.");
  };
  $("dcSearch").oninput = () => { decSearch = $("dcSearch").value.trim(); renderDecisions(); };
  $("dcFilter").onchange = () => { decFilter = $("dcFilter").value; renderDecisions(); };
}
