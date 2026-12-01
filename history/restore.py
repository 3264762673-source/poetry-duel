"""List, verify or restore historical Poetry Duel snapshots. Python 3.9+."""
import argparse
import hashlib
import json
import os
import tempfile
import zlib
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parent


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def inside(base, name):
    member = PurePosixPath(name)
    if not member.parts or member.is_absolute() or '..' in member.parts or any(
        ':' in part or '\\' in part for part in member.parts
    ):
        raise ValueError(f'Invalid relative path {name!r}')
    path = (base / Path(*member.parts)).resolve()
    if base not in path.parents:
        raise ValueError(f'Path escapes destination: {name}')
    return path


def materialise(digest, record, output=None):
    size, source = record
    hash_value = hashlib.sha256()
    seen = 0

    def write(part):
        nonlocal seen
        seen += len(part)
        hash_value.update(part)
        if output is not None:
            output.write(part)

    if isinstance(source, str):
        with inside(ROOT, source).open('rb') as handle:
            while part := handle.read(1024 * 1024):
                write(part)
    else:
        for chunk in source:
            if len(chunk) != 64 or any(c not in '0123456789abcdef' for c in chunk):
                raise ValueError(f'Invalid chunk digest: {chunk}')
            raw = zlib.decompress((ROOT/'blocks'/chunk[:2]/chunk).read_bytes())
            if hashlib.sha256(raw).hexdigest() != chunk:
                raise ValueError(f'Chunk checksum mismatch: {chunk}')
            write(raw)
    if seen != size or hash_value.hexdigest() != digest:
        raise ValueError(f'Object checksum mismatch: {digest}')


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    mode = ap.add_mutually_exclusive_group(required=True)
    mode.add_argument('--list', action='store_true', help='print snapshot IDs')
    mode.add_argument('--verify', action='store_true', help='verify every object and manifest')
    mode.add_argument('--restore', metavar='ID')
    ap.add_argument('--to', type=Path, help='new destination for restored snapshot')
    args = ap.parse_args()
    snapshots = read(ROOT/'catalogue.json')
    if args.list:
        for row in snapshots:
            print(f"{row['id']:20} {row['name']} ({row['files']})")
        return
    objects = read(ROOT/'objects.json')
    selected = [r for r in snapshots if args.verify or r['id'] == args.restore]
    if not selected:
        ap.error('unknown snapshot ID; see --list')
    manifests = []
    for row in selected:
        files = read(ROOT/'manifests'/(row['id']+'.json'))
        if len(files) != row['files'] or not set(files.values()).issubset(objects):
            raise ValueError('Incomplete manifest: '+row['id'])
        for name in files:
            inside(ROOT,name)
        manifests.append(files)
    if args.verify:
        for digest, record in objects.items():
            materialise(digest, record)
        print(f"Verified {len(selected)} manifests, {sum(map(len, manifests))} entries and {len(objects)} unique objects.")
        return
    if args.to is None:
        ap.error('--restore requires --to')
    final = args.to.resolve()
    if final.exists():
        ap.error('destination must be a new directory; choose another --to path')
    final.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='poetry-restore-',dir=final.parent) as stage:
        pending=Path(stage)/'snapshot'
        pending.mkdir()
        for rel, digest in manifests[0].items():
            path = inside(pending,rel)
            path.parent.mkdir(parents=True,exist_ok=True)
            with path.open('xb') as output:
                materialise(digest,objects[digest],output)
        os.rename(pending, final)
    print(f"Restored {len(manifests[0])} verified files to {final}")


if __name__=='__main__':
    main()
