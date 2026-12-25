# Vista Suspensión y dirección y su coherencia con las demás: python3 tools/suspension.py d|m [partes]
# partes (todas si no se dice): base volante baches carga curvas neumaticos fallas vistas
import asyncio, sys, os, pathlib, json
ROOT = pathlib.Path(__file__).resolve().parent.parent
URL_DOC = (ROOT / "docs" / "index.html").as_uri()
os.makedirs(ROOT / "shots", exist_ok=True)
from playwright.async_api import async_playwright

async def main(dev, parts):
    ok = True
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True) if dev == 'm' else await b.new_context(viewport={"width": 1440, "height": 900})
        pg = await ctx.new_page(); pg.set_default_timeout(120000); errs = []
        pg.on("console", lambda m: errs.append(m.text[:300]) if m.type == 'error' and 'TUNNEL' not in m.text else None)
        pg.on("pageerror", lambda e: errs.append('[pageerror] ' + str(e)[:400]))
        await pg.goto(URL_DOC); await pg.wait_for_timeout(2500)
        js = pg.evaluate
        async def shot(n): await pg.screenshot(path=str(ROOT / "shots" / f"suspension_{dev}_{n}.png"))
        async def click(sel): await js(f"document.querySelector({json.dumps(sel)}).click()"); await pg.wait_for_timeout(250)
        async def view(sys_): await js(f"window.__app.openSys('{sys_}')"); await pg.wait_for_timeout(1600)
        async def hud(): return await js("document.querySelector('#sushud').innerText")
        async def slide(sel, v): await js(f"(() => {{ const e = document.querySelector({json.dumps(sel)}); e.value = {v}; e.dispatchEvent(new Event('input')); }})()"); await pg.wait_for_timeout(150)
        def check(name, cond, extra=''):
            nonlocal ok
            ok = ok and bool(cond)
            print(('OK   ' if cond else 'MAL  ') + name + (f'  [{extra}]' if extra else ''))
        S = lambda o='{}': js(f"(() => {{ const r = window.__viewer.sus({o}); return {{ moving: r.moving, v: r.v, dL: r.l.dL * 57.2958, dR: r.l.dR * 57.2958, R: r.tg.R, kg: r.kg, cap: r.cap, c: r.c, c0: r.c0, z: r.z, ph: r.ph * 57.2958, ay: r.ayF / 9.81, lifted: r.lifted, slide: r.slide, bump: r.bump, dist: r.dist, u: r.u }}; }})()")
        adv = lambda sec: js(f"(() => {{ const r = window.__viewer.debugSus({sec}); return {{ moving: r.moving, v: r.v, dL: r.l.dL * 57.2958, dR: r.l.dR * 57.2958, R: r.tg.R, kg: r.kg, cap: r.cap, c: r.c, c0: r.c0, z: r.z, zDyn: r.zDyn, ph: r.ph * 57.2958, ay: r.ayF / 9.81, lifted: r.lifted, slide: r.slide, bump: r.bump, dist: r.dist, u: r.u }}; }})()")
        # sigue el modelo cuadro a cuadro hasta una distancia recorrida; devuelve lo máximo de cada cosa en el camino
        until = lambda d, body=False: js(f"""(() => {{ let r, mx = {{ cF: 0, cR: 0, zb: 0, zr: 0 }}; for (let i = 0; i < 1800; i++) {{ r = window.__viewer.debugSus(1 / 60); mx.cF = Math.max(mx.cF, r.c[0] - r.c0[0]); mx.cR = Math.max(mx.cR, r.c[2] - r.c0[2]); mx.zb = Math.max(mx.zb, Math.abs(r.zDyn)); if (r.dist >= {d}) break; }} return {{ ...mx, dist: r.dist }}; }})()""")
        want = lambda k: not parts or k in parts

        if want('base'):
            await view('chasis')
            check('Suspensión: abre su vista', await js("window.__viewer.getMode()") == 'sus')
            h = await hud()
            check('Suspensión: el indicador dice Recto y Detenido', 'Recto' in h and 'Detenido' in h, h.replace('\n', ' ')[:120])
            check('Suspensión: el botón dice Andar', 'Andar' in await js("document.querySelector('#tb-sus').innerText"))
            check('Suspensión: el panel tiene su simulación', await js("!!document.querySelector('#sussim') && document.querySelector('#sussim').innerText.includes('En el modelo')"))
            n = await js("document.querySelector('#v-detail .vh p, #v-detail p').innerText")
            check('Suspensión: 15 piezas en el sistema', '15 piezas' in await js("document.querySelector('#v-detail').innerText"))
            r = await S()
            check('Carga liviana por defecto: 212 kg adelante y 243 atrás por rueda', abs(r['kg'][0] - 212) < 4 and abs(r['kg'][2] - 243) < 4, ' '.join(f"{k:.0f}" for k in r['kg']))
            check('26 psi: cada neumático aguanta ≈ 393 kg', abs(r['cap'][0] - 393) < 2, f"{r['cap'][0]:.0f}")
            await shot('base')

        if want('volante'):
            if await js("window.__viewer.getMode()") != 'sus': await view('chasis')
            await slide('#tb-steer', -100); r = await adv(0.5)
            check('Volante a tope a la izquierda: 34° adentro y 28° afuera (manual)', abs(r['dL'] - 34) < 0.4 and abs(r['dR'] - 28) < 0.5, f"{r['dL']:.1f} / {r['dR']:.1f}")
            check('Radio de giro ≈ 4,1 m (manual)', abs(r['R'] - 4.1) < 0.1, f"{r['R']:.2f}")
            h = await hud()
            check('Indicador: volante y radio', 'izq.' in h and '4,1' in h)
            await js("window.__viewer.setView('direccion', true)"); await pg.wait_for_timeout(900); await shot('direccion')
            await slide('#tb-steer', 100); r = await adv(0.5)
            check('A tope a la derecha: 34° la derecha, 28° la izquierda', abs(-r['dR'] - 34) < 0.4 and abs(-r['dL'] - 28) < 0.5, f"{r['dL']:.1f} / {r['dR']:.1f}")
            await js("document.querySelector('#s-diag').scrollIntoView()"); await pg.wait_for_timeout(900)
            d = await js("(document.querySelector('.diag-slot .readout') || {}).innerText || ''")
            check('El esquema sigue al mismo volante', 'ruedas a la derecha' in d, d[:80])
            await js("document.querySelector('#pview').scrollTop = 0")
            await slide('#tb-steer', 0); r = await adv(0.5)
            check('Al centro: ruedas rectas', abs(r['dL']) < 0.2 and abs(r['dR']) < 0.2)
            await js("window.__viewer.setView('iso', true)")

        if want('baches'):
            if await js("window.__viewer.getMode()") != 'sus': await view('chasis')
            await click('#tb-sdemo [data-v=lomo]')
            check('Lomo de toro: enciende el motor y anda', await js("window.__viewer.engineOn") and await js("window.__viewer.susState.moving"))
            m = await until(7.75)
            check('La rueda de adelante sube sobre el lomo', m['cF'] > 0.025, f"{m['cF']*1000:.0f} mm")
            await shot('lomo')
            m2 = await until(12)
            check('La de atrás también, y la carrocería se mueve menos que las ruedas', m2['cR'] > 0.025 and m2['zb'] < max(m['cF'], m2['cR']), f"atrás {m2['cR']*1000:.0f} mm, carrocería {m2['zb']*1000:.0f} mm")
            check('Velocidad pedida', abs(await js("window.__viewer.susState.v") * 3.6 - 20) < 1)
            # amortiguadores gastados: después del lomo la carrocería sigue moviéndose
            async def after_bump(fail):
                await js(f"void window.__viewer.sus({{ fail: '{fail}', moving: false }})"); await adv(4)
                await js("void window.__viewer.sus({ road: 'lomo', target: 20, moving: true })")
                d0 = await js("window.__viewer.susState.dist"); k = 22 - ((d0 - 7) % 22) if d0 > 7 else 7 - d0
                await until(d0 + k + 1.5 + 1.84)
                return (await until(d0 + k + 1.5 + 1.84 + 8))['zb']
            okz = await after_bump('ok'); badz = await after_bump('amort')
            check('Con amortiguadores gastados la carrocería sigue rebotando', badz > okz * 1.4, f"{okz*1000:.1f} → {badz*1000:.1f} mm")
            await js("void window.__viewer.sus({ fail: 'ok', road: 'bache', target: 30 })"); await until(await js("window.__viewer.susState.dist") + 30)
            h = await hud()
            check('Bache: indicador con el recorrido', 'Ruedas del. / tras.' in h)

        if want('carga'):
            if await js("window.__viewer.getMode()") != 'sus': await view('chasis')
            await js("void window.__viewer.sus({ moving: false, steer: 0, road: 'plano' })"); await adv(3)
            await slide('#tb-cargo', 475); r = await adv(5)
            check('Con 475 kg atrás baja ≈ 4 cm (la hoja gruesa ayuda)', 0.035 < (r['c0'][2]) < 0.048, f"{r['c0'][2]*1000:.0f} mm")
            check('Los neumáticos de atrás pasan lo que aguantan a 26 psi', r['kg'][2] > r['cap'][2], f"{r['kg'][2]:.0f} > {r['cap'][2]:.0f}")
            h = await hud(); check('Indicador avisa del neumático', 'Neumático sobre' in h)
            t = await js("document.querySelector('#sussim').innerText"); check('Panel dice cuánta presión falta', 'le faltan' in t)
            await shot('carga')
            await view('frenos'); t = await js("document.querySelector('#brksim').innerText")
            check('Frenos usa la misma masa (1.335 kg)', '1.335' in t, t[t.find('Masa'):t.find('Masa') + 60] if 'Masa' in t else t[:60])
            await view('chasis'); await slide('#tb-cargo', 50); await adv(4)

        if want('curvas'):
            if await js("window.__viewer.getMode()") != 'sus': await view('chasis')
            await click('#tb-sdemo [data-v=rotonda]'); r = await adv(6)
            check('Rotonda a 25 km/h: ≈ 0,4 g', 0.3 < abs(r['ay']) < 0.5, f"{r['ay']:.2f}")
            check('La carrocería se inclina hacia afuera', 1.4 < r['ph'] < 4, f"{r['ph']:.1f}°")
            check('El peso pasa a las ruedas de afuera', r['kg'][1] > r['kg'][0] + 100 and r['kg'][3] > r['kg'][2] + 100, ' '.join(f"{k:.0f}" for k in r['kg']))
            await pg.wait_for_timeout(500); await shot('rotonda')
            await js("void window.__viewer.sus({ load: { cargo: 400, high: true }, target: 45 })"); r = await adv(6)
            h = await hud()
            check('Carga alta y rápido: ruedas levantadas o patina', any(r['lifted']) or r['slide'], h.split('\n')[-1][:90])
            await click('#tb-sdemo [data-v=esquina]'); await js("void window.__viewer.sus({ load: { cargo: 50, high: false } })"); r = await adv(5)
            check('Esquina a tope: 4,1 m de radio', abs(r['R'] - 4.1) < 0.1, f"{r['R']:.2f}")
            await js("void window.__viewer.sus({ moving: false, steer: 0 })"); await adv(5)

        if want('neumaticos'):
            if await js("window.__viewer.getMode()") != 'sus': await view('chasis')
            await slide('#tb-psif', 18); await adv(1)
            t = await js("document.querySelector('#sussim').innerText")
            check('Con 18 psi adelante: se gasta por los bordes', 'en los dos bordes' in t)
            check('Y cuesta más rodar', 'más rodar' in t)
            await slide('#tb-psif', 26); await js("void window.__viewer.sus({ fail: 'neumatico', road: 'plano', target: 30, moving: true })"); await adv(3)
            h = await hud(); check('Neumático bajo: tira hacia la derecha', 'Tira hacia la derecha' in h)
            await js("void window.__viewer.sus({ fail: 'ok', moving: false })"); await adv(4)

        if want('fallas'):
            if await js("window.__viewer.getMode()") != 'sus': await view('chasis')
            await js("void window.__viewer.sus({ fail: 'terminal', steer: 15 })"); r = await adv(0.5)
            check('Terminales con juego: 15° de volante casi no mueven las ruedas', abs(r['dL']) < 0.5, f"{r['dL']:.2f}°")
            await js("void window.__viewer.sus({ fail: 'ok', steer: 15 })"); r = await adv(0.5)
            check('Sanos: 15° de volante giran las ruedas', abs(r['dL']) > 0.5, f"{r['dL']:.2f}°")
            await js("void window.__viewer.sus({ fail: 'resorte', steer: 0 })"); r = await adv(4)
            check('Resortes vencidos: atrás más bajo', r['c0'][2] > 0.03, f"{r['c0'][2]*1000:.0f} mm")
            await js("void window.__viewer.sus({ fail: 'ok' })"); await adv(4)

        if want('vistas'):
            await view('chasis'); await js("void window.__viewer.sus({ steer: 400 })"); await adv(1)
            await js("window.__viewer.setMode('van')"); await pg.wait_for_timeout(600)
            pz = await js("window.__viewer.debugSusPose()")
            check('Al salir, la carrocería y el volante vuelven a su lugar', all(abs(v) < 1e-4 for v in pz['root'][:6]) and abs(pz['fl']) < 0.05, json.dumps(pz))
            await view('transmision'); await js("void window.__viewer.drive({ turn: -1 })"); await pg.wait_for_timeout(800)
            pz = await js("window.__viewer.debugSusPose()")
            check('Transmisión: la curva gira las ruedas de adelante', pz['fl'] > 20, f"{pz['fl']}°")
            await js("void window.__viewer.drive({ turn: 0 })"); await pg.wait_for_timeout(500)
            await view('chasis'); await js("void window.__viewer.sus({ steer: 0 })")
            for v in ['delantera', 'trasera', 'rueda', 'volante']:
                await js(f"window.__viewer.setView('{v}', true)"); await pg.wait_for_timeout(700); await shot('v_' + v)

        check('Sin errores en la consola', not errs, '; '.join(errs[:3]))
        await b.close()
    return ok

dev = sys.argv[1] if len(sys.argv) > 1 else 'd'
ok = asyncio.run(main(dev, sys.argv[2:]))
print('TODO BIEN' if ok else 'HAY PROBLEMAS'); sys.exit(0 if ok else 1)
