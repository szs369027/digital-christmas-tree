"""Download pinned MediaPipe 0.10.14 runtime for same-origin lazy loading."""
from pathlib import Path
import hashlib,json,urllib.request
root=Path(__file__).resolve().parents[1]
dest=root/'assets/mediapipe'
names=['vision_bundle.mjs','wasm/vision_wasm_internal.js','wasm/vision_wasm_internal.wasm','wasm/vision_wasm_nosimd_internal.js','wasm/vision_wasm_nosimd_internal.wasm']
manifest={}
for name in names:
    p=dest/name
    p.parent.mkdir(parents=True,exist_ok=True)
    if not p.exists():
        url='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/'+name
        with urllib.request.urlopen(url,timeout=60) as r:
            data=r.read()
        assert len(data)>1000
        if name.endswith('.wasm'): assert data[:4]==b'\0asm'
        p.write_bytes(data)
    data=p.read_bytes()
    manifest[name]={'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()}
    print(name,len(data),flush=True)
(dest/'manifest.json').write_text(json.dumps({'version':'0.10.14','files':manifest},indent=2),encoding='utf-8')
