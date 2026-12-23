/**
 * ─────────────────────────────────────────────────────────────
 * Aai Prints — Navigation Configuration & Active State Resolver
 * ─────────────────────────────────────────────────────────────
 * Provides:
 *  - navLinks: Top-level menu hierarchy and children
 *  - CATEGORY_TO_PARENT_NAV: Deterministic 1-to-1 canonical category
 *    to parent navigation mapping (strictly zero overlap)
 *  - getActiveNavLabel: Evaluates strictly at most one active label
 * ─────────────────────────────────────────────────────────────
 */

export const CATEGORY_TO_PARENT_NAV = {
  // Car Decor
  'car decor': 'CAR DECOR',
  'car décor': 'CAR DECOR',
  'dashboard idols': 'CAR DECOR',
  'car hangings': 'CAR DECOR',
  'combo sets': 'CAR DECOR',

  // Devotional
  'devotional': 'DEVOTIONAL',
  'devotional decor': 'DEVOTIONAL',
  'devotional décor': 'DEVOTIONAL',
  'wall hangings': 'DEVOTIONAL',
  'backlit led frames': 'DEVOTIONAL',
  'idols & tabletop': 'DEVOTIONAL',
  'idols and tabletop': 'DEVOTIONAL',
  'yantra & chakra': 'DEVOTIONAL',
  'yantra and chakra': 'DEVOTIONAL',

  // Wall Decor
  'wall decor': 'WALL DECOR',
  'wall décor': 'WALL DECOR',
  'wall clocks': 'WALL DECOR',
  'framed art': 'WALL DECOR',
  'framed wall art': 'WALL DECOR',
  'mdf board': 'WALL DECOR',

  // Festive
  'festive': 'FESTIVE',
  'ganesh chaturthi': 'FESTIVE',
  'jhanki sets': 'FESTIVE',
  'diwali': 'FESTIVE',

  // Gifts
  'gifts': 'GIFTS',
  'desk standees': 'GIFTS',
  'gift combos': 'GIFTS',
  'return gifts': 'GIFTS',

  // Customization
  'personalized': 'CUSTOMIZATION',
  'customization': 'CUSTOMIZATION',
  'custom': 'CUSTOMIZATION',
  'mugs': 'CUSTOMIZATION',
  'tshirt': 'CUSTOMIZATION',
  'frames': 'CUSTOMIZATION',
  'wall hanging': 'CUSTOMIZATION',
  'bottle': 'CUSTOMIZATION',
  'fridge magnet': 'CUSTOMIZATION',
  'acrylic wedding favor tags': 'CUSTOMIZATION',
};

export const CUSTOMIZABLE_CATEGORIES = [
  'Mugs',
  'Tshirt',
  'Frames',
  'Wall hanging',
  'Bottle',
  'Fridge Magnet',
  'Acrylic Wedding Favor Tags',
];

/**
 * Computes the single canonical active top-level nav link.
 * Guarantees strictly at most 1 item has active status.
 */
export const getActiveNavLabel = (currentPage, selectedCategory) => {
  if (currentPage === 'home') {
    return 'HOME';
  }
  if (currentPage === 'custom-product') {
    return 'CUSTOMIZATION';
  }
  if (currentPage === 'shop') {
    if (!selectedCategory || selectedCategory === 'All') {
      return 'SHOP';
    }
    const normalized = String(selectedCategory).trim().toLowerCase();
    return CATEGORY_TO_PARENT_NAV[normalized] || 'SHOP';
  }
  // Dedicated PDP, Cart, or Wishlist views do not underline category tabs
  return '';
};

export const navLinks = [
  { label: 'HOME', href: '/', page: 'home', category: 'All', hasDropdown: false },
  { label: 'SHOP', href: '/shop', page: 'shop', category: 'All', hasDropdown: false },
  {
    label: 'CUSTOMIZATION',
    href: '/shop?category=Personalized',
    page: 'shop',
    category: 'Personalized',
    hasDropdown: true,
    children: [
      { label: 'Mugs', href: '/shop?category=Mugs', category: 'Mugs' },
      { label: 'Tshirt', href: '/shop?category=Tshirt', category: 'Tshirt' },
      { label: 'Frames', href: '/shop?category=Frames', category: 'Frames' },
      { label: 'Wall hanging', href: '/shop?category=Wall%20hanging', category: 'Wall hanging' },
      { label: 'Bottle', href: '/shop?category=Bottle', category: 'Bottle' },
      { label: 'Fridge Magnet', href: '/shop?category=Fridge%20Magnet', category: 'Fridge Magnet' },
      { label: 'Acrylic Wedding Favor Tags', href: '/shop?category=Acrylic%20Wedding%20Favor%20Tags', category: 'Acrylic Wedding Favor Tags' },
    ]
  },
  {
    label: 'DEVOTIONAL',
    href: '/shop?category=Devotional',
    page: 'shop',
    category: 'Devotional',
    hasDropdown: true,
    children: [
      { label: 'Wall Hangings', href: '/shop?category=Wall%20Hangings', category: 'Wall Hangings' },
      { label: 'Backlit LED Frames', href: '/shop?category=Backlit%20LED%20Frames', category: 'Backlit LED Frames' },
      { label: 'Idols & Tabletop', href: '/shop?category=Idols%20%26%20Tabletop', category: 'Idols & Tabletop' },
      { label: 'Yantra & Chakra', href: '/shop?category=Yantra%20%26%20Chakra', category: 'Yantra & Chakra' },
    ]
  },
  {
    label: 'CAR DECOR',
    href: '/shop?category=Car%20Decor',
    page: 'shop',
    category: 'Car Decor',
    hasDropdown: true,
    children: [
      { label: 'Dashboard Idols', href: '/shop?category=Dashboard%20Idols', category: 'Dashboard Idols' },
      { label: 'Car Hangings', href: '/shop?category=Car%20Hangings', category: 'Car Hangings' },
      { label: 'Combo Sets', href: '/shop?category=Combo%20Sets', category: 'Combo Sets' },
    ]
  },
  {
    label: 'WALL DECOR',
    href: '/shop?category=Wall%20Decor',
    page: 'shop',
    category: 'Wall Decor',
    hasDropdown: true,
    children: [
      { label: 'Wall Clocks', href: '/shop?category=Wall%20Clocks', category: 'Wall Clocks' },
      { label: 'Framed Art', href: '/shop?category=Framed%20Art', category: 'Framed Art' },
      { label: 'MDF Board', href: '/shop?category=MDF%20Board', category: 'MDF Board' },
    ]
  },
  {
    label: 'FESTIVE',
    href: '/shop?category=Festive',
    page: 'shop',
    category: 'Festive',
    hasDropdown: true,
    children: [
      { label: 'Ganesh Chaturthi', href: '/shop?category=Ganesh%20Chaturthi', category: 'Ganesh Chaturthi' },
      { label: 'Jhanki Sets', href: '/shop?category=Jhanki%20Sets', category: 'Jhanki Sets' },
      { label: 'Diwali', href: '/shop?category=Diwali', category: 'Diwali' },
    ]
  },
  {
    label: 'GIFTS',
    href: '/shop?category=Gifts',
    page: 'shop',
    category: 'Gifts',
    hasDropdown: true,
    children: [
      { label: 'Desk Standees', href: '/shop?category=Desk%20Standees', category: 'Desk Standees' },
      { label: 'Gift Combos', href: '/shop?category=Gift%20Combos', category: 'Gift Combos' },
      { label: 'Return Gifts', href: '/shop?category=Return%20Gifts', category: 'Return Gifts' },
    ]
  },
];

