import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadI18n() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'i18n.js'), 'utf8'), ctx);
  return ctx.window.TRIPTRAIL_I18N;
}

function loadThemes() {
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'themes.js'), 'utf8'), ctx);
  return ctx.window.TRIPTRAIL_THEMES;
}

function loadPureAppHelpers(fsEnabled = false) {
  const src = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const noop = () => {};
  const stubEl = () => ({
    value: '', checked: false, textContent: '', innerHTML: '', dataset: {}, style: {},
    classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
    addEventListener: noop, setAttribute: noop, removeAttribute: noop,
    querySelector: () => stubEl(), querySelectorAll: () => [],
    appendChild: noop, click: noop, blur: noop, focus: noop, select: noop,
    getBoundingClientRect: () => ({ width: 800, height: 450, left: 0, top: 0 }),
  });
  const doc = {
    documentElement: { lang: 'zh-CN', style: { setProperty: noop } },
    body: { dataset: {}, classList: { add: noop, remove: noop, toggle: noop } },
    title: '', hidden: false, activeElement: null,
    querySelector: () => stubEl(),
    querySelectorAll: () => [],
    createElement: () => stubEl(),
    addEventListener: noop,
  };
  const ctx = {
    window: {
      TRIPTRAIL_I18N: loadI18n(),
      TRIPTRAIL_THEMES: loadThemes(),
      TRIPTRAIL_FX: {},
      devicePixelRatio: 1,
      addEventListener: noop,
      matchMedia: () => ({ matches: false }),
    },
    document: doc,
    localStorage: { getItem: () => null, setItem: noop },
    navigator: { userAgent: 'node-test' },
    fetch: async () => ({ ok: false, json: async () => ({}) }),
    Image: class { constructor() { this.complete = true; this.naturalWidth = 100; this.naturalHeight = 100; } },
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: noop },
    console,
    Math, Number, String, Array, Object, Set, Map, Date, JSON, Promise, RegExp, Error,
    setTimeout: () => 0, clearTimeout: noop, requestAnimationFrame: () => 0,
    performance: { now: () => 0 },
    btoa: s => Buffer.from(s, 'binary').toString('base64'),
    unescape, encodeURIComponent, decodeURIComponent, parseFloat, parseInt, isFinite,
  };
  // Prevent DOM boot() from starting MapLibre inside Node
  const patched = src.replace(/\nboot\(\);\s*$/, '\n');
  vm.createContext(ctx);
  vm.runInContext(patched, ctx);
  vm.runInContext(`FS.enabled = ${fsEnabled ? 'true' : 'false'}; FS.token = 'tok';`, ctx);
  return ctx;
}

test('i18n dictionaries have zero missing keys across zh and en', () => {
  const d = loadI18n();
  const files = ['index.html', 'app.js', 'themes.js', 'effects.js'];
  const used = new Set();
  for (const name of files) {
    const text = fs.readFileSync(path.join(ROOT, name), 'utf8');
    if (name === 'index.html') {
      for (const m of text.matchAll(/data-i18n(?:-placeholder|-title|-aria-label|-label)?="([^"]+)"/g)) used.add(m[1]);
    } else {
      for (const m of text.matchAll(/(?<![A-Za-z0-9_])(?:t|tFn)\('([^']+)'/g)) used.add(m[1]);
      for (const m of text.matchAll(/(?:labelKey|nameKey|descKey):\s*'([^']+)'/g)) used.add(m[1]);
    }
  }
  for (const lang of ['zh', 'en']) {
    const missing = [...used].filter(k => !(k in d[lang]));
    assert.deepEqual(missing, [], `Missing ${lang} keys: ${missing.join(', ')}`);
  }
});

test('themes.js presets reference valid styles, trail styles, hex accents, and existing asset files', () => {
  const themes = loadThemes();
  const trailIds = new Set(themes.TRAIL_STYLES.map(s => s.id));
  assert.ok(themes.THEME_PRESETS.length >= 6);
  for (const p of themes.THEME_PRESETS) {
    assert.ok(fs.existsSync(path.join(ROOT, p.thumb)), `Missing preset thumb: ${p.thumb}`);
    assert.ok(p.patch.styleCn in themes.MAP_STYLES, `Invalid styleCn: ${p.patch.styleCn}`);
    assert.ok(p.patch.styleGlobal in themes.MAP_STYLES, `Invalid styleGlobal: ${p.patch.styleGlobal}`);
    assert.ok(trailIds.has(p.patch.trailStyle), `Invalid trailStyle: ${p.patch.trailStyle}`);
    assert.match(p.patch.accent, /^#[0-9a-f]{6}$/i);
  }
  for (const [k, v] of Object.entries(themes.STUDIO_VEHICLES)) {
    assert.ok(fs.existsSync(path.join(ROOT, v.src)), `Missing studio vehicle PNG for ${k}: ${v.src}`);
  }
  for (const [k, src] of Object.entries(themes.OVERLAY_ASSETS)) {
    assert.ok(fs.existsSync(path.join(ROOT, src)), `Missing overlay PNG for ${k}: ${src}`);
  }
});

test('legTravelDurationMs handles explicit clamping (1-120s) and auto pace scaling', () => {
  const ctx = loadPureAppHelpers();
  assert.equal(ctx.legTravelDurationMs({ to: { legDuration: 3.5 }, dist: 500 }), 3500);
  assert.equal(ctx.legTravelDurationMs({ to: { legDuration: 0.2 }, dist: 500 }), 1000);
  assert.equal(ctx.legTravelDurationMs({ to: { legDuration: 999 }, dist: 500 }), 120000);
  const slow = vm.runInContext('settings.pace = 0.5; legTravelDurationMs({ to: {}, dist: 1000 });', ctx);
  const fast = vm.runInContext('settings.pace = 2.0; legTravelDurationMs({ to: {}, dist: 1000 });', ctx);
  assert.ok(slow > fast, 'slower pace should produce longer duration');
});

test('mediaTimingFor gives first card full display time and last card zero transition', () => {
  const ctx = loadPureAppHelpers();
  const stop = {
    mediaInterval: 3,
    media: [
      { kind: 'image' },
      { kind: 'video', duration: 6000 },
      { kind: 'image' },
    ],
  };
  const slots = ctx.mediaTimingFor(stop);
  assert.equal(slots.length, 3);
  assert.equal(slots[0].display, 3000);
  assert.ok(slots[0].transition > 0);
  assert.equal(slots[0].duration, slots[0].display + slots[0].transition);
  assert.equal(slots[1].display, 6000);
  assert.equal(slots[2].display, 3000);
  assert.equal(slots[2].transition, 0);
});

test('visibleWaypointCount reveals all while editing and clamps during playback', () => {
  const ctx = loadPureAppHelpers();
  vm.runInContext('anim.playing = false;', ctx);
  assert.equal(ctx.visibleWaypointCount(), 5);
  vm.runInContext('anim.playing = true; anim.reached = 2;', ctx);
  assert.equal(ctx.visibleWaypointCount(), 2);
  vm.runInContext('anim.reached = 99;', ctx);
  assert.equal(ctx.visibleWaypointCount(), 5);
  vm.runInContext('anim.reached = -1;', ctx);
  assert.equal(ctx.visibleWaypointCount(), 0);
});

test('deserializeDefaultIcons migrates legacy icon and preserves path when FS is offline', () => {
  const ctx = loadPureAppHelpers(false);
  const legacy = { kind: 'emoji', emoji: '🚀', size: 52, baseFacing: 'up', autoFlip: false, rotate: true };
  const migrated = ctx.deserializeDefaultIcons(null, legacy);
  assert.equal(migrated.plane.emoji, '🚀');
  assert.equal(migrated.train.emoji, '🚀');

  const withPath = ctx.deserializeDefaultIcons({
    car: { kind: 'image', name: 'car.png', path: 'C:\\icons\\car.png', dataUrl: 'data:image/png;base64,AA==', size: 60 },
  });
  assert.equal(withPath.car.path, 'C:\\icons\\car.png');
  assert.equal(withPath.car.size, 60);
});

test('customIconTransform mirrors side-view art upright and rotates up-facing art freely', () => {
  const ctx = loadPureAppHelpers();
  const legWest = { from: { lng: 120, lat: 30 }, to: { lng: 110, lat: 30 } };
  const legEast = { from: { lng: 110, lat: 30 }, to: { lng: 120, lat: 30 } };

  const sideFlip = ctx.customIconTransform({ baseFacing: 'right', autoFlip: true, rotate: false }, legWest, 270);
  assert.equal(sideFlip.flip, true);
  assert.equal(sideFlip.rotation, 0);

  const sideRot = ctx.customIconTransform({ baseFacing: 'left', autoFlip: true, rotate: true }, legEast, 80);
  assert.equal(sideRot.flip, true);
  assert.ok(Math.abs(sideRot.rotation) <= 90, 'side-view rotation must stay upright within ±90°');

  const upRot = ctx.customIconTransform({ baseFacing: 'up', autoFlip: false, rotate: true }, legEast, 135);
  assert.equal(upRot.flip, false);
  assert.equal(upRot.rotation, 135);
});

test('solid trail style exists in themes.js and app.js', () => {
  const themes = loadThemes();
  assert.ok(themes.TRAIL_STYLES.some(s => s.id === 'solid'), 'themes.js must include solid trail style');
  const ctx = loadPureAppHelpers();
  assert.equal(vm.runInContext("TRAIL_STYLE_IDS.includes('solid')", ctx), true);
});

test('computeUnifiedBandZoom anchors at N + 0.25 keeping unified motion in one tile band', () => {
  const ctx = loadPureAppHelpers();
  for (const inputs of [[4.1, 4.9, 5.8], [3.0, 3.2], [6.8, 7.2, 8.9], [11.5]]) {
    const z = ctx.computeUnifiedBandZoom(inputs, 3.0);
    const n = Math.floor(z);
    assert.equal(z, n + 0.25);
    assert.ok(z - 0.10 > n && z + 0.15 < n + 0.5, `band motion [${z - 0.10}, ${z + 0.15}] must stay in (${n}, ${n + 0.5})`);
  }
});

test('buildTimeline enforces locked and unified camera zoom modes', () => {
  const ctx = loadPureAppHelpers();
  vm.runInContext(`
    map = {
      getCanvas: () => ({ clientWidth: 1280, clientHeight: 720 }),
      cameraForBounds: () => ({ center: { lng: 110, lat: 34 }, zoom: 4.1 }),
      getCenter: () => ({ lng: 110, lat: 34 }),
      getZoom: () => 4.1,
    };
    maplibregl = {
      LngLatBounds: class { extend() {} },
      LngLat: { convert: c => c },
    };
    anim.fullCoords = [[116.4, 39.9], [108.9, 34.2], [104.0, 30.6]];
    anim.legs = [
      { from: stops[0], to: stops[1], modeKey: 'train', pf0: 0, pf1: 0.5, zoom: 5.8, dist: 900 },
      { from: stops[1], to: stops[2], modeKey: 'train', pf0: 0.5, pf1: 1, zoom: 6.4, dist: 600 },
    ];
    anim.mcum = [0, 0.5, 1];
    anim.mtotal = 1;
    settings.cameraZoom = 'locked';
  `, ctx);
  const lockedTl = vm.runInContext('buildTimeline()', ctx);
  const lockedIntro = lockedTl.segs.find(s => s.type === 'intro').cam.zoom;
  const lockedOutro = lockedTl.segs.find(s => s.type === 'pullback').b.zoom;
  assert.equal(lockedIntro, lockedOutro);
  for (const s of lockedTl.segs.filter(x => x.type === 'travel')) {
    assert.equal(s.cruiseZoom, lockedIntro);
    assert.equal(s.travelZoomDip, 0);
  }
  for (const s of lockedTl.segs.filter(x => x.type === 'arrival')) {
    assert.equal(s.b.zoom, lockedIntro);
  }

  vm.runInContext("settings.cameraZoom = 'unified';", ctx);
  const unifiedTl = vm.runInContext('buildTimeline()', ctx);
  const band = unifiedTl.segs.find(s => s.type === 'travel').cruiseZoom;
  const bandInt = Math.floor(band);
  assert.equal(band, bandInt + 0.25);
  for (const s of unifiedTl.segs.filter(x => x.type === 'travel')) {
    assert.equal(s.cruiseZoom, band);
    assert.ok(s.cruiseZoom - s.travelZoomDip > bandInt);
  }
  for (const s of unifiedTl.segs.filter(x => x.type === 'arrival')) {
    assert.ok(s.b.zoom > bandInt && s.b.zoom < bandInt + 0.5);
  }
});

test('mixed-scale Xinjiang round-trip keeps flight zoom wide and camera lead on screen', () => {
  const ctx = loadPureAppHelpers();
  vm.runInContext(`
    let lastJump = null;
    map = {
      getCanvas: () => ({ clientWidth: 1280, clientHeight: 720 }),
      cameraForBounds: () => ({ center: { lng: 98, lat: 37 }, zoom: 4.1 }),
      getCenter: () => ({ lng: 98, lat: 37 }),
      getZoom: () => 4.1,
      jumpTo: o => { lastJump = o; },
    };
    maplibregl = {
      LngLatBounds: class { extend() {} },
      LngLat: { convert: c => c },
    };
    const shanghai = { name: '上海', lng: 121.47, lat: 31.23, mode: 'plane' };
    const kashgar = { name: '喀什', lng: 75.99, lat: 39.47, mode: 'plane' };
    const car1 = { name: '白沙湖', lng: 74.97, lat: 38.74, mode: 'car' };
    const car2 = { name: '盘龙古道', lng: 75.53, lat: 37.63, mode: 'car' };
    const kuqa = { name: '库车', lng: 82.92, lat: 41.72, mode: 'car' };
    const shanghai2 = { name: '上海', lng: 121.47, lat: 31.23, mode: 'plane' };
    stops = [shanghai, kashgar, car1, car2, kuqa, shanghai2];
    const gc1 = greatCircle([shanghai.lng, shanghai.lat], [kashgar.lng, kashgar.lat], 24);
    const gc2 = greatCircle([kuqa.lng, kuqa.lat], [shanghai2.lng, shanghai2.lat], 24);
    anim.legs = [
      { from: shanghai, to: kashgar, modeKey: 'plane', path: buildPath(gc1), zoom: 4.6, dist: 4150 },
      { from: kashgar, to: car1, modeKey: 'car', path: buildPath([[75.99,39.47],[74.97,38.74]]), zoom: 9.2, dist: 120 },
      { from: car1, to: car2, modeKey: 'car', path: buildPath([[74.97,38.74],[75.53,37.63]]), zoom: 9.6, dist: 130 },
      { from: car2, to: kuqa, modeKey: 'car', path: buildPath([[75.53,37.63],[82.92,41.72]]), zoom: 7.5, dist: 800 },
      { from: kuqa, to: shanghai2, modeKey: 'plane', path: buildPath(gc2), zoom: 4.8, dist: 3550 },
    ];
    // Build fullCoords + mcum + sIdx/eIdx
    anim.fullCoords = [];
    const ls = [], ll = [];
    for (const l of anim.legs) { ls.push(anim.fullCoords.length); ll.push(l.path.coords.length); anim.fullCoords.push(...l.path.coords); }
    const mcum = [0];
    for (let i = 1; i < anim.fullCoords.length; i++) {
      const a = anim.fullCoords[i - 1], b = anim.fullCoords[i];
      mcum.push(mcum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    anim.mcum = mcum; anim.mtotal = mcum[mcum.length - 1];
    anim.legs.forEach((l, k) => { l.sIdx = ls[k]; l.eIdx = ls[k] + ll[k] - 1; l.pf0 = mcum[l.sIdx]/anim.mtotal; l.pf1 = mcum[l.eIdx]/anim.mtotal; });
    settings.cameraZoom = 'unified';
  `, ctx);
  const tl = vm.runInContext('buildTimeline()', ctx);
  const travels = tl.segs.filter(s => s.type === 'travel');
  const firstFlight = travels[0];
  const lastFlight = travels[4];
  assert.ok(firstFlight.cruiseZoom <= 5.25, `first flight zoom too tight: ${firstFlight.cruiseZoom}`);
  assert.ok(lastFlight.cruiseZoom <= 5.25, `last flight zoom too tight: ${lastFlight.cruiseZoom}`);
  // Verify car legs share one unified ground tile band (well above flight zoom)
  assert.equal(travels[1].cruiseZoom, travels[2].cruiseZoom);
  assert.ok(travels[1].cruiseZoom >= 8.25, `car legs should stay in ground band, got ${travels[1].cruiseZoom}`);

  // Verify camera center stays close to anim.marker throughout both flights (never pushed off-screen)
  for (const flight of [firstFlight, lastFlight]) {
    for (const u of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const tMs = flight.start + (flight.end - flight.start) * u;
      vm.runInContext(`paintFrame(${JSON.stringify(tl)}, ${tMs})`, ctx);
      const distKm = vm.runInContext('haversine(anim.marker, lastJump.center)', ctx);
      const vpKm = vm.runInContext(`40075 * Math.cos(anim.marker[1] * Math.PI / 180) / Math.pow(2, lastJump.zoom) * (1280 / 512)`, ctx);
      assert.ok(distKm <= vpKm * 0.25, `camera lead ${distKm.toFixed(0)}km exceeds 25% of viewport ${vpKm.toFixed(0)}km`);
    }
  }
});

test('effects.js Mercator-exact slicing locks drawn head onto trailPointAt(frac)', () => {
  const fxCtx = { window: {}, Math, Number, String, Array, Object, Set, Map, JSON };
  vm.createContext(fxCtx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'effects.js'), 'utf8'), fxCtx);
  const fx = fxCtx.window.TRIPTRAIL_FX;

  // Build a long tilted great-circle leg where Haversine != Mercator distance
  const fullCoords = [];
  for (let i = 0; i <= 20; i++) {
    const f = i / 20;
    fullCoords.push([75 + 46 * f, 31 + 12 * Math.sin(Math.PI * f * 0.8)]);
  }
  const mcum = [0];
  for (let i = 1; i < fullCoords.length; i++) {
    const x0 = fullCoords[i - 1][0], y0 = Math.log(Math.tan(Math.PI / 4 + fullCoords[i - 1][1] * Math.PI / 360)) * 180 / Math.PI;
    const x1 = fullCoords[i][0], y1 = Math.log(Math.tan(Math.PI / 4 + fullCoords[i][1] * Math.PI / 360)) * 180 / Math.PI;
    mcum.push(mcum[i - 1] + Math.hypot(x1 - x0, y1 - y0));
  }
  const mtotal = mcum[mcum.length - 1];
  const leg = {
    modeKey: 'plane',
    sIdx: 0, eIdx: 20, pf0: 0, pf1: 1,
    path: { coords: fullCoords, cum: mcum, total: mtotal },
  };
  const project = (lng, lat) => [lng * 10, (50 - lat) * 10];
  const noop = () => {};
  const stubCtx = {
    save: noop, restore: noop, beginPath: noop, moveTo: noop, lineTo: noop, stroke: noop,
    arc: noop, fill: noop, setLineDash: noop,
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
  };

  const frac = 0.43;
  // Compute trailPointAt(frac) in Mercator space
  const d = frac * mtotal;
  let hi = 1;
  while (hi < mcum.length - 1 && mcum[hi] < d) hi++;
  const tf = (d - mcum[hi - 1]) / (mcum[hi] - mcum[hi - 1]);
  const exLng = fullCoords[hi - 1][0] + (fullCoords[hi][0] - fullCoords[hi - 1][0]) * tf;
  const exLat = fullCoords[hi - 1][1] + (fullCoords[hi][1] - fullCoords[hi - 1][1]) * tf;
  const [exX, exY] = project(exLng, exLat);

  const res = fx.drawCinematicTrail(stubCtx, 1280, 720, 1, {
    anim: { legs: [leg], fullCoords, mcum, mtotal, legIndex: 0 },
    settings: { trailStyle: 'solid', accent: '#ff5a3c', glow: false, globe: false },
    project,
    occludedByGlobe: () => false,
    hexA: c => c,
    progress: frac,
    clockMs: 0,
    editMode: false,
  });
  assert.ok(res.head, 'head point must be returned');
  assert.ok(Math.hypot(res.head.x - exX, res.head.y - exY) < 0.5,
    `drawn head (${res.head.x.toFixed(2)},${res.head.y.toFixed(2)}) must match trailPointAt (${exX.toFixed(2)},${exY.toFixed(2)})`);
});
