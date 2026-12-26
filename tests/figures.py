from playwright.sync_api import sync_playwright, expect
from PIL import Image
import json

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page()
    p.set_default_timeout(3000)
    errors = []
    p.on('pageerror', lambda error: errors.append(str(error)))
    p.route('https://**/*', lambda route: route.abort())
    p.goto('http://127.0.0.1:3000')
    expect(p.locator('#draft-status')).to_have_attribute('data-state', 'ok')
    kinds = ['rect','ellipse','diamond','triangle','hexagon','text']
    for i, kind in enumerate(kinds):
        p.click('#figure-button')
        p.click(f'button[data-figure="{kind}"]')
        x = 50 + i * 195
        p.mouse.move(x, 155)
        p.mouse.down()
        p.mouse.move(x+160, 275)
        p.mouse.up()
        el = p.locator(f'.node[data-figure="{kind}"]')
        expect(el).to_be_visible()
        if kind != 'text':
            el.dblclick()
        p.keyboard.insert_text('Ideia ' + str(i))
        p.keyboard.press('Escape')
        expect(el.locator('.node-text')).to_have_text('Ideia ' + str(i))
    p.keyboard.press('Control+d')
    expect(p.locator('.node[data-figure]')).to_have_count(7)
    p.keyboard.press('Control+z')
    expect(p.locator('.node[data-figure]')).to_have_count(6)
    for btn in ['save','export-png']:
        with p.expect_download() as f:
            p.click('#btn-'+btn)
        if btn == 'save':
            data = json.loads(f.value.path().read_text())
            assert [n['figure'] for n in data['nodes'].values() if 'figure' in n] == kinds
        else:
            img = Image.open(f.value.path()).convert('RGB')
            assert (36,63,56) in img.get_flattened_data()
    expect(p.locator('#draft-status')).to_have_text('Salvo neste navegador')
    p.reload()
    expect(p.locator('.node[data-figure]')).to_have_count(6)
    expect(p.locator('.node[data-figure=text] .node-text')).to_have_text('Ideia 5')
    p.click("#figure-button")
    p.click("button[data-figure=ellipse]")
    p.mouse.move(80, 420)
    p.keyboard.down("Shift")
    p.mouse.down()
    p.mouse.move(220, 485)
    p.mouse.up()
    p.keyboard.up("Shift")
    box = p.locator(".node.selected").bounding_box()
    assert box["width"] == box["height"]
    p.keyboard.press("t")
    p.mouse.click(450, 450)
    p.keyboard.insert_text("Linha A")
    p.keyboard.press("Enter")
    p.keyboard.insert_text("Linha B")
    assert p.locator(".node.selected").bounding_box()["height"] >= 60
    assert not errors, errors
    print('PASS')
