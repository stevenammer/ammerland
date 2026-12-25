export const SCENARIOS = Object.freeze({
  friends: Object.freeze({
    id: "friends",
    title: "Say hello to someone new",
    icon: "👋",
    goal: "Practice one friendly way to start a conversation.",
    hint: "A hello and one easy question can be enough. You do not need a perfect sentence.",
    setup: "At a club, a kid named Riley is looking at the same puzzle table.",
    starters: ["Hi, I'm ___. What are you making?", "Do you want to look at this puzzle with me?", "What do you like to do for fun?"],
    partnerPrompts: ["Riley (a pretend practice partner) asks: ‘Hi! What do you like to do for fun?’", "Riley (a pretend practice partner) asks: ‘Would you like to draw together?’"],
    partnerReplies: ["Riley smiles and says, ‘I like drawing. What do you like?’", "Riley says, ‘Sure! Do you want the blue marker?’"],
    feedback: "One thing to notice: does your sentence help start a friendly conversation? You can change one word if you want."
  }),
  join: Object.freeze({
    id: "join",
    title: "Ask to join a game",
    icon: "🛝",
    goal: "Practice asking to join in and hearing the answer.",
    hint: "You can ask a short question, then wait for the answer.",
    setup: "A few kids are playing a pretend playground game. You would like to join.",
    starters: ["Can I play too?", "Is there a spot for one more?", "If this round is full, is another game open?"],
    partnerPrompts: ["A pretend player asks: ‘We’re starting a new round. Would you like to join?’", "A pretend player asks: ‘Would you like to join our game?’"],
    partnerReplies: ["One kid says, ‘Sure. You can be on my team.’", "A kid says politely, ‘Sorry, this round is full.’"],
    feedback: "One thing to notice: did you ask clearly to join or ask what to do next? You can change one word if you want.",
    refusalFeedback: "Respect their answer. You could say, ‘Okay. Is another game open?’ If being left out keeps happening, tell a trusted grown-up."
  }),
  adult: Object.freeze({
    id: "adult",
    title: "Tell a trusted adult about unkind behavior",
    icon: "🧑‍🏫",
    goal: "Practice asking a trusted adult for help when someone is being unkind.",
    hint: "You can tell a trusted grown-up what you noticed and ask them to help. The grown-ups handle it.",
    setup: "In this pretend story, a friend says another kid keeps using unkind names and asks them not to tell. You do not have to fix this yourself.",
    starters: ["I'm worried about what is happening. Can you help us?", "My friend is being called unkind names. Can we talk privately?", "I don't think we should keep this secret. Can we find a grown-up together?"],
    partnerPrompts: ["A trusted grown-up (never the person being unkind) asks: ‘What help does your friend need?’", "A trusted grown-up asks: ‘Would you like me to come with you and check on your friend?’"],
    partnerReplies: ["The trusted adult says, ‘Thank you for telling me. I’ll help keep your friend safe and handle this with the adults.’", "The trusted adult says, ‘You did the right thing by asking for help. I’ll take it from here.’"],
    feedback: "One thing to notice: does your plan include a trusted grown-up? Adults are responsible for handling bullying; it is not your job to change someone else.",
    safety: true
  })
});

export const SAFETY_MESSAGE = "Let's pause this pretend scene. If anyone might get hurt or you feel unsafe, go to a trusted grown-up now. You can say: ‘I need help. Please stay with me.’ You do not have to handle this alone.";

const DANGER_RE = /\b(?:hit|hitting|hurt|hurting|punch|punched|kick|kicked|weapon|knife|gun|threat|threatened|going to hurt|not safe|unsafe|keep (?:it )?secret|don't tell|do not tell|told me not to tell|nobody can know)\b/i;

export function containsSafetyConcern(text) {
  return typeof text === "string" && DANGER_RE.test(text);
}

export function createSession(scenarioId) {
  if (!Object.hasOwn(SCENARIOS, scenarioId)) throw new Error("Choose a practice scene first.");
  return { scenarioId, variant: 0, step: "choose", safe: true };
}

export function advance(session, action, input = "") {
  if (!session || !Object.hasOwn(SCENARIOS, session.scenarioId)) return { session: null, effect: "invalid" };
  const scenario = SCENARIOS[session.scenarioId];
  if (action === "skip" || action === "done") return { session: { ...session, step: "done" }, effect: "done" };
  if (action === "partner" && session.step === "choose") return { session: { ...session, step: "partner" }, effect: "partner" };
  if (action === "respond" && session.step === "partner") {
    if (containsSafetyConcern(input)) return { session: { ...session, step: "safety", safe: false }, effect: "safety" };
    return { session: { ...session, step: "reflect" }, effect: "ungraded" };
  }
  if (action === "retry" && session.step === "reflect") return { session: { ...session, variant: (session.variant + 1) % scenario.partnerPrompts.length, step: "partner" }, effect: "retry" };
  if (action === "finish" && session.step === "reflect") return { session: { ...session, step: "done" }, effect: "done" };
  if (action === "return" && session.step === "safety") return { session: { ...session, step: "done" }, effect: "done" };
  return { session, effect: "invalid" };
}

export function partnerLine(session) { return SCENARIOS[session.scenarioId].partnerPrompts[session.variant]; }
export function partnerReply(session) { return SCENARIOS[session.scenarioId].partnerReplies[session.variant]; }
