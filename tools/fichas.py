# Cada ficha muestra su pieza: python3 tools/fichas.py [d|m] [pieza,pieza…]
# Abre cada pieza en una página recién cargada, como al tocarla en la lista de Piezas, y cuenta los píxeles que cambian al esconderla.
# Con todas las piezas tarda unos 20 minutos. Si una sale MAL, se le cambia en src/data.js el lado desde donde se mira (MIRA) o la vista en que abre.
import asyncio, io, os, pathlib, sys
from PIL import Image, ImageChops
from playwright.async_api import async_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL_DOC = (ROOT / "docs" / "index.html").as_uri()
MIN = 250                                            # píxeles que tienen que verse, en una ventana de 1120 × 620 (celular: 390 × 844)
async def main(dev, only):
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, reduced_motion='reduce') if dev == 'm' else await b.new_context(viewport={"width": 1120, "height": 620}, reduced_motion='reduce')
        errs, bad, n, ids = [], 0, 0, only
        while True:
            pg = await ctx.new_page(); pg.set_default_timeout(120000)
            pg.on("pageerror", lambda e: errs.append(str(e)[:300]))
            await pg.goto(URL_DOC); await pg.wait_for_timeout(1500)
            if ids is None: ids = await pg.evaluate("window.__viewer.debugIds()")
            if n >= len(ids): break
            await pg.add_style_tag(content="#viewer > :not(canvas){display:none!important}")
            cv, i = await pg.query_selector('#viewer canvas'), ids[n]
            async def shot(): return Image.open(io.BytesIO(await cv.screenshot())).convert('RGB')
            await pg.evaluate(f"window.__app.openPart('{i}')"); await pg.wait_for_timeout(420); con = await shot()
            await pg.evaluate(f"window.__viewer.debugHide(['{i}'], true)"); await pg.wait_for_timeout(160); sin = await shot()
            r, g, a = ImageChops.difference(con, sin).split(); px = sum(ImageChops.lighter(ImageChops.lighter(r, g), a).histogram()[14:])
            if px < MIN: bad += 1
            print(f"{'OK  ' if px >= MIN else 'MAL '} {i}: se ven {px} píxeles", flush=True)
            n += 1; await pg.close()
        print('TODO BIEN' if not bad and not errs else f'{bad} piezas casi no se ven', errs[:3] or ''); await b.close()
a = sys.argv[1:]; dev = a.pop(0) if a and a[0] in ('d', 'm') else 'd'
asyncio.run(main(dev, a[0].split(',') if a else None))
