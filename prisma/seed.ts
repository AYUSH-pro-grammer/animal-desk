import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

const HABITATS = [
  { name: "Savanna", slug: "savanna", climate: "Tropical, seasonal rain", description: "Open grassland broken by scattered trees, shaped by fire and grazing herds." },
  { name: "Rainforest", slug: "rainforest", climate: "Hot and wet year-round", description: "Dense multi-layered canopy holding more species per hectare than anywhere on land." },
  { name: "Open Ocean", slug: "open-ocean", climate: "Temperate to tropical pelagic", description: "The pelagic zone — sunlit surface water far from any coast." },
  { name: "Coral Reef", slug: "coral-reef", climate: "Warm shallow tropical", description: "Living limestone cities built by colonial polyps over thousands of years." },
  { name: "Arctic Tundra", slug: "arctic-tundra", climate: "Polar, permafrost", description: "Treeless permafrost plain that blooms for a handful of weeks each year." },
  { name: "Temperate Forest", slug: "temperate-forest", climate: "Four distinct seasons", description: "Deciduous and mixed woodland with a deep leaf-litter layer." },
  { name: "Wetland", slug: "wetland", climate: "Humid, seasonally flooded", description: "Shallow water and saturated soil — nursery habitat for an enormous range of life." },
  { name: "Mountain", slug: "mountain", climate: "Alpine, thin air", description: "High-altitude slopes and bamboo belts with steep temperature gradients." },
  { name: "Desert", slug: "desert", climate: "Arid, extreme range", description: "Under 250 mm of rain a year and brutal day-to-night temperature swings." },
  { name: "Grassland", slug: "grassland", climate: "Temperate, semi-arid", description: "Rolling grass plains that support large grazing and burrowing communities." },
];

const ECOSYSTEMS = [
  { name: "East African Savanna", slug: "east-african-savanna", region: "Kenya, Tanzania", description: "The Serengeti–Mara system and its annual migration." },
  { name: "Amazon Basin", slug: "amazon-basin", region: "South America", description: "The largest contiguous rainforest and river system on Earth." },
  { name: "Great Barrier Reef", slug: "great-barrier-reef", region: "Queensland, Australia", description: "2,300 km of reef — the largest structure built by living organisms." },
  { name: "Southern Ocean", slug: "southern-ocean", region: "Antarctic convergence", description: "Cold, krill-rich water driving the planet's largest food web." },
  { name: "Boreal & Arctic", slug: "boreal-arctic", region: "Circumpolar north", description: "Taiga and sea ice, where seasonal extremes govern every life cycle." },
  { name: "Southeast Asian Forests", slug: "southeast-asian-forests", region: "Borneo, Sumatra", description: "Peat-swamp and dipterocarp forest under heavy conversion pressure." },
  { name: "Himalayan Highlands", slug: "himalayan-highlands", region: "Nepal, China, India", description: "Alpine and sub-alpine belts between 1,500 and 5,000 m." },
  { name: "North American Plains", slug: "north-american-plains", region: "Canada to Mexico", description: "Prairie and badlands reshaped by bison, fire and agriculture." },
];

type Row = {
  dex: number; common: string; sci: string; type: string; type2?: string; diet: string;
  cons: string; arch: string; accent: string; habitat: string; eco: string;
  phylum?: string; cls?: string; order?: string; family?: string;
  len?: number; wt?: number; life?: number; speed?: number;
  stats: [number, number, number, number, number, number]; // size weight speed lifespan intellect rarity
  summary: string; description: string; fact: string;
};

const SPECIES: Row[] = [
  { dex: 1, common: "African Lion", sci: "Panthera leo", type: "Mammal", diet: "Carnivore", cons: "VU", arch: "bigcat", accent: "#b45309",
    habitat: "savanna", eco: "east-african-savanna", cls: "Mammalia", order: "Carnivora", family: "Felidae",
    len: 250, wt: 190, life: 14, speed: 80, stats: [78, 82, 74, 48, 62, 66],
    summary: "The only truly social cat, living in prides built around related females who hunt cooperatively.",
    description: "Lion prides are matrilineal: a core of related females holds a territory for generations while coalitions of males rotate through it. Hunting is usually done at dusk or in darkness by groups of females working as a line, which lets them take prey several times their own mass. Roars carry roughly eight kilometres and function as a territorial census — a pride can judge whether an approaching group outnumbers it before committing to a fight.",
    fact: "A lion's roar can be heard from about 8 km away and is used to count rivals before fighting them." },
  { dex: 2, common: "Bengal Tiger", sci: "Panthera tigris tigris", type: "Mammal", diet: "Carnivore", cons: "EN", arch: "bigcat", accent: "#c2410c",
    habitat: "wetland", eco: "southeast-asian-forests", cls: "Mammalia", order: "Carnivora", family: "Felidae",
    len: 310, wt: 230, life: 15, speed: 65, stats: [86, 88, 64, 50, 64, 82],
    summary: "The largest living cat, a solitary ambush hunter whose stripe pattern is unique to each individual.",
    description: "Tigers hold enormous individual territories and advertise them by scent-marking and scraping rather than by direct confrontation. Their stripes break up body outline in tall grass and mangrove shade, where they close to within twenty metres before charging. Fewer than 4,000 remain in the wild, split across fragmented reserves, and genetic isolation is now as serious a threat as poaching.",
    fact: "No two tigers share a stripe pattern — researchers identify individuals from camera-trap photos alone." },
  { dex: 3, common: "African Bush Elephant", sci: "Loxodonta africana", type: "Mammal", diet: "Herbivore", cons: "EN", arch: "elephant", accent: "#78716c",
    habitat: "savanna", eco: "east-african-savanna", cls: "Mammalia", order: "Proboscidea", family: "Elephantidae",
    len: 750, wt: 6000, life: 65, speed: 40, stats: [100, 100, 32, 88, 92, 60],
    summary: "The largest land animal, led by the oldest female and capable of remembering water sources for decades.",
    description: "Herds are led by a matriarch whose memory of water and migration routes can span sixty years, and that knowledge is the herd's main survival asset in drought. Elephants communicate partly in infrasound below human hearing, which travels several kilometres through the ground and lets separated family groups coordinate. As ecosystem engineers they push over trees and dig waterholes that hundreds of other species then depend on.",
    fact: "Elephants pick up low-frequency calls through their feet, sensing herd-mates kilometres away." },
  { dex: 4, common: "Giant Panda", sci: "Ailuropoda melanoleuca", type: "Mammal", diet: "Herbivore", cons: "VU", arch: "bear", accent: "#1f2937",
    habitat: "mountain", eco: "himalayan-highlands", cls: "Mammalia", order: "Carnivora", family: "Ursidae",
    len: 180, wt: 110, life: 20, speed: 32, stats: [66, 70, 24, 60, 58, 88],
    summary: "A bear with a carnivore's gut that eats almost nothing but bamboo, so it must eat nearly all day.",
    description: "Pandas kept the short digestive tract of a carnivore but switched to bamboo, which they digest at roughly 17% efficiency — so an adult spends twelve to sixteen hours a day feeding on 12 to 38 kg of it. A sixth 'thumb', an enlarged wrist bone, lets them grip stems precisely. Their recovery from Endangered to Vulnerable is one of conservation's clearest wins, driven by corridor restoration between isolated bamboo patches.",
    fact: "The panda's 'thumb' is not a finger at all — it is an enlarged wrist bone that works as a bamboo grip." },
  { dex: 5, common: "Grey Wolf", sci: "Canis lupus", type: "Mammal", diet: "Carnivore", cons: "LC", arch: "canine", accent: "#475569",
    habitat: "temperate-forest", eco: "boreal-arctic", cls: "Mammalia", order: "Carnivora", family: "Canidae",
    len: 160, wt: 45, life: 13, speed: 60, stats: [54, 46, 62, 44, 76, 40],
    summary: "A cooperative pack hunter whose return to a landscape measurably reshapes rivers and forests.",
    description: "Wolf packs are family units — a breeding pair plus offspring of several years — and cooperative hunting lets them take prey ten times an individual's mass. Their reintroduction to Yellowstone in 1995 is the textbook case of a trophic cascade: elk behaviour changed, willow and aspen recovered along streams, and beaver and songbird numbers followed. Packs travel up to 50 km in a day while patrolling territory.",
    fact: "Bringing wolves back to Yellowstone changed where elk grazed, which let riverbank willows — and beavers — return." },
  { dex: 6, common: "Polar Bear", sci: "Ursus maritimus", type: "Mammal", diet: "Carnivore", cons: "VU", arch: "bear", accent: "#64748b",
    habitat: "arctic-tundra", eco: "boreal-arctic", cls: "Mammalia", order: "Carnivora", family: "Ursidae",
    len: 250, wt: 450, life: 25, speed: 40, stats: [88, 94, 40, 64, 66, 74],
    summary: "A marine bear that hunts seals from sea ice, with black skin under transparent hollow hairs.",
    description: "Polar bears are classified as marine mammals because they depend on sea ice as a hunting platform, waiting at seal breathing holes for hours. Their hair is not white but transparent and hollow, scattering light while the black skin beneath absorbs heat. Because they need ice to hunt, the length of the ice-free season is now the single best predictor of population health across the Arctic.",
    fact: "Polar bear fur is transparent, not white, and the skin underneath is jet black to soak up sunlight." },
  { dex: 7, common: "Western Lowland Gorilla", sci: "Gorilla gorilla gorilla", type: "Mammal", diet: "Herbivore", cons: "CR", arch: "primate", accent: "#3f3f46",
    habitat: "rainforest", eco: "amazon-basin", cls: "Mammalia", order: "Primates", family: "Hominidae",
    len: 170, wt: 160, life: 40, speed: 40, stats: [76, 84, 38, 72, 90, 86],
    summary: "The largest living primate, living in stable family troops led by a silverback male.",
    description: "Troops are tightly bonded family groups led by a silverback who mediates conflict rather than simply dominating. Gorillas build a fresh nest from vegetation almost every night and have been recorded using tools to test water depth and to bridge swampy ground. They share about 98% of their DNA with humans, which is also why they are so vulnerable to human respiratory disease and Ebola.",
    fact: "Gorillas build a new sleeping nest from fresh vegetation nearly every single night." },
  { dex: 8, common: "Bornean Orangutan", sci: "Pongo pygmaeus", type: "Mammal", diet: "Frugivore", cons: "CR", arch: "primate", accent: "#9a3412",
    habitat: "rainforest", eco: "southeast-asian-forests", cls: "Mammalia", order: "Primates", family: "Hominidae",
    len: 140, wt: 75, life: 45, speed: 15, stats: [62, 60, 20, 76, 94, 90],
    summary: "The largest tree-dwelling animal, with the longest childhood of any mammal besides humans.",
    description: "Orangutans are semi-solitary and almost entirely arboreal, moving by deliberate climbing rather than swinging. A youngster stays with its mother for six to eight years — the longest dependency of any non-human mammal — because the whole skill set of finding and processing hundreds of forest foods has to be learned individually. Different populations use distinct tool traditions, a genuine case of culture.",
    fact: "Young orangutans stay with their mother for up to eight years, learning which of hundreds of forest foods are safe." },
  { dex: 9, common: "Blue Whale", sci: "Balaenoptera musculus", type: "Mammal", diet: "Filter feeder", cons: "EN", arch: "whale", accent: "#1e40af",
    habitat: "open-ocean", eco: "southern-ocean", cls: "Mammalia", order: "Artiodactyla", family: "Balaenopteridae",
    len: 2500, wt: 150000, life: 85, speed: 37, stats: [100, 100, 46, 96, 78, 92],
    summary: "The largest animal that has ever lived, feeding on krill through plates of baleen.",
    description: "A blue whale's tongue alone can weigh as much as an elephant, and its heart is the size of a small car. It feeds by lunging into krill swarms, engulfing a volume of water greater than its own body and straining out up to four tonnes of krill a day in season. Their calls reach 188 decibels at frequencies low enough to travel across ocean basins.",
    fact: "A blue whale's call is louder than a jet engine and can cross an entire ocean basin." },
  { dex: 10, common: "Great White Shark", sci: "Carcharodon carcharias", type: "Fish", diet: "Carnivore", cons: "VU", arch: "fish", accent: "#0e7490",
    habitat: "open-ocean", eco: "southern-ocean", cls: "Chondrichthyes", order: "Lamniformes", family: "Lamnidae",
    len: 500, wt: 1100, life: 70, speed: 56, stats: [84, 80, 70, 88, 56, 72],
    summary: "A warm-bodied shark that detects the electrical fields of hidden prey.",
    description: "Great whites are regionally endothermic — they keep their core muscles above water temperature, which allows bursts of speed in cold water where most sharks would be sluggish. Ampullae of Lorenzini across the snout read the faint electrical fields of muscle movement, so they can locate prey buried in sand or in darkness. Satellite tags show individuals crossing entire oceans and returning to the same sites annually.",
    fact: "Great whites sense the electrical fields of other animals, locating prey they cannot see at all." },
  { dex: 11, common: "Emperor Penguin", sci: "Aptenodytes forsteri", type: "Bird", diet: "Carnivore", cons: "NT", arch: "penguin", accent: "#0f766e",
    habitat: "arctic-tundra", eco: "southern-ocean", cls: "Aves", order: "Sphenisciformes", family: "Spheniscidae",
    len: 120, wt: 40, life: 20, speed: 14, stats: [46, 40, 44, 58, 60, 78],
    summary: "Breeds through the Antarctic winter, with males fasting for four months to incubate a single egg.",
    description: "Emperors are the only bird that breeds in the depth of the Antarctic winter. The male balances the single egg on his feet under a skin fold for about 65 days in temperatures near −40°C and winds over 150 km/h, losing nearly half his body mass while huddles of thousands rotate so that no bird stays on the windward edge. They dive beyond 500 m and hold their breath for over twenty minutes.",
    fact: "Huddling emperor penguins constantly rotate so every bird gets time out of the wind." },
  { dex: 12, common: "Harpy Eagle", sci: "Harpia harpyja", type: "Bird", diet: "Carnivore", cons: "VU", arch: "birdPerch", accent: "#334155",
    habitat: "rainforest", eco: "amazon-basin", cls: "Aves", order: "Accipitriformes", family: "Accipitridae",
    len: 100, wt: 9, life: 35, speed: 80, stats: [48, 36, 82, 70, 72, 84],
    summary: "The most powerful raptor in the Americas, taking monkeys and sloths from the canopy.",
    description: "Harpy eagles have rear talons the size of a grizzly bear's claws and a grip strong enough to crush bone, which lets them pluck sloths and monkeys straight out of the canopy. They hunt by short, manoeuvrable flights inside the forest rather than soaring above it. A pair raises one chick every two to three years, so losing a single breeding adult sets a territory back years.",
    fact: "A harpy eagle's rear talons are as long as a grizzly bear's claws." },
  { dex: 13, common: "Scarlet Macaw", sci: "Ara macao", type: "Bird", diet: "Frugivore", cons: "LC", arch: "birdPerch", accent: "#be123c",
    habitat: "rainforest", eco: "amazon-basin", cls: "Aves", order: "Psittaciformes", family: "Psittacidae",
    len: 90, wt: 1, life: 50, speed: 56, stats: [34, 18, 58, 80, 84, 44],
    summary: "A long-lived parrot that pairs for life and cracks nuts no other bird in its range can open.",
    description: "Scarlet macaws mate for life and fly in bonded pairs within larger flocks, keeping contact with calls audible for kilometres. Their beak generates enormous crushing force, letting them open hard palm nuts that are closed to other canopy frugivores, and they neutralise toxic unripe seeds by eating river clay. Chicks stay dependent for over a year.",
    fact: "Macaws eat riverbank clay, which appears to neutralise toxins in the unripe seeds they eat." },
  { dex: 14, common: "Greater Flamingo", sci: "Phoenicopterus roseus", type: "Bird", diet: "Filter feeder", cons: "LC", arch: "birdWade", accent: "#db2777",
    habitat: "wetland", eco: "east-african-savanna", cls: "Aves", order: "Phoenicopteriformes", family: "Phoenicopteridae",
    len: 145, wt: 3.5, life: 40, speed: 60, stats: [44, 22, 54, 76, 48, 30],
    summary: "Pink because of what it eats, and it feeds with its head upside down.",
    description: "Flamingos feed with the head inverted, pumping water through a bill lined with comb-like lamellae that strain out algae and brine shrimp. The carotenoids in that diet are what turn the feathers pink — captive birds fed the wrong diet fade to white. They nest in dense colonies on mud cones and can tolerate caustic soda lakes that exclude almost every other vertebrate.",
    fact: "Flamingos are born grey; their pink comes entirely from pigments in the algae and shrimp they filter." },
  { dex: 15, common: "Komodo Dragon", sci: "Varanus komodoensis", type: "Reptile", diet: "Carnivore", cons: "EN", arch: "croc", accent: "#4d7c0f",
    habitat: "desert", eco: "southeast-asian-forests", cls: "Reptilia", order: "Squamata", family: "Varanidae",
    len: 300, wt: 80, life: 30, speed: 20, stats: [68, 58, 36, 62, 54, 94],
    summary: "The largest living lizard, with venom glands and a scent-tracking tongue.",
    description: "Komodos were long thought to kill through bacterial infection; they in fact have venom glands producing anticoagulants that lower blood pressure and prevent clotting. A forked tongue samples air and the Jacobson's organ compares left and right signals, giving a directional scent gradient they can follow for kilometres. The entire wild population lives on five Indonesian islands.",
    fact: "A Komodo's forked tongue compares smells from each tip, letting it track carrion for kilometres." },
  { dex: 16, common: "Green Sea Turtle", sci: "Chelonia mydas", type: "Reptile", diet: "Herbivore", cons: "EN", arch: "turtle", accent: "#047857",
    habitat: "coral-reef", eco: "great-barrier-reef", cls: "Reptilia", order: "Testudines", family: "Cheloniidae",
    len: 120, wt: 160, life: 80, speed: 35, stats: [58, 62, 40, 94, 46, 70],
    summary: "Navigates thousands of kilometres back to the beach where it hatched, using Earth's magnetic field.",
    description: "Hatchlings imprint on the magnetic signature of their natal beach and return decades later to nest within a few kilometres of it. Adults are among the few large grazers of seagrass, and their cropping keeps meadows healthy and productive. Nest temperature sets the sex of the hatchlings, which makes the species unusually exposed to even small rises in sand temperature.",
    fact: "Sand temperature decides whether a turtle nest produces males or females — warmer nests skew female." },
  { dex: 17, common: "King Cobra", sci: "Ophiophagus hannah", type: "Reptile", diet: "Carnivore", cons: "VU", arch: "snake", accent: "#65a30d",
    habitat: "rainforest", eco: "southeast-asian-forests", cls: "Reptilia", order: "Squamata", family: "Elapidae",
    len: 400, wt: 9, life: 20, speed: 18, stats: [56, 24, 44, 50, 52, 76],
    summary: "The longest venomous snake, and the only one that builds a nest for its eggs.",
    description: "King cobras eat other snakes almost exclusively, including venomous species, and can raise a third of their body off the ground to meet a threat at eye level. Uniquely among snakes, the female gathers leaf litter into a mound nest and guards it until the eggs hatch. A single bite delivers enough neurotoxin to kill an elephant, yet they are shy and retreat whenever given room.",
    fact: "The king cobra is the only snake known to build a nest and guard its eggs until they hatch." },
  { dex: 18, common: "Red-Eyed Tree Frog", sci: "Agalychnis callidryas", type: "Amphibian", diet: "Insectivore", cons: "LC", arch: "frog", accent: "#15803d",
    habitat: "rainforest", eco: "amazon-basin", cls: "Amphibia", order: "Anura", family: "Phyllomedusidae",
    len: 7, wt: 0.015, life: 5, speed: 8, stats: [8, 6, 30, 14, 34, 36],
    summary: "Startles predators with flash colouration, and its embryos can choose when to hatch.",
    description: "At rest the frog is plain green with its limbs tucked in; when disturbed it flashes red eyes and blue-and-orange flanks, a half-second of confusion that is often enough to escape. Embryos in the jelly mass can detect the vibration of an approaching snake and hatch several days early to drop into the water below. Skin permeability makes the species a sensitive early indicator of habitat change.",
    fact: "Red-eyed tree frog embryos feel a snake's vibrations and hatch days early to escape." },
  { dex: 19, common: "Monarch Butterfly", sci: "Danaus plexippus", type: "Insect", diet: "Frugivore", cons: "EN", arch: "butterfly", accent: "#ea580c",
    habitat: "grassland", eco: "north-american-plains", phylum: "Arthropoda", cls: "Insecta", order: "Lepidoptera", family: "Nymphalidae",
    len: 10, wt: 0.0005, life: 1, speed: 20, stats: [4, 2, 36, 4, 28, 58],
    summary: "Migrates up to 4,800 km across a journey that takes several generations to complete.",
    description: "No individual monarch completes the full round trip: the generation that flies south to Mexico lives up to eight months, while the generations moving north each live only weeks. Caterpillars sequester cardiac glycosides from milkweed, making the adults toxic, and the orange warning pattern advertises it. Overwintering colonies cluster so densely that branches bend under their weight.",
    fact: "No single monarch finishes the migration — it takes several generations to complete the loop." },
  { dex: 20, common: "Common Octopus", sci: "Octopus vulgaris", type: "Mollusc", diet: "Carnivore", cons: "LC", arch: "octopus", accent: "#7e22ce",
    habitat: "coral-reef", eco: "great-barrier-reef", phylum: "Mollusca", cls: "Cephalopoda", order: "Octopoda", family: "Octopodidae",
    len: 90, wt: 9, life: 2, speed: 40, stats: [28, 22, 48, 6, 96, 48],
    summary: "Two-thirds of its neurons are in its arms, so each arm partly solves problems on its own.",
    description: "An octopus has around 500 million neurons, two-thirds of them distributed through the arms, so an arm can execute a search or grasp without central direction. Skin chromatophores, iridophores and leucophores let it change colour and texture in under a second — despite being colour-blind. They open jars, use coconut shells as portable shelter, and recognise individual human keepers.",
    fact: "An octopus is colour-blind, yet it matches the colour of its surroundings almost instantly." },
  { dex: 21, common: "Reticulated Giraffe", sci: "Giraffa reticulata", type: "Mammal", diet: "Herbivore", cons: "EN", arch: "longneck", accent: "#a16207",
    habitat: "savanna", eco: "east-african-savanna", cls: "Mammalia", order: "Artiodactyla", family: "Giraffidae",
    len: 550, wt: 1200, life: 25, speed: 60, stats: [92, 88, 58, 64, 52, 68],
    summary: "The tallest land animal, with the same number of neck vertebrae as a human.",
    description: "A giraffe's neck contains seven vertebrae — the same count as a human — each massively elongated. Blood pressure roughly twice that of other mammals is needed to reach the brain, with valves and a tight neck fascia preventing a blackout when the head drops to drink. They sleep as little as thirty minutes a day in short standing bouts.",
    fact: "A giraffe has exactly seven neck vertebrae — the same number as you do." },
  { dex: 22, common: "Snow Leopard", sci: "Panthera uncia", type: "Mammal", diet: "Carnivore", cons: "VU", arch: "bigcat", accent: "#6366f1",
    habitat: "mountain", eco: "himalayan-highlands", cls: "Mammalia", order: "Carnivora", family: "Felidae",
    len: 130, wt: 50, life: 18, speed: 65, stats: [52, 48, 68, 54, 68, 96],
    summary: "A high-altitude cat that cannot roar, using its metre-long tail for balance and warmth.",
    description: "Snow leopards hunt across cliff and scree at 3,000 to 4,500 m and can leap roughly six times their body length between rock ledges. The tail, nearly as long as the body, acts as a counterweight on steep ground and as a wrapped blanket when resting. They lack the hyoid structure for a true roar and communicate instead with a breathy 'chuff'. Density is so low that researchers rely almost entirely on camera traps.",
    fact: "Snow leopards cannot roar — they greet each other with a soft puffing sound called a chuff." },
  { dex: 23, common: "Red Kangaroo", sci: "Osphranter rufus", type: "Mammal", diet: "Herbivore", cons: "LC", arch: "bulky", accent: "#b91c1c",
    habitat: "desert", eco: "north-american-plains", cls: "Mammalia", order: "Diprotodontia", family: "Macropodidae",
    len: 160, wt: 85, life: 22, speed: 70, stats: [60, 56, 76, 58, 50, 32],
    summary: "Hopping costs it almost nothing at speed, because its tendons work like springs.",
    description: "Above a certain pace, kangaroo hopping becomes more efficient the faster it goes: the Achilles tendons store and return elastic energy, so each bound is partly free. Breathing is coupled to the hop cycle, which removes most of the respiratory cost of running. Females can pause an embryo's development until rain returns and grazing recovers — a direct adaptation to unpredictable arid conditions.",
    fact: "A female kangaroo can pause her pregnancy and hold the embryo in stasis until it rains." },
  { dex: 24, common: "Brown-Throated Sloth", sci: "Bradypus variegatus", type: "Mammal", diet: "Herbivore", cons: "LC", arch: "primate", accent: "#4d7c0f",
    habitat: "rainforest", eco: "amazon-basin", cls: "Mammalia", order: "Pilosa", family: "Bradypodidae",
    len: 60, wt: 4.5, life: 30, speed: 4, stats: [20, 14, 2, 66, 30, 42],
    summary: "Moves so slowly that algae, moths and beetles live permanently in its fur.",
    description: "A sloth's metabolism runs at roughly 40–45% of the rate expected for its mass, and leaves take up to a month to digest, which is why it descends to the ground only about once a week. Its coat is a working ecosystem: grooved hairs host algae that the sloth eats, plus moths and beetles found nowhere else. Despite looking helpless it swims well, three times faster than it walks.",
    fact: "Algae grows in grooves in a sloth's hair — and the sloth grazes on its own coat." },
];

async function main() {
  console.log("seeding…");
  await db.auditLog.deleteMany();
  await db.favorite.deleteMany();
  await db.model3D.deleteMany();
  await db.speciesMedia.deleteMany();
  await db.species.deleteMany();
  await db.habitat.deleteMany();
  await db.ecosystem.deleteMany();
  await db.mentorProfile.deleteMany();
  await db.mentorApplication.deleteMany();
  await db.school.deleteMany();
  await db.user.deleteMany();

  for (const h of HABITATS) await db.habitat.create({ data: h });
  for (const e of ECOSYSTEMS) await db.ecosystem.create({ data: e });

  const habitats = Object.fromEntries((await db.habitat.findMany()).map((h) => [h.slug, h.id]));
  const ecos = Object.fromEntries((await db.ecosystem.findMany()).map((e) => [e.slug, e.id]));

  const hash = (p: string) => bcrypt.hashSync(p, 10);

  const admin = await db.user.create({
    data: { email: "admin@virtualzoo.org", name: "Dr. Asha Verma", role: "ADMIN", passwordHash: hash("admin1234") },
  });

  // Approved school with teachers
  const schoolOwner = await db.user.create({
    data: { email: "principal@greenwood.edu", name: "Ravi Menon", role: "SCHOOL", passwordHash: hash("school1234") },
  });
  const greenwood = await db.school.create({
    data: {
      name: "Greenwood International School", slug: "greenwood-international", city: "Bengaluru", country: "India",
      website: "https://greenwood.example.edu", status: "APPROVED", teacherLimit: 8, reviewedAt: new Date(),
      about: "A 1,400-student CBSE school running a dedicated life-sciences lab.", ownerId: schoolOwner.id,
    },
  });
  await db.user.update({ where: { id: schoolOwner.id }, data: { schoolId: greenwood.id } });

  const teacher = await db.user.create({
    data: { email: "teacher@greenwood.edu", name: "Priya Nair", role: "TEACHER", passwordHash: hash("teacher1234"), schoolId: greenwood.id },
  });
  await db.user.create({
    data: { email: "biology@greenwood.edu", name: "Samuel Okoro", role: "TEACHER", passwordHash: hash("teacher1234"), schoolId: greenwood.id },
  });

  // Pending school, waiting on the admin queue
  const pendingOwner = await db.user.create({
    data: { email: "head@riverside.edu", name: "Lena Fischer", role: "SCHOOL", passwordHash: hash("school1234") },
  });
  const riverside = await db.school.create({
    data: {
      name: "Riverside Public School", slug: "riverside-public", city: "Pune", country: "India",
      status: "PENDING", teacherLimit: 5, about: "State-board school applying for the pilot programme.", ownerId: pendingOwner.id,
    },
  });
  await db.user.update({ where: { id: pendingOwner.id }, data: { schoolId: riverside.id } });

  const student = await db.user.create({
    data: { email: "student@greenwood.edu", name: "Aarav Shah", role: "STUDENT", passwordHash: hash("student1234"), schoolId: greenwood.id },
  });
  await db.user.create({
    data: { email: "learner@example.com", name: "Mia Chen", role: "STUDENT", passwordHash: hash("student1234") },
  });

  // Approved mentor (school-independent)
  const mentorUser = await db.user.create({
    data: { email: "mentor@fieldbio.org", name: "Dr. Tomas Alvarez", role: "MENTOR", passwordHash: hash("mentor1234") },
  });
  await db.mentorApplication.create({
    data: {
      userId: mentorUser.id, status: "APPROVED", reviewedAt: new Date(),
      headline: "Field herpetologist — amphibian decline surveys",
      bio: "Fifteen years of field herpetology across Central and South America, currently running amphibian decline surveys in Costa Rica. I run live sessions on field methodology for school groups.",
      expertise: "Herpetology, Field methods, Amphibian conservation", experience: "PhD Costa Rica; 15 years field survey work",
      website: "https://fieldbio.example.org", motivation: "Students rarely meet a working field biologist. I would like to change that.",
    },
  });
  await db.mentorProfile.create({
    data: {
      userId: mentorUser.id, headline: "Field herpetologist — amphibian decline surveys",
      bio: "Fifteen years of field herpetology across Central and South America, currently running amphibian decline surveys in Costa Rica. I run live sessions on field methodology for school groups.",
      expertise: "Herpetology, Field methods, Amphibian conservation", website: "https://fieldbio.example.org",
    },
  });

  // Pending mentor application
  const pendingMentor = await db.user.create({
    data: { email: "applicant@marinelab.org", name: "Hana Sato", role: "MENTOR", passwordHash: hash("mentor1234") },
  });
  await db.mentorApplication.create({
    data: {
      userId: pendingMentor.id, status: "PENDING",
      headline: "Marine biologist — cephalopod cognition",
      bio: "Marine biologist specialising in cephalopod cognition. I have run outreach programmes with twelve schools in Okinawa and would like to contribute octopus and cuttlefish material to the catalogue.",
      expertise: "Marine biology, Cephalopods, Animal cognition", experience: "8 years, Okinawa Institute",
      linkedin: "https://linkedin.example.com/in/hanasato", motivation: "Cephalopod intelligence is the best hook I know for getting teenagers interested in biology.",
    },
  });

  // Species
  let i = 0;
  for (const r of SPECIES) {
    const slug = r.common.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const sp = await db.species.create({
      data: {
        dexNumber: r.dex, slug, commonName: r.common, scientificName: r.sci,
        phylum: r.phylum ?? "Chordata", class: r.cls, order: r.order, family: r.family,
        primaryType: r.type, secondaryType: r.type2 ?? null, diet: r.diet, conservation: r.cons,
        statSize: r.stats[0], statWeight: r.stats[1], statSpeed: r.stats[2],
        statLifespan: r.stats[3], statIntellect: r.stats[4], statRarity: r.stats[5],
        lengthCm: r.len ?? null, weightKg: r.wt ?? null, lifespanYears: r.life ?? null, topSpeedKph: r.speed ?? null,
        summary: r.summary, description: r.description, funFact: r.fact,
        accentColor: r.accent, heroImageUrl: null,
        habitatId: habitats[r.habitat] ?? null, ecosystemId: ecos[r.eco] ?? null,
        authorId: admin.id,
      },
    });
    // a couple of demo moderation items so the admin queue is not empty
    if (i === 0) {
      await db.model3D.create({
        data: { speciesId: sp.id, title: "Lion — walk cycle (low-poly)", url: "/api/files/models/demo-pending.glb", format: "glb",
          fileSize: 1536, polyCount: 12, status: "PENDING", uploaderId: teacher.id,
          credit: "Modelled by Greenwood life-sciences club", notes: "Rigged, 8.4k tris. Needs a scale check." },
      });
    }
    if (i === 19) {
      await db.model3D.create({
        data: { speciesId: sp.id, title: "Octopus — soft-body study", url: "/api/files/models/demo-pending-2.glb", format: "glb",
          fileSize: 1536, polyCount: 12, status: "PENDING", uploaderId: student.id, credit: "Aarav Shah" },
      });
    }
    i++;
  }

  await db.favorite.create({ data: { userId: student.id, speciesId: (await db.species.findFirst({ where: { dexNumber: 22 } }))!.id } });
  await db.favorite.create({ data: { userId: student.id, speciesId: (await db.species.findFirst({ where: { dexNumber: 20 } }))!.id } });

  const counts = {
    users: await db.user.count(), species: await db.species.count(),
    habitats: await db.habitat.count(), ecosystems: await db.ecosystem.count(),
    pendingModels: await db.model3D.count({ where: { status: "PENDING" } }),
  };
  console.log("seeded", counts);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => db.$disconnect());
