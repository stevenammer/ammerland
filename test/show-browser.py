# My Channel in the ordinary build, walked in a real browser. Run by hand:
#   node scripts/build-www.mjs, then PYTHON test/show-browser.py www /some/folder/shots   (serves on 127.0.0.1 only)
import functools, http.server, sys, threading
from playwright.sync_api import sync_playwright

www, shots = sys.argv[1], sys.argv[2]
fails, problems, outside = [], [], []


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


site = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=www))
threading.Thread(target=site.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{site.server_address[1]}"


def ok(name, good):
    print(("ok   " if good else "FAIL ") + name, flush=True)
    if not good:
        fails.append(name)


def walk(page):
    def sizes(name):
        for w, h in ((1280, 800), (412, 860), (800, 1280)):
            page.set_viewport_size({"width": w, "height": h}); page.wait_for_timeout(250)
            wide = page.evaluate("document.documentElement.scrollWidth - innerWidth")
            small = page.evaluate("[...document.querySelectorAll('button,a[href],input')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.height && (b.height < 47.5 || b.width < 47.5); }).map(e => (e.id || e.textContent).slice(0, 30))")
            ok(f"{name} at {w}: nothing cut off, nothing too small {small[:3]}", wide <= 0 and not small); page.screenshot(path=f"{shots}/{name}-{w}.png")

    page.goto(base + "/parent/index.html"); page.evaluate("localStorage.setItem('parent.pin', 'h')")
    page.goto(base + "/my-channel/index.html"); page.wait_for_timeout(300); sizes("s1-empty")
    page.goto(base + "/coloring/index.html"); page.click("text=Add to my show"); ok("an empty page is not kept", page.is_visible("text=Draw something first!")); page.click(".show-box >> text=OK")
    box = page.locator("#c").bounding_box(); page.mouse.move(box["x"] + 100, box["y"] + 100); page.mouse.down(); page.mouse.move(box["x"] + 300, box["y"] + 320, steps=12); page.mouse.move(box["x"] + 420, box["y"] + 120, steps=12); page.mouse.up()
    page.screenshot(path=shots + "/s2-pad.png"); page.click("text=Add to my show"); page.wait_for_selector("text=Saved on this tablet for your shows!"); page.click(".show-box >> text=Stay here")
    page.goto(base + "/coloring/pages.html"); page.wait_for_timeout(800); ok("the ready-made pages have it too", page.locator(".show-go").count() == 1)
    page.goto(base + "/dress-to-impress/index.html"); page.wait_for_timeout(5000); page.evaluate("document.getElementById('showClip').click()"); page.wait_for_selector(".show-box img", timeout=40000); page.screenshot(path=shots + "/s3-look.png"); page.click("text=Go to my shows")
    page.wait_for_url("**/my-channel/index.html")
    page.evaluate("""() => { const S = window.BookStore, b = S.fresh('choose'); b.title = 'The Brave Snail'; b.pages[0].text = 'A snail found a door.'; b.pages[0].pic = { lib: 'place-forest' }; b.pages[1].text = 'It was a party!'; b.pages[1].pic = { lib: 'who-unicorn' }; b.pages[2].text = 'He had soup.'; S.save(localStorage, b); }""")
    page.reload(); page.click("#fresh"); ok("drawing, look and book are all there to use", page.locator(".thing").count() == 3)
    page.fill("#title", "Snail night"); page.click("[aria-label='Add this drawing']"); page.click("[aria-label='Add this look']"); page.click("[aria-label='Add the book The Brave Snail']")
    page.fill("[aria-label='Words for scene 1']", "Hello from me"); page.click("[aria-label='Move scene 2 earlier']"); page.click(".pickfront >> nth=1")
    ok("it says where it is saved", page.inner_text("#kept") == "💾 Saved on this tablet. It has not been sent to anyone."); page.wait_for_timeout(300); sizes("s4-desk"); page.screenshot(path=shots + "/s4-desk.png", full_page=True)
    page.reload(); page.wait_for_timeout(600); ok("it is on the shelf after closing", page.is_visible("text=Snail night")); sizes("s5-shelf")
    page.click("text=Change it"); ok("order, words and front picture were kept", page.input_value("[aria-label='Words for scene 2']") == "Hello from me" and page.get_attribute(".pickfront >> nth=1", "aria-pressed") == "true"); page.click("#done")
    page.click("[aria-label='Play Snail night']"); page.wait_for_function("document.querySelector('#words').textContent === 'Snail night'"); page.wait_for_timeout(700); page.screenshot(path=shots + "/s6-play.png"); front = page.evaluate("document.querySelector('#frame img').src.length")
    ok("it opens on her front picture", front > 1000); seen = []
    for _ in range(8):
        if page.is_disabled("#next"):
            break
        page.click("#next"); page.wait_for_timeout(150); seen.append(page.inner_text("#words"))
    ok(f"every scene plays, then The End {seen}", "Hello from me" in seen and "It was a party!" in seen and seen[-1] == "The End")
    page.click("#shut"); page.click("[aria-label='Play Snail night']"); page.wait_for_function("document.querySelector('#words').textContent === 'Snail night'"); page.wait_for_function("document.querySelector('#words').textContent !== 'Snail night'", timeout=15000); ok("it goes on by itself", True); page.wait_for_timeout(600); sizes("s7-play")
    page.evaluate("document.documentElement.setAttribute('data-paused', '')"); page.wait_for_timeout(500); ok("Back's question pauses it", page.get_attribute("#hold", "aria-label") == "Play"); page.evaluate("document.documentElement.removeAttribute('data-paused')"); page.click("#hold")
    page.evaluate("localStorage.setItem('parent.settings', JSON.stringify({ minutes: 1 })); localStorage.setItem('parent.used', JSON.stringify({ day: window.parentLogic.dayKey(new Date()), seconds: 9999, at: Date.now() }))"); page.wait_for_selector("#parent-cover"); page.wait_for_timeout(500)
    ok("the time-limit cover stops it", page.get_attribute("#hold", "aria-label") == "Play" and page.evaluate("document.elementFromPoint(400, 600).closest('#parent-cover') !== null"))


with sync_playwright() as play:
    browser = play.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
    page = None
    try:
        page = browser.new_context(viewport={"width": 800, "height": 1280}).new_page()
        page.on("pageerror", lambda e: problems.append(str(e))); page.on("request", lambda r: outside.append(r.url) if not r.url.startswith((base, "data:", "blob:")) else None)
        walk(page)
    except Exception as e:
        ok("the walk got to the end: " + str(e)[:700], False)
        if page:
            page.screenshot(path=shots + "/s-stuck.png")
    finally:
        browser.close()
ok(f"no errors {problems[:3]}", not problems); ok(f"no request left this computer {outside[:3]}", not outside)
print(f"{len(fails)} failed" if fails else "all good", flush=True)
sys.exit(1 if fails else 0)
