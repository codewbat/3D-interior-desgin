// ============================================================================
// ROOM TYPES
// The whole interface (cameras, facts, ideas, locks, controls) is drawn from
// this data. To add a room type, add an entry here; no other file changes.
//   floor items : [type, x, z, turn in degrees, colour?]
//   wall items  : [type, wall 'n' | 's' | 'e' | 'w', metres along the wall, colour?]
// x runs along the width, z along the length; north is -z, away from the viewer.
// ============================================================================
const ROOM_TYPES = {
  hall: {
    name: 'Banquet hall', note: 'Weddings, receptions, conferences', hint: 'Try “curtains ko green karo”',
    room: { width: 30, length: 40, height: 8, floorStyle: 'italian_white_marble', wallColor: 0xf0efe8, priceFloor: false },
    limits: { width: [18, 45], length: [26, 60], height: [5, 12] },
    budgetINR: 4000000, theme: 'evening', items: [],
    cameras: [['walkthrough', 'Aisle'], ['stage', 'Stage'], ['meeting', 'Table'], ['corner', 'Corner'], ['overview', 'From above'], ['top', 'Floor plan']],
    ideas: [['Emerald curtains', 'emerald curtains'], ['Ring chandeliers', 'change chandeliers to modern gold rings design'], ['Dark wood floor', 'change floor to dark polished walnut wood'], ['300 guests, ₹30 lakh', '300 guests, budget 30 lakh, fit to budget'], ['No flowers', 'flowers hata do']],
    locks: [['chairs', 'Chairs'], ['tables', 'Tables'], ['stage', 'Stage'], ['decor', 'Flowers'], ['lighting', 'Jhumer'], ['walkway', 'Aisle']]
  },
  office: {
    name: 'Office', note: 'Desks, meeting space, reception', hint: 'Try “4 desk add karo” or “10 log ka office”',
    room: { width: 9, length: 12, height: 3.4, floorStyle: 'hardwood_walnut', wallColor: 0xe9ebe8, priceFloor: true },
    limits: { width: [3, 30], length: [3, 40], height: [2.4, 6] },
    budgetINR: 1200000, theme: 'daylight',
    items: [
      ['workstation', -2.9, -3.4, 0], ['office_chair', -2.9, -4.2, 0], ['workstation', -1.45, -3.4, 0], ['office_chair', -1.45, -4.2, 0],
      ['workstation', -2.9, -1.2, 0], ['office_chair', -2.9, -2.0, 0], ['workstation', -1.45, -1.2, 0], ['office_chair', -1.45, -2.0, 0],
      ['workstation', -2.9, 1.0, 0], ['office_chair', -2.9, 0.2, 0], ['workstation', -1.45, 1.0, 0], ['office_chair', -1.45, 0.2, 0],
      ['conference_table', 2.3, -3.1, 90], ['office_chair', 1.15, -3.9, 90], ['office_chair', 1.15, -2.9, 90], ['office_chair', 1.15, -1.9, 90],
      ['office_chair', 3.45, -3.9, -90], ['office_chair', 3.45, -2.9, -90], ['office_chair', 3.45, -1.9, -90],
      ['partition', 2.6, -0.4, 0], ['reception', 1.6, 3.4, 0], ['office_chair', 1.6, 2.6, 0],
      ['sofa_2', -3.95, 3.6, 90, 0x2f4b5c], ['side_table', -3.95, 4.8, 0], ['plant_fig', -4.0, 5.5, 0], ['plant_monstera', 4.0, 5.4, 0],
      ['bookshelf', -4.3, -5.0, 90], ['file_cabinet', 4.1, 0.4, -90],
      ['whiteboard', 'n', 2.3], ['window', 'n', -1.9, 0xc9b79c], ['window', 'w', -1.6, 0xc9b79c], ['door', 's', 2.8, 0xc9a377], ['split_ac', 'w', 1.6],
      ['bar_light', -2.2, -2.3, 90], ['bar_light', -2.2, 0.8, 90], ['ring_light', 2.3, -2.9, 0], ['ring_light', 1.6, 3.3, 0]
    ],
    ideas: [['4 more desks', '4 desk add karo'], ['Add a sofa', 'sofa add karo'], ['Green walls', 'walls green'], ['Make it 40 × 30 ft', 'room 40x30 feet'], ['Fit to ₹8 lakh', 'budget 8 lakh, fit to budget']]
  },
  living: {
    name: 'Living room', note: 'Sofa, TV, dining corner', hint: 'Try “ek plant add karo” or “sofa blue karo”',
    room: { width: 5.6, length: 4.8, height: 2.9, floorStyle: 'hardwood_walnut', wallColor: 0xece5d8, priceFloor: true },
    limits: { width: [2.4, 14], length: [2.4, 14], height: [2.3, 5] },
    budgetINR: 350000, theme: 'daylight',
    items: [
      ['rug', 0, 0.1, 90], ['sofa_3', -2.2, 0.1, 90, 0x2f4b5c], ['armchair', -0.5, -1.75, 0, 0xc9b79c], ['armchair', 0.75, -1.75, 0, 0xc9b79c],
      ['coffee_table', -0.35, 0.1, 90], ['tv_unit', 2.5, 0.1, -90], ['side_table', -2.4, 1.42, 0], ['floor_lamp', -2.4, -1.5, 0],
      ['plant_fig', 2.35, -1.9, 0], ['plant_snake', -2.35, 2.05, 0], ['ceiling_fan', 0, 0, 0],
      ['window', 'n', 0.1, 0xeae4d8], ['wall_art', 'w', 0.1], ['door', 's', 1.6, 0x9a6b43], ['split_ac', 'n', -2.0]
    ],
    ideas: [['Blue sofa', 'sofa blue karo'], ['Add a bookshelf', 'bookshelf add karo'], ['Add a mandir', 'mandir add karo'], ['Remove the rug', 'rug hata do'], ['Fit to ₹2.5 lakh', 'budget 2.5 lakh, fit to budget']]
  },
  bedroom: {
    name: 'Bedroom', note: 'Bed, wardrobe, dressing table', hint: 'Try “wardrobe white karo”',
    room: { width: 4.6, length: 4.4, height: 2.9, floorStyle: 'hardwood_walnut', wallColor: 0xdfe3dc, priceFloor: true },
    limits: { width: [2.4, 12], length: [2.4, 12], height: [2.3, 5] },
    budgetINR: 300000, theme: 'daylight',
    items: [
      ['rug', 0, 0.35, 0], ['bed_double', 0, -1.0, 0, 0x8a9a86], ['nightstand', -1.25, -1.95, 0], ['nightstand', 1.25, -1.95, 0],
      ['wardrobe', -1.98, 0.15, 90, 0xc9a377], ['dresser', 2.05, 0.4, -90, 0xc9a377], ['pouf', 1.45, 0.4, 0], ['floor_lamp', 1.95, -1.9, 0],
      ['plant_monstera', 1.8, 1.65, 0], ['ceiling_fan', 0, 0.2, 0],
      ['wall_art', 'n', 0], ['window', 'e', -0.9, 0xeae4d8], ['door', 's', -1.5, 0x9a6b43], ['split_ac', 'n', 1.4]
    ],
    ideas: [['White wardrobe', 'wardrobe white karo'], ['Add a study table', 'study table add karo'], ['Make it 14 × 12 ft', 'room 14x12 feet'], ['Pink walls', 'walls pink'], ['Fit to ₹2.5 lakh', 'budget 2.5 lakh, fit to budget']]
  },
  cafe: {
    name: 'Cafe', note: 'Counter, tables, bar stools', hint: 'Try “2 round table add karo”',
    room: { width: 7, length: 9, height: 3.3, floorStyle: 'hardwood_walnut', wallColor: 0xd8cdbb, priceFloor: true },
    limits: { width: [3, 25], length: [3, 30], height: [2.4, 6] },
    budgetINR: 700000, theme: 'evening',
    items: [
      ['kitchen', -1.0, -4.15, 0, 0x7f8c79], ['fridge', 0.9, -4.1, 0], ['reception', -0.6, -2.3, 0, 0x9a6b43],
      ['cafe_table', -2.3, 0.2, 0], ['crossback_chair', -2.3, -0.55, 0], ['crossback_chair', -2.3, 0.95, 180],
      ['cafe_table', -2.3, 3.0, 0], ['crossback_chair', -2.3, 2.25, 0], ['crossback_chair', -2.3, 3.75, 180],
      ['cafe_table', 0.2, 0.9, 0], ['crossback_chair', -0.55, 0.9, 90], ['crossback_chair', 0.95, 0.9, -90],
      ['cafe_table', 0.2, 3.3, 0], ['crossback_chair', -0.55, 3.3, 90], ['crossback_chair', 0.95, 3.3, -90],
      ['sofa_2', 3.0, 1.2, -90, 0xb5583f], ['coffee_table', 1.95, 1.2, 90], ['plant_fig', 3.05, 3.15, 0], ['plant_monstera', -3.0, 1.6, 0],
      ['window', 'w', -1.6, 0xeae4d8], ['window', 'e', -1.4, 0xeae4d8], ['wall_shelf', 'n', -1.0], ['wall_art', 'e', 1.2], ['door', 's', 2.4, 0x5b3a26],
      ['ring_light', -2.3, 1.6, 0], ['ring_light', 0.2, 2.1, 0], ['bar_light', -0.6, -2.2, 0]
    ],
    ideas: [['2 more tables', '2 cafe table add karo'], ['Bar stools', '3 bar stool add karo'], ['White walls', 'walls white'], ['Fit to ₹5 lakh', 'budget 5 lakh, fit to budget']]
  },
  kitchen: {
    name: 'Kitchen', note: 'Counter, fridge, shelves', hint: 'Try “fridge black karo”',
    room: { width: 3.6, length: 3.2, height: 2.9, floorStyle: 'italian_white_marble', wallColor: 0xf4f3ef, priceFloor: true },
    limits: { width: [0.8, 12], length: [0.8, 12], height: [2.3, 5] },
    budgetINR: 250000, theme: 'daylight',
    items: [
      ['kitchen', -0.5, -1.28, 0, 0x7f8c79], ['fridge', 1.4, -1.25, 0], ['cafe_table', 1.1, 0.7, 0], ['dining_chair', 1.1, 0, 0, 0xc9b79c], ['dining_chair', 1.1, 1.3, 180, 0xc9b79c],
      ['wall_shelf', 'w', 0.3], ['window', 'e', -0.2, 0xeae4d8], ['door', 's', -1.1, 0x9a6b43]
    ],
    ideas: [['Black fridge', 'fridge black karo'], ['Add shelves', 'wall shelf add karo'], ['Green walls', 'walls green'], ['Fit to ₹1.8 lakh', 'budget 1.8 lakh, fit to budget']]
  },
  bath: {
    name: 'Bathroom', note: 'Toilet, basin, shower', hint: 'Try “mirror add karo”',
    room: { width: 1.8, length: 2.6, height: 2.7, floorStyle: 'italian_white_marble', wallColor: 0xbfd0d9, priceFloor: true },
    limits: { width: [0.8, 8], length: [0.8, 8], height: [2.1, 5] },
    budgetINR: 100000, theme: 'daylight',
    items: [['toilet', -0.5, -0.93, 0], ['basin', 0.62, 0.35, -90], ['shower', 0.42, -0.83, 0], ['mirror', 'e', 0.35], ['door', 's', -0.25, 0xf1efea]],
    ideas: [['Add a mirror', 'mirror add karo'], ['White walls', 'walls white'], ['Add a plant', 'plant add karo'], ['Fit to ₹75,000', 'budget 75000, fit to budget']]
  },
  custom: {
    name: 'Custom room', note: 'Start empty, set your own size', hint: 'Try “room 20x15 feet” or “sofa add karo”',
    room: { width: 5, length: 5, height: 3, floorStyle: 'hardwood_walnut', wallColor: 0xefece4, priceFloor: true },
    limits: { width: [0.8, 45], length: [0.8, 60], height: [2, 12] },
    budgetINR: 200000, theme: 'daylight',
    items: [['door', 's', 1.4, 0x9a6b43], ['window', 'n', 0, 0xeae4d8]],
    ideas: [['Make it 20 × 15 ft', 'room 20x15 feet'], ['Add a sofa', 'sofa add karo'], ['Add a bed', 'bed add karo'], ['Add a dining table', 'dining table add karo'], ['Add lights', '2 light add karo']]
  }
};

// Rooms other than the hall share these
const ROOM_CAMERAS = [['corner', 'Corner'], ['inside', 'Inside'], ['overview', 'From above'], ['top', 'Floor plan']];
const WALL_COLORS = [['White', 0xf4f3ef], ['Ivory', 0xece5d8], ['Sage', 0xb9c4ae], ['Sky', 0xbfd0d9], ['Blush', 0xe3c9c0], ['Clay', 0xc08a6b], ['Peacock', 0x2f5b63], ['Charcoal', 0x4a4d50]];
const FLOOR_CHOICES = [['italian_white_marble', 'White marble'], ['dark_marble', 'Black marble'], ['hardwood_walnut', 'Walnut wood'], ['heritage_floral_carpet', 'Floral carpet'], ['red_velvet_carpet', 'Red carpet'], ['standard_carpet', 'Grey carpet']];
