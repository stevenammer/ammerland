export default {
  id: "grade3-regrouping",
  title: "The trading station",
  emoji: "🧮",
  blurb: "Trade ones for tens: that's regrouping. Then solve a number puzzle.",
  subject: "math",
  standards: [{
    code: "MA.3.NSO.2.1",
    title: "Add and subtract multi-digit whole numbers with procedural fluency.",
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
    title: "Adding: 268 + 157",
    unitTrade: { before: { tens: 0, ones: 15 }, after: { tens: 1, ones: 5 } },
    steps: [
      "For 268 + 157, add the ones: 8 ones + 7 ones make 15 ones.",
      "Trade 10 ones for 1 ten. There are 5 ones left and 1 extra ten.",
      "Add the tens: 6 tens + 5 tens + 1 ten make 12 tens. Trade 10 tens for 1 hundred.",
      "Add the hundreds: 2 hundreds + 1 hundred + 1 extra hundred make 4 hundreds. The answer is 425."
    ],
    representation: "268 = 2 hundreds + 6 tens + 8 ones; 157 = 1 hundred + 5 tens + 7 ones."
  },
  additionalExamples: [{
    title: "Subtracting: 421 − 137",
    unitTrade: { before: { tens: 1, ones: 1 }, after: { tens: 0, ones: 11 } },
    steps: [
      "421 has 4 hundreds, 2 tens, and 1 one. We need to take away 7 ones.",
      "Trade 1 ten for 10 ones. Now there are 4 hundreds, 1 ten, and 11 ones. Take away 7 ones: 4 ones remain.",
      "We need to take away 3 tens, but only 1 ten remains. Trade 1 hundred for 10 tens. Now there are 3 hundreds and 11 tens. Take away 3 tens: 8 tens remain.",
      "Take away 1 hundred from 3 hundreds: 2 hundreds remain. Put the places together: 2 hundreds, 8 tens, and 4 ones make 284."
    ]
  }],
  cards: [
    { emoji: "🟦", front: "One ten", ask: "What can ten ones be traded for?", back: "Ten ones have the same value as one ten." },
    { emoji: "🟩", front: "One hundred", ask: "What can ten tens be traded for?", back: "Ten tens have the same value as one hundred." },
    { emoji: "➕", front: "Add ones first", ask: "When adding by place, what do you do if there are 14 ones?", back: "Trade 10 ones for 1 ten. Keep 4 ones." },
    { emoji: "➖", front: "Subtract by trading", ask: "What can you do when there are not enough ones to subtract?", back: "Trade 1 ten for 10 ones. The total value stays the same." },
    { emoji: "➡️", front: "Next step: across a zero", ask: "What is a helpful first move in 402 − 178?", back: "Trade 1 hundred for 10 tens. Then trade 1 ten for 10 ones. This is a next-step problem; draw each trade carefully." }
  ],
  questions: [
    { type: "number", q: "Add 243 + 125.", answer: "368", operands: { operation: "add", left: 243, right: 125, result: 368 }, hint: "Line up hundreds, tens, and ones. Add each place and check whether any group makes ten.", idea: "Think of 243 as 2 hundreds, 4 tens, and 3 ones. Add the same-sized groups first.", why: "243 + 125 = 368. No place made ten or more, so no trade was needed.", practice: "Try another addition problem and name the hundreds, tens, and ones.", lesson: "add-no-trade" },
    { type: "number", q: "Add 278 + 146.", answer: "424", operands: { operation: "add", left: 278, right: 146, result: 424 }, hint: "Start with 8 ones and 6 ones. Trade a group of ten before moving left.", idea: "One ten is ten ones. After adding the tens, check whether they make another hundred.", why: "278 + 146 = 424. The trades keep the total value the same.", practice: "Draw the ones and tens before writing the answer.", lesson: "add-trade" },
    { type: "number", q: "Subtract 386 − 142.", answer: "244", operands: { operation: "subtract", left: 386, right: 142, result: 244 }, hint: "Subtract the ones, tens, and hundreds. Check whether each place has enough.", idea: "Keep the digits in their matching places, then subtract each place.", why: "386 − 142 = 244. Each place had enough, so no trade was needed.", practice: "Estimate first, then check that your difference is close to your estimate.", lesson: "subtract-no-trade" },
    { type: "number", q: "Subtract 432 − 157.", answer: "275", operands: { operation: "subtract", left: 432, right: 157, result: 275 }, hint: "Start with the ones. If there are too few, trade one ten for ten ones.", idea: "After the ones, check the tens. A hundred can be traded for ten tens.", why: "432 − 157 = 275. Each trade changes the way the number is written, not its value.", practice: "Show each trade with a quick place-value drawing.", lesson: "subtract-trade" },
    { type: "number", q: "Subtract 574 − 238.", answer: "336", operands: { operation: "subtract", left: 574, right: 238, result: 336 }, hint: "Check the ones first, then the tens. Trade one unit of the next place when needed.", idea: "One ten is ten ones, and one hundred is ten tens. Use equal-value trades.", why: "574 − 238 = 336. The trades make enough smaller units to subtract.", practice: "Try one more subtraction and explain what you traded.", lesson: "subtract-trade" }
  ]
};
