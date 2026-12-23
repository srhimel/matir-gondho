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
    def play(): ev("game.begin(true)"); [(time.sleep(0.5), step(0.1)) for _ in range(14)]
    def go(x, z, hour=None, weather=None, yaw=0, face=None): ev(f"(()=>{{ game.player.place({x},{z},{face if face is not None else 0}); {'game.hour=%s;' % hour if hour is not None else ''} {'game.locked=true; game.atmo.set(%r,true);' % weather if weather else ''} game.rig.yaw={yaw}; game.rig.follow(true); }})()"); step(0.6)
    exec(open(sys.argv[1]).read())
    print('errors', len(errs)); b.close()
