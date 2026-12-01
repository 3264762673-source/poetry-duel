"""Build the selected historical snapshots from the original project workspace."""
import argparse
import hashlib
import json
import os
import re
import zlib
from collections import Counter
from pathlib import Path, PurePosixPath
from zipfile import ZipFile

HERE = Path(__file__).resolve().parents[1]
CHUNK = 12 * 1024 * 1024
SOURCE = {'.html','.js','.cjs','.mjs','.json','.css','.md','.txt','.py','.gd','.tscn','.gdshader','.cfg','.godot','.tres','.cmd','.bat','.ps1','.sh','.svg','.uid','.import','.csv','.yaml','.yml','.ts','.sha256','.gdignore','.zipignore','.toml'}
EXCLUDED = {'node_modules','.git','.godot','.docx_qa','__pycache__','verification','qa','shots_c','chrome-512-profile','chrome-512-profile-2','.cache','godot-bin','venv','.venv','validation_results'}
VOLATILE = {'server-state.json','server.log','browser-check.json','tests.xml','test-results.xml','.ds_store','thumbs.db','desktop.ini'}
objects = {}
snapshots = []
skips = Counter()
secret = re.compile(rb'(?:-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY-----|\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{42,}|\bsk-(?:proj-)?[A-Za-z0-9_-]{40,}|\bAKIA[0-9A-Z]{16}\b)')


def save_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')


def selected(rel):
    parts = [part.lower() for part in rel.parts]
    name = parts[-1]
    if any(p.startswith(('chrome-profile','chrome-','chromium-','playwright-profile','edge-profile','browser-profile')) or p in {'user data','crashpad','cache','code cache','gpucache','session storage','local storage','indexeddb','network','service worker'} for p in parts):
        return False
    if name in VOLATILE or any(p in EXCLUDED for p in parts) or name.startswith(('.env','id_rsa','credentials.')):
        return False
    if rel.suffix.lower() in {'.zip','.7z','.tar','.rar','.bak','.tmp','.log','.pem','.pfx','.key','.db','.sqlite','.ndjson','.translation'}:
        return False
    if any(p.startswith('cards-5.') for p in parts):
        if any(p in {'print-32px-mm','bleed-3mm','clean-art','reference-cards','trim-2080x2880.webp'} for p in parts):
            return False
    return True


def gd_selected(rel):
    if len(rel.parts) == 1:
        return rel.suffix.lower() in {'.html','.gd','.tscn','.uid','.godot','.cfg','.md','.txt','.gdignore'} or rel.name=='弃掉诗人.xlsx'
    top=rel.parts[0]
    if top in {'archive','assets','data','docs','godot-packages','scenes','scripts','server','tests','tools'} or top.startswith(('web-','cards-')):
        return True
    if top=='analysis':
        return len(rel.parts)==2 and rel.suffix.lower() in {'.json','.csv','.md','.py','.mjs','.js'}
    return False


def encode_stream(stream, size, readable_path):
    if readable_path is not None and size <= CHUNK:
        data=stream.read()
        digest=hashlib.sha256(data).hexdigest()
        if secret.search(data):
            raise ValueError(f'Possible credential in {readable_path}; review before archiving.')
        if digest not in objects:
            out=HERE/readable_path
            out.parent.mkdir(parents=True,exist_ok=True)
            out.write_bytes(data)
            objects[digest]=[size,readable_path.as_posix()]
        return digest
    whole=hashlib.sha256()
    chunks=[]
    while raw:=stream.read(CHUNK):
        whole.update(raw)
        part=hashlib.sha256(raw).hexdigest()
        chunks.append(part)
        dest=HERE/'blocks'/part[:2]/part
        if not dest.exists():
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_bytes(zlib.compress(raw,3))
    digest=whole.hexdigest()
    objects.setdefault(digest,[size,chunks])
    return digest


def snapshot(key, label, origin, entries):
    mapping={}
    for rel, opener, size in entries:
        if not selected(rel):
            continue
        if rel.is_absolute() or '..' in rel.parts or any(':' in p for p in rel.parts):
            raise ValueError(rel)
        readable=Path('sources')/key/Path(*rel.parts) if rel.suffix.lower() in SOURCE or rel.name in {'LICENSE','Dockerfile','SHA256SUMS'} else None
        with opener() as handle:
            mapping[rel.as_posix()]=encode_stream(handle,size,readable)
    if not mapping:
        raise ValueError(f'Empty snapshot {key}')
    save_json(HERE/'manifests'/f'{key}.json',dict(sorted(mapping.items())))
    pages=[p for p in sorted(mapping) if p.count('/')<=3 and (p.endswith('/index.html') or p=='index.html' or p.endswith('project.godot') or (p.endswith('.html') and '/' not in p))]
    snapshots.append(dict(id=key,name=label,origin=origin,files=len(mapping),entry=pages))
    print(key,len(mapping),'files',len(objects),'unique so far',flush=True)


def disk_entries(folder, chooser=lambda p: True):
    for parent,dirs,files in os.walk(folder):
        dirs[:]=sorted(d for d in dirs if d.lower() not in EXCLUDED and not (Path(parent)/d).is_symlink())
        if Path(parent)==folder and chooser==gd_selected:
            dirs[:]=[d for d in dirs if chooser(PurePosixPath(d)/'member')]
        for name in sorted(files):
            path=Path(parent)/name
            rel=PurePosixPath(path.relative_to(folder).as_posix())
            if selected(rel) and chooser(rel) and not path.is_symlink():
                yield rel,lambda path=path:path.open('rb'),path.stat().st_size


def zip_snapshot(key,label,path,strip,chooser=lambda p: True):
    with ZipFile(path,metadata_encoding='gbk') as archive:
        def entries():
            for member in archive.infolist():
                if member.is_dir():continue
                raw=PurePosixPath(member.filename.replace('\\','/'))
                rel=PurePosixPath(*raw.parts[strip:])
                if rel.parts and chooser(rel):
                    yield rel,lambda m=member:archive.open(m),member.file_size
        snapshot(key,label,str(path.relative_to(root)).replace('\\','/'),entries())


def add_gallery():
    """Preserve only the QA captures published as the 6.4 gallery and manual."""
    release=root/'6.4test'
    site=release/'web-6.4-yueyan'
    views=(site/'春庭交互案.html').read_text(encoding='utf-8').split('const views=[',1)[1].split('];',1)[0]
    assets={site/'verification'/'spring'/(file+'.png') for file in re.findall(r"\['[^']+','([^']+)'",views)}
    for document in ('春庭交互案.html','交付说明.md'):
        text=(site/document).read_text(encoding='utf8')
        assets.update(site/f for f in re.findall(r'(verification/[\w./\-]+\.(?:png|jpg|json))',text))
    manifest=HERE/'manifests/v64.json'
    mapping=json.loads(manifest.read_text(encoding='utf8'))
    for path in sorted(assets):
        rel=path.resolve().relative_to(release)
        if not path.is_file():
            # Historical documentation can itself link an absent source image.
            print('Original document link missing:',rel,flush=True)
            continue
        with path.open('rb') as source:
            mapping[rel.as_posix()]=encode_stream(source,path.stat().st_size,Path('sources/v64')/rel if path.suffix=='.json' else None)
    save_json(manifest,dict(sorted(mapping.items())))
    next(s for s in snapshots if s['id']=='v64')['files']=len(mapping)


def build():
    early=[p for p in sorted(root.glob('*.html'))]
    snapshot('early','早期独立网页及初代数据','根目录 HTML、旧版本和构建源码',
             [(PurePosixPath(p.name),lambda p=p:p.open('rb'),p.stat().st_size) for p in early]+[
                 (PurePosixPath(d)/rel,op,size) for d in ['旧版本','构建源码'] for rel,op,size in disk_entries(root/d)])
    gd=root/'godotpoemfight'
    snapshot('studio','Godot 源工程、网页版分支与退役卡池','godotpoemfight',disk_entries(gd,gd_selected))
    zip_snapshot('studio-original','Godot 早期工程快照',root/'godotpoemfight.zip',1,gd_selected)
    zip_snapshot('web510-release','5.10 Web 五玩法发行快照',next((gd/'build/5.10-web').glob('*.zip')),0,gd_selected)
    zip_snapshot('web512-release','5.12 发行快照',gd/'build/诗战.zip',0)
    for i,archive in enumerate(sorted((gd/'deliverables').glob('*.zip'))):
        if '完整项目' in archive.name or 'Web游戏' in archive.name:
            zip_snapshot(f'web-5{archive.name.split("5.")[1][:2]}-delivery','发布包 · '+archive.stem,archive,1,lambda p:gd_selected(p) or p.parts[0] in {'runtime','version-data'})
    for archive in (gd/'deliverables/5.18').glob('*website.zip'):
        zip_snapshot('web518-delivery','5.18 网站发布包',archive,0)
    for archive in (gd/'deliverables/5.18').glob('*complete-delivery.zip'):
        zip_snapshot('web518-full','5.18 双版本及网页版卡图库',archive,0,lambda p:p.parts[0]!='outputs')
    native=gd/'build'
    for key,subdir in [('native510','5.10-win64'),('native515','5.15-portable'),('native201','releases/2.0.1-5.10'),('native202','releases/2.0.2-5.12')]:
        snapshot(key,'Windows 原生发行 · '+subdir,'godotpoemfight/build/'+subdir,disk_entries(native/subdir))
    for key,archive in [('native510-zip',next((native/'5.10-win64').glob('*.zip'))),*[(f'native-release-{i}',p) for i,p in enumerate(sorted((native/'releases').glob('*.zip')),1)]]:
        zip_snapshot(key,archive.stem,archive,0)
    exe=next(native.glob('*4.7*.exe'))
    snapshot('native47','4.7 Windows 原生发行',exe.name,[(PurePosixPath(exe.name),lambda:exe.open('rb'),exe.stat().st_size)])
    for key,name in [('520','5.20last'),('601','6.0.1'),('62','6.2'),('63','6.3'),('635','6.35test'),('64','6.4test')]:
        folder=root/name
        while (folder/name).is_dir():folder=folder/name
        snapshot('v'+key,name+' 源目录',folder.relative_to(root).as_posix(),disk_entries(folder))
    for i,archive in enumerate(sorted(root.glob('诗战-6*.zip')),1):
        zip_snapshot('release-'+str(i),archive.stem,archive,1)
    zip_snapshot('release-520','5.20last 大包（含网页卡图）',root/'5.20last/5.20last.zip',1)
    zip_snapshot('release-520-small','5.20last 内层发行快照',root/'5.20last/5.20last/5.20last.zip',1)
    add_gallery()
    save_json(HERE/'catalogue.json',snapshots)
    save_json(HERE/'objects.json',dict(sorted(objects.items())))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('workspace',type=Path)
    root=parser.parse_args().workspace.resolve()
    build()
