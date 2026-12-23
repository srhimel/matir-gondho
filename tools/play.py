"""Drives the game in a headless browser, stepping frames by hand. Usage: play.py <script.py> [w h]"""
import sys, time
from playwright.sync_api import sync_playwright
W, H = (int(sys.argv[2]), int(sys.argv[3])) if len(sys.argv) > 3 else (1280, 720)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_context(viewport={'width': W, 'height': H}, has_touch=W<600, is_mobile=W<600).new_page(); errs = []
    pg.on('console', lambda m: m.type in ('error', 'warning') and 'GPU stall' not in m.text and 'GL Driver' not in m.text and print(m.type, m.text[:700])); pg.on('pageerror', lambda e: (errs.append(str(e)), print('ERR', str(e)[:900])))
    t = time.time(); pg.goto('http://127.0.0.1:5199/?manual'); pg.wait_for_function('window.READY', timeout=180000); print('ready', round(time.time() - t, 1), 's')
    ev = pg.evaluate
    def shot(n, wait=0): time.sleep(wait); pg.screenshot(path=f'shots/{n}.png')
    def step(sec, dt=0.05): ev(f'(()=>{{ for(let i=0;i<{int(sec/dt)};i++){{ game.input.update({dt}); game.ui.update({dt}); game.step({dt}); game.rig.update({dt}, game.player.pos, {{x:0,z:0}}, innerWidth<innerHeight); }} game.frame(0.016); game.frame(0.016) }})()')
    def adv(sec, dt=0.05): ev(f'(()=>{{ for(let i=0;i<{int(round(sec/dt))};i++){{ game.input.update({dt}); game.ui.update({dt}); game.step({dt}); game.rig.update({dt}, game.player.pos, {{x:0,z:0}}, innerWidth<innerHeight); }} }})()')
    ev("""Object.assign(window, { adv1(dt) { game.input.update(dt); const d = window.drive; if (d && game.input.live) { const p = game.player.pos, x = d[0] - p.x, z = d[1] - p.z, l = Math.hypot(x, z); if (l < 0.45) window.drive = null; else { game.input.x = x / l; game.input.y = z / l; game.input.run = !!d[2]; } } game.ui.update(dt); game.step(dt); game.rig.update(dt, game.player.pos, { x: 0, z: 0 }, innerWidth < innerHeight); if (window.auto && game.state === 'play') window.auto(); if (window.chatty && game.ui.talking) { game.ui.advance(); game.ui.advance(); } }, chatty: false, drive: null,
      async pump(f, sim, real) { const t0 = performance.now(); let n = 0; while (!f() && n < sim && performance.now() - t0 < real * 1000) { for (let i = 0; i < 3; i++) { adv1(0.05); n += 0.05; if (f()) break; } await new Promise((r) => setTimeout(r, 0)); } return f() ? +n.toFixed(1) : 'TIMEOUT'; } })""")
    def until(js, sim=90, real=40): r = ev(f"pump(() => !!({js}), {sim}, {real})"); r == 'TIMEOUT' and print('TIMEOUT', js); return r
    def run(sec): ev(f"pump(() => false, {sec}, 30)")
    def begin(fresh=True): ev(f"void game.begin({'true' if fresh else 'false'})")
    def play():  # new game with the opening skipped
        begin(); until("game.canSkip", 1e6, 15); ev("game.skipping = true; window.chatty = true"); until("game.state == 'play' && !game.canSkip", 1e6, 40); ev("window.chatty = false")
    def walk(x, z, fast=False, sim=60): ev(f"window.drive = [{x}, {z}, {'true' if fast else 'false'}]"); r = until("!window.drive", sim); ev("window.drive = null"); return r
    def key(k='KeyE', after=0.4): pg.keyboard.press(k); run(after)
    exec(open(sys.argv[1]).read())
    print('errors', len(errs)); b.close()
