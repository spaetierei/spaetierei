import { outlineSpool, stockCombinations } from './contrast';

// Permanent link codes. Reordering swatches must never change existing links.
// 255 introduces a custom RGB value. Never reassign a published code.
export const linkColors: string[] = [];
function catalog(rows: [number, string, string][]) {
  const names = new Map<string, string>();
  for (const [code, id, name] of rows) {
    linkColors[code] = id;
    names.set(id, name);
  }
  return names;
}

// Bambu Lab PLA filament HEX charts (links in README). Black and white
// share RGB values across finishes. Keep their finish outside the SVG color.
export const basic = catalog([
  [0, '000000', 'Black'],
  [1, '545454', 'Dark Gray'],
  [2, '5B6579', 'Blue Grey'],
  [3, '8E9089', 'Gray'],
  [4, 'D1D3D5', 'Light Gray'],
  [5, 'FFFFFF', 'Jade White'],
  [6, 'A6A9AA', 'Silver'],
  [7, '847D48', 'Bronze'],
  [8, '6F5034', 'Cocoa Brown'],
  [9, '9D432C', 'Brown'],
  [10, 'E4BD68', 'Gold'],
  [11, 'F7E6DE', 'Beige'],
  [12, '9D2235', 'Maroon Red'],
  [13, 'C12E1F', 'Red'],
  [14, 'FF6A13', 'Orange'],
  [15, 'FF9016', 'Pumpkin Orange'],
  [16, 'FEC600', 'Sunflower Yellow'],
  [17, 'F4EE2A', 'Yellow'],
  [18, 'BECF00', 'Bright Green'],
  [19, '00AE42', 'Bambu Green'],
  [20, '3F8E43', 'Mistletoe Green'],
  [21, '00B1B7', 'Turquoise'],
  [22, '0086D6', 'Cyan'],
  [23, '0056B8', 'Cobalt Blue'],
  [24, '0A2989', 'Blue'],
  [25, '482960', 'Indigo Purple'],
  [26, '5E43B7', 'Purple'],
  [27, 'EC008C', 'Magenta'],
  [28, 'F5547C', 'Hot Pink'],
  [29, 'F55A74', 'Pink'],
]);
export const matte = catalog([
  [30, '000000m', 'Charcoal'],
  [31, '757575', 'Nardo Gray'],
  [32, '9B9EA0', 'Ash Gray'],
  [33, 'CBC6B8', 'Bone White'],
  [34, 'FFFFFFm', 'Ivory White'],
  [35, '4D3324', 'Dark Chocolate'],
  [36, '7D6556', 'Dark Brown'],
  [37, 'AE835B', 'Caramel'],
  [38, 'D3B7A7', 'Latte Brown'],
  [39, 'E8DBB7', 'Desert Tan'],
  [40, 'B15533', 'Terracotta'],
  [41, 'BB3D43', 'Dark Red'],
  [42, 'DE4343', 'Scarlet Red'],
  [43, 'F99963', 'Mandarin Orange'],
  [44, 'F7D959', 'Lemon Yellow'],
  [45, 'C2E189', 'Apple Green'],
  [46, '61C680', 'Grass Green'],
  [47, '68724D', 'Dark Green'],
  [48, 'A3D8E1', 'Ice Blue'],
  [49, '56B7E6', 'Sky Blue'],
  [50, '0078BF', 'Marine Blue'],
  [51, '042F56', 'Dark Blue'],
  [52, 'AE96D4', 'Lilac Purple'],
  [53, 'E8AFCF', 'Sakura Pink'],
  [54, '950051', 'Plum'],
]);

export const hex = (id: string) => id.slice(0, 6);
export function colorName(id: string) {
  return basic.get(id) ?? matte.get(id) ?? '#' + id;
}
export function filamentName(id: string) {
  const line = basic.has(id) ? 'Basic' : matte.has(id) ? 'Matte' : 'Custom';
  return line + ' · ' + colorName(id);
}

// Outline (also backing), skin, motif, flower center.
export const palettes = [
  ['000000', 'FFFFFF', 'F55A74', 'FEC600'],
  ['4D3324', 'E8AFCF', 'BB3D43', 'F7D959'],
  ['042F56', 'AE96D4', 'FFFFFFm', 'F7D959'],
  ['482960', 'FEC600', 'C12E1F', 'FFFFFF'],
  ['000000', '00B1B7', 'FFFFFF', '000000'],
  ['000000m', 'F99963', '950051', 'FFFFFFm'],
  ['042F56', 'A3D8E1', 'DE4343', 'F7D959'],
  ['000000', 'F5547C', '482960', 'FEC600'],
  ['000000m', '61C680', 'FFFFFFm', 'F7D959'],
  ['000000', '0086D6', 'FFFFFF', 'FEC600'],
  ['4D3324', 'F7D959', '950051', 'FFFFFFm'],
  ['000000', 'F7E6DE', '0056B8', 'FF6A13'],
];

export function distinctSpools(ids: string[]) {
  const byColor = new Map<string, string>();
  for (const id of ids) {
    if (basic.has(id) || matte.has(id)) {
      byColor.set(hex(id), id);
    }
  }
  return [...byColor.values()];
}

export function combinations(spools: string[]) {
  const ink = outlineSpool(spools);
  return spools.length < 2 || ink === undefined ? palettes : stockCombinations(spools, ink);
}
