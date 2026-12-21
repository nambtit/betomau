// Ready-made coloring books shown on the home page. Each lists page ids ("<category>/<slug>") in print
// order; the catalog build fails when an id has no page, so the list cannot silently go stale. An entry
// with a `category` instead of `pages` takes every page of that category in catalog order.

/** A themed booklet: either an explicit list of page ids or every page of one category. */
type BookletDefinition = { id: string; vi: string; en: string } & (
  | { pages: string[]; category?: never }
  | { category: string; pages?: never }
);

export const BOOKLETS: BookletDefinition[] = [
  {
    id: 'tet', vi: 'Tết Nguyên Đán', en: 'Lunar New Year (Tết)',
    pages: ['holidays/li-xi', 'holidays/hoa-mai', 'holidays/hoa-dao', 'food/banh-chung', 'holidays/lion-dance',
      'fruits/watermelon', 'fruits/watermelon-slice', 'fruits/mango', 'fruits/banana-bunch', 'holidays/gift',
      'clothes/ao-dai', 'clothes/non-la', 'holidays/mam-ngu-qua', 'holidays/cau-doi', 'holidays/cay-neu',
      'holidays/phao-hoa', 'holidays/chau-mai', 'holidays/den-long-tron', 'food/banh-tet', 'food/xoi', 'fruits/buoi'],
  },
  {
    id: 'trung-thu', vi: 'Tết Trung Thu', en: 'Mid-Autumn Festival',
    pages: ['holidays/den-ong-sao', 'holidays/den-ca-chep', 'food/mooncake', 'space/moon-and-stars',
      'nature/crescent-moon', 'holidays/lion-dance', 'music/drum', 'bugs/firefly', 'fruits/star-fruit',
      'fruits/longan', 'holidays/den-keo-quan', 'holidays/mat-na-trung-thu', 'holidays/trong-lan',
      'holidays/den-long-tron', 'family/star-lantern-child', 'family/cuoi-banyan-tree'],
  },
  {
    id: 'christmas', vi: 'Giáng sinh', en: 'Christmas',
    pages: ['holidays/christmas-tree', 'holidays/santa-claus', 'holidays/reindeer', 'holidays/christmas-stocking',
      'holidays/candy-cane', 'holidays/christmas-bell', 'holidays/gift', 'nature/snowman', 'nature/snowflake',
      'nature/pine-tree'],
  },
  {
    id: 'first-words', vi: 'Những từ đầu tiên (2 tuổi)', en: 'First words (age 2)',
    pages: ['pets/kitten', 'pets/puppy', 'farm-animals/cow', 'farm-animals/duck', 'fruits/apple', 'fruits/banana',
      'vehicles/car', 'vehicles/bus', 'toys/ball', 'toys/teddy-bear', 'home/house', 'nature/sun', 'nature/tree',
      'clothes/t-shirt', 'food/ice-cream-cone'],
  },
  {
    id: 'farm', vi: 'Nông trại vui vẻ', en: 'Happy farm',
    pages: ['farm-animals/barn', 'farm-animals/cow', 'farm-animals/pig', 'farm-animals/hen', 'farm-animals/rooster',
      'farm-animals/chick', 'farm-animals/duck', 'farm-animals/sheep', 'farm-animals/goat', 'farm-animals/horse',
      'farm-animals/water-buffalo', 'vehicles/tractor'],
  },
  {
    id: 'sea', vi: 'Dưới đáy biển', en: 'Under the sea',
    pages: ['sea-life/fish', 'sea-life/whale', 'sea-life/octopus', 'sea-life/crab', 'sea-life/starfish',
      'sea-life/jellyfish', 'sea-life/seahorse', 'sea-life/sea-turtle', 'sea-life/dolphin', 'sea-life/clownfish'],
  },
  {
    id: 'vehicles', vi: 'Xe cộ quanh em', en: 'Things that go',
    pages: ['vehicles/car', 'vehicles/motorbike', 'vehicles/bus', 'vehicles/fire-truck', 'vehicles/ambulance',
      'vehicles/police-car', 'vehicles/excavator', 'vehicles/train-engine', 'vehicles/airplane', 'vehicles/sailboat',
      'vehicles/cyclo', 'vehicles/helicopter'],
  },
  {
    id: 'vn-fruits', vi: 'Trái cây Việt Nam', en: 'Vietnamese fruits',
    pages: ['fruits/dragon-fruit', 'fruits/rambutan', 'fruits/mangosteen', 'fruits/lychee', 'fruits/longan',
      'fruits/durian', 'fruits/jackfruit', 'fruits/star-fruit', 'fruits/custard-apple', 'fruits/papaya', 'fruits/mango',
      'fruits/coconut'],
  },
  {
    id: 'zodiac', vi: '12 con giáp', en: 'The 12 zodiac animals',
    pages: ['zodiac/zodiac-rat', 'zodiac/zodiac-buffalo', 'zodiac/zodiac-tiger', 'zodiac/zodiac-cat', 'zodiac/zodiac-dragon',
      'zodiac/zodiac-snake', 'zodiac/zodiac-horse', 'zodiac/zodiac-goat', 'zodiac/zodiac-monkey',
      'zodiac/zodiac-rooster', 'zodiac/zodiac-dog', 'zodiac/zodiac-pig'],
  },
  { id: 'vietnam', vi: 'Quê hương em', en: 'My homeland Vietnam', category: 'vietnam' },
  { id: 'family', vi: 'Gia đình yêu thương', en: 'My family', category: 'family' },
  { id: 'jobs', vi: 'Bé yêu nghề nghiệp', en: 'Jobs people do', category: 'jobs' },
  { id: 'school', vi: 'Bé đến trường', en: 'Off to school', category: 'school' },
  { id: 'abc-vi', vi: 'Bảng chữ cái tiếng Việt', en: 'Vietnamese alphabet', category: 'letters-vi' },
  { id: 'abc-en', vi: 'Bảng chữ cái tiếng Anh', en: 'English alphabet', category: 'letters-en' },
  { id: 'numbers', vi: 'Bé học đếm 0-10', en: 'Counting 0-10', category: 'numbers' },
  { id: 'shapes', vi: 'Hình khối vui nhộn', en: 'Fun shapes', category: 'shapes' },
  { id: 'tracing-lines', vi: 'Bé tập tô nét', en: 'Pencil control', category: 'tracing-lines' },
  { id: 'tracing-numbers', vi: 'Bé tập tô số', en: 'Trace the numbers', category: 'tracing-numbers' },
  { id: 'tracing-abc-vi', vi: 'Bé tập tô chữ cái tiếng Việt', en: 'Trace the Vietnamese ABC', category: 'tracing-letters-vi' },
  { id: 'tracing-abc-en', vi: 'Bé tập tô chữ cái tiếng Anh', en: 'Trace the English ABC', category: 'tracing-letters-en' },
  { id: 'handwriting-vi', vi: 'Bé tập viết chữ thường', en: 'Vietnamese handwriting', category: 'tracing-handwriting-vi' },
];
