// Golden Hour Fishing — data: fish species, fishing spots, shop upgrades.
// Every name, price and colour here is original to this game.

export const VIEW = { w: 1280, h: 800, waterY: 470 };

export const RARITY = [
  { name: 'Common', stars: 1, color: '#b8c7d9' },
  { name: 'Uncommon', stars: 2, color: '#7fe0a8' },
  { name: 'Rare', stars: 3, color: '#6fc3ff' },
  { name: 'Epic', stars: 4, color: '#c99aff' },
  { name: 'Legendary', stars: 5, color: '#ffd166' },
];

// weight: [minKg, maxKg]; value: coins per kg; fight: 0..1 reeling difficulty;
// depth: preferred bobber distance band 0 (near) .. 1 (far); spots: spot indexes.
export const SPECIES = [
  { id: 'minnow', name: 'Sun Minnow', rarity: 0, weight: [0.05, 0.3], value: 14, fight: 0.08, depth: 0.15, spots: [0, 1, 2],
    body: '#f2c14e', belly: '#ffe9b0', fin: '#e08a2e', pattern: 'stripe' },
  { id: 'perch', name: 'Reed Perch', rarity: 0, weight: [0.2, 0.9], value: 18, fight: 0.18, depth: 0.3, spots: [0, 1],
    body: '#7fae5a', belly: '#e6f0c8', fin: '#4c7a3a', pattern: 'bars' },
  { id: 'carp', name: 'Honey Carp', rarity: 1, weight: [0.8, 3.2], value: 22, fight: 0.34, depth: 0.45, spots: [0, 1],
    body: '#e09a3c', belly: '#ffe3ae', fin: '#b96a1e', pattern: 'scales' },
  { id: 'trout', name: 'Mist Trout', rarity: 1, weight: [0.4, 1.8], value: 34, fight: 0.42, depth: 0.55, spots: [1],
    body: '#8fb8c9', belly: '#f4e3e8', fin: '#5d8aa0', pattern: 'spots' },
  { id: 'bass', name: 'Harbour Bass', rarity: 2, weight: [0.9, 4.0], value: 40, fight: 0.52, depth: 0.6, spots: [0, 2],
    body: '#5d8f7b', belly: '#dcefe2', fin: '#38614e', pattern: 'stripe' },
  { id: 'koi', name: 'Lantern Koi', rarity: 2, weight: [0.6, 2.4], value: 85, fight: 0.38, depth: 0.4, spots: [1],
    body: '#f6f0e6', belly: '#ffffff', fin: '#e4572e', pattern: 'patches' },
  { id: 'snapper', name: 'Coral Snapper', rarity: 2, weight: [0.7, 3.0], value: 62, fight: 0.5, depth: 0.65, spots: [2],
    body: '#e4572e', belly: '#ffd9c4', fin: '#b23a1a', pattern: 'scales' },
  { id: 'catfish', name: 'Mudwhisker Catfish', rarity: 3, weight: [2.5, 9.0], value: 55, fight: 0.72, depth: 0.75, spots: [0, 1],
    body: '#5a5f7a', belly: '#c9cde0', fin: '#3c405a', pattern: 'plain', whiskers: true },
  { id: 'marlin', name: 'Dawn Marlin', rarity: 3, weight: [4.0, 14.0], value: 95, fight: 0.82, depth: 0.9, spots: [2],
    body: '#3a6ea8', belly: '#dceeff', fin: '#274e78', pattern: 'stripe', bill: true },
  { id: 'goldfish', name: 'Golden Hourfish', rarity: 4, weight: [0.3, 1.2], value: 420, fight: 0.62, depth: 0.7, spots: [0, 1, 2],
    body: '#ffc93c', belly: '#fff3c4', fin: '#f08c1e', pattern: 'glow' },
  { id: 'moonfish', name: 'Moonlit Opah', rarity: 4, weight: [3.0, 8.0], value: 260, fight: 0.78, depth: 0.85, spots: [2],
    body: '#7a6fc9', belly: '#e6e0ff', fin: '#52479e', pattern: 'spots' },
];

export const SPOTS = [
  { id: 'pier', name: 'Dawn Pier', unlock: 0,
    sky: ['#2e4a7a', '#e88ca0', '#ffd9a0'], water: ['#2a6f8e', '#173f57'], hill: '#3d5a73', sun: '#ffd166' },
  { id: 'lake', name: 'Misty Lake', unlock: 120,
    sky: ['#5a7a8c', '#b8d4d9', '#f2ecd8'], water: ['#4a8a96', '#26525e'], hill: '#4a6b5e', sun: '#fff3d6' },
  { id: 'cove', name: 'Coral Cove', unlock: 350,
    sky: ['#274b8f', '#5fb8d9', '#ffe3b3'], water: ['#1e9eaa', '#0f5e73'], hill: '#2e6b6b', sun: '#ffe29a' },
];

export const UPGRADES = [
  { id: 'rod', name: 'Carbon Rod', icon: 'rod', max: 4, base: 60,
    blurb: 'Cast farther, reel faster', effect: (lv) => `Cast +${lv * 12}% · Reel +${lv * 10}%` },
  { id: 'bait', name: 'Glow Bait', icon: 'bait', max: 4, base: 50,
    blurb: 'Rarer fish notice you sooner', effect: (lv) => `Rarity luck +${lv * 9}% · Bites faster` },
  { id: 'line', name: 'Silk Line', icon: 'line', max: 4, base: 55,
    blurb: 'A wider safe tension zone', effect: (lv) => `Safe zone +${lv * 8}%` },
  { id: 'coffee', name: 'Thermos Coffee', icon: 'coffee', max: 99, base: 25,
    blurb: 'Stay out one more hour today', effect: () => '+1 hour of daylight' },
];

export function upgradeCost(item, level) {
  return Math.round(item.base * Math.pow(1.75, level));
}

export const WEATHERS = [
  { id: 'clear', name: 'Clear skies', bite: 1.0, luck: 0 },
  { id: 'breeze', name: 'Soft breeze', bite: 1.15, luck: 0.02 },
  { id: 'rain', name: 'Warm rain', bite: 1.35, luck: 0.06 },
  { id: 'golden', name: 'Golden hour', bite: 1.2, luck: 0.1 },
];
