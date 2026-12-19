/**
 * Date ideas that ship with the app. Ids are stored with your answers, so
 * never rename one; retire an idea by deleting it (old answers are ignored).
 */

export type Where = 'home' | 'out' | 'apart';
export type Vibe =
  'cosy' | 'romantic' | 'silly' | 'adventure' | 'creative' | 'foodie' | 'active' | 'learn' | 'deep';
export type Length = 'quick' | 'evening' | 'day';
/** 0 free, 1 a little, 2 a treat. */
export type Cost = 0 | 1 | 2;

export type DateIdea = {
  id: string;
  emoji: string;
  title: string;
  detail: string;
  where: Where[];
  cost: Cost;
  vibes: Vibe[];
  length: Length;
};

const idea = (
  id: string,
  emoji: string,
  title: string,
  detail: string,
  where: string,
  cost: Cost,
  vibes: string,
  length: Length,
): DateIdea => ({
  id,
  emoji,
  title,
  detail,
  where: where.split(' ') as Where[],
  cost,
  vibes: vibes.split(' ') as Vibe[],
  length,
});

// One idea per line reads better than prettier's layout here.
// prettier-ignore
export const DATE_IDEAS: DateIdea[] = [
  // ------------------------------------------------------------ at home
  idea('blanket-fort', '🏰', 'Build a blanket fort', 'Every pillow you own, fairy lights, snacks, and a film watched from inside.', 'home', 0, 'cosy silly', 'evening'),
  idea('mystery-basket', '🧺', 'Mystery basket cook-off', 'Pick three ingredients for each other. 45 minutes on the clock, then a blind taste test.', 'home', 1, 'foodie silly', 'evening'),
  idea('portrait-swap', '🎨', 'Paint each other', 'Portraits, no peeking until you’re both done. The worst likeness gets framed.', 'home apart', 1, 'creative silly', 'quick'),
  idea('home-spa', '🛁', 'Spa night in', 'Face masks, a long bath, slow music and a ten-minute massage each.', 'home', 1, 'cosy romantic', 'evening'),
  idea('blind-tasting', '🍫', 'Blind tasting flight', 'Five chocolates, crisps or teas. Blindfold, score each one, guess which is which.', 'home apart', 1, 'foodie silly', 'quick'),
  idea('puzzle-album', '🧩', 'Jigsaw and an album', 'A 500-piece puzzle, and each of you picks an album to play while you work on it.', 'home', 1, 'cosy', 'evening'),
  idea('living-room-dance', '💃', 'Living room dance class', 'Follow a beginner salsa or swing video. Push the sofa back first.', 'home apart', 0, 'active silly', 'quick'),
  idea('time-capsule', '⏳', 'Make a time capsule', 'Letters to yourselves, a photo, three predictions. Seal it and pick the day to open it.', 'home', 0, 'deep romantic', 'evening'),
  idea('breakfast-in-bed', '🥞', 'Breakfast in bed', 'One cooks, one stays under the covers. Swap next weekend.', 'home', 1, 'cosy romantic', 'quick'),
  idea('karaoke-night', '🎤', 'Karaoke night', 'Duets only for the first three songs. Dramatic key changes encouraged.', 'home apart', 0, 'silly', 'evening'),
  idea('dream-house', '🏡', 'Draw your dream home', 'Floor plan, room by room. Argue about the size of the kitchen.', 'home apart', 0, 'creative deep', 'evening'),
  idea('fondue', '🫕', 'Fondue night', 'Cheese first, chocolate after. Whoever drops their bread does the dishes.', 'home', 2, 'foodie cosy', 'evening'),
  idea('deep-questions', '💬', 'Deep questions night', 'Phones away, take turns with the questions you’ve never asked each other.', 'home apart', 0, 'deep romantic', 'quick'),
  idea('trilogy-marathon', '🎬', 'Trilogy marathon', 'A trilogy neither of you has finished, with a snack theme for each film.', 'home apart', 0, 'cosy', 'day'),
  idea('dumplings', '🥟', 'Dumplings from scratch', 'Folding is the fun part. Compare whose look the most like dumplings.', 'home', 1, 'foodie learn', 'evening'),
  idea('game-tournament', '🎲', 'Board game tournament', 'Best of five, three different games. The loser makes dessert.', 'home', 1, 'silly', 'evening'),
  idea('memory-lane', '📸', 'Photo memory lane', 'Scroll back to your very first photos together and tell the story behind each one.', 'home apart', 0, 'deep romantic', 'quick'),
  idea('bake-bread', '🍞', 'Bake bread together', 'Knead, wait, knead again. Eat it warm with too much butter.', 'home', 1, 'foodie learn cosy', 'day'),
  idea('floor-picnic', '🧺', 'Living room picnic', 'Blanket on the floor, finger food only, no table allowed.', 'home', 1, 'cosy romantic', 'evening'),
  idea('country-night', '🌮', 'Pick-a-country night', 'Spin a globe. Cook its food, play its music, learn three words.', 'home apart', 1, 'foodie learn', 'evening'),
  idea('scrapbook', '📒', 'Start a scrapbook', 'Print photos, keep tickets and notes. One page for every month together.', 'home', 1, 'creative deep', 'evening'),
  idea('phones-in-drawer', '📵', 'Phones-in-a-drawer evening', 'From dinner until bed, no screens at all. See where the night goes.', 'home', 0, 'deep cosy', 'evening'),
  idea('silly-song', '🎸', 'Write a song about each other', 'Four lines and a chorus. Perform it with whatever counts as an instrument.', 'home apart', 0, 'creative silly', 'quick'),
  idea('bucket-list', '📝', 'Write your bucket list', 'Twenty things to do together before you’re old. Circle the first one.', 'home apart', 0, 'deep romantic', 'quick'),
  idea('lego-build', '🧱', 'Build a Lego set together', 'One reads the instructions, one builds. Swap halfway.', 'home', 2, 'creative cosy', 'evening'),
  idea('signature-drink', '🍹', 'Invent your signature drink', 'Cocktail or mocktail. Name it after the two of you.', 'home apart', 1, 'foodie creative', 'quick'),
  idea('treasure-hunt', '🗝️', 'Treasure hunt at home', 'Hide clues around the place for each other. The prize is up to you.', 'home', 0, 'silly romantic', 'quick'),
  idea('paper-cranes', '🦢', 'Fold paper cranes', 'Learn origami from a video and fold ten. Hang them by the window.', 'home apart', 0, 'creative cosy', 'quick'),
  idea('terrarium', '🪴', 'Make a terrarium', 'A jar, some soil, moss and tiny plants. A little world to look after.', 'home', 1, 'creative', 'evening'),
  idea('candle-making', '🕯️', 'Make candles', 'Pick scents for each other. Light them on your next date night.', 'home', 1, 'creative cosy', 'evening'),
  idea('tie-dye', '🌈', 'Tie-dye matching shirts', 'Matching or deliberately clashing, your call.', 'home', 1, 'creative silly', 'evening'),
  idea('staycation', '🌴', 'Tropical staycation', 'Loud shirts, fruity drinks, beach sounds on the speaker, the heating up.', 'home', 1, 'silly cosy', 'evening'),
  idea('couple-awards', '🏆', 'The couple awards', 'Invent ten categories (“best snorer”) and give each other trophies.', 'home apart', 0, 'silly romantic', 'quick'),
  idea('bad-movie', '🧟', 'Worst film night', 'Find the lowest-rated film you can. Commentary is compulsory.', 'home apart', 0, 'silly cosy', 'evening'),
  idea('recreate-photo', '📷', 'Recreate an old photo', 'Same pose, same place if you can, side by side for comparison.', 'home out', 0, 'silly romantic', 'quick'),
  idea('teach-me', '🧑‍🏫', 'Teach me something', 'Twenty minutes each: teach the other a skill you’re good at.', 'home apart', 0, 'learn', 'quick'),
  idea('family-recipe', '👵', 'Cook a family recipe', 'One from each of your families. Call whoever knows the secret.', 'home apart', 1, 'foodie deep', 'evening'),
  idea('childhood-tour', '🧸', 'Childhood show and tell', 'Baby photos, old school reports, your favourite toy. Tell the stories.', 'home apart', 0, 'deep', 'quick'),
  idea('pizza-from-scratch', '🍕', 'Pizza from scratch', 'Make the dough, each designs half. Vote on the best half.', 'home', 1, 'foodie silly', 'evening'),
  idea('rainy-reading', '🌧️', 'Rainy day reading nook', 'Two books, one blanket, a pot of tea. Read aloud your favourite line.', 'home', 0, 'cosy', 'day'),
  idea('wine-paint', '🖌️', 'Paint and sip at home', 'Follow the same painting tutorial and compare the results.', 'home apart', 1, 'creative cosy', 'evening'),
  idea('yes-day', '✅', 'Yes day', 'Take turns suggesting what to do next. The other has to say yes (within reason).', 'home out', 1, 'silly adventure', 'day'),
  idea('opposite-date', '🙃', 'Opposite date', 'Each plans the date the other would never pick. Go in with an open mind.', 'home out', 1, 'silly adventure', 'evening'),
  idea('slow-dance', '🕺', 'Slow dance in the kitchen', 'One song, lights low. That’s the whole date.', 'home', 0, 'romantic', 'quick'),
  idea('state-of-us', '💭', 'State of us', 'What’s going well, what you’d love more of, one thing to try this month.', 'home apart', 0, 'deep', 'quick'),
  idea('gratitude-ten', '🙏', 'Ten things I love about you', 'Write ten each, then read them out. No skipping the cheesy ones.', 'home apart', 0, 'deep romantic', 'quick'),
  idea('year-goals', '🎯', 'Three goals for the year', 'Pick three things to do together this year, and write down the first step for each.', 'home apart', 0, 'deep', 'quick'),
  idea('star-map-night', '✨', 'Map your story', 'Draw a timeline of your relationship, with every place, trip and inside joke.', 'home apart', 0, 'creative deep romantic', 'evening'),

  // ------------------------------------------------------------ out
  idea('stargazing', '🌌', 'Stargazing', 'Find somewhere dark, download a star map, bring blankets and a flask.', 'out', 0, 'romantic cosy', 'evening'),
  idea('sunrise', '🌅', 'Catch the sunrise', 'Set an alarm, bring coffee, find somewhere high.', 'out', 0, 'romantic adventure', 'quick'),
  idea('adopt-a-plant', '🌱', 'Adopt a plant', 'Choose one together, give it a name, take turns looking after it.', 'out', 1, 'cosy', 'quick'),
  idea('pub-quiz', '🧠', 'Pub quiz night', 'Pick a terrible team name. Your strengths are probably different.', 'out', 1, 'silly learn', 'evening'),
  idea('pottery', '🏺', 'Pottery class', 'Make each other a mug. It will be wonky; use it anyway.', 'out', 2, 'creative learn', 'evening'),
  idea('thrift-outfits', '👕', 'Charity shop outfit challenge', 'A small budget each to dress the other. Wear the result to dinner.', 'out', 1, 'silly creative', 'day'),
  idea('farmers-market', '🥕', 'Market breakfast', 'Graze a farmers’ market for breakfast, then cook lunch from what you bought.', 'out', 1, 'foodie', 'day'),
  idea('sunset-picnic', '🧺', 'Sunset picnic', 'A blanket, something bubbly and the best view you can walk to.', 'out', 1, 'romantic', 'evening'),
  idea('museum-late', '🖼️', 'Museum after dark', 'Each pick a favourite piece and convince the other why it’s the best.', 'out', 1, 'learn romantic', 'evening'),
  idea('bike-lunch', '🚲', 'Cycle somewhere for lunch', 'Pick a café you’ve never been to, at least half an hour away by bike.', 'out', 1, 'active adventure', 'day'),
  idea('day-hike', '🥾', 'Day hike', 'A trail you haven’t done, a packed lunch and a summit selfie.', 'out', 0, 'active adventure', 'day'),
  idea('bouldering', '🧗', 'Bouldering session', 'Spot each other, cheer each other on, compare forearm pain after.', 'out', 2, 'active adventure', 'evening'),
  idea('arcade', '🕹️', 'Arcade night', 'Pool your tickets for the most ridiculous prize.', 'out', 1, 'silly', 'evening'),
  idea('mini-golf', '⛳', 'Mini golf', 'Loser buys ice cream. Trash talk is part of the game.', 'out', 1, 'silly', 'evening'),
  idea('comedy-night', '😂', 'Comedy night', 'An open mic or a small club. Sit near the front if you’re brave.', 'out', 1, 'silly', 'evening'),
  idea('tiny-gig', '🎶', 'A gig by someone new', 'A small venue, a band neither of you has heard of.', 'out', 1, 'adventure', 'evening'),
  idea('local-tourists', '🗺️', 'Tourists in your own city', 'Do the touristy thing you’ve always skipped. Take the cheesy photos.', 'out', 1, 'adventure silly', 'day'),
  idea('random-train', '🚆', 'Random train adventure', 'Get the next train out, get off at a stop you’ve never heard of, explore.', 'out', 1, 'adventure', 'day'),
  idea('dessert-crawl', '🍰', 'Dessert crawl', 'Three places, one dessert each, share everything.', 'out', 2, 'foodie', 'evening'),
  idea('cooking-class', '👩‍🍳', 'Cooking class', 'Learn a cuisine you both love but never cook.', 'out', 2, 'foodie learn', 'evening'),
  idea('botanic-garden', '🌺', 'Botanic garden walk', 'Find the strangest plant there and make up its backstory.', 'out', 1, 'romantic cosy', 'day'),
  idea('ice-skating', '⛸️', 'Ice skating', 'Hold hands, mostly for balance.', 'out', 1, 'active silly', 'evening'),
  idea('bookshop-swap', '📚', 'Bookshop date', 'Pick a book for each other on a small budget. Write a note inside the cover.', 'out', 1, 'cosy deep', 'quick'),
  idea('car-picnic', '🚗', 'Drive-in or car picnic', 'A film on a laptop in the boot, or a real drive-in if one’s near.', 'out', 1, 'romantic cosy', 'evening'),
  idea('volunteer', '🤝', 'Volunteer together', 'A morning at a food bank, animal shelter or park clean-up.', 'out', 0, 'deep', 'day'),
  idea('kayak', '🛶', 'Kayak or rowing boat', 'Rent one for an hour. Steering together is a relationship test.', 'out', 2, 'active adventure', 'day'),
  idea('photo-walk', '📷', 'Photo walk', 'Twenty photos each on a theme (“red”, “tiny things”), then pick your favourites.', 'out apart', 0, 'creative', 'day'),
  idea('dance-class', '💃', 'Beginner dance class', 'Salsa, swing or ballroom. Nobody’s good on the first night.', 'out', 2, 'active learn romantic', 'evening'),
  idea('beach-day', '🏖️', 'Beach day', 'Sandcastle contest, a swim if you’re brave, chips on the sea wall.', 'out', 0, 'adventure cosy', 'day'),
  idea('sauna', '🧖', 'Sauna or hot springs', 'Heat, cold plunge, repeat. Very relaxing, slightly ridiculous.', 'out', 2, 'cosy romantic', 'day'),
  idea('go-karts', '🏎️', 'Go-karting', 'Best of three races. The winner picks dinner.', 'out', 2, 'silly active', 'evening'),
  idea('escape-room', '🔐', 'Escape room', 'Find out who panics and who reads the clues.', 'out apart', 2, 'silly adventure', 'evening'),
  idea('camping', '⛺', 'A night under canvas', 'Even the back garden counts. Torches, marshmallows, ghost stories.', 'out', 1, 'adventure cosy', 'day'),
  idea('street-food', '🍢', 'Street food market', 'Split up, each bring back the best thing you can find.', 'out', 1, 'foodie', 'evening'),
  idea('wine-tasting', '🍷', 'Wine or tea tasting', 'A proper tasting with someone who explains it. Pretend you can taste the notes.', 'out', 2, 'foodie romantic', 'evening'),
  idea('planetarium', '🔭', 'Planetarium show', 'Lie back and feel tiny together.', 'out', 1, 'learn romantic', 'evening'),
  idea('aquarium', '🐠', 'Aquarium visit', 'Pick a favourite creature each and name it.', 'out', 2, 'learn cosy', 'day'),
  idea('fruit-picking', '🍓', 'Pick-your-own farm', 'Fill a basket, then make jam or a crumble with it.', 'out', 1, 'active foodie', 'day'),
  idea('roller-skating', '🛼', 'Roller skating', 'A rink with a disco ball, ideally.', 'out', 1, 'silly active', 'evening'),
  idea('funfair', '🎡', 'Funfair', 'Win each other something from the hook-a-duck.', 'out', 1, 'silly romantic', 'evening'),
  idea('lights-walk', '🎄', 'Lights walk', 'In season, find the most over-the-top lights in town. Hot chocolate to go.', 'out', 0, 'cosy romantic', 'evening'),
  idea('autumn-walk', '🍂', 'Autumn leaves walk', 'Kick through leaf piles and pick the best-coloured leaf to press.', 'out', 0, 'cosy romantic', 'quick'),
  idea('snow-day', '☃️', 'Snow day', 'Build a snow person of each other, then hot chocolate.', 'out', 0, 'silly cosy', 'quick'),
  idea('swim-wild', '🏊', 'Wild swim', 'A lake or sea swim somewhere safe. The cold is the point.', 'out', 0, 'adventure active', 'quick'),
  idea('rooftop-bar', '🍸', 'Rooftop drinks', 'Dress up a bit and go somewhere with a view.', 'out', 2, 'romantic', 'evening'),
  idea('fancy-dinner', '🕯️', 'A proper fancy dinner', 'Somewhere you’ve been saving for a special occasion. This is the occasion.', 'out', 2, 'romantic foodie', 'evening'),
  idea('new-cuisine', '🍜', 'A cuisine neither has tried', 'Order the thing you can’t pronounce.', 'out', 1, 'foodie adventure', 'evening'),
  idea('open-studios', '🖼️', 'Gallery hop', 'Small local galleries. Pick the piece you’d buy if money were no object.', 'out', 0, 'learn creative', 'day'),
  idea('bird-watching', '🐦', 'Bird watching', 'Binoculars, a bird app, a flask. Keep a tally.', 'out', 0, 'learn cosy', 'day'),
  idea('ferry-ride', '⛴️', 'Ferry or river boat', 'Any boat going anywhere, just for the ride.', 'out', 1, 'adventure romantic', 'day'),
  idea('flea-market', '🛍️', 'Flea market hunt', 'Set a tiny budget each for the weirdest find.', 'out', 1, 'silly adventure', 'day'),
  idea('night-walk', '🌙', 'Midnight walk', 'The same streets feel different at night. Find somewhere to see the city lights.', 'out', 0, 'romantic', 'quick'),
  idea('trampoline-park', '🤸', 'Trampoline park', 'Feel eight years old again for an hour.', 'out', 2, 'silly active', 'quick'),
  idea('axe-throwing', '🪓', 'Axe throwing', 'Strangely satisfying, surprisingly safe.', 'out', 2, 'silly adventure', 'evening'),
  idea('cinema-random', '🎟️', 'Random cinema ticket', 'Turn up and see whatever starts next.', 'out', 1, 'adventure cosy', 'evening'),
  idea('road-trip', '🛣️', 'Mini road trip', 'Two hours in any direction, a playlist each, lunch wherever you end up.', 'out', 2, 'adventure', 'day'),
  idea('picnic-library', '📖', 'Library afternoon', 'Pick a book for each other off the shelves and read side by side.', 'out', 0, 'cosy learn', 'quick'),
  idea('learn-to-surf', '🏄', 'Surf or paddleboard lesson', 'Fall in a lot, laugh about it after.', 'out', 2, 'active adventure', 'day'),
  idea('open-air-theatre', '🎭', 'Open-air play or film', 'Blanket, picnic, a show under the sky.', 'out', 1, 'romantic cosy', 'evening'),

  // ------------------------------------------------------------ apart (works across a distance)
  idea('watch-party', '🍿', 'Watch party', 'Press play on three with your call open. Same snacks if you can.', 'apart home', 0, 'cosy', 'evening'),
  idea('same-recipe', '🍝', 'Cook the same recipe on a call', 'Pick one recipe, shop for it, cook side by side on video, then eat “together”.', 'apart', 1, 'foodie cosy', 'evening'),
  idea('virtual-museum', '🏛️', 'Online museum tour', 'Many big museums have free virtual tours. Explore one room at a time.', 'apart', 0, 'learn', 'quick'),
  idea('same-moon', '🌙', 'Look at the moon together', 'Go outside at the same moment, on a call, and describe your sky.', 'apart', 0, 'romantic', 'quick'),
  idea('real-letters', '💌', 'Write real letters', 'Pen, paper and a stamp. Open them on a call when they arrive.', 'apart', 1, 'romantic deep', 'quick'),
  idea('playlist-swap', '🎧', 'Playlist of us', 'Ten songs each that remind you of the other. Listen together and explain each one.', 'apart home', 0, 'romantic creative', 'quick'),
  idea('care-package', '📦', 'Themed care package', 'A theme (“rainy day”, “movie night”), a budget, a box. Unbox on video.', 'apart', 2, 'romantic creative', 'day'),
  idea('dinner-delivery', '🥡', 'Order each other dinner', 'Surprise each other with a delivery, then eat on a call.', 'apart', 2, 'foodie romantic', 'evening'),
  idea('book-club', '📖', 'Book club for two', 'Same book, a chapter a night, talk about it before bed.', 'apart home', 1, 'deep cosy', 'quick'),
  idea('walk-and-talk', '🚶', 'Walk and talk', 'Both go for a walk on a call. Describe what you see, take a photo every ten minutes.', 'apart', 0, 'active cosy', 'quick'),
  idea('online-course', '🧑‍💻', 'Take a short course together', 'A free online course in something new for both of you. One lesson a date.', 'apart home', 0, 'learn', 'quick'),
  idea('draw-together', '✏️', 'Draw the same thing', 'Set a timer and both draw something (“our future dog”). Reveal at the same time.', 'apart home', 0, 'creative silly', 'quick'),
  idea('co-op-game', '🎮', 'Play a co-op game', 'A game you can only win together. Lots of shouting directions.', 'apart home', 1, 'silly', 'evening'),
  idea('street-view', '🌍', 'Street-view travel', 'Drop into a random city on a map and “walk” around it together. Pick where you’ll really go.', 'apart', 0, 'adventure learn', 'quick'),
  idea('sleep-call', '😴', 'Fall asleep on call', 'Read to each other until one of you drifts off.', 'apart', 0, 'cosy romantic', 'quick'),
  idea('plan-visit', '✈️', 'Plan the next visit', 'Plan it day by day, with one surprise each that the other doesn’t know about.', 'apart', 0, 'romantic deep', 'quick'),
  idea('know-me-quiz', '❓', 'How well do you know me?', 'Write ten questions about yourself, then swap. Loser writes a love note.', 'apart home', 0, 'silly deep', 'quick'),
  idea('open-when', '✉️', 'Write open-when letters', '“Open when you can’t sleep”, “open when you miss me”. Use the Letters room.', 'apart home', 0, 'romantic deep', 'evening'),
  idea('workout-call', '🏋️', 'Work out together', 'Same workout video, both on camera, no skipping.', 'apart home', 0, 'active', 'quick'),
  idea('coffee-tasting', '☕', 'Same coffee, two kitchens', 'Buy the same coffee or tea, brew it at the same time, rate it.', 'apart', 1, 'foodie cosy', 'quick'),
  idea('photo-scavenger', '📸', 'Photo scavenger hunt', 'Ten things to find, thirty minutes, send as you go. Most creative photo wins.', 'apart', 0, 'silly creative', 'quick'),
  idea('dream-trip', '🗺️', 'Plan a dream trip', 'A pretend budget and a real itinerary. Flights, food, the lot.', 'apart home', 0, 'deep creative', 'evening'),
  idea('language-ten', '🗣️', 'Ten words a week', 'Learn ten words of each other’s language (or a new one) and test each other.', 'apart home', 0, 'learn', 'quick'),
  idea('documentary', '🐋', 'Documentary and a debrief', 'A nature or history doc, then ten minutes on what surprised you.', 'apart home', 0, 'learn cosy', 'evening'),
  idea('breakfast-dinner', '🥐', 'Breakfast and dinner date', 'Across time zones: one of you has breakfast, the other dinner, on the same call.', 'apart', 0, 'cosy romantic', 'quick'),
  idea('online-escape', '🧩', 'Online escape room', 'Plenty are made for playing apart. Split the clues.', 'apart', 1, 'silly adventure', 'evening'),
  idea('stand-up-stream', '🎙️', 'Stream a comedy special', 'Start together, rate every joke out of ten.', 'apart home', 0, 'silly cosy', 'evening'),
  idea('virtual-concert', '🎵', 'Live-streamed concert', 'Find a live stream, dress up, dance in your own rooms.', 'apart', 0, 'romantic silly', 'evening'),
  idea('voice-notes-day', '🎙️', 'A day of voice notes', 'No texting for a day, only voice notes. Narrate the small stuff.', 'apart', 0, 'cosy romantic', 'day'),
  idea('surprise-video', '🎞️', 'Make a little video', 'Ask their friends for a ten-second message each and stitch them together.', 'apart', 0, 'creative romantic', 'day'),
  idea('mirror-dinner', '🕯️', 'Candlelit call dinner', 'Dress up, light a candle, set a proper table, on video.', 'apart', 1, 'romantic', 'evening'),
  idea('star-name', '⭐', 'Pick a star for each other', 'Use a star map app to find one you can both see, and name it.', 'apart', 0, 'romantic learn', 'quick'),
  idea('future-letters', '📮', 'Letters to future us', 'Write to yourselves a year from now, and save them as locked letters in the app.', 'apart home', 0, 'deep romantic', 'quick'),
  idea('jam-session', '🎶', 'Spotify Jam', 'Start a Jam and take turns adding songs. Explain every pick.', 'apart', 0, 'cosy romantic', 'quick'),
  idea('tour-your-place', '🏠', 'Give a tour of your day', 'Show each other your desk, your walk to work, your favourite café, on video.', 'apart', 0, 'cosy deep', 'quick'),
];

export const WHERE: { id: Where; label: string; emoji: string }[] = [
  { id: 'apart', label: 'Long distance', emoji: '🌍' },
  { id: 'home', label: 'At home', emoji: '🏠' },
  { id: 'out', label: 'Out', emoji: '🗺️' },
];

export const VIBES: { id: Vibe; label: string }[] = [
  { id: 'cosy', label: 'Cosy' },
  { id: 'romantic', label: 'Romantic' },
  { id: 'silly', label: 'Silly' },
  { id: 'adventure', label: 'Adventure' },
  { id: 'creative', label: 'Creative' },
  { id: 'foodie', label: 'Foodie' },
  { id: 'active', label: 'Active' },
  { id: 'learn', label: 'Learn something' },
  { id: 'deep', label: 'Deep talk' },
];

export const COST_LABEL: Record<Cost, string> = { 0: 'Free', 1: 'Cheap', 2: 'A treat' };
export const LENGTH_LABEL: Record<Length, string> = {
  quick: 'Under an hour',
  evening: 'An evening',
  day: 'A day',
};

export type IdeaFilter = { where?: Where | null; vibe?: Vibe | null; free?: boolean };

export const ideaById = (id: string) => DATE_IDEAS.find((i) => i.id === id) ?? null;

export function filterIdeas(ideas: DateIdea[], f: IdeaFilter): DateIdea[] {
  return ideas.filter(
    (i) =>
      (!f.where || i.where.includes(f.where)) &&
      (!f.vibe || i.vibes.includes(f.vibe)) &&
      (!f.free || i.cost === 0),
  );
}

/**
 * A random idea, preferring ones you haven't answered yet, and never the one
 * you're looking at. Returns null only when nothing matches the filter.
 */
export function drawIdea(
  pool: DateIdea[],
  answered: ReadonlySet<string>,
  current: string | null,
  random: () => number = Math.random,
): DateIdea | null {
  const fresh = pool.filter((i) => !answered.has(i.id) && i.id !== current);
  const from = fresh.length ? fresh : pool.filter((i) => i.id !== current);
  const list = from.length ? from : pool;
  if (!list.length) return null;
  return list[Math.floor(random() * list.length)] ?? null;
}
