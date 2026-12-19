/**
 * Questions of the day. Ids are stored with answers, so never rename one.
 * New questions can go anywhere in the list.
 */

export type QuestionKind = 'light' | 'deep' | 'memory' | 'future' | 'playful';

export type Question = { id: string; kind: QuestionKind; text: string };

const q = (id: string, kind: QuestionKind, text: string): Question => ({ id, kind, text });

// prettier-ignore
export const QUESTIONS: Question[] = [
  // light
  q('perfect-sunday', 'light', 'What does your perfect lazy Sunday look like, hour by hour?'),
  q('comfort-food', 'light', 'What’s your ultimate comfort food, and who used to make it for you?'),
  q('song-on-repeat', 'light', 'Which song have you had on repeat lately, and why that one?'),
  q('small-joy', 'light', 'What small thing made you smile today?'),
  q('hidden-talent', 'light', 'What’s a skill you have that most people don’t know about?'),
  q('dream-job-kid', 'light', 'What did you want to be when you were seven?'),
  q('favourite-smell', 'light', 'Which smell instantly makes you feel at home?'),
  q('weekend-plan', 'light', 'If this weekend had no plans at all, what would you do?'),
  q('best-meal', 'light', 'What’s the best meal you’ve ever eaten, and where was it?'),
  q('morning-or-night', 'light', 'Morning person or night owl, honestly? What’s the best hour of your day?'),
  q('happy-place', 'light', 'Where is your happy place, real or imagined?'),
  q('guilty-pleasure', 'light', 'What’s your most guilty-pleasure film, show or song?'),
  q('cosy-item', 'light', 'What’s the cosiest thing you own?'),
  q('season', 'light', 'Which season suits you best, and what do you love about it?'),
  q('recent-laugh', 'light', 'What’s the last thing that made you properly laugh?'),
  q('treat-yourself', 'light', 'How do you like to treat yourself after a hard week?'),
  q('book-film', 'light', 'Which book or film do you wish you could experience again for the first time?'),
  q('collect', 'light', 'If you had to start collecting something, what would it be?'),
  q('city-live', 'light', 'Which city would you love to live in for a year?'),
  q('teach-class', 'light', 'If you taught a one-hour class on anything, what would it be?'),

  // deep
  q('feel-loved', 'deep', 'What’s something I do that makes you feel really loved?'),
  q('proud-of', 'deep', 'What are you most proud of from this past year?'),
  q('need-more', 'deep', 'What’s one thing you’d love a bit more of from me this month?'),
  q('scared-of', 'deep', 'What’s something you’re a little scared of right now?'),
  q('changed-mind', 'deep', 'What’s something you’ve changed your mind about in the last few years?'),
  q('hard-day-help', 'deep', 'On a hard day, what helps you most: space, a hug, advice or a distraction?'),
  q('grateful-today', 'deep', 'What are you grateful for today, big or small?'),
  q('family-value', 'deep', 'Which value from your family do you want to keep, and which would you leave behind?'),
  q('recharge', 'deep', 'What recharges you when you’re running low?'),
  q('misunderstood', 'deep', 'When do you feel most misunderstood?'),
  q('younger-self', 'deep', 'What would you tell your younger self about love?'),
  q('appreciate-unsaid', 'deep', 'What do you appreciate about me that you’ve never said out loud?'),
  q('stress-signs', 'deep', 'How can I tell when you’re stressed, even if you don’t say it?'),
  q('felt-close', 'deep', 'When did you last feel really close to me?'),
  q('apology', 'deep', 'What makes an apology feel real to you?'),
  q('alone-time', 'deep', 'How much time alone do you need to feel like yourself?'),
  q('friendship', 'deep', 'Which friend has shaped you most, and how?'),
  q('worry-less', 'deep', 'What do you wish you worried about less?'),
  q('home-means', 'deep', 'What does “home” mean to you?'),
  q('kindness', 'deep', 'What’s the kindest thing a stranger has ever done for you?'),
  q('growing-up', 'deep', 'What part of growing up do you think about most?'),
  q('strength', 'deep', 'What do you think is my biggest strength? And yours?'),
  q('love-language', 'deep', 'Words, time, touch, help or gifts: which says “I love you” loudest to you?'),
  q('rough-patch', 'deep', 'What’s helped us most when things were hard between us?'),
  q('feel-safe', 'deep', 'When do you feel safest with me?'),

  // memory
  q('first-impression', 'memory', 'What was your very first impression of me?'),
  q('knew-it', 'memory', 'When did you first know this was something special?'),
  q('best-day', 'memory', 'What’s been our best day together so far?'),
  q('funniest-moment', 'memory', 'What’s the funniest thing that’s happened to us?'),
  q('first-date-detail', 'memory', 'What’s one detail from our first date you still remember?'),
  q('favourite-photo', 'memory', 'Which photo of us is your favourite, and why?'),
  q('childhood-memory', 'memory', 'What’s a happy childhood memory you haven’t told me yet?'),
  q('proud-of-us', 'memory', 'When were you most proud of us as a team?'),
  q('trip-memory', 'memory', 'Which trip or day out together would you relive tomorrow?'),
  q('song-of-us', 'memory', 'Which song will always remind you of us?'),
  q('first-fight', 'memory', 'What did we learn from our first real disagreement?'),
  q('inside-joke', 'memory', 'Which inside joke of ours is your favourite?'),
  q('missed-most', 'memory', 'When have you missed me the most?'),
  q('surprised-me', 'memory', 'When have I surprised you the most?'),
  q('school-days', 'memory', 'What were you like at fifteen?'),

  // future
  q('next-trip', 'future', 'Where should our next trip be, and what’s the first thing we do there?'),
  q('five-years', 'future', 'Where do you see us in five years? Describe a normal Tuesday.'),
  q('learn-together', 'future', 'What’s something you’d love us to learn together?'),
  q('dream-home', 'future', 'Describe our dream home in three details.'),
  q('tradition', 'future', 'What tradition would you love us to start?'),
  q('this-year', 'future', 'What’s one thing we should definitely do together this year?'),
  q('old-us', 'future', 'What do you imagine we’re like when we’re eighty?'),
  q('goal-support', 'future', 'What’s a goal of yours I can help with?'),
  q('next-month', 'future', 'What are you most looking forward to next month?'),
  q('adventure', 'future', 'What’s the most adventurous thing you’d want to try with me?'),
  q('pet', 'future', 'If we got a pet, what would it be and what would we name it?'),
  q('skill-year', 'future', 'What skill do you want to get better at this year?'),
  q('perfect-anniversary', 'future', 'Plan our perfect anniversary, money no object.'),
  q('bucket-one', 'future', 'What’s one thing on your bucket list I don’t know about?'),
  q('weekend-away', 'future', 'If we had a long weekend away next month, where would we go?'),

  // playful
  q('superpower', 'playful', 'Which superpower would you pick, and how would you use it on a Monday?'),
  q('zombie', 'playful', 'Zombie apocalypse: what’s each of our roles in the survival team?'),
  q('desert-island', 'playful', 'Three things on a desert island (I don’t count). Go.'),
  q('film-of-us', 'playful', 'If our story were a film, what genre would it be, and who plays us?'),
  q('animal', 'playful', 'Which animal am I most like? Explain yourself.'),
  q('lottery', 'playful', 'We win the lottery tomorrow. What’s the first silly thing you buy?'),
  q('time-travel', 'playful', 'One day in any decade of history. Which one?'),
  q('signature-dish', 'playful', 'If we opened a restaurant, what’s on the menu?'),
  q('reality-show', 'playful', 'Which reality show would we win, and which would we be terrible at?'),
  q('swap-lives', 'playful', 'If we swapped lives for a day, what’s the first thing you’d do as me?'),
  q('emoji', 'playful', 'Describe your week in three emojis.'),
  q('karaoke-song', 'playful', 'What’s your go-to karaoke song, and what should our duet be?'),
  q('weird-food', 'playful', 'What’s the weirdest food combination you secretly love?'),
  q('mascot', 'playful', 'If our relationship had a mascot, what would it be?'),
  q('famous-for', 'playful', 'What would you be famous for, if you were famous?'),
  q('unpopular-opinion', 'playful', 'What’s your most unpopular opinion?'),
  q('haunted', 'playful', 'Would you spend a night in a haunted house for a lot of money? How much?'),
  q('alien', 'playful', 'An alien asks you to explain us. What do you say?'),
  q('theme-song', 'playful', 'What would your entrance theme song be?'),
  q('perfect-pizza', 'playful', 'Design the perfect pizza. Defend every topping.'),
];

export const KIND_LABEL: Record<QuestionKind, string> = {
  light: 'Easy one',
  deep: 'A deeper one',
  memory: 'Memory lane',
  future: 'Dreaming ahead',
  playful: 'Just for fun',
};

export const questionById = (id: string) => QUESTIONS.find((x) => x.id === id) ?? null;

/** Small stable hash, so a couple's questions run in their own order. */
function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * The question for a day (YYYY-MM-DD). Both of you get the same one; it
 * steps through the whole list before repeating, starting at a point picked
 * by your couple id so different couples see different questions.
 */
export function questionFor(day: string, coupleId: string, list: Question[] = QUESTIONS) {
  const dayNumber = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  const start = hash(coupleId) % list.length;
  // A step coprime with the length visits every question once per cycle.
  let step = 7;
  while (gcd(step, list.length) !== 1) step++;
  return list[(((start + dayNumber * step) % list.length) + list.length) % list.length]!;
}

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}
