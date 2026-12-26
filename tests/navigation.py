from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = browser.new_page()
    p.set_default_timeout(2500)
    errors = []
    p.on('pageerror', lambda error: errors.append(str(error)))
    p.route('https://**/*', lambda r: r.abort())
    p.goto('http://127.0.0.1:3000')
    expect(p.locator('#draft-status')).to_have_attribute('data-state', 'ok')
    x, y, zoom = p.evaluate('currentView()')
    tree = p.evaluate('_snapshotNow()')
    for key, dx, dy in [('Right', -40, 0), ('Left', 40, 0), ('Up', 0, 40),
                        ('Down', 0, -40)]:
        p.keyboard.press('Arrow' + key)
        x, y = x + dx, y + dy
        assert p.evaluate('currentView()') == [x, y, zoom]
    p.keyboard.press('Shift+ArrowRight')
    assert p.evaluate('currentView()') == [x - 120, y, zoom]
    assert p.evaluate('_snapshotNow()') == tree
    p.locator('.node-text').first.press('ArrowLeft')
    p.press('#tree-name', 'ArrowRight')
    assert p.evaluate('currentView()') == [x - 120, y, zoom]
    p.fill('#tree-name', 'Plano')
    p.press('#tree-name', 'Enter')
    p.click('#grid-menu')
    for mode in ('lines', 'none', 'dots', 'squares'):
        p.click('#grid-' + mode)
        expect(p.locator('#pattern')).to_have_value(mode)
        if mode != 'squares':
            p.click('#grid-menu')
    p.click('#dock-toggle')
    expect(p.locator('#dock')).to_be_hidden()
    p.click('#dock-toggle')
    p.click('#find-node')
    p.keyboard.press('Escape')
    p.keyboard.press('z')
    expect(p.locator('#toolbar')).to_be_hidden()
    p.keyboard.press('Escape')
    expect(p.locator('#toolbar')).to_be_visible()
    p.keyboard.press('Control+k')
    p.fill('#query', 'no 1')
    p.press('#query', 'Enter')
    assert p.evaluate("selectedNodeIds.has('n1')")
    p.click('#btn-zoom-in')
    p.click('#zoom-label')
    assert p.evaluate('viewScale') == 1
    with p.expect_download() as f:
        p.click('#btn-save')
    assert f.value.suggested_filename == 'Plano.json'
    expect(p.locator('#draft-status')).to_have_text('Salvo neste navegador')
    p.reload()
    expect(p.locator('#tree-name')).to_have_value('Plano')
    expect(p.locator('#pattern')).to_have_value('squares')
    p.set_viewport_size({'width':375,'height':812})
    assert p.locator('#zen').bounding_box()['x'] < 340
    assert not errors, errors
    print('PASS')
