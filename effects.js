/* TripTrail CN v2.0 — Pure Canvas 2D cinematic rendering engine.
   Shared between live preview (#output / #place-layer) and offline 60fps MP4 export. */
'use strict';

(function () {
  const FONT_STACK = '"Microsoft YaHei","PingFang SC","Noto Sans SC",system-ui,-apple-system,sans-serif';
  const SERIF_STACK = '"Noto Serif SC","Songti SC","STSong","SimSun",Georgia,serif';

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function easeOutCubic(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }
  function easeInOut(t) { const x = clamp(t, 0, 1); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxW) {
    text = String(text || '');
    if (!text) return [];
    const hasSpace = /\s/.test(text);
    const units = hasSpace ? text.split(/\s+/) : [...text];
    const sep = hasSpace ? ' ' : '';
    const lines = [];
    let cur = '';
    for (const u of units) {
      const test = cur ? cur + sep + u : u;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = u;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function parseHex(hex) {
    const h = String(hex || '#ff5a3c').replace('#', '');
    if (h.length !== 6) return [255, 90, 60];
    return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
  }

  function mixHex(hex, targetHex, t) {
    const a = parseHex(hex), b = parseHex(targetHex);
    const k = clamp(t, 0, 1);
    const r = Math.round(a[0] + (b[0] - a[0]) * k);
    const g = Math.round(a[1] + (b[1] - a[1]) * k);
    const bl = Math.round(a[2] + (b[2] - a[2]) * k);
    return `rgb(${r},${g},${bl})`;
  }

  function seededRand(seed) {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  /* ---------------------------------------------------------------------------
     1. Cinematic Trail + 3D Flight Arc Lift
  --------------------------------------------------------------------------- */
  function strokeSegments(ctx, pts) {
    if (pts.length < 2) return;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (!p || p.brk) { started = false; continue; }
      if (!started) { ctx.moveTo(p.x, p.y); started = true; }
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }

  function buildLegScreenPts(leg, endFrac, W, dpr, project, occludedByGlobe, liftPlanes, anim, isGlobe) {
    const useMerc = anim && anim.fullCoords && anim.mcum && leg.sIdx != null && leg.eIdx != null && leg.eIdx > leg.sIdx;
    const coords = useMerc ? anim.fullCoords : (leg.path && leg.path.coords);
    if (!coords || coords.length < 2) return { pts: [], shadowPts: [], last: null, lastLiftY: 0 };
    const span = Math.max(1e-6, leg.pf1 - leg.pf0);
    const uEnd = clamp((endFrac - leg.pf0) / span, 0, 1);
    if (uEnd <= 0.0001) return { pts: [], shadowPts: [], last: null, lastLiftY: 0 };

    const i0 = useMerc ? leg.sIdx : 0;
    const i1 = useMerc ? leg.eIdx : coords.length - 1;

    // First pass: estimate screen chord length for natural flight arc lift.
    let liftMax = 0;
    const isPlane = liftPlanes && leg.modeKey === 'plane';
    if (isPlane) {
      const a0 = coords[i0], b0 = coords[i1];
      const pa = project(a0[0], a0[1], dpr);
      const pb = project(b0[0], b0[1], dpr);
      const chordPx = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
      liftMax = clamp(chordPx * 0.14, 14 * dpr, 76 * dpr);
    }

    const minStep = 1.5 * dpr;
    const pts = [];
    const shadowPts = [];
    let prev = null;
    let prevLng = null;
    let last = null;
    let lastLiftY = 0;

    const pushPt = (lng, lat, u, force = false) => {
      if (occludedByGlobe(lng, lat)) {
        if (pts.length && !pts[pts.length - 1].brk) {
          pts.push({ brk: true });
          if (isPlane) shadowPts.push({ brk: true });
        }
        prev = null;
        prevLng = null;
        return;
      }
      const p = project(lng, lat, dpr);
      const x = p[0], y = p[1];
      // Only break on genuine antimeridian wraps (or globe back-face jumps),
      // never on long zoomed-in Mercator line segments.
      if ((prevLng != null && Math.abs(lng - prevLng) > 180)
          || (isGlobe && prev && Math.hypot(x - prev.x, y - prev.y) > W * 0.85)) {
        pts.push({ brk: true });
        if (isPlane) shadowPts.push({ brk: true });
        prev = null;
      }
      if (!force && prev && Math.hypot(x - prev.x, y - prev.y) < minStep && u < uEnd - 0.001) return;
      const lift = isPlane ? Math.sin(Math.PI * u) * liftMax : 0;
      const pt = { x, y: y - lift, rawX: x, rawY: y, u, lift };
      pts.push(pt);
      if (isPlane) shadowPts.push({ x, y });
      prev = { x, y };
      prevLng = lng;
      last = pt;
      lastLiftY = lift;
    };

    if (useMerc) {
      // Mercator-exact slicing matches trailPointAt(frac) so the plane stays
      // locked dead-center on the line tip at all latitudes and zoom levels.
      const mcum = anim.mcum;
      const m0 = mcum[i0];
      const m1 = mcum[i1];
      const mSpan = Math.max(1e-9, m1 - m0);
      const targetM = clamp(endFrac, 0, 1) * (anim.mtotal || 1);
      for (let i = i0; i <= i1; i++) {
        const m = mcum[i];
        if (m <= targetM) {
          pushPt(coords[i][0], coords[i][1], clamp((m - m0) / mSpan, 0, 1), i === i0 || i === i1);
        } else {
          if (i > i0) {
            const mp = mcum[i - 1];
            const seg = Math.max(1e-9, m - mp);
            const f = clamp((targetM - mp) / seg, 0, 1);
            const c0 = coords[i - 1], c1 = coords[i];
            pushPt(c0[0] + (c1[0] - c0[0]) * f, c0[1] + (c1[1] - c0[1]) * f, uEnd, true);
          }
          break;
        }
      }
    } else {
      const totalCum = leg.path.cum;
      const totalDist = leg.path.total || 1;
      const targetDist = uEnd * totalDist;
      for (let i = 0; i < coords.length; i++) {
        const d = totalCum[i];
        if (d <= targetDist) {
          pushPt(coords[i][0], coords[i][1], clamp(d / totalDist, 0, 1), i === 0 || i === coords.length - 1);
        } else {
          if (i > 0) {
            const d0 = totalCum[i - 1];
            const seg = Math.max(1e-6, d - d0);
            const f = clamp((targetDist - d0) / seg, 0, 1);
            const c0 = coords[i - 1], c1 = coords[i];
            pushPt(c0[0] + (c1[0] - c0[0]) * f, c0[1] + (c1[1] - c0[1]) * f, uEnd, true);
          }
          break;
        }
      }
    }
    if (last && pts.length === 1) {
      pts.push({ ...last });
    }
    return { pts, shadowPts, last, lastLiftY };
  }

  function drawCinematicTrail(ctx, W, H, dpr, params) {
    const {
      anim, settings, project, occludedByGlobe, hexA,
      progress = 0, clockMs = 0, editMode = false,
    } = params;
    const style = settings.trailStyle || 'aurora';
    const accent = settings.accent || '#ff5a3c';
    const glow = settings.glow !== false;
    const legs = anim.legs || [];

    if (!editMode && (progress <= 0.0002 || !legs.length)) {
      return { markerLiftY: 0, head: null };
    }

    let markerLiftY = 0;
    let activeHead = null;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawSingleLeg = (leg, endFrac, isCurrent) => {
      const liftPlanes = !editMode && style !== 'solid';
      const res = buildLegScreenPts(leg, endFrac, W, dpr, project, occludedByGlobe, liftPlanes, !editMode ? anim : null, !!settings.globe);
      const { pts, shadowPts, last, lastLiftY } = res;
      if (pts.length < 2) return;
      if (isCurrent) {
        markerLiftY = lastLiftY;
        activeHead = last;
      }

      // Ground shadow under lifted flight arcs
      if (shadowPts.length >= 2) {
        ctx.save();
        ctx.strokeStyle = 'rgba(0,0,0,0.22)';
        ctx.lineWidth = 4.2 * dpr;
        ctx.setLineDash([7 * dpr, 7 * dpr]);
        strokeSegments(ctx, shadowPts);
        ctx.restore();
      }

      if (editMode) {
        ctx.save();
        ctx.strokeStyle = hexA(accent, 0.5);
        ctx.lineWidth = 2.6 * dpr;
        ctx.setLineDash([6 * dpr, 7 * dpr]);
        strokeSegments(ctx, pts);
        ctx.restore();
        return;
      }

      const first = pts.find(p => p && !p.brk);
      const tail = last || pts[pts.length - 1];

      if (style === 'aurora') {
        if (glow) {
          ctx.save();
          ctx.strokeStyle = hexA(accent, 0.28);
          ctx.lineWidth = 15 * dpr;
          strokeSegments(ctx, pts);
          ctx.strokeStyle = hexA(accent, 0.45);
          ctx.lineWidth = 8.5 * dpr;
          strokeSegments(ctx, pts);
          ctx.restore();
        }
        ctx.save();
        ctx.strokeStyle = 'rgba(10,14,20,0.55)';
        ctx.lineWidth = 6.2 * dpr;
        strokeSegments(ctx, pts);
        ctx.restore();

        const grad = first && tail && Math.hypot(tail.x - first.x, tail.y - first.y) > 4
          ? ctx.createLinearGradient(first.x, first.y, tail.x, tail.y)
          : null;
        if (grad) {
          grad.addColorStop(0, mixHex(accent, '#ffcf70', 0.22));
          grad.addColorStop(0.65, accent);
          grad.addColorStop(1, '#ffffff');
          ctx.strokeStyle = grad;
        } else {
          ctx.strokeStyle = accent;
        }
        ctx.lineWidth = 3.8 * dpr;
        strokeSegments(ctx, pts);
      } else if (style === 'comet') {
        if (glow) {
          ctx.save();
          ctx.strokeStyle = hexA(accent, 0.26);
          ctx.lineWidth = 16 * dpr;
          strokeSegments(ctx, pts);
          ctx.strokeStyle = hexA(accent, 0.58);
          ctx.lineWidth = 7.2 * dpr;
          strokeSegments(ctx, pts);
          ctx.restore();
        }
        ctx.strokeStyle = accent;
        ctx.lineWidth = 3.4 * dpr;
        strokeSegments(ctx, pts);
        ctx.strokeStyle = 'rgba(255,255,255,0.88)';
        ctx.lineWidth = 1.6 * dpr;
        strokeSegments(ctx, pts);

        // Deterministic sparkling particles trailing behind head
        if (isCurrent && tail) {
          const valid = pts.filter(p => p && !p.brk);
          const count = Math.min(26, valid.length);
          const step = Math.floor(clockMs / 36);
          for (let i = 0; i < count; i++) {
            const backIdx = valid.length - 1 - Math.floor((i / count) * Math.min(valid.length - 1, 22));
            const base = valid[Math.max(0, backIdx)];
            const s1 = seededRand(step * 17 + i * 31);
            const s2 = seededRand(step * 23 + i * 47);
            const life = 1 - i / count;
            const px = base.x + (s1 - 0.5) * 18 * dpr * (1 - life * 0.4);
            const py = base.y + (s2 - 0.5) * 18 * dpr * (1 - life * 0.4);
            const r = (1.1 + s1 * 2.4) * dpr * life;
            ctx.beginPath();
            ctx.arc(px, py, r, 0, Math.PI * 2);
            ctx.fillStyle = i % 3 === 0 ? `rgba(255,255,255,${life * 0.9})` : hexA(accent, life * 0.85);
            ctx.fill();
          }
        }
      } else if (style === 'dash') {
        ctx.save();
        ctx.strokeStyle = 'rgba(8,12,18,0.52)';
        ctx.lineWidth = 6.2 * dpr;
        ctx.setLineDash([12 * dpr, 9 * dpr]);
        strokeSegments(ctx, pts);
        ctx.restore();
        if (glow) {
          ctx.save();
          ctx.strokeStyle = hexA(accent, 0.34);
          ctx.lineWidth = 9 * dpr;
          ctx.setLineDash([12 * dpr, 9 * dpr]);
          strokeSegments(ctx, pts);
          ctx.restore();
        }
        ctx.save();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 3.6 * dpr;
        ctx.setLineDash([12 * dpr, 9 * dpr]);
        strokeSegments(ctx, pts);
        ctx.restore();
      } else if (style === 'ink') {
        // Calligraphic ink bleed + organic variable width brush stroke
        ctx.save();
        ctx.strokeStyle = hexA(accent, 0.2);
        ctx.lineWidth = 10.5 * dpr;
        strokeSegments(ctx, pts);
        ctx.restore();
        let lenAcc = 0;
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          if (!a || !b || a.brk || b.brk) continue;
          const d = Math.hypot(b.x - a.x, b.y - a.y);
          lenAcc += d;
          const wobble = 0.72 + 0.34 * Math.sin(lenAcc / (14 * dpr)) + 0.16 * Math.cos(lenAcc / (6 * dpr));
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = hexA(accent, 0.88);
          ctx.lineWidth = Math.max(2 * dpr, 4.4 * dpr * wobble);
          ctx.stroke();
        }
      } else if (style === 'track') {
        // Highway/railway double track casing + sleepers + moving chevrons
        if (glow) {
          ctx.save();
          ctx.strokeStyle = hexA(accent, 0.24);
          ctx.lineWidth = 12 * dpr;
          strokeSegments(ctx, pts);
          ctx.restore();
        }
        ctx.strokeStyle = 'rgba(15,20,28,0.82)';
        ctx.lineWidth = 7.4 * dpr;
        strokeSegments(ctx, pts);

        // Sleepers / ties perpendicular to the path
        let acc = 0;
        const spacing = 11 * dpr;
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 1.6 * dpr;
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          if (!a || !b || a.brk || b.brk) { acc = 0; continue; }
          const dx = b.x - a.x, dy = b.y - a.y;
          const seg = Math.hypot(dx, dy);
          if (seg < 0.5) continue;
          const nx = -dy / seg, ny = dx / seg;
          let pos = spacing - (acc % spacing);
          while (pos <= seg) {
            const f = pos / seg;
            const px = a.x + dx * f, py = a.y + dy * f;
            ctx.beginPath();
            ctx.moveTo(px - nx * 4.5 * dpr, py - ny * 4.5 * dpr);
            ctx.lineTo(px + nx * 4.5 * dpr, py + ny * 4.5 * dpr);
            ctx.stroke();
            pos += spacing;
          }
          acc += seg;
        }
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.6 * dpr;
        strokeSegments(ctx, pts);

        // Animated forward chevrons
        const chevSpacing = 36 * dpr;
        const chevOff = (clockMs * 0.042 * dpr) % chevSpacing;
        let dAcc = chevOff;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2 * dpr;
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          if (!a || !b || a.brk || b.brk) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const seg = Math.hypot(dx, dy);
          if (seg < 1) continue;
          const ang = Math.atan2(dy, dx);
          while (dAcc <= seg) {
            const f = dAcc / seg;
            const px = a.x + dx * f, py = a.y + dy * f;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(ang);
            ctx.beginPath();
            ctx.moveTo(-4 * dpr, -4 * dpr);
            ctx.lineTo(2 * dpr, 0);
            ctx.lineTo(-4 * dpr, 4 * dpr);
            ctx.stroke();
            ctx.restore();
            dAcc += chevSpacing;
          }
          dAcc -= seg;
        }
      } else if (style === 'solid') {
        // Basic flat solid line — no glow, no gradient, no casing, no particles
        ctx.strokeStyle = accent;
        ctx.lineWidth = 4 * dpr;
        strokeSegments(ctx, pts);
      } else { // rainbow
        if (glow) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255,255,255,0.28)';
          ctx.lineWidth = 12 * dpr;
          strokeSegments(ctx, pts);
          ctx.restore();
        }
        let lenAcc = 0;
        const hueShift = (clockMs * 0.03) % 360;
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          if (!a || !b || a.brk || b.brk) continue;
          const seg = Math.hypot(b.x - a.x, b.y - a.y);
          lenAcc += seg;
          const hue = (hueShift + lenAcc / (3.2 * dpr)) % 360;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = `hsl(${hue}, 92%, 62%)`;
          ctx.lineWidth = 4.8 * dpr;
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1.4 * dpr;
        strokeSegments(ctx, pts);
      }

      // Radiant head orb when moving
      if (isCurrent && tail && style !== 'solid') {
        ctx.save();
        const r = style === 'comet' ? 11 * dpr : 7.5 * dpr;
        const rg = ctx.createRadialGradient(tail.x, tail.y, 0, tail.x, tail.y, r);
        rg.addColorStop(0, 'rgba(255,255,255,0.95)');
        rg.addColorStop(0.45, hexA(accent, 0.72));
        rg.addColorStop(1, hexA(accent, 0));
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(tail.x, tail.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      if (!editMode && leg.pf0 >= progress) break;
      const endFrac = editMode ? leg.pf1 : Math.min(leg.pf1, progress);
      const isCurrent = !editMode && (anim.legIndex >= 0 ? anim.legIndex === i : (progress >= leg.pf0 && progress <= leg.pf1 + 0.0005));
      drawSingleLeg(leg, endFrac, isCurrent);
    }

    ctx.restore();
    return { markerLiftY, head: activeHead };
  }

  /* ---------------------------------------------------------------------------
     2. Waypoints with collision-free labels & 3 pin styles
  --------------------------------------------------------------------------- */
  function boxesOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function drawWaypointsEnhanced(ctx, W, H, dpr, params) {
    const {
      stops, visibleCount, anim, settings, project, occludedByGlobe, stopLabel, hexA, mapDark,
    } = params;
    const pinStyle = settings.pinStyle || 'modern';
    const accent = settings.accent || '#ff5a3c';
    const margin = 10 * dpr;
    const reservedBoxes = [];
    const activeNames = new Set();

    const placedItems = [];
    for (let i = 0; i < visibleCount; i++) {
      const st = stops[i];
      if (!st || occludedByGlobe(st.lng, st.lat)) continue;
      const [x, y] = project(st.lng, st.lat, dpr);
      if (x < -40 * dpr || x > W + 40 * dpr || y < -40 * dpr || y > H + 40 * dpr) continue;
      activeNames.add(stopLabel(st));
      // Reserve dot area so city labels never sit under the pin
      reservedBoxes.push({ x: x - 18 * dpr, y: y - 18 * dpr, w: 36 * dpr, h: 36 * dpr });

      let popScale = 1;
      if (anim.playing && anim.pulse && anim.pulse.lng === st.lng && anim.pulse.lat === st.lat) {
        const k = clamp(anim.pulse.k || 0, 0, 1);
        popScale = 0.6 + 0.4 * easeOutCubic(k) + 0.34 * Math.sin(Math.PI * k) * (1 - k);
      }
      placedItems.push({ i, st, x, y, popScale });
    }

    // Draw pins
    for (const item of placedItems) {
      const { i, x, y, popScale } = item;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(popScale, popScale);
      if (pinStyle === 'stamp') {
        ctx.beginPath();
        ctx.arc(0, 0, 11.5 * dpr, 0, Math.PI * 2);
        ctx.fillStyle = '#faf3e3';
        ctx.fill();
        ctx.lineWidth = 2.2 * dpr;
        ctx.strokeStyle = accent;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 8.2 * dpr, 0, Math.PI * 2);
        ctx.strokeStyle = hexA(accent, 0.55);
        ctx.lineWidth = 1 * dpr;
        ctx.stroke();
        ctx.fillStyle = accent;
        ctx.font = `800 ${10.5 * dpr}px ${SERIF_STACK}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), 0, 0.5 * dpr);
      } else if (pinStyle === 'minimal') {
        ctx.beginPath();
        ctx.arc(0, 0, 6.2 * dpr, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();
        ctx.lineWidth = 2.2 * dpr;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      } else { // modern
        ctx.beginPath();
        ctx.arc(0, 0, 13 * dpr, 0, Math.PI * 2);
        ctx.fillStyle = hexA(accent, 0.22);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, 10.5 * dpr, 0, Math.PI * 2);
        ctx.strokeStyle = hexA(accent, 0.65);
        ctx.lineWidth = 1.6 * dpr;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 6.8 * dpr, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();
        ctx.lineWidth = 2.4 * dpr;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
      }
      ctx.restore();
    }

    // Draw collision-free waypoint labels
    if (settings.labels) {
      const labelBoxes = [];
      const drawnPins = [];
      for (const item of placedItems) {
        const { st, x, y, popScale } = item;
        const name = stopLabel(st);
        // Round-trip dedup: skip duplicate label when an earlier stop shares
        // the exact same name and screen coordinate (e.g. start & end Shanghai).
        if (drawnPins.some(p => p.name === name && Math.hypot(p.x - x, p.y - y) < 10 * dpr)) continue;
        drawnPins.push({ name, x, y });
        const note = st.note ? String(st.note).trim() : '';
        const fs = (pinStyle === 'minimal' ? 14 : 14.5) * dpr;
        const noteFs = 10 * dpr;
        ctx.font = `700 ${fs}px ${pinStyle === 'stamp' ? SERIF_STACK : FONT_STACK}`;
        const nw = ctx.measureText(name).width;
        let subW = 0;
        if (note) {
          ctx.font = `600 ${noteFs}px ${FONT_STACK}`;
          subW = ctx.measureText(note).width;
        }
        const px = 10 * dpr, py = 5.5 * dpr;
        const bw = Math.max(nw, subW) + px * 2;
        const bh = fs + py * 2 + (note ? noteFs + 2 * dpr : 0);

        // Candidate positions: top-right, top-left, bottom-right, bottom-left, top-center, bottom-center
        const off = 14 * dpr;
        const candidates = [
          { lx: x + off, ly: y - bh - 4 * dpr },
          { lx: x - off - bw, ly: y - bh - 4 * dpr },
          { lx: x + off, ly: y + 6 * dpr },
          { lx: x - off - bw, ly: y + 6 * dpr },
          { lx: x - bw / 2, ly: y - bh - off },
          { lx: x - bw / 2, ly: y + off },
        ];
        let best = null;
        for (const c of candidates) {
          const lx = clamp(c.lx, margin, Math.max(margin, W - margin - bw));
          const ly = clamp(c.ly, margin, Math.max(margin, H - margin - bh));
          const box = { x: lx, y: ly, w: bw, h: bh };
          if (!labelBoxes.some(b => boxesOverlap(b, box))) { best = box; break; }
        }
        if (!best) {
          const lx = clamp(x + off, margin, Math.max(margin, W - margin - bw));
          let ly = clamp(y - bh - 4 * dpr, margin, Math.max(margin, H - margin - bh));
          for (let tries = 0; tries < 4; tries++) {
            const box = { x: lx, y: ly, w: bw, h: bh };
            if (!labelBoxes.some(b => boxesOverlap(b, box))) break;
            ly = clamp(ly + bh + 4 * dpr, margin, Math.max(margin, H - margin - bh));
          }
          best = { x: lx, y: ly, w: bw, h: bh };
        }
        labelBoxes.push(best);
        reservedBoxes.push({ x: best.x - 4 * dpr, y: best.y - 4 * dpr, w: best.w + 8 * dpr, h: best.h + 8 * dpr });

        ctx.save();
        if (popScale !== 1) {
          ctx.translate(best.x + best.w / 2, best.y + best.h / 2);
          ctx.scale(popScale, popScale);
          ctx.translate(-(best.x + best.w / 2), -(best.y + best.h / 2));
        }

        if (pinStyle === 'stamp') {
          ctx.shadowColor = 'rgba(0,0,0,0.35)';
          ctx.shadowBlur = 10 * dpr;
          roundRect(ctx, best.x, best.y, best.w, best.h, 5 * dpr);
          ctx.fillStyle = 'rgba(250,243,227,0.95)';
          ctx.fill();
          ctx.shadowColor = 'transparent';
          ctx.lineWidth = 1.4 * dpr;
          ctx.strokeStyle = hexA(accent, 0.85);
          ctx.stroke();
          ctx.fillStyle = '#2d231a';
          ctx.font = `700 ${fs}px ${SERIF_STACK}`;
          ctx.textBaseline = 'top';
          ctx.textAlign = 'left';
          ctx.fillText(name, best.x + px, best.y + py);
          if (note) {
            ctx.fillStyle = accent;
            ctx.font = `700 ${noteFs}px ${FONT_STACK}`;
            ctx.fillText(note, best.x + px, best.y + py + fs + 2 * dpr);
          }
        } else if (pinStyle === 'minimal') {
          ctx.font = `700 ${fs}px ${FONT_STACK}`;
          ctx.textBaseline = 'top';
          ctx.textAlign = 'left';
          ctx.lineWidth = 3.6 * dpr;
          ctx.lineJoin = 'round';
          ctx.strokeStyle = mapDark ? 'rgba(6,10,16,0.92)' : 'rgba(255,255,255,0.92)';
          ctx.strokeText(name, best.x + px, best.y + py);
          ctx.fillStyle = mapDark ? '#ffffff' : '#18222e';
          ctx.fillText(name, best.x + px, best.y + py);
          if (note) {
            ctx.font = `700 ${noteFs}px ${FONT_STACK}`;
            ctx.strokeText(note, best.x + px, best.y + py + fs + 2 * dpr);
            ctx.fillStyle = accent;
            ctx.fillText(note, best.x + px, best.y + py + fs + 2 * dpr);
          }
        } else { // modern frosted glass pill
          ctx.shadowColor = 'rgba(0,0,0,0.42)';
          ctx.shadowBlur = 12 * dpr;
          roundRect(ctx, best.x, best.y, best.w, best.h, 8 * dpr);
          ctx.fillStyle = 'rgba(11,16,23,0.86)';
          ctx.fill();
          ctx.shadowColor = 'transparent';
          ctx.lineWidth = 1.1 * dpr;
          ctx.strokeStyle = 'rgba(255,255,255,0.16)';
          ctx.stroke();
          // Subtle left accent bar inside pill
          roundRect(ctx, best.x + 3.5 * dpr, best.y + 6 * dpr, 2.5 * dpr, best.h - 12 * dpr, 2 * dpr);
          ctx.fillStyle = accent;
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = `700 ${fs}px ${FONT_STACK}`;
          ctx.textBaseline = 'top';
          ctx.textAlign = 'left';
          ctx.fillText(name, best.x + px, best.y + py);
          if (note) {
            ctx.fillStyle = hexA(accent, 0.95);
            ctx.font = `600 ${noteFs}px ${FONT_STACK}`;
            ctx.fillText(note, best.x + px, best.y + py + fs + 2 * dpr);
          }
        }
        ctx.restore();
      }
    }

    return { reservedBoxes, activeNames };
  }

  /* ---------------------------------------------------------------------------
     3. Animated Title Cards (4 styles)
  --------------------------------------------------------------------------- */
  function drawTitleCardEnhanced(ctx, W, H, dpr, lt, settings, assets, hexA) {
    const inK = easeOutCubic(clamp(lt / 0.24, 0, 1));
    const outK = lt > 0.8 ? 1 - easeInOut((lt - 0.8) / 0.2) : 1;
    const alpha = Math.min(inK, outK);
    if (alpha <= 0.01) return;

    const style = settings.titleStyle || 'cinematic';
    const accent = settings.accent || '#ff5a3c';
    const isPortrait = settings.aspect === '9:16' || settings.aspect === '4:5';
    const title = String(settings.title || '').trim();
    const subtitle = String(settings.subtitle || '').trim();
    const tfs = (isPortrait ? 44 : 56) * dpr;

    ctx.save();
    ctx.globalAlpha = alpha;

    if (style === 'minimal') {
      const grad = ctx.createLinearGradient(0, H, 0, H * 0.45);
      grad.addColorStop(0, 'rgba(6,10,16,0.78)');
      grad.addColorStop(1, 'rgba(6,10,16,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      const bx = 42 * dpr;
      const by = H - (isPortrait ? 130 : 108) * dpr + (1 - inK) * 18 * dpr;
      ctx.fillStyle = accent;
      ctx.fillRect(bx, by - tfs * 0.72, 4.5 * dpr, tfs * (subtitle ? 1.55 : 0.95));

      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${tfs * 0.86}px ${FONT_STACK}`;
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 12 * dpr;
      ctx.fillText(title, bx + 18 * dpr, by);
      if (subtitle) {
        ctx.font = `500 ${tfs * 0.34}px ${FONT_STACK}`;
        ctx.fillStyle = 'rgba(235,242,248,0.88)';
        ctx.fillText(subtitle, bx + 18 * dpr, by + tfs * 0.56);
      }
    } else if (style === 'ink') {
      ctx.fillStyle = 'rgba(240,238,232,0.52)';
      ctx.fillRect(0, 0, W, H);
      const rg = ctx.createRadialGradient(W / 2, H / 2, W * 0.12, W / 2, H / 2, Math.max(W, H) * 0.6);
      rg.addColorStop(0, 'rgba(248,246,240,0.72)');
      rg.addColorStop(1, 'rgba(220,224,220,0.2)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);

      const rise = (1 - inK) * 16 * dpr;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#1f2326';
      ctx.font = `700 ${tfs * 0.98}px ${SERIF_STACK}`;
      const lines = wrapLines(ctx, title, W * 0.82);
      const lh = tfs * 1.18;
      const startY = H / 2 - ((lines.length - 1) * lh) / 2 - 14 * dpr + rise;
      lines.forEach((l, i) => ctx.fillText(l, W / 2, startY + i * lh));

      // Expanding vermilion brush divider
      const barW = 140 * dpr * inK;
      ctx.fillStyle = accent;
      ctx.fillRect(W / 2 - barW / 2, H / 2 + tfs * 0.48 + rise, barW, 2.5 * dpr);

      if (subtitle) {
        ctx.font = `500 ${tfs * 0.36}px ${SERIF_STACK}`;
        ctx.fillStyle = '#4a4e52';
        ctx.fillText(subtitle, W / 2, H / 2 + tfs * 0.92 + rise);
      }
      // Stamp seal impression
      const seal = assets && assets.overlays && assets.overlays.seal;
      if (seal && seal.complete && seal.naturalWidth) {
        const sSize = 54 * dpr;
        ctx.globalAlpha = alpha * 0.92;
        ctx.drawImage(seal, W / 2 + Math.min(W * 0.28, 220 * dpr), H / 2 - sSize * 0.95 + rise, sSize, sSize);
      }
    } else if (style === 'stamp') {
      ctx.fillStyle = 'rgba(26,18,12,0.48)';
      ctx.fillRect(0, 0, W, H);
      const cardW = Math.min(W * 0.8, 560 * dpr);
      const cardH = Math.min(H * 0.46, 250 * dpr);
      const cx = W / 2, cy = H / 2;
      const sc = 0.92 + 0.08 * inK;
      ctx.translate(cx, cy);
      ctx.scale(sc, sc);
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 28 * dpr;
      roundRect(ctx, -cardW / 2, -cardH / 2, cardW, cardH, 10 * dpr);
      ctx.fillStyle = 'rgba(249,242,226,0.95)';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 2.4 * dpr;
      ctx.strokeStyle = accent;
      roundRect(ctx, -cardW / 2 + 8 * dpr, -cardH / 2 + 8 * dpr, cardW - 16 * dpr, cardH - 16 * dpr, 6 * dpr);
      ctx.stroke();

      // Small compass above title
      const compass = assets && assets.overlays && assets.overlays.compass;
      if (compass && compass.complete && compass.naturalWidth) {
        const cs = 40 * dpr;
        ctx.drawImage(compass, -cs / 2, -cardH / 2 + 18 * dpr, cs, cs);
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#2a1f16';
      ctx.font = `800 ${tfs * 0.74}px ${SERIF_STACK}`;
      const lines = wrapLines(ctx, title, cardW - 56 * dpr);
      lines.slice(0, 2).forEach((l, i) => {
        ctx.fillText(l, 0, -4 * dpr + (i - (Math.min(lines.length, 2) - 1) / 2) * (tfs * 0.88));
      });
      if (subtitle) {
        ctx.fillStyle = accent;
        ctx.font = `600 ${tfs * 0.31}px ${FONT_STACK}`;
        ctx.fillText(subtitle, 0, cardH / 2 - 42 * dpr);
      }
    } else { // cinematic
      const rg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.08, W / 2, H / 2, Math.max(W, H) * 0.72);
      rg.addColorStop(0, 'rgba(6,10,16,0.52)');
      rg.addColorStop(1, 'rgba(4,6,10,0.72)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);

      const rise = (1 - inK) * 20 * dpr;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.58)';
      ctx.shadowBlur = 22 * dpr;
      ctx.font = `800 ${tfs}px ${FONT_STACK}`;
      const lines = wrapLines(ctx, title, W * 0.84);
      const lh = tfs * 1.15;
      const baseY = H / 2 - ((lines.length - 1) * lh) / 2 - 14 * dpr + rise;
      lines.forEach((l, i) => ctx.fillText(l, W / 2, baseY + i * lh));

      ctx.shadowColor = 'transparent';
      const lineW = Math.min(W * 0.28, 190 * dpr) * inK;
      const divY = baseY + (lines.length - 1) * lh + tfs * 0.68;
      ctx.fillStyle = accent;
      ctx.fillRect(W / 2 - lineW / 2, divY, lineW, 3 * dpr);

      if (subtitle) {
        ctx.fillStyle = 'rgba(240,245,250,0.92)';
        ctx.font = `500 ${tfs * 0.36}px ${FONT_STACK}`;
        ctx.fillText(subtitle, W / 2, divY + tfs * 0.56);
      }
    }

    ctx.restore();
  }

  /* ---------------------------------------------------------------------------
     4. Outro Summary Card (count-up km, stops, modes)
  --------------------------------------------------------------------------- */
  function drawOutroCard(ctx, W, H, dpr, lt, summary, settings, hexA, tFn) {
    if (!settings.outroCard || lt < 0.26) return;
    const p = easeOutCubic(clamp((lt - 0.26) / 0.38, 0, 1));
    const accent = settings.accent || '#ff5a3c';
    const isPortrait = settings.aspect === '9:16' || settings.aspect === '4:5';
    const cardW = Math.min(W * 0.86, (isPortrait ? 380 : 520) * dpr);
    const cardH = 128 * dpr;
    const cx = W / 2;
    const cy = H - cardH / 2 - (isPortrait ? 78 : 44) * dpr + (1 - p) * 26 * dpr;
    const km = Math.round((summary.totalKm || 0) * p);

    ctx.save();
    ctx.globalAlpha = p;
    ctx.shadowColor = 'rgba(0,0,0,0.48)';
    ctx.shadowBlur = 24 * dpr;
    roundRect(ctx, cx - cardW / 2, cy - cardH / 2, cardW, cardH, 14 * dpr);
    ctx.fillStyle = 'rgba(10,14,22,0.84)';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 1.2 * dpr;
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.stroke();

    // Accent top bar
    roundRect(ctx, cx - cardW * 0.16, cy - cardH / 2 + 12 * dpr, cardW * 0.32, 3 * dpr, 2 * dpr);
    ctx.fillStyle = accent;
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${17 * dpr}px ${FONT_STACK}`;
    ctx.fillText(String(settings.title || ''), cx, cy - 26 * dpr);

    // Stats row: Distance | Stops | Modes
    const cols = [
      { val: `${km.toLocaleString()} ${tFn('kmUnit')}`, lbl: tFn('outroDistance') },
      { val: String(summary.stopCount || 0), lbl: tFn('outroStops') },
      { val: (summary.modeLabels || []).slice(0, 3).join(' · ') || '—', lbl: tFn('outroModes') },
    ];
    cols.forEach((col, i) => {
      const colX = cx + (i - 1) * (cardW / 3.15);
      ctx.fillStyle = i === 0 ? accent : '#ffffff';
      ctx.font = `800 ${(i === 2 ? 13 : 19) * dpr}px ${FONT_STACK}`;
      ctx.fillText(col.val, colX, cy + 16 * dpr);
      ctx.fillStyle = 'rgba(200,210,222,0.72)';
      ctx.font = `500 ${10.5 * dpr}px ${FONT_STACK}`;
      ctx.fillText(col.lbl, colX, cy + 38 * dpr);
    });
    ctx.restore();
  }

  /* ---------------------------------------------------------------------------
     5. Travel HUD / Telemetry Bar (3 styles + live odometer + mini stepper)
  --------------------------------------------------------------------------- */
  function drawTravelHud(ctx, W, H, dpr, state, settings, hexA, tFn) {
    const hudStyle = settings.hudStyle || 'glass';
    if (hudStyle === 'off' || !state.caption) return;

    const accent = settings.accent || '#ff5a3c';
    const isPortrait = settings.aspect === '9:16' || settings.aspect === '4:5';
    const bottomPad = (settings.letterbox && !isPortrait ? H * 0.08 + 14 * dpr : 24 * dpr);
    const totalKm = Math.round(state.totalKm || 0);
    const curKm = Math.round(state.traveledKm || 0);
    const ratio = state.progress != null ? clamp(state.progress, 0, 1) : 0;

    ctx.save();
    if (hudStyle === 'minimal') {
      const fs = (isPortrait ? 14 : 15.5) * dpr;
      ctx.font = `600 ${fs}px ${FONT_STACK}`;
      const text = `${state.caption}   ·   ${curKm} / ${totalKm} ${tFn('kmUnit')}`;
      let tw = ctx.measureText(text).width;
      const maxW = W - 48 * dpr;
      let useFs = fs;
      if (tw + 34 * dpr > maxW) {
        useFs = Math.max(10 * dpr, fs * (maxW - 34 * dpr) / tw);
        ctx.font = `600 ${useFs}px ${FONT_STACK}`;
        tw = ctx.measureText(text).width;
      }
      const pw = tw + 30 * dpr, ph = useFs + 18 * dpr;
      const px = isPortrait ? (W - pw) / 2 : 26 * dpr;
      const py = H - ph - bottomPad;
      roundRect(ctx, px, py, pw, ph, ph / 2);
      ctx.fillStyle = 'rgba(10,14,20,0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1 * dpr;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(text, px + 15 * dpr, py + ph / 2 + 0.5 * dpr);
    } else if (hudStyle === 'editorial') {
      // Lower-left documentary rule + top-right odometer badge
      const fs = (isPortrait ? 15 : 18) * dpr;
      ctx.font = `700 ${fs}px ${FONT_STACK}`;
      const bx = 26 * dpr, by = H - bottomPad - 46 * dpr;
      ctx.fillStyle = accent;
      ctx.fillRect(bx, by, 4 * dpr, 44 * dpr);
      ctx.fillStyle = 'rgba(10,12,16,0.72)';
      const cw = Math.min(W - 60 * dpr, ctx.measureText(state.caption).width + 34 * dpr);
      ctx.fillRect(bx + 4 * dpr, by, cw, 44 * dpr);
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(state.caption, bx + 18 * dpr, by + 17 * dpr);
      ctx.fillStyle = 'rgba(225,232,240,0.82)';
      ctx.font = `600 ${11 * dpr}px ${FONT_STACK}`;
      const sub = `${state.stopNote ? state.stopNote + '  ·  ' : ''}${tFn('hudOdometer')} ${curKm} / ${totalKm} ${tFn('kmUnit')}`;
      ctx.fillText(sub, bx + 18 * dpr, by + 35 * dpr);

      // Top-right odometer pill
      const ox = W - 26 * dpr, oy = (settings.letterbox && !isPortrait ? H * 0.08 + 14 * dpr : 24 * dpr);
      const oText = `${curKm.toLocaleString()} ${tFn('kmUnit')}`;
      ctx.font = `800 ${15 * dpr}px ${FONT_STACK}`;
      const ow = ctx.measureText(oText).width + 26 * dpr;
      roundRect(ctx, ox - ow, oy, ow, 32 * dpr, 7 * dpr);
      ctx.fillStyle = 'rgba(10,14,20,0.78)';
      ctx.fill();
      ctx.strokeStyle = hexA(accent, 0.7);
      ctx.lineWidth = 1.2 * dpr;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'right';
      ctx.fillText(oText, ox - 13 * dpr, oy + 16.5 * dpr);
    } else { // glass telemetry bar
      const barW = Math.min(W - 44 * dpr, (isPortrait ? 390 : 480) * dpr);
      const barH = 66 * dpr;
      const bx = isPortrait ? (W - barW) / 2 : 26 * dpr;
      const by = H - barH - bottomPad;

      ctx.shadowColor = 'rgba(0,0,0,0.48)';
      ctx.shadowBlur = 18 * dpr;
      roundRect(ctx, bx, by, barW, barH, 12 * dpr);
      ctx.fillStyle = 'rgba(11,16,24,0.90)';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 1.1 * dpr;
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.stroke();

      // Top row: Route caption + odometer readout
      const fs = (isPortrait ? 13 : 14.5) * dpr;
      ctx.font = `700 ${fs}px ${FONT_STACK}`;
      ctx.fillStyle = '#ffffff';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      const rightText = `${curKm.toLocaleString()} ${tFn('kmUnit')}`;
      ctx.font = `800 ${13.5 * dpr}px ${FONT_STACK}`;
      const rw = ctx.measureText(rightText).width;
      ctx.font = `700 ${fs}px ${FONT_STACK}`;
      let cap = state.caption;
      const capMax = barW - rw - 48 * dpr;
      while (cap.length > 4 && ctx.measureText(cap).width > capMax) cap = cap.slice(0, -1);
      if (cap !== state.caption) cap = cap.slice(0, -1) + '…';
      ctx.fillText(cap, bx + 16 * dpr, by + 23 * dpr);

      ctx.textAlign = 'right';
      ctx.fillStyle = accent;
      ctx.font = `800 ${13.5 * dpr}px ${FONT_STACK}`;
      ctx.fillText(rightText, bx + barW - 16 * dpr, by + 23 * dpr);

      // Bottom row: Mini journey progress bar + waypoint dots
      const trackX = bx + 16 * dpr;
      const trackW = barW - 32 * dpr;
      const trackY = by + 48 * dpr;
      roundRect(ctx, trackX, trackY - 2 * dpr, trackW, 4 * dpr, 2 * dpr);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fill();
      roundRect(ctx, trackX, trackY - 2 * dpr, Math.max(4 * dpr, trackW * ratio), 4 * dpr, 2 * dpr);
      ctx.fillStyle = accent;
      ctx.fill();

      const n = Math.min(12, Math.max(2, state.stopCount || 2));
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        const dx = trackX + trackW * u;
        const done = ratio >= u - 0.01;
        ctx.beginPath();
        ctx.arc(dx, trackY, (done ? 4.2 : 3.2) * dpr, 0, Math.PI * 2);
        ctx.fillStyle = done ? '#ffffff' : 'rgba(180,192,208,0.45)';
        ctx.fill();
        if (done) {
          ctx.strokeStyle = accent;
          ctx.lineWidth = 1.6 * dpr;
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  /* ---------------------------------------------------------------------------
     6. Atmosphere: Parchment overlay, Vignette, Letterbox & Corner Ornaments
  --------------------------------------------------------------------------- */
  function drawAtmosphere(ctx, W, H, dpr, settings, mapMeta, assets, bearing = 0) {
    ctx.save();

    // Parchment grain texture (for vintage / ink map styles)
    const parch = assets && assets.overlays && assets.overlays.parchment;
    const pAlpha = mapMeta && Number(mapMeta.parchment) > 0 ? mapMeta.parchment : 0;
    if (pAlpha > 0 && parch && parch.complete && parch.naturalWidth) {
      ctx.save();
      ctx.globalAlpha = pAlpha;
      ctx.globalCompositeOperation = 'multiply';
      const pat = ctx.createPattern(parch, 'repeat');
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.restore();
    }

    // Cinematic Vignette
    if (settings.vignette) {
      const rg = ctx.createRadialGradient(
        W / 2, H / 2, Math.min(W, H) * 0.34,
        W / 2, H / 2, Math.max(W, H) * 0.72
      );
      rg.addColorStop(0, 'rgba(0,0,0,0)');
      rg.addColorStop(1, 'rgba(4,7,12,0.52)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);
    }

    // 2.35:1 Cinematic Letterbox (landscape ratios only)
    const isPortrait = settings.aspect === '9:16' || settings.aspect === '4:5';
    const barH = settings.letterbox && !isPortrait ? Math.round(H * 0.08) : 0;
    if (barH > 0) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, W, barH);
      ctx.fillRect(0, H - barH, W, barH);
    }

    // Corner ornament
    const orn = settings.ornament || 'none';
    if (orn === 'compass') {
      const compass = assets && assets.overlays && assets.overlays.compass;
      if (compass && compass.complete && compass.naturalWidth) {
        const size = (isPortrait ? 58 : 74) * dpr;
        const cx = W - size / 2 - 22 * dpr;
        const cy = barH + size / 2 + 20 * dpr;
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.translate(cx, cy);
        ctx.rotate((-bearing * Math.PI) / 180);
        ctx.shadowColor = 'rgba(0,0,0,0.4)';
        ctx.shadowBlur = 10 * dpr;
        ctx.drawImage(compass, -size / 2, -size / 2, size, size);
        ctx.restore();
      }
    } else if (orn === 'seal') {
      const seal = assets && assets.overlays && assets.overlays.seal;
      if (seal && seal.complete && seal.naturalWidth) {
        const size = (isPortrait ? 52 : 66) * dpr;
        const x = W - size - 24 * dpr;
        const y = barH + 22 * dpr;
        ctx.save();
        ctx.globalAlpha = 0.88;
        ctx.drawImage(seal, x, y, size, size);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  /* ---------------------------------------------------------------------------
     7. Enhanced Media Stack (3 frame styles + Ken Burns + smooth enter/exit)
  --------------------------------------------------------------------------- */
  function drawMediaCardEnhanced(ctx, stop, media, index, total, x, y, w, h, frame, band, alpha, rot, timeMs, primary, opts) {
    const {
      mediaFrame = 'polaroid', kenBurns = true, kbProgress = 0,
      mediaKindLabel, stopLabel, drawMediaContent, accent = '#ff5a3c',
    } = opts;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = clamp(alpha, 0, 1);

    const isStatic = media.kind === 'image';
    const zoom = kenBurns && isStatic && primary ? 1 + 0.065 * clamp(kbProgress, 0, 1) : 1;

    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 24 * (frame / 12);
    ctx.shadowOffsetY = 9;

    if (mediaFrame === 'cinema') {
      roundRect(ctx, -w / 2, -h / 2, w, h, 12);
      ctx.fillStyle = '#0e1218';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.save();
      roundRect(ctx, -w / 2, -h / 2, w, h, 12);
      ctx.clip();
      ctx.save();
      ctx.scale(zoom, zoom);
      drawMediaContent(ctx, media, -w / 2, -h / 2, w, h, timeMs);
      ctx.restore();
      if (primary) {
        const grad = ctx.createLinearGradient(0, h / 2 - band * 1.4, 0, h / 2);
        grad.addColorStop(0, 'rgba(6,10,16,0)');
        grad.addColorStop(1, 'rgba(6,10,16,0.84)');
        ctx.fillStyle = grad;
        ctx.fillRect(-w / 2, h / 2 - band * 1.4, w, band * 1.4);
        ctx.fillStyle = '#ffffff';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        const fs = Math.max(11, band * 0.36);
        ctx.font = `700 ${fs}px ${FONT_STACK}`;
        const label = stop.note ? `${stopLabel(stop)} · ${stop.note}` : stopLabel(stop);
        ctx.fillText(label, -w / 2 + 16, h / 2 - band * 0.45);
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(220,230,242,0.86)';
        ctx.font = `600 ${Math.max(10, fs * 0.85)}px ${FONT_STACK}`;
        ctx.fillText(`${index + 1} / ${total}`, w / 2 - 16, h / 2 - band * 0.45);
      }
      ctx.restore();
      roundRect(ctx, -w / 2, -h / 2, w, h, 12);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (mediaFrame === 'postcard') {
      roundRect(ctx, -w / 2 - frame, -h / 2 - frame, w + frame * 2, h + frame * 2 + band, 4);
      ctx.fillStyle = '#f8f0de';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = 'rgba(120,92,62,0.3)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.save();
      roundRect(ctx, -w / 2, -h / 2, w, h, 2);
      ctx.clip();
      ctx.save();
      ctx.scale(zoom, zoom);
      drawMediaContent(ctx, media, -w / 2, -h / 2, w, h, timeMs);
      ctx.restore();
      ctx.restore();

      if (primary) {
        const bandY = h / 2 + frame + band / 2 - 2;
        ctx.fillStyle = '#3c2e22';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        const fs = Math.max(10, band * 0.34);
        ctx.font = `700 ${fs}px ${SERIF_STACK}`;
        const label = stop.note ? `${stopLabel(stop)}  ·  ${stop.note}` : stopLabel(stop);
        ctx.fillText(label, -w / 2 + 4, bandY);
        ctx.textAlign = 'right';
        ctx.fillStyle = accent;
        ctx.font = `600 ${Math.max(10, fs * 0.85)}px ${FONT_STACK}`;
        ctx.fillText(`${index + 1} / ${total}`, w / 2 - 4, bandY);

        // Subtle circular postmark ring
        ctx.save();
        ctx.translate(w / 2 + frame - 26, -h / 2 - frame + 26);
        ctx.rotate(-0.2);
        ctx.strokeStyle = 'rgba(184,74,39,0.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    } else { // polaroid
      ctx.fillStyle = '#fff';
      roundRect(ctx, -w / 2 - frame, -h / 2 - frame, w + frame * 2, h + frame * 2 + band, 3);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.save();
      roundRect(ctx, -w / 2, -h / 2, w, h, 4);
      ctx.clip();
      ctx.save();
      ctx.scale(zoom, zoom);
      drawMediaContent(ctx, media, -w / 2, -h / 2, w, h, timeMs);
      ctx.restore();
      ctx.restore();
      if (primary) {
        const bandY = h / 2 + frame + band / 2 - 2;
        ctx.fillStyle = '#262626';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        const name = stop.note ? `${stopLabel(stop)} · ${stop.note}` : stopLabel(stop);
        const fs = Math.max(10, band * 0.34);
        ctx.font = `600 ${fs}px ${FONT_STACK}`;
        const maxName = w - 74;
        let shown = name;
        while (shown.length > 1 && ctx.measureText(shown).width > maxName) shown = shown.slice(0, -1);
        if (shown !== name) shown = shown.slice(0, -1) + '…';
        ctx.fillText(shown, -w / 2 + 3, bandY);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#777';
        ctx.fillText(`${index + 1} / ${total}`, w / 2 - 3, bandY);
      }
    }

    if (media.kind !== 'image') {
      const label = mediaKindLabel(media.kind);
      const fs = Math.max(9, w * 0.022);
      ctx.font = `700 ${fs}px ${FONT_STACK}`;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(6,10,14,0.78)';
      roundRect(ctx, -w / 2 + 8, -h / 2 + 8, tw + 12, fs + 8, 4);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, -w / 2 + 14, -h / 2 + 8 + (fs + 8) / 2);
    }

    ctx.restore();
  }

  window.TRIPTRAIL_FX = {
    drawCinematicTrail,
    drawWaypointsEnhanced,
    drawTitleCardEnhanced,
    drawOutroCard,
    drawTravelHud,
    drawAtmosphere,
    drawMediaCardEnhanced,
    roundRect,
  };
})();
