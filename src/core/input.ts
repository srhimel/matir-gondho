// Keyboard, mouse, touch joystick: all end up as one move vector and a few actions.
export type Action = 'act' | 'menu' | 'map' | 'back';
const KEYS: Record<string, Action> = { KeyE: 'act', Enter: 'act', Space: 'act', KeyJ: 'menu', Tab: 'menu', KeyM: 'map', Escape: 'back' };

export class Input {
  x = 0; y = 0; run = false; yaw = 0; zoom = 0;
  /** While false the world gets no input (menus, dialogue). */
  live = true; touch = matchMedia('(pointer: coarse)').matches;
  private down = new Set<string>(); private subs: ((a: Action) => void)[] = []; private stick = { id: -1, x0: 0, y0: 0, x: 0, y: 0 }; private runBtn = false;
  constructor(surface: HTMLElement, ui: { stick: HTMLElement; knob: HTMLElement; act: HTMLElement; run: HTMLElement }) {
    addEventListener('keydown', (e) => { if ((e.target as HTMLElement).closest?.('input, select')) return; const a = KEYS[e.code]; const btn = (e.target as HTMLElement).closest?.('button'); if (a && !(btn && a === 'act' && e.code !== 'KeyE')) { if (a === 'menu' || e.code === 'Space') e.preventDefault(); if (!e.repeat) this.fire(a); } if (e.code.startsWith('Arrow')) e.preventDefault(); this.down.add(e.code); });
    addEventListener('keyup', (e) => this.down.delete(e.code)); addEventListener('blur', () => { this.down.clear(); this.drop(); });
    let drag = -1, px = 0; const pinch = new Map<number, number>();
    surface.addEventListener('pointerdown', (e) => { drag = e.pointerId; px = e.clientX; pinch.set(e.pointerId, e.clientY); });
    addEventListener('pointermove', (e) => { if (e.pointerId === drag && this.live) { this.yaw -= (e.clientX - px) * 0.005; px = e.clientX; } });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => { const p = e as PointerEvent; if (p.pointerId === drag) drag = -1; pinch.delete(p.pointerId); });
    surface.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom += Math.sign(e.deltaY); }, { passive: false }); surface.addEventListener('contextmenu', (e) => e.preventDefault());
    const s = this.stick, R = 46;
    ui.stick.addEventListener('pointerdown', (e) => { ui.stick.setPointerCapture(e.pointerId); const b = ui.stick.getBoundingClientRect(); s.id = e.pointerId; s.x0 = b.left + b.width / 2; s.y0 = b.top + b.height / 2; mv(e); });
    const mv = (e: PointerEvent) => { if (e.pointerId !== s.id) return; let dx = (e.clientX - s.x0) / R, dy = (e.clientY - s.y0) / R; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } s.x = dx; s.y = dy; ui.knob.style.transform = `translate(${dx * R}px, ${dy * R}px)`; };
    ui.stick.addEventListener('pointermove', mv); for (const t of ['pointerup', 'pointercancel']) ui.stick.addEventListener(t, () => this.drop()); this.knob = ui.knob;
    ui.act.addEventListener('click', () => { ui.act.blur(); this.fire('act'); }); ui.run.addEventListener('click', () => { this.runBtn = !this.runBtn; ui.run.setAttribute('aria-pressed', String(this.runBtn)); });
  }
  private knob: HTMLElement;
  private drop() { Object.assign(this.stick, { id: -1, x: 0, y: 0 }); this.knob.style.transform = ''; }
  on(f: (a: Action) => void) { this.subs.push(f); }
  fire(a: Action) { for (const f of this.subs) f(a); }
  update(dt: number) {
    const k = (...c: string[]) => (c.some((q) => this.down.has(q)) ? 1 : 0); let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + this.stick.x, y = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') + this.stick.y; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    this.x = this.live ? x : 0; this.y = this.live ? y : 0; this.run = k('ShiftLeft', 'ShiftRight') > 0 || this.runBtn; if (this.live) this.yaw += (k('KeyQ') - k('KeyR')) * dt * 1.6;
  }
}
