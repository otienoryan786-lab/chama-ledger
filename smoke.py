"""Browser smoke test: loads the real app and exercises the main features.
Run it with:  python3 tests/smoke.py   (needs Python and:  pip install playwright && playwright install chromium)
It starts its own local web server. It is not part of `npm test` because it needs a browser."""
import pathlib
import re
import subprocess
import sys
import time

from playwright.sync_api import sync_playwright  # type: ignore

ROOT = pathlib.Path(__file__).resolve().parent.parent
PORT = 8791; BASE = f"http://localhost:{PORT}/"
srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
errs, fails, passed = [], [], 0
def check(name, cond, detail=""):
    global passed
    if cond: passed += 1; print("ok   -", name)
    else: fails.append(name); print("FAIL -", name, detail)
OPEN = "document.querySelectorAll('details.fold').forEach(d => d.open = true)"
num = lambda s: int(re.sub(r"[^\d-]", "", s) or 0)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 1280, "height": 1000}, permissions=["clipboard-read", "clipboard-write"]); pg = ctx.new_page()
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append("console: " + m.text[:150]) if m.type == "error" and "Failed to load" not in m.text and "ERR_" not in m.text else None)
        pg.on("dialog", lambda d: d.accept())
        pg.goto(BASE + "app.html?mode=demo"); pg.wait_for_timeout(1500)

        views = pg.eval_on_selector_all("#nav button", "bs => bs.map(b => [b.dataset.view, b.innerText.trim()])")
        check("every page opens and shows its title", all((pg.click(f"[data-view={v}]") or pg.wait_for_timeout(120) or True) and pg.inner_text("#pageTitle").strip() != "" for v, _ in views), views)
        check("there are 15 or more pages", len(views) >= 15, len(views))

        pg.click("[data-view=overview]"); pg.wait_for_timeout(600)
        check("overview shows 8 figures, the circle and group health", pg.locator("#stats .stat").count() == 8 and pg.locator("#ring .cdot").count() == 8 and pg.locator("#healthBox .bar").count() >= 4)

        # money: payment, receipt, audit, delete and undo
        n0 = pg.evaluate("auditStore.log.length"); pg.click("[data-view=payments]"); pg.fill("#pAmount", "1500"); pg.select_option("#pMethod", "cash"); pg.click("#payForm button:has-text('Save payment')"); pg.wait_for_timeout(1700)
        check("a payment is logged in the audit trail", pg.evaluate("auditStore.log.length") > n0)
        check("a receipt can be sent right after saving", pg.locator("#toasts a.toastbtn, #toasts button.toastbtn").count() >= 1)
        c0 = pg.evaluate("state.payments.length"); pg.locator("#history tr").first.locator("button:has-text('Delete')").click(); pg.wait_for_timeout(300); pg.click("#toasts .toastbtn:has-text('Undo')"); pg.wait_for_timeout(300)
        check("deleting a payment can be undone", pg.evaluate("state.payments.length") == c0)

        # expenses: approval needs a second official
        pg.click("[data-view=expenses]"); row = pg.locator("#exRows tr", has_text="Legal fees"); row.locator("select").select_option(label="Otieno Odhiambo"); row.locator("button:has-text('Approve')").click(); pg.wait_for_timeout(300)
        check("a second official approves the pending expense", "Approved" in pg.locator("#exRows tr", has_text="Legal fees").inner_text())

        # meetings: closing posts fines
        pg.click("[data-view=meetings]"); pg.locator("#mtRows tr", has_text="Planned").click(); pg.click("#mtDetail button:has-text('Mark everyone present')"); pg.locator("#mtDetail tbody tr").nth(1).locator("button:has-text('Absent')").click(); k0 = pg.evaluate("state.charges.length"); pg.click("#mtDetail button:has-text('Close meeting')"); pg.wait_for_timeout(500)
        check("closing a meeting posts an attendance fine", pg.evaluate("state.charges.length") == k0 + 1)

        # year-end, calculators, reconcile
        pg.click("[data-view=yearend]"); pg.wait_for_timeout(400)
        shares = sum(num(t) for t in pg.eval_on_selector_all("#yeRows tr", "ts => ts.map(t => t.children[3].innerText)")); income = num(pg.eval_on_selector_all("#yeStats .stat", "es => es.map(e => e.innerText)")[-3].split("\n")[0])
        check("year-end shares add up exactly to the income", shares == income, (shares, income))
        pg.click("[data-view=calc]"); pg.wait_for_timeout(300); check("loan calculator: KES 20,000 at 2% flat for 6 months is KES 3,733 a month", "3,733" in pg.inner_text("#calcBox"))
        pg.click("[data-view=reconcile]"); exp = pg.evaluate("Engine.reconcileCash(state, today(), 0).expected"); pg.fill("#rcBank", str(exp)); pg.wait_for_timeout(250)
        check("reconcile: counting exactly what the books say matches", "Matches" in pg.inner_text("#rcAdvice"))

        # audit: checkpoint and tampering
        pg.click("[data-view=audit]"); pg.click("#cpMake"); pg.wait_for_timeout(300); code = pg.evaluate("auditStore.checkpoints[auditStore.checkpoints.length-1].code")
        pg.fill("#cpInput", code); pg.click("#cpCheck"); check("the audit checkpoint verifies", "Matches" in pg.inner_text("#cpResult"))
        pg.close()
        t = ctx.new_page(); t.goto(BASE + "statement.html"); t.evaluate("() => { const a = JSON.parse(localStorage.getItem('chamaLedger.audit.demo')); a.log[2].text = 'edited'; localStorage.setItem('chamaLedger.audit.demo', JSON.stringify(a)); }"); t.close()
        pg = ctx.new_page(); pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("dialog", lambda d: d.accept()); pg.goto(BASE + "app.html?mode=demo"); pg.wait_for_timeout(1500)
        check("changing an audit entry is detected", pg.evaluate("Audit.verify(auditStore.log).ok") is False)
        pg.click("[data-view=audit]"); pg.click("#auReset"); pg.wait_for_timeout(300)

        # documents
        pg.click("[data-view=documents]"); pg.wait_for_timeout(400); pg.evaluate("window.print = () => {}")
        check("the constitution is drafted from the group's rules", pg.locator("#coBox .cosec").count() == 13)
        pg.click("#coPrint"); check("the constitution prints with a signature table", pg.locator("#printArea table").count() >= 1)
        check("the financial statements balance", "Balanced" in pg.inner_text("#fsOut"))

        # modes keep data apart
        pg.click("#modeMine"); pg.wait_for_timeout(300); pg.click("[data-view=members]"); pg.evaluate(OPEN); pg.fill("#mName", "Real Person"); pg.fill("#mPhone", "254700111222"); pg.click("#memberForm button:has-text('Add member')"); pg.wait_for_timeout(300)
        pg.click("#modeDemo"); pg.wait_for_timeout(300)
        check("my chama and the demo are kept apart", pg.evaluate("state.members.some(m => m.name === 'Real Person')") is False and pg.evaluate("JSON.parse(localStorage.getItem('chamaLedger.v1')).members.length") == 1)

        # money rules with a payment holiday
        pg.click("[data-view=members]"); a0 = pg.evaluate("arrears(state.members[2].id)")
        pg.evaluate("state.flex.push({id:'f1', memberId: state.members[2].id, type:'holiday', from: addMonths(thisMonth(), -2), to: thisMonth(), amount: 0, approvedBy: [], note:'', on: today()}); render();")
        check("a payment holiday removes those months from what is owed", pg.evaluate("arrears(state.members[2].id)") < a0)

        # phone
        m = b.new_context(viewport={"width": 390, "height": 844}).new_page(); m.on("pageerror", lambda e: errs.append("m:" + str(e))); m.goto(BASE + "app.html?mode=demo"); m.wait_for_timeout(1500)
        check("phone: tab bar shown, sidebar hidden, nothing scrolls sideways", m.is_visible("#tabbar") and not m.is_visible(".side") and m.evaluate("document.documentElement.scrollWidth") <= 390)
        m.click("#tabbar [data-tab=more]"); m.wait_for_timeout(250); check("phone: the sheet lists every page", m.locator("#moreSheet .sheetgrid button").count() == len(views))

        # offline
        o = ctx.new_page(); o.goto(BASE + "app.html?mode=demo"); o.wait_for_timeout(2200); ctx.set_offline(True); o.goto(BASE + "app.html?mode=demo"); o.wait_for_timeout(900)
        check("the app opens with no internet", o.locator("#stats .stat").count() > 0); ctx.set_offline(False)
        # the same app opened straight from a file, as the first test used to
        f = ctx.new_page(); f.on("pageerror", lambda e: errs.append("file:" + str(e))); f.goto(f"file://{ROOT}/app.html?mode=demo"); f.wait_for_timeout(1200)
        check("the app also opens straight from the files", f.locator("#stats .stat").count() > 0)
        b.close()
finally:
    srv.terminate()
check("no errors appeared in the browser console", not errs, errs[:3])
print(f"\n{passed} checks passed, {len(fails)} failed" + (": " + ", ".join(fails) if fails else ""))
sys.exit(1 if fails else 0)
