
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.KidJokes = api;
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this), function (root) {
  "use strict";
  var THEMES = {}, NOVA = [], ALL = [], NOVA_ALL = [], credits = {};
  var poolVersion = "fallback-v2", pending = null, loaded = false;
  var FALLBACK = [{"s":"reddit-dadjokes","t":"What did 0 say to 8? Nice belt.","th":"silly"},{"s":"reddit-dadjokes","t":"What do you call a bee who can't make up his mind? A maybe.","th":"animals"},{"s":"reddit-dadjokes","t":"Of all my body parts, my fingers are the most reliable. I can always count on them.","th":"math"},{"s":"reddit-dadjokes","t":"Why did the stadium get so hot after the game? Because all the fans left.","th":"silly"},{"s":"reddit-dadjokes","t":"Where do fishes keep their money? In the river banks.","th":"animals"},{"s":"reddit-dadjokes","t":"Why do the numbers 3 and 5 make such a great team? Because together they thrive.","th":"math"},{"s":"reddit-dadjokes","t":"My nails are getting too long. They're growing out of hand.","th":"silly"},{"s":"reddit-dadjokes","t":"When is a car not a car? When its turning into a driveway.","th":"silly"},{"s":"reddit-dadjokes","t":"Did you know a kangaroo can jump higher than a house? Houses can't jump.","th":"animals"},{"s":"reddit-dadjokes","t":"A friend asked me,\" What rhymes with orange?\" I said,\" No, it doesn't.\"","th":"food"},{"s":"reddit-dadjokes","t":"Who is the king of the pencil case? The ruler.","th":"school"},{"s":"reddit-dadjokes","t":"My buddy told me to ask him if he's a horse. he said neigh.","th":"animals"},{"s":"reddit-dadjokes","t":"What did the baby corn, say to the momma corn? Where's pop corn?","th":"food"},{"s":"reddit-dadjokes","t":"What number is also a sport? Ten is.","th":"math"},{"s":"reddit-dadjokes","t":"Do you know why the say \"be there or be square?\" Because you're not around.","th":"math"},{"s":"reddit-dadjokes","t":"How do you make a water bed more bouncy? By adding spring water!","th":"sleep"},{"s":"reddit-dadjokes","t":"If you have 17 apples in one hand and 14 apples in the other hand, what do you have? Really big hands.","th":"food"},{"s":"reddit-dadjokes","t":"I am having hard time deciding whether I should throw away my old pillow. I think I'll sleep on it.","th":"sleep"},{"s":"reddit-dadjokes","t":"What kind of cheese is made backwards? Edam.","th":"food"},{"s":"reddit-dadjokes","t":"I'm writing a musical about puns. It's a play on words.","th":"reading"},{"s":"reddit-dadjokes","t":"What looks like red paint but smells like blue paint? Red paint.","th":"art"},{"s":"reddit-dadjokes","t":"How do you make a bed grow longer? Get in, it adds two feet.","th":"sleep"},{"s":"reddit-dadjokes","t":"It's easy for me to fall asleep. It's so easy I can do it with my eyes closed.","th":"sleep"},{"s":"reddit-dadjokes","t":"I was reading a book on anti gravity. I couldn't put it down.","th":"reading"},{"s":"reddit-dadjokes","t":"What do you use to clean up a spill in space? A vacuum cleaner.","th":"chores"}];
  var FALLBACK_NOVA = [{"t":"How did the dog stop the music? Paws.","s":"reddit-dadjokes"},{"t":"What is a dogs favorite breakfast? Woofles!","s":"reddit-dadjokes"},{"t":"It was raining cats and dogs yesterday. I was gonna go for a walk but I didn't wanna step in a poodle.","s":"reddit-dadjokes"},{"t":"I named the dog that sleeps in my car \"Rug\". He's a car-pet.","s":"reddit-dadjokes"},{"t":"Why did the dog go to college? To get its pedigree.","s":"reddit-dadjokes"}];
  function setCorpus(c) {
    if (!c || !Array.isArray(c.jokes) || !c.jokes.length || !Array.isArray(c.nova)) throw new Error("Invalid joke shelf");
    var seen = {}, main = [], dogs = [];
    function item(j, nova) {
      if (!j || typeof j.t !== "string" || !j.t.trim() || typeof j.s !== "string" || (!nova && typeof j.th !== "string")) throw new Error("Invalid joke");
      if (seen[j.t]) throw new Error("Duplicate joke");
      seen[j.t] = true;
      return { text: j.t, theme: nova ? "nova" : j.th, source: j.s };
    }
    c.jokes.forEach(function (j) { main.push(item(j, false)); });
    c.nova.forEach(function (j) { dogs.push(item(j, true)); });
    Object.keys(THEMES).forEach(function (k) { delete THEMES[k]; });
    (c.themes || []).forEach(function (k) { THEMES[k] = []; });
    main.forEach(function (j) { (THEMES[j.theme] || (THEMES[j.theme] = [])).push(j.text); });
    NOVA.splice(0, NOVA.length);
    dogs.forEach(function (j) { NOVA.push(j.text); });
    ALL = main; NOVA_ALL = dogs; credits = c.sources || {};
    poolVersion = "corpus-v" + (c.version || 2); loaded = true;
    return true;
  }
  setCorpus({jokes: FALLBACK, nova: FALLBACK_NOVA});
  loaded = false; poolVersion = "fallback-v2";
  function ensure() {
    if (loaded) return Promise.resolve(true);
    if (pending) return pending;
    if (!root || typeof root.fetch !== "function") return Promise.resolve(false);
    pending = root.fetch("/shared/jokes-corpus.json", {credentials: "same-origin"}).then(function (r) {
      if (!r.ok) throw new Error("Joke shelf unavailable");
      return r.json();
    }).then(setCorpus).catch(function () { pending = null; return false; });
    return pending;
  }
  function credit(text) {
    var j = ALL.concat(NOVA_ALL).find(function (x) { return x.text === text; });
    var s = j && credits[j.source];
    return s ? {name: s.author || s.name, url: s.url} : null;
  }
  var BAG_KEY = "kid.jokes.v1";
  var memory = null;
  function emptyState() { return { bags: {}, book: [], last: "" }; }
  function load() {
    if (memory) return memory;
    var s = null;
    try { s = JSON.parse(root.localStorage.getItem(BAG_KEY)); } catch (e) { s = null; }
    if (!s || typeof s !== "object" || (!s.bags || typeof s.bags !== "object" || Array.isArray(s.bags)) || !Array.isArray(s.book)) s = emptyState();
    s.book = s.book.filter(function (x) { return typeof x === "string" && x; }).slice(0, 300);
    memory = s; return s;
  }
  function persist() { try { root.localStorage.setItem(BAG_KEY, JSON.stringify(memory)); } catch (e) {} }
  function reset() { memory = null; }

  function shuffle(a, rnd) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  function draw(bagName, pool, rnd, hint) {
    rnd = rnd || Math.random;
    var st = load(), bag = st.bags[bagName];
    if (!Array.isArray(bag) || !bag.length || bag.some(function (i) { return !Number.isInteger(i) || i < 0 || i >= pool.length; })) bag = shuffle(pool.map(function (_, i) { return i; }), rnd);
    if (bag.length === pool.length && pool.length > 1 && pool[bag[0]].text === st.last) bag.push(bag.shift());
    var at = 0;
    if (hint) for (var q = 0; q < bag.length; q++) { if (pool[bag[q]] && pool[bag[q]].theme === hint) { at = q; break; } }
    var idx = bag.splice(at, 1)[0];
    if (typeof idx !== "number" || !pool[idx]) idx = 0;
    st.bags[bagName] = bag; st.last = pool[idx].text; persist();
    return pool[idx];
  }

  function next(hint, rnd) {
    if (hint === "nova") { ensure(); return draw("nova:" + poolVersion, NOVA_ALL, rnd); }
    ensure();
    return draw("main:" + poolVersion, ALL, rnd, THEMES[hint] ? hint : "");
  }

  function isSaved(text) { return load().book.indexOf(text) !== -1; }
  function save(text) { var st = load(); if (text && st.book.indexOf(text) === -1) { st.book.unshift(text); persist(); } return true; }
  function unsave(text) { var st = load(); st.book = st.book.filter(function (x) { return x !== text; }); persist(); }
  function book() { return load().book.slice(); }

  return {
    themes: THEMES, nova: NOVA,
    all: function () { return ALL.concat(NOVA_ALL).map(function (j) { return j.text; }); },
    count: function () { return ALL.length + NOVA_ALL.length; },
    ready: ensure, _setCorpus: setCorpus, credit: credit,
    next: next, another: function (hint, rnd) { return next(hint, rnd); },
    save: save, unsave: unsave, isSaved: isSaved, book: book, _reset: reset
  };
});
