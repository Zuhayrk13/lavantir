#!/usr/bin/env python3
"""Makes public/heights: the mountains of Mauritius for the map (needs Python with Pillow and numpy).

Source: the open Terrain Tiles data set (Mapzen, SRTM) on Amazon. Only Mauritius is kept, the sea is set to 0 and heights
are rounded to whole metres, which makes the files about ten times smaller. Only run this again to change the area.
"""
import io
import math
import os
import shutil
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image

WEST, SOUTH, EAST, NORTH = 57.28, -20.56, 57.85, -19.78
TOP = 11  # 512 px tiles: as sharp as the source (about 35 m) needs
LOW = 7
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'heights')


def tile(lng, lat, z):
    n = 2**z
    return int((lng + 180) / 360 * n), int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)


def fetch(z, x, y):
    url = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                a = np.array(Image.open(io.BytesIO(r.read())).convert('RGB')).astype(float)
            return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
        except Exception:
            if attempt == 3:
                raise


def save(z, x, y, h):
    v = np.clip(np.rint(h), 0, 900).astype(int) + 32768
    rgb = np.stack([v // 256, v % 256, np.zeros_like(v)], -1).astype('uint8')
    os.makedirs(f'{OUT}/{z}/{x}', exist_ok=True)
    Image.fromarray(rgb).save(f'{OUT}/{z}/{x}/{y}.png', optimize=True)


shutil.rmtree(OUT, ignore_errors=True)
x0, y0 = tile(WEST, NORTH, TOP)
x1, y1 = tile(EAST, SOUTH, TOP)
jobs = [(x, y) for x in range(2 * x0, 2 * x1 + 2) for y in range(2 * y0, 2 * y1 + 2)]
with ThreadPoolExecutor(12) as pool:
    parts = dict(zip(jobs, pool.map(lambda t: fetch(TOP + 1, *t), jobs)))

level = {}
for x in range(x0, x1 + 1):
    for y in range(y0, y1 + 1):
        level[x, y] = np.block([[parts[2 * x, 2 * y], parts[2 * x + 1, 2 * y]], [parts[2 * x, 2 * y + 1], parts[2 * x + 1, 2 * y + 1]]])
for z in range(TOP, LOW - 1, -1):
    for (x, y), h in level.items():
        save(z, x, y, h)
    above = {}
    for (x, y), h in level.items():
        big = above.setdefault((x // 2, y // 2), np.zeros((512, 512)))
        small = np.clip(h, 0, None).reshape(256, 2, 256, 2).mean((1, 3))
        big[(y % 2) * 256 : (y % 2) * 256 + 256, (x % 2) * 256 : (x % 2) * 256 + 256] = small
    level = above
print('highest point', max(p.max() for p in parts.values()))
