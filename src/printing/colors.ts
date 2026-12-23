// Orca uses project-wide filament numbers on geometry import. Derive those
// numbers from RGB, never from the order in which the meshes were drawn.
export function printColors(used: string[], stock: string[] = []) {
  // Reserve all colors of one AMS even if this design uses only a subset.
  const shared = stock.length <= 4 && used.every((color) => stock.includes(color));
  return [...new Set(shared ? stock : used)].toSorted();
}
