# The steps of the browser walk. Started by films-browser.mjs; every film, name and picture is made up.
import sys
from playwright.sync_api import sync_playwright

base, shots = sys.argv[1], sys.argv[2]
fails, problems, outside = [], [], []


def ask(what):
    print("?" + what, flush=True)
    return sys.stdin.readline().strip()


def ok(name, good):
    print(("ok   " if good else "FAIL ") + name, flush=True)
    if not good:
        fails.append(name)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"])
    page = browser.new_context(viewport={"width": 800, "height": 1280}).new_page()
    page.on("pageerror", lambda e: problems.append(str(e)))
    page.on("console", lambda m: problems.append(m.text) if "Content Security Policy" in m.text else None)
    page.on("request", lambda r: outside.append(r.url) if not r.url.startswith((base, "data:", "blob:")) else None)
    shot = lambda n, full=False: page.screenshot(path=f"{shots}/{n}.png", full_page=full)

    page.goto(base + "/parent/index.html"); page.fill("#pin", "4826"); page.click("#gate button"); page.fill("#pin", "4826"); page.click("#gate button")
    page.wait_for_selector("#limits:not([hidden])"); page.click("#limits > button:not([type])")
    page.fill("#films input", ask("code")); page.click("text=Connect movies"); page.wait_for_selector("text=Waiting for you")
    ok("adult titles are not on the tablet even for a grown-up", "Grown-Ups Only" not in page.content())
    page.goto(base + "/index.html"); page.wait_for_timeout(800); ok("nothing approved, no door on the home screen", page.locator("a[data-app=films]").count() == 0 and page.evaluate("window.moviesReady()") is False)
    page.goto(base + "/films/index.html"); page.wait_for_timeout(500); ok("nothing approved, nothing shown", page.is_visible("text=No films yet"))

    page.goto(base + "/parent/index.html"); page.fill("#pin", "4826"); page.click("#gate button"); page.wait_for_selector("#films .yes"); page.wait_for_timeout(600); shot("1-approve")
    page.click("#films summary:has-text('be shown')"); ok("a copy-locked film says why", page.is_visible("text=copy-locked by its maker"))
    page.locator("#films article", has_text="The Moon Bakery").locator(".yes").click(); page.wait_for_selector("text=She can watch (1)"); ok("a yes on the tablet counts", True)
    ask("yes")

    page.goto(base + "/index.html"); page.wait_for_timeout(1500); shot("2-home"); ok("a door once something is approved", page.is_visible("a[data-app=films] img"))
    page.goto(base + "/films/index.html"); page.wait_for_selector("text=Up the Very Tall Tree"); page.wait_for_timeout(1500); shot("3-lobby")
    page.click(".wall >> text=The Moon Bakery"); page.wait_for_timeout(400); shot("4-film")
    page.click("text=Check it out"); page.wait_for_selector("text=Plays anywhere"); ok("checked out", True); page.wait_for_timeout(300); shot("5-checked-out")
    page.click(".faces.all >> text=Juno Applewick"); page.wait_for_timeout(400); shot("6-star")
    page.click(".wall >> text=Snow Day for Dragons"); page.click("#back"); ok("back to the star", page.is_visible("text=In 3 films here")); page.click("#back"); ok("back to the film", page.is_visible("text=as Grandpa Crumb"))

    # Real playing: picture moves, place is kept, pausing shows who is in it.
    page.click("text=▶ Watch"); page.wait_for_function("document.querySelector('video').currentTime > 1.6"); shot("7-playing")
    page.evaluate("document.querySelector('video').pause()"); page.wait_for_timeout(300); shot("8-paused"); at = page.evaluate("document.querySelector('video').currentTime")
    ok("pausing shows the cast", page.is_visible("text=Who’s that?")); page.click("#player [aria-label='Stop watching']"); page.wait_for_timeout(300)
    page.reload(); page.wait_for_selector("text=Keep watching"); page.click("text=Keep watching"); page.wait_for_function("document.querySelector('video').currentTime >= %f - 0.2" % at); ok("the place is kept", True)
    page.evaluate("document.querySelector('video').currentTime = 5"); page.wait_for_selector("text=The End"); page.wait_for_timeout(200); shot("9-end")

    # A quiz, then a film taken away in the middle of it.
    page.click("#player >> text=Quiz me on it"); page.wait_for_selector(".pick"); page.wait_for_timeout(500); shot("10-quiz"); page.click(".pick"); page.wait_for_selector("text=How we know"); page.wait_for_timeout(500); shot("11-answer")
    page.click("text=Next"); page.wait_for_selector(".pick"); page.evaluate("window.__t = 0; new MutationObserver(() => { if (!window.__t && !document.querySelector('.pick')) window.__t = Date.now(); }).observe(document.getElementById('main'), {childList: true})")
    then = page.evaluate("Date.now()"); ask("no moon-bakery"); page.wait_for_selector(".pick", state="detached"); took = page.evaluate("window.__t") - then
    ok(f"the question ends at once ({took} ms)", took < 2500); ok("its checked-out copy is gone too", ask("shelf") == "0")

    # The time limit, over a playing film.
    page.click("text=Done"); page.wait_for_timeout(300)
    page.evaluate("sessionStorage.removeItem('films.trail')"); page.goto(base + "/films/index.html"); page.click(".wall >> text=Robot Picnic"); page.click("text=▶ Watch"); page.wait_for_function("document.querySelector('video').currentTime > .5")
    page.evaluate("localStorage.setItem('parent.settings', JSON.stringify({ minutes: 1 })); const u = JSON.parse(localStorage.getItem('parent.used')); u.seconds = 60; localStorage.setItem('parent.used', JSON.stringify(u))")
    page.wait_for_selector("#parent-cover"); page.wait_for_timeout(200)
    ok("the limit cover sits over the film, and it is stopped", page.evaluate("document.querySelector('video').paused && !!document.elementFromPoint(400, 640).closest('#parent-cover')")); shot("12-limit")
    page.evaluate("localStorage.setItem('parent.settings', JSON.stringify({ minutes: 0 }))"); page.wait_for_selector("#parent-cover", state="detached")

    # No wifi: what is checked out still plays; the rest waits.
    page.click("#player [aria-label='Stop watching']"); page.click("text=Check it out"); page.wait_for_selector("text=Plays anywhere"); ask("down"); page.click("#back"); page.wait_for_selector("text=only checked-out films play", timeout=15000); page.wait_for_timeout(300); shot("13-no-wifi")
    page.click(".tickets >> text=▶ Watch"); page.wait_for_function("document.querySelector('video').currentTime > .5"); ok("a checked-out film plays with the server off", True); page.click("#player [aria-label='Stop watching']")
    page.click(".tickets >> text=Return it"); page.wait_for_timeout(300); ok("returned, space is free", ask("shelf") == "0"); ask("up")

    small = """() => [...document.querySelectorAll('#top button,#top a,main button,#player button')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.width < 47.5 || r.height < 47.5 || (r.right > innerWidth + 1 && !b.closest('.faces')) || r.left < -1); }).map(b => b.textContent.slice(0, 30) + b.getBoundingClientRect().width + 'x' + b.getBoundingClientRect().height)"""
    page.wait_for_selector("text=Now showing", timeout=20000)
    for w, h in [(800, 1280), (1280, 800), (412, 860)]:
        page.set_viewport_size({"width": w, "height": h})
        for name, step in [("lobby", None), ("film", ".wall >> text=Up the Very Tall Tree"), ("star", ".faces.all >> text=Baxter"), ("quiz", "text=Quiz me on Baxter")]:
            if step: page.click(step)
            page.wait_for_timeout(350); bad = page.evaluate(small)
            ok(f"{name} fits {w}x{h}: {bad[:3]}", not bad and page.evaluate("document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('main .pic,main .head')].every(p => p.getBoundingClientRect().width > 70 && p.getBoundingClientRect().height > 70)") and page.evaluate("[...document.querySelectorAll('.wall')].every(w => { const t = [...w.querySelectorAll('.pic')].map(p => Math.round(p.getBoundingClientRect().top)), n = getComputedStyle(w).gridTemplateColumns.split(' ').length; return t.every((y, i) => Math.abs(y - t[i - i % n]) < 2); })"))
            if w != 800: shot(f"{name}-{w}")
        for _ in range(3): page.click("#back")
        page.click(".wall >> text=Up the Very Tall Tree"); page.click("text=▶"); page.wait_for_timeout(300); page.evaluate("document.querySelector('video').pause()"); page.wait_for_timeout(200); bad = page.evaluate(small); ok(f"player fits {w}x{h}: {bad[:3]}", not bad)
        if w != 800: shot(f"player-{w}")
        page.click("#player [aria-label='Stop watching']"); page.click("#back")
    ok("no page errors: " + "; ".join(sorted(set(problems)))[:500], not problems); ok("nothing asked for outside this computer: " + str(outside[:3]), not outside)
    browser.close()
sys.exit(1 if fails else 0)
