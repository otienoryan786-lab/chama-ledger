// ============================================================================
// learn.js: the Money School. Short, plain explainers in English and Kiswahili,
// attached to the places a member is most likely to wonder "what does this mean?".
// The Kiswahili is a first draft and should be checked by a fluent speaker before it is relied on.
// Loaded BEFORE app.js.
// ============================================================================
const LEARN = [
  { id: "interest", en: ["Flat and reducing interest", "Flat interest charges the same interest every month on the amount first lent. Reducing balance charges interest only on what is still owed, so the interest falls as the loan is repaid. At the same rate, flat costs the borrower more."], sw: ["Riba ya kudumu na ya salio linalopungua", "Riba ya kudumu hutozwa kila mwezi kwa kiasi cha mkopo cha mwanzo. Riba ya salio linalopungua hutozwa kwa kiasi kilichosalia tu, kwa hiyo riba hupungua mkopo unavyolipwa. Kwa kiwango kilekile, riba ya kudumu humgharimu mkopaji zaidi."] },
  { id: "arrears", en: ["Arrears", "Arrears are contributions a member should have paid by now but has not. They are worked out from the monthly amount and the months since the group started, less what was paid. Agreed payment holidays are not counted."], sw: ["Malimbikizo", "Malimbikizo ni michango ambayo mwanachama alipaswa kuwa amelipa hadi sasa lakini hajalipa. Hukokotolewa kutokana na kiasi cha kila mwezi na miezi tangu kikundi kianze, ukitoa kilichokwisha lipwa. Likizo za malipo zilizokubaliwa hazihesabiwi."] },
  { id: "shareout", en: ["The year-end share-out", "At the end of the year the income the group earned (loan interest, fines and so on, less expenses) is shared. It can be shared by savings, by savings and time, or equally. Your group chooses."], sw: ["Ugawaji wa mwisho wa mwaka", "Mwishoni mwa mwaka mapato ya kikundi (riba ya mikopo, faini na mengineyo, ukitoa gharama) hugawanywa. Yanaweza kugawanywa kulingana na akiba, akiba na muda, au kwa usawa. Kikundi chenu huchagua."] },
  { id: "quorum", en: ["Quorum", "The quorum is the smallest number of members who must be present for a meeting to take decisions. Without it, decisions do not count."], sw: ["Akidi", "Akidi ni idadi ndogo kabisa ya wanachama wanaopaswa kuwepo ili mkutano ufanye maamuzi. Bila akidi, maamuzi hayatambuliwi."] },
  { id: "reserve", en: ["Welfare reserve", "A reserve is money the welfare fund keeps untouched, so that one big claim does not empty it. The group sets the amount."], sw: ["Akiba ya dharura ya ustawi", "Akiba ya dharura ni pesa ambazo mfuko wa ustawi hauzigusi, ili dai moja kubwa lisiumalize mfuko. Kikundi huamua kiasi."] },
  { id: "guarantor", en: ["Guarantor", "A guarantor promises to help repay a loan if the borrower cannot. They should not guarantee more than they have saved, and they must agree first."], sw: ["Mdhamini", "Mdhamini huahidi kusaidia kulipa mkopo ikiwa mkopaji hawezi. Hapaswi kudhamini zaidi ya akiba yake, na lazima akubali kwanza."] },
  { id: "mgr", en: ["Merry-go-round", "Each month one member receives the pot. In a separate pot, members pay a set amount on top of savings. In the other kind, the pot comes out of the monthly contributions."], sw: ["Mzunguko wa kupokezana", "Kila mwezi mwanachama mmoja hupokea mfuko. Katika mfuko tofauti, wanachama hulipa kiasi maalum juu ya akiba. Kwa aina nyingine, mfuko hutoka kwenye michango ya kila mwezi."] },
  { id: "fines", en: ["Fines", "A fine encourages everyone to pay and attend on time. The group decides the amount and the rule, and the app works it out the same way for everyone."], sw: ["Faini", "Faini huhimiza kila mtu kulipa na kuhudhuria kwa wakati. Kikundi huamua kiasi na kanuni, na programu huikokotoa vilevile kwa kila mtu."] },
  { id: "checkpoint", en: ["Checkpoint", "A checkpoint is a short code that stands for all the records so far. Keep it in the group chat. If someone later changes the past, the code will no longer match."], sw: ["Kituo cha ukaguzi", "Kituo cha ukaguzi ni msimbo mfupi unaowakilisha rekodi zote hadi sasa. Uhifadhi kwenye gumzo la kikundi. Mtu akibadilisha yaliyopita, msimbo hautalingana tena."] },
  { id: "reconcile", en: ["Checking the books", "Reconciling means counting the real money (bank, paybill and cash) and comparing it with what the records say. A difference means something is missing or wrong."], sw: ["Kulinganisha vitabu", "Kulinganisha vitabu ni kuhesabu pesa halisi (benki, paybill na mkononi) na kuzilinganisha na kile rekodi zinasema. Tofauti inamaanisha kuna kitu kinakosekana au kimekosewa."] },
  { id: "holiday", en: ["Payment holiday", "A payment holiday is an agreed break from contributions for a member in hardship. Those months are not counted as arrears. A make-up plan can add a little extra later, or a reduced amount can be agreed instead."], sw: ["Likizo ya malipo", "Likizo ya malipo ni mapumziko yaliyokubaliwa kutoka kwenye michango kwa mwanachama mwenye shida. Miezi hiyo haihesabiwi kama malimbikizo. Mpango wa kufidia unaweza kuongeza kiasi kidogo baadaye, au kiasi kilichopunguzwa kinaweza kukubaliwa badala yake."] },
  { id: "exit", en: ["When a member leaves", "A member who leaves is paid their savings, less what they owe (loans, fines and so on). The group can also choose to pay a share of the income earned. Every line is shown, so the member and the group can agree."], sw: ["Mwanachama anapoondoka", "Mwanachama anayeondoka hulipwa akiba yake, ukitoa anachodaiwa (mikopo, faini n.k.). Kikundi kinaweza pia kuchagua kulipa sehemu ya mapato yaliyopatikana. Kila mstari unaonyeshwa ili mwanachama na kikundi wakubaliane."] },
  { id: "restructure", en: ["Restructuring a loan", "If a borrower cannot keep up, the group can agree to stretch the loan over more months or pause repayments. A longer loan usually costs more interest, and the agreement is recorded."], sw: ["Kupanga upya mkopo", "Mkopaji akishindwa kumudu, kikundi kinaweza kukubaliana kurefusha mkopo kwa miezi zaidi au kusitisha malipo. Mkopo mrefu kwa kawaida hugharimu riba zaidi, na makubaliano hurekodiwa."] },
  { id: "decision", en: ["Decisions", "Write down each decision with who will do it and by when. At the next meeting, check what was done. A decision nobody follows up is just a conversation."], sw: ["Maamuzi", "Andika kila uamuzi, nani atautekeleza na lini. Kwenye mkutano ujao, kagua kilichofanyika. Uamuzi usiofuatiliwa ni mazungumzo tu."] },
  { id: "score", en: ["The track record score", "The track record score shows how reliably the group has paid, repaid and kept records. It is worked out from the group's own records. It is not a credit rating."], sw: ["Alama ya rekodi ya kikundi", "Alama ya rekodi inaonyesha jinsi kikundi kilivyolipa, kurejesha na kutunza rekodi kwa uaminifu. Hukokotolewa kutoka rekodi za kikundi chenyewe. Si alama rasmi ya mikopo."] },
];
let learnLang = localStorage.getItem("chamaLedger.learnLang") === "sw" ? "sw" : "en";
const SW_NOTE = "Maandishi ya Kiswahili ni rasimu ya awali. Yapitiwe na msemaji fasaha kabla ya kutegemewa.";

function infoBtn(id) {
  const b = el("button", "?", "info"); b.type = "button"; b.title = "What does this mean?"; b.setAttribute("aria-label", "What does this mean?");
  b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); openLearn(id); }; return b;
}
function learnCard(entry, lang) {
  const c = el("div", undefined, "learncard"); c.append(el("h3", entry[lang][0]), el("p", entry[lang][1])); return c;
}
function openLearn(id) {
  const entry = LEARN.find((x) => x.id === id), dlg = el("dialog"), body = el("div"), tog = el("div", undefined, "seg");
  if (!entry) return;
  const draw = () => { body.replaceChildren(learnCard(entry, learnLang)); if (learnLang === "sw") body.append(el("p", SW_NOTE, "hint")); [...tog.children].forEach((b) => b.classList.toggle("on", b.dataset.l === learnLang)); };
  [["en", "English"], ["sw", "Kiswahili"]].forEach(([l, t]) => { const b = el("button", t); b.type = "button"; b.dataset.l = l; b.onclick = () => { learnLang = l; localStorage.setItem("chamaLedger.learnLang", l); draw(); }; tog.append(b); });
  const more = el("button", "More in the Money school", "ghost"), close = el("button", "Close", "ghost"), row = el("div", undefined, "row");
  more.type = close.type = "button"; more.onclick = () => { dlg.close(); location.hash = "learn"; }; close.onclick = () => dlg.close(); dlg.addEventListener("close", () => dlg.remove());
  row.append(more, close); dlg.append(tog, body, row); document.body.append(dlg); draw(); dlg.showModal();
}
function renderLearn() {
  const q = ($("lrSearch").value || "").trim().toLowerCase(), list = LEARN.filter((x) => !q || (x.en.join(" ") + " " + x.sw.join(" ")).toLowerCase().includes(q));
  [...$("lrLang").children].forEach((b) => b.classList.toggle("on", b.dataset.l === learnLang));
  $("lrList").replaceChildren(...(list.length ? list.map((x) => learnCard(x, learnLang)) : [el("p", "Nothing matches that.", "empty")]));
  $("lrNote").textContent = learnLang === "sw" ? SW_NOTE : "";
}
// Puts a small "?" beside the labels that most often cause a question.
function attachInfo() {
  [["lType", "interest"], ["yeMethod", "shareout"], ["setQuorum", "quorum"], ["setReserve", "reserve"], ["setGuarantors", "guarantor"], ["setMgrMode", "mgr"], ["setFineType", "fines"], ["cpInput", "checkpoint"], ["rcBank", "reconcile"], ["dcText", "decision"], ["hoRole", "decision"]].forEach(([elId, learnId]) => {
    const lab = $(elId) && $(elId).closest("label"); if (lab && !lab.querySelector(".info")) lab.append(infoBtn(learnId));
  });
  const t = $("view-documents") && $("view-documents").querySelector("#trBox"); if (t) { const h = t.parentElement.querySelector("h2"); if (h && !h.querySelector(".info")) h.append(infoBtn("score")); }
}
function initLearn() {
  $("lrSearch").oninput = renderLearn;
  $("lrLang").onclick = (e) => { const b = e.target.closest("button[data-l]"); if (!b) return; learnLang = b.dataset.l; localStorage.setItem("chamaLedger.learnLang", learnLang); renderLearn(); };
}
