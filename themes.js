/* TripTrail CN v2.0 — Themes, map styles, trail styles, studio assets & trip templates.
   Loaded after i18n.js and before effects.js / app.js. */
'use strict';

(function () {
  const AMAP_ROAD_TILES = [1, 2, 3, 4].map(
    n => `https://wprd0${n}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&style=7&x={x}&y={y}&z={z}&ltype=3`
  );
  const AMAP_SAT_TILES = [1, 2, 3, 4].map(
    n => `https://webst0${n}.is.autonavi.com/appmaptile?style=6&x={x}&y={y}&z={z}`
  );

  function rasterSpec(tiles, bg, attribution, maxzoom = 18, minzoom = 0) {
    return {
      version: 8,
      sources: {
        base: {
          type: 'raster',
          tiles,
          tileSize: 256,
          minzoom,
          maxzoom,
          attribution,
        },
      },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': bg } },
        { id: 'base', type: 'raster', source: 'base', paint: { 'raster-fade-duration': 0 } },
      ],
    };
  }

  /* 14 map styles: 9 legacy IDs preserved verbatim + 5 new vlog-ready styles.
     China creative styles use AMap ltype=3 label-free tiles with exact CSS/Canvas
     filters so GCJ-02 geography remains accurate and Canvas city labels stay crisp. */
  const MAP_STYLES = {
    amap: {
      id: 'amap',
      group: 'china',
      labelKey: 'styleAmap',
      dark: false,
      bg: '#dfe8ef',
      filter: '',
      parchment: 0,
      spec: () => rasterSpec(AMAP_ROAD_TILES, '#dfe8ef', '地图 © 高德地图 / AMap', 18, 3),
    },
    'amap-satellite': {
      id: 'amap-satellite',
      group: 'china',
      labelKey: 'styleAmapSat',
      dark: true,
      bg: '#091622',
      filter: 'contrast(1.06) saturate(1.08)',
      parchment: 0,
      spec: () => rasterSpec(AMAP_SAT_TILES, '#091622', '影像 © 高德地图 / AMap', 18, 3),
    },
    'amap-dark': {
      id: 'amap-dark',
      group: 'creative',
      labelKey: 'styleAmapDark',
      dark: true,
      bg: '#0c1118',
      filter: 'invert(100%) hue-rotate(192deg) brightness(0.84) contrast(1.14) saturate(0.72)',
      parchment: 0,
      spec: () => rasterSpec(AMAP_ROAD_TILES, '#0c1118', '地图 © 高德地图 / AMap', 18, 3),
    },
    'amap-vintage': {
      id: 'amap-vintage',
      group: 'creative',
      labelKey: 'styleAmapVintage',
      dark: false,
      bg: '#e7dac2',
      filter: 'sepia(0.62) saturate(0.82) contrast(0.94) brightness(0.95) hue-rotate(-8deg)',
      parchment: 0.28,
      spec: () => rasterSpec(AMAP_ROAD_TILES, '#e7dac2', '地图 © 高德地图 / AMap', 18, 3),
    },
    'amap-ink': {
      id: 'amap-ink',
      group: 'creative',
      labelKey: 'styleAmapInk',
      dark: false,
      bg: '#dde4e2',
      filter: 'grayscale(0.74) contrast(1.06) brightness(1.03) sepia(0.18) hue-rotate(138deg)',
      parchment: 0.16,
      spec: () => rasterSpec(AMAP_ROAD_TILES, '#dde4e2', '地图 © 高德地图 / AMap', 18, 3),
    },
    blueprint: {
      id: 'blueprint',
      group: 'creative',
      labelKey: 'styleBlueprint',
      dark: true,
      bg: '#0b223d',
      filter: 'invert(100%) sepia(100%) hue-rotate(186deg) saturate(2.6) brightness(0.64) contrast(1.25)',
      parchment: 0,
      spec: () => rasterSpec(AMAP_ROAD_TILES, '#0b223d', '地图 © 高德地图 / AMap', 18, 3),
    },
    satellite: {
      id: 'satellite',
      group: 'world',
      labelKey: 'styleEsri',
      dark: true,
      bg: '#06101f',
      filter: 'contrast(1.05) saturate(1.08)',
      parchment: 0,
      spec: () => ({
        version: 8,
        glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
        sources: {
          satellite: {
            type: 'raster',
            tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
            tileSize: 256,
            maxzoom: 18,
            attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
          },
        },
        layers: [
          { id: 'bg', type: 'background', paint: { 'background-color': '#06101f' } },
          { id: 'satellite', type: 'raster', source: 'satellite', paint: { 'raster-fade-duration': 0 } },
        ],
      }),
    },
    'esri-natgeo': {
      id: 'esri-natgeo',
      group: 'world',
      labelKey: 'styleNatGeo',
      dark: false,
      bg: '#d9e3d8',
      filter: 'contrast(1.03) saturate(0.95)',
      parchment: 0.1,
      spec: () => rasterSpec(
        ['https://server.arcgisonline.com/ArcGIS/rest/services/NatGeo_World_Map/MapServer/tile/{z}/{y}/{x}'],
        '#d9e3d8',
        'Map © National Geographic / Esri',
        16,
        0
      ),
    },
    'esri-topo': {
      id: 'esri-topo',
      group: 'world',
      labelKey: 'styleTopo',
      dark: false,
      bg: '#e6eadf',
      filter: '',
      parchment: 0,
      spec: () => rasterSpec(
        ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}'],
        '#e6eadf',
        'Map © Esri World Topo',
        18,
        0
      ),
    },
    'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json': {
      id: 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json',
      group: 'world',
      labelKey: 'styleVoyager',
      dark: false,
      bg: '#f2f0eb',
      filter: '',
      parchment: 0,
      spec: () => 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json',
    },
    'https://tiles.versatiles.org/assets/styles/eclipse/style.json': {
      id: 'https://tiles.versatiles.org/assets/styles/eclipse/style.json',
      group: 'world',
      labelKey: 'styleEclipse',
      dark: true,
      bg: '#0d1320',
      filter: '',
      parchment: 0,
      spec: () => 'https://tiles.versatiles.org/assets/styles/eclipse/style.json',
    },
    'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json': {
      id: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
      group: 'world',
      labelKey: 'styleDark',
      dark: true,
      bg: '#0e1116',
      filter: '',
      parchment: 0,
      spec: () => 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
    },
    'https://tiles.openfreemap.org/styles/liberty': {
      id: 'https://tiles.openfreemap.org/styles/liberty',
      group: 'world',
      labelKey: 'styleLiberty',
      dark: false,
      bg: '#f1eee8',
      filter: '',
      parchment: 0,
      spec: () => 'https://tiles.openfreemap.org/styles/liberty',
    },
    'https://tiles.openfreemap.org/styles/fiord': {
      id: 'https://tiles.openfreemap.org/styles/fiord',
      group: 'world',
      labelKey: 'styleFiord',
      dark: true,
      bg: '#1b2b3d',
      filter: '',
      parchment: 0,
      spec: () => 'https://tiles.openfreemap.org/styles/fiord',
    },
    'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json': {
      id: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
      group: 'world',
      labelKey: 'stylePositron',
      dark: false,
      bg: '#f4f4f4',
      filter: '',
      parchment: 0,
      spec: () => 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
    },
  };

  function getMapStyleMeta(styleId) {
    const m = MAP_STYLES[styleId];
    if (m) return { filter: m.filter || '', bg: m.bg || '#0e1116', parchment: m.parchment || 0, dark: !!m.dark };
    const isDark = /dark|eclipse|fiord|sat|blueprint/i.test(String(styleId || ''));
    return { filter: '', bg: isDark ? '#0e1116' : '#dfe8ef', parchment: 0, dark: isDark };
  }

  function resolveMapStyleSpec(styleId) {
    const m = MAP_STYLES[styleId];
    if (m) return m.spec();
    return styleId;
  }

  const TRAIL_STYLES = [
    { id: 'aurora', labelKey: 'trailAurora' },
    { id: 'comet', labelKey: 'trailComet' },
    { id: 'dash', labelKey: 'trailDash' },
    { id: 'ink', labelKey: 'trailInk' },
    { id: 'track', labelKey: 'trailTrack' },
    { id: 'rainbow', labelKey: 'trailRainbow' },
    { id: 'solid', labelKey: 'trailSolid' },
  ];

  const ACCENT_SWATCHES = [
    '#ff5a3c',
    '#ff8c38',
    '#f5b82e',
    '#c83e37',
    '#00e5ff',
    '#ff6b8b',
    '#34d399',
    '#a78bfa',
  ];

  const THEME_PRESETS = [
    {
      id: 'cinematic',
      thumb: 'assets/themes/cinematic.png',
      nameKey: 'presetCinematic',
      descKey: 'presetCinematicDesc',
      patch: {
        styleCn: 'amap-dark',
        styleGlobal: 'https://tiles.versatiles.org/assets/styles/eclipse/style.json',
        trailStyle: 'aurora',
        accent: '#ff7a3d',
        titleStyle: 'cinematic',
        hudStyle: 'glass',
        pinStyle: 'modern',
        mediaFrame: 'cinema',
        vignette: true,
        letterbox: false,
        ornament: 'none',
        vehiclePack: 'studio',
        glow: true,
        pitch: true,
      },
    },
    {
      id: 'vintage',
      thumb: 'assets/themes/vintage.png',
      nameKey: 'presetVintage',
      descKey: 'presetVintageDesc',
      patch: {
        styleCn: 'amap-vintage',
        styleGlobal: 'esri-natgeo',
        trailStyle: 'dash',
        accent: '#b84a27',
        titleStyle: 'stamp',
        hudStyle: 'editorial',
        pinStyle: 'stamp',
        mediaFrame: 'postcard',
        vignette: true,
        letterbox: false,
        ornament: 'compass',
        vehiclePack: 'studio',
        glow: false,
        pitch: false,
      },
    },
    {
      id: 'ink',
      thumb: 'assets/themes/ink.png',
      nameKey: 'presetInk',
      descKey: 'presetInkDesc',
      patch: {
        styleCn: 'amap-ink',
        styleGlobal: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
        trailStyle: 'ink',
        accent: '#c83e37',
        titleStyle: 'ink',
        hudStyle: 'minimal',
        pinStyle: 'stamp',
        mediaFrame: 'postcard',
        vignette: true,
        letterbox: false,
        ornament: 'seal',
        vehiclePack: 'studio',
        glow: false,
        pitch: false,
      },
    },
    {
      id: 'neon',
      thumb: 'assets/themes/neon.png',
      nameKey: 'presetNeon',
      descKey: 'presetNeonDesc',
      patch: {
        styleCn: 'amap-dark',
        styleGlobal: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
        trailStyle: 'comet',
        accent: '#00e5ff',
        titleStyle: 'cinematic',
        hudStyle: 'glass',
        pinStyle: 'modern',
        mediaFrame: 'cinema',
        vignette: true,
        letterbox: false,
        ornament: 'none',
        vehiclePack: 'studio',
        glow: true,
        pitch: true,
      },
    },
    {
      id: 'pastel',
      thumb: 'assets/themes/pastel.png',
      nameKey: 'presetPastel',
      descKey: 'presetPastelDesc',
      patch: {
        styleCn: 'amap',
        styleGlobal: 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json',
        trailStyle: 'rainbow',
        accent: '#ff6b8b',
        titleStyle: 'minimal',
        hudStyle: 'minimal',
        pinStyle: 'modern',
        mediaFrame: 'polaroid',
        vignette: false,
        letterbox: false,
        ornament: 'none',
        vehiclePack: 'studio',
        glow: true,
        pitch: false,
      },
    },
    {
      id: 'satellite',
      thumb: 'assets/themes/satellite.png',
      nameKey: 'presetSatellite',
      descKey: 'presetSatelliteDesc',
      patch: {
        styleCn: 'amap-satellite',
        styleGlobal: 'satellite',
        trailStyle: 'dash',
        accent: '#f5b82e',
        titleStyle: 'cinematic',
        hudStyle: 'glass',
        pinStyle: 'modern',
        mediaFrame: 'cinema',
        vignette: true,
        letterbox: false,
        ornament: 'compass',
        vehiclePack: 'studio',
        glow: true,
        pitch: true,
      },
    },
  ];

  const STUDIO_VEHICLES = {
    plane:  { src: 'assets/vehicles/plane.png',  baseFacing: 'up',    scale: 1.15 },
    train:  { src: 'assets/vehicles/train.png',  baseFacing: 'right', scale: 1.18 },
    car:    { src: 'assets/vehicles/car.png',    baseFacing: 'right', scale: 1.05 },
    boat:   { src: 'assets/vehicles/boat.png',   baseFacing: 'right', scale: 1.15 },
    camper: { src: 'assets/vehicles/camper.png', baseFacing: 'right', scale: 1.08 },
    bike:   { src: 'assets/vehicles/bike.png',   baseFacing: 'right', scale: 1.05 },
  };

  const OVERLAY_ASSETS = {
    compass: 'assets/overlays/compass-rose.png',
    seal: 'assets/overlays/ink-seal.png',
    parchment: 'assets/overlays/parchment-grain.png',
  };

  const TRIP_TEMPLATES = [
    {
      id: 'classic-cn',
      region: 'cn',
      nameKey: 'tplClassicCn',
      titleZh: '我的中国之旅',
      subtitleZh: '北京 → 西安 → 成都 → 重庆 → 上海',
      titleEn: 'Classic China Journey',
      subtitleEn: 'Beijing → Xi’an → Chengdu → Chongqing → Shanghai',
      stops: [
        { nameZh: '北京', nameEn: 'Beijing', lng: 116.405285, lat: 39.904989, mode: 'train', note: 'Day 1' },
        { nameZh: '西安', nameEn: "Xi'an", lng: 108.948024, lat: 34.263161, mode: 'train', note: 'Day 3' },
        { nameZh: '成都', nameEn: 'Chengdu', lng: 104.065735, lat: 30.659462, mode: 'train', note: 'Day 5' },
        { nameZh: '重庆', nameEn: 'Chongqing', lng: 106.504962, lat: 29.533155, mode: 'train', note: 'Day 7' },
        { nameZh: '上海', nameEn: 'Shanghai', lng: 121.472644, lat: 31.231706, mode: 'plane', note: 'Day 9' },
      ],
    },
    {
      id: 'yunnan',
      region: 'cn',
      nameKey: 'tplYunnan',
      titleZh: '彩云之南秘境环线',
      subtitleZh: '昆明 → 大理 → 丽江 → 香格里拉 → 西双版纳',
      titleEn: 'Yunnan Highland Loop',
      subtitleEn: 'Kunming → Dali → Lijiang → Shangri-La → Xishuangbanna',
      stops: [
        { nameZh: '昆明', nameEn: 'Kunming', lng: 102.712251, lat: 25.040609, mode: 'train', note: 'Day 1' },
        { nameZh: '大理', nameEn: 'Dali', lng: 100.225668, lat: 25.589449, mode: 'train', note: 'Day 2' },
        { nameZh: '丽江', nameEn: 'Lijiang', lng: 100.233026, lat: 26.872108, mode: 'train', note: 'Day 4' },
        { nameZh: '香格里拉', nameEn: 'Shangri-La', lng: 99.706463, lat: 27.826853, mode: 'car', note: 'Day 6' },
        { nameZh: '西双版纳', nameEn: 'Xishuangbanna', lng: 100.797941, lat: 22.001724, mode: 'plane', note: 'Day 8' },
      ],
    },
    {
      id: 'altay',
      region: 'cn',
      nameKey: 'tplAltay',
      titleZh: '北疆阿勒泰自驾',
      subtitleZh: '乌鲁木齐 → 赛里木湖 → 伊宁 → 喀纳斯 → 阿勒泰',
      titleEn: 'Northern Xinjiang Road Trip',
      subtitleEn: 'Urumqi → Sayram Lake → Yining → Kanas → Altay',
      stops: [
        { nameZh: '乌鲁木齐', nameEn: 'Urumqi', lng: 87.617733, lat: 43.792818, mode: 'car', note: 'Day 1' },
        { nameZh: '赛里木湖', nameEn: 'Sayram Lake', lng: 81.1965, lat: 44.5961, mode: 'car', note: 'Day 2' },
        { nameZh: '伊宁', nameEn: 'Yining', lng: 81.317946, lat: 43.92186, mode: 'car', note: 'Day 4' },
        { nameZh: '喀纳斯', nameEn: 'Kanas', lng: 87.0329, lat: 48.7244, mode: 'car', note: 'Day 6' },
        { nameZh: '阿勒泰', nameEn: 'Altay', lng: 88.13963, lat: 47.848393, mode: 'car', note: 'Day 8' },
      ],
    },
    {
      id: 'west-sichuan',
      region: 'cn',
      nameKey: 'tplWestSichuan',
      titleZh: '川西 318 景观大道',
      subtitleZh: '成都 → 康定 → 新都桥 → 理塘 → 稻城亚丁',
      titleEn: 'West Sichuan G318',
      subtitleEn: 'Chengdu → Kangding → Xinduqiao → Litang → Yading',
      stops: [
        { nameZh: '成都', nameEn: 'Chengdu', lng: 104.065735, lat: 30.659462, mode: 'camper', note: 'Day 1' },
        { nameZh: '康定', nameEn: 'Kangding', lng: 101.963815, lat: 30.050663, mode: 'camper', note: 'Day 2' },
        { nameZh: '新都桥', nameEn: 'Xinduqiao', lng: 101.4882, lat: 30.0566, mode: 'camper', note: 'Day 3' },
        { nameZh: '理塘', nameEn: 'Litang', lng: 100.2698, lat: 29.9968, mode: 'camper', note: 'Day 4' },
        { nameZh: '稻城亚丁', nameEn: 'Daocheng Yading', lng: 100.3405, lat: 28.4316, mode: 'camper', note: 'Day 5' },
      ],
    },
    {
      id: 'kansai',
      region: 'global',
      nameKey: 'tplKansai',
      titleZh: '日本关西漫游',
      subtitleZh: '大阪 → 奈良 → 京都 → 宇治 → 神户',
      titleEn: 'Kansai Japan Spring',
      subtitleEn: 'Osaka → Nara → Kyoto → Uji → Kobe',
      stops: [
        { nameZh: '大阪', nameEn: 'Osaka', lng: 135.5023, lat: 34.6937, mode: 'train', note: 'Day 1' },
        { nameZh: '奈良', nameEn: 'Nara', lng: 135.8048, lat: 34.6851, mode: 'train', note: 'Day 2' },
        { nameZh: '京都', nameEn: 'Kyoto', lng: 135.7681, lat: 35.0116, mode: 'train', note: 'Day 3' },
        { nameZh: '宇治', nameEn: 'Uji', lng: 135.8005, lat: 34.8893, mode: 'train', note: 'Day 5' },
        { nameZh: '神户', nameEn: 'Kobe', lng: 135.1955, lat: 34.6901, mode: 'boat', note: 'Day 6' },
      ],
    },
  ];

  const loadedAssets = {
    vehicles: {},
    overlays: {},
    ready: false,
    promise: null,
  };

  function loadImg(src) {
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function preloadStudioAssets() {
    if (loadedAssets.promise) return loadedAssets.promise;
    const tasks = [];
    for (const [k, meta] of Object.entries(STUDIO_VEHICLES)) {
      tasks.push(loadImg(meta.src).then(img => { if (img) loadedAssets.vehicles[k] = img; }));
    }
    for (const [k, src] of Object.entries(OVERLAY_ASSETS)) {
      tasks.push(loadImg(src).then(img => { if (img) loadedAssets.overlays[k] = img; }));
    }
    loadedAssets.promise = Promise.all(tasks).then(() => {
      loadedAssets.ready = true;
      return loadedAssets;
    });
    return loadedAssets.promise;
  }

  window.TRIPTRAIL_THEMES = {
    MAP_STYLES,
    TRAIL_STYLES,
    THEME_PRESETS,
    ACCENT_SWATCHES,
    STUDIO_VEHICLES,
    OVERLAY_ASSETS,
    TRIP_TEMPLATES,
    assets: loadedAssets,
    getMapStyleMeta,
    resolveMapStyleSpec,
    preloadStudioAssets,
  };
})();
