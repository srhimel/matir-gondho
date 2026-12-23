"""Screenshot helper: shot.py out.png url [w h] [js] — waits for window.DONE."""
import sys, time
from playwright.sync_api import sync_playwright
out, url = sys.argv[1:3]; w, h = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (1440, 900)
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_page(viewport={'width': w, 'height': h}); pg.on('console', lambda m: m.type in ('error', 'warning') and 'GPU stall' not in m.text and print(m.type, m.text[:600])); pg.on('pageerror', lambda e: print('ERR', str(e)[:900]))
    pg.goto(url); pg.wait_for_function('window.DONE', timeout=120000); print(pg.evaluate('window.DONE')); pg.screenshot(path=out, full_page=True); b.close()
