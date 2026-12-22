// Polar OKLab (OKLCH). Compare adjacent printable regions, including a repeated
// outline color on two-spool designs. These are visual heuristics for PLA.
function perceptual(id: string) {
  const [r, g, b] = [0, 2, 4].map((i) => {
    const n = Number.parseInt(id.slice(i, i + 2), 16) / 255;
    return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.41222147 * r + 0.53633254 * g + 0.05144599 * b);
  const m = Math.cbrt(0.2119035 * r + 0.68069955 * g + 0.10739696 * b);
  const s = Math.cbrt(0.08830246 * r + 0.28171884 * g + 0.6299787 * b);
  const a = 1.9779985 * l - 2.4285922 * m + 0.4505937 * s;
  const y = 0.025904 * l + 0.7827718 * m - 0.8086758 * s;
  return {
    light: 0.2104543 * l + 0.7936178 * m - 0.004072 * s,
    chroma: Math.hypot(a, y),
    hue: Math.atan2(y, a),
  };
}
type Color = ReturnType<typeof perceptual>;
function contrast(a: Color, b: Color) {
  const hue = 2 * a.chroma * b.chroma * (1 - Math.cos(a.hue - b.hue));
  return Math.sqrt((a.light - b.light) ** 2 + 0.55 * ((a.chroma - b.chroma) ** 2 + hue));
}

export function lowContrast(ids: string[]) {
  const colors = ids.map((id) => perceptual(id));
  return colors.findIndex(
    (color, i) => i > 0 && contrast(colors[i - 1], color) < (i === 1 ? 0.19 : 0.13),
  );
}

// The outline also prints the eyes, backing and sides. Pick it once per
// inventory, independently of skin and motif. Black wins in either finish.
export function outlineSpool(stock: string[]) {
  let ink: string | undefined;
  let limit = 0.5;
  for (const id of stock) {
    const { light } = perceptual(id);
    if (light < limit) {
      ink = id;
      limit = light;
    }
  }
  return ink;
}

export function stockCombinations(stock: string[], ink: string) {
  const colors = new Map(stock.map((id) => [id, perceptual(id)]));
  const others = stock.filter((id) => id !== ink);
  // Keep the eyes legible. Deep colors can still be used for the pattern.
  const minLight = Math.max(0.4, colors.get(ink)!.light + 0.19);
  const skins = others.filter((id) => colors.get(id)!.light >= minLight);
  const options = (skins.length > 0 ? skins : others).map((skin) => {
    const base = colors.get(skin)!;
    const score = (id: string) => {
      const c = colors.get(id)!;
      return contrast(c, base) + 0.25 * c.chroma + 0.3 * contrast(c, colors.get(ink)!);
    };
    const accents = others.filter((id) => id !== skin).toSorted((a, b) => score(b) - score(a));
    if (accents.length === 0) {
      return [[ink, skin, ink, skin]];
    }
    // Vary the motif instead of the ink. Offer each skin before its variants.
    const visible = accents.filter((id) => contrast(colors.get(id)!, base) >= 0.13);
    return (visible.length > 0 ? visible : accents).slice(0, 3).map((pattern) => {
      const petals = colors.get(pattern)!;
      const center =
        accents
          .filter((id) => id !== pattern)
          .toSorted(
            (a, b) => contrast(colors.get(b)!, petals) - contrast(colors.get(a)!, petals),
          )[0] ?? ink;
      return [ink, skin, pattern, center];
    });
  });
  return [0, 1, 2].flatMap((i) => options.flatMap((rows) => rows.slice(i, i + 1)));
}

// A lock takes priority over random choices and preserves the spool finish.
export function shuffledPalette(
  rows: string[][],
  current: string[],
  locks: boolean[],
  count: number,
) {
  const fixed = current.filter((_, i) => locks[i]);
  const pool = rows.map((row) => {
    return row.map((id, i) =>
      locks[i] ? current[i] : (fixed.find((f) => f.slice(0, 6) === id.slice(0, 6)) ?? id),
    );
  });
  const visible = pool.filter((row) => lowContrast(row.slice(0, count)) < 0);
  const safe = visible.length > 0 ? visible : pool;
  const changed = safe.filter((row) => row.slice(0, count).some((id, i) => id !== current[i]));
  const fresh = changed.filter((row) => row[1] !== current[1]);
  const choices = fresh.length > 0 ? fresh : changed.length > 0 ? changed : safe;
  return choices[Math.floor(Math.random() * choices.length)];
}
