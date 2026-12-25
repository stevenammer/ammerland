
(function (root) {
  var GROWNUP = "Ask a grown-up if Nova seems hurt or scared.";

  var FEELINGS = [
    {
      id: "green", color: "green", emoji: "🟢", title: "Green: happy and relaxed",
      lead: "This is the dog we are looking for.",
      signs: ["Her mouth is open and relaxed.", "She is lying down and settled.", "Her body is loose and relaxed.", "Her eyes look soft and relaxed."],
      todo: "Green means Nova is okay."
    },
    {
      id: "yellow", color: "yellow", emoji: "🟡", title: "Yellow: careful, a little worried",
      lead: "Yellow means stressed out. Nova is trying to say, \"I just want to get away.\"",
      signs: ["Ears pinned back.", "Leaning away. She wants to stay away.", "Crouching low.", "Whale eye: you can see the white parts of her eyes.", "Paws tucked back."],
      todo: "Give her space. Yellow can turn into red."
    },
    {
      id: "red", color: "red", emoji: "🔴", title: "Red: stay away",
      lead: "This dog is not okay with you being close.",
      signs: ["Stiff body.", "Stiff, rigid tail.", "Ears up straight.", "A hard stare, like she will not look away."],
      todo: "Stay away. Get a grown-up. Do not pet or go near a red dog."
    }
  ];

  var FEELING_EXTRAS = [
    {
      id: "playbow", color: "blue", emoji: "🐶", title: "Play bow: \"Let's play!\"",
      lead: "A play bow is a friendly invitation.",
      signs: ["She is saying, \"Hey, I'm friendly. I want to play with you right now.\"", "That is a great sign."],
      todo: ""
    },
    {
      id: "normal", color: "teal", emoji: "💨", title: "Things that can fool you",
      lead: "Not every dog shows feelings the same way.",
      signs: [
        "Panting after a walk is normal. Dogs cannot sweat, so panting is how Nova cools down.",
        "Open mouth does not always mean happy. If her ears are pinned back and her body is stiff, she is stressed, even with her mouth open.",
        "Some dogs have floppy ears. Floppy ears can hide stress, because they do not stand up straight.",
        "If the hair on her back stands up, she is very awake and worked up. She could be excited or stressed. It can be either one."
      ],
      todo: ""
    }
  ];

  var WARNINGS = {
    id: "warnings", color: "yellow", emoji: "⚠️", title: "Nova's own warning signs",
    lead: "Nova warns first. When we listen, nobody gets hurt.",
    signs: [
      "Growling.",
      "Showing her teeth.",
      "Getting up when someone hugs her around the neck."
    ],
    todo: "Each one means, \"I don't like this.\" The trainer said Nova is not being bad. She is telling you her limit, so we do not punish her for it."
  };

  var BOUNDARIES = {
    id: "boundaries", color: "purple", emoji: "💜", title: "Respect Nova's boundaries",
    lead: "A boundary is a line that says, \"Stop, this is too much.\"",
    steps: [
      "Do not hug Nova around the neck.",
      "Give her space when she wants space.",
      "Move slowly. No sudden movements.",
      "If she growls or shows teeth, stop and tell a grown-up.",
      "Never get mad at her for growling. A growl is her way of talking."
    ],
    story: "Think of your favorite picture book. If you told your little brother \"don't mess with that\" and he kept going, you would make him stop. A growl is Nova's version of that. If nobody listens to her warning, she may have to do something bigger. We do not want that. So we listen the first time.",
    from: "From class on Sep 21"
  };

  var LESSONS = [
    {
      id: "marker", emoji: "✅", title: "The word \"Yes\"",
      why: "\"Yes\" tells Nova, \"You did it right! A treat is coming.\"",
      steps: [
        "Your marker word is \"Yes\". It means she did something good and a reward is coming.",
        "Wait for Nova to do something right, like looking at you.",
        "Say \"Yes\" the instant she does it.",
        "Then give the treat. Yes first, treat second.",
        "Do not use \"good girl\" as the marker. People say \"good girl\" even when a dog is jumping on them. \"Yes\" only means the right thing."
      ],
      treat: "Say \"Yes\" the second she does it right. Treat comes right after.",
      practice: "The trainer did not give a time for this one. Use the 5-minute timer below.",
      success: "You say \"Yes\" at the right moment every time, and the treat always follows.",
      ifStuck: "Say \"Yes\" faster. It has to be the very moment she does it. You can ask Juliana to watch you at the next class.",
      from: "From class on Sep 21",
      safety: "Say \"Yes\" calmly. " + GROWNUP
    },
    {
      id: "focus", emoji: "👀", title: "Focus (or Look)",
      why: "Focus means Nova looks up at your eyes. It also helps on walks, because she checks in with you.",
      steps: [
        "Pinch a treat between your thumb and your middle finger. Your pointer finger sticks up.",
        "Hold it in front of Nova's nose.",
        "Say your word one time: \"Focus\" or \"Look\". Your family picks one word.",
        "Bring the treat up between your eyes, so she looks up.",
        "The second she looks at your eyes, say \"Yes\".",
        "Now the treat goes to her."
      ],
      treat: "\"Yes\" the moment she looks at your eyes. Treat goes to her after Yes.",
      practice: "The trainer did not give a time. Use the 5-minute timer. Try it sitting, standing, in a chair, and in different places.",
      success: "Nova looks at your eyes when you say your word. It is not a staring contest. A quick look is all you need.",
      ifStuck: "If she does not look, clap your hands or make a noise so she looks up. Then say \"Yes\" and give the treat. Do not say the word again and again.",
      from: "From class on Sep 21",
      safety: "Do not put your face right in her space. If she backs away, give her room. " + GROWNUP
    },
    {
      id: "sit", emoji: "🐕", title: "Sit",
      why: "Sit works with a hand signal and one spoken word.",
      steps: [
        "Hold a treat in front of Nova's nose.",
        "Slowly move the treat up over her head. Keep your hand near your face so she looks at you, not down at the treat.",
        "Say \"Sit\" one time.",
        "The moment she sits, say \"Yes\".",
        "Then give the treat."
      ],
      treat: "\"Yes\" the instant she sits. Treat comes right after.",
      practice: "The trainer did not give a time. Use the 5-minute timer.",
      success: "Nova sits the first time you ask, when you use your hand signal and say Sit once.",
      ifStuck: "Say the word only one time. Repeating teaches her to wait for the 20th time. If she is not looking, clap or make a noise, then try again. You can say \"Look\" first, then \"Sit\".",
      from: "From class on Sep 21",
      safety: GROWNUP
    },
    {
      id: "touch", emoji: "🖐️", title: "Touch (or Boop)",
      why: "Touch means Nova bumps your hand with her nose. The trainer said it can bring a dog back when other words do not work.",
      steps: [
        "Hold one hand out flat, by your side. Nothing in it.",
        "Say \"Touch\" (or \"Boop\") one time.",
        "When her nose bumps your hand, say \"Yes\".",
        "Give the treat from your other hand.",
        "Stay where you are. Nova comes to your hand. You do not walk to her."
      ],
      treat: "\"Yes\" the second her nose touches. Treat comes from the other hand.",
      practice: "Short tries with the 5-minute timer. Puppy ping pong is about 15 minutes, before bed.",
      success: "Nova comes to your flat hand and boops it with her nose, and you did not walk to her.",
      ifStuck: "Do something to get her attention so she wants to come to your hand. The trainer said anything that gets her attention is okay. Then try again.",
      bonus: "Puppy ping pong: two people stand far apart. One calls \"Touch\", Nova runs over and boops. Then the other person calls \"Touch\". Back and forth for about 15 minutes before bed. The trainer said this wears her out. Touch also helps if she stops on a walk and will not move.",
      from: "From class on Sep 28",
      safety: "Do not walk over to her. She should come to you. That is what makes Touch work as a come-back. " + GROWNUP
    },
    {
      id: "jumping", emoji: "🦘", title: "When Nova jumps on you",
      why: "Jumping is how Nova asks for you. Pushing her down or saying \"off\" gives her what she wants: you.",
      steps: [
        "When Nova jumps up, turn your back.",
        "Do not talk to her. Do not look at her.",
        "When all four paws are on the floor, turn around and pet her.",
        "If her paws come up again, turn your back again.",
        "If she keeps jumping on your back or runs around to your front, walk out of the room.",
        "Stay out for 30 seconds, then come back in."
      ],
      treat: "The reward is you. Pet her only when four paws are on the floor.",
      practice: "All day, every time she jumps. It takes lots of tries and that is normal.",
      success: "Nova keeps four paws on the floor to get you back.",
      ifStuck: "Do not push her, and do not say \"down\" or \"off\". Even that is attention. Walk out for 30 seconds. Never longer than 30 seconds, or she will not know why you left.",
      from: "From class on Sep 21",
      safety: "A grown-up decides about timeouts. A timeout never uses the crate, because the crate is her safe place. " + GROWNUP
    },
    {
      id: "biting", emoji: "🧸", title: "Puppy biting",
      why: "A toy is an okay thing to chew. Arms and hands are not.",
      steps: [
        "Hide toys all around the house: under couch cushions, under pillows, anywhere. Then one is always close.",
        "When Nova tries to bite you, say \"no\" or \"uh-uh\".",
        "Grab a toy and give it to her instead.",
        "You are not rewarding the biting. You are showing her what she can chew.",
        "If she ignores the toy and still goes for you, walk out of the room for 30 seconds.",
        "Come back in."
      ],
      treat: "No treat for biting. She gets a toy to chew instead.",
      practice: "All day. The trainer said you might get up and walk away many times in one day. It takes lots of repeating and patience, and then it clicks.",
      success: "Nova chews the toy instead of your hand.",
      ifStuck: "Keep going. Lots of repetition is normal. Walk out for 30 seconds each time she skips the toy and bites.",
      from: "From class on Sep 21",
      safety: GROWNUP
    },
    {
      id: "petting", emoji: "✋", title: "When people want to pet Nova",
      why: "You are Nova's biggest helper. Nova cannot say \"no\", so you say it for her. Saying no is okay.",
      steps: [
        "Watch for people who might want to pet Nova.",
        "Put your hand up flat, like \"stop\". Do it right away, even while they are still asking.",
        "Say, \"We're in training right now.\" Or say, \"She's not up for it today, maybe later.\"",
        "Want to let them say hello? Hold a treat in your fist and put your fist down so Nova can sniff it. The treat stays in your fist.",
        "Only if Nova is calm, let the person say hello. After the hello, she gets the treat.",
        "If she is not calm, the hello is over. Say thank you and end the chat."
      ],
      treat: "The treat stays in your fist until the hello is finished. Nova gets it only if she stayed calm.",
      practice: "Practice with your family. One person pretends to be the stranger. The trainer said it feels silly, like acting in a play, even for grown-ups.",
      success: "You put your hand up in time, say your words, and Nova stays calm.",
      ifStuck: "If a person does not ask and goes to pet Nova: put your hand up and step in between the person and Nova. Then say, \"She's really not up for it right now.\" End the chat and walk away.",
      from: "From class on Sep 28",
      safety: "A grown-up decides who can say hello. If Nova seems stressed, the answer is no. " + GROWNUP
    },
    {
      id: "door", emoji: "🚪", title: "Door dash",
      why: "Nova tries to run out the door when it opens.",
      steps: [
        "Put Nova's leash on before the door opens.",
        "If you can, put a baby gate in front of the door so she cannot charge out.",
        "If she does get out, do not chase her. Chasing turns into a game for her.",
        "Practice Touch. The trainer said Touch is what brought back a dog that ran out the door."
      ],
      treat: "When she comes back to Touch: \"Yes\", then treat.",
      practice: "Every time someone uses the door. Touch practice goes with the 5-minute timer.",
      success: "Nova stays inside, and if she gets out she comes back to you.",
      ifStuck: "The trainer said she will teach more ways to get her back. Ask Juliana at the next class.",
      from: "From class on Sep 21 and Sep 28",
      safety: GROWNUP
    },
    {
      id: "floor", emoji: "🧦", title: "Toys on the floor",
      why: "Nova chews things left on the floor. The best fix is to stop it before it starts.",
      steps: [
        "Pick up toys and put them where they belong.",
        "If there is a room Nova cannot go into, keep kids' toys in there.",
        "If she grabs something, do not chase her. It turns into a game.",
        "Trade: show her one of her own toys instead."
      ],
      treat: "Her own toy is the trade. No chase.",
      practice: "Every day. Pick up before she gets to it.",
      success: "Fewer things on the floor for Nova to grab.",
      ifStuck: "Pick up faster. The trainer said the way to stop something is to prevent it.",
      from: "From class on Sep 21",
      safety: GROWNUP
    },
    {
      id: "digging", emoji: "🏖️", title: "Digging box",
      why: "Digging is a normal dog thing. Give Nova one place where digging is allowed.",
      steps: [
        "Get a kiddie pool.",
        "Put sand in it.",
        "Hide treats in the sand.",
        "Let Nova dig. This is the one place she is allowed to dig."
      ],
      treat: "The treats hidden in the sand are the reward.",
      practice: "The trainer did not give a time. Play whenever you like.",
      success: "Nova digs in the pool, not under the fence or in the flowers.",
      ifStuck: "Ask Juliana at the next class.",
      from: "From class on Sep 21",
      safety: GROWNUP
    },
    {
      id: "walks", emoji: "🦮", title: "Walks with the Easy Walk harness",
      why: "The Easy Walk harness turns Nova around when she pulls.",
      steps: [
        "A grown-up helps put the harness on. It goes over her head and across her shoulders. The strap sits in front of her chest and clips there.",
        "Start walking.",
        "If Nova pulls forward, the harness spins her to the side.",
        "Then walk the other way.",
        "Walk at a slower pace. A slower pace means she will not get spun around."
      ],
      treat: "The trainer did not talk about treats on walks. She said to let the harness do the work.",
      practice: "Every walk.",
      success: "Nova walks slower and pulls less.",
      ifStuck: "Use Focus on walks. She learns to check in with you instead of pulling.",
      from: "From class on Sep 21",
      safety: "A grown-up decides about buying a harness. The trainer said families do not have to, and you can try one on first. " + GROWNUP
    },
    {
      id: "hvtreat", emoji: "🍗", title: "High-value treats: only for special practice",
      why: "Nova gets bored of the same treat. A special treat works better, like going out for a steak instead of having chicken and broccoli every night.",
      steps: [
        "Pick one extra-special treat. The trainer uses freeze-dried chicken.",
        "Keep it only for special practice.",
        "Use it when Nova sees a person or a dog and stays quiet.",
        "Say \"Yes\" the second she is quiet, then give the chicken.",
        "Do not give it at home for a plain sit."
      ],
      treat: "\"Yes\" when she stays quiet, then the special treat.",
      practice: "Only when you see a person or a dog.",
      success: "Nova sees a person or a dog, stays quiet, and gets chicken.",
      ifStuck: "If treats stop working, try a different treat. Dogs like variety.",
      from: "From class on Sep 21",
      safety: GROWNUP
    },
    {
      id: "kibble", emoji: "🥣", title: "Use part of her kibble for training",
      why: "Nova can work for her dinner. Treats are her paycheck. Would you work for free?",
      steps: [
        "At mealtime, give Nova half of her food.",
        "Put the other half in a baggie.",
        "Use that half as training treats.",
        "It is okay to give lots of treats when you are training."
      ],
      treat: "Treats come right after \"Yes\".",
      practice: "Any time you train.",
      success: "You have treats ready, and Nova works for her food.",
      ifStuck: "If it feels like you are giving too many treats, use more of her kibble. The trainer said that is fine.",
      from: "From class on Sep 21",
      safety: GROWNUP
    }
    ,
    {
      id: "feet", cls: 3, emoji: "👟", title: "Feet together means sit",
      why: "This is an environmental cue. When your feet are together, Nova learns that means sit. It helps on walks.",
      steps: [
        "Put your feet together and stand still. Try it at a street corner when a car is coming.",
        "Pause. Give Nova a moment to think.",
        "If she does not sit, a grown-up helps her.",
        "When she sits, say \"Yes\".",
        "Then give the treat."
      ],
      treat: "\"Yes\" the second she sits. Treat comes right after.",
      practice: "The trainer said short practice works: about 15 minutes, a couple of times a day.",
      success: "Any time your feet are together, Nova sits.",
      ifStuck: "Give her a moment to think. If she still does not sit, a grown-up helps her.",
      from: "From class on Oct 5",
      safety: "A grown-up helps near streets and cars. " + GROWNUP
    },
    {
      id: "wait", cls: 3, emoji: "✋", title: "Wait at the door",
      why: "Wait is one of the three hard things in class (wait, down and stay). The trainer said it is like a hard math problem nobody taught you yet, so Nova needs lots of practice. A grown-up helps.",
      steps: [
        "A grown-up helps with Wait.",
        "Start at a bedroom door. Tell Nova \"Wait\".",
        "Step through the door while she stays.",
        "Say your release word. Now she is free.",
        "Keep the wait short at first.",
        "Move to the front door only when she has got it. Before a walk, check there are no dogs out front, then say the release word."
      ],
      treat: "The trainer did not give treat timing for Wait. The release word is when she is free.",
      practice: "She needs lots of practice. Short practice works: about 15 minutes, a couple of times a day.",
      success: "Nova stays while you step through the door, and moves only after the release word.",
      ifStuck: "Keep the wait short and practice more. The trainer said she needs lots of practice. A grown-up helps.",
      from: "From class on Oct 5",
      safety: "Check there are no dogs out front before you open the front door for a walk. " + GROWNUP
    },
    {
      id: "backdoor", cls: 3, emoji: "🌳", title: "Back door manners",
      why: "Waiting at the back door is a good-manners habit.",
      steps: [
        "Go to the back door with Nova.",
        "Say \"Wait\".",
        "Open the door. Nova waits.",
        "Then she may go out."
      ],
      treat: "The trainer did not mention a treat for this one.",
      practice: "The trainer did not give a time.",
      success: "Nova waits at the open door until you say she may go out.",
      ifStuck: "Practice Wait at the bedroom door first, and ask Juliana at the next class.",
      from: "From class on Oct 5",
      safety: GROWNUP
    },
    {
      id: "race", cls: 3, emoji: "🏁", title: "The Race",
      why: "A game to play at home. Nova runs to her favorite spot.",
      steps: [
        "Use a driveway.",
        "Make a starting line.",
        "Make a finish line. It is Nova's favorite spot, where a reward is.",
        "Start at the starting line and let Nova go to the finish line.",
        "Go back to the starting line.",
        "Do it again."
      ],
      treat: "The reward waits at the finish line.",
      practice: "The trainer did not give a time.",
      success: "Nova goes to the finish line, and you both go back to the start and do it again.",
      ifStuck: "The trainer did not say. Ask Juliana at the next class.",
      from: "From class on Oct 5",
      safety: "A grown-up checks the driveway and the street first. " + GROWNUP
    },
    {
      id: "flathand", cls: 3, emoji: "🫳", title: "Treats on a flat hand",
      why: "If giving treats makes you a little nervous, use a flat hand so she cannot nibble your fingers.",
      steps: [
        "Put the treat in your flat hand.",
        "Hold your hand still.",
        "Let Nova come to it.",
        "She eats it off your flat hand. Fingers stay out of the way."
      ],
      treat: "The treat is on your flat hand. Nova comes to it.",
      practice: "The trainer did not give a time. She said it might take a few tries for Nova to learn what to do.",
      success: "Nova takes the treat off your flat hand without nibbling your fingers.",
      ifStuck: "It might take a few tries. Keep your hand flat and still, and wait for her to come to it.",
      from: "From class on Oct 5",
      safety: GROWNUP
    },
    {
      id: "jackpot", cls: 3, emoji: "🎰", title: "Jackpot!",
      why: "A jackpot is a bigger reward for something Nova did really well.",
      steps: [
        "Wait for Nova to do something really well.",
        "Say \"Yes\" the second she does it.",
        "Then give a jackpot, a bigger reward than usual."
      ],
      treat: "\"Yes\" first, then the bigger reward.",
      practice: "The trainer did not give a time.",
      success: "Nova gets a jackpot when she does something really well.",
      ifStuck: "The trainer did not say how big a jackpot is. Ask Juliana at the next class.",
      from: "From class on Oct 5",
      safety: GROWNUP
    }
  ];

  var HOMEWORK = [
    { cls: "Sep 21", text: "Pick the words your family will use for Focus (Focus or Look)." },
    { cls: "Sep 21", text: "Practice the \"Yes\" word, then the treat." },
    { cls: "Sep 21", text: "Practice Focus and Sit, saying each word one time." },
    { cls: "Sep 21", text: "When Nova jumps, turn your back. Pet her only when four paws are down." },
    { cls: "Sep 21", text: "When Nova bites, give her a toy. Hide toys around the house." },
    { cls: "Sep 21", text: "Leash on, and a baby gate if you can, before the door opens." },
    { cls: "Sep 21", text: "Pick up toys so Nova cannot get them." },
    { cls: "Sep 21", text: "Save the freeze-dried chicken for when she sees a person or a dog and stays quiet." },
    { cls: "Sep 21", text: "Use half of her kibble for training treats." },
    { cls: "Sep 28", text: "Practice Touch: flat hand, nothing in it, then treat from the other hand." },
    { cls: "Sep 28", text: "Practice puppy ping pong, about 15 minutes before bed." },
    { cls: "Sep 28", text: "Practice with your family: hand up and say \"We're in training right now.\"" },
    { cls: "Oct 5", text: "Put your feet together and let Nova sit. A grown-up helps if she does not." },
    { cls: "Oct 5", text: "Practice Wait at a bedroom door, with a grown-up. Keep it short at first." },
    { cls: "Oct 5", text: "Play the Race in the driveway." },
    { cls: "Oct 5", text: "Practice about 15 minutes, a couple of times a day." }
  ];

  var WEEKLY = [
    { id: "yes", label: "Yes + treat" },
    { id: "focus", label: "Focus / Look" },
    { id: "sit", label: "Sit" },
    { id: "touch", label: "Touch / Boop" },
    { id: "pingpong", label: "Puppy ping pong" },
    { id: "jump", label: "Four paws on the floor" },
    { id: "bite", label: "Toy instead of biting" },
    { id: "feet", label: "Feet together = sit" },
    { id: "wait", label: "Wait at the door" },
    { id: "race", label: "The Race" }
  ];

  var WINS = [
    { id: "yes", label: "Yes!" },
    { id: "focus", label: "Focus" },
    { id: "sit", label: "Sit" },
    { id: "touch", label: "Touch" },
    { id: "paws", label: "Four paws down" },
    { id: "toy", label: "Chewed a toy" },
    { id: "quiet", label: "Quiet when she saw a dog or person" },
    { id: "door", label: "Waited at the door" },
    { id: "feet", label: "Sat when feet were together" },
    { id: "race", label: "Ran the Race" },
    { id: "jackpot", label: "Jackpot moment" }
  ];

  
  var RANKS = [
    { min: 0,  emoji: "🐾", name: "Puppy Pal" },
    { min: 5,  emoji: "🦴", name: "Treat Helper" },
    { min: 15, emoji: "🎯", name: "Trick Coach" },
    { min: 35, emoji: "🌟", name: "Dog Whisperer" },
    { min: 60, emoji: "👑", name: "Nova's Head Trainer" }
  ];

  
  var BADGES = [
    { days: 2,  emoji: "🔥", name: "2 days in a row" },
    { days: 3,  emoji: "⚡", name: "3 days in a row" },
    { days: 5,  emoji: "🚀", name: "5 days in a row" },
    { days: 7,  emoji: "🏆", name: "7 days in a row" },
    { days: 14, emoji: "💎", name: "14 days in a row" }
  ];

  
  var QUEST_POOL = [
    { id: "yes", emoji: "✅", label: "Say Yes, then treat" },
    { id: "focus", emoji: "👀", label: "Practice Focus" },
    { id: "sit", emoji: "🐕", label: "Practice Sit" },
    { id: "touch", emoji: "🖐️", label: "Practice Touch" },
    { id: "feet", emoji: "👟", label: "Feet together, Nova sits" },
    { id: "wait", emoji: "✋", label: "Wait at a bedroom door" },
    { id: "backdoor", emoji: "🌳", label: "Wait at the back door" },
    { id: "race", emoji: "🏁", label: "Play the Race" },
    { id: "toy", emoji: "🧸", label: "Offer a toy instead of a hand" },
    { id: "paws", emoji: "🦘", label: "Pet only when four paws are down" }
  ];

  var CLASS3 = {
    id: "class3", emoji: "🎉", title: "Class 3 (Oct 5)", soon: false,
    text: "Class 3 is here! Six new cards are in Lessons. Look for the NEW tag.",
    comingNext: {
      title: "Coming next: Wait, Down and Stay",
      text: "The trainer said wait, down and stay are the three hard things. Only Wait was started in class 3 (see the Wait card). Down and Stay are coming next. A grown-up helps with these."
    },
    nextClass: "Next class: ask Mom or Dad where and when."
  };

  var D = {
    GROWNUP: GROWNUP,
    FEELINGS: FEELINGS, FEELING_EXTRAS: FEELING_EXTRAS, WARNINGS: WARNINGS, BOUNDARIES: BOUNDARIES,
    LESSONS: LESSONS, HOMEWORK: HOMEWORK, WEEKLY: WEEKLY, WINS: WINS, CLASS3: CLASS3,
    RANKS: RANKS, BADGES: BADGES, QUEST_POOL: QUEST_POOL
  };
  if (typeof module !== "undefined" && module.exports) module.exports = D;
  else root.NOVA = D;
})(typeof window !== "undefined" ? window : this);
