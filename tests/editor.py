"""Execute com python tests/editor.py, Chromium, Playwright e Pillow. Sirva o editor na porta 3000."""
from playwright.sync_api import sync_playwright
from PIL import Image
import json, base64, io
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    p = b.new_page()
    p.set_default_timeout(2500)
    errors = []
    dialogs = []
    p.on('pageerror', lambda e: errors.append(str(e)))

    def dialog(d):
        dialogs.append(d.message)
        d.dismiss()
    p.on('dialog', dialog)
    p.route('https://**/*', lambda r: r.abort())
    p.goto('http://127.0.0.1:3000')
    ev = p.evaluate

    def load(t):
        p.set_input_files('#file-input', dict(name='Teste.json', mimeType='application/json', buffer=json.dumps(t).encode()))
        p.wait_for_timeout(250)

    def save(btn='save'):
        with p.expect_download() as f:
            p.click('#btn-' + btn)
        return f.value.path()
    p.click('#btn-add-node')
    original = ev('_snapshotNow()')
    load({})
    assert ev('_snapshotNow()') == original
    load(dict(nodes={}, wires=[]))
    assert ev('_snapshotNow()') == original
    t = json.loads(save().read_text())
    assert len(t['nodes']) == 2
    load(t)
    assert ev('undoStack.length') == 0
    t = dict(nodes={}, wires=[], pencilDrawings=[dict(points=[[0, 0], [50, 0], [100, 0]], color='#ff0000', size=12)])
    load(t)
    print(dialogs, errors, ev('treeBounds()'))

    def png():
        im = Image.open(save('export-png')).convert('RGB')
        print(im.size, im.getpixel((im.width // 2, im.height // 2)))
        assert im.getchannel('R').getextrema()[1] == 255
        return im
    assert png().width == 488
    buf = io.BytesIO()
    Image.new('RGB', (10, 10), 'blue').save(buf, 'PNG')
    t['bgImages'] = [dict(id='img1', x=-500, y=0, w=100, h=100, opacity=100, src='data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode())]
    load(t)
    assert p.locator('#img1 img').is_visible()
    im = png()
    assert im.getpixel((200, 200)) == (0, 0, 255)
    load(dict(nodes={'n1': dict(id='n1', x=0, y=0, title='<Teste>', text='a & b')}, wires=[]))
    print(errors, dialogs)
    assert p.locator('.node-title').inner_text() == '<Teste>' and (not errors) and (len(dialogs) == 2)
    print('PASS')
