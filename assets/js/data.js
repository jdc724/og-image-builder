// Everything people choose from: layouts, backgrounds, fonts, colors and example images.

export const LAYOUTS = [
  { id: 'headline', name: 'Headline', use: 'Most pages', fields: ['label', 'title', 'text'], room: true },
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
  ['quilt', 'Quilt'],
  ['arcs', 'Arcs'],
  ['bars', 'Bars'],
  ['dots', 'Dots'],
  ['waves', 'Waves'],
  ['edge', 'Color edge'],
];

export const SCHEMES = [
  ['main', 'Brand color'],
  ['light', 'Light'],
  ['accent', 'Accent color'],
];

// file name in assets/fonts, name people see, kind, weight of titles
export const FONTS = {
  public: ['Public Sans', 'Clear and neutral', 800],
  atkinson: ['Atkinson Hyperlegible Next', 'Made for low vision', 800],
  archivo: ['Archivo', 'Strong and compact', 800],
  nunito: ['Nunito Sans', 'Soft and friendly', 800],
  source: ['Source Serif 4', 'Classic serif', 700],
  bitter: ['Bitter', 'Sturdy slab serif', 700],
};

// name, background, text, accent. validate.mjs checks that text is readable on every background.
export const PALETTES = [
  ['Evergreen', '#0c3a34', '#ffffff', '#f4e47c'],
  ['Navy', '#17305c', '#ffffff', '#ffb35c'],
  ['Brick', '#8c2f1b', '#ffffff', '#ffd9a8'],
  ['Ocean', '#07566b', '#ffffff', '#a8f0d8'],
  ['Ink', '#16181d', '#ffffff', '#ff8a5c'],
  ['Plum', '#54234f', '#ffffff', '#ffc2d4'],
  ['Sky', '#d6ecfa', '#10283d', '#0f5c94'],
  ['Marigold', '#ffc845', '#26200d', '#7a2e0e'],
];

export const BRAND = {
  name: 'Your organization',
  bg: '#0c3a34',
  ink: '#ffffff',
  accent: '#f4e47c',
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
  figure: '',
  name: '',
  role: '',
  date: '',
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
      pattern: 'bars',
      scheme: 'light',
      label: 'Community health report',
      figure: '1 in 4',
      title: 'adults in Lakeview County skipped care because of cost',
      text: '',
    },
  ],
  [
    'Story',
    {
      layout: 'cover',
      pattern: 'none',
      scheme: 'main',
      label: 'Parks and trails',
      title: 'Eight new miles to walk, roll and ride',
      text: 'The Ridge Trail opens this spring.',
    },
  ],
  [
    'Interview',
    {
      layout: 'quote',
      pattern: 'dots',
      scheme: 'main',
      title: 'The best outreach plan is a folding table and time to listen.',
      name: 'Dana Reyes',
      role: 'Community health worker',
    },
  ],
  [
    'News post',
    {
      layout: 'article',
      pattern: 'waves',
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
    },
  ],
  [
    'Home page',
    {
      layout: 'home',
      pattern: 'quilt',
      scheme: 'main',
      title: 'Lakeview County Health',
      text: 'Healthy people in healthy places',
    },
  ],
];

// Columns for making many images at once, in the order of the sample file.
export const COLUMNS = ['title', 'label', 'text', 'figure', 'name', 'role', 'date', 'url', 'file', 'alt'];
