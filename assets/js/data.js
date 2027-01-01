// Everything people choose from: layouts, backgrounds, fonts, colors and example images.

export const LAYOUTS = [
  { id: 'headline', name: 'Headline', use: 'Most pages', fields: ['label', 'title', 'text'], room: true },
  { id: 'poster', name: 'Poster', use: 'One bold message', fields: ['label', 'title'] },
  { id: 'panel', name: 'Framed', use: 'Announcements', fields: ['label', 'title', 'text'] },
  { id: 'home', name: 'Logo first', use: 'Home page', fields: ['title', 'text'] },
  {
    id: 'side',
    name: 'Photo beside',
    use: 'Programs and services',
    fields: ['label', 'title', 'text'],
    photo: true,
  },
  {
    id: 'cover',
    name: 'Full photo',
    use: 'Stories and campaigns',
    fields: ['label', 'title', 'text'],
    photo: true,
  },
  {
    id: 'arch',
    name: 'Photo arch',
    use: 'People and places',
    fields: ['label', 'title', 'text'],
    photo: true,
  },
  { id: 'list', name: 'Checklist', use: 'Steps and tips', fields: ['label', 'title', 'points'], room: true },
  {
    id: 'number',
    name: 'Big number',
    use: 'Reports and data',
    fields: ['label', 'figure', 'title', 'text'],
    room: true,
  },
  {
    id: 'quote',
    name: 'Quote',
    use: 'Interviews',
    fields: ['title', 'name', 'role'],
    portrait: true,
    room: true,
  },
  {
    id: 'event',
    name: 'Event',
    use: 'Classes and meetings',
    fields: ['label', 'date', 'title', 'text'],
    room: true,
  },
  {
    id: 'article',
    name: 'Article',
    use: 'News and blog posts',
    fields: ['label', 'title', 'name', 'role'],
    portrait: true,
    room: true,
  },
];

// label, longest sensible length, and a hint where a field needs one
export const FIELDS = {
  label: { label: 'Small line above the title', max: 40 },
  figure: { label: 'Number', max: 12, hint: 'Keep it short, like 1 in 3 or 84%.' },
  title: { label: 'Title', max: 120, long: true },
  text: { label: 'Supporting line', max: 140, long: true },
  points: { label: 'List', max: 280, long: true, lines: true, hint: 'One item on each line, up to four.' },
  name: { label: 'Name', max: 60 },
  role: { label: 'Job title or date', max: 80 },
  date: { label: 'Date', type: 'date' },
};
// the same field can need a different name in another layout
export const FIELD_NAMES = {
  quote: { title: 'Quote', role: 'Who they are' },
  event: { text: 'Time and place' },
  home: { title: 'Organization or site name', text: 'What you do, in one line' },
  number: { title: 'What the number means' },
  article: { name: 'Author', role: 'Date or reading time' },
};

export const PATTERNS = [
  ['none', 'Plain'],
  ['edge', 'Color edge'],
  ['quilt', 'Quilt'],
  ['arcs', 'Arcs'],
  ['rays', 'Sunburst'],
  ['waves', 'Waves'],
  ['hills', 'Hills'],
  ['contours', 'Trail map'],
  ['petals', 'Petals'],
  ['bubbles', 'Bubbles'],
  ['confetti', 'Confetti'],
  ['dots', 'Dots'],
  ['scales', 'Scallops'],
  ['weave', 'Weave'],
  ['stripes', 'Stripes'],
  ['steps', 'Steps'],
  ['bars', 'Bars'],
];

export const SCHEMES = [
  ['main', 'Brand'],
  ['deep', 'Dark'],
  ['light', 'Light'],
  ['accent', 'Accent'],
  ['extra', 'Second accent'],
];

export const MARKS = [
  ['color', 'Color'],
  ['block', 'Block'],
  ['line', 'Underline'],
];

export const TONES = [
  ['natural', 'Natural'],
  ['mono', 'Black and white'],
  ['duo', 'Brand colors'],
];

// file name in assets/fonts, name people see, kind, weight of titles
export const FONTS = {
  public: ['Public Sans', 'Clear and neutral', 800],
  atkinson: ['Atkinson Hyperlegible Next', 'Made for low vision', 800],
  archivo: ['Archivo', 'Strong and compact', 800],
  nunito: ['Nunito Sans', 'Soft and friendly', 800],
  source: ['Source Serif 4', 'Classic serif', 700],
  unbounded: ['Unbounded', 'Wide, round and loud', 700],
  fraunces: ['Fraunces', 'Warm, old-style serif', 700],
  grotesk: ['Space Grotesk', 'Modern and technical', 700],
  lexend: ['Lexend', 'Designed for easy reading', 700],
  oswald: ['Oswald', 'Tall poster lettering', 700],
  bitter: ['Bitter', 'Sturdy slab serif', 700],
};

// name, background, text, accent, second accent.
// validate.mjs checks that the text and accent are readable on every background.
export const PALETTES = [
  ['Tomato', '#b3261a', '#ffffff', '#ffe08a', '#ff9d8a'],
  ['Evergreen', '#0c3a34', '#ffffff', '#f4e47c', '#3f9c83'],
  ['Cobalt', '#1d35c9', '#ffffff', '#ffd84d', '#8fb4ff'],
  ['Citrus', '#ffb81f', '#2a1a00', '#8a1c00', '#fff1c7'],
  ['Lagoon', '#00565f', '#ffffff', '#9cf0d6', '#ff8f6b'],
  ['Berry', '#7d1145', '#ffffff', '#ffc4d6', '#ff7a59'],
  ['Sky', '#cfe8fb', '#10283d', '#0f5090', '#ff9f7a'],
  ['Ink', '#16181d', '#ffffff', '#ff9466', '#5f7cff'],
  ['Navy', '#17305c', '#ffffff', '#ffb35c', '#6fa8d6'],
  ['Moss', '#4b5a1e', '#ffffff', '#f6ec9a', '#e9a23b'],
  ['Blush', '#ffd9d2', '#3a0f1c', '#a3173d', '#ff9d6e'],
  ['Mint', '#c5f2dc', '#0d3327', '#0b6148', '#ffb84d'],
  ['Brick', '#8c2f1b', '#ffffff', '#ffd9a8', '#e88b5a'],
  ['Grape', '#47206b', '#ffffff', '#ffd166', '#c48bea'],
  ['Sand', '#efe2c6', '#33261a', '#8f3a12', '#2f7f79'],
  ['Night', '#0b1d3a', '#ffffff', '#7ce0ff', '#ff6f91'],
];

export const BRAND = {
  name: 'Your organization',
  bg: '#b3261a',
  ink: '#ffffff',
  accent: '#ffe08a',
  extra: '#ff9d8a',
  font: 'public',
  logo: null,
  tile: false,
  showName: true,
};

export const DESIGN = {
  layout: 'headline',
  pattern: 'quilt',
  scheme: 'main',
  label: '',
  title: '',
  text: '',
  points: '',
  mark: '',
  markStyle: 'color',
  figure: '',
  name: '',
  role: '',
  date: '',
  blend: false,
  seed: 0,
  tone: 'natural',
  photo: null,
  x: 50,
  y: 50,
  zoom: 100,
  shade: 75,
  flip: false,
  // null means "follow the image" until someone types their own
  alt: null,
  pageTitle: null,
  pageText: null,
  url: '',
  imageUrl: null,
  type: 'website',
};

// The people, places and numbers here are invented.
export const EXAMPLES = [
  [
    'Program page',
    {
      layout: 'headline',
      pattern: 'quilt',
      scheme: 'main',
      label: 'Free and confidential',
      title: 'Help to quit smoking, on your schedule',
      text: 'Talk with a coach by phone, text or in person.',
      mark: 'on your schedule',
    },
  ],
  [
    'Announcement',
    {
      layout: 'panel',
      pattern: 'confetti',
      scheme: 'light',
      label: 'Opening day',
      title: 'The new clinic is open',
      text: 'Walk in Monday to Saturday',
      mark: 'open',
      markStyle: 'block',
    },
  ],
  [
    'Campaign',
    {
      layout: 'poster',
      pattern: 'none',
      scheme: 'extra',
      label: 'Heart month',
      title: 'Walk more. Worry less.',
      mark: 'Walk more.',
      markStyle: 'line',
    },
  ],
  [
    'Event',
    {
      layout: 'event',
      pattern: 'arcs',
      scheme: 'accent',
      label: 'Free class',
      title: 'Food safety for home bakers',
      text: '6:00 pm, Riverside Library, Room 2',
      date: '2027-03-18',
    },
  ],
  [
    'Report',
    {
      layout: 'number',
      pattern: 'hills',
      scheme: 'deep',
      label: 'Community health report',
      figure: '1 in 4',
      title: 'adults in Lakeview County skipped care because of cost',
      text: '',
    },
  ],
  [
    'Checklist',
    {
      layout: 'list',
      pattern: 'petals',
      scheme: 'main',
      blend: true,
      label: 'Before the heat wave',
      title: 'Three ways to stay cool',
      points: 'Find a cooling center near you\nDrink water before you feel thirsty\nCheck on a neighbor',
    },
  ],
  [
    'Story',
    {
      layout: 'cover',
      pattern: 'none',
      scheme: 'deep',
      label: 'Parks and trails',
      title: 'Eight new miles to walk, roll and ride',
      text: 'The Ridge Trail opens this spring.',
    },
  ],
  [
    'Place',
    {
      layout: 'arch',
      pattern: 'none',
      scheme: 'light',
      label: 'Get outside',
      title: 'Your guide to easy trails',
      text: 'Maps, parking and accessible routes.',
      mark: 'easy trails',
    },
  ],
  [
    'Interview',
    {
      layout: 'quote',
      pattern: 'rays',
      scheme: 'main',
      title: 'The best outreach plan is a folding table and time to listen.',
      name: 'Dana Reyes',
      role: 'Community health worker',
      mark: 'time to listen',
    },
  ],
  [
    'News post',
    {
      layout: 'article',
      pattern: 'contours',
      scheme: 'light',
      label: 'News',
      title: 'What our new water testing lab means for well owners',
      name: 'Sam Okafor',
      role: 'January 2027',
    },
  ],
  [
    'Service',
    {
      layout: 'side',
      pattern: 'none',
      scheme: 'main',
      label: 'Home visits',
      title: 'A nurse who comes to you',
      text: 'For new parents, at no cost.',
      tone: 'duo',
    },
  ],
  [
    'Home page',
    {
      layout: 'home',
      pattern: 'scales',
      scheme: 'main',
      title: 'Lakeview County Health',
      text: 'Healthy people in healthy places',
    },
  ],
];

// Columns for making many images at once, in the order of the sample file.
export const COLUMNS = [
  'title',
  'mark',
  'label',
  'text',
  'points',
  'figure',
  'name',
  'role',
  'date',
  'url',
  'file',
  'alt',
];
