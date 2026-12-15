# 宝可梦图鉴 · 网页版（静态 + PWA）

无需后端服务器：全部数据已预导出为 JSON，纯前端完成搜索、属性/世代筛选、排序与分页。
可作为**静态网站**部署到任意托管（Vercel / Cloudflare Pages / GitHub Pages / 对象存储），
或通过 Service Worker「添加到主屏幕」，**离线也能浏览**已加载过的内容。

这是 [pokedex-local](https://github.com/qqchenkaiyu/pokedex-local)（本地 Python 服务版）的静态化产物，功能一致。

## 目录结构

```
pokedex-web/
├─ index.html              # 页面骨架
├─ app.js                  # 前端逻辑（客户端过滤/排序/分页 + 按需加载详情）
├─ style.css               # 样式（暗色主题、属性配色、响应式）
├─ manifest.webmanifest    # PWA 清单（可安装、主题色、图标）
├─ sw.js                   # Service Worker（应用外壳预缓存 + 详情/媒体运行时缓存）
├─ favicon.svg
├─ icons/                  # PWA 图标（192 / 512 / maskable / apple-touch）
├─ data/
│  ├─ meta.json            # 属性、世代、统计
│  ├─ pokemon.json         # 1025 条摘要（列表与搜索用，约 0.5 MB）
│  └─ details/<id>.json    # 每只完整详情，按需加载（共 1025 个）
└─ build/
   └─ export_static.py     # 数据再生成脚本（见下）
```

> 立绘与叫声不放本仓库，而是直接引用 [PokeAPI/sprites](https://github.com/PokeAPI/sprites) 与 [PokeAPI/cries](https://github.com/PokeAPI/cries) 的远程地址，由 Service Worker 首次访问后缓存到本地。

## 本地预览

任意静态服务器均可，例如：

```powershell
cd pokedex-web
python -m http.server 8000
# 打开 http://127.0.0.1:8000/
```

Service Worker 需要 `http://localhost` / `127.0.0.1` 或 HTTPS 才生效。

## 部署

**Vercel**：项目根目录即静态站点，framework 选 “Other”，build 命令留空，输出目录 `.`。
**Cloudflare Pages / Netlify**：同理，直接指向本目录，无构建步骤。
**GitHub Pages**：推送到仓库后开启 Pages（若仓库为 Private，需付费计划或改为 Public）。

## 重新生成数据

`data/` 由本地 SQLite 数据库导出。数据或字段有更新时，在**原始项目**（含 `data/pokedex.db` 与 `app.py`）里运行：

```powershell
python etl/export_static.py --out <本仓库路径>
```

它会重写 `data/`、`style.css`、`favicon.svg`、`icons/`。若只需更新媒体链接，重跑原项目 ETL 后再导出即可。

## 说明

- 宝可梦及相关名称、形象、音频版权归任天堂 / 宝可梦公司 / GAME FREAK；数据来自公开的 [PokéAPI](https://pokeapi.co)，本项目仅供个人学习与展示，请勿商用。
