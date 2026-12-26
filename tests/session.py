"""Testes de recuperação com o editor servido na porta 3000."""
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    context = browser.new_context()
    context.route('https://**/*', lambda route: route.abort())
    errors = []

    def editor():
        tab = context.new_page()
        tab.set_default_timeout(3000)
        tab.on('pageerror', lambda error: errors.append(str(error)))
        tab.goto('http://127.0.0.1:3000')
        expect(tab.locator('#draft-status')).to_have_attribute('data-state', 'ok')
        return tab

    page = editor()
    other = editor()
    page.bring_to_front()
    status = page.locator('#draft-status')
    page.click('#btn-add-node')
    page.locator('.node-text').first.fill('Minha Tree')
    page.mouse.move(480, 320)
    page.mouse.wheel(0, -150)
    page.wait_for_function("viewScale !== 1")
    expect(status).to_have_text('Salvo neste navegador')
    snapshot = '[_snapshotNow(), currentView()]'
    before = page.evaluate(snapshot)
    page.reload()
    expect(status).to_have_text('Tree recuperada')
    assert page.evaluate(snapshot) == before, (page.evaluate(snapshot),before)
    other.click('#btn-add-node')
    expect(other.locator('#draft-status')).to_contain_text('Outra aba')
    page.reload()
    expect(status).to_have_text('Tree recuperada')
    assert page.evaluate(snapshot) == before, (page.evaluate(snapshot),before)
    context.close()
    blocked = browser.new_page()
    blocked.add_init_script("Object.defineProperty(window, 'indexedDB', {value: null})")
    blocked.route('https://**/*', lambda route: route.abort())
    blocked.goto('http://127.0.0.1:3000')
    expect(blocked.locator('#draft-status')).to_have_attribute('data-state', 'error')
    blocked.click('#btn-add-node')
    with blocked.expect_download() as download:
        blocked.click('#btn-save')
    assert download.value.suggested_filename.endswith('.json')
    assert not errors, errors
    print('PASS')
