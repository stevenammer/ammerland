export default {
  source: "nova",
  id: "nova-rules",
  title: "Training Day Rules",
  emoji: "📋",
  blurb: "Five rules to make every practice go well.",
  cards: [
    { emoji: "🙂", front: "Calm voice", ask: "How do you say Yes?", back: "Say Yes calmly. Move slowly, with no sudden movements.", lesson: "marker" },
    { emoji: "⏱️", front: "Short practice", ask: "How long should practice be?", back: "Short practice works: about 15 minutes, a couple of times a day. You can also use the 5-minute timer.", lesson: "feet" },
    { emoji: "🚗", front: "Grown-up near streets and cars", ask: "Who helps near streets and cars?", back: "A grown-up helps near streets and cars. Ask a grown-up if Nova seems hurt or scared.", lesson: "feet" },
    { emoji: "1️⃣", front: "Say the cue once", ask: "How many times do you say the word?", back: "Say the word one time. Repeating teaches her to wait for the 20th time.", lesson: "sit" },
    { emoji: "🍖", front: "Treats after Yes", ask: "When does the treat come?", back: "Yes first, treat second. The treat comes right after Yes.", lesson: "marker" }
  ],
  questions: [
    { type: "choice", q: "How should you say \"Yes\" to Nova?", choices: ["Calmly", "As loud as you can", "With a big sudden jump"], answer: 0, hint: "Think about moving slowly, with no sudden movements.", idea: "Say Yes calmly. Move slowly, with no sudden movements.", why: "A calm Yes tells Nova, \"You did it right!\" and keeps practice friendly.", lesson: "marker", practice: "Say \"Yes\" calmly, at the very moment she does it right." },
    { type: "number", q: "About how many minutes is one short practice? (Do it a couple of times a day.)", answer: "15", unit: "minutes", hint: "The trainer said short practice works.", idea: "Short practice works: about 15 minutes, a couple of times a day.", why: "Short practice is enough. You can also use the 5-minute timer.", lesson: "feet", practice: "Practice about 15 minutes, a couple of times a day." },
    { type: "choice", q: "Who helps when you practice near streets and cars?", choices: ["A grown-up", "Nova, all by herself", "Nobody"], answer: 0, hint: "Think about who keeps everyone safe.", idea: "A grown-up helps near streets and cars.", why: "A grown-up helps near streets and cars, and checks the driveway and the street first.", lesson: "feet", practice: "Ask a grown-up to help near streets and cars." },
    { type: "number", q: "How many times do you say the word for Sit?", answer: "1", unit: "time", hint: "Repeating teaches her to wait for the 20th time.", idea: "Say the word one time. If she is not looking, clap or make a noise, then try again.", why: "Repeating teaches her to wait for the 20th time.", lesson: "sit", practice: "Say the word only one time." },
    { type: "choice", q: "When does Nova get her treat?", choices: ["Right after you say Yes", "Before she does anything", "Whenever she jumps"], answer: 0, hint: "Yes first, treat second.", idea: "Say Yes the second she does it right. The treat comes right after.", why: "Yes first, treat second. Yes only means the right thing.", lesson: "marker", practice: "Say \"Yes\" the second she does it right. Treat comes right after." },
    { type: "choice", q: "Which comes first?", choices: ["Yes, then the treat", "The treat, then Yes"], answer: 0, hint: "Yes tells Nova a treat is coming.", idea: "Your marker word Yes means she did something good and a reward is coming.", why: "Yes first, treat second.", lesson: "marker", practice: "Yes first, treat second." }
  ]
};
