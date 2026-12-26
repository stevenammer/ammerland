export default {
  source: "reading",
  subject: "reading",
  id: "grade3-story-problem",
  title: "Story detective",
  emoji: "📖",
  blurb: "Follow the clues: a goal, a problem, and what happens next.",
  practiceLabel: "🔎 Follow the clues",
  standards: [
    {
      code: "ELA.3.R.3.2",
      title: "Summarize a text to enhance comprehension: include plot and theme for a literary text.",
      url: "https://www.fldoe.org/core/fileparse.php/7539/urlt/elabeststandardsfinal.pdf",
      relationship: "This practice separates plot events from a broader theme; identifying a conflict is a scaffold, not a standalone Grade 3 benchmark."
    }
  ],
  sources: [
    {
      title: "Improving Reading Comprehension in Kindergarten Through 3rd Grade",
      organization: "What Works Clearinghouse, Institute of Education Sciences",
      url: "https://ies.ed.gov/ncee/WWC/PracticeGuide/14",
      relationship: "Recommends explicitly teaching text structure; its narrative examples distinguish goal, problem, action, resolution, and theme."
    },
    {
      title: "Toolkit for Teaching K–3 Reading Comprehension",
      organization: "Institute of Education Sciences, Regional Educational Laboratory",
      url: "https://ies.ed.gov/ncee/rel/reading-comprehension-k-3/family--caregiver-activities",
      relationship: "Models explaining and connecting story elements, beginning with familiar stories and adding elements in stages."
    }
  ],
  passage: {
    title: "Mika and the Kite",
    text: "Mika wanted to fly her new blue kite at the park before dinner. She had checked the sky and packed the string. Just as the kite lifted, a gust pushed it into a low tree. When Mika pulled gently, a small tear opened in the paper. She stopped pulling so the tear would not grow. Mika asked her grandpa to help. Together, they used a paper patch from the kite kit and pressed it over the tear. Then Mika held the string while Grandpa helped guide the kite away from the branches. The kite rose again. Mika let it soar until the sun began to set, then carefully wound up the string to take it home.",
  },
  workedExample: {
    title: "A tiny practice story",
    steps: [
      "Story: Lee wants to finish a puzzle before the timer rings.",
      "Goal: finish the puzzle.",
      "Problem: one piece is missing from the table.",
      "Clue: the story says Lee looks under the chair.",
      "Action and ending: Lee finds the piece under the chair and finishes.",
      "A theme is a bigger idea a story may teach. A problem is a specific thing that gets in the way."
    ]
  },
  cards: [
    { emoji: "🎯", front: "Goal", ask: "What is a character's goal?", back: "The goal is what the character wants or is trying to do." },
    { emoji: "🪨", front: "Problem", ask: "What is the story problem?", back: "The problem is what gets in the way of the character's goal. It can also be called the conflict." },
    { emoji: "🔎", front: "Text clue", ask: "How can you show what the problem is?", back: "Point to a detail or sentence from the story that shows what happened." },
    { emoji: "👣", front: "Actions", ask: "What does the character try?", back: "Actions are what the character does after the problem comes up." },
    { emoji: "🏁", front: "Resolution", ask: "What is the resolution?", back: "The resolution tells how the problem is handled and how the story ends." },
    { emoji: "💡", front: "Theme", ask: "How is a theme different from a problem?", back: "A problem is a specific event or obstacle. A theme is a broader idea or lesson that details in a story can support." }
  ],
  questions: [
    {
      type: "choice", lesson: "goal",
      q: "What did Mika want to do before dinner?",
      choices: ["Fly her new blue kite at the park", "Buy a new kite", "Help Grandpa cook dinner"], answer: 0,
      hint: "Look at what Mika wanted at the start of the story.",
      idea: "The goal is what Mika was trying to do.",
      why: "At the beginning, Mika wanted to fly her new blue kite at the park before dinner.",
      practice: "Find what the character wants to do."
    },
    {
      type: "fill", lesson: "problem",
      q: "What got in the way of Mika flying the kite? The kite got caught in a tree and _____.",
      answer: "tore", accept: ["was torn", "got a tear", "a tear opened"],
      hint: "After a gust pushed the kite into a tree, what happened when Mika pulled?",
      idea: "The problem is the specific trouble that interrupts the goal.",
      why: "The kite was caught in a low tree, and pulling gently opened a tear in the paper.",
      practice: "Name the event that made the goal harder."
    },
    {
      type: "choice", lesson: "evidence",
      q: "Which detail is evidence that the kite was damaged?",
      choices: ["A small tear opened in the paper", "Mika packed the string", "The sun began to set"], answer: 0,
      hint: "Find the sentence just after Mika pulled gently.",
      idea: "Evidence is a detail from the story that supports your answer.",
      why: "The story says, ‘a small tear opened in the paper.’ That detail shows the kite was damaged.",
      practice: "Point to the story detail that supports your answer."
    },
    {
      type: "choice", lesson: "resolution",
      q: "What did Mika do about the problem, and how did the story end?",
      choices: [
        "She asked Grandpa for help, patched the tear, and flew the kite again",
        "She pulled hard until the kite fell down",
        "She left the kite in the tree and went home"
      ], answer: 0,
      hint: "Look for what Mika and Grandpa did after she asked for help.",
      idea: "Actions tell what the character tries; the resolution tells how things turn out.",
      why: "Mika asked Grandpa to help. They patched the tear, guided the kite away, and Mika flew it again before taking it home.",
      practice: "Retell what the character tried and what happened at the end."
    },
    {
      type: "choice", lesson: "theme",
      q: "Which answer is a possible theme supported by Mika's story, rather than the story's problem?",
      choices: [
        "Asking someone for help can help solve a problem",
        "The kite got caught in a tree and tore",
        "Mika wanted to fly her kite before dinner"
      ], answer: 0,
      hint: "A theme is a broader idea. The problem and goal are specific story events.",
      idea: "Use what Mika did and what happened next to think about a broader idea.",
      why: "Mika asked Grandpa for help, and together they fixed the kite. The tear is the problem; flying the kite is her goal. The theme is a possible broader idea supported by those events.",
      practice: "Tell the specific problem apart from a broader idea the events support."
    }
  ],
  reflectionPrompts: [
    "In your own book, what did the character want?",
    "What got in the way?",
    "What did the character try?",
    "How did it turn out?",
    "Which detail in the book helped you decide?"
  ],
  returnLink: { href: "/reading/index.html", label: "Back to Reading" }
};
