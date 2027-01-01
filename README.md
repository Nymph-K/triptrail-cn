# TripTrail CN

<p align="center">
  <b>中文</b> · <a href="#english">English</a>
</p>

<p align="center">
  Turn a trip into a cinematic animated map vlog, right in the browser.<br/>
  A Chinese-first studio fork of <a href="https://github.com/Fangyuan025/triptrail">Fangyuan025/triptrail</a>.
</p>

<p align="center">
  <a href="https://github.com/Nymph-K/triptrail-cn"><b>本项目仓库 · Nymph-K/triptrail-cn</b></a> ·
  <a href="https://github.com/Nymph-K/triptrail-cn/releases/latest"><b>下载最新 Release</b></a> ·
  <a href="https://github.com/Fangyuan025/triptrail"><b>原项目 · Fangyuan025/triptrail</b></a>
</p>

![TripTrail CN v2.0 界面](assets/preview-cn.png)

> 这是一个独立增强版，不是原项目的官方分支。原项目版权归 Fangyuan Lin 所有；本仓库继续使用与原项目相同的 MIT 协议。

---

## 中文

### 项目简介

**TripTrail CN v2.0** 是一个零构建、纯前端驱动的旅行 Vlog 地图动画工作室。只需选择途经点、套用一套电影感主题，即可一键生成带有 3D 航线抬升、动态光轨、AI 插画交通工具、实时里程表 HUD、照片卡片叠放与片尾数据卡的高清旅行地图视频（最高 **60fps MP4 / WebM**），同时支持高清 **PNG 封面截图**导出。

### v2.0 核心亮点

- **一键电影感主题画廊（6 套 AI 艺术封面）**
  - 电影纪实（暗夜黑金 · 极光流光）
  - 复古羊皮卷（手绘航海 · 黄铜罗盘邮票）
  - 国风山水（水墨青绿 · 朱砂印章）
  - 赛博霓虹（暗夜青蓝 · 彗星粒子拖尾）
  - 日系清新（柔和马卡龙 · 彩虹丝带 + 拍立得）
  - 航拍探索（真实卫星 · 琥珀虚线航线）
- **15 种地图样式**
  - 中国底图：高德路网、高德卫星
  - **创意滤镜地图（基于高德无标注底图，GCJ-02 精准对齐）**：暗夜黑金、复古羊皮卷、水墨青绿、建筑蓝图（Cyanotype）
  - 世界底图：Esri 卫星、**Esri 国家地理**、**Esri 地形山影**、Voyager、Eclipse、Dark Matter、Liberty、Fiord、Positron
- **7 种动态路线行进风格 + 3D 航线抬升**
  - 极光流光（aurora）、霓虹彗星粒子（comet）、经典航线虚线（dash）、墨迹手绘笔触（ink）、铁轨双轨（带动态箭头）、彩虹渐变丝带、**基础实线（纯色无特效）**
  - 特效模式下飞机航段自动呈现地面投影虚线与 3D 抛物线抬升；基础实线模式为完全扁平纯色线条
- **防空白块 & 防层级突变引擎（v2.1）**
  - 3 种地图缩放策略：**巡航统一级别（默认）** / **全程锁定同级** / 逐段自适应缩放，避免跨瓦片层级带来的路网突变
  - 播放前自动预加载全时间轴（含缩放过渡层）沿途瓦片，地图缓存扩容至 `8192`，城市标注随缩放平滑淡入淡出
- **AI 艺术插画交通工具图标包 & 装饰素材**
  - 内置俯视喷气客机、中国高铁复兴号、复古旅行自行车、黄铜罗盘（随镜头旋转）、羊皮卷纹理，以及 SUV、房车、游船与朱砂山水印章
  - 仍保留每段自定义上传（PNG/SVG/JPG/GIF/ICO/Emoji）与分交通方式默认图标（优先级：单段自定义 > 方式默认 > AI 插画包 / 极简矢量）
- **全新四标签工作室界面 + 交互时间轴**
  - `行程 / 风格 / 素材 / 导出` 四大清晰标签页，配备 8 个推荐主题色板
  - 底部升级为带分段色块的**交互式时间轴**：支持播放、**暂停 / 继续**、任意拖动进度跳转、实时时间码与右上角总里程统计
  - 新增**一键导出高清封面 PNG 截图**
- **电影级包装与氛围**
  - 4 种片头动画（电影暗角淡入、复古旅行徽章、水墨卷轴印章、左下角极简字幕）
  - 3 种行进仪表盘 HUD（毛玻璃进度条+实时里程表、极简底部胶囊、纪录片风+右上里程）
  - 3 种途经点样式（现代毛玻璃胶囊、复古火漆邮戳、极简光环文字），**自动避让防重叠、不越界裁剪**
  - 3 种照片卡片边框（全画幅圆角电影卡、经典拍立得、复古明信片邮戳）+ **Ken Burns 缓推缩放** + 平滑入退场
  - **片尾旅程数据卡**（总里程数字滚动、途经站数、交通方式汇总）
  - 电影暗角、2.35:1 电影黑边、动态航拍偏航、21:9 超宽电影画幅
- **效率与易用性升级**
  - 5 条快速行程模板（经典中国五城、彩云之南环线、北疆阿勒泰自驾、川西 318、日本关西漫游）
  - 途经点备注标签（如 `Day 1`）
  - 撤销 / 重做（`Ctrl+Z` / `Ctrl+Shift+Z`）
  - 拖放支持：直接把照片/视频拖到途经点卡片，或把 `.triptrail.json` / GPX / KML / GeoJSON 拖到舞台
  - 背景音乐音量滑块（同步预览与离线 AAC 混音）
  - 基于标题和日期的安全导出文件名
- **既有核心能力完整保留并修复 15 个 Bug**
  - 离线中国地点库（3,200 城市/区县 + 522 景点，支持中文/拼音/英文搜索）、分级城市标注、省市边界
  - 自定义地点增删改查 & UTF-8 JSON 导入导出
  - 每段独立时长（1–120 秒）、多媒体混排（图片/GIF/视频/Live Photo）、拖动排序、动态时长完整播放
  - `.triptrail.json` 项目配置（v3，完全兼容 v1/v2），资源以绝对路径链接保存并通过本地只读 `/api/fs/*` 恢复
  - 修复文件浏览器上级目录、默认图标路径绑定、中国模式风格重置、光晕开关重载、Blob URL 泄漏、并发播放竞态、WebCodecs 释放、OSRM 超时缓存、60fps 实时录制等 15 项问题

### 快速开始

需要 Node.js 18+，无需安装 npm 依赖：

```bash
git clone https://github.com/Nymph-K/triptrail-cn.git
cd triptrail-cn
npm start
```

打开 **http://127.0.0.1:8742**（端口占用时可用 `$env:PORT=8743; npm start`）。

### 测试与校验

```bash
npm test              # 运行核心逻辑、主题完整性与 i18n 自动化测试
npm run check:i18n    # 检查中英文文案覆盖率
```

### 目录结构

```text
index.html          四标签工作室界面与交互时间轴
style.css           暗色影视工作室样式
i18n.js             中英文完整文案（364 键）
themes.js           15 种地图样式、6 套主题预设、6 种路线风格、5 条模板
effects.js          Canvas 2D 电影级特效引擎（光轨/3D 航线/HUD/片头/片尾/边框/氛围）
app.js              主程序（地图、路线、搜索、撤销重做、拖放、时间轴、媒体、导出）
server.mjs          零依赖静态服务器 + 仅本机只读 /api/fs/* 资源接口
assets/themes/      6 张 AI 生成主题预设封面
assets/vehicles/    6 张透明背景 AI/矢量交通工具插画
assets/overlays/    黄铜罗盘、朱砂印章、羊皮卷纹理
tests/core.test.mjs Node 内置自动化测试套件
data/               中国城市、景点、省市县边界数据
vendor/             本地 MapLibre GL 与 MP4 muxer
scripts/            数据构建与 i18n 检查脚本
```

---

## English

### Overview

**TripTrail CN v2.0** is a zero-build, browser-only travel vlog map animation studio. Pick stops, click a cinematic theme preset, and export smooth **60fps MP4 / WebM** map videos (or HD **PNG cover snapshots**) featuring 3D flight arcs, glowing trails, AI-crafted vehicle illustrations, live odometer HUDs, Ken Burns photo stacks, and animated outro summary cards.

### What's New in v2.0

- **6 One-Click Theme Presets** (with bespoke AI-generated preview covers): Cinematic, Vintage Atlas, Ink Wash, Cyber Neon, Pastel Journal, Aerial Explorer.
- **15 Map Styles**: AMap road & satellite, **4 GCJ-02 accurate creative filter maps** (Dark Gold, Vintage Parchment, Ink Wash, Blueprint), Esri World Imagery / **NatGeo** / **World Topo**, Voyager, Eclipse, Dark Matter, Liberty, Fiord, Positron.
- **7 Animated Route Trail Styles + 3D Flight Arc Lift**: Aurora ribbon, Neon Comet particles, Explorer Dash, Calligraphy Ink Brush, Railway Track (with animated chevrons), Rainbow Spectrum, and **Basic Solid Line** (flat solid color, no glow/gradient/particles/lift).
- **Zero-Pop Zoom & Timeline Tile Prewarming (v2.1)**: Choose between **Unified Cruise Level** (default, keeps legs inside one integer tile pyramid), **Locked Single Level**, or Dynamic Per-Leg Zoom; preloads tiles across the full timeline (including zoom transitions) with an `8192` tile cache and smooth city label fade-in.
- **AI Studio Vehicle Pack & Overlays**: Top-down jetliner, CRH high-speed train, touring bike, rotating antique compass rose, parchment grain, plus SUV, camper, ferry, and cinnabar mountain seal stamp.
- **Redesigned 4-Tab Studio UI & Interactive Timeline**: `Route / Style / Assets / Export` tabs, colored segment scrubber with Play / **Pause / Resume**, seekable preview, live distance badge, and **HD PNG Snapshot** export.
- **Cinematic Packaging**: 4 animated title styles, 3 live HUD telemetry styles, 3 collision-free waypoint pin styles, 3 photo card frames with **Ken Burns slow zoom**, animated **Outro Summary Card**, vignette, 2.35:1 letterbox, dynamic camera sway, 21:9 ultrawide aspect ratio.
- **Productivity**: 5 quick trip templates, per-stop notes (`Day 1`), Undo/Redo (`Ctrl+Z` / `Ctrl+Shift+Z`), drag-and-drop media onto stops and config/GPX/KML/GeoJSON onto the stage, music volume slider, sanitized output filenames.
- **15 Bug Fixes + Automated Tests**: Fixed file browser parent nav, default icon path linking, offline icon path retention, China-mode style reset, glow toggle reload, Blob URL leaks, concurrent `play()` race, waypoint/city label overlap, 60fps realtime recording, numeric input clamping, stray start dot, OSRM timeout/cache, duplicate filename resolution, arrival heading snap, and WebCodecs cleanup. Run `npm test` to execute the zero-dependency Node test suite.

### Quick Start

Requires Node.js 18+.

```bash
git clone https://github.com/Nymph-K/triptrail-cn.git
cd triptrail-cn
npm start
```

Open **http://127.0.0.1:8742**.

### Notes & Limitations

- China coordinates use GCJ-02; WGS-84 satellite maps may show slight offsets.
- Train routes follow ground corridors (no public railway routing API).
- MP4 offline export requires WebCodecs (latest Chrome/Edge); trips with video/Live media automatically use realtime recording.
- Map tiles and POI data belong to their respective providers; verify terms before commercial use.

### License / 许可证

MIT — same as the original [Fangyuan025/triptrail](https://github.com/Fangyuan025/triptrail). Original copyright © Fangyuan Lin.
