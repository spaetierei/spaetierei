import { encode } from './links';
import type { Poel } from './model';

export type Snapshot = { design: Poel; palette: string[]; hash: string };

export function snapshot(p: Poel, palette: string[]): Snapshot {
  return { design: { ...p }, palette: [...palette], hash: encode(p) };
}

export function restore(p: Poel, design: Poel) {
  const { width, thickness, layerHeight, layers, outlineLines, keychain, position } = p;
  return { ...design, width, thickness, layerHeight, layers, outlineLines, keychain, position };
}

export class Edits {
  private steps: Snapshot[] = [];
  private index = -1;
  readonly original: Snapshot;

  constructor(initial: Snapshot) {
    this.original = initial;
    this.record(initial);
  }
  get canUndo() {
    return this.index > 0;
  }
  get canRedo() {
    return this.index < this.steps.length - 1;
  }
  record(next: Snapshot) {
    if (this.steps[this.index]?.hash === next.hash) {
      return;
    }
    this.steps.splice(this.index + 1);
    this.steps.push(next);
    if (this.steps.length > 21) {
      this.steps.shift();
    }
    this.index = this.steps.length - 1;
  }
  step(direction: number) {
    this.index = Math.max(0, Math.min(this.index + direction, this.steps.length - 1));
    return this.steps[this.index];
  }
}
