import sys, pathlib
sys.path.insert(0,'/workspace/m1/unseal/scripts'); import sandbox_browser
from playwright.sync_api import sync_playwright
OUT = pathlib.Path('/workspace/deliverables/claude-batch13-mgroup-20261209/shots'); OUT.mkdir(parents=True, exist_ok=True)
targets = [
  ('unseal', 'https://changgi.github.io/unseal/'),
  ('formcheck', 'https://changgi.github.io/formcheck/'),
]
with sync_playwright() as p:
    b = sandbox_browser.launch(p, attempts=5, retry_wait=(1,2,4,6))
    for name, url in targets:
        ctx = b.new_context(viewport={'width':1920,'height':1080})
        pg = ctx.new_page(); pg.goto(url, wait_until='load'); pg.wait_for_timeout(1500)
        pg.screenshot(path=str(OUT/f'{name}-ko-1920.png'), full_page=True)
        pg.screenshot(path=str(OUT/f'{name}-ko-hero.png'))
        en = ctx.new_page(); en.goto(url+'?lang=en', wait_until='load'); en.wait_for_timeout(1500)
        en.screenshot(path=str(OUT/f'{name}-en-1920.png'), full_page=True)
        en.screenshot(path=str(OUT/f'{name}-en-hero.png'))
        m = b.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True).new_page()
        m.goto(url, wait_until='load'); m.wait_for_timeout(1200)
        m.screenshot(path=str(OUT/f'{name}-ko-390.png'), full_page=True)
        ctx.close()
    b.close()
print('done')
