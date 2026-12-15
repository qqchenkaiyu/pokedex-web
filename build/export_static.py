#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
静态导出脚本：把 data/pokedex.db 导出成可直接托管的纯前端站点数据。
产物（默认写到项目根目录的 pokedex-web/）：
  data/meta.json          属性、世代、统计（对应 /api/meta）
  data/pokemon.json       全部宝可梦摘要（供前端本地搜索/筛选/排序/分页）
  data/details/<id>.json  每只完整详情（对应 /api/pokemon/<id>，按需加载）
  style.css / favicon.svg 复制自 web/
  icons/*.png            PWA 图标（程序生成）
媒体（立绘/叫声）一律转成 PokéAPI 远程 CDN 地址，静态站不托管大文件。

用法： python etl/export_static.py [--out pokedex-web]
依赖： 仅标准库 + Pillow（生成图标；无 Pillow 则跳过图标）。
"""
import argparse
import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import app  # noqa: E402  复用其 db_connect / api_meta / api_detail 保证契约一致

WEB_DIR = ROOT / "web"
IMG_TPL = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/{id}.png"
CRY_TPL = "https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/{id}.ogg"
_img_re = re.compile(r"^images/(\d+)\.png$")
_cry_re = re.compile(r"^cries/(\d+)\.ogg$")


def to_remote(v):
    """把本地媒体路径换成远程 CDN 地址；已是 http 或空的保持原样。"""
    if not v or not isinstance(v, str) or v.startswith("http"):
        return v
    m = _img_re.match(v)
    if m:
        return IMG_TPL.format(id=m.group(1))
    m = _cry_re.match(v)
    if m:
        return CRY_TPL.format(id=m.group(1))
    return v


def deep_media(obj):
    """递归把 artwork/cry 字段转远程。"""
    if isinstance(obj, dict):
        for k, val in obj.items():
            if k in ("artwork", "cry") and isinstance(val, str):
                obj[k] = to_remote(val)
            else:
                deep_media(val)
    elif isinstance(obj, list):
        for it in obj:
            deep_media(it)
    return obj


def dumps(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"))


def build_list(con):
    rows = con.execute(
        """SELECT id, name_zh, name_en, name_ja, generation_id, total,
                  hp, attack, defense, sp_attack, sp_defense, speed,
                  is_legendary, is_mythical, artwork
           FROM species ORDER BY id"""
    ).fetchall()
    items = [dict(r) for r in rows]
    type_map = app.fetch_types_for(con, [it["id"] for it in items])
    ab_rows = con.execute(
        """SELECT pa.species_id, a.name_zh, a.name_en
           FROM pokemon_abilities pa JOIN abilities a ON a.id = pa.ability_id
           ORDER BY pa.species_id, pa.slot"""
    ).fetchall()
    ab_map = {}
    for r in ab_rows:
        ab_map.setdefault(r["species_id"], []).append((r["name_zh"], r["name_en"]))
    for it in items:
        it["types"] = type_map.get(it["id"], [])
        ab = ab_map.get(it["id"], [])
        it["a_zh"] = [x[0] for x in ab]
        it["a_en"] = [x[1] for x in ab]
        it["artwork"] = to_remote(it["artwork"])
    return items


def make_icons(out: Path):
    try:
        from PIL import Image, ImageDraw
    except Exception:  # noqa: BLE001
        print("  ! 未安装 Pillow，跳过图标生成（manifest 仍指向 SVG）")
        return
    icons = out / "icons"
    icons.mkdir(parents=True, exist_ok=True)

    def ball(size, bg=None, pad=0):
        img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        if bg:
            d.rectangle([0, 0, size, size], fill=bg)
        s = size * (1 - 2 * pad) / 100.0
        cx = cy = size / 2
        r = 42 * s
        top = (255, 203, 5, 255)     # #ffcb05
        bot = (238, 242, 255, 255)   # #eef2ff
        line = (11, 16, 34, 255)     # #0b1022
        # 上半 / 下半
        d.pieslice([cx - r, cy - r, cx + r, cy + r], 180, 360, fill=top)
        d.pieslice([cx - r, cy - r, cx + r, cy + r], 0, 180, fill=bot)
        d.rectangle([cx - r, cy - 6 * s, cx + r, cy + 6 * s], fill=line)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=line, width=int(6 * s))
        dr = 15 * s
        d.ellipse([cx - dr, cy - dr, cx + dr, cy + dr], fill=bot, outline=line, width=int(6 * s))
        d.ellipse([cx - 5 * s, cy - 5 * s, cx + 5 * s, cy + 5 * s], fill=line)
        return img

    ball(192).save(icons / "icon-192.png")
    ball(512).save(icons / "icon-512.png")
    ball(512, bg=(11, 16, 34, 255), pad=0.12).save(icons / "icon-maskable-512.png")
    ball(180).save(icons / "apple-touch-icon.png")
    print("  ✓ 已生成 PWA 图标 (icons/*.png)")


def main():
    ap = argparse.ArgumentParser(description="导出静态站点数据")
    ap.add_argument("--out", default=str(ROOT / "pokedex-web"), help="输出目录")
    args = ap.parse_args()
    out = Path(args.out)
    data = out / "data"
    (data / "details").mkdir(parents=True, exist_ok=True)

    con = app.db_connect()
    ids = [r[0] for r in con.execute("SELECT id FROM species ORDER BY id")]

    print(f"① 导出 meta.json …")
    meta = app.api_meta(con)
    (data / "meta.json").write_text(dumps(meta), encoding="utf-8")

    print(f"② 导出 pokemon.json（{len(ids)} 条摘要）…")
    items = build_list(con)
    (data / "pokemon.json").write_text(dumps(items), encoding="utf-8")

    print(f"③ 导出 details/<id>.json …")
    for n, pid in enumerate(ids, 1):
        d = app.api_detail(con, pid)
        deep_media(d)
        (data / "details" / f"{pid}.json").write_text(dumps(d), encoding="utf-8")
        if n % 200 == 0 or n == len(ids):
            print(f"   {n}/{len(ids)}")

    print(f"④ 复制静态资源 …")
    shutil.copyfile(WEB_DIR / "style.css", out / "style.css")
    if (WEB_DIR / "favicon.svg").exists():
        shutil.copyfile(WEB_DIR / "favicon.svg", out / "favicon.svg")
    make_icons(out)

    con.close()

    total = sum(f.stat().st_size for f in data.rglob("*.json"))
    print(f"\n完成：{out}")
    print(f"data/ 合计约 {total/1024/1024:.1f} MB（{len(ids)} 个详情文件）")


if __name__ == "__main__":
    main()
