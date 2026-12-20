// Keep single-millimeter steps for keychains and leave room for large prints.
export const widths = [
  ...Array.from({ length: 91 }, (_, i) => 10 + i),
  ...Array.from({ length: 40 }, (_, i) => 110 + 10 * i),
  ...Array.from({ length: 30 }, (_, i) => 550 + 50 * i),
];

export const widthMarks = [
  { name: 'Coin', mm: 25 },
  { name: 'Egg', mm: 55 },
  { name: 'Palm', mm: 85 },
  { name: 'Plate', mm: 250 },
  { name: 'Door', mm: 900 },
];
