"""Run after npm run build on Debian with nsis, python3-pil and dpkg-dev."""
import json, os, base64, hashlib, re, shutil, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image

release=json.loads(Path('desktop/package.json').read_text())['version']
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
archive=cache/f'electron-v{version}-{target}-x64.zip'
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
subprocess.run(['unzip','-q',archive,'-d',root],check=True)
(root/'resources/default_app.asar').unlink()
app=root/'resources/app'
app.mkdir()
for file in ['main.cjs','updates.cjs','access.html','access.cjs','preload.cjs','package.json']:
    shutil.copy(Path('desktop')/file,app)
web=app/'web'
shutil.copytree('dist',web)
html=(web/'index.html').read_text()
html=re.sub(r'<link href="https://fonts.googleapis.com/[^>]*>','',html)
html=html.replace('<head>',"""<head>
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob:; object-src 'none'; worker-src 'self' blob:; connect-src 'none'; frame-src 'none'; base-uri 'none'">""")
(web/'index.html').write_text(html.replace('Salvo neste navegador','Salvo neste computador'))
library=web/'library.js'
library.write_text(library.read_text().replace('Salvo neste navegador','Salvo neste computador'))
icon=app/'palm.png'
icon.write_bytes(base64.b64decode(re.search('href="data:image/png;base64,([^"]+)',html)[1]))
if target=='win32':
    Image.open(icon).save(root/'palm.ico')
    (root/'electron.exe').rename(root/'PalmTree.exe')
    shutil.copy('desktop/setup.nsi',stage)
    with (stage/'remove.nsh').open('w') as f:
        for item in sorted(root.rglob('*'),reverse=True):
            cmd='RMDir' if item.is_dir() else 'Delete'
            name=str(item.relative_to(root)).replace('/','\\')
            print(f'{cmd} "$INSTDIR\\{name}"',file=f)
    subprocess.run(['makensis','-V2',f'-DRELEASE={release}','setup.nsi'],cwd=stage,check=True)
    shutil.move(stage/'PalmTree-Setup-x64.exe',out/'PalmTree-Setup-x64.exe')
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
