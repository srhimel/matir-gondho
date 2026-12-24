// The mission engine. A mission is a list of steps; each step says what to do, where, and when it is done.
// It knows nothing about Three.js: the game is passed in as a context, so missions can be tested in Node.
export interface Text { bn: string; en: string }
export interface Step<C> {
  text: Text | ((c: C) => Text);
  /** Where the marker points. */
  at?: (c: C) => readonly [number, number] | null;
  enter?: (c: C) => void | Promise<void>;
  tick?: (c: C, dt: number) => void;
  done: (c: C) => boolean;
  exit?: (c: C) => void | Promise<void>;
}
export interface Mission<C> {
  id: string; no: number; chapter: number; title: Text; brief: Text; area: string;
  /** The first step shows the title itself, after its opening scene. */
  ownTitle?: boolean;
  /** Step to return to when a saved game is resumed. */
  resume?: (step: number) => number;
  /** Side activity: never blocks the story. */
  optional?: boolean;
  needs?: string[];
  /** Hours it can begin; outside them the game moves to the next good morning. */
  hours?: [number, number];
  /** Earliest story day: the calendar jumps forward to it, with these words on a black screen. */
  day?: number; season?: Text[];
  /** Weather held for the whole mission. */
  weather?: string;
  /** Where Raju goes to begin it, and what the prompt there says. */
  begin?: { at: readonly [number, number]; label: Text; hint: Text };
  steps?: Step<C>[];
  setup?: (c: C, atStep: number) => void | Promise<void>;
  finish?: (c: C) => void | Promise<void>;
  /** Always runs when the mission ends or is abandoned: put the world back. */
  cleanup?: (c: C) => void;
  reward?: { friend?: Record<string, number>; reputation?: number; album?: string; items?: Record<string, number> };
}
export type MissionState = 'planned' | 'locked' | 'open' | 'active' | 'done';

export class MissionRunner<C> {
  done = new Set<string>(); active: Mission<C> | null = null; step = -1;
  list: Mission<C>[]; ctx: C; onChange: (e: 'start' | 'step' | 'done' | 'stop', m: Mission<C>) => void = () => {};
  private busy = false;
  constructor(list: Mission<C>[], ctx: C) { this.list = list; this.ctx = ctx; }
  state(m: Mission<C>): MissionState {
    if (this.active === m) return 'active'; if (this.done.has(m.id)) return 'done'; if (!m.steps?.length) return 'planned';
    return (m.needs ?? []).every((n) => this.done.has(n)) ? 'open' : 'locked';
  }
  get current(): Step<C> | null { return this.active?.steps?.[this.step] ?? null; }
  async start(id: string, atStep = 0) {
    const m = this.list.find((q) => q.id === id); if (!m?.steps?.length || this.active || this.busy) return false;
    this.busy = true; this.active = m; this.step = atStep; try { await m.setup?.(this.ctx, atStep); this.onChange('start', m); await this.current?.enter?.(this.ctx); } finally { this.busy = false; } return true;
  }
  stop() { const m = this.active; if (!m) return; this.active = null; this.step = -1; m.cleanup?.(this.ctx); this.onChange('stop', m); }
  /** Call every frame. Returns a promise only when a step changed. */
  update(dt: number): Promise<void> | void {
    const s = this.current; if (!s || this.busy) return; s.tick?.(this.ctx, dt); if (s.done(this.ctx)) return this.advance();
  }
  private async advance() {
    const m = this.active!; this.busy = true;
    try {
      await m.steps![this.step].exit?.(this.ctx); this.step++;
      if (this.step < m.steps!.length) { this.onChange('step', m); await this.current!.enter?.(this.ctx); }
      else { await m.finish?.(this.ctx); this.done.add(m.id); this.active = null; this.step = -1; m.cleanup?.(this.ctx); this.onChange('done', m); }
    } finally { this.busy = false; }
  }
}
