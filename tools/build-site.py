"""Build the lightweight Pages entry; gesture assets load only on request."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
source=(root/'prototype/index.html').read_text(encoding='utf-8')
assert 'handModelB64" type=' not in source
(root/'index.html').write_text(source,encoding='utf-8')
print('Pages entry: %s bytes (model excluded)' % len(source.encode('utf-8')))
