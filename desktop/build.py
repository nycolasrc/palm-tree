"""Run after npm run build on Debian with nsis, python3-pil and dpkg-dev."""
import json, os, base64, hashlib, re, shutil, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image

release=json.loads(Path('desktop/package.json').read_text(encoding='utf-8'))['version']
if not re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+(?:-[a-z]+\.[0-9]+)?',release):
    raise ValueError('Invalid desktop version')
version='45.8.3'
checks={
    'linux':'274b637d90afc70e027efac2423161769b4ccc953c3af248d0287af6e6fe5d4c',
    'win32':'ecd177071a451c969516cc945187ea1c9dcd5c95804c852081e8d36a994c7600'
}
target=sys.argv[1]
cache=Path(sys.argv[2]).resolve()
out=Path(sys.argv[3]).resolve()
cache.mkdir(parents=True,exist_ok=True)
out.mkdir(parents=True,exist_ok=True)
if target not in ('linux','win32'): raise ValueError(target)
archive=cache/f'electron-v{version}-{target}-x64.zip'
if target=='linux':
    if not archive.exists():
        subprocess.run(['curl','-fSL',f'https://github.com/electron/electron/releases/download/v{version}/{archive.name}','-o',archive],check=True)
    if hashlib.sha256(archive.read_bytes()).hexdigest()!=checks[target]:
        raise ValueError('Electron checksum mismatch')
temp=tempfile.TemporaryDirectory()
stage=Path(temp.name)
os.umask(0o022)
stage.chmod(0o755)
root=stage/'opt/palm-tree' if target=='linux' else stage/'app'
root.mkdir(parents=True)
if target=='linux':
    subprocess.run(['unzip','-q',archive,'-d',root],check=True)
    (root/'resources/default_app.asar').unlink()
    app=root/'resources/app'
    app.mkdir()
    for file in ['main.cjs','vault.cjs','updates.cjs','preload.cjs','package.json']:
        shutil.copy(Path('desktop')/file,app)
else:
    app=Path('desktop')
web=app/'web'
if web.exists(): shutil.rmtree(web)
shutil.copytree('dist',web)
html=(web/'index.html').read_text(encoding='utf-8')
html=re.sub(r'<link href="https://fonts.googleapis.com/[^>]*>','',html)
html=html.replace('<head>',"""<head>
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; object-src 'none'; worker-src 'self' blob:; connect-src 'none'; frame-src 'none'; base-uri 'none'">""")
(web/'index.html').write_text(html.replace('Salvo neste navegador','Salvo neste computador'),encoding='utf-8')
library=web/'library.js'
library.write_text(library.read_text(encoding='utf-8').replace('Salvo neste navegador','Salvo neste computador'),encoding='utf-8')
icon=app/'palm.png'
icon.write_bytes(base64.b64decode(re.search('href="data:image/png;base64,([^"]+)',html)[1]))
if target=='win32':
    Image.open(icon).resize((256,256)).save(app/'palm.ico')
    subprocess.run(['node','node_modules/electron-builder/cli.js','--win','nsis','--x64','--config','builder.cjs','--publish','never'],cwd=app,check=True)
    for name in ('PalmTree-Setup-x64.exe','PalmTree-Setup-x64.exe.blockmap','latest.yml'):
        shutil.copy(Path('dist-packages/windows')/name,out/name)
else:
    (root/'electron').rename(root/'palm-tree')
    (root/'chrome-sandbox').chmod(0o4755)
    (stage/'DEBIAN').mkdir()
    (stage/'DEBIAN/control').write_text(f"""Package: palm-tree
Version: {release.replace('-', '~')}
Architecture: amd64
Maintainer: Palm Tree <desktop@palm-tree.invalid>
Depends: libgtk-3-0 | libgtk-3-0t64, libnss3, libxss1, libasound2 | libasound2t64, libgbm1, libx11-xcb1, libxtst6, libnotify4, libdrm2
Description: Palm Tree - editor local de mapas e quadros
""")
    apps=stage/'usr/share/applications'
    apps.mkdir(parents=True)
    (apps/'palm-tree.desktop').write_text("""[Desktop Entry]
Name=Palm Tree
Type=Application
Icon=/opt/palm-tree/resources/app/palm.png
Exec=/opt/palm-tree/palm-tree %f
Terminal=false
Categories=Office;Graphics;
MimeType=application/x-palmtree;
""")
    mime=stage/'usr/share/mime/packages'
    mime.mkdir(parents=True)
    (mime/'palm-tree.xml').write_text('<mime-info xmlns="http://www.freedesktop.org/standards/shared-mime-info"><mime-type type="application/x-palmtree"><comment>Palm Tree</comment><glob pattern="*.palmtree"/></mime-type></mime-info>')
    subprocess.run(['dpkg-deb','--root-owner-group','-Zgzip','-z3','--build',stage,out/'PalmTree-amd64.deb'],check=True)
