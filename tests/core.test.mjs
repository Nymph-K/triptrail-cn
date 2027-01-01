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
      { from: stops[1], to: stops[2], modeKey: 'train', pf0: 0.5, pf1: 1, zoom: 7.4, dist: 600 },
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
