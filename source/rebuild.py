"""将解包后的 WebGL 工程重新打成可直接打开的 HTML。只依赖 Python 标准库。"""
from pathlib import Path
import base64,gzip,json,re

root=Path(__file__).resolve().parent
manifest=json.loads((root/'project.json').read_text('utf8'))
template=(root/'page.html.in').read_text('utf8')
alphabet=json.loads(re.search(r'const alphabet=([^\n]+);',template)[1]).encode()
table=bytes.maketrans(base64.b85encode.__globals__['_b85alphabet'],alphabet)
parts=[];index={};offset=0
for key,kind,filename in manifest['files']:
    if key=='@modules':
        modules={name:(root/'src'/name).read_text('utf8') for name in manifest['modules']}
        raw=json.dumps(modules,ensure_ascii=False,separators=(',',':')).encode()
    else:raw=(root/filename).read_bytes()
    if kind=='gz':raw=gzip.compress(raw,compresslevel=9,mtime=0)
    encoded=base64.b85encode(raw+b'\0'*(-len(raw)%4)).translate(table).decode()
    index[key]=[offset,len(raw),kind];parts.append(encoded);offset+=len(encoded)
page=template.replace('__PACKED_BYTES__',''.join(parts)).replace('__RESOURCE_INDEX__',json.dumps(index,separators=(',',':')))
dest=root/'快艇绕标 · WebGL + GLSL 实时轻量版.html'
dest.write_text(page,encoding='utf8')
print(dest.name,dest.stat().st_size)
