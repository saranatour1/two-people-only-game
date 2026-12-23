/**
 * Everything the townspeople write on the forum. `by` is an id from
 * townspeople.ts. They never mention a name or a flat, because the whole town
 * reads along.
 */

export type Line = { by: string; text: string }
/** 1 when they vote for what they answer, -1 when they vote against it. */
export type Answer = Line & { vote: 1 | -1 }

/** What is on the forum when the first player opens it, oldest first. */
export const FIRST_POSTS: ReadonlyArray<
  Line & { score: number; answers: ReadonlyArray<Line> }
> = [
  {
    by: 'caretaker',
    text: 'I hate when people put yoghurt pots in the yellow bin with the lid still on. The lid is a different material. The lid has always been a different material.',
    score: 4,
    answers: [
      { by: 'student', text: 'You looked into my bin?' },
      { by: 'caretaker', text: 'I look into all the bins.' },
      { by: 'grandma', text: 'He does. I have the times.' },
    ],
  },
  {
    by: 'cyclist',
    text: 'I hate people who walk on the cycle path and then wave at me. That is not a greeting. That is evidence.',
    score: -3,
    answers: [
      { by: 'dogwalker', text: 'You rang your bell at my dog. He remembers.' },
      { by: 'cyclist', text: 'He was IN THE LANE.' },
    ],
  },
  {
    by: 'baker',
    text: 'I hate the word "bread-ish".',
    score: 11,
    answers: [
      { by: 'barista', text: 'We sell a bread-ish.' },
      { by: 'baker', text: 'I know what you sell, Mina.' },
    ],
  },
  {
    by: 'founder',
    text: 'I hate doors. Think about it. Every door is a meeting you did not plan. I am building something about this.',
    score: -8,
    answers: [
      { by: 'tinkerer', text: 'It is called a wall.' },
      { by: 'pharmacist', text: 'Have you slept?' },
    ],
  },
  {
    by: 'collector',
    text: 'I hate that someone sneezed in the card shop today. Near the display case. I am not saying who. It was a child.',
    score: 2,
    answers: [{ by: 'pharmacist', text: 'Gesundheit to the child.' }],
  },
  {
    by: 'gardener',
    text: 'I hate the neighbour’s hedge. One metre twenty-ONE since Tuesday.',
    score: 6,
    answers: [
      { by: 'caretaker', text: 'Photograph it next to a ruler.' },
      { by: 'gardener', text: 'I have an album.' },
    ],
  },
  {
    by: 'grandma',
    text: 'I hate curtains. What do people have to hide?',
    score: 9,
    answers: [
      { by: 'student', text: 'Hilde, please.' },
      { by: 'grandma', text: 'You had soup again. Eat something green.' },
    ],
  },
]

export type Topic = {
  id: string
  words: RegExp
  answers: ReadonlyArray<Answer>
}

/** What a rant can be about, in English or German. The first match counts most. */
export const TOPICS: ReadonlyArray<Topic> = [
  {
    id: 'partner',
    words:
      /\b(partner|boyfriend|girlfriend|husband|wife|room ?mates?|flat ?mates?|freund(in)?|mitbewohner(in)?|snor(es?|ing)|schnarch\w*)\b/i,
    answers: [
      {
        by: 'grandma',
        text: 'I was married for 41 years. Buy two blankets.',
        vote: 1,
      },
      {
        by: 'pharmacist',
        text: 'Earplugs, aisle two. Best thing I sell for love.',
        vote: 1,
      },
      {
        by: 'barista',
        text: 'Are they reading this right now? Blink twice.',
        vote: 1,
      },
      {
        by: 'founder',
        text: 'Have you tried a weekly retro with a shared board?',
        vote: -1,
      },
      {
        by: 'caretaker',
        text: 'Whoever it is, they also do not flatten their boxes.',
        vote: 1,
      },
    ],
  },
  {
    id: 'pets',
    words:
      /\b(cats?|kitt(y|en)s?|dogs?|pupp(y|ies)|pets?|litter|fur|katzen?|kater|hunde?|haustiere?)\b/i,
    answers: [
      {
        by: 'dogwalker',
        text: 'The animal is never the problem. I will leave it there.',
        vote: -1,
      },
      { by: 'grandma', text: 'Feed it. Whatever the question was.', vote: -1 },
      {
        by: 'gardener',
        text: 'It was in my beds again this morning. We looked at each other. I lost.',
        vote: 1,
      },
      {
        by: 'pharmacist',
        text: 'I still cannot sell you anything for a cat.',
        vote: 1,
      },
      {
        by: 'student',
        text: 'Post a picture or I am voting this down.',
        vote: -1,
      },
    ],
  },
  {
    id: 'bikes',
    words:
      /\b(bikes?|bicycles?|cycl(e|ing|ists?)|saddles?|fahrr(a|ä)d(er)?|rad(weg|fahrer))\b/i,
    answers: [
      { by: 'cyclist', text: 'Which model? Which lock? Which LANE?', vote: 1 },
      {
        by: 'caretaker',
        text: 'If it is about the one in the hallway: good.',
        vote: 1,
      },
      {
        by: 'dogwalker',
        text: 'Walking is free and nobody steals your saddle.',
        vote: 1,
      },
      {
        by: 'tinkerer',
        text: 'I have a bell from 1958. It still frightens people.',
        vote: 1,
      },
    ],
  },
  {
    id: 'rubbish',
    words:
      /\b(bins?|trash|rubbish|garbage|recycl\w*|bottles?|pfand|deposit|müll|tonnen?|flaschen?)\b/i,
    answers: [
      { by: 'caretaker', text: 'Finally, a serious post.', vote: 1 },
      {
        by: 'student',
        text: 'If there are bottles involved I can be there in four minutes.',
        vote: 1,
      },
      {
        by: 'grandma',
        text: 'I know who it was. I am waiting for them to say it themselves.',
        vote: 1,
      },
      {
        by: 'founder',
        text: 'My bin has an app. It is not talking to me.',
        vote: -1,
      },
    ],
  },
  {
    id: 'sleep',
    words:
      /\b(sleep\w*|asleep|awake|wak(e|es|ing)|alarms?|snooz\w*|tired|mornings?|schlaf\w*|wecker|müde|morgens?)\b/i,
    answers: [
      { by: 'baker', text: 'I get up at two. What is an alarm?', vote: -1 },
      { by: 'grandma', text: 'Your light says otherwise.', vote: -1 },
      {
        by: 'pharmacist',
        text: 'I have drops for that. The drops are chamomile. It is all chamomile.',
        vote: 1,
      },
      {
        by: 'dogwalker',
        text: 'Six o’clock is not early. Ask him. He is already at the door.',
        vote: -1,
      },
    ],
  },
  {
    id: 'housework',
    words:
      /\b(dish(es|washer)?|laundry|socks?|clean(ing|ed)?|vacuum\w*|kitchen|sink|fridge|shower\w*|bath(room)?|toilet|towels?|abwasch|geschirr|spülmaschine|wäsche|socken?|putzen|küche|kühlschrank|dusche|klo)\b/i,
    answers: [
      {
        by: 'caretaker',
        text: 'The drain in this building has seen things. Use a sieve.',
        vote: 1,
      },
      {
        by: 'student',
        text: 'I own one plate. The problem solved itself.',
        vote: 1,
      },
      {
        by: 'grandma',
        text: 'Whoever leaves it to soak is never coming back for it.',
        vote: 1,
      },
      {
        by: 'founder',
        text: 'My dishwasher sends me a weekly report. We are down 12 percent.',
        vote: -1,
      },
      {
        by: 'gardener',
        text: 'Let it grow for a week. Then it is a garden.',
        vote: -1,
      },
    ],
  },
  {
    id: 'noise',
    words:
      /\b(nois[ey]\w*|loud|music|neighbou?rs?|upstairs|drill\w*|party|parties|quiet|lärm|laut|nachbar\w*|musik|ruhe)\b/i,
    answers: [
      {
        by: 'caretaker',
        text: 'Quiet hours are from one to three. Read that again, slowly and quietly.',
        vote: 1,
      },
      {
        by: 'student',
        text: 'I am writing 200 pages about silence and I have heard none.',
        vote: 1,
      },
      {
        by: 'grandma',
        text: 'It stops at 22:40. Then it starts again at 22:55.',
        vote: 1,
      },
      {
        by: 'tinkerer',
        text: 'That was me. The radio gets one station and I will not turn it down.',
        vote: -1,
      },
    ],
  },
  {
    id: 'bread',
    words:
      /\b(bread|toast\w*|bakery|buns?|cake|breakfast|brot|brötchen|bäcker\w*|kuchen)\b/i,
    answers: [
      {
        by: 'baker',
        text: 'I am reading this. Everyone at the bakery is reading this.',
        vote: -1,
      },
      { by: 'grandma', text: 'In my day the bread hated you back.', vote: 1 },
      {
        by: 'pharmacist',
        text: 'That sounds like gluten. Everything does, to the internet.',
        vote: 1,
      },
    ],
  },
  {
    id: 'coffee',
    words: /\b(coffee|latte|espresso|oat|kaffee|hafermilch)\b|\bcaf[eé]/i,
    answers: [
      { by: 'barista', text: 'Say it to my foam.', vote: -1 },
      {
        by: 'baker',
        text: 'Coffee is what bread drinks. Leave it alone.',
        vote: -1,
      },
      {
        by: 'founder',
        text: 'I replaced coffee with a subscription. I am very tired.',
        vote: 1,
      },
    ],
  },
  {
    id: 'tech',
    words:
      /\b(ai|ki|chatbots?|computers?|phones?|apps?|updates?|passwords?|wi-?fi|internet|robots?|handys?|drucker|printers?|passw(o|ö)rt(er)?|wlan)\b/i,
    answers: [
      { by: 'founder', text: 'I showed this to my AI. It is hurt.', vote: -1 },
      {
        by: 'tinkerer',
        text: 'Mine has a dial. It has never once asked me to agree to anything.',
        vote: 1,
      },
      {
        by: 'pharmacist',
        text: 'I searched for this and now I have it.',
        vote: 1,
      },
      {
        by: 'student',
        text: 'My printer smells fear. This is known.',
        vote: 1,
      },
    ],
  },
  {
    id: 'cards',
    words:
      /\b(cards?|collect(or|ion|ing|s)?|binders?|karten|sammel\w*|sammlung)\b/i,
    answers: [
      {
        by: 'collector',
        text: 'Were they in sleeves? Answer the question.',
        vote: 1,
      },
      {
        by: 'tinkerer',
        text: 'I have a drawer for that. I have a drawer for the drawer.',
        vote: 1,
      },
      {
        by: 'student',
        text: 'That is six weeks of lunch in one envelope.',
        vote: 1,
      },
    ],
  },
  {
    id: 'money',
    words:
      /\b(money|rent|broke|prices?|expensive|euros?|wallet|tax(es)?|bills?|geld|miete|teuer|steuern?|preise?|rechnung(en)?)\b/i,
    answers: [
      {
        by: 'student',
        text: 'Twelve bottles is lunch. I am just putting that out there.',
        vote: 1,
      },
      {
        by: 'founder',
        text: 'Money is a mindset. Could you lend me some?',
        vote: -1,
      },
      {
        by: 'collector',
        text: 'Did you consider investing in something you can never touch?',
        vote: -1,
      },
      {
        by: 'baker',
        text: 'A roll was ten pfennigs. Then came toast.',
        vote: 1,
      },
    ],
  },
  {
    id: 'work',
    words:
      /\b(work(ing)?|jobs?|boss(es)?|shifts?|meetings?|office|flyers?|arbeit\w*|chef(in)?|schicht(en)?|büro)\b/i,
    answers: [
      {
        by: 'baker',
        text: 'I get up at two. Tell me more about your day.',
        vote: -1,
      },
      {
        by: 'pharmacist',
        text: 'I can write you a note, but it will say what it is.',
        vote: 1,
      },
      {
        by: 'barista',
        text: 'My boss is also my landlord and also my cousin. Go on.',
        vote: 1,
      },
      {
        by: 'founder',
        text: 'I fired myself last year. Best hire I ever made.',
        vote: -1,
      },
    ],
  },
  {
    id: 'trains',
    words:
      /\b(trains?|delay(s|ed)?|bus(es)?|station|railway|deutsche bahn|zug|züge|bahn(hof)?|verspätung(en)?)\b/i,
    answers: [
      {
        by: 'student',
        text: 'The next train to Hamburg is why I still live here.',
        vote: 1,
      },
      {
        by: 'tinkerer',
        text: 'The old signal box was never late. It was also never open.',
        vote: 1,
      },
      {
        by: 'cyclist',
        text: 'By bike you would be there by now. Sweaty, but there.',
        vote: 1,
      },
    ],
  },
  {
    id: 'weather',
    words:
      /\b(rain\w*|snow\w*|cold|weather|winter|summer|heat|regen|schnee|kalt|wetter|hitze)\b/i,
    answers: [
      {
        by: 'gardener',
        text: 'My pumpkin has feelings about this and I agree with her.',
        vote: 1,
      },
      {
        by: 'dogwalker',
        text: 'There is no bad weather. There is a wet dog, but that is different.',
        vote: -1,
      },
      {
        by: 'grandma',
        text: 'And you went out without a scarf. I saw.',
        vote: 1,
      },
    ],
  },
  {
    id: 'grandma',
    words:
      /\b(grandma|hilde|granny|oma|window|watch(ing|es)|spying|curtains?|fenster)\b/i,
    answers: [
      { by: 'grandma', text: 'I can see you typing this.', vote: -1 },
      {
        by: 'caretaker',
        text: 'She is an institution. Also a witness.',
        vote: -1,
      },
      {
        by: 'student',
        text: 'She waved at me once. I was in the shower.',
        vote: 1,
      },
    ],
  },
  {
    id: 'police',
    words:
      /\b(police|jail|prison|arrest(ed)?|cops?|fined|fines|stolen|thie(f|ves)|polizei|knast|gefängnis|geklaut|diebe?)\b/i,
    answers: [
      {
        by: 'grandma',
        text: 'I told the officer everything. He asked me to stop calling.',
        vote: 1,
      },
      {
        by: 'cyclist',
        text: 'They found my saddle. They did not find it interesting.',
        vote: 1,
      },
      {
        by: 'pharmacist',
        text: 'In my novels it is always the quiet one. You are very loud. Relax.',
        vote: 1,
      },
    ],
  },
]

/** For rants about anything else. */
export const ANY_ANSWERS: ReadonlyArray<Answer> = [
  { by: 'grandma', text: 'I wrote this down. Under your letter.', vote: 1 },
  { by: 'grandma', text: 'You will feel better after soup.', vote: 1 },
  {
    by: 'baker',
    text: 'Have you eaten? This reads like someone who has not eaten.',
    vote: 1,
  },
  { by: 'baker', text: 'Agreed. And also toast.', vote: 1 },
  {
    by: 'caretaker',
    text: 'Wrong section. This belongs under “stairwell”.',
    vote: -1,
  },
  {
    by: 'caretaker',
    text: 'Is this forbidden? If not, I will make a sign.',
    vote: 1,
  },
  {
    by: 'barista',
    text: 'I read this out loud in the café. Two people clapped.',
    vote: 1,
  },
  { by: 'barista', text: 'Mood.', vote: 1 },
  {
    by: 'founder',
    text: 'There is a market here. I have already made a logo.',
    vote: 1,
  },
  { by: 'founder', text: 'Unpopular opinion: this is a feature.', vote: -1 },
  { by: 'collector', text: 'How rare is it, though?', vote: -1 },
  {
    by: 'tinkerer',
    text: 'It worked in 1987. Then they improved it.',
    vote: 1,
  },
  { by: 'tinkerer', text: 'I can fix that. I can fix it louder.', vote: 1 },
  {
    by: 'dogwalker',
    text: 'He growled when I read him this. So yes.',
    vote: 1,
  },
  { by: 'cyclist', text: 'I ride past this every day. At speed.', vote: 1 },
  {
    by: 'pharmacist',
    text: 'Twice a day, after meals, and stop reading the comments.',
    vote: 1,
  },
  { by: 'student', text: 'Can I quote this in my thesis?', vote: 1 },
  {
    by: 'gardener',
    text: 'Pull it out by the root. This is my answer to most things.',
    vote: 1,
  },
]

/** For whoever writes from work or from a cell. */
export const FROM_WORK: ReadonlyArray<Answer> = [
  { by: 'caretaker', text: 'Posted during working hours. Noted.', vote: -1 },
  {
    by: 'baker',
    text: 'Some of us have both hands in dough right now. Some of us are typing.',
    vote: -1,
  },
]
export const FROM_JAIL: ReadonlyArray<Answer> = [
  { by: 'grandma', text: 'They let you keep the phone in there?', vote: 1 },
  {
    by: 'pharmacist',
    text: 'Chapter one: the suspect starts posting.',
    vote: 1,
  },
]

/** When a player argues with them. */
export const COMEBACKS: ReadonlyArray<Line> = [
  { by: 'grandma', text: 'I am 84. I have time.' },
  { by: 'grandma', text: 'That is not what I saw.' },
  {
    by: 'grandma',
    text: 'Your light was on until two. That is where this comes from.',
  },
  { by: 'baker', text: 'Come to the shop and say that to the rye.' },
  { by: 'baker', text: 'I will let this rest. Dough taught me that.' },
  { by: 'baker', text: 'You sound like sliced bread.' },
  {
    by: 'caretaker',
    text: 'There is a form for that. You will not like the form.',
  },
  {
    by: 'caretaker',
    text: 'I am printing this out and hanging it in the stairwell.',
  },
  { by: 'caretaker', text: 'Quiet hours also apply to typing.' },
  { by: 'barista', text: 'Your next foam cat is going to look so sad.' },
  { by: 'barista', text: 'Okay. Decaf for you.' },
  { by: 'barista', text: 'I am nodding, but not with my eyes.' },
  { by: 'founder', text: 'Love the energy. Wrong, but love the energy.' },
  {
    by: 'founder',
    text: 'My AI wrote four answers to this. I will spare you three. And the fourth.',
  },
  {
    by: 'founder',
    text: 'Let us take this offline. I do not know how, but let us.',
  },
  {
    by: 'collector',
    text: 'This comment is in mint condition and still worth nothing.',
  },
  { by: 'collector', text: 'I have two of those opinions already.' },
  { by: 'collector', text: 'Please hold your arguments by the edges.' },
  {
    by: 'tinkerer',
    text: 'In 1962 you would have needed a stamp to be this wrong.',
  },
  { by: 'tinkerer', text: 'I will answer when the modem is warm.' },
  {
    by: 'tinkerer',
    text: 'Have you tried switching yourself off and on again?',
  },
  {
    by: 'dogwalker',
    text: 'He is looking at your comment and he is considering it.',
  },
  { by: 'dogwalker', text: 'We walk at six. Come and say it then.' },
  { by: 'dogwalker', text: 'Sit.' },
  {
    by: 'cyclist',
    text: 'I read this at 34 kilometres an hour and still found the mistake.',
  },
  { by: 'cyclist', text: '*rings bell*' },
  { by: 'cyclist', text: 'You are drifting out of your lane again.' },
  { by: 'pharmacist', text: 'Side effects may include being wrong.' },
  { by: 'pharmacist', text: 'Drink some water and read it again.' },
  { by: 'pharmacist', text: 'I have a cream for this tone.' },
  { by: 'student', text: 'Source?' },
  {
    by: 'student',
    text: 'I would argue, but I have nine tabs of not writing my thesis open.',
  },
  { by: 'student', text: 'This will be so quiet once I live in Hamburg.' },
  {
    by: 'gardener',
    text: 'You are one centimetre too tall for this conversation.',
  },
  { by: 'gardener', text: 'The pumpkin disagrees, and she weighs 60 kilos.' },
  { by: 'gardener', text: 'I will trim my answer: no.' },
]

/**
 * What the town complains about after something happened in a flat, by the kind
 * of diary event. A feature with events of its own adds its kind here.
 */
export const RANTS_ABOUT: Readonly<Record<string, ReadonlyArray<Line>>> = {
  lost: [
    {
      by: 'grandma',
      text: 'I hate a lead with nothing on it. Somebody ran past my window with one, shouting a name. The name was asleep behind the bakery.',
    },
    {
      by: 'caretaker',
      text: 'I hate searches. If it is lost, it is lost quietly. After ten there are rules.',
    },
  ],
  insurance: [
    {
      by: 'caretaker',
      text: 'I hate the photo on my health insurance card. I was asked to look like myself. I did.',
    },
    {
      by: 'grandma',
      text: 'I hate waiting rooms. I go every Tuesday, for the company, and the company is terrible.',
    },
    {
      by: 'baker',
      text: 'I hate it when the Kasse writes that my health matters. I open at five. Come and say it at five.',
    },
  ],
  order: [
    {
      by: 'caretaker',
      text: 'I hate parcels. The courier rang every bell in the building again. EVERY bell.',
    },
    {
      by: 'grandma',
      text: 'I hate it when people order things. Four parcels this week. Nobody needs four of anything.',
    },
    {
      by: 'baker',
      text: 'I hate online shops. You cannot smell an online shop.',
    },
  ],
  shopping: [
    {
      by: 'caretaker',
      text: 'I hate the supermarket on Walsroder Straße. Two tills. One open. Since it was built.',
    },
  ],
  toe: [
    {
      by: 'grandma',
      text: 'I hate running in the house. You hear a thump, then an "ow", then hopping. Every evening. Walk.',
    },
  ],
  delivery: [
    {
      by: 'caretaker',
      text: 'I hate whoever leaves parcels in the stairwell. It is an escape route, not a shelf.',
    },
    {
      by: 'cyclist',
      text: 'I hate delivery vans. This one was parked on the cycle path with the hazard lights on, as if that were a spell.',
    },
  ],
  meal: [
    {
      by: 'grandma',
      text: 'I hate waste. Someone in this town serves their pet better fish than I had at my wedding, and it is still not good enough.',
    },
    {
      by: 'student',
      text: 'I hate that I smelled someone’s cat food today and thought: nice.',
    },
  ],
  toy: [
    {
      by: 'tinkerer',
      text: 'I hate modern pet toys. Give the animal a radio.',
    },
    {
      by: 'collector',
      text: 'I hate when people open things. Someone let a PET play with it. It was still in the box a minute ago.',
    },
  ],
  box: [
    {
      by: 'caretaker',
      text: 'I hate boxes that are not flattened. Somebody has one standing in their living room. With an animal in it. As if that counted.',
    },
    {
      by: 'collector',
      text: 'I hate people who throw away the box. The box is half the value.',
    },
  ],
  shift: [
    {
      by: 'gardener',
      text: 'I hate flyers. I have a sign that says no flyers. There was a flyer on the sign.',
    },
    {
      by: 'founder',
      text: 'I hate that people still go to work. In person. With their bodies.',
    },
  ],
  need: [
    {
      by: 'grandma',
      text: 'I hate hearing an animal complain through three walls. Somebody fill that bowl.',
    },
    {
      by: 'student',
      text: 'I hate meowing. It is in chapter four of my thesis now.',
    },
  ],
  home: [
    {
      by: 'caretaker',
      text: 'I hate moving days. There is a sofa-shaped scratch on the stairwell wall and nobody has a sofa-shaped answer.',
    },
    { by: 'grandma', text: 'I hate new neighbours. They come without cake.' },
  ],
  anger: [
    {
      by: 'grandma',
      text: 'I hate slammed doors. I had to turn my hearing aid UP to understand what it was about.',
    },
    {
      by: 'student',
      text: 'I hate other people’s arguments. They never finish them where I can hear it.',
    },
  ],
  care: [
    {
      by: 'barista',
      text: 'I hate the excuse “there is a cat on my lap”. I hate it because it is a good one.',
    },
  ],
  death: [
    {
      by: 'pharmacist',
      text: 'I hate it when people die and come back and do not even bring the prescription.',
    },
  ],
  obsessions: [
    {
      by: 'collector',
      text: 'I hate beginners. They buy one thing and suddenly there is competition.',
    },
  ],
  people: [
    {
      by: 'barista',
      text: 'I hate small talk. Someone told me about the weather today and I was in it.',
    },
  ],
  police: [
    {
      by: 'grandma',
      text: 'I hate it when the police come and park where I cannot see the door.',
    },
    {
      by: 'cyclist',
      text: 'I hate that they send two officers for noise and a form for my saddle.',
    },
  ],
  sleep: [
    { by: 'baker', text: 'I hate people who sleep in. It was already seven.' },
  ],
  doner: [
    {
      by: 'student',
      text: 'I hate what a döner costs now. I remember three fifty. I am twenty-four.',
    },
    {
      by: 'cyclist',
      text: 'I hate garlic sauce in other people. I overtook someone today and could tell.',
    },
    {
      by: 'caretaker',
      text: 'I hate foil in the paper bin. The döner was good. The foil was a disappointment.',
    },
  ],
  tax: [
    {
      by: 'founder',
      text: 'I hate taxes. I moved my office to the sofa for them. Now the sofa has a doorbell.',
    },
    {
      by: 'grandma',
      text: 'I hate tax returns. Page one asks who I am. If they do not know that, who have I been paying?',
    },
  ],
  repair: [
    {
      by: 'caretaker',
      text: 'I hate plumbers. He turned ONE screw. I have the same screwdriver.',
    },
  ],
  trash: [
    {
      by: 'caretaker',
      text: 'I hate receipts in the paper bin. A receipt is not paper. It only looks like paper. That is how it gets you.',
    },
    {
      by: 'grandma',
      text: 'I hate five bins. We had one stove and everything went in it.',
    },
  ],
  trouble: [
    {
      by: 'cyclist',
      text: 'I hate thieves. Three locks, and what do they respect? Nothing.',
    },
    {
      by: 'caretaker',
      text: 'I hate water that is where it should not be. I have a mop and I have a list.',
    },
  ],
  family: [
    {
      by: 'grandma',
      text: 'I hate weddings I hear about afterwards. I own a hat for this.',
    },
    {
      by: 'founder',
      text: 'I hate tax classes. I have been in class I so long that they should name it after me.',
    },
  ],
  benefits: [
    {
      by: 'tinkerer',
      text: 'I hate forms. Box 14 asks for the number from box 15. Box 15 says: see box 14.',
    },
    {
      by: 'dogwalker',
      text: 'I hate that Bismarck does not count as a dependant. Who do they think he depends on?',
    },
  ],
  walkies: [
    {
      by: 'dogwalker',
      text: 'I hate people who hold a lead like a handbag. The animal can tell.',
    },
    {
      by: 'gardener',
      text: 'I hate paw prints. They go in. They do not come out. What does it DO in there?',
    },
  ],
}

/** For players who are angry but do not know at what yet. */
export const SOMETHING_TO_HATE: ReadonlyArray<string> = [
  'I hate people who clap when the plane lands.',
  'I hate “we need to talk”. Then talk.',
  'I hate wet socks. Not water, not socks. Wet socks.',
  'I hate when someone puts the empty milk back in the fridge.',
  'I hate the last sip of any drink.',
  'I hate group photos. Nobody has ever been ready.',
  'I hate stickers on fruit. I know it is an apple.',
  'I hate chairs that are only for clothes. I own two.',
  'I hate escalators that have stopped. They make me walk wrong.',
  'I hate voice messages over one minute. That is a podcast.',
  'I hate it when the cat likes my partner more. Today it was obvious.',
  'I hate the plastic film on new things. I also hate removing it too early.',
  'I hate people who say “no offence” first.',
  'I hate opening an envelope with a window.',
  'I hate duvet covers. I was inside one for ten minutes today.',
]
