import { createNoise2D } from 'simplex-noise';

import { patternRandom, type Poel } from '../model';
import { patternSize } from './size';

export function stripeField(p: Poel) {
  const random = patternRandom(p);
  const phase = random() * Math.PI * 2;
  const noise = p.breakup > 0 ? createNoise2D(random) : null;
  const angle = (p.angle * Math.PI) / 180;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const step = patternSize(p).size;
  const bend = p.bend / 100,
    breakup = p.breakup / 100;
  // Bend both fields so the slider still works at full breakup.
  return (x: number, y: number) => {
    const u = ((x - 100) * c + (y - 86) * s) / step;
    const v = ((y - 86) * c - (x - 100) * s) / step;
    const warped = v + bend * (0.35 * Math.sin(2 * u + phase) + 0.12 * Math.sin(3.2 * u));
    const wave = Math.cos(2 * Math.PI * warped + phase) - 0.25;
    return noise
      ? (1 - breakup) * wave + breakup * (noise(u * 0.63 + 11, warped * 0.66) - 0.12)
      : wave;
  };
}
