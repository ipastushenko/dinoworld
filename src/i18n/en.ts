import type { Dict } from '@/i18n/types';

/**
 * Every sentence of the game. The keys are the "meta information" the game code uses; the
 * texts here are filled in when something is shown. Placeholders:
 * - `{name}`: a parameter; species, item, color, person, shop and puzzle ids are translated,
 *   `{name:lc}` lower-cases it, `{name:emoji}` gives its emoji, `{name:acc}` another form;
 * - `{n#one|many}`: the word for a number (Russian and Serbian have three forms);
 * - `{@E}`: the key or gamepad button for an action (E, B, R, F, T, Q, X, RUN, FIRE).
 */
export const EN_TEXT = {
  join: '{parts}',

  // Messages from the game.
  'msg.welcome':
    'You are the keeper of the valley! Build a pen on the farm next to home ({@B}), then catch a dinosaur: put it to sleep with a dart ({@FIRE}) and take it home ({@E}).',
  'msg.lab.studied':
    '🧬 The DNA of the {species} is studied in {moves} {moves#check|checks}! Now it can be crossed in the lab.',
  'msg.lab.new':
    '🥚 An egg of a brand-new kind — “{name}” — came out of the lab! It is in the nest.',
  'msg.lab.again': '🥚 One more egg of the “{name}” kind is in the nest!',
  'msg.lab.hatched':
    '🐣 A baby of the new kind “{name}” hatched! Nobody in the world has seen it before!',
  'ui.tab.lab': '🧪 Lab',
  'ui.lab.intro':
    'Scientists study dinosaur DNA here. Study the DNA of two kinds and cross them: you get an egg of a BRAND-NEW kind that lives nowhere else in the world!',
  'ui.lab.build': 'Build a 🧪 lab on the farm first (it opens with 3 ⭐).',
  'ui.lab.study.title': '🧬 Study DNA',
  'ui.lab.study.none':
    'Find more dinosaurs in the valley: you can only study kinds that are in the Dinopedia.',
  'ui.lab.studying': '🧬 DNA of the {species:emoji} {species}',
  'ui.lab.studied.title': '✅ Studied DNA',
  'ui.lab.dnaHelp':
    'Every coloured sign has exactly one friend. Press the lower cells to change the sign, then press “Check”: ✅ — the pair is right, ❌ — it is not. The same sign above always wants the same friend below!',
  'ui.lab.check': '🔬 Check',
  'ui.lab.slot': 'Lower cell {n}',
  'ui.lab.close': 'Close',
  'ui.lab.solved': '🎉 The DNA is studied!',
  'ui.lab.cross.title': '🥚 Cross two kinds',
  'ui.lab.cross.need': 'Study the DNA of at least two kinds to cross them.',
  'ui.lab.body': 'Body from:',
  'ui.lab.parts': 'Head, crests, horns and tail from:',
  'ui.lab.name': 'Name of the new kind:',
  'ui.lab.cross.button': '🧪 Make an egg — 🪙{coins}',
  'ui.lab.problem.same': 'Choose two different kinds.',
  'ui.lab.problem.water': 'A sea reptile can only be crossed with another sea reptile.',
  'ui.lab.problem.coins': 'You need 🪙{coins}.',
  'ui.lab.known': 'This kind is already discovered: “{name}”. You will get one more egg of it.',
  'ui.lab.jobs': 'It will do both jobs: {a:emoji} {a} and {b:emoji} {b}.',
  'ui.lab.colors':
    'Sometimes the egg comes out in a special colour: 🌈 rainbow, 💎 crystal or 💡 glowing — they only come from the lab!',
  'ui.pedia.mine': '🔬 My discoveries',
  'ui.pedia.mine.none': 'None yet. New kinds are made in the 🧪 lab.',
  'ui.pedia.hybrid': 'body: {body:emoji} {body} · head: {parts:emoji} {parts}',
  'msg.hatched': 'A baby {species:emoji} hatched from an egg! Feed it in the nest.',
  'msg.puzzleSolved': '🎉 Solved in {moves} {moves#move|moves}! You earned 🪙{coins}.',
  'msg.materials': 'You took apart the wreckage: {found}!',
  'msg.gold.range': '🎁 A golden crate! 🎯 Long-range dart gun: darts fly further!',
  'msg.gold.cloud':
    '🎁 A golden crate! 🌫️ Sleep cloud: press {@F} — everyone nearby falls asleep ({darts} darts).',
  'msg.gold.nets': '🎁 A golden crate! 🪤 Net traps ×{n}: press {@T} to set one by a path.',
  'msg.gold.more': '🎁 A golden crate! 🪤 ×{nets} and 💉 ×{darts}.',
  'msg.colorTag': '{color:emoji} {color}',
  'msg.caught': '{species:emoji} Hooray! The {species:acc} {colorTag} lives with you now!',
  'msg.caughtBaby': '{species:emoji} Hooray! A baby {species:acc} {colorTag} lives with you now!',
  'msg.caught.build': 'Build a {item:lc} {item:emoji} on the farm ({@B}).',
  'msg.caught.home': 'It lives {home}.',
  'msg.ride.off': 'You got off the dinosaur. It walks back to its pen by itself 🏡',
  'msg.ride.none':
    'You can ride a grown-up 🐉 raptor or 🦕 longneck, or fly on a 🦅 quetzalcoatlus or a pterodactyl, that lives on the farm.',
  'msg.ride.raptor':
    '{species:emoji} You are riding a raptor! It is very fast! Predators do not scare you. {@R} — get off.',
  'msg.ride.longneck':
    '{species:emoji} You are riding a longneck! It is tall and walks through water easily! Predators do not scare you. {@R} — get off.',
  'msg.ride.quetzal':
    '{species:emoji} You are riding a quetzalcoatlus! Hold {@FWD} to take off and fly over forests, lakes and mountains; {@RUN} flies higher. Let go and it lands by itself. {@R} — climb down.',
  'msg.ride.ptero':
    '{species:emoji} You are riding a pterodactyl! Hold {@FWD} to take off and fly over the trees; {@RUN} flies higher. Let go and it lands by itself. {@R} — climb down.',
  'msg.fly.up': '🌤️ Up into the sky! Everything is small down there. Let go of {@FWD} to land.',
  'msg.fly.down': '🌿 Landed softly. {@FWD} — back into the sky.',
  'msg.fly.nets':
    '🕸️ The poachers stretched nets over the Dark Town! Your flyer turns away and lands. Walk in on foot.',
  'msg.fly.water': '🏝️ You cannot land on water — fly on to the shore.',
  'msg.fly.landFirst': '🌤️ Land first ({@E}): darts, clouds and nets do not work from the sky.',
  'msg.darts.box': '📦 {n} {n#dart|darts} in the box!',
  'msg.berry': 'You found berries 🍓 — food for plant-eaters 🥕',
  'msg.meat': 'You found meat 🍖 — food for meat-eaters',
  'msg.trap.placed': '🪤 The net is set. Wait for a plant-eater to walk by!',
  'msg.city.enter':
    '🏕️ Welcome to the research camp! Five tents: puzzles, quests, shop, nest and the Dinopedia.',
  'msg.shop.noCoins': 'Not enough coins: you need 🪙{price}. Solve a puzzle!',
  'msg.outfit.bought': 'New clothes! You look great 😎',
  'msg.outfit.wear': 'Changed clothes 👕',
  'msg.shop.meat': 'You bought 🍖 ×3!',
  'msg.shop.veg': 'You bought 🥕 ×3!',
  'msg.shop.feast': 'You bought 🥩 a big meal!',
  'msg.shop.darts': 'You bought 💉 20 darts!',
  'msg.shop.metal': 'You bought 🔩 ×3 metal!',
  'msg.shop.land': '🗺️ The farm has grown! There is more room for pens and gardens now.',
  'msg.shop.landMax': '🗺️ The farm is as big as it can be.',
  'msg.shop.landLocked': '🗺️ Land is sold once the farm has {stars} ⭐.',
  'msg.farm.grew': '🗺️ And the farm has grown: more room for new pens!',
  'msg.star': '⭐ The farm got star number {stars}!',
  'msg.star.opened': 'Now you can build: {items:list}.',
  'msg.build.locked': '{item:emoji} opens when the farm has {stars} ⭐.',
  'msg.build.cost': 'The {item:lc} needs {cost}.',
  'msg.built': '{item:emoji} Built: {item}!',
  'msg.built.inPen': 'Better put this inside a pen!',
  'msg.demolished': '🧹 Removed: {item:emoji} {item}. You got everything back: {cost}.',
  'msg.dino.moved': '🔁 {species:emoji} {species} moved to {item:emoji} {item} No. {n}.',
  'msg.dino.noMove': 'There is no room for it in another pen of its kind.',
  'msg.moved': '✋ Moved: {item:emoji} {item}. Everyone and everything inside came along.',
  'msg.feeder.full': 'The feeder is full {food}!',
  'msg.feeder.noVeg': 'No 🥕! Pick carrots in the garden, berries 🍓 in the forest, or buy some.',
  'msg.feeder.noFood': 'No 🍖! Catch fish in the pond, find meat in the forest, or buy some.',
  'msg.feeder.put': 'You put {food} ×{n} in the feeder. The dinosaurs eat when they get hungry.',
  'msg.garden.growing': '🥕 The carrots are still growing. Come back later!',
  'msg.garden.picked': 'You picked carrots 🥕 ×{n}!',
  'msg.pond.growing': '🐟 The fish are not big yet.',
  'msg.pond.caught': 'You caught fish 🐟 ×{n}! It is food for meat-eaters 🍖.',
  'msg.kassa.empty': '🎟️ The ticket booth is empty. Waiting for visitors!',
  'msg.kassa.taken': '🎟️ You took the money: 🪙{coins}! Visitors so far: {visitors}.',
  'msg.incubator.eggs': '🥚 The incubator warms {n} {n#egg|eggs}. They hatch by themselves!',
  'msg.incubator.empty':
    '🥚 The incubator is empty. Eggs come from the farm: a happy pair in a pen, a herder or the lab — and from old nests. It will warm them.',
  'msg.incubator.hatched': '🥚 A baby {species:emoji} hatched in the incubator!',
  'msg.job.egg': '🐕 The herder {finder:emoji} found an egg {species:emoji} in the valley!',
  'msg.breed': '💕 Two {species:emoji} laid an egg! {colorTag} It is in the nest.',
  'msg.breed.color': 'It is {color:emoji} {color}!',
  'msg.grownFarm': 'Hooray! {species:emoji} {species} grew up on the farm!',
  'msg.grown': 'Hooray! {species:emoji} {species} grew up!',
  'msg.feed.adult': '{species:emoji} is grown up and full already!',
  'msg.feed.noVeg': 'No 🥕! Find berries 🍓 in the forest, pick carrots, or buy some.',
  'msg.feed.noFood': 'No 🍖! Find meat in the forest, catch fish, or buy some.',
  'msg.feed.yum': 'Yum! {species:emoji} ate a treat.',
  'msg.farmGift':
    '🏡 You have a farm next to home now! A gift for your first pen: 🪙10 and 🪵8. Press {@B} to build.',
  'msg.quest.waiting': '{person:emoji} {person} is waiting: {quest} ({have} of {need}).',
  'msg.quest.thanks': '{person:emoji} {person}: “Thank you!” Reward: {reward}.',
  'msg.box.empty': 'The box is empty. Look here again later!',
  'msg.debris.empty': 'Everything here is taken apart already.',
  'msg.dark.locked':
    '🏯 The poachers’ Dark Town. The gates are locked! Grow your farm — with five stars ⭐ the way opens.',
  'prompt.page': '{@E} — pick up a page of the old diary 📖',
  'msg.diary.found':
    '📖 You found page {n} of {total} of the lost expedition’s diary: “{title}”. Read it in the backpack (click your things at the top).',
  'msg.diary.done':
    '📖 All 16 pages are found! Now you can read the whole story of the lost expedition in the backpack.',
  'ui.diary': '📖 Diary of the lost expedition',
  'ui.diary.count': '{n} of {total} pages found',
  'ui.diary.none':
    'Pages of the old diary lie in ancient ruins and lost labs. Look around inside them and press {@E} by a 📖!',
  'ui.diary.missing': 'Not found yet',
  'ui.diary.back': '← All pages',
  'ui.diary.page': 'Page {n}',
  'ui.nature': "🌿 Mira's plant notes",
  'ui.nature.intro':
    'Mira knows every plant. Here is what she wrote about the strange things that grow and lie in the valley.',
  'nature.ginkgo.title': 'Ginkgo',
  'nature.ginkgo.text':
    'A tree with leaves like little fans. Ginkgos grew when the first dinosaurs walked, and they still grow today. In autumn their leaves turn bright gold.',
  'nature.magnolia.title': 'Magnolia',
  'nature.magnolia.text':
    'One of the very first trees with flowers! Before flowers the whole world was green. Beetles visited magnolias long before there were any bees.',
  'nature.araucaria.title': 'Araucaria',
  'nature.araucaria.text':
    'Its branches grow in rings, like umbrellas stacked on a tall trunk. Long-necked dinosaurs could reach up and nibble its prickly leaves.',
  'nature.sequoia.title': 'Sequoia',
  'nature.sequoia.text':
    'A giant with thick red bark. Sequoias are some of the tallest trees on Earth, and some that grow today are more than 3000 years old.',
  'nature.treeFern.title': 'Tree fern',
  'nature.treeFern.text':
    'A fern as tall as a tree! Its long leaves are called fronds. Tree ferns are older than the dinosaurs.',
  'nature.cycad.title': 'Cycad',
  'nature.cycad.text':
    'It looks like a palm with a pineapple for a trunk, but it is not a palm at all. Plant-eating dinosaurs loved to munch on cycads.',
  'nature.horsetail.title': 'Horsetail',
  'nature.horsetail.text':
    'Tall green stems with dark rings that grow near water. Long ago their relatives grew as tall as houses.',
  'nature.lepidodendron.title': 'Lepidodendron',
  'nature.lepidodendron.text':
    'A giant club moss with a trunk covered in diamond-shaped scales, like the skin of a snake. It grew in swamps even before the dinosaurs.',
  'nature.prototaxites.title': 'Prototaxites',
  'nature.prototaxites.text':
    'These grey pillars are not trees: they are giant fungi from a time when there were no trees at all. Some were taller than a giraffe.',
  'nature.ammonite.title': 'Ammonite',
  'nature.ammonite.text':
    'A spiral shell turned to stone. Ammonites were sea animals with tentacles. If you find one, there was once a sea right here!',
  'nature.amber.title': 'Amber',
  'nature.amber.text':
    'A golden stone made of old tree resin. Sometimes a tiny insect or a leaf is caught inside and stays there for millions of years.',
  'nature.fossils.title': 'Fossils',
  'nature.fossils.text':
    'Bones, shells and leaf prints that slowly turned into stone. Thanks to fossils we know what animals and plants lived long ago.',
  'nature.standingStones.title': 'Standing stones',
  'nature.standingStones.text':
    'Old mossy stones set upright, sometimes in a ring. Who put them here? Mira wrote: "A riddle for another day."',
  'nature.volcano.title': '🌋 The volcano woke up!',
  'nature.volcano.text':
    'We saw it ourselves: the mountain rumbled, red-hot lava shot up from its crater and ran down the slopes in glowing streams, and grey ash fell like snow. In the time of the dinosaurs volcanoes were everywhere. Some of them poured out so much lava that it covered lands as big as a whole country, and their ash darkened the sky for years. Lava is hotter than any campfire, about 1000 degrees, so we watched only from far away. Mira wrote: "The land here is still being made."',
  'diary.title.1': 'Day 1. We have arrived',
  'diary.text.1':
    'The old truck stopped at the edge of the valley, and we could not believe our eyes. We are five: Professor Lina Vale, who leads us; Tom, who draws maps; Mira, who knows every plant; Bo, who cooks; and me, Sam, who writes this diary. Down below walk real, living dinosaurs!',
  'diary.title.2': 'Our home in the ruins',
  'diary.text.2':
    'At the edge of the forest we found ancient stone ruins, older than anyone remembers, with stone dinosaur heads by their doors. We made our homes in them, put roofs of planks on top and a crate of darts in each one, the sleepy kind that do no harm. Lina says a scientist must never hurt an animal. A triceratops watched us all day and sneezed when Bo fried onions.',
  'diary.title.3': "Tom's big map",
  'diary.text.3':
    'Tom walked for ten days and came back with a big map. The valley is much larger than we thought: snowy mountains, hot deserts, swamps where frogs sing at night, and a volcano that glows red in the dark.',
  'diary.title.4': 'The first lab',
  'diary.text.4':
    'We built a lab with glass flasks. Mira found that every kind of dinosaur has its own DNA, like a recipe written in tiny letters. To keep the recipes safe, Lina locked each flask with a puzzle that only a clever head can open.',
  'diary.title.5': 'An egg in an old nest',
  'diary.text.5':
    'Last night Bo followed a line of tiny footprints to an old nest among the roots. There, among broken shells, lay one whole egg — speckled with gold, still warm, and not like any egg we had ever seen! Mira says it is a rare egg: inside sleeps a dinosaur that is hardly ever born. Who left it here, and why only one?',
  'diary.title.6': 'More rare eggs',
  'diary.text.6':
    'We have found seven rare eggs now. They hide in old nests far from the paths, and once Lina found one at night by the old standing stones, right where the stars above them seemed to point. Mira thinks the valley itself keeps them safe. Tom thinks it is a joke. I think it is a little bit of magic.',
  'diary.title.7': 'Poachers!',
  'diary.text.7':
    'Bad news: poachers have set up camps in the valley. They want to catch dinosaurs and sell them. We hid our labs deep in the wild, far from each other, so that the poachers would never find them all.',
  'diary.title.8': 'Labs everywhere',
  'diary.text.8':
    'Now there is a lab in almost every corner of the valley: in the jungle, in the snow, by the volcano. In each one a rare dinosaur sleeps safely in a flask. Some puzzles are so hard that even Lina needs two cups of tea to solve them.',
  'diary.title.9': 'The great storm',
  'diary.text.9':
    'A great storm broke the plank roofs we had put on the old ruins. Rain poured in, and the ancient walls began to crumble. Nobody was hurt, and after the storm a huge rainbow stood over the valley. Bo said it was the valley saying sorry.',
  'diary.title.10': "Mira's discovery",
  'diary.text.10':
    'Mira looked at the shell of a rare egg through her magnifying glass. On the inside there are tiny letters, older than any book! Together we read them out: “The light comes back when someone takes care of the valley.”',
  'diary.title.11': 'The giant bones',
  'diary.text.11':
    'Tom found giant bones in the grass, bigger than our truck. Next to them stood a circle of stones. On the biggest stone somebody had drawn an egg with stars all around it, just like the stars over the old stones at night. Someone knew about the rare eggs long, long before us.',
  'diary.title.12': 'A talk by the fire',
  'diary.text.12':
    'We sat by the fire until late. If the rare eggs need a keeper, then the keeper must live here and look after the dinosaurs: feed them, build them pens and keep them safe from the poachers. But who will it be?',
  'diary.title.13': 'Northern lights',
  'diary.text.13':
    'In the snow tonight the sky turned green and purple, and the lights danced like curtains in the wind. Lina was quiet for a long time. Then she said: “Tomorrow we go further. Beyond the mountains is the place where the light begins.”',
  'diary.title.14': 'Packing up',
  'diary.text.14':
    'We are taking only what we can carry. We leave the ruins we lived in, the labs, the crates of darts and the flasks with their sleeping dinosaurs. Whoever comes after us will need them more than we do.',
  'diary.title.15': 'Good-bye, valley',
  'diary.text.15':
    "We leave at dawn. The triceratops came to see us off, the very one that sneezed at Bo's onions. I think it understood. I am leaving the pages of this diary in the ancient ruins and our labs, so that the next keeper can find them one by one.",
  'diary.title.16': 'To the new keeper',
  'diary.text.16':
    'If you have found all the pages, then you are the new keeper of the valley. Take care of the dinosaurs, solve the puzzles and look for the rare eggs in old nests and under the stars. Maybe one day you will find the place where the light begins. We will be waiting for you there. — Sam, Lina, Tom, Mira and Bo',
  'map.title.1': 'How I draw maps',
  'map.text.1':
    'North is always at the top, water is blue, mountains are brown. My compass is old but honest. If you get lost, climb higher and look for the smoke of our camp.',
  'map.title.2': 'The forest',
  'map.text.2':
    'The forest is shady and cool, with soft moss underfoot. Plant-eaters graze here: they are shy, so come quietly, with the wind in your face.',
  'map.title.3': 'The meadow',
  'map.text.3':
    'On the meadow you can see far, far away. Herds walk here together: little ones in the middle, grown-ups around them. That way nobody is scared.',
  'map.title.4': 'The jungle',
  'map.text.4':
    'The jungle is hot and damp, and the leaves drip all the time. At night mushrooms glow here. Mira says it is not magic but tiny living lights.',
  'map.title.5': 'The desert',
  'map.text.5':
    "By day the sand is as hot as Bo's frying pan, and at night it is cold. Bones keep well in the desert: the wind blows the sand away and they show up by themselves.",
  'map.title.6': 'The swamp',
  'map.text.6':
    'Your feet sink in the swamp, but frogs as big as pillows live here. The horsetails are taller than my head. Step on the tussocks!',
  'map.title.7': 'The pine wood',
  'map.text.7':
    'The pine wood smells of resin. Firs and pines are very old trees: their cones saw the first dinosaurs. It is the quietest place in winter.',
  'map.title.8': 'Rocks and mountains',
  'map.text.8':
    'In the mountains the wind comes in gusts and stones roll down. From the top you see half the valley: I drew most of my maps from up here.',
  'map.title.9': 'The snow',
  'map.text.9':
    'It is cold in the snow, and the frost draws patterns at the edges of my glasses. At night there is sometimes an aurora over the snow: green ribbons across the sky.',
  'map.title.10': 'The volcano',
  'map.text.10':
    'The ground here is warm, and lava glows in the cracks. You must not go up to the lava, but from far away it is beautiful. Volcanoes make new land.',
  'map.title.11': 'Lakes',
  'map.text.11':
    'The water in the lakes is clean and cold. At dawn mist lies over it. If you sit quietly for a long time, even the biggest giants come down to drink.',
  'map.title.12': 'Rivers',
  'map.text.12':
    'Rivers run from the mountains to the lakes. We built bridges over the wide ones; the narrow ones you can wade. Floating leaves show you which way the water runs.',
  'map.title.13': 'Tracks',
  'map.text.13':
    'Tracks tell you who went by: three toes are a hunter on two legs, round holes a huge longneck. Follow the tracks and you will find the herd.',
  'map.title.14': 'Herds',
  'map.text.14':
    'Plant-eaters like company. If you see one, there are more nearby. They talk to each other with hoots, like big trumpets.',
  'map.title.15': 'Hunters',
  'map.text.15':
    "Meat-eaters are curious and fast. Don't run from them in a straight line: a sleepy dart is better. Lina taught us: we never hurt anyone, we only put them to sleep for a while.",
  'map.title.16': 'The sky',
  'map.text.16':
    'Pterosaurs fly over the valley. They are not dinosaurs but their neighbours: flying reptiles with leathery wings. From up there they see everything, just like me on the mountain.',
  'map.title.17': 'Deep water',
  'map.text.17':
    'Sea reptiles live in the big lakes. They breathe air, like whales, and come up for a breath. Watch for rings on the water!',
  'map.title.18': 'Night',
  'map.text.18':
    'The valley does not sleep at night: crickets chirp and fireflies fly. And the old stones on the meadows show constellations, if you come to them at night.',
  'map.title.19': 'Weather',
  'map.text.19':
    'It does not rain often here, but after the rain there is a rainbow. I always mark on my map where it stood, just for luck.',
  'map.title.20': 'Stone heads',
  'map.text.20':
    'Stone dinosaur heads stand at the doors of the old ruins. We never found out who carved them. Maybe you will?',
  'map.title.21': 'Amber and fossils',
  'map.text.21':
    'Amber is old resin that turned hard. Sometimes a midge or a little leaf is stuck inside. And fossils are traces of life that turned to stone.',
  'map.title.22': "Poachers' camps",
  'map.text.22':
    'I marked the camps with cages on my map. Poachers are afraid of brave people and run away. Free the prisoners and put a tick by the camp.',
  'map.title.23': 'The Dark Town',
  'map.text.23':
    'At the edge of the valley stands the Dark Town. I only drew it from far away. The biggest giant of all is kept there; go there once you have gathered all you need.',
  'map.title.24': 'The empty edge of the map',
  'map.text.24':
    'I never finished this map: beyond the mountains there are places I have not been to yet. Take a pencil and finish it yourself. A good map-maker is never bored! — Tom',
  'prompt.map': "{@E} — read Tom's map 🗺️",
  'msg.map.found':
    "🗺️ You found Tom's map {n} of {total}: “{title}”. Read the note on it in your backpack.",
  'msg.map.again': '🗺️ You have read this map already: “{title}”. It is in your backpack.',
  'msg.map.done':
    "🗺️ You have all {total} of Tom's maps! Now you know the valley like a real map-maker.",
  'ui.maps': "🗺️ Tom's maps",
  'ui.maps.intro':
    "Tom is the expedition's map-maker. His maps hang on the walls of the old stations and labs. Walk up to a map and press E.",
  'ui.maps.count': 'Found {have} of {total}',
  'msg.place.bones':
    '🦴 Giant bones in the grass! The dinosaur that lived here was bigger than a house. Who could it have been?',
  'msg.place.stones':
    '🗿 A circle of old standing stones. On one of them somebody carved an egg with stars all around it...',
  'msg.place.camp':
    '🎒 An abandoned camp: a sagging tent, a cold campfire, crates. The lost expedition stopped here!',
  'msg.place.nest': '🪺 Old nests with broken shells. Somebody hatched here a long, long time ago.',
  'msg.buddy.along':
    '🐾 {species:emoji} {species} comes along with you! It will sniff out crates, diary pages and mystery places. Feed it to help it grow (E next to it).',
  'msg.buddy.home': '🏡 {species:emoji} {species} runs back home to its pen.',
  'msg.buddy.fed':
    '😋 {species:emoji} {species} munched happily! {left} more {left#meal|meals} to grow up.',
  'msg.buddy.grew': '🎉 {species:emoji} {species} has grown up! What a big friend you have now.',
  'msg.buddy.noVeg': 'No carrots 🥕 in the barn. Pick some in the garden or buy them in town.',
  'msg.buddy.noFood': 'No meat 🍖 in the barn. Catch fish in the pond or buy meat in town.',
  'msg.buddy.sniff':
    '🐾 {species:emoji} {species} sniffs the air… and runs a few steps: there is something {what} over there! Look for 🐾 on the compass.',
  'msg.buddy.friends': '💕 {species:emoji} {species} met its own kind and is so happy!',
  'msg.photo.dino':
    '📷 Click! A photo of {species:emoji} {species}. It is in the album in your backpack 🎒.',
  'msg.photo.sleep': '📷 Click! {species:emoji} {species} sleeps so sweetly in the photo. Shh!',
  'msg.photo.seen':
    '📷 Click! A photo of {species:emoji} {species}! Now the Dinopedia has its picture: seen, but not caught yet.',
  'msg.photo.view':
    '📷 Click! A pretty view. Put a dinosaur in the middle of the frame, and closer than 35 m, to photograph it.',
  'msg.photo.full':
    '📷 The album is full ({n} photos). Delete some in the backpack 🎒 to make room.',
  'msg.mark.full': '🗺️ There are {n} signs on the map already. Take one away to put a new one.',
  'prompt.buddy': '{@E} — {species:emoji} {species}, your friend: feed it, card',
  'ui.dino.buddy': '🐾 Take along',
  'ui.dino.buddyOff': '🏡 Back to the farm',
  'ui.dino.buddyNow': '🐾 Walks with you. It waits on the farm while you ride.',
  'ui.dino.feed': '😋 Feed it {food}',
  'ui.dino.noBuddy.water': '🌊 It lives in water or flies: it cannot walk along with you.',
  'ui.dino.noBuddy.big':
    '🦕 Too big to walk along with you: only babies and small dinosaurs can come.',
  'ui.dino.noBuddy.pen': '🏠 First give it a home in a pen.',
  'prompt.trail': '{@E} — study the tracks 🐾',
  'msg.trail':
    '🐾 These are the tracks of {species:emoji} {species}! They lead to its herd: follow 🎯🐾 on the compass.',
  'prompt.place.stones': '{@E} — look closely at the old stones 🗿',
  'prompt.place.bones': '{@E} — put the giant skeleton together 🦴',
  'prompt.place.camp': '{@E} — search the expedition’s camp 🎒',
  'prompt.place.nest': '{@E} — look at the eggs in the old nests 🪺',
  'msg.open.riddle':
    '🗿 Letters are carved on the stones. It is a riddle about a dinosaur! Who is it?',
  'msg.open.stars':
    '✨ At night the stones point to the stars. Draw the dinosaur that hides in the sky!',
  'msg.open.nest': '🪺 The eggs in the old nests are all alike… but one is not! Find it.',
  'msg.solved.riddle':
    '🗿 Right, it is {species:emoji} {species}! The stones show the way to its home: look for 🎯 on the compass. +{coins} 🪙',
  'msg.solved.riddleKnown':
    '🗿 Right, it is {species:emoji} {species}! It is in your Dinopedia already. +{coins} 🪙',
  'msg.solved.stars':
    '✨ The stars light up: it is {species:emoji} {species}! And something glows in the grass by the stones… a rare egg 🥚✨! It is in the nest.',
  'msg.solved.nest':
    '🪺 Sharp eyes! Under the odd egg lay a real one, still warm 🥚. It is in the nest now.',
  'msg.solved.stash':
    '🎒 The expedition left a stash in the crates: +{metal} 🔩 and +{planks} 🪵! Sam wrote on the lid: “For whoever comes after us.”',
  'msg.solved.done': 'You have solved everything here already.',
  'msg.solved.night':
    '🗿 The stones are quiet now. But at night, when the stars come out, they will show you something else…',
  'ui.field.place.stones': '🗿 The riddle of the old stones',
  'ui.field.place.stars': '✨ The stars over the stones',
  'prompt.tree': '{@E} — cut the tree 🪓',
  'prompt.vein': '{@E} — dig the ore ⛏️',
  'prompt.vein.gold': '{@E} — dig the golden vein ⛏️✨',
  'msg.chop':
    '🪓 Timber! The tree falls: 🪵 +{n} planks. A stump is left, and in three days a new tree grows.',
  'msg.ore': '⛏️ You dug out the ore: 🔩 +{n} metal! The vein grows back in a day.',
  'msg.ore.gold': '⛏️✨ A golden vein! 🔩 +{n} metal and 🪙 +{coins}! It grows back in a day.',
  'msg.noPickaxe': '⛏️ You need a pickaxe to dig ore. It is sold in the shop tent at the camp.',
  'msg.shop.pickaxe': '⛏️ You bought a pickaxe! Now dig ore in the mines in the rocks.',
  'msg.shop.pickaxeHave': '⛏️ You already have a pickaxe.',
  'guide.planks':
    'For {item:emoji} {item:lc} you need {n} more 🪵 planks: cut trees with your axe 🪓 — stand by a tree and press {@E}',
  'prompt.dig': '{@E} — dig here ⛏️',
  'ui.journal.tab.finds': '🦴 Finds',
  'ui.finds.intro':
    'Everything you dug out, with its story. Broken finds are not here: the shovel took them.',
  'ui.finds.none':
    'Nothing yet. Every dig site ⛏️ hides something: bones, fossils, amber or a lost thing of the expedition.',
  'ui.finds.skeletons': '🦴 Skeletons',
  'ui.finds.fossils': '🐚 Fossils',
  'ui.finds.amber': '🟠 Amber',
  'ui.finds.items': '🧭 The expedition’s lost things',
  'ui.finds.count': '{n} of {all}',
  'ui.finds.bones': 'Bones found: {n} of 5 · on the skeleton in the museum: {m}',
  'ui.finds.unknown': 'An animal you have not met yet',
  'ui.finds.notYet': '❔ Still hidden in the ground: {n}',
  'skeleton.fact.trex':
    'Its skull alone is as long as a grown-up is tall, and its teeth were as long as bananas.',
  'skeleton.fact.longneck':
    'Its neck bones are hollow inside, full of air pockets like a sponge: light, but strong.',
  'skeleton.fact.raptor':
    'Look at the second toe: it carries a big curved claw that was held up off the ground while it ran.',
  'skeleton.fact.triceratops':
    'Its skull with the frill is one of the biggest skulls of any land animal ever, longer than a sofa.',
  'skeleton.fact.ptero':
    'Its whole wing hangs on one very long finger: the fourth finger of its hand.',
  'skeleton.fact.ankylo':
    'Its tail club is made of bones grown together, and the end of its tail was stiff like a stick.',
  'skeleton.fact.spino':
    'The tall spines on its back are bones as long as a grown-up: they held up its great sail.',
  'skeleton.fact.iguanodon':
    'Its thumb ends in a sharp spike. The first scientists thought the spike was a horn on its nose!',
  'skeleton.fact.gallimimus':
    'Its bones are light and its legs long, like an ostrich’s: one of the fastest runners of its time.',
  'skeleton.fact.maiasaura':
    'Whole nests of its eggs and babies were found together: its name means "good mother lizard".',
  'skeleton.fact.stegosaurus':
    'Its plates were not joined to the backbone: they sat in its thick skin.',
  'skeleton.fact.allosaurus':
    'Its skull was light, with big holes between the bones, and it could open its jaws very wide.',
  'skeleton.fact.microraptor':
    'It had long feathers on its legs as well as its arms: four wings for gliding between trees.',
  'skeleton.fact.pachy': 'The top of its skull is a dome of solid bone as thick as a big book.',
  'skeleton.fact.deinonychus':
    'Its name means "terrible claw": the claw on its foot was as long as a child’s hand.',
  'skeleton.fact.troodon':
    'For its size it had one of the biggest brains of all dinosaurs, and large eyes for seeing at dusk.',
  'skeleton.fact.quetzal':
    'Standing on the ground it was as tall as a giraffe, and its wings were as wide as a small plane.',
  'skeleton.fact.rhampho':
    'It had a long tail with a little diamond-shaped vane at the end, like a kite.',
  'skeleton.fact.styraco':
    'Six long spikes grow from the edge of its frill, and one big horn from its nose.',
  'skeleton.fact.plesio':
    'Its four flippers are made of many little finger bones, like a hand inside a paddle.',
  'skeleton.fact.mosa':
    'It had a second row of teeth on the roof of its mouth to hold slippery prey.',
  'skeleton.fact.ichthyo':
    'Its eyes were as big as plates, held by a ring of bones, for seeing deep in the dark sea.',
  'skeleton.fact.protocera':
    'Its skull has a parrot-like beak and a small frill, but no real horns.',
  'skeleton.fact.oviraptor':
    'One skeleton was found sitting on a nest with its arms spread over the eggs, keeping them warm.',
  'skeleton.fact.carno':
    'Two thick horns stick out above its eyes, and its arms are even tinier than a T-rex’s.',
  'skeleton.fact.argentino':
    'One of its backbones is taller than a grown-up. It may have been the heaviest animal that ever walked.',
  'skeleton.fact.paraso':
    'Its long crest is a hollow tube of bone, and air from its nose went through it like a trumpet.',
  'skeleton.fact.baryonyx':
    'Its jaws are long and narrow like a crocodile’s, and fish scales were found in its stomach.',
  'skeleton.fact.edmonto':
    'It had hundreds of small teeth packed together like a grater for grinding tough plants.',
  'skeleton.fact.diplodocus': 'Its tail has about 80 bones and gets as thin as a whip at the end.',
  'skeleton.fact.compy':
    'Its whole skeleton would fit on a big plate: it was about the size of a chicken.',
  'skeleton.fact.dilopho':
    'Two thin bony crests stand side by side on its head, like two halves of a fan.',
  'skeleton.fact.cryolopho':
    'Its crest goes across its head, not along it, like a comb, and it lived in Antarctica.',
  'skeleton.fact.leaellyna':
    'It had very big eyes for long polar nights, when the sun did not rise for weeks.',
  'skeleton.fact.edmontonia':
    'Big bony spikes stick forward from its shoulders, and its back is covered with bony plates.',
  'skeleton.fact.therizino':
    'Its hand claws were as long as a baseball bat, but it was a peaceful plant-eater.',
  'skeleton.fact.giganoto':
    'Its skull is even longer than a T-rex’s, but narrower, with teeth like knife blades.',
  'skeleton.fact.deinosuchus': 'A crocodile whose skull alone was as long as a grown-up is tall.',
  'skeleton.fact.archelon':
    'The biggest sea turtle ever: its shell was as long as a car, made of ribs grown wide.',
  'skeleton.fact.repenomamus':
    'A furry animal as big as a badger. One was found with a baby dinosaur in its tummy!',
  'skeleton.fact.koolasuchus':
    'A giant amphibian with a flat wide skull, like a huge salamander lying on the bottom.',
  'skeleton.fact.beelzebufo':
    'A frog as big as a beach ball, with a wide bony head and a huge mouth.',
  'skeleton.fact.estesia':
    'A lizard with grooved teeth: maybe a little venom ran along them, like in some lizards today.',
  'skeleton.fact.tyrannotitan':
    'A giant meat-eater from South America with huge shoulders and short, strong arms.',
  'skeleton.fact.amargasaurus':
    'Two rows of long spines grow from its neck bones, like a fence along its neck.',
  'skeleton.fact.kentrosaurus':
    'Plates on the front of its back turn into sharp spikes towards the tail.',
  'skeleton.fact.nigersaurus':
    'Its mouth is wide and straight like a vacuum cleaner, with hundreds of tiny teeth.',
  'skeleton.fact.utahraptor': 'The biggest raptor: its foot claw was as long as a ruler.',
  'skeleton.fact.ceratosaurus':
    'A short horn sits on its nose, and a row of small bony plates ran down its back.',
  'skeleton.fact.megalosaurus':
    'The very first dinosaur ever given a name, almost 200 years ago, from a piece of its jaw.',
  'skeleton.fact.corythosaurus':
    'Its crest is shaped like a round helmet, hollow inside for making loud calls.',
  'skeleton.fact.lambeosaurus':
    'Its crest looks like a hatchet: one part points forward, one part back.',
  'skeleton.fact.chasmosaurus': 'Its frill is huge but has two big windows in it, so it was light.',
  'skeleton.fact.psittacosaurus':
    'It had a beak like a parrot, and swallowed little stones to grind food in its tummy.',
  'skeleton.fact.hypsilophodon':
    'A small, fast runner with a stiff tail that helped it turn sharply.',
  'skeleton.fact.yutyrannus': 'A big cousin of the T-rex that was covered in long fluffy feathers.',
  'skeleton.fact.suchomimus':
    'Its jaws had about a hundred hooked teeth for catching fish, and its thumb a big claw.',
  'skeleton.fact.ouranosaurus':
    'Tall spines on its back held up a hump or a sail, maybe to store food for dry times.',
  'skeleton.fact.sauropelta':
    'Long spikes guarded its neck and shoulders, like a collar of thorns.',
  'skeleton.fact.euoplocephalus': 'Even its eyelids had little bony shields on them!',
  'skeleton.fact.brachiosaurus':
    'Its front legs are longer than its back legs, so its back slopes down like a giraffe’s.',
  'skeleton.fact.apatosaurus': 'Its neck bones are wide and heavy, and its neck was very strong.',
  'skeleton.fact.camarasaurus':
    'Its skull is short and boxy with big holes for its nose, and spoon-shaped teeth.',
  'skeleton.fact.saltasaurus': 'A longneck with armour: thousands of small bony bumps in its skin.',
  'skeleton.fact.coelophysis':
    'Its bones are hollow like a bird’s; hundreds of its skeletons were found in one place.',
  'skeleton.fact.herrerasaurus':
    'One of the very first dinosaurs: its skeleton is older than almost all the others.',
  'skeleton.fact.eoraptor':
    'An early little dinosaur with two kinds of teeth: for meat and for plants.',
  'skeleton.fact.dakotaraptor': 'Bumps on its arm bones show where big wing feathers grew.',
  'skeleton.fact.albertosaurus':
    'Lighter than a T-rex and with longer legs, so it could run faster.',
  'skeleton.fact.daspletosaurus':
    'Its face had rough bumps and its jaws many big teeth: a close cousin of the T-rex.',
  'skeleton.fact.tarbosaurus': 'The T-rex of Asia: its arms were the tiniest of all its family.',
  'skeleton.fact.majungasaurus':
    'A single small horn-bump sits on top of its head, and its skull is short and thick.',
  'skeleton.fact.concavenator':
    'Two tall bones on its back, just before the hips, made a strange little hump.',
  'skeleton.fact.shunosaurus': 'A longneck with a little bony club at the end of its tail.',
  'skeleton.fact.mamenchisaurus':
    'Its neck was half as long as its whole body: one of the longest necks ever.',
  'skeleton.fact.centrosaurus':
    'One big horn on its nose, and two hooks curling forward from the top of its frill.',
  'skeleton.fact.pentaceratops':
    'Its frill is so long that its skull is one of the longest of any land animal.',
  'skeleton.fact.einiosaurus': 'Its nose horn curls down and forward, like a bottle opener.',
  'skeleton.fact.minmi':
    'A small armoured dinosaur from Australia with bony plates even on its belly.',
  'skeleton.fact.gastonia':
    'Spikes stick out from its sides all the way to the tail, like a walking cactus.',
  'skeleton.fact.tenontosaurus':
    'Its very long tail was held stiff by bony rods along the backbone.',
  'skeleton.fact.muttaburrasaurus':
    'Its snout had a big hollow bump on top, maybe for loud honking calls.',
  'skeleton.fact.pteranodon':
    'It had no teeth at all, and a long bony crest pointing backwards from its head.',
  'skeleton.fact.tapejara': 'Its crest was taller than its head, like a big sail on its nose.',
  'skeleton.fact.dsungaripterus':
    'Its jaws curve up at the tip like tweezers, for picking shellfish from the rocks.',
  'skeleton.fact.tupandactylus': 'Its crest was a huge thin sail of skin held up by a bony rod.',
  'skeleton.fact.nyctosaurus': 'Its crest looks like a giant antler, longer than its whole body.',
  'skeleton.fact.anhanguera':
    'Rounded crests on the tips of its jaws helped it cut through water when it caught fish.',
  'skeleton.fact.elasmosaurus': 'Its neck has about 70 bones: more than any other animal’s neck.',
  'skeleton.fact.liopleurodon':
    'A short neck and a huge head with long, strong jaws: a hunter of the sea.',
  'skeleton.fact.tylosaurus': 'Its snout ends in a hard bony point, good for ramming.',
  'skeleton.fact.kronosaurus':
    'Its skull was about as long as a grown-up is tall, with teeth like bananas.',
  'skeleton.fact.dakosaurus':
    'A sea crocodile with flippers and a tail fin, and big teeth like a T-rex’s.',
  'skeleton.fact.sarcosuchus': 'It was as long as a bus, and its snout ends in a big round bump.',
  'skeleton.fact.simosuchus':
    'A small crocodile with a short pug nose and leaf-shaped teeth for plants.',
  'skeleton.fact.didelphodon':
    'A little mammal with a very strong bite, able to crack snail shells.',
  'skeleton.fact.castorocauda': 'A swimming furry animal with a flat tail like a beaver’s.',
  'skeleton.fact.protostega':
    'Its shell was not solid: there were big gaps between its ribs, so it was light for swimming.',
  'skeleton.fact.metoposaurus':
    'Its eyes sit far forward on a flat head, which is as wide as a car tyre.',
  'skeleton.fact.palaeosaniwa':
    'A giant lizard, a cousin of today’s monitor lizards, with a long strong tail.',
  'find.fossil.ammonite.story':
    'An ammonite lived in the sea in a coiled shell, like a snail with tentacles. As it grew, it built new rooms in its shell and lived in the last one. Some ammonites were as big as a car wheel!',
  'find.fossil.fern.story':
    'Ferns grew everywhere long before flowers appeared, and many plant-eaters loved to munch them. A leaf fell into soft mud, the mud turned to stone, and the leaf left its picture there.',
  'find.fossil.footprint.story':
    'A dinosaur walked over wet sand by a lake. The sand dried, new layers covered it, and the footprint stayed for millions of years. From a footprint scientists can tell how fast its owner walked.',
  'find.fossil.egg.story':
    'This egg never hatched: it turned to stone. Some dinosaur eggs are round like balls, others long like loaves of bread. Inside some stone eggs scientists have even found tiny baby bones.',
  'find.fossil.tooth.story':
    'A big pointed tooth with tiny notches on its edge, like a bread knife. Meat-eaters lost teeth all their lives, and a new one always grew in its place. That is why their teeth are such a common find.',
  'find.fossil.shell.story':
    'A sea shell high up on dry land? Yes: long ago a warm shallow sea covered this valley. When the sea went away, its shells stayed in the stone.',
  'find.fossil.coprolite.story':
    'Yes, this is stone poo! It is called a coprolite. It is very useful: inside it scientists find bits of bones and plants and learn what a dinosaur had for dinner. And do not worry, it no longer smells.',
  'find.fossil.feather.story':
    'A feather pressed into stone. Many small dinosaurs had feathers, and birds are the grandchildren of dinosaurs. So a sparrow on a roof is a very small cousin of the T-rex!',
  'find.fossil.fish.story':
    'A whole fish in stone, with every fin and every thin bone. It sank to the quiet bottom of a lake, and fine mud covered it so gently that nothing broke.',
  'find.fossil.dragonfly.story':
    'Long before the dinosaurs there were dragonflies with wings as wide as a seagull’s. This one is smaller, but you can still see the fine net of veins on its wings.',
  'find.fossil.seaUrchin.story':
    'A sea urchin lost its spines, but its round shell with five rows of dots stayed. Long ago people found such stones and called them fairy loaves.',
  'find.fossil.pinecone.story':
    'A pine cone from a tree that grew when dinosaurs walked here. Tall trees with cones were the food of the long-necked giants, who could reach their tops.',
  'find.amber.mosquito.story':
    'Amber is old tree resin that turned hard and clear like honey-coloured glass. A mosquito landed on a sticky drop and stayed inside it for millions of years.',
  'find.amber.feather.story':
    'A tiny feather in amber, still soft-looking and with its colour. Scientists once found the whole feathered tail of a little dinosaur in a piece of amber like this.',
  'find.amber.ant.story':
    'An ant that walked along a tree trunk a hundred million years ago. Ants were already busy then, just like today, and they look almost the same.',
  'find.amber.spider.story':
    'A little spider caught in resin, with all its eight legs. Spiders were spinning webs between the ferns while dinosaurs walked below.',
  'find.amber.flower.story':
    'One of the first flowers on Earth! Flowers appeared in the time of the dinosaurs, and slowly the green world became colourful.',
  'find.amber.beetle.story':
    'A beetle with a shiny back. Beetles are among the most numerous animals on Earth, and they have been crawling around since long before the dinosaurs.',
  'find.item.compass.story':
    'Professor Lina Vale’s brass compass, with her initials L. V. on the lid. In the diary Sam wrote that Lina lost it on the very first day, while running after a little raptor to see where its nest was.',
  'find.item.spectacles.story':
    'Round spectacles with one cracked glass. They are Mira’s: she bent down to look at a strange flower, and a curious longneck sniffed her hat. Mira jumped, and the spectacles flew into the grass.',
  'find.item.watch.story':
    'Bo’s pocket watch. Bo always said: "Dinner is at seven, dinosaurs or no dinosaurs!" The watch stopped at five past seven. Did dinner happen that day? The diary does not say.',
  'find.item.notebook.story':
    'A small notebook full of numbers: how tall each dinosaur was, how far it walked, how many eggs were in its nest. On the last page Lina wrote: "We must count everything before anyone believes us."',
  'find.item.lantern.story':
    'The camp lantern that hung by the tents every night. Sam wrote that its light was the only thing that kept the curious little dinosaurs from stealing Bo’s pancakes.',
  'find.item.mapTube.story':
    'A leather tube for Tom’s maps. Inside is a rolled-up sketch: the valley with a big question mark far in the north, and the words "Something big lives here. Go back with more darts."',
  'find.item.whistle.story':
    'A brass whistle on a string. The expedition used it to call each other in the tall ferns: one whistle meant "come here", two meant "look, a new dinosaur!", three meant "run!".',
  'find.item.photo.story':
    'An old photograph of five smiling people by a dusty truck: Lina, Tom, Mira, Bo and Sam, on the day they arrived. Behind them, very small, a long neck peeks out of the trees.',
  'find.item.key.story':
    'A heavy old key with a dinosaur head on its handle. Lina had it made for the lab’s big cupboard, where the most precious flasks were kept. The lock was never found.',
  'find.item.letter.story':
    'A sealed letter that Sam never sent home: "Dear Mum, I am well. I eat a lot. Today a dinosaur ate my hat. Please do not tell Grandma, she will worry. Love, Sam."',
  'prompt.museum.stand': '{@E} — put bones on this skeleton 🦴',
  'museum.board.title': '🦴 The skeleton of {name}',
  'museum.board.unknown': 'an unknown animal',
  'museum.board.count': 'Bones in place: {n} of 5',
  'museum.board.howto':
    'Drag a bone from your bag onto its place in the chalk outline. Or click a bone, then its place.',
  'museum.board.keys': '← → choose a bone · ↑ ↓ choose a place · E put it · Esc walk away',
  'museum.board.bag': 'Bones of this hall in your bag',
  'museum.board.empty': 'No bones of this hall in your bag yet. Dig them out at the dig sites ⛏️',
  'museum.board.places': 'Places on the skeleton',
  'museum.board.right': '✨ The bone is in its place!',
  'museum.board.whole':
    '🎉 The skeleton is whole! The chalk outline is gone: now it is a real skeleton.',
  'museum.board.otherKind':
    'Hmm, this bone is from another animal: {name}. Its skeleton stands on another pedestal.',
  'museum.board.otherPlace': 'Not here: this is the {part}. Look for its place in the outline.',
  'museum.board.pick': 'First choose a bone from the bag.',
  'museum.board.close': '🚶 Walk away',
  'prompt.museum.exit': '{@E} — go out into the valley',
  'prompt.museum.tools': '{@E} — take the old shovel and brush 🪏🖌️',
  'prompt.museum.repair':
    '🧱 The {hall} is closed by fallen stones. {@E} — clear them away: 🪙 {coins}, 🪵 {planks}, 🔩 {metal}',
  'museum.keys':
    'WASD — walk · Shift — run · E — action · V — camera · the wheel — nearer or farther · 🖱️ drag the mouse — look around and up at the ceiling',
  'museum.gallery': 'The great gallery',
  'jungle.walk': '🚶 On foot',
  'jungle.fly': '🦅 Flying',
  'jungle.time.day': '☀️ Day',
  'jungle.time.sunset': '🌅 Sunset',
  'jungle.time.night': '🌙 Night',
  'jungle.counter': '📊 Counter',
  'jungle.height': 'Height: {n} m',
  'jungle.loading': '🌿 The jungle is growing…',
  'biome.name.forest': '🌳 Forest',
  'biome.name.taiga': '🌲 Pine forest',
  'biome.name.meadow': '🌼 Meadow',
  'biome.name.swamp': '🐸 Swamp',
  'biome.name.lake': '🦆 Lake',
  'biome.name.desert': '🌵 Desert',
  'biome.name.snow': '❄️ Snow',
  'biome.name.rocks': '🪨 Rocks',
  'biome.name.volcano': '🌋 Volcano',
  'biome.name.jungle': '🌴 Jungle',
  'biome.loading.forest': '🌳 The forest is growing…',
  'biome.loading.taiga': '🌲 The pines are growing…',
  'biome.loading.meadow': '🌼 The meadow is blooming…',
  'biome.loading.swamp': '🐸 The swamp is waking up…',
  'biome.loading.lake': '🦆 The lake is filling…',
  'biome.loading.desert': '🌵 The sand is settling…',
  'biome.loading.snow': '❄️ The snow is falling…',
  'biome.loading.rocks': '🪨 The rocks are rising…',
  'biome.loading.volcano': '🌋 The volcano is waking up…',
  'look.loading': '🪵 Getting the showcase ready…',
  'look.choose': 'What to show',
  'look.thing.chop': '🪓 Chopping a tree',
  'look.chop.go': '🪓 Chop',
  'look.thing.mine': '⛏️ The mine',
  'look.mine.go': '⛏️ Dig',
  'look.mine.day': '⛏️ A day goes by: the vein of ore grows back',
  'look.thing.camp': '🏕️ The home camp',
  'look.camp.go': '🔥 Light the lamps',
  'look.camp.day': '🌙 Evening in the camp',
  'look.thing.dark': '🏰 The Dark Town',
  'look.dark.go': '🐾 Free the little one',
  'look.dark.day': '✨ The crystal turned white: the little one is free!',
  'look.thing.farm': '🏡 The farm',
  'look.farm.go': '🥚 Feed and hatch',
  'look.farm.day': '🐣 A little one has hatched!',
  'look.thing.places': '🗺️ Places of the world',
  'look.places.go': '🔍 Explore',
  'look.places.day': '✨ The signs on the stones are glowing!',
  'look.thing.hero': '🧒 The explorer and friends',
  'look.hero.go': '🎒 Off we go!',
  'look.hero.day': '🦖 Everyone is ready to set off!',
  'look.thing.zoo': '🦖 The dinosaur park',
  'look.thing.portals': '🌀 The portals',
  'look.zoo.go': '🍖 Feed them',
  'look.portals.go': '🌀 Through the portal!',
  'look.zoo.day': '🦖 {n} dinosaurs in the park',
  'look.portals.day': '🌀 Through portal {n}',
  'look.toStage': '📷 Back to the showcase',
  'look.chop.day': '🌱 Day {n}: a young tree is growing where the stump was',
  'scene.choose': 'Scene',
  'scene.group.places': '🌍 Places',
  'scene.group.looks': '🎬 Showcases',
  'scene.group.dinos': '🦖 Dinosaurs',
  'scene.dino.one': '🔍 One species close up',
  'biome.choose': 'Place',
  'biome.sound.on': '🔊 Sound',
  'biome.sound.off': '🔇 Sound',
  'jungle.creature.choose': 'Species',
  'jungle.creature.trex': '🦖 T-rex',
  'jungle.creature.diplodocus': '🦕 Diplodocus',
  'jungle.creature.ptero': '🦅 Pterodactyl',
  'jungle.move.stand': '🧍 Stand',
  'jungle.move.walk': '🐾 Walk',
  'jungle.move.eat': '🌿 Eat leaves',
  'jungle.move.swim': '🌊 Swim',
  'jungle.move.fly': '🦅 Fly',
  'jungle.move.preen': '✨ Preen wings',
  'jungle.move.roar': '📣 Roar',
  'jungle.move.look': '👀 Look at me',
  'jungle.coloring': '🎨 Colours {n}',
  'jungle.hatching': '🥚 The dinosaur is hatching…',
  'jungle.creature.hint': '🖱️ Drag to walk around the dinosaur · the wheel — closer or farther',
  'jungle.keys':
    'WASD — walk · Shift — faster · F — fly or land · the wheel — flight height · T — time of day · 🖱️ drag the mouse — look around',
  'museum.plaque.unknown': '❓ An animal you have not met yet',
  'museum.plaque.bones': '🦴 Bones on the skeleton: {n} of 5',
  'prompt.museum': '{@E} — go into the old museum 🏛️',
  'museum.hall.entrance': 'Entrance hall',
  'museum.hall.predators': 'Hall of the Hunters',
  'museum.hall.longnecks': 'Hall of the Long Necks',
  'museum.hall.horned': 'Hall of Horns and Armour',
  'museum.hall.duckbills': 'Hall of the Duck-bills and Plant-eaters',
  'museum.hall.small': 'Hall of the Small and Feathered',
  'museum.hall.sky': 'Hall of the Sky',
  'museum.hall.sea': 'Hall of the Sea',
  'museum.hall.neighbours': 'Hall of the Neighbours',
  'museum.hall.fossils': 'Hall of Fossils and Amber',
  'museum.hall.expedition': 'Hall of the Old Expedition',
  'museum.reward.hat': 'the archaeologist’s helmet',
  'museum.reward.goldBrush': 'the golden brush (more strength in every dig)',
  'museum.reward.rareEgg': 'a rare egg (it is in the nest already)',
  'museum.reward.bag': 'the finds bag (one more dig site on the map)',
  'museum.reward.lantern': 'the lantern (digs at night are bright)',
  'museum.reward.medal': 'the hall’s medal (in the trophies)',
  'msg.museum.noPay':
    '🧱 To clear the stones away you need 🪙 {coins}, 🪵 {planks} and 🔩 {metal}.',
  'msg.museum.repaired': '🏛️ The stones are cleared away: the {hall} is open!',
  'msg.museum.tools':
    '🖌️🪏 You took the old brush and shovel! Now you can dig at the ⛏️ dig sites.',
  'msg.museum.lens':
    '🔍 Three whole skeletons! The museum gives you a magnifier: once per dig it shows what lies under a cell.',
  'msg.museum.reward': '🏆 The {hall} is complete! Your reward: {what}.',
  'msg.shop.wideBrush': '🖌️ A wide brush! Every dig now has more strength.',
  'msg.shop.strongShovel': '🪏 A strong shovel! It moves a rock in one stroke.',
  'msg.shop.toolHave': 'You have this one already.',
  'msg.shop.toolLocked': 'First find the old tools in the museum near the farm.',
  'ui.shop.toolHave': 'you have it',
  'ui.shop.toolLocked': 'first find the old tools in the museum',
  'ui.outfit.hat.digger': 'Archaeologist’s helmet',
  'ui.field.dig': '⛏️ A dig',
  'ui.bigMap.mine': 'Mine (metal)',
  'ui.bigMap.dig': 'A dig site: something old lies under the ground',
  'ui.dig.brush': 'Brush',
  'ui.dig.shovel': 'Shovel',
  'ui.dig.lens': 'Magnifier',
  'ui.dig.strength': '💪 Strength: {n} of {max}',
  'ui.dig.info': 'How to dig',
  'ui.dig.tip':
    'The brush (1) takes one layer and never breaks anything. The shovel (2) takes two layers at once and moves rocks, but breaks a find it hits! An open cell shows how many find cells are next to it.',
  'ui.dig.rockCell': 'A rock (only the shovel moves it)',
  'ui.dig.earthCell': 'Earth: {n} layers',
  'ui.dig.brokenCell': 'A broken find',
  'ui.dig.openCell': 'Open ground; finds next to it: {n}',
  'ui.dig.hard': '🪨 A rock! The brush can’t move it: only the shovel can.',
  'ui.dig.broke': '💥 Oh no! The shovel hit a find and broke it.',
  'ui.dig.out': '✨ Dug out whole: {name}! It is already in your collection.',
  'ui.dig.hidden': '🔎 Finds hidden in the ground: {n}',
  'ui.dig.hiddenMore': '🔎 Still hidden in the ground: {n}. Keep digging!',
  'ui.dig.allOut': '✨ Everything is found!',
  'ui.dig.dugOut': '✨ Dug out:',
  'find.ofSpecies': '{species}: {what}',
  'msg.dig.out':
    '✨ Dug out whole: {what}! It is already in your collection: the journal 📔, the Finds tab. Still hidden in the ground: {left}. Keep digging!',
  'msg.dig.outBone':
    '✨ Dug out whole: {what}! It is already in your collection: the journal 📔, the Finds tab; put bones on the pedestals in the museum. Still hidden in the ground: {left}. Keep digging!',
  'ui.dig.found': '✨ Found and taken to the collection:',
  'ui.dig.brokenList': '💥 Broken by the shovel (lost):',
  'ui.dig.leftList': '⛰️ Left in the ground (no strength left):',
  'msg.dig.noTools':
    '⛏️ You need a shovel and a brush to dig. They are in the old museum near the farm!',
  'msg.dig.again': '⛏️ The dig is just as you left it. Go on!',
  'msg.dig.open1': '⛏️ A small dig: one find lies here. Brush carefully!',
  'msg.dig.open2': '⛏️ A bigger dig with rocks: two finds lie here.',
  'msg.dig.open3': '⛏️ A big dig far from home: three finds lie here, maybe even amber!',
  'msg.dig.found':
    '✨ The dig is done! Into the collection: {finds:list}. Look at them in the journal 📔, the Finds tab. A new dig site is on the map.',
  'msg.dig.foundBroke':
    '✨ The dig is done! Into the collection: {finds:list}; broken: {broken}. Look at them in the journal 📔, the Finds tab. A new dig site is on the map.',
  'msg.dig.broke':
    '💥 The dig is over, and the shovel broke what lay here (broken: {broken}). Next time, the brush near the numbers! A new dig site is on the map.',
  'msg.dig.empty':
    '⛰️ Out of strength: the finds stay in the ground. A new dig site is on the map.',
  'find.bone.skull': 'skull',
  'find.bone.spine': 'neck and backbone',
  'find.bone.ribs': 'ribs',
  'find.bone.legs': 'leg bones',
  'find.bone.wings': 'wing bones',
  'find.bone.flippers': 'flipper bones',
  'find.bone.tail': 'tail',
  'find.fossil.ammonite.name': 'Ammonite',
  'find.fossil.fern.name': 'Fern leaf in stone',
  'find.fossil.footprint.name': 'Dinosaur footprint',
  'find.fossil.egg.name': 'Stone egg',
  'find.fossil.tooth.name': 'Big tooth',
  'find.fossil.shell.name': 'Ancient shell',
  'find.fossil.coprolite.name': 'Coprolite (stone poo!)',
  'find.fossil.feather.name': 'Feather in stone',
  'find.fossil.fish.name': 'Stone fish',
  'find.fossil.dragonfly.name': 'Giant dragonfly in stone',
  'find.fossil.seaUrchin.name': 'Sea urchin',
  'find.fossil.pinecone.name': 'Stone pine cone',
  'find.amber.mosquito.name': 'Amber with a mosquito',
  'find.amber.feather.name': 'Amber with a little feather',
  'find.amber.ant.name': 'Amber with an ant',
  'find.amber.spider.name': 'Amber with a spider',
  'find.amber.flower.name': 'Amber with a flower',
  'find.amber.beetle.name': 'Amber with a beetle',
  'find.item.compass.name': 'Old brass compass',
  'find.item.spectacles.name': 'Round spectacles',
  'find.item.watch.name': 'Pocket watch',
  'find.item.notebook.name': 'Field notebook',
  'find.item.lantern.name': 'Camp lantern',
  'find.item.mapTube.name': 'Map tube',
  'find.item.whistle.name': 'Brass whistle',
  'find.item.photo.name': 'Old photograph',
  'find.item.key.name': 'Old key',
  'find.item.letter.name': 'Sealed letter',
  'ui.field.place.nest': '🪺 The old nests',
  'ui.oddEgg.round': 'Round {n} of {all}',
  'ui.oddEgg.egg': 'egg {n}',
  'ui.stars.guess': 'Who hides in the stars? Draw and see!',
  'ui.stars.who': 'In the stars: {species:emoji} {species}!',
  'ui.stars.star': 'star {n}',
  'ui.pedia.skeleton': '🦴 Its whole skeleton stands in the museum: you put it together.',
  'ui.pedia.seen': '📷 Seen and photographed, not caught yet.',
  'ui.photo.hint':
    '📷 P — take the photo · Esc — put the camera away. Put a dinosaur in the middle!',
  'ui.photo.hintPad':
    '📷 LB — take the photo · B — put the camera away. Put a dinosaur in the middle!',
  'ui.album': '📷 Photo album',
  'ui.album.none':
    'No photos yet. Press P in the forest to look through the camera, and P again to take a photo.',
  'ui.album.count': 'Photos: {n} of {total}',
  'ui.album.view': '🏞️ A view',
  'ui.album.sleep': '💤 asleep',
  'ui.album.night': '🌙 at night',
  'ui.album.back': '← All photos',
  'ui.album.delete': '🗑️ Delete the photo',
  'ui.album.deleteAsk': 'Delete this photo for good?',
  'ui.bigMap': '🗺️ Big map',
  'ui.bigMap.explored': 'Explored: {n}% of the land around home. Walk on, and the fog lifts!',
  'ui.bigMap.toHero': '🔺 To me',
  'ui.bigMap.marks': 'Your signs: {n} of {max}',
  'ui.bigMap.markHint':
    'Pick a sign, then click the map to put it there. It shows on the compass too. Click your sign on the map to take it away. Drag the map to look around.',
  'ui.bigMap.legend': 'What the signs mean',
  'ui.bigMap.filterHint': 'Click a sign to hide it on the map or show it again.',
  'ui.bigMap.you': 'You',
  'ui.bigMap.home': 'The explorers’ camp',
  'ui.bigMap.farm': 'Your farm',
  'ui.bigMap.museum': 'The old museum',
  'ui.bigMap.dark': 'The poachers’ Dark Town',
  'ui.bigMap.camp': 'A poachers’ camp',
  'ui.bigMap.ruin': 'Old ruins',
  'ui.bigMap.lab': 'A lost lab',
  'ui.bigMap.mystery': 'Mystery places: stones, bones, nests, the expedition’s camp',
  'ui.bigMap.portal': 'Portal arches of the ancient people (✓ awake)',
  'ui.bigMap.page': 'A page of the diary lies here',
  'ui.bigMap.goal': 'Where to go: who to find',
  'ui.bigMap.mark': 'Your own signs',
  'ui.bigMap.done': 'Done already',
  'ui.bigMap.close': 'Close the map (M)',
  'msg.weather.rainbow': '🌈 A rainbow! The rain is over, and a rainbow stands over the land.',
  'msg.volcano.awake':
    '🌋 The volcano woke up! Lava flies from the crater and runs down the slopes. It is safe to watch from here. Mira wrote about it in her notes in the backpack.',
  'msg.noDarts':
    'No darts left! Buy some in the shop tent 🏕️ at the camp, or earn them with quests.',
  'msg.dartHit':
    '🎯 Hit! {species:emoji} {species}: {left} more {left#dart|darts} and it falls asleep.',
  'msg.asleep': '😴 {species:emoji} {species} fell asleep! Walk up and press {@E} while it sleeps.',
  'msg.scared':
    '😱 {species:emoji} {species} scared you! Courage {hearts}. Run ({@RUN}) or put it to sleep!',
  'msg.fainted': 'You got very scared and ran home. Have a rest — your courage is full again ❤️',
  'msg.trapSprung':
    '🪤 {species:emoji} {species} got caught in the net! It sleeps — take it ({@E}).',
  'msg.needCloud': '🌫️ The sleep cloud is in a golden crate in an abandoned centre.',
  'msg.needNet': '🪤 Net traps are in a golden crate in an abandoned centre.',
  'msg.noNets': '🪤 No nets left.',

  // What pressing E would do.
  'prompt.box': '{@E} — open the box 📦',
  'prompt.box.gold': '{@E} — open the golden crate ✨',
  'prompt.debris': '{@E} — take the wreckage apart 🪵',
  'prompt.home': '{@E} — enter the research camp 🏕️ (the quest board is inside)',
  'prompt.tent.quests': '{@E} — 📋 the quest tent: people ask for help',
  'prompt.tent.shop': '{@E} — 🏪 the shop tent',
  'prompt.tent.nest': '{@E} — 🪺 the nest tent: eggs and babies',
  'prompt.tent.work': '{@E} — 🧩 the puzzle tent: solve them for coins',
  'prompt.tent.pedia': '{@E} — 📖 the Dinopedia tent',
  'prompt.lab': '{@E} — go into the lab 🧪',
  'msg.lab.enter': '🧪 You are in the lab: study dinosaur DNA and cross two kinds!',
  'ui.camp.close': '✕ Back outside',
  'prompt.dark': '{@E} — go up to the Dark Town 🏯',
  'prompt.camp': '{@E} — open the cage ⛺',
  'prompt.dino': '{@E} — {species:emoji} {species}: card, move to another pen',
  'prompt.feeder': '{@E} — put {food} in the feeder (feeder {stock}, you have {have})',
  'prompt.feeder.full': 'The feeder is full {food}',
  'prompt.garden': '{@E} — pick carrots 🥕 ×{n}',
  'prompt.garden.growing': '🥕 The carrots are growing…',
  'prompt.pond': '{@E} — catch fish 🐟 ×{n}',
  'prompt.pond.growing': '🐟 The fish are growing…',
  'prompt.incubator': '{@E} — look into the incubator 🥚',
  'prompt.board': '{@E} — read the farm board 📋: who lives where and who needs help',
  'prompt.kassa': '{@E} — take the money 🪙{coins}',
  'prompt.kassa.waiting': '🎟️ The ticket booth waits for visitors',

  // Build mode.
  'build.removeWhat': 'Walk up to the building you want to remove',
  'build.moveWhat': 'Walk up to the building you want to move',
  'build.pick': '{@E} — pick up {item:emoji} {item}',
  'build.put': '{@E} — put {item:emoji} {item} here ({@Q} — turn)',
  'build.remove': '{@E} — remove {item:emoji} {item} (you get back {cost})',
  'build.locked': 'Opens when the farm has {stars} ⭐',
  'build.noMoney': 'Not enough: you need {cost}',
  'build.build': '{@E} — build {item:emoji} {item} ({cost})',
  'ui.habitat': 'lives in {biomes:list}, from {dist} m from home',
  'ui.habitat.near': 'lives in {biomes:list}, right next to home',
  'ui.farm.missing': 'Not on the farm yet:',
  'goal.next': '🎯 {goal}',
  'guide.pen': 'Build a pen on the farm 🏡 — press {@B} there',
  'guide.catch': 'Catch a dinosaur 🦕: darts {@FIRE}, then {@E}',
  'guide.dinos': 'Catch {n} more {n#dinosaur|dinosaurs} for the farm',
  'guide.species': 'Find a new kind: {species:emoji} {species} — {where}',
  'guide.buildings': 'Build {n} more {n#building|buildings} on the farm',
  'guide.happy': 'Make the dinosaurs happier: food, water, toys and friends',
  'guide.homeless':
    'Dinosaurs without a home: {n}. Build {item:emoji} {item:lc} for them ({@B}) — only dinosaurs in pens count for stars',
  'guide.land':
    '{item:emoji} There is no room on the farm for a {item:lc}. Buy more land in the shop 🗺️ — the farm grows by a row of cells on every side',
  'guide.noRoomFull':
    '{item:emoji} There is no room for a {item:lc}, and the farm is as big as it gets. Move (M) or remove (X) a building in build mode ({@B})',
  'guide.stolen':
    '🔓 Your {species:lc} was led away by poachers! It waits in their cage: {dir}, about {dist} m from the farm. Open the lock and bring it home',
  'guide.metal':
    'For {item:emoji} {item:lc} you need {n} more 🔩 metal: dig ore in a mine ⛏️ in the rocks (the pickaxe is sold in the shop tent), or buy metal there',
  'guide.rare':
    'Find {n} more dinosaur of a rare colour ✨ (catch one in the wild, or wait for a happy pair on the farm, or make one in the lab)',
  'guide.kassa': 'Build a ticket booth 🎟️ — visitors will come',
  'guide.visitors': 'Wait for visitors 🎟️: {n} more to come',
  'guide.dark': 'Five stars! Go to the Dark Town 🏯 and open its gate: fix the wires 🔌',
  'guide.done': 'Find every dinosaur and colour for the Dinopedia 📖',
  'problem.outside': 'You can only build on the farm 🏡',
  'problem.blocked': 'Another building is in the way',
  'problem.gate': 'Do not block the gate of a pen',
  'problem.hero': 'Step back a little',
  'problem.way': '🚧 That would block the way — leave a path',
  'build.noRoomLand':
    '🗺️ No room for it anywhere on the farm. Buy more land in the shop — the farm will grow!',
  'build.noRoomFull':
    '🧹 No room for it anywhere, and the farm is as big as it gets. Move (M) or remove (X) something first.',

  // Farm goals and homes.
  'goal.dinos': 'Dinosaurs in pens: {have} of {need}',
  'goal.species': 'Different kinds: {have} of {need}',
  'goal.buildings': 'Buildings on the farm: {have} of {need}',
  'goal.happy': 'Dinosaur happiness: {have} of {need}',
  'goal.rare': 'Rare colours ✨: {have} of {need}',
  'goal.visitors': 'Visitors 🎟️: {have} of {need}',
  'home.waiting': 'waiting for a pen {item:emoji}',
  'home.pen': 'in a pen {item:emoji}',

  // Quests.
  'quest.catch': 'Catch: {species:emoji} {species}',
  'quest.catchMany': 'Catch: {species:emoji} {species} ×{n}',
  'quest.veg': 'Bring 🥕 ×{n}',
  'quest.food': 'Bring 🍖 ×{n}',
  'quest.grow': 'Grow a baby into a grown-up',
  'quest.growMany': 'Grow babies into grown-ups ×{n}',
  'quest.hatch': 'Hatch a baby from an egg 🥚',
  'quest.hatchMany': 'Hatch babies from eggs 🥚 ×{n}',
  'quest.build': 'Build on the farm: {item:emoji} {item:lc}',
  'quest.puzzle': 'Solve puzzles in the puzzle tent 🧩 ×{n}',
  'quest.visitors': 'Welcome visitors to the farm 🎟️ ×{n}',
  'quest.happy': 'Make {n} {n#dinosaur|dinosaurs} happy 😍 (happiness {score}+)',
  'msg.camp.empty': '⛺ The camp is empty: the poachers ran away. The dinosaurs here are free!',
  'msg.camp.guards':
    '🦖 The poachers’ guard predators are awake ({n})! Put them to sleep with darts first.',
  'msg.camp.lock': '🔒 The cage has a code lock. Guess the code!',
  'msg.camp.freed':
    '🎉 The cage is open! {species:emoji} {n} {n#dinosaur goes|dinosaurs go} to your farm. The poachers ran away! 🏃💨 +🪙{coins}',
  'msg.won':
    '🏆 The poachers’ chief got scared and ran out of the tower! 🏃💨 The Dark Town is free, and the legendary 🐲 Tyrannotitan walked out of the tower! {species:emoji} go to your farm. +🪙{coins}',
  'msg.dark.free': '🏯 The Dark Town is quiet now: no poachers left. Well done, keeper!',
  'msg.crate.locked': '🔌 The golden crate is in a safe, and the safe has no power. Fix the power!',
  'msg.crate.powered': '💡 The power is on! The safe is open — take the golden crate ({@E}).',
  'msg.raid.coming':
    '🌙 A poacher with a {species:emoji} {species:acc} is sneaking to your farm! Put the predator to sleep before it gets there — the compass shows 🦹.',
  'msg.raid.stopped':
    '😴 The poacher’s {species:emoji} fell asleep, and the poacher ran away! 🏃💨 You can take the {species:acc} to the farm ({@E}).',
  'msg.raid.tower': '🗼 The watchman on the tower rang the bell — the poacher ran away!',
  'msg.raid.guard': '🛡️ The guard {species:emoji} {species} chased the poacher away!',
  'msg.raid.star': '{species:emoji} The farm star roared — the poacher ran away in fright!',
  'msg.raid.happy':
    '🦹 A poacher came to the farm, but your dinosaurs are happy and did not go with him!',
  'dir.n': 'to the north',
  'dir.e': 'to the east',
  'dir.s': 'to the south',
  'dir.w': 'to the west',
  'msg.raid.took':
    '😢 A poacher led a sad {species:emoji} {species:acc} away to his camp ⛺ — it is {dir}, {dist} m from the farm. Free it from the cage!',
  'quest.free': 'Free a poachers’ camp ⛺',
  'quest.photoKinds': 'Photograph {n} kinds you have never photographed 📷',
  'quest.photoNight': 'Photograph a dinosaur at night 📷🌙',
  'quest.photoSleep': 'Photograph a sleeping {species:emoji} {species} 📷💤',
  'ui.work.wireOn': 'wire with power',
  'ui.work.wireOff': 'wire without power',
  'ui.work.lockTry': 'right place: {exact}, other place: {present}',
  'ui.work.lockNow': 'your code',
  'ui.work.erase': 'erase',
  'ui.work.lockHelp':
    '🟢 right symbol in the right place · 🟡 right symbol in another place · ⚪ none of them',
  'ui.hud.raid': '🦹 A poacher is going to the farm!',
  'ui.field.camp': '⛺ The lock of the cage',
  'prompt.flask': '{@E} — look at the glowing flask 🧪',
  'msg.flask.found':
    '🧪 A rare dinosaur is asleep in this flask! The lab is long abandoned, and the flask has a hard lock. Solve the puzzle to open it.',
  'msg.flask.empty': '🧪 This flask is empty now: its dinosaur lives on your farm.',
  'msg.flask.opened':
    '🧪 The flask opened! {species:emoji} A baby {species:acc} {colorTag} was asleep inside. It is at your farm now — give it a pen and feed it!',
  'ui.field.flask': '🧪 The flask of a lost lab',
  'ui.labs.opened': '🧪 Lost labs opened: {n}',
  'ui.labs.hint':
    'In every biome one lost lab may hide, and a rare dinosaur sleeps in its glowing flask. Look for 🧪 on the compass!',
  'ui.field.crate': '🔌 The power of the safe',
  'ui.field.leave': '🚶 Walk away',
  'ui.field.done': '👍 Done',
  'ui.finale.title': '🏆 Keeper of the Valley',
  'ui.finale.text':
    'You freed every camp and the Dark Town. The poachers’ chief ran away without looking back, the poachers left the valley for good, and the dinosaurs are safe! There is a party on the farm 🎉',
  'ui.finale.go': 'Play on 🦕',
  'msg.star.dream':
    '🌟 The sixth star! Your farm is now a «Dream Reserve»! There is no better reserve in the whole valley.',
  'guide.dark.yard':
    'Guards 🦖 sleep in the Dark Town yard: put them to sleep in order — from the smallest to the biggest',
  'guide.dark.tower':
    'The yard is asleep! Open the lock of the chief’s tower 🗼 at the Dark Town gate',
  'goal.dark': '🏯 Free the Dark Town first — then the sixth star «Dream Reserve» opens',
  'msg.dark.gate':
    '🏯 A tricky power keeps the Dark Town gate shut. Lead the power through the wires and the gate opens!',
  'msg.dark.gateOpen':
    '🚪 The gate is open! The chief’s guards are in the yard: a raptor, a dilophosaurus, a carnotaurus and a T-rex. A hint: put them to sleep from the smallest to the biggest — or they all wake up!',
  'msg.dark.yard':
    '🦖 Guards are awake in the yard ({n})! Put them to sleep with darts — from the smallest to the biggest.',
  'msg.dark.wake':
    '😠 Oops! The {species:emoji} woke up too early and woke the whole yard! Start again: with the smallest guard.',
  'msg.dark.tower':
    '🗼 The whole yard is asleep! Here is the chief’s tower with a big code lock. Guess the code!',
  'ui.field.gate': '🚪 The Dark Town gate',
  'msg.dark.door':
    '🚪 The yard sleeps! The chief has locked his door with a code lock. The guards dropped notes about the code — read them and work it out!',
  'msg.dark.doorOpen':
    '🏃 The door creaks open! The chief jumps out of the window and runs along the wall to his tower 🗼. Press E at the gate again to follow him!',
  'ui.field.door': '🚪 The chief’s door',
  'guide.dark.door':
    'The yard is asleep! Open the chief’s door at the Dark Town gate: the guards’ notes tell its code 📝',
  'ui.clue.title': '📝 Notes the guards dropped:',
  'ui.clue.at': '{sym} stands in place {pos}.',
  'ui.clue.notAt': '{sym} is in the code, but not in place {pos}.',
  'ui.clue.out': 'There is no {sym} in the code.',
  'ui.clue.leftOf': '{first} stands somewhere to the left of {second}.',
  'ui.field.tower': '🗼 The lock of the chief’s tower',
  'ui.finale.legend':
    '🐲 The chief hid the legendary {species:acc} in the tower! Now it lives on your farm. There is no other dinosaur like it in the whole world.',
  'ui.finale.next':
    'You can play on: earn the sixth star «Dream Reserve» 🌟, every kind for the Dinopedia, rare colours and new kinds from the lab 🧪.',
  'ui.trophy.title': '🏆 Trophy shelf',
  'ui.trophy.camps': '⛺ Camps freed: {have} of {need}',
  'ui.trophy.dark': '🏯 The Dark Town is free',
  'ui.trophy.legend': '{emoji} The legendary {species}',
  'ui.trophy.stars': '⭐ Farm stars: {have} of {need}',
  'ui.trophy.species': '📖 Kinds in the Dinopedia: {have} of {need}',
  'ui.trophy.colors': '✨ Rare colours found: {n}',
  'ui.trophy.hybrids': '🧪 New kinds from the lab: {n}',
  'ui.farm.dreamStar': 'For star number 6, «Dream Reserve» 🌟:',
  'ui.pedia.legend': '🐲 The legend',
  'ui.farm.night':
    '🌙 At night poachers may come for a sad dinosaur. A 🗼 watchtower, a 🛡️ guard dinosaur (ankylosaurus, stegosaurus…) or a 🌟 big predator star keeps them away — or put their predator to sleep.',
  'ui.farm.guarded': '✅ The farm is guarded.',

  // Screen texts.
  'ui.newGame': '🔄 New game',
  'ui.newGameConfirm': 'Start a new game? Your saved game will be lost.',
  'ui.language': 'Language',
  'ui.farmSign': '🏡 Farm',
  'ui.farmBoard': '📋 Farm board',
  'ui.kassa': '🎟️ Tickets',
  'ui.city.title': '🏕️ Research camp',
  'ui.tab.quests': '📋 Quests',
  'ui.tab.nest': '🪺 Nest',
  'ui.tab.shop': '🏪 Shop',
  'ui.tab.work': '🧩 Puzzles',
  'ui.tab.pedia': '📖 Dinopedia',
  'ui.inv.coins': 'Coins',
  'ui.inv.food': 'Meat and fish (food for meat-eaters)',
  'ui.inv.veg': 'Carrots and berries (food for plant-eaters)',
  'ui.inv.feasts': 'Big meal',
  'ui.inv.darts': 'Darts',
  'ui.inv.planks': 'Planks',
  'ui.inv.metal': 'Scrap metal',
  'ui.inv.eggs': 'Eggs',
  'ui.inv.babies': 'Babies',
  'ui.inv.adults': 'Grown-up dinosaurs',
  'ui.bag': '🎒 Backpack',
  'ui.bag.open': 'Open the backpack: what you have and what it is for',
  'ui.bag.coins':
    'Buy things in the shop tent. You earn them with puzzles in the puzzle tent, at the ticket booth and from quests.',
  'ui.bag.food':
    'Food for meat-eaters: put it in the feeders of their pens. You find it in the forest, catch fish in the pond, or buy it in the shop.',
  'ui.bag.veg':
    'Food for plant-eaters: put it in the feeders of their pens. You pick berries in the forest, grow carrots in the garden, or buy them in the shop.',
  'ui.bag.feasts': 'A baby who eats a big meal grows up at once. You buy it in the shop.',
  'ui.bag.darts':
    'Sleep darts: a dinosaur falls asleep and you can take it to the farm. More in the shop and for quests.',
  'ui.bag.planks':
    'For building on the farm. Cut a tree with your axe 🪓: stand next to it and press E. A stump is left, and in three days the tree grows back.',
  'ui.bag.metal':
    'For big buildings. Dig veins of ore with a pickaxe ⛏️ in the mines in the rocks (a vein grows back in a day), or buy it in the shop.',
  'ui.bag.eggs': 'Put an egg in the nest in the camp, and a baby will hatch.',
  'ui.bag.babies': 'Feed the babies in the nest until they grow up.',
  'ui.bag.adults': 'Grown-up dinosaurs in pens count for the farm stars.',
  'ui.bag.keys': '⌨️ Buttons',
  'ui.bag.close': '✕ Close',
  'ui.journal': '📔 Journal',
  'ui.journal.tab.bag': '🎒 Backpack',
  'ui.journal.tab.books': '📚 Books',
  'ui.journal.tab.pedia': '📖 Dinopedia',
  'ui.journal.tab.photos': '📷 Photos',
  'ui.journal.tab.trophies': '🏆 Trophies',
  'ui.journal.keys': 'Q / E — turn the tabs · J — close',
  'ui.journal.keys.pad': 'LB / RB — turn the tabs · B — close',
  'ui.journal.open': 'Open the journal: the backpack, the books, photos and trophies (J)',
  'ui.settings': '⚙️ Settings',
  'ui.settings.open': 'Settings: language, graphics, sound and a new game',
  'ui.quality': 'Graphics',
  'ui.quality.auto': '🤖 Auto',
  'ui.quality.ultra': '✨ Beautiful',
  'ui.quality.high': '🙂 Normal',
  'ui.quality.low': '⚡ Fast',
  'ui.sound': 'Sound',
  'ui.sound.on': '🔊 Sound on',
  'ui.sound.mute': '🔇 No sound',
  'ui.sound.volume': 'Volume',
  'ui.sound.land': '🌿 Sounds of the land',
  'ui.gfx.title': '🖥️ Graphics now',
  'ui.gfx.fps': '🎞️ Frames a second: {n}',
  'ui.gfx.frame': '⏱️ Frame: {avg} ms, slowest {worst} ms',
  'ui.gfx.level': '🎨 Now: {level}',
  'ui.gfx.byItself': '🤖 Auto',
  'ui.gfx.byHand': '✋ picked by hand',
  'ui.gfx.wait': '🤖 Measuring in {n} s',
  'ui.gfx.measured': '🤖 Measured {n} frames a second → {level}',
  'ui.gfx.stay': '🤖 Measured {n} frames a second → stays',
  'ui.gfx.screen': '🔺 On screen: {tri} triangles, {calls} draws',
  'ui.gfx.world': '🧱 World: {loaded} pieces of {wanted}',
  'ui.gfx.memory': '💾 Memory: {geo} shapes, {tex} pictures, {prog} shaders',
  'ui.gfx.heap': '💾 Page: {mb} MB',
  'ui.gfx.gpu': '🎮 Graphics card: {name}',
  'ui.gfx.gpuWorks': '✅ the graphics card draws',
  'ui.gfx.gpuChip': '🔹 a chip inside the processor',
  'ui.gfx.gpuNone': '🐢 no graphics card: the processor draws',
  'ui.gfx.gpuLost': '🐢 the browser draws without the graphics card',
  'ui.gfx.gpuUnknown': '❔ unknown',
  'ui.gfx.draw': '🖼️ Drawn at {w}×{h}',
  'ui.gpu.lost':
    '🐢 The browser is drawing without the graphics card right now. Close it completely and open it again — it will be faster.',
  'ui.gpu.none':
    '🐢 This computer draws the game without a graphics card. On “⚡ Fast” the game runs smoother.',
  'ui.gpu.toFast': 'Switch to “⚡ Fast”',
  'ui.gpu.keep': 'Keep as it is',
  'ui.gpu.ok': 'Got it',
  'ui.gfx.hide': 'F1 — hide',
  'ui.help.graphics': 'F1 — graphics',
  'ui.help.all': 'H — all hints',
  'ui.help.allPad': '🎮 Back — backpack and all buttons',
  'ui.hud.stars': 'Farm stars',
  'ui.hud.farm': 'Farm',
  'ui.hud.courage': 'Courage',
  'ui.hud.riding': '{species:emoji} Riding a dinosaur · {@R} — get off',
  'ui.hud.target': '{@FIRE} — dart',
  'ui.pad.on': '🎮 Gamepad connected — play with the buttons!',
  'ui.pad.off': '🎮 Gamepad disconnected — keyboard and mouse again',
  'ui.pad.badge': 'Gamepad connected',
  'ui.help.keys':
    'WASD — walk · Shift — run · Space — dart · F — cloud · T — net · E — action · B — build · R — ride · V — camera · 🖱️ drag the mouse — look around and up at the sky · P — photo · M — map · J — journal',
  'ui.help.pad':
    '🎮 Stick — walk · LT — run · RT — dart · A — action · X — cloud · ↓ — net · Y — ride · Start — build · R3 — camera · right stick — look around, LT + right stick — nearer/farther · LB — photo · L3 — map · Back — journal',
  'ui.camera.normal': '🎥 View: behind the hero (V — change, wheel — nearer or farther)',
  'ui.camera.close': '🎥 View: close up (V — change, wheel — nearer or farther)',
  'ui.camera.high': '🎥 View: from above, like a bird (V — change, wheel — nearer or farther)',
  'ui.camera.first':
    '👀 View: through the hero’s eyes — aim with the cross in the middle (V — change)',
  'ui.build.toolbar': 'Building',
  'ui.build.remove': 'Remove',
  'ui.build.removeCost': 'all comes back',
  'ui.build.move': 'Move',
  'ui.build.moveCost': 'free',
  'ui.build.group.pens': 'Pens',
  'ui.build.group.care': 'Food and care',
  'ui.build.group.beauty': 'Beauty',
  'ui.build.group.grand': 'Grand',
  'ui.build.group.special': 'Special',
  'ui.build.keys':
    'Tab — tabs · 1…9 — pick · Z/C — flip through · Q — turn · X — remove · M — move · B — stop building',
  'ui.build.pad':
    '🎮 A — build · LB/RB — tabs · RT — next · X — turn · Y — remove · Back — move · B — stop',
  'ui.build.stars': '{stars} ⭐',
  'key.space': 'Space',
  'ui.map': 'Map',
  'ui.lens': 'What the map shows',
  'ui.lens.open': 'Lens: what the map shows (L)',
  'ui.lens.all': 'All',
  'ui.lens.main': 'Only the main ones',
  'ui.lens.locked': 'Always shown, so you never get lost',
  'ui.help.title': 'Buttons',
  'ui.help.group.move': '🚶 Walking',
  'ui.help.group.hunt': '💉 Catching',
  'ui.help.group.do': '🔨 Doing',
  'ui.help.group.more': '📷 Photos and windows',
  'ui.help.open': 'All buttons (H)',
  'ui.help.lens': 'L — lens for the map',
  'ui.help.close': 'H — close',
  'ui.pages.prev': 'Previous page (←)',
  'ui.pages.next': 'Next page (→)',
  'ui.pages.of': 'Page {n} of {total}',
  'msg.help.first': '⌨️ Press H to see every button (or the ❓ at the top).',
  'ui.notes.dismiss': 'Click to take the note down (or N)',
  'ui.help.note': 'N — take a note down',
  'ui.help.bare': 'Z — hide the interface (and back)',
  'ui.bare.hint': '{@Z} — bring the interface back',
  'ui.compass.n': 'N',
  'ui.km': '{n}km',
  'ui.m': '{n}m',
  'ui.shop.buy': 'Buy for 🪙{price}',
  'msg.collection': 'Collection complete: {emoji} {name}! Reward: 🪙{coins} and more.',
  'ui.collection.title': '🏆 Collections',
  'ui.collection.about': 'Collect whole sets in the Dinopedia and get a reward.',
  'ui.collection.done': '✓ done',
  'ui.collection.progress': '{have} of {need}',
  'ui.collection.flyers': 'All flyers',
  'ui.collection.sea': 'All sea reptiles',
  'ui.collection.predators': 'All predators',
  'ui.collection.rainbow': 'Rainbow: all 6 colours of one kind',
  'ui.collection.rare': 'All rare kinds',
  'ui.collection.everyone': 'Everybody: the whole Dinopedia',
  'ui.finale.show': '🎆 The Dark Town is free! The dinosaurs walk out of the gate…',
  'ui.finale.skip': '⏭ Skip',
  'ui.newKind.title': 'A new kind!',
  'ui.newKind.pedia': 'It is in your Dinopedia now. 📖',
  'ui.newKind.ok': 'Hooray!',
  'ui.collection.neighbours': 'Neighbours of the dinosaurs',
  'ui.pedia.notDino': '🐾 Not a dinosaur: {kin}. It lived at the same time as the dinosaurs.',
  'ui.kin.ptero': 'a flying reptile, a pterosaur',
  'ui.kin.sea': 'a sea reptile',
  'ui.kin.croc': 'a crocodile',
  'ui.kin.mammal': 'a furry mammal, like us',
  'ui.kin.amphibian': 'an amphibian, a relative of frogs',
  'ui.kin.lizard': 'a lizard',
  'ui.kin.turtle': 'a turtle',
  'ui.collection.reward': 'Reward: {what}',
  'ui.shop.wardrobe': '👕 Wardrobe: hats and backpacks',
  'ui.shop.wardrobeAbout': 'Buy once, wear whenever you like.',
  'ui.look': '🧒 Who is the explorer?',
  'ui.look.about': 'Free, and you can change it any time.',
  'ui.look.boy': '👦 A boy',
  'ui.look.girl': '👧 A girl with braids',
  'ui.look.jacket': 'Jacket colour:',
  'ui.shop.wear': 'Put on',
  'ui.shop.wearing': '✓ You wear it',
  'ui.outfit.hat.safari': 'Safari hat',
  'ui.outfit.hat.cap': 'Cap',
  'ui.outfit.hat.top': 'Top hat',
  'ui.outfit.hat.hood': 'Dino hood',
  'ui.outfit.hat.crown': 'Crown',
  'ui.outfit.pack.leather': 'Leather backpack',
  'ui.outfit.pack.dino': 'Dino backpack',
  'ui.outfit.pack.rocket': 'Rocket backpack (just for looks)',
  'ui.outfit.pack.golden': 'Golden backpack',
  'ui.shop.short': 'short of 🪙{n} — earn some with Puzzles 🧩',
  'ui.shop.landMax': 'the farm is as big as it gets',
  'ui.shop.landLocked': 'on sale from {stars} ⭐',
  'ui.quests.hint': 'Scientists and rangers at the camp need help. Do a quest and get a reward!',
  'ui.quests.progress': '{have} of {need}',
  'ui.quests.reward': 'Reward: {reward}',
  'ui.quests.claim': '🎁 Get the reward',
  'ui.quests.notYet': '⏳ Not ready yet',
  'ui.nest.empty':
    'The nest is empty. Eggs 🥚 come from the farm: a happy pair in a pen, a herder 🐕 or the lab 🧪. You can also find one in old nests 🪺, as a reward for a full set in the Dinopedia or from the museum.',
  'ui.nest.rare': '✨ Rare',
  'ui.nest.colorBaby': '{color:emoji} {color} baby!',
  'ui.nest.hatchIn': 'Hatches in {n} {n#step|steps}',
  'ui.nest.baby': '(baby)',
  'ui.nest.adult': '💪 Grown-up',
  'ui.nest.fedAria': 'Fed {have} of {need}',
  'ui.nest.feed': 'Feed {food}',
  'ui.nest.feast': 'Big meal 🥩',
  'ui.pedia.found':
    'Kinds found: {have} of {need}. Rare colours ✨❄️🦓🐆🖤 are very rare in the valley!',
  'ui.pedia.unknown': '???',
  'ui.work.intro':
    'Solve a puzzle and earn coins! Easy — 🪙{easy}, hard — 🪙{hard}, and if you solve it in few moves, +🪙{bonus} more.',
  'ui.work.easy': 'Easy',
  'ui.work.hard': 'Hard',
  'ui.work.easyLc': 'easy',
  'ui.work.hardLc': 'hard',
  'ui.work.moves': 'Moves: {n}',
  'ui.work.again': 'One more! 🧩',
  'ui.work.other': 'Choose another',
  'ui.work.giveUp': 'Give up and choose another',
  'ui.work.empty': 'empty',
  'ui.work.tile': 'tile {n}',
  'ui.work.volcanoOn': 'volcano erupting',
  'ui.work.volcanoOff': 'volcano sleeping',
  'ui.work.cardDown': 'face-down card',
  'ui.farm.nextStar': 'For star number {stars}:',
  'ui.farm.more': 'ℹ️ More about the night and the guards',
  'ui.farm.allStars':
    '🏆 The farm has all six stars — it is a «Dream Reserve»! You are a true keeper of the valley.',
  'ui.farm.visitors':
    '🎟️ Visitors: {n} · in the ticket booth 🪙{coins} — take it at the booth ({@E})',
  'ui.farm.buildKassa': '🎟️ Build a ticket booth — visitors will come and pay coins!',
  'ui.farm.kassaLocked': '🎟️ The ticket booth opens at {stars} ⭐.',
  'ui.farm.empty':
    'The farm is empty so far. Go to the forest, walk up to the farm next to home and press {@B} — build a pen 🌿.',
  'ui.farm.pen': '{item:emoji} {item} No. {no} · {n}/{cap} · feeder {food} {stock}',
  'ui.farmMenu.board': '📋 Farm board',
  'ui.farmMenu.close': 'Close',
  'ui.dino.lives': 'Lives in {item:emoji} {item} No. {n}',
  'ui.dino.ride': '🐎 Ride it',
  'ui.dino.noRide.species':
    '🐾 You cannot ride this one: only a grown-up 🦖 raptor or 🦕 longneck can carry you.',
  'ui.dino.noRide.young': '🍼 It is still little. When it grows up you can ride it!',
  'ui.dino.noRide.pen': '🏠 First give it a home in a pen — then you can ride it.',
  'ui.dino.rideOff': '🐎 Climb down',
  'ui.dino.moveTo': '🔁 Move to another pen:',
  'ui.dino.penTo': '{item:emoji} No. {n} · {living}/{cap} {who}',
  'ui.dino.noRoom':
    'No other {item:emoji} {item:lc} has room. Build one more, or move someone out first.',
  'ui.dino.why': 'Friends of the same kind in one pen are happier together 💕',
  'ui.farm.help': '⚠️ Needs help',
  'ui.farm.allGood': '✅ All is well on the farm!',
  'ui.farm.buildTrough': '💧 Put a water trough — it goes right in front of you',
  'ui.alert.food': '{food} {item} No. {n}: the feeder is almost empty — put food in it',
  'ui.alert.water': '💧 {item} No. {n}: nothing to drink — build a water trough inside the pen',
  'ui.alert.sad': '😢 {item} No. {n}: somebody is sad — look what it is missing',
  'ui.alert.room':
    '🏠 {item} No. {n}: an egg is coming, but there is no room for a baby — move someone out or build another pen',
  'ui.alert.homeless': '🏡 Without a pen: {n} — they need a pen of their own kind',
  'ui.farm.egg': '💕 egg soon {pct}%',
  'ui.farm.eggNoRoom': '💕 no room for a baby',
  'ui.farm.penEmpty': 'Empty. Catch a dinosaur — it will come here by itself.',
  'ui.farm.waiting': '🧺 Waiting for their pen',
  'ui.farm.about':
    'Dinosaurs are happy when they are fed and have a water trough 💧, a playground 🎾, a friend of their kind and something pretty nearby 🌳🌸. Happy grown-ups work, and two of a kind in a pen sometimes lay an egg 💕.',
  'ui.farm.baby': '(baby)',
  'ui.farm.happy': '{mood} happiness {n}',
  'ui.farm.fullness': 'Fullness {n}%',
  'ui.farm.riding': '🏇 you are riding it',
  'ui.farm.homeless': '{home} — build it on the farm ({@B})',
  'ui.farm.babyRoom':
    '🐣 no room in the pen {item:emoji} — build one more ({@B}). A pen takes at most {n} babies',
  'ui.farm.job': '{job:emoji} {job}: {job:about} — {status}',
  'ui.need.food': 'hungry — put food in the feeder',
  'ui.need.water': 'wants a water trough 💧',
  'ui.need.play': 'wants to play 🎾',
  'ui.need.friend': 'misses a friend of its kind',
  'ui.need.beauty': 'nothing pretty nearby 🌸',
  'ui.job.baby': 'will start working when it grows up',
  'ui.job.homeless': 'will work once it lives on the farm',
  'ui.job.sad': 'not working: needs happiness {n}+',
  'ui.job.working': 'working!',
  'ui.job.made': 'working! Brought so far: {n}',
  'ui.log.title': '🗒️ Log for grown-ups ({n} {n#entry|entries})',
  'ui.log.download': '💾 Download log',
  'ui.log.copy': '📋 Copy',
  'ui.log.clear': '🗑️ Clear',
  'ui.log.downloaded': 'File downloaded.',
  'ui.log.copied': 'Copied!',
  'ui.log.copyFailed': 'Could not copy — download the file instead.',
  'ui.log.confirmClear': 'Delete the whole game log?',
  'ui.log.cleared': 'Log cleared.',
} as const;

export type TextKey = keyof typeof EN_TEXT;

export const en: Dict = {
  text: EN_TEXT,
  species: {
    trex: { name: 'T-rex', acc: 'T-rex', ins: 'T-rex', about: 'roars loudly and chases everyone' },
    longneck: {
      name: 'Longneck',
      acc: 'longneck',
      ins: 'longneck',
      about: 'huge and kind, reaches the tops of trees',
    },
    raptor: {
      name: 'Raptor',
      acc: 'raptor',
      ins: 'raptor',
      about: 'fast and clever, hunts in a pack',
    },
    triceratops: {
      name: 'Triceratops',
      acc: 'triceratops',
      ins: 'triceratops',
      about: 'three horns and a big frill',
    },
    ptero: {
      name: 'Pterodactyl',
      acc: 'pterodactyl',
      ins: 'pterodactyl',
      about: 'flies over lakes and catches fish',
    },
    ankylo: {
      name: 'Ankylosaurus',
      acc: 'ankylosaurus',
      ins: 'ankylosaurus',
      about: 'armour and a club tail, slow',
    },
    spino: {
      name: 'Spinosaurus',
      acc: 'spinosaurus',
      ins: 'spinosaurus',
      about: 'a sail on its back, lives by water',
    },
    iguanodon: {
      name: 'Iguanodon',
      acc: 'iguanodon',
      ins: 'iguanodon',
      about: 'has spikes on its thumbs instead of claws',
    },
    gallimimus: {
      name: 'Gallimimus',
      acc: 'gallimimus',
      ins: 'gallimimus',
      about: 'runs as fast as an ostrich',
    },
    maiasaura: {
      name: 'Maiasaura',
      acc: 'maiasaura',
      ins: 'maiasaura',
      about: '“good mother lizard”: looks after the little ones',
    },
    stegosaurus: {
      name: 'Stegosaurus',
      acc: 'stegosaurus',
      ins: 'stegosaurus',
      about: 'big plates on its back and spikes on its tail',
    },
    allosaurus: {
      name: 'Allosaurus',
      acc: 'allosaurus',
      ins: 'allosaurus',
      about: 'a big hunter with little horns over its eyes',
    },
    microraptor: {
      name: 'Microraptor',
      acc: 'microraptor',
      ins: 'microraptor',
      about: 'a little dinosaur with four feathered wings',
    },
    pachy: {
      name: 'Pachycephalosaurus',
      acc: 'pachycephalosaurus',
      ins: 'pachycephalosaurus',
      about: 'has a thick bony dome on its head',
    },
    deinonychus: {
      name: 'Deinonychus',
      acc: 'deinonychus',
      ins: 'deinonychus',
      about: '“terrible claw”: a big sickle claw on each foot',
    },
    troodon: {
      name: 'Troodon',
      acc: 'troodon',
      ins: 'troodon',
      about: 'one of the cleverest dinosaurs, with big eyes',
    },
    quetzal: {
      name: 'Quetzalcoatlus',
      acc: 'quetzalcoatlus',
      ins: 'quetzalcoatlus',
      about: 'a giant flyer as big as a small plane',
    },
    rhampho: {
      name: 'Rhamphorhynchus',
      acc: 'rhamphorhynchus',
      ins: 'rhamphorhynchus',
      about: 'a little flyer with a long tail and a diamond on its tip',
    },
    styraco: {
      name: 'Styracosaurus',
      acc: 'styracosaurus',
      ins: 'styracosaurus',
      about: 'a crown of spikes on its collar and a big nose horn',
    },
    plesio: {
      name: 'Plesiosaurus',
      acc: 'plesiosaurus',
      ins: 'plesiosaurus',
      about: 'a sea reptile with a long neck and four flippers',
    },
    mosa: {
      name: 'Mosasaurus',
      acc: 'mosasaurus',
      ins: 'mosasaurus',
      about: 'a giant sea lizard, king of the water',
    },
    ichthyo: {
      name: 'Ichthyosaurus',
      acc: 'ichthyosaurus',
      ins: 'ichthyosaurus',
      about: 'a sea reptile that looks like a dolphin',
    },
    protocera: {
      name: 'Protoceratops',
      acc: 'protoceratops',
      ins: 'protoceratops',
      about: 'small, with a beak and a little collar',
    },
    oviraptor: {
      name: 'Oviraptor',
      acc: 'oviraptor',
      ins: 'oviraptor',
      about: 'a feathered dinosaur with a crest; sits on its nest',
    },
    carno: {
      name: 'Carnotaurus',
      acc: 'carnotaurus',
      ins: 'carnotaurus',
      about: '“meat-eating bull”: horns like a bull, tiny arms',
    },
    argentino: {
      name: 'Argentinosaurus',
      acc: 'argentinosaurus',
      ins: 'argentinosaurus',
      about: 'one of the biggest animals that ever walked on land',
    },
    paraso: {
      name: 'Parasaurolophus',
      acc: 'parasaurolophus',
      ins: 'parasaurolophus',
      about: 'trumpets through the long tube on its head',
    },
    baryonyx: {
      name: 'Baryonyx',
      acc: 'baryonyx',
      ins: 'baryonyx',
      about: 'catches fish with a big claw and long jaws',
    },
    edmonto: {
      name: 'Edmontosaurus',
      acc: 'edmontosaurus',
      ins: 'edmontosaurus',
      about: 'a duck-billed dinosaur with hundreds of teeth',
    },
    diplodocus: {
      name: 'Diplodocus',
      acc: 'diplodocus',
      ins: 'diplodocus',
      about: 'a very long neck and a tail like a whip',
    },
    compy: {
      name: 'Compsognathus',
      acc: 'compsognathus',
      ins: 'compsognathus',
      about: 'as small as a chicken, runs in little groups',
    },
    dilopho: {
      name: 'Dilophosaurus',
      acc: 'dilophosaurus',
      ins: 'dilophosaurus',
      about: 'two thin crests on its head',
    },
    cryolopho: {
      name: 'Cryolophosaurus',
      acc: 'cryolophosaurus',
      ins: 'cryolophosaurus',
      about: '“frozen crest lizard”: a crest like a quiff',
    },
    leaellyna: {
      name: 'Leaellynasaura',
      acc: 'leaellynasaura',
      ins: 'leaellynasaura',
      about: 'small, big-eyed, sees well in the long winter night',
    },
    edmontonia: {
      name: 'Edmontonia',
      acc: 'edmontonia',
      ins: 'edmontonia',
      about: 'armour and big spikes on its shoulders',
    },
    therizino: {
      name: 'Therizinosaurus',
      acc: 'therizinosaurus',
      ins: 'therizinosaurus',
      about: 'claws as long as swords, but eats only plants',
    },
    giganoto: {
      name: 'Giganotosaurus',
      acc: 'giganotosaurus',
      ins: 'giganotosaurus',
      about: 'a giant hunter even bigger than the T-rex',
    },
    deinosuchus: {
      name: 'Deinosuchus',
      acc: 'deinosuchus',
      ins: 'deinosuchus',
      about: 'a giant crocodile as long as a bus',
    },
    archelon: {
      name: 'Archelon',
      acc: 'archelon',
      ins: 'archelon',
      about: 'a sea turtle as big as a car',
    },
    repenomamus: {
      name: 'Repenomamus',
      acc: 'repenomamus',
      ins: 'repenomamus',
      about: 'a furry animal the size of a badger',
    },
    koolasuchus: {
      name: 'Koolasuchus',
      acc: 'koolasuchus',
      ins: 'koolasuchus',
      about: 'a huge amphibian of cold rivers',
    },
    beelzebufo: {
      name: 'Beelzebufo',
      acc: 'beelzebufo',
      ins: 'beelzebufo',
      about: 'the "devil frog", as big as a ball',
    },
    estesia: {
      name: 'Estesia',
      acc: 'estesia',
      ins: 'estesia',
      about: 'a venomous lizard of the Gobi desert',
    },
    tyrannotitan: {
      name: 'Tyrannotitan',
      acc: 'tyrannotitan',
      ins: 'tyrannotitan',
      about: 'a legendary giant with a golden crest; the poachers’ chief kept it hidden',
    },
    amargasaurus: {
      name: 'Amargasaurus',
      acc: 'amargasaurus',
      ins: 'amargasaurus',
      about: 'a long-neck with two rows of tall spines along its neck',
    },
    kentrosaurus: {
      name: 'Kentrosaurus',
      acc: 'kentrosaurus',
      ins: 'kentrosaurus',
      about: 'a smaller cousin of the stegosaurus, with spikes on its shoulders',
    },
    nigersaurus: {
      name: 'Nigersaurus',
      acc: 'nigersaurus',
      ins: 'nigersaurus',
      about: 'a long-neck with a wide mouth like a vacuum cleaner and hundreds of teeth',
    },
    utahraptor: {
      name: 'Utahraptor',
      acc: 'utahraptor',
      ins: 'utahraptor',
      about: 'the biggest of the raptors, with a huge claw on each foot',
    },
    ceratosaurus: {
      name: 'Ceratosaurus',
      acc: 'ceratosaurus',
      ins: 'ceratosaurus',
      about: 'a hunter with a horn on its nose and little bony plates down its back',
    },
    megalosaurus: {
      name: 'Megalosaurus',
      acc: 'megalosaurus',
      ins: 'megalosaurus',
      about: 'the very first dinosaur ever given a name, two hundred years ago',
    },
    corythosaurus: {
      name: 'Corythosaurus',
      acc: 'corythosaurus',
      ins: 'corythosaurus',
      about: 'a duck-billed dinosaur with a round crest like a helmet',
    },
    lambeosaurus: {
      name: 'Lambeosaurus',
      acc: 'lambeosaurus',
      ins: 'lambeosaurus',
      about: 'a duck-billed dinosaur with a crest shaped like an axe',
    },
    chasmosaurus: {
      name: 'Chasmosaurus',
      acc: 'chasmosaurus',
      ins: 'chasmosaurus',
      about: 'a horned dinosaur with a huge frill with two windows in it',
    },
    psittacosaurus: {
      name: 'Psittacosaurus',
      acc: 'psittacosaurus',
      ins: 'psittacosaurus',
      about: 'the "parrot lizard": a small dinosaur with a beak like a parrot',
    },
    hypsilophodon: {
      name: 'Hypsilophodon',
      acc: 'hypsilophodon',
      ins: 'hypsilophodon',
      about: 'a small, quick plant-eater that runs like a gazelle',
    },
    yutyrannus: {
      name: 'Yutyrannus',
      acc: 'yutyrannus',
      ins: 'yutyrannus',
      about: 'a big feathered tyrant that kept warm in snowy winters',
    },
    suchomimus: {
      name: 'Suchomimus',
      acc: 'suchomimus',
      ins: 'suchomimus',
      about: 'the "crocodile mimic": a fish-eater with a long snout like a crocodile',
    },
    ouranosaurus: {
      name: 'Ouranosaurus',
      acc: 'ouranosaurus',
      ins: 'ouranosaurus',
      about: 'a plant-eater with a sail on its back, like the spinosaurus',
    },
    sauropelta: {
      name: 'Sauropelta',
      acc: 'sauropelta',
      ins: 'sauropelta',
      about: 'an armoured dinosaur with long spikes on its neck and shoulders',
    },
    euoplocephalus: {
      name: 'Euoplocephalus',
      acc: 'euoplocephalus',
      ins: 'euoplocephalus',
      about: 'an armoured dinosaur that even had armour on its eyelids',
    },
    brachiosaurus: {
      name: 'Brachiosaurus',
      acc: 'brachiosaurus',
      ins: 'brachiosaurus',
      about: 'a giant with front legs longer than its back legs, like a giraffe',
    },
    apatosaurus: {
      name: 'Apatosaurus',
      acc: 'apatosaurus',
      ins: 'apatosaurus',
      about: 'a heavy long-neck with a whip-like tail',
    },
    camarasaurus: {
      name: 'Camarasaurus',
      acc: 'camarasaurus',
      ins: 'camarasaurus',
      about: 'a long-neck with a short, boxy head and spoon-shaped teeth',
    },
    saltasaurus: {
      name: 'Saltasaurus',
      acc: 'saltasaurus',
      ins: 'saltasaurus',
      about: 'a long-neck with bony armour on its back',
    },
    coelophysis: {
      name: 'Coelophysis',
      acc: 'coelophysis',
      ins: 'coelophysis',
      about: 'one of the first dinosaurs: thin, light and quick, it lived in packs',
    },
    herrerasaurus: {
      name: 'Herrerasaurus',
      acc: 'herrerasaurus',
      ins: 'herrerasaurus',
      about: 'one of the oldest hunters among the dinosaurs',
    },
    eoraptor: {
      name: 'Eoraptor',
      acc: 'eoraptor',
      ins: 'eoraptor',
      about: 'the "dawn hunter": one of the first dinosaurs, as small as a fox',
    },
    dakotaraptor: {
      name: 'Dakotaraptor',
      acc: 'dakotaraptor',
      ins: 'dakotaraptor',
      about: 'a big feathered raptor that lived next to the T. rex',
    },
    albertosaurus: {
      name: 'Albertosaurus',
      acc: 'albertosaurus',
      ins: 'albertosaurus',
      about: 'a slimmer cousin of the T. rex that may have hunted in groups',
    },
    daspletosaurus: {
      name: 'Daspletosaurus',
      acc: 'daspletosaurus',
      ins: 'daspletosaurus',
      about: 'the "frightful lizard", a close relative of the T. rex',
    },
    tarbosaurus: {
      name: 'Tarbosaurus',
      acc: 'tarbosaurus',
      ins: 'tarbosaurus',
      about: 'the T. rex of Asia, with even tinier arms',
    },
    majungasaurus: {
      name: 'Majungasaurus',
      acc: 'majungasaurus',
      ins: 'majungasaurus',
      about: 'a hunter of the island of Madagascar with a little horn on its head',
    },
    concavenator: {
      name: 'Concavenator',
      acc: 'concavenator',
      ins: 'concavenator',
      about: 'a hunter with a strange hump on its back',
    },
    shunosaurus: {
      name: 'Shunosaurus',
      acc: 'shunosaurus',
      ins: 'shunosaurus',
      about: 'a long-neck with a spiky club at the end of its tail',
    },
    mamenchisaurus: {
      name: 'Mamenchisaurus',
      acc: 'mamenchisaurus',
      ins: 'mamenchisaurus',
      about: 'the dinosaur with one of the longest necks of all, half as long as its body',
    },
    centrosaurus: {
      name: 'Centrosaurus',
      acc: 'centrosaurus',
      ins: 'centrosaurus',
      about: 'a horned dinosaur with one big horn on its nose that lived in huge herds',
    },
    pentaceratops: {
      name: 'Pentaceratops',
      acc: 'pentaceratops',
      ins: 'pentaceratops',
      about: 'the "five-horned face", with one of the biggest heads of any land animal',
    },
    einiosaurus: {
      name: 'Einiosaurus',
      acc: 'einiosaurus',
      ins: 'einiosaurus',
      about: 'a horned dinosaur whose nose horn bends down like a bottle opener',
    },
    minmi: {
      name: 'Minmi',
      acc: 'minmi',
      ins: 'minmi',
      about: 'a small armoured dinosaur from Australia with one of the shortest names',
    },
    gastonia: {
      name: 'Gastonia',
      acc: 'gastonia',
      ins: 'gastonia',
      about: 'a spiky armoured dinosaur, like a giant hedgehog',
    },
    tenontosaurus: {
      name: 'Tenontosaurus',
      acc: 'tenontosaurus',
      ins: 'tenontosaurus',
      about: 'a plant-eater with a very long, stiff tail',
    },
    muttaburrasaurus: {
      name: 'Muttaburrasaurus',
      acc: 'muttaburrasaurus',
      ins: 'muttaburrasaurus',
      about: 'a plant-eater from Australia with a big bump on its nose',
    },
    pteranodon: {
      name: 'Pteranodon',
      acc: 'pteranodon',
      ins: 'pteranodon',
      about: 'a big flier with no teeth and a long crest pointing back',
    },
    tapejara: {
      name: 'Tapejara',
      acc: 'tapejara',
      ins: 'tapejara',
      about: 'a small flier with a huge colourful crest like a sail',
    },
    dsungaripterus: {
      name: 'Dsungaripterus',
      acc: 'dsungaripterus',
      ins: 'dsungaripterus',
      about: 'a flier with a beak curved up like tweezers, for picking shellfish',
    },
    tupandactylus: {
      name: 'Tupandactylus',
      acc: 'tupandactylus',
      ins: 'tupandactylus',
      about: 'a flier whose crest was taller than its whole body',
    },
    nyctosaurus: {
      name: 'Nyctosaurus',
      acc: 'nyctosaurus',
      ins: 'nyctosaurus',
      about: 'a flier with a crest shaped like antlers and no fingers on its wings',
    },
    anhanguera: {
      name: 'Anhanguera',
      acc: 'anhanguera',
      ins: 'anhanguera',
      about: 'a fishing flier with sharp teeth sticking out of its long beak',
    },
    elasmosaurus: {
      name: 'Elasmosaurus',
      acc: 'elasmosaurus',
      ins: 'elasmosaurus',
      about: 'a sea reptile with a neck longer than its body and tail together',
    },
    liopleurodon: {
      name: 'Liopleurodon',
      acc: 'liopleurodon',
      ins: 'liopleurodon',
      about: 'a huge sea hunter with a big head and strong flippers',
    },
    tylosaurus: {
      name: 'Tylosaurus',
      acc: 'tylosaurus',
      ins: 'tylosaurus',
      about: 'a giant sea lizard that rammed its prey with its hard snout',
    },
    kronosaurus: {
      name: 'Kronosaurus',
      acc: 'kronosaurus',
      ins: 'kronosaurus',
      about: 'a sea giant whose head was as long as a grown-up is tall',
    },
    dakosaurus: {
      name: 'Dakosaurus',
      acc: 'dakosaurus',
      ins: 'dakosaurus',
      about: 'a sea crocodile with flippers and a tail fin like a fish',
    },
    sarcosuchus: {
      name: 'Sarcosuchus',
      acc: 'sarcosuchus',
      ins: 'sarcosuchus',
      about: 'the "super croc", as long as a bus',
    },
    simosuchus: {
      name: 'Simosuchus',
      acc: 'simosuchus',
      ins: 'simosuchus',
      about: 'a little crocodile with a short pug nose that ate plants',
    },
    didelphodon: {
      name: 'Didelphodon',
      acc: 'didelphodon',
      ins: 'didelphodon',
      about: 'a little furry animal, a cousin of the opossum, with a very strong bite',
    },
    castorocauda: {
      name: 'Castorocauda',
      acc: 'castorocauda',
      ins: 'castorocauda',
      about: 'a furry swimmer with a flat tail like a beaver',
    },
    protostega: {
      name: 'Protostega',
      acc: 'protostega',
      ins: 'protostega',
      about: 'a big sea turtle with a soft, light shell',
    },
    metoposaurus: {
      name: 'Metoposaurus',
      acc: 'metoposaurus',
      ins: 'metoposaurus',
      about: 'a flat amphibian like a giant salamander, with eyes on top of its head',
    },
    palaeosaniwa: {
      name: 'Palaeosaniwa',
      acc: 'palaeosaniwa',
      ins: 'palaeosaniwa',
      about: 'a big monitor lizard that lived among the dinosaurs',
    },
  },
  riddle: {
    trex: 'I am the king of the far pine woods and rocks. My teeth are as long as bananas, but my arms are too short to clap!',
    longneck:
      'I am taller than a house and I eat the tops of trees. Look for me on the meadows right next to home.',
    raptor:
      'I am quick and clever, and I never walk alone. My family hides in the woods a little way from home.',
    triceratops:
      'Three horns on my face and a shield on my neck. I graze on the meadows and in the forest.',
    ptero: 'I have no feathers, but I fly! I sit on the rocks and dive into lakes for fish.',
    ankylo:
      'My back is armour and my tail is a club. Nobody bites me in the forests and pine woods.',
    spino:
      'I have a sail on my back and I catch fish with my long jaws. I live by big water, very far from home.',
    iguanodon:
      'My thumbs are sharp spikes, like little daggers! I graze on the meadows not far from home.',
    gallimimus:
      'I look like an ostrich and I am the fastest runner of all! Catch me on the meadows and in the desert, if you can.',
    maiasaura:
      'My name means “good mother”. I build nests and look after babies. Look for me on meadows and in swamps.',
    stegosaurus:
      'I have big plates along my back and four spikes on my tail, but my brain is as small as a walnut. I live in forests and jungles.',
    allosaurus:
      'I am a big hunter with little horns above my eyes. I lived long before the T-rex. Look for me deep in the forests, far from home.',
    microraptor:
      'I have feathers on my arms AND my legs — four wings! I glide between the trees of forests and jungles.',
    pachy:
      'My head is a hard dome, like a helmet — bonk! I live in the pine woods and snowy mountains.',
    deinonychus:
      'My name means “terrible claw”. I hunt with my family in the pine woods. Watch out!',
    troodon:
      'I have big eyes and a big brain — I am one of the cleverest dinosaurs! I live in the pine woods and in the snow.',
    quetzal:
      'My wings are as wide as a small plane! I am very rare and live on the rocks far, far away.',
    rhampho:
      'I have a long tail with a little diamond at the end. I catch fish over lakes and swamps.',
    styraco: 'I wear a crown of spikes and a big horn on my nose. I walk among rocks and meadows.',
    plesio:
      'I swim with four flippers and have a long, long neck. Look in the deep water of lakes! At the farm I need a pool.',
    mosa: 'I am the king of the water — huge, with a big mouth. I am very rare and swim in lakes far from home.',
    ichthyo: 'I look like a dolphin, but I am a reptile! I jump in the deep water of lakes.',
    protocera:
      'I am small, with a parrot beak and a little collar. I dig in the sand of the desert.',
    oviraptor:
      'People thought I steal eggs, but I was keeping my own eggs warm! I live in the desert and in forests.',
    carno:
      'I have horns like a bull and the tiniest arms of all. I run fast across the desert, far from home.',
    argentino:
      'I am as long as three buses! The ground shakes when I walk. I am very rare and live in the desert, very far away.',
    paraso: 'I have a long tube on my head and I trumpet like a horn: tu-tuuu! I live in swamps.',
    baryonyx: 'I catch fish with a huge claw and a long mouth like a crocodile. I wade in swamps.',
    edmonto:
      'My mouth is like a duck’s beak, but I have hundreds of teeth! I walk in swamps and even in the snow.',
    diplodocus: 'My tail is like a long whip — crack! I eat leaves in the jungle.',
    compy:
      'I am as small as a chicken and I run with my friends. Look for us in the jungle and forests.',
    dilopho: 'I have two thin crests on my head, like two fans. I hide in the jungle.',
    cryolopho: 'My crest looks like a funny hairdo. I hunt in the snowy mountains, far from home.',
    leaellyna:
      'I am small, with big eyes and a very long tail. I am not afraid of the long winter night in the snow.',
    edmontonia:
      'I am covered in armour and have big spikes on my shoulders. I walk in pine woods, forests and snow.',
    therizino:
      'My claws are as long as swords, but I only eat leaves! I am rare and live near volcanoes.',
    giganoto:
      'I am even bigger than the T-rex! I am very rare and walk among the volcanoes, very far from home.',
    deinosuchus:
      'I am not a dinosaur, I am a crocodile — but so big that even dinosaurs were afraid of me! I lie still in swamps and by lakes far from home.',
    archelon:
      'I am a turtle as big as a car, and I paddle with my flippers like wings. Look for me in deep lakes.',
    repenomamus:
      'I am furry, I have ears and I am not a dinosaur at all! I am a little animal, and I sneaked dinosaur eggs. I hide in forests and pine woods.',
    koolasuchus:
      'I am a giant amphibian, like a salamander as long as a canoe. I love cold water, so look for me in the snow, far from home.',
    beelzebufo:
      'Croak! I am a frog as big as a ball, and I could even eat a baby dinosaur. I live in jungles and swamps.',
    estesia:
      'I am a lizard with a venomous bite, and I run fast over hot sand. Look for me in the desert.',
    tyrannotitan:
      'I live in no forest at all. The poachers’ chief hides me in the tower of the Dark Town!',
    amargasaurus:
      'Two rows of tall spines run along my neck, like a comb. I walk on hot sand and meadows, a long way from home.',
    kentrosaurus:
      'I have plates on my back like the stegosaurus, but sharp spikes on my shoulders and tail. Look for me in the woods and jungles.',
    nigersaurus:
      'My mouth is wide and flat like a vacuum cleaner, with hundreds of little teeth. I munch soft plants by lakes and at the edge of the desert.',
    utahraptor:
      'I am the biggest raptor of all, as long as a car, with a sickle claw on each foot. I hunt among the pines and rocks far from home.',
    ceratosaurus:
      'I have a horn on my nose and two little horns over my eyes. I hunt in the woods and swamps a long way from home.',
    megalosaurus:
      'I was the very first dinosaur that people gave a name to, two hundred years ago! I hunt in the woods and meadows far from home.',
    corythosaurus:
      'My crest is round like a helmet, and air sings inside it when I call. I walk in swamps and woods a little way from home.',
    lambeosaurus:
      'My crest looks like a little axe on my head. I eat leaves in the woods and by the lakes.',
    chasmosaurus:
      'My frill is huge, with two windows in the bone, and it blushes red when I want to scare you. I graze on meadows and in the desert.',
    psittacosaurus:
      'My beak is like a parrot’s and I have bristles on my tail. I am small and live in the woods right next to home.',
    hypsilophodon:
      'I am small and run as fast as a gazelle. You will see me dashing over the meadows right next to home.',
    yutyrannus:
      'I am a big tyrant covered with fluffy feathers, so the snow does not bother me. Look for me in snowy mountains and pine woods, far from home.',
    suchomimus:
      'My snout is long like a crocodile’s, and I catch fish with it. I wade in jungle rivers and swamps far from home.',
    ouranosaurus:
      'I have a sail on my back like the spinosaurus, but I only eat plants. Look for me in the desert, a long way from home.',
    sauropelta:
      'I wear armour like a knight, with long spikes on my neck and shoulders. I live among the pines and rocks.',
    euoplocephalus:
      'I have armour everywhere, even on my eyelids, and a club on my tail. I am rare: look for me in the rocks and desert far from home.',
    brachiosaurus:
      'My front legs are longer than my back legs, so I stand like a giraffe and reach the tops of trees. I am rare and live far from home.',
    apatosaurus:
      'I am heavy and my tail is long and thin like a whip. I graze on meadows and by lakes a little way from home.',
    camarasaurus:
      'My head is short and boxy, and my teeth are shaped like spoons. I eat pine needles and grass a little way from home.',
    saltasaurus:
      'I am a long-neck, but I wear bony bumps on my back like armour. Look for me in the desert and on meadows.',
    coelophysis:
      'I am one of the very first dinosaurs: thin, light and quick, and I run with my pack. Look for me in the desert near home.',
    herrerasaurus:
      'I am one of the oldest dinosaur hunters, from a time when dinosaurs were still new. I prowl the jungles and woods.',
    eoraptor:
      'My name means "dawn hunter": I lived when dinosaurs were just beginning. I am as small as a fox and hide among rocks near home.',
    dakotaraptor:
      'I am a big raptor with feathers on my arms, and I lived next to the T. rex. My pack hunts in woods and meadows.',
    albertosaurus:
      'I am a slimmer cousin of the T. rex, and I may hunt together with my family. Look for me in the pine woods, far from home.',
    daspletosaurus:
      'My name means "frightful lizard", and I am a close relative of the T. rex. I hunt among rocks and meadows far from home.',
    tarbosaurus:
      'I am the T. rex of Asia, and my arms are even tinier than his! I am rare and hunt in the desert far from home.',
    majungasaurus:
      'I come from the island of Madagascar and I have a little horn on top of my head. I roam the black lands by the volcanoes.',
    concavenator:
      'I have a strange pointed hump on my back, near my hips. I hunt in the jungles and woods far from home.',
    shunosaurus:
      'I am a long-neck, but at the end of my tail there is a spiky club. Look for me in the jungles and woods.',
    mamenchisaurus:
      'My neck is one of the longest of all: half of me is neck! I am rare and live in the jungles far from home.',
    centrosaurus:
      'I have one big horn on my nose, and we walk in huge herds. Find us on meadows a little way from home.',
    pentaceratops:
      'My name means "five-horned face", and my head is one of the biggest ever. I am rare and graze in the desert far from home.',
    einiosaurus:
      'My nose horn bends forward and down, like a bottle opener. I wander in pine woods, snowy hills and meadows.',
    minmi:
      'I am small and covered with armour, and my name is one of the shortest of all dinosaur names. I hide among rocks near home.',
    gastonia:
      'I am covered with spikes like a giant hedgehog. I stomp over the black ground by the volcanoes, far from home.',
    tenontosaurus:
      'My tail is very long and stiff, longer than the rest of me. I eat leaves in the woods near home.',
    muttaburrasaurus:
      'I have a big round bump on my nose, maybe to make my voice louder. I live in the cold south lands and on meadows.',
    pteranodon:
      'I have no teeth at all, and a long crest points back from my head. I glide over lakes and rocks to catch fish.',
    tapejara:
      'My crest is huge and colourful, like a sail on my head, and I eat fruit. I fly over the jungles and rocks.',
    dsungaripterus:
      'My beak curves up like tweezers, and I pick shellfish out of the mud with it. I nest high on the rocks.',
    tupandactylus:
      'My crest is taller than my whole body, like a giant fan! I am rare and fly over the jungles far from home.',
    nyctosaurus:
      'My crest branches like antlers, and I have no fingers on my wings at all. I fly over lakes and the smoky volcano lands.',
    anhanguera:
      'My long beak is full of sharp teeth that stick out, so no slippery fish can escape. I fish over the lakes.',
    elasmosaurus:
      'My neck is longer than my body and tail together, with more bones than a giraffe’s. I swim in the deep lakes.',
    liopleurodon:
      'My head is big and my jaws are strong, and I paddle with four flippers. I am rare: I lurk in deep lakes far from home.',
    tylosaurus:
      'I am a giant sea lizard, and my snout is hard as a hammer. I swim in the lakes far from home.',
    kronosaurus:
      'My head alone is as long as a grown-up is tall! I am very rare and hide in the deepest lakes far, far from home.',
    dakosaurus:
      'I am a crocodile who moved to the sea: I have flippers and a tail fin like a fish. I swim in the lakes.',
    sarcosuchus:
      'People call me the "super croc": I am as long as a bus! I am rare and lie still in swamps far from home.',
    simosuchus:
      'I am a crocodile, but I have a short pug nose and I eat plants! I potter about in jungles and swamps.',
    didelphodon:
      'I am small and furry, a cousin of the opossum, but my bite is very strong. I sniff around woods, swamps and lakes near home.',
    castorocauda:
      'I am furry and I have a flat tail like a beaver, so I swim very well. Look for me by the lakes near home.',
    protostega:
      'I am a big sea turtle, and my shell is light, so I swim fast. I paddle in the lakes a long way from home.',
    metoposaurus:
      'I am flat like a giant salamander, and my eyes look up from the top of my head. I lie in swamps and by lakes.',
    palaeosaniwa:
      'I am a big monitor lizard with a forked tongue, and I lived among the dinosaurs. I bask on sand, rocks and meadows.',
  },
  biome: {
    meadow: 'meadows',
    forest: 'forests',
    pine: 'pine woods',
    rocky: 'rocks',
    lake: 'lakes',
    desert: 'deserts',
    swamp: 'swamps',
    jungle: 'jungles',
    snow: 'snowy mountains',
    volcano: 'volcanoes',
  },
  color: {
    normal: 'ordinary',
    gold: 'golden',
    white: 'white',
    striped: 'striped',
    spotted: 'spotted',
    black: 'black',
    rainbow: 'rainbow',
    crystal: 'crystal',
    glow: 'glowing',
  },
  item: {
    penPlants: { name: 'Plant-eaters’ pen', about: 'a home for 3 plant-eaters' },
    garden: { name: 'Garden bed', about: 'grows carrots' },
    trough: { name: 'Water trough', about: 'put it in a pen' },
    tree: { name: 'Tree', about: 'pretty next to a pen' },
    flowers: { name: 'Flower bed', about: 'pretty next to a pen' },
    penMeat: { name: 'Meat-eaters’ pen', about: 'a strong home for 3 meat-eaters' },
    penPool: { name: 'Sea reptiles’ pool', about: 'a home for 3 sea reptiles' },
    playground: { name: 'Playground', about: 'put it in a pen' },
    incubator: { name: 'Incubator', about: 'eggs hatch by themselves' },
    lantern: { name: 'Lantern', about: 'shines at night' },
    path: { name: 'Path', about: 'visitors walk on it' },
    kassa: { name: 'Ticket booth', about: 'visitors come and pay' },
    pond: { name: 'Fish pond', about: 'fish — food for meat-eaters' },
    fountain: { name: 'Fountain', about: 'very pretty!' },
    statue: { name: 'Dinosaur statue', about: 'grand! pens nearby get happier still' },
    arch: { name: 'Rainbow arch', about: 'grand! walk under it; pens nearby get happier still' },
    dinoFountain: { name: 'Dino fountain', about: 'the grandest! a stone dinosaur sprays water' },
    tower: { name: 'Watchtower', about: 'keeps poachers away at night' },
    lab: { name: 'Lab', about: 'study DNA and make new kinds' },
    pump: { name: 'Water pump', about: 'waters every pen near it' },
    autoFeeder: {
      name: 'Auto-feeder',
      about: 'fills the feeders of pens near it from your stocks',
    },
  },
  job: {
    fruit: { name: 'fruit picker', about: 'picks fruit from tall trees: +🥕' },
    mail: { name: 'postman', about: 'carries letters to people: +🪙3' },
    eggs: { name: 'herder', about: 'finds lost eggs in the valley: +🥚' },
    plow: { name: 'ploughman', about: 'ploughs the garden: carrots grow faster' },
    guard: {
      name: 'guard',
      about: 'guards the farm: all dinosaurs feel calmer, poachers run away',
    },
    star: { name: 'farm star', about: 'visitors pay more to see such a wonder' },
    music: { name: 'musician', about: 'trumpets songs: all dinosaurs are happier' },
    fish: { name: 'fisher', about: 'catches fish for the meat-eaters: +🍖' },
    dig: { name: 'treasure digger', about: 'digs up old coins: +🪙5' },
    nanny: { name: 'nanny', about: 'looks after the young: pairs lay eggs faster' },
  },
  person: {
    zoya: 'Granny Zoya',
    petr: 'Farmer Peter',
    masha: 'Masha',
    lev: 'Scientist Leo',
    ivan: 'Watchman Ivan',
    nina: 'Cook Nina',
    vanya: 'Vanya',
    misha: 'Grandpa Misha',
  },
  shop: {
    meat: { name: 'Meat ×3', about: 'food for meat-eaters' },
    veg: { name: 'Carrots ×3', about: 'food for plant-eaters' },
    feast: { name: 'Big meal', about: 'a baby grows up at once' },
    darts: { name: 'Darts ×20', about: 'for the sleep-dart gun' },
    pickaxe: { name: 'Pickaxe', about: 'digs ore in the mines: metal for big buildings' },
    metal: {
      name: 'Metal ×3',
      about: 'for pens, the pool and the lab — it gets a little dearer each time',
    },
    land: {
      name: 'More land',
      about: 'the farm grows by one row of cells on every side — room for new pens',
    },
    strongShovel: {
      name: 'Strong shovel',
      about: 'moves a rock in one stroke',
    },
    wideBrush: {
      name: 'Wide brush',
      about: 'more strength in every dig',
    },
  },
  puzzle: {
    dna: {
      name: 'DNA ladder',
      goal: 'Find the friend of every sign: fill the lower strand and check.',
    },
    slide: { name: 'Fifteen', goal: 'Put the numbers in order: 1, 2, 3…' },
    pairs: { name: 'Find pairs', goal: 'Open two cards at a time and find the same ones.' },
    wires: {
      name: 'Fix the power',
      goal: 'Turn the wires so the power goes from the battery 🔋 to the door 🚪.',
    },
    lock: {
      name: 'Code lock',
      goal: 'Guess the secret code of the symbols in as few tries as you can.',
    },
    volcano: {
      name: 'Volcanoes',
      goal: 'A press changes a volcano and its neighbours. Put out all the volcanoes!',
    },
    riddle: { name: 'Stone riddle', goal: 'Read the riddle and pick the dinosaur it is about.' },
    stars: {
      name: 'Star dinosaur',
      goal: 'Press a star, then the next one along the pale line, until the whole dinosaur shines.',
    },
    dig: {
      name: 'Dig',
      goal: 'Dig the finds out of the ground: the brush near the numbers, the shovel where nothing lies.',
    },
    oddEgg: {
      name: 'Odd egg',
      goal: 'All the eggs are alike but one. Find the odd egg! Three rounds.',
    },
  },
};
