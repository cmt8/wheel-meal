// What the app knows about food: categories, the words people use for them, and the chains.
// Everything the filter understands comes from this file.

export interface Category {
  id: string
  label: string
  emoji: string
  /** Chip text when the category is excluded, e.g. "No burgers". */
  noLabel: string
  synonyms: string[]
}

export interface Brand {
  name: string
  /** Normalised text that a map name must contain (at a word start) to be this brand. */
  term: string
  category: string
  /** True when the chain is widely on delivery apps. */
  delivers: boolean
  /** Other ways people say it, normalised. */
  aliases?: string[]
}

export const CATEGORIES: Category[] = [
  { id: 'burger', label: 'Burgers', emoji: '🍔', noLabel: 'No burgers', synonyms: ['burger', 'burgers', 'cheeseburger', 'cheeseburgers', 'hamburger', 'hamburgers', 'smashburger', 'fries'] },
  { id: 'chicken', label: 'Chicken', emoji: '🍗', noLabel: 'No chicken', synonyms: ['chicken', 'fried chicken', 'wings', 'chicken wings', 'tenders', 'chicken tenders', 'nuggets', 'chicken sandwich'] },
  { id: 'pizza', label: 'Pizza', emoji: '🍕', noLabel: 'No pizza', synonyms: ['pizza', 'pizzas', 'pizzeria', 'slice', 'pepperoni'] },
  { id: 'mexican', label: 'Mexican', emoji: '🌮', noLabel: 'No Mexican', synonyms: ['mexican', 'taco', 'tacos', 'burrito', 'burritos', 'quesadilla', 'quesadillas', 'nachos', 'tex mex', 'texmex'] },
  { id: 'sandwich', label: 'Sandwiches', emoji: '🥪', noLabel: 'No sandwiches', synonyms: ['sandwich', 'sandwiches', 'sub', 'subs', 'hoagie', 'hoagies', 'deli', 'wrap', 'wraps', 'bagel', 'bagels'] },
  { id: 'asian', label: 'Asian', emoji: '🥡', noLabel: 'No Asian', synonyms: ['asian', 'noodles', 'noodle', 'ramen', 'pho', 'teriyaki', 'orange chicken', 'stir fry', 'dumplings', 'poke', 'rice bowl'] },
  { id: 'sushi', label: 'Sushi', emoji: '🍣', noLabel: 'No sushi', synonyms: ['sushi', 'sashimi', 'rolls'] },
  { id: 'indian', label: 'Indian', emoji: '🍛', noLabel: 'No Indian', synonyms: ['indian', 'curry', 'tikka', 'naan', 'biryani'] },
  { id: 'mediterranean', label: 'Mediterranean', emoji: '🥙', noLabel: 'No Mediterranean', synonyms: ['mediterranean', 'gyro', 'gyros', 'kebab', 'kebabs', 'falafel', 'shawarma', 'pita', 'hummus'] },
  { id: 'bbq', label: 'Barbecue', emoji: '🍖', noLabel: 'No barbecue', synonyms: ['bbq', 'barbecue', 'barbeque', 'ribs', 'brisket', 'pulled pork'] },
  { id: 'seafood', label: 'Seafood', emoji: '🐟', noLabel: 'No seafood', synonyms: ['seafood', 'fish', 'fish and chips', 'shrimp', 'fish sandwich'] },
  { id: 'hotdog', label: 'Hot dogs', emoji: '🌭', noLabel: 'No hot dogs', synonyms: ['hot dog', 'hot dogs', 'hotdog', 'hotdogs', 'corn dog', 'corn dogs', 'sausage'] },
  { id: 'breakfast', label: 'Breakfast', emoji: '🥞', noLabel: 'No breakfast', synonyms: ['breakfast', 'brunch', 'pancakes', 'waffles', 'eggs', 'donut', 'donuts', 'doughnut', 'doughnuts'] },
  { id: 'coffee', label: 'Coffee', emoji: '☕', noLabel: 'No coffee', synonyms: ['coffee', 'cafe', 'latte', 'espresso', 'tea', 'boba', 'bubble tea'] },
  { id: 'dessert', label: 'Dessert', emoji: '🍦', noLabel: 'No dessert', synonyms: ['dessert', 'desserts', 'ice cream', 'frozen yogurt', 'froyo', 'milkshake', 'milkshakes', 'shake', 'shakes', 'cookies', 'cookie', 'sweets', 'something sweet', 'sweet'] },
  { id: 'healthy', label: 'Healthy', emoji: '🥗', noLabel: 'No salads', synonyms: ['healthy', 'salad', 'salads', 'bowl', 'bowls', 'vegan', 'vegetarian', 'light', 'smoothie', 'smoothies', 'juice'] },
  { id: 'other', label: 'Other', emoji: '🍽️', noLabel: 'No other', synonyms: [] },
]

/** OpenStreetMap `cuisine` values and the category each belongs to. */
export const CUISINES: Record<string, string> = {
  burger: 'burger', american: 'burger', diner: 'burger',
  chicken: 'chicken', wings: 'chicken', fried_chicken: 'chicken',
  pizza: 'pizza', italian: 'pizza', italian_pizza: 'pizza',
  mexican: 'mexican', tex_mex: 'mexican', 'tex-mex': 'mexican', taco: 'mexican', tacos: 'mexican', burrito: 'mexican',
  sandwich: 'sandwich', sub: 'sandwich', deli: 'sandwich', bagel: 'sandwich', wrap: 'sandwich',
  asian: 'asian', chinese: 'asian', thai: 'asian', vietnamese: 'asian', korean: 'asian', japanese: 'asian',
  noodle: 'asian', noodles: 'asian', ramen: 'asian', poke: 'asian', hawaiian: 'asian', teriyaki: 'asian',
  sushi: 'sushi',
  indian: 'indian', curry: 'indian',
  mediterranean: 'mediterranean', greek: 'mediterranean', kebab: 'mediterranean', middle_eastern: 'mediterranean',
  lebanese: 'mediterranean', turkish: 'mediterranean', falafel: 'mediterranean', gyro: 'mediterranean',
  barbecue: 'bbq', bbq: 'bbq',
  seafood: 'seafood', fish: 'seafood', fish_and_chips: 'seafood',
  hot_dog: 'hotdog', sausage: 'hotdog',
  breakfast: 'breakfast', donut: 'breakfast', doughnut: 'breakfast', pancake: 'breakfast',
  coffee_shop: 'coffee', coffee: 'coffee', bubble_tea: 'coffee', tea: 'coffee',
  ice_cream: 'dessert', frozen_yogurt: 'dessert', dessert: 'dessert', cookie: 'dessert', cake: 'dessert',
  salad: 'healthy', juice: 'healthy', smoothie: 'healthy', vegan: 'healthy', vegetarian: 'healthy',
}

/**
 * One cuisine the filter can name. The map tags most restaurants with a `cuisine` word, and a place
 * counts as this cuisine when that word, or one of the `also` words, is on it or in its name.
 */
export interface Cuisine {
  /** The word as people type it and as the map writes it, lower case with spaces. */
  term: string
  label: string
  /** Narrower map words and dishes that count as this cuisine, e.g. 'ramen' for Japanese. */
  also?: string[]
  /** Other spellings people type. */
  aliases?: string[]
}

const C = (term: string, label: string, also: string[] = [], aliases: string[] = []): Cuisine => ({ term, label, also, aliases })

/**
 * Cuisines the filter knows by name even when none is nearby, so it can say "none on the map"
 * instead of skipping the word. Any other cuisine word on a nearby place is learned from the map.
 */
export const WORLD_CUISINES: Cuisine[] = [
  C('american', 'American'),
  C('italian', 'Italian', ['pasta', 'trattoria', 'sicilian', 'neapolitan']),
  C('french', 'French', ['crepe', 'creperie', 'bistro']),
  C('spanish', 'Spanish', ['tapas', 'paella']),
  C('portuguese', 'Portuguese'),
  C('german', 'German', ['bavarian']),
  C('british', 'British', [], ['english']),
  C('irish', 'Irish'),
  C('polish', 'Polish', ['pierogi']),
  C('russian', 'Russian'),
  C('ukrainian', 'Ukrainian'),
  C('hungarian', 'Hungarian'),
  C('scandinavian', 'Scandinavian', ['swedish', 'danish', 'norwegian'], ['nordic']),
  C('greek', 'Greek', ['gyro', 'souvlaki']),
  C('turkish', 'Turkish', ['doner']),
  C('lebanese', 'Lebanese'),
  C('persian', 'Persian', ['iranian'], ['iranian']),
  C('israeli', 'Israeli'),
  C('middle eastern', 'Middle Eastern', ['lebanese', 'turkish', 'persian', 'syrian', 'arab', 'falafel', 'shawarma', 'kebab'], ['arabic', 'arab']),
  C('moroccan', 'Moroccan'),
  C('egyptian', 'Egyptian'),
  C('ethiopian', 'Ethiopian'),
  C('eritrean', 'Eritrean'),
  C('somali', 'Somali'),
  C('nigerian', 'Nigerian'),
  C('african', 'African', ['ethiopian', 'eritrean', 'somali', 'nigerian', 'ghanaian', 'senegalese', 'moroccan', 'west african', 'east african']),
  C('chinese', 'Chinese', ['cantonese', 'sichuan', 'hunan', 'dim sum', 'hot pot', 'hotpot', 'shanghainese'], ['szechuan', 'szechwan']),
  C('taiwanese', 'Taiwanese'),
  C('japanese', 'Japanese', ['sushi', 'ramen', 'udon', 'soba', 'teriyaki', 'tempura', 'yakitori', 'izakaya', 'donburi', 'tonkatsu']),
  C('korean', 'Korean', ['bibimbap']),
  C('thai', 'Thai'),
  C('vietnamese', 'Vietnamese', ['pho', 'banh mi']),
  C('filipino', 'Filipino', [], ['philippine']),
  C('malaysian', 'Malaysian'),
  C('indonesian', 'Indonesian'),
  C('singaporean', 'Singaporean'),
  C('cambodian', 'Cambodian'),
  C('laotian', 'Laotian', ['lao'], ['lao']),
  C('burmese', 'Burmese'),
  C('mongolian', 'Mongolian'),
  C('nepalese', 'Nepalese', ['nepali'], ['nepali']),
  C('tibetan', 'Tibetan'),
  C('pakistani', 'Pakistani'),
  C('bangladeshi', 'Bangladeshi'),
  C('sri lankan', 'Sri Lankan'),
  C('afghan', 'Afghan', [], ['afghani']),
  C('hawaiian', 'Hawaiian', ['poke']),
  C('caribbean', 'Caribbean', ['jamaican', 'cuban', 'puerto rican', 'dominican', 'haitian', 'trinidadian']),
  C('jamaican', 'Jamaican', ['jerk']),
  C('cuban', 'Cuban'),
  C('puerto rican', 'Puerto Rican'),
  C('dominican', 'Dominican'),
  C('latin american', 'Latin American', ['peruvian', 'colombian', 'venezuelan', 'argentinian', 'brazilian', 'salvadoran', 'ecuadorian', 'chilean', 'cuban'], ['latin']),
  C('peruvian', 'Peruvian'),
  C('colombian', 'Colombian'),
  C('venezuelan', 'Venezuelan', ['arepa']),
  C('argentinian', 'Argentinian', [], ['argentine']),
  C('brazilian', 'Brazilian'),
  C('salvadoran', 'Salvadoran', ['pupusa'], ['salvadorian']),
  C('cajun', 'Cajun', ['creole'], ['creole']),
  C('southern', 'Southern', ['soul food'], ['soul food']),
  C('steak house', 'Steakhouse', ['steak', 'steakhouse'], ['steakhouse', 'steak', 'steaks']),
]

/** The cuisines a chain serves, for a place whose map entry has no cuisine word. Keyed by the chain's term. */
export const BRAND_CUISINES: Record<string, string[]> = {
  'panda express': ['chinese'],
  'pei wei': ['chinese'],
  'pick up stix': ['chinese'],
  'teriyaki madness': ['japanese'],
  yoshinoya: ['japanese'],
  'l l hawaiian': ['hawaiian'],
  jollibee: ['filipino'],
  sbarro: ['italian'],
  'halal guys': ['middle eastern'],
}

/** Loose words that stand for a few categories at once. */
export const VIBES: Record<string, string[]> = {
  spicy: ['mexican', 'chicken', 'indian', 'asian'],
  greasy: ['burger', 'chicken', 'pizza'],
  'comfort food': ['burger', 'chicken', 'pizza', 'bbq'],
  cheesy: ['pizza', 'burger', 'mexican'],
  fried: ['chicken', 'seafood', 'burger'],
  cheap: ['burger', 'mexican', 'pizza', 'hotdog'],
  'late night': ['burger', 'mexican', 'pizza'],
  snack: ['dessert', 'coffee', 'breakfast'],
  meat: ['burger', 'bbq', 'chicken'],
  beef: ['burger', 'bbq'],
}

/** Words that carry no meaning for the filter and are skipped without comment. */
export const FILLER = new Set(
  ('i im id ive we a an the some any something anything food place places restaurant restaurants want wants ' +
    'wanted like feel feeling craving crave need get getting have having eat eating in for of to me us my our ' +
    'mood maybe please just really kind kinda sort sorta good great nice tonight today now right lunch dinner ' +
    'supper meal meals or with that is it its be would could can let lets go do how about only one ones stuff ' +
    'thing things up fast quick so very too also give show find pick options option type types more than from ' +
    'on at this near around here there order ordering delivered delivery deliver takeout').split(' '),
)

const B = (name: string, term: string, category: string, delivers: boolean, aliases: string[] = []): Brand => ({
  name, term, category, delivers, aliases,
})

/** Chains on the list above that deliver, but not through DoorDash. */
export const NOT_ON_DOORDASH: ReadonlySet<string> = new Set(['domino'])

export const BRANDS: Brand[] = [
  // Burgers
  B("McDonald's", 'mcdonald', 'burger', true, ['mcdonalds', 'mcd', 'mcds', 'mickey ds', 'maccas', 'golden arches']),
  B('Burger King', 'burger king', 'burger', true, ['bk']),
  B("Wendy's", 'wendy', 'burger', true, ['wendys']),
  B('In-N-Out Burger', 'in n out', 'burger', false, ['in n out', 'innout', 'in and out']),
  B('Five Guys', 'five guys', 'burger', true, ['5 guys']),
  B('Shake Shack', 'shake shack', 'burger', true),
  B('Jack in the Box', 'jack in the box', 'burger', true, ['jack in box', 'jacks']),
  B("Carl's Jr.", 'carls jr', 'burger', true, ['carls', 'carls junior']),
  B("Hardee's", 'hardee', 'burger', true, ['hardees']),
  B('Sonic Drive-In', 'sonic', 'burger', true),
  B('Whataburger', 'whataburger', 'burger', true),
  B("Culver's", 'culver', 'burger', true, ['culvers']),
  B('Smashburger', 'smashburger', 'burger', true, ['smash burger']),
  B('The Habit Burger Grill', 'habit burger', 'burger', true, ['the habit', 'habit']),
  B('A&W', 'a w', 'burger', true, ['a and w', 'aw']),
  B('White Castle', 'white castle', 'burger', true),
  B("Freddy's", 'freddy', 'burger', true, ['freddys']),
  B('Red Robin', 'red robin', 'burger', true),
  B('Steak ’n Shake', 'steak n shake', 'burger', true, ['steak and shake']),
  B('Fatburger', 'fatburger', 'burger', true),
  B("Checkers / Rally's", 'checkers', 'burger', true, ['rallys']),
  B('Dairy Queen', 'dairy queen', 'burger', true, ['dq']),
  // Chicken
  B('Chick-fil-A', 'chick fil a', 'chicken', true, ['chickfila', 'chic fil a', 'chik fil a', 'cfa']),
  B('KFC', 'kfc', 'chicken', true, ['kentucky fried chicken']),
  B('Popeyes', 'popeyes', 'chicken', true, ['popeye']),
  B("Raising Cane's", 'raising cane', 'chicken', true, ['canes', 'raising canes']),
  B('Wingstop', 'wingstop', 'chicken', true, ['wing stop']),
  B('Buffalo Wild Wings', 'buffalo wild wings', 'chicken', true, ['bww', 'bdubs', 'b dubs']),
  B("Zaxby's", 'zaxby', 'chicken', true, ['zaxbys']),
  B("Church's Chicken", 'churchs', 'chicken', true, ['churchs chicken', 'church chicken']),
  B('El Pollo Loco', 'el pollo loco', 'chicken', true, ['pollo loco']),
  B("Dave's Hot Chicken", 'daves hot chicken', 'chicken', true, ['daves']),
  B('Bojangles', 'bojangles', 'chicken', true),
  B('Jollibee', 'jollibee', 'chicken', true),
  B('Slim Chickens', 'slim chickens', 'chicken', true),
  // Pizza
  B("Domino's", 'domino', 'pizza', true, ['dominos']),
  B('Pizza Hut', 'pizza hut', 'pizza', true),
  B('Little Caesars', 'little caesar', 'pizza', true, ['little caesars']),
  B("Papa John's", 'papa john', 'pizza', true, ['papa johns']),
  B("Papa Murphy's", 'papa murphy', 'pizza', false, ['papa murphys']),
  B("Marco's Pizza", 'marcos pizza', 'pizza', true, ['marcos']),
  B('Blaze Pizza', 'blaze pizza', 'pizza', true, ['blaze']),
  B('MOD Pizza', 'mod pizza', 'pizza', true, ['mod']),
  B('Round Table Pizza', 'round table', 'pizza', true),
  B("Jet's Pizza", 'jets pizza', 'pizza', true, ['jets']),
  B('Mountain Mike’s', 'mountain mike', 'pizza', true, ['mountain mikes']),
  B('Sbarro', 'sbarro', 'pizza', true),
  // Mexican
  B('Taco Bell', 'taco bell', 'mexican', true, ['tbell', 't bell']),
  B('Chipotle', 'chipotle', 'mexican', true),
  B('Del Taco', 'del taco', 'mexican', true),
  B('Qdoba', 'qdoba', 'mexican', true),
  B("Moe's Southwest Grill", 'moes', 'mexican', true),
  B('Taco John’s', 'taco john', 'mexican', true, ['taco johns']),
  B('Baja Fresh', 'baja fresh', 'mexican', true),
  B('Rubio’s', 'rubio', 'mexican', true, ['rubios']),
  B('Taco Cabana', 'taco cabana', 'mexican', true),
  B("Roberto's Taco Shop", 'robertos', 'mexican', false),
  B('Café Rio', 'cafe rio', 'mexican', true),
  // Sandwiches
  B('Subway', 'subway', 'sandwich', true),
  B("Jimmy John's", 'jimmy john', 'sandwich', true, ['jimmy johns', 'jj']),
  B("Jersey Mike's", 'jersey mike', 'sandwich', true, ['jersey mikes']),
  B('Firehouse Subs', 'firehouse', 'sandwich', true),
  B("Arby's", 'arby', 'sandwich', true, ['arbys']),
  B('Panera Bread', 'panera', 'sandwich', true),
  B('Port of Subs', 'port of subs', 'sandwich', true),
  B('Capriotti’s', 'capriotti', 'sandwich', true, ['capriottis']),
  B('Potbelly', 'potbelly', 'sandwich', true),
  B('Which Wich', 'which wich', 'sandwich', true),
  B("McAlister's Deli", 'mcalister', 'sandwich', true, ['mcalisters']),
  B('Schlotzsky’s', 'schlotzsky', 'sandwich', true, ['schlotzskys']),
  B('Quiznos', 'quiznos', 'sandwich', true),
  B('Einstein Bros. Bagels', 'einstein bros', 'sandwich', true, ['einstein']),
  // Asian
  B('Panda Express', 'panda express', 'asian', true, ['panda']),
  B('Pei Wei', 'pei wei', 'asian', true),
  B('Teriyaki Madness', 'teriyaki madness', 'asian', true),
  B('L&L Hawaiian Barbecue', 'l l hawaiian', 'asian', true, ['l and l', 'l l']),
  B('Noodles & Company', 'noodles company', 'asian', true, ['noodles and company']),
  B('Yoshinoya', 'yoshinoya', 'asian', true),
  B('Pick Up Stix', 'pick up stix', 'asian', true),
  // Hot dogs, seafood, barbecue, Mediterranean
  B('Wienerschnitzel', 'wienerschnitzel', 'hotdog', true),
  B("Nathan's Famous", 'nathans', 'hotdog', true),
  B("Long John Silver's", 'long john silver', 'seafood', true, ['long john silvers']),
  B("Captain D's", 'captain d', 'seafood', true, ['captain ds']),
  B("Dickey's Barbecue Pit", 'dickey', 'bbq', true, ['dickeys']),
  B('Famous Dave’s', 'famous dave', 'bbq', true, ['famous daves']),
  B('CAVA', 'cava', 'mediterranean', true),
  B('The Halal Guys', 'halal guys', 'mediterranean', true),
  // Breakfast and coffee
  B("Dunkin'", 'dunkin', 'breakfast', true, ['dunkin donuts', 'dunkins']),
  B('Krispy Kreme', 'krispy kreme', 'breakfast', true),
  B('IHOP', 'ihop', 'breakfast', true),
  B("Denny's", 'denny', 'breakfast', true, ['dennys']),
  B('Waffle House', 'waffle house', 'breakfast', false),
  B('Starbucks', 'starbucks', 'coffee', true, ['sbux']),
  B('Dutch Bros', 'dutch bros', 'coffee', false, ['dutch']),
  B('Tim Hortons', 'tim hortons', 'coffee', true, ['tims']),
  B("Peet's Coffee", 'peets', 'coffee', true),
  // Dessert
  B('Baskin-Robbins', 'baskin robbins', 'dessert', true, ['baskin', '31 flavors']),
  B('Cold Stone Creamery', 'cold stone', 'dessert', true, ['coldstone']),
  B('Crumbl', 'crumbl', 'dessert', true, ['crumbl cookies', 'crumble']),
  B('Insomnia Cookies', 'insomnia cookies', 'dessert', true, ['insomnia']),
  B('Menchie’s', 'menchie', 'dessert', true, ['menchies']),
  B('Yogurtland', 'yogurtland', 'dessert', true),
  // Healthy
  B('Sweetgreen', 'sweetgreen', 'healthy', true),
  B('Jamba', 'jamba', 'healthy', true, ['jamba juice']),
  B('Tropical Smoothie Cafe', 'tropical smoothie', 'healthy', true),
  B('Smoothie King', 'smoothie king', 'healthy', true),
  B('Freshii', 'freshii', 'healthy', true),
]

const WORLD_BY_TERM = new Map(WORLD_CUISINES.map((c) => [c.term, c]))

/** The cuisine entry for a word, if it is one the app knows by name. */
export const worldCuisine = (term: string): Cuisine | undefined => WORLD_BY_TERM.get(term)

/** Chip text for a cuisine word: the known label, or the word with capitals. */
export function cuisineLabel(term: string): string {
  return WORLD_BY_TERM.get(term)?.label ?? term.replace(/(^| )([a-z])/g, (_m, sp: string, ch: string) => sp + ch.toUpperCase())
}

export const categoryById = (id: string): Category =>
  CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1]
