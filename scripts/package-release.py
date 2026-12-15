"""Create a reproducible Chrome/Edge upload ZIP from `npm run build:release` (stdlib only)."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo
import hashlib
import json

store = Path(__file__).resolve().parents[1] / 'build/store'
source = store / 'extension'
manifest = json.loads((source / 'manifest.json').read_text(encoding='utf-8'))
files = {
    'manifest.json', 'LICENSE', 'THIRD-PARTY-NOTICES.txt', 'popup.html',
    'settings.html', 'controls.css', 'controls.js', 'worker.js', 'content.js',
    '_locales/en/messages.json', '_locales/zh_CN/messages.json', *manifest['icons'].values(),
}
actual = {p.relative_to(source).as_posix() for p in source.rglob('*') if p.is_file()}
if actual != files or any(p.is_symlink() for p in source.rglob('*')):
    raise SystemExit(f'Unexpected staged tree; review before packaging. Differences: {sorted(files ^ actual)}')
archive = store / f'coda-reader-{manifest["version"]}.zip'
with ZipFile(archive, 'w') as z:
    for name in sorted(files):
        entry = ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
        entry.create_system, entry.external_attr = 3, 0o100644 << 16
        z.writestr(entry, (source / name).read_bytes(), compress_type=ZIP_DEFLATED, compresslevel=9)
with ZipFile(archive) as z:
    if z.testzip() is not None or any(z.read(name) != (source / name).read_bytes() for name in files):
        raise SystemExit('ZIP verification failed')
print(f'{hashlib.sha256(archive.read_bytes()).hexdigest()}  {archive.name} ({len(files)} files)')
