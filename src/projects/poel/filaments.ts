// Bambu Lab PLA filament HEX charts (links in README). Black and white
// share RGB values across finishes. Keep their finish outside the SVG color.
export const basic = new Map([
  ['000000', 'Black'],
  ['545454', 'Dark Gray'],
  ['5B6579', 'Blue Grey'],
  ['8E9089', 'Gray'],
  ['D1D3D5', 'Light Gray'],
  ['FFFFFF', 'Jade White'],
  ['A6A9AA', 'Silver'],
  ['847D48', 'Bronze'],
  ['6F5034', 'Cocoa Brown'],
  ['9D432C', 'Brown'],
  ['E4BD68', 'Gold'],
  ['F7E6DE', 'Beige'],
  ['9D2235', 'Maroon Red'],
  ['C12E1F', 'Red'],
  ['FF6A13', 'Orange'],
  ['FF9016', 'Pumpkin Orange'],
  ['FEC600', 'Sunflower Yellow'],
  ['F4EE2A', 'Yellow'],
  ['BECF00', 'Bright Green'],
  ['00AE42', 'Bambu Green'],
  ['3F8E43', 'Mistletoe Green'],
  ['00B1B7', 'Turquoise'],
  ['0086D6', 'Cyan'],
  ['0056B8', 'Cobalt Blue'],
  ['0A2989', 'Blue'],
  ['482960', 'Indigo Purple'],
  ['5E43B7', 'Purple'],
  ['EC008C', 'Magenta'],
  ['F5547C', 'Hot Pink'],
  ['F55A74', 'Pink'],
]);
export const matte = new Map([
  ['000000m', 'Charcoal'],
  ['757575', 'Nardo Gray'],
  ['9B9EA0', 'Ash Gray'],
  ['CBC6B8', 'Bone White'],
  ['FFFFFFm', 'Ivory White'],
  ['4D3324', 'Dark Chocolate'],
  ['7D6556', 'Dark Brown'],
  ['AE835B', 'Caramel'],
  ['D3B7A7', 'Latte Brown'],
  ['E8DBB7', 'Desert Tan'],
  ['B15533', 'Terracotta'],
  ['BB3D43', 'Dark Red'],
  ['DE4343', 'Scarlet Red'],
  ['F99963', 'Mandarin Orange'],
  ['F7D959', 'Lemon Yellow'],
  ['C2E189', 'Apple Green'],
  ['61C680', 'Grass Green'],
  ['68724D', 'Dark Green'],
  ['A3D8E1', 'Ice Blue'],
  ['56B7E6', 'Sky Blue'],
  ['0078BF', 'Marine Blue'],
  ['042F56', 'Dark Blue'],
  ['AE96D4', 'Lilac Purple'],
  ['E8AFCF', 'Sakura Pink'],
  ['950051', 'Plum'],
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

function distance(a: string, b: string) {
  return [0, 2, 4].reduce(
    (sum, i) =>
      sum + (Number.parseInt(a.slice(i, i + 2), 16) - Number.parseInt(b.slice(i, i + 2), 16)) ** 2,
    0,
  );
}

// Pick the outline and motif for contrast with the skin, then the center
// for contrast with the petals. With fewer spools reuse non-adjacent colors.
export function combinations(spools: string[]) {
  if (spools.length < 2) {
    return palettes;
  }
  return spools.map((skin) => {
    const others = spools
      .filter((id) => id !== skin)
      .toSorted((a, b) => distance(b, skin) - distance(a, skin));
    const [ink, pattern = ink, ...rest] = others;
    const center =
      rest.toSorted((a, b) => distance(b, pattern) - distance(a, pattern))[0] ??
      (pattern === ink ? skin : ink);
    return [ink, skin, pattern, center];
  });
}
