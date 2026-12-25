# The steps of the browser walk. Started by channel-browser.mjs; every name, picture and sound is made up,
# and the camera and microphone are the browser's own pretend ones.
import sys
from playwright.sync_api import sync_playwright

base, shots = sys.argv[1], sys.argv[2]
fails, problems = [], []
page = gran = None
origin = ""


def ask(what):
    print("?" + what, flush=True)
    return sys.stdin.readline().strip()


def ok(name, good):
    print(("ok   " if good else "FAIL ") + name, flush=True)
    if not good:
        fails.append(name)


def walk(p):
    global page, gran, origin
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"])
    tablet = browser.new_context(viewport={"width": 800, "height": 1280}, permissions=["camera", "microphone"])
    # Counts every time a page asks for the camera, and every track that is still running.
    tablet.add_init_script("""if (navigator.mediaDevices) { const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); window.__asked = 0; window.__tracks = [];
      navigator.mediaDevices.getUserMedia = async (w) => { window.__asked++; const s = await real(w); window.__tracks.push(...s.getTracks()); return s; }; }""")
    page = tablet.new_page()
    outside = []

    def watch(one):
        one.on("pageerror", lambda e: problems.append(str(e)))
        one.on("console", lambda m: problems.append(m.text) if "Content Security Policy" in m.text else None)
        one.on("request", lambda r: outside.append(r.url) if not r.url.startswith((base, origin, "data:", "blob:")) else None)

    origin = ask("origin")
    watch(page)

    def fits(one, name):
        wide = one.evaluate("document.documentElement.scrollWidth - innerWidth")
        small = one.evaluate("""[...document.querySelectorAll('button,a[href],input:not([type=checkbox])')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.height && (b.height < 47.5 || b.width < 47.5); }).map(e => (e.id || e.textContent).slice(0, 30))""")
        ok(f"{name}: nothing cut off, nothing too small to tap {small[:4]}", wide <= 0 and not small)

    def shot(name):
        page.screenshot(path=f"{shots}/{name}.png", full_page=True)

    def sizes(name):
        for w, h in ((1280, 800), (412, 860), (800, 1280)):
            page.set_viewport_size({"width": w, "height": h}); page.wait_for_timeout(250)
            fits(page, f"{name} at {w}"); page.screenshot(path=f"{shots}/{name}-{w}.png")

    def pin():
        page.goto(base + "/parent/index.html"); page.fill("#pin", "4826"); page.click("#gate button")

    def record(seconds, how="video"):
        page.goto(base + "/channel/record.html")
        if how == "voice":
            page.click("text=Just my voice")
        page.click("#go"); page.wait_for_selector("#lamp:not([hidden])", timeout=15000); page.wait_for_timeout(int(seconds * 1000))

    # ---------- a grown-up connects the tablet and invites Gran ----------
    pin(); page.fill("#pin", "4826"); page.click("#gate button")
    page.wait_for_selector("#limits:not([hidden])"); page.click("#limits > button:not([type])")
    page.fill("#channel input[aria-label='Connection code']", ask("code")); page.click("#channel >> text='Connect'"); page.wait_for_selector("text=Connected.")
    page.fill("#channel input[aria-label='Name of the person to invite']", "Gran"); page.click("text=Invite someone"); page.wait_for_selector("#channel .code .big")
    code = page.inner_text("#channel .code .big"); shot("1-grownup"); fits(page, "Grown-ups page")
    ok("the grown-up gets a code to pass on", len(code) == 14)

    phone = browser.new_context(viewport={"width": 390, "height": 844}); gran = phone.new_page(); watch(gran)
    gran.goto(origin + "/"); gran.wait_for_selector("#join:not([hidden])"); gran.screenshot(path=shots + "/2-invite.png")
    gran.fill("#code", code.lower()); gran.click("#join"); gran.wait_for_selector("#inside:not([hidden])"); ok("Gran types the code and is in", gran.is_visible("text=Nothing posted yet"))
    late = browser.new_context().new_page(); late.goto(f"{origin}/#join={code.replace('-', '')}"); late.click("#join"); late.wait_for_selector("text=That code did not work"); ok("the code is spent, and leaves the address bar", "#" not in late.url)

    # ---------- she posts a drawing: no grown-up in between ----------
    page.goto(base + "/coloring/index.html")
    page.click("text=Put it on my channel"); ok("an empty page is not offered", page.is_visible("text=Draw something first!")); page.click(".ch-box >> text=OK")
    box = page.locator("#c").bounding_box()
    page.mouse.move(box["x"] + 100, box["y"] + 100); page.mouse.down(); page.mouse.move(box["x"] + 300, box["y"] + 320, steps=12); page.mouse.move(box["x"] + 420, box["y"] + 120, steps=12); page.mouse.up()
    page.click("text=Put it on my channel"); page.fill(".ch-box input", "see cats.com"); page.click(".ch-box button:has-text('Post it')")
    ok("a web address is caught before it goes", page.is_visible("text=There's a web address in it"))
    page.fill(".ch-box input", "My zigzag"); page.screenshot(path=shots + "/3-post.png"); ok("who will see it is said first", page.is_visible(".ch-who"))
    page.click(".ch-box button:has-text('Post it')"); page.wait_for_selector("text=Posted!")
    gran.wait_for_selector("text=My zigzag", timeout=15000); ok("it reaches Gran by itself, without a yes from anyone", True)

    # ---------- an episode ----------
    page.goto(base + "/channel/index.html"); page.wait_for_selector("text=My zigzag"); ok("the channel page never asks for the camera", page.evaluate("window.__asked") == 0)
    page.goto(base + "/channel/record.html"); page.wait_for_timeout(600); ok("nor does the Record screen, before she taps", page.evaluate("window.__asked") == 0); sizes("4-record")
    record(2.5); page.screenshot(path=shots + "/5-recording.png"); ok("asked once she taps", page.evaluate("window.__asked") == 1)
    page.click("#hold"); page.wait_for_timeout(1200); still = page.inner_text("#lamp"); page.wait_for_timeout(700); ok("Pause holds the clock", page.inner_text("#lamp") == still); page.click("#hold")
    page.wait_for_timeout(4000); mins, lamp = page.inner_text("#lamp").split(":"); lamp = int(mins) * 60 + int(lamp)
    page.evaluate("addEventListener('pagehide', () => sessionStorage.setItem('live', window.__tracks.filter(t => t.readyState === 'live').length))")
    page.click("#go"); page.wait_for_selector("html[data-ready=edit]", timeout=30000); ok("camera and microphone are off after Stop", page.evaluate("sessionStorage.getItem('live')") == "0")
    long = float(page.evaluate("document.getElementById('to').max")); ok(f"what was recorded is all there, without the pause ({long} for {lamp})", lamp - 1 <= long <= lamp + 2)
    page.fill("#title", "Slime with me"); page.evaluate("for (const [i, v] of [['from', 1], ['to', 4]]) { const e = document.getElementById(i); e.value = v; e.dispatchEvent(new Event('input')); e.dispatchEvent(new Event('change')); }")
    page.click("#thumbs button >> nth=1"); sizes("6-edit"); shot("6-edit")
    page.evaluate("document.querySelector('#screen video').play()"); page.wait_for_timeout(900)
    at = page.evaluate("document.querySelector('#screen video').currentTime"); ok(f"the preview starts at the cut ({at:.1f})", 0.9 <= at <= 4)
    page.reload(); page.wait_for_selector("html[data-ready=edit]", timeout=30000)
    ok("closing the page keeps the title and the cut", page.input_value("#title") == "Slime with me" and page.inner_text("#span") == "0:01 to 0:04")
    page.click("#post"); page.wait_for_url("**/channel/index.html", timeout=30000)
    gran.wait_for_selector("article:has-text('Slime with me') video", timeout=20000); secs = ask("seconds"); ok(f"only the part she kept was sent ({secs} seconds)", secs in ("2", "3"))

    record(3, "voice"); page.screenshot(path=shots + "/7-voice.png"); page.click("#go"); page.wait_for_selector("html[data-ready=edit]", timeout=30000)
    page.fill("#title", "Bedtime story"); shot("8-voice-edit"); page.click("#post"); page.wait_for_url("**/channel/index.html", timeout=30000)
    gran.wait_for_selector("article:has-text('Bedtime story') audio", timeout=20000); ok("a voice episode arrives too", True)

    # ---------- cut off in the middle ----------
    record(3.2); page.goto("about:blank"); page.goto(base + "/channel/index.html"); page.wait_for_selector("#drafts article")
    page.click("text=Finish it"); page.wait_for_selector("html[data-ready=edit]", timeout=30000); ok("a recording that was cut off is there to finish", float(page.evaluate("document.getElementById('to').max")) >= 2)
    page.click("#bin"); page.click("#bin"); page.wait_for_url("**/channel/index.html"); ok("thrown away means gone", page.locator("#drafts article").count() == 0)
    # Play time runs out while recording: the cover comes up, and the camera goes off.
    record(1.5); page.evaluate("localStorage.setItem('parent.settings', JSON.stringify({ minutes: 1 })); localStorage.setItem('parent.used', JSON.stringify({ day: window.parentLogic.dayKey(new Date()), seconds: 9999, at: Date.now() }))")
    page.wait_for_selector("#parent-cover", timeout=10000); page.wait_for_timeout(800)
    ok("the time-limit cover stops the camera and microphone", page.evaluate("window.__tracks.every(t => t.readyState === 'ended')")); page.evaluate("localStorage.setItem('parent.settings', JSON.stringify({ minutes: 0 }))")

    # ---------- watching and talking ----------
    show = gran.locator("article", has_text="Slime with me")
    moved = gran.evaluate("""async () => { const v = document.querySelector('article video'); v.muted = true; await v.play(); await new Promise(r => setTimeout(r, 1200)); return [v.currentTime, v.duration, v.videoWidth]; }""")
    ok(f"Gran can play it, and it has a real length {moved}", moved[0] > 0.5 and 1.5 < moved[1] < 3.6 and moved[2] > 0)
    jump = gran.evaluate("""async () => { const v = document.querySelector('article video'); v.pause(); v.currentTime = 1.5; await new Promise(r => { v.onseeked = r; setTimeout(r, 4000); }); return v.currentTime; }"""); ok(f"and jump about in it ({jump})", abs(jump - 1.5) < 0.2)
    show.locator(".heart").click(); show.locator("text=Loved by Gran").wait_for()
    show.locator("textarea").fill("see www.cats.com"); show.locator("form button").click(); show.locator("text=Links and addresses").wait_for()
    show.locator("textarea").fill("I love the sparkles! <img src=x onerror=alert(1)>"); show.locator("form button").click(); show.locator(".note", has_text="I love the sparkles").wait_for()
    page.goto(base + "/channel/index.html"); page.wait_for_selector("#news >> text=I love the sparkles", timeout=20000); ok("she sees it with nobody approving it, as plain words", page.locator(".fan img, #news img").count() == 0)
    page.wait_for_timeout(2500); sizes("9-channel"); shot("9-channel")
    ok("no numbers of fans, hearts or views", page.evaluate("!/\\d+ ?(fans?|hearts?|views?|likes?|comments?)/i.test(document.body.innerText)") and gran.evaluate("!/\\d+ ?(fans?|hearts?|views?|likes?|comments?)/i.test(document.body.innerText)"))
    page.click("[aria-label='Open Slime with me']"); page.wait_for_selector("#show video"); page.click("#show >> [aria-label='Love this']")
    page.click("#show >> [aria-label='Answer Gran']"); page.fill("#show .answer textarea", "Thank you Gran!"); page.screenshot(path=shots + "/10-watch.png"); fits(page, "Watching a post"); page.click("#show .answer >> text='Send'")
    show.locator(".note.star", has_text="Thank you Gran!").wait_for(timeout=20000); show.locator("text=♥ My Channel").wait_for(timeout=20000); ok("her answer and heart reach Gran by themselves", True)
    gran.screenshot(path=shots + "/11-family.png", full_page=True); fits(gran, "Family page on a phone")
    show.locator(".note.star >> text=Reply").click(); show.locator(".reply textarea").fill("half a rep"); gran.wait_for_timeout(9000); ok("writing isn't disturbed by new things arriving", show.locator(".reply textarea").input_value() == "half a rep")

    # ---------- a book, a message, an outfit ----------
    page.goto(base + "/book-maker/index.html")
    page.evaluate("""() => { const S = window.BookStore, b = S.fresh('choose'); b.title = 'The Brave Snail';
      b.pages[0].text = 'A snail found a door.'; b.pages[0].pic = { lib: 'place-forest' }; b.pages[0].choices[0].label = 'Open it'; b.pages[0].choices[1].label = 'Go home';
      b.pages[1].text = 'It was a party!'; b.pages[1].pic = { lib: 'who-unicorn' }; b.pages[2].text = 'He had soup.'; S.save(localStorage, b); }""")
    page.goto(base + "/channel/index.html"); page.click("#pickBook"); page.click("#panel >> text=The Brave Snail"); page.wait_for_selector("#panel .who"); page.screenshot(path=shots + "/12-book.png"); page.click("#panel button:has-text('Post it')")
    page.wait_for_selector("text=Posted!"); page.click("#write"); page.fill("#panel textarea", "Hello fans <b>bold</b>"); page.click("#panel button:has-text('Post it')")
    book = gran.locator("article", has_text="The Brave Snail"); book.wait_for(timeout=20000); book.locator("text=Open it").click(); ok("Gran can read the book, choices and all", book.locator("text=It was a party!").is_visible())
    page.goto(base + "/dress-to-impress/index.html"); page.wait_for_timeout(5000); page.evaluate("document.getElementById('channelShare').click()")
    try:
        page.wait_for_selector(".ch-box img", timeout=30000); page.click(".ch-box >> text=Save for later"); page.wait_for_selector("text=Saved in your drafts"); ok("an outfit can be kept as a draft", ask("posts") == "5")
    except Exception as e:
        ok("an outfit can be kept as a draft: " + str(e)[:200], False)

    page.goto(base + "/coloring/pages.html"); page.wait_for_timeout(800); ok("a ready-made page can be shown or added too", page.locator("#work button:has-text('my show')").count() == 1 and page.locator("#work button:has-text('hannel')").count() == 1)

    # ---------- a show made on the tablet, posted from there ----------
    page.goto(base + "/my-channel/index.html"); ok("in this version her shows lead back to her channel", page.get_attribute("#home", "href") == "/channel/index.html")
    page.click("#fresh"); page.fill("#title", "Snail night"); page.click("[aria-label='Add the book The Brave Snail']"); page.click("#done"); page.click("text=📺 Post it"); page.click(".ch-box button:has-text('Post it')")
    page.wait_for_selector("text=Posted!"); gran.wait_for_selector("article:has-text('Snail night') img", timeout=20000); ok("a show can be posted too", True)

    # ---------- the grown-up's hand on it ----------
    pin(); page.click("#channel >> text=Pause all sharing"); page.wait_for_selector("text=Sharing is PAUSED"); gran.wait_for_selector("text=The channel is having a rest", timeout=20000)
    ok("paused: Gran's page is empty within seconds", gran.locator("article, video, audio, .note").count() == 0)
    page.click("#channel >> text=Turn sharing back on"); page.wait_for_selector("text=Sharing is back on."); gran.wait_for_selector("text=Slime with me", timeout=20000)
    files = int(ask("files")); page.click("#channel summary:has-text('Take down a post')"); card = page.locator("#channel details:has(summary:has-text('Take down a post')) article", has_text="Slime with me"); card.locator("text=Take it down").click(); card.locator("text=Yes, delete it").click(); page.wait_for_selector("text=Taken down and deleted.")
    ok("taken down: its film and picture are deleted", int(ask("files")) == files - 2); gran.wait_for_function("!document.body.innerText.includes('Slime with me')", timeout=20000)
    page.click("#channel >> text=Remove Gran"); shot("13-remove"); page.click("text=Yes, remove."); page.wait_for_selector("text=Gran is removed and signed out."); gran.wait_for_selector("text=This is a private family page", timeout=20000)
    ok("removed: Gran's open page empties by itself", gran.locator("article, video, audio, .note").count() == 0)
    gran.reload(); gran.wait_for_selector("#join:not([hidden])"); gran.go_back(); gran.wait_for_timeout(800); ok("and Back or reload shows nothing", gran.locator("article").count() == 0)

    page.goto(base + "/index.html"); page.wait_for_timeout(1500); sizes("14-home"); ok("the tile is on the home screen", page.is_visible("a[data-app=channel]"))
    ok("a page cannot reach another address", page.evaluate("fetch('https://example.invalid/').then(() => false, () => true)") and page.evaluate("typeof RTCPeerConnection === 'undefined'"))
    mine = [x for x in problems if "example.invalid" not in x]
    for url in ["reading", "how-spell", "hide3d", "blocks", "dress-to-impress", "fidget-trade", "slime-maker", "coloring", "book-maker", "journal", "chores", "schedule", "room", "talk-practice", "nova", "decorate"]:
        page.goto(f"{base}/{url}/index.html"); page.wait_for_timeout(1500)
    mine = [x for x in problems if "example.invalid" not in x]
    ok("every game opens inside the fence with no errors: " + "; ".join(sorted(set(mine)))[:600], not mine)
    far = [u for u in outside if "example.invalid" not in u and u != "about:blank"]
    ok("no request left this computer: " + str(far[:3]), not far)
    browser.close()

with sync_playwright() as play:
    try:
        walk(play)
    except Exception as e:
        ok("the walk got to the end: " + str(e)[:700], False)
        for one, name in ((page, "stuck-tablet"), (gran, "stuck-family")):
            if one:
                one.screenshot(path=f"{shots}/{name}.png")
print(f"{len(fails)} failed" if fails else "all good", flush=True)
sys.exit(1 if fails else 0)
