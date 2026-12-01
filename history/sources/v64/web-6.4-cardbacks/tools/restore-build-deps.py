from pathlib import Path
import urllib.request,tarfile,io,json,hashlib,base64
root=Path(__file__).resolve().parents[1]
packages=json.loads((root/'package-lock.json').read_text('utf-8'))['packages']
for name in ['node_modules/three','node_modules/esbuild','node_modules/@esbuild/win32-x64']:
    item=packages[name]; data=urllib.request.urlopen(item['resolved'],timeout=60).read()
    assert 'sha512-'+base64.b64encode(hashlib.sha512(data).digest()).decode()==item['integrity']
    destination=(root/name).resolve();destination.mkdir(parents=True,exist_ok=True)
    with tarfile.open(fileobj=io.BytesIO(data),mode='r:gz') as archive:
        for member in archive.getmembers():
            if not member.isfile(): continue
            target=(destination/Path(member.name).relative_to('package')).resolve()
            assert target.is_relative_to(destination)
            target.parent.mkdir(parents=True,exist_ok=True); target.write_bytes(archive.extractfile(member).read())
    print(name,item['version'])
