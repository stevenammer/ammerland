export default {
  id: "grade3-rounding",
  title: "Number neighbors",
  emoji: "📍",
  blurb: "Help a number find its nearest ten or hundred: that's rounding.",
  subject: "math",
  standards: [{
    code: "MA.3.NSO.1.4",
    title: "Round whole numbers from 0 to 1,000 to the nearest 10 or 100.",
    url: "https://cpalmsmediaprod.blob.core.windows.net/uploads/docs/standards/best/ma/mathbeststandardsfinal.pdf",
    relationship: "Grade 3 target"
  }],
  sources: [
    { title: "Florida B.E.S.T. Standards for Mathematics", url: "https://cpalmsmediaprod.blob.core.windows.net/uploads/docs/standards/best/ma/mathbeststandardsfinal.pdf" },
    { title: "Florida B.E.S.T. Grade 3 Instructional Guide for Mathematics", url: "https://www.fldoe.org/core/fileparse.php/7576/urlt/B1G-M-Grd3-TI.pdf" }
  ],
  returnLink: { href: "/study/index.html", label: "Back to Study" },
  practiceLabel: "Practice a few",
  workedExample: {
    title: "Round 364 to the nearest ten",
    steps: [
      "Find the tens on either side: 360 and 370.",
      "The halfway point is 365.",
      "364 is before the halfway point, so it is closer to 360.",
      "364 rounded to the nearest ten is 360."
    ],
    representation: "Number line from 360 to 370, with 365 halfway between them.",
    numberline: { min: 360, max: 370, value: 364, midpoint: 365, label: "364 is closer to 360" }
  },
  cards: [
    { emoji: "🔟", front: "Nearest ten", ask: "What are the benchmarks around 364?", back: "360 and 370 are the tens on either side of 364." },
    { emoji: "↔️", front: "Halfway point", ask: "What is halfway between 360 and 370?", back: "365 is halfway. Numbers below it are closer to 360; numbers above it are closer to 370." },
    { emoji: "💯", front: "Nearest hundred", ask: "What are the hundreds on either side of 649?", back: "600 and 700 are the hundreds on either side of 649." },
    { emoji: "🎯", front: "At a benchmark", ask: "What happens when a number is already a ten?", back: "It stays at that ten when rounded to the nearest ten. For example, 920 rounds to 920." },
    { emoji: "📏", front: "Use distance", ask: "How can a number line help you round?", back: "Mark the two benchmarks and the halfway point. See which benchmark is closer." }
  ],
  questions: [
    { type: "number", q: "Round 372 to the nearest ten.", answer: "370", operands: { operation: "round", value: 372, place: 10, result: 370 }, hint: "Find the tens on either side and mark the number halfway between them.", idea: "Place 372 between 370 and 380. Which benchmark is closer?", why: "372 is before 375, the halfway point, so it is closer to 370.", practice: "Draw the two tens and midpoint before rounding another number.", lesson: "nearest-ten-below" },
    { type: "number", q: "Round 368 to the nearest ten.", answer: "370", operands: { operation: "round", value: 368, place: 10, result: 370 }, hint: "Find the midpoint between the tens around 368, then compare distances.", idea: "Place 368 between 360 and 370. Is it before or after the midpoint?", why: "368 is past 365, so it is closer to 370.", practice: "Use a number line to show which ten is closer.", lesson: "nearest-ten-above" },
    { type: "number", q: "Round 365 to the nearest ten.", answer: "370", operands: { operation: "round", value: 365, place: 10, result: 370 }, hint: "Find the two tens around 365. What do we do at the exact halfway point?", idea: "The halfway point is where the usual rounding convention changes to the next ten.", why: "365 is exactly halfway between 360 and 370. At a tie, this grade-school rounding convention chooses 370.", practice: "Find another halfway number and tell which two tens it sits between.", lesson: "nearest-ten-midpoint" },
    { type: "number", q: "Round 649 to the nearest hundred.", answer: "600", operands: { operation: "round", value: 649, place: 100, result: 600 }, hint: "Find the hundreds around 649 and the number halfway between them.", idea: "Place 649 between 600 and 700. Compare it with 650.", why: "649 is before 650, the halfway point, so it is closer to 600.", practice: "Mark 600, 650, and 700 on a number line.", lesson: "nearest-hundred-below" },
    { type: "number", q: "Round 650 to the nearest hundred.", answer: "700", operands: { operation: "round", value: 650, place: 100, result: 700 }, hint: "Find the hundreds around 650. Is it below, above, or exactly at halfway?", idea: "650 is the halfway point between 600 and 700. Use the same tie rule as rounding to tens.", why: "At the halfway point, this grade-school rounding convention chooses the greater hundred: 700.", practice: "Try a number just below or above 650 and compare its distance to both hundreds.", lesson: "nearest-hundred-midpoint" }
  ]
};
