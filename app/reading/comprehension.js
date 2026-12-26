export const PROMPTS = {
  story: [
    ["What does the character want?", "Think about their goal. Some stories have more than one main character."],
    ["What gets in the way?", "Name the main problem or conflict. If this story has no clear problem, you can say that."],
    ["What does the character try?", "Look at their actions. What changed from the beginning?"],
    ["How does it turn out?", "Explain the ending. The problem may be solved, or it may stay open."],
    ["What detail helped you decide?", "Point to a sentence or event. A theme is a bigger idea, not just the problem."]
  ],
  information: [
    ["What is the main idea?", "Tell what the text mainly teaches or explains in one sentence."],
    ["Which details support that idea?", "Choose two details that connect to your main idea."],
    ["How do those details connect?", "Explain how each detail supports what the text mainly says."]
  ]
};

export function reflectionKey(bookKey) { return "kid.reading.reflection.v1:" + String(bookKey || ""); }
const mount = typeof document === "undefined" ? null : document.getElementById("comprehension-practice");
if (mount) {
  const bookKey = new URLSearchParams(location.search).get("book");
  const key = reflectionKey(bookKey);
  let record = { mode: "story", index: 0, answers: { story: [], information: [] } }, saved = true;
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "null");
    if (stored && PROMPTS[stored.mode] && stored.answers) record = { ...record, mode: stored.mode, answers: { story: Array.isArray(stored.answers.story) ? stored.answers.story : [], information: Array.isArray(stored.answers.information) ? stored.answers.information : [] } };
  } catch { /* The optional exercise still works without storage. */ }
  function element(tag, text) { const e = document.createElement(tag); if (text != null) e.textContent = text; return e; }
  function persist() { try { localStorage.setItem(key, JSON.stringify(record)); saved = true; } catch { saved = false; } return saved; }
  function draw() {
    const prompts = PROMPTS[record.mode]; record.index = Math.max(0, Math.min(record.index, prompts.length - 1));
    const chooser = element("div"); chooser.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin:10px 0";
    for (const [mode, label] of [["story", "A story"], ["information", "A fact book or article"]]) {
      const button = element("button", label); button.type = "button"; button.setAttribute("aria-pressed", String(record.mode === mode)); button.style.cssText = "min-height:44px;padding:8px;border:2px solid #177e76;border-radius:12px;background:white;color:#10645e";
      button.onclick = () => { record.mode = mode; record.index = 0; persist(); draw(); }; chooser.append(button);
    }
    const prompt = element("label", prompts[record.index][0]); prompt.htmlFor = "comprehension-answer"; prompt.style.cssText = "display:block;font-weight:800;margin:10px 0";
    const hint = element("p", prompts[record.index][1]);
    const answer = element("textarea"); answer.id = "comprehension-answer"; answer.rows = 3; answer.maxLength = 600; answer.placeholder = "My own words…"; answer.value = String(record.answers[record.mode][record.index] || ""); answer.style.cssText = "width:100%;font:inherit;padding:10px;border:2px solid #c7b9e0;border-radius:12px;color:#2b2148;background:white";
    const status = element("p", saved ? "Your words stay in this browser. No automatic grade." : "This browser couldn't save. Copy your words before leaving."); status.setAttribute("role", "status"); status.style.fontSize = "13px";
    answer.oninput = () => { record.answers[record.mode][record.index] = answer.value; status.textContent = persist() ? "Draft saved in this browser. Show a grown-up your thinking if you'd like." : "Couldn't save. Copy your words before leaving."; };
    const controls = element("div"); controls.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";
    for (const [label, direction] of [["← Back", -1], ["Next thought →", 1]]) {
      const button = element("button", label); button.type = "button"; button.disabled = direction < 0 ? record.index === 0 : record.index === prompts.length - 1; button.style.cssText = "min-height:44px;padding:10px;border:2px solid #177e76;border-radius:12px;background:white;color:#10645e"; button.onclick = () => { if (!persist()) { status.textContent = "Couldn't save. Copy your words before moving on."; return; } record.index += direction; draw(); }; controls.append(button);
    }
    const stop = element("button", "Not now"); stop.type = "button"; stop.style.cssText = "min-height:44px;padding:10px;border:0;border-radius:12px;background:#efe8fb;color:#6546a2"; stop.onclick = () => { if (!persist()) { status.textContent = "Couldn't save. Copy your words before closing."; return; } document.getElementById("comprehension-panel").open = false; }; controls.append(stop);
    const practice = element("a", "Try a short story example in Study"); practice.href = "/study/index.html?deck=grade3-story-problem"; practice.style.cssText = "display:block;margin:12px 0;min-height:44px;color:#10645e";
    mount.replaceChildren(element("p", "Pick the kind of text. Use your own words, and reread whenever you want. More than one answer can be supported by details."), chooser, element("small", `Thought ${record.index + 1} of ${prompts.length}`), prompt, hint, answer, status, controls, practice);
  }
  draw();
}
