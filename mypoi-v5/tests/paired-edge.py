"""Run with Python Playwright and MYPOI_EDGE pointing at desktop Edge."""
import json
import os
import tempfile
from pathlib import Path
from shutil import copyfile

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
manifest = json.loads((ROOT / "engine-latest.json").read_text())
assets = {name: (ROOT / name).read_text() for name in manifest["hashes"]}
# Replay the existing fictional clipboard fixture locally.
raw = json.loads((ROOT / "tests/baseline-clipboard.json").read_text())["copied"][0].splitlines()[29]
raw = raw.replace("/F/", "/M/").replace("/TESTER/ALICE+::1", "/OTHER/BOB+::2")
mock = """
const manifest = MANIFEST, assets = ASSETS;
window.fetch = async url => {
  const root = 'https://raw.githubusercontent.com/x994910/pnr-lookups/';
  if (url === root+'mypoi-v5/mypoi-v5/engine-latest.json') return new Response(JSON.stringify(manifest));
  const prefix = root+manifest.commit+'/mypoi-v5/';
  if (url.startsWith(prefix) && Object.hasOwn(assets,url.slice(prefix.length))) return new Response(assets[url.slice(prefix.length)]);
  if (url.includes('/api/ports')) return new Response('[]');
  throw Error('Unrecognised mock URL');
};
""".replace("MANIFEST", json.dumps(manifest)).replace("ASSETS", json.dumps(assets))


def run(browser, directory, embedded):
    context = browser.new_context()
    context.add_init_script(mock)
    context.route("http://**/*", lambda route: route.abort())
    context.route("https://**/*", lambda route: route.abort())
    page = context.new_page()
    page.goto((directory / ("launcher.html" if embedded else "RI.html")).as_uri())
    ri = page.frame_locator("iframe") if embedded else page
    ri.locator("#raw").fill(raw)
    ri.locator("#analyse").click()
    ri.locator("#passenger").select_option(index=1)
    checks = ri.locator('input[type="checkbox"]')
    auto = ri.locator("[data-prefilled] input").first
    expect(auto).to_be_checked()
    auto.uncheck()
    bag = ri.locator('input[value="45"]')
    bag.check()
    expect(ri.locator('input[value="6"]')).to_be_disabled()
    with page.expect_popup() as opening:
        ri.locator("#proceed").click()
    poi = opening.value
    expect(poi.locator("#pairStatus")).to_have_text("Paired with RI.")
    expect(poi.locator("#raw")).to_have_value(raw)
    expect(poi.locator("#passengerList input").nth(1)).to_be_checked()
    expect(poi.locator("#offshoreCount")).to_have_text(ri.locator("#count").inner_text())
    def snapshot(inputs):
        return inputs.evaluate_all("""xs=>Object.fromEntries(xs.map(x=>[x.value,[x.checked,x.disabled,x.parentElement.hasAttribute('data-prefilled')]]))""")
    assert snapshot(checks) == snapshot(poi.locator("#offshoreChecklist input"))
    poi.locator('#offshoreChecklist input[value="45"]').uncheck()
    expect(bag).not_to_be_checked()
    expect(ri.locator('input[value="6"]')).to_be_enabled()
    ri.locator('input[value="6"]').check()
    expect(poi.locator('#offshoreChecklist input[value="6"]')).to_be_checked()
    poi.locator("#passengerList input").first.click()
    expect(ri.locator("#popupNotice")).to_contain_text("Pairing ended")
    expect(poi.locator('#offshoreChecklist input[value="6"]')).not_to_be_checked()
    with page.expect_popup() as reopening:
        ri.locator("#proceed").click()
    peer = reopening.value
    expect(peer.locator("#pairStatus")).to_have_text("Paired with RI.")
    ri.locator("#raw").fill("fictional replacement")
    expect(peer.locator("#pairStatus")).to_contain_text("Pairing ended")
    ri.locator("#raw").fill(raw)
    ri.locator("#analyse").click()
    expect(ri.locator("#passenger")).to_be_visible()
    with page.expect_popup() as reopening:
        ri.locator("#proceed").click()
    peer = reopening.value
    expect(peer.locator("#pairStatus")).to_have_text("Paired with RI.")
    peer.close()
    expect(ri.locator("#popupNotice")).to_contain_text("closed")
    ri.locator("#proceed").evaluate("el => el.ownerDocument.defaultView.open = () => null")
    ri.locator("#proceed").click()
    expect(ri.locator("#popupNotice")).to_contain_text("blocked")
    context.close()


with tempfile.TemporaryDirectory() as scratch, sync_playwright() as driver:
    directory = Path(scratch)
    for name in ["RI.html", "MyPOI.html"]:
        copyfile(ROOT / name, directory / name)
    (directory / "launcher.html").write_text('<iframe src="RI.html" width="460" height="800"></iframe>')
    browser = driver.chromium.launch(executable_path=os.environ["MYPOI_EDGE"])
    for embedded in [False, True]:
        run(browser, directory, embedded)
        print("Passed", "file launcher" if embedded else "standalone file")
    browser.close()
