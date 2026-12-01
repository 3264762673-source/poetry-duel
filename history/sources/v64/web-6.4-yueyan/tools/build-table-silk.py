"""Bake the moon-brocade slot texture and its UVs into the 6.4 display model."""
import json
import math
from pathlib import Path
import struct

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / "web-6.4-cardbacks" / "models" / "poetry-table.glb"
DEST = ROOT / "models" / "poetry-table.glb"
WIDTH, HEIGHT = 512, 640


def woven_silk():
    x, y = np.meshgrid(np.arange(WIDTH), np.arange(HEIGHT))
    rng = np.random.default_rng(640)
    fibre = (0.85 * np.sin(x * 2.7) + 1.4 * np.sin(y * 2.2)
             + 0.8 * np.cos(0.95 * (x + y)) + rng.normal(0, 0.6, x.shape))
    sheen = np.exp(-((x - 155) / 320) ** 2 - ((y - 140) / 400) ** 2)
    base = (np.array([15, 42, 49]) + sheen[:, :, None] * [15, 19, 16]
            + fibre[:, :, None])
    image = Image.fromarray(np.uint8(np.clip(base, 0, 255)))
    draw = ImageDraw.Draw(image)
    # The curved contours are woven into the lower third of the brocade.
    for line in range(14):
        points = []
        for px in range(-1, WIDTH + 1, 2):
            py = (552 + 6.8 * line
                  - 51 * math.exp(-((px - 90 - 0.8 * line) / 74) ** 2)
                  - 31 * math.exp(-((px - 373 + line) / 50) ** 2)
                  + 7 * math.sin(px / 55 + line * 0.12))
            points.append((px, py))
        draw.line(points, fill=(53 + line // 2, 84, 84), width=1)
    for spread in (0, 8, 20):
        draw.arc((157 - spread, 201 - spread, 355 + spread, 399 + spread),
                 28, 307, fill=(67, 92, 90), width=1)
    draw.arc((165, 209, 347, 391), 206, 315, fill=(131, 130, 99), width=2)
    draw.line([(224, 312), (241, 297), (257, 310), (273, 287), (293, 309)],
              fill=(117, 129, 108), width=2)
    for i in range(3):
        draw.line((240 + 4 * i, 324 + 5 * i, 274 - 5 * i, 324 + 5 * i),
                  fill=(77, 108, 103))
    return image


def glb_chunk(header, content, pad):
    content += pad * (-len(content) % 4)
    return struct.pack("<I4s", len(content), header) + content


def main():
    original = SOURCE.read_bytes()
    size, kind = struct.unpack_from("<I4s", original, 12)
    assert kind == b"JSON"
    data = json.loads(original[20:20 + size])
    binary = bytearray(original[28 + size:])
    materials = data["materials"]
    silk = next(i for i, m in enumerate(materials) if m["name"] == "Desk / linen writing mat")
    material = materials[silk]["pbrMetallicRoughness"]
    texture = woven_silk()
    path = ROOT / "art" / "moon-silk.png"
    texture.save(path)
    offset = len(binary)
    binary.extend(path.read_bytes())
    data["bufferViews"].append({"buffer": 0, "byteOffset": offset,
                                 "byteLength": len(binary) - offset})
    image_index = data["textures"][material["baseColorTexture"]["index"]]["source"]
    data["images"][image_index].update(name="Moon brocade / sRGB",
                                       bufferView=len(data["bufferViews"]) - 1)
    material["roughnessFactor"] = 0.82
    data["buffers"][0]["byteLength"] = len(binary)
    def values(index, count):
        accessor = data["accessors"][index]
        assert accessor["componentType"] == 5126
        view = data["bufferViews"][accessor["bufferView"]]
        offset = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        stride = view.get("byteStride", 4 * count)
        return np.ndarray((accessor["count"], count), dtype="<f4", buffer=binary,
                          offset=offset, strides=(stride, 4))
    slots = 0
    for mesh in data["meshes"]:
        for primitive in mesh["primitives"]:
            if primitive.get("material") != silk:
                continue
            attrs = primitive["attributes"]
            positions = values(attrs["POSITION"], 3)
            uvs = values(attrs["TEXCOORD_0"], 2)
            plane = positions[:, [0, 2]]
            uvs[:] = (plane - plane.min(axis=0)) / np.ptp(plane, axis=0)
            slots += 1
    assert slots == 8, slots
    for m in materials:
        if m["name"] == "Desk / rosewood grain":
            m["pbrMetallicRoughness"]["baseColorFactor"] = [0.3, 0.49, 0.55, 1]
        if m["name"] == "Desk / polished dark endgrain":
            m["pbrMetallicRoughness"]["baseColorFactor"] = [0.016, 0.036, 0.042, 1]
        if m["name"] == "Desk / aged brass inlay":
            m["pbrMetallicRoughness"]["baseColorFactor"] = [0.49, 0.34, 0.15, 1]
    chunks = (glb_chunk(b"JSON", json.dumps(data, ensure_ascii=False,
                       separators=(",", ":")).encode("utf-8"), b" ")
              + glb_chunk(b"BIN\0", bytes(binary), b"\0"))
    DEST.write_bytes(struct.pack("<4sII", b"glTF", 2, 12 + len(chunks)) + chunks)
    print(f"{slots} writing surfaces mapped; {DEST.name} and {path.name} saved")


if __name__ == "__main__":
    main()
