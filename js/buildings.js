// Golden Needle - 6 Architectural Needle-Structure Generators & Difficulty Engine
window.GoldenNeedle = window.GoldenNeedle || {};

(function (GN) {
  'use strict';

  const { createRNG, hashString, clamp } = GN.Math;

  const DIFFICULTIES = {
    easy: {
      id: 'easy',
      name: '入門 · 銀針初探',
      shortName: '入門',
      desc: '約 1.6 萬隻純銀鋼針，金針略粗且帶有柔和微光，藏於建築顯眼外觀。',
      needleCount: 16000,
      decoyRatio: 0.0,
      champagneRatio: 0.0,
      goldScaleLen: 1.18,
      goldScaleRad: 1.38,
      goldGlint: 1.0,
      maxHints: 3,
      preferredExposures: [2],
      starTimes: [65, 130]
    },
    normal: {
      id: 'normal',
      name: '進階 · 繁城迷光',
      shortName: '進階',
      desc: '約 3 萬隻精鋼與鈦銀針，偶見淺香檳色反光，金針藏於飛簷、拱廊或柱間。',
      needleCount: 30000,
      decoyRatio: 0.015,
      champagneRatio: 0.04,
      goldScaleLen: 1.08,
      goldScaleRad: 1.16,
      goldGlint: 0.55,
      maxHints: 2,
      preferredExposures: [2, 1],
      starTimes: [95, 190]
    },
    hard: {
      id: 'hard',
      name: '困難 · 銅金亂真',
      shortName: '困難',
      desc: '約 4.6 萬隻針並混入黃銅與古銅誘餌針，金針為標準尺寸，藏於深處凹廊。',
      needleCount: 46000,
      decoyRatio: 0.07,
      champagneRatio: 0.09,
      goldScaleLen: 1.0,
      goldScaleRad: 1.02,
      goldGlint: 0.2,
      maxHints: 2,
      preferredExposures: [1, 0],
      starTimes: [130, 250]
    },
    master: {
      id: 'master',
      name: '大師 · 六萬針海',
      shortName: '大師',
      desc: '超過 6.4 萬隻多色金屬針海、大量黃銅誘餌且關閉金針閃光，需善用剖面切片與掃光！',
      needleCount: 64000,
      decoyRatio: 0.13,
      champagneRatio: 0.14,
      goldScaleLen: 0.98,
      goldScaleRad: 0.96,
      goldGlint: 0.0,
      maxHints: 1,
      preferredExposures: [0, 1],
      starTimes: [180, 340]
    }
  };

  const BUILDINGS = {
    taipei_spire: {
      id: 'taipei_spire',
      name: '台北針塔',
      subtitle: '八重竹節摩天尖塔',
      icon: '🗼',
      desc: '由八層外擴斗節與高聳天線組成的現代竹節摩天大樓，無數垂直帷幕針與斜撐交織。',
      cameraTarget: [0, 15.5, 0],
      cameraDistance: 36,
      cameraPitch: 0.28,
      cameraYaw: 0.65,
      minY: 0,
      maxY: 36.5,
      maxRadius: 11.5
    },
    stepped_pyramid: {
      id: 'stepped_pyramid',
      name: '金字塔神殿',
      subtitle: '階梯聖壇與四方尖碑',
      icon: '🔺',
      desc: '十二層巨型針砌階梯神殿，四面通天石階直達頂端聖所，四角矗立細長方尖碑。',
      cameraTarget: [0, 7.5, 0],
      cameraDistance: 36,
      cameraPitch: 0.42,
      cameraYaw: 0.72,
      minY: 0,
      maxY: 21.5,
      maxRadius: 18.5
    },
    colosseum: {
      id: 'colosseum',
      name: '羅馬競技場',
      subtitle: '四層拱廊橢圓劇場',
      icon: '🏛️',
      desc: '重現經典殘缺頂冠與四層連續半圓拱廊，內部看台與地下通道皆由精密針列織成。',
      cameraTarget: [0, 5.2, 0],
      cameraDistance: 33,
      cameraPitch: 0.46,
      cameraYaw: 0.55,
      minY: 0,
      maxY: 13.5,
      maxRadius: 16.5
    },
    five_pagoda: {
      id: 'five_pagoda',
      name: '東方五重寶塔',
      subtitle: '飛簷斗拱與九輪相輪',
      icon: '🏯',
      desc: '五層漸收木構韻味寶塔，四角優雅上揚的飛簷由放射狀針羽排成，頂端立有九輪相輪。',
      cameraTarget: [0, 13.5, 0],
      cameraDistance: 34,
      cameraPitch: 0.30,
      cameraYaw: 0.68,
      minY: 0,
      maxY: 31.5,
      maxRadius: 12.0
    },
    grand_cathedral: {
      id: 'grand_cathedral',
      name: '穹頂大教堂',
      subtitle: '雙尖塔、玫瑰窗與肋骨穹頂',
      icon: '⛪',
      desc: '十字形哥德與文藝復興融合聖堂，中央巨型肋骨穹頂配雙鐘樓尖塔與放射玫瑰窗。',
      cameraTarget: [0, 10.5, 0],
      cameraDistance: 37,
      cameraPitch: 0.35,
      cameraYaw: 0.85,
      minY: 0,
      maxY: 26.5,
      maxRadius: 17.5
    },
    babel_helix: {
      id: 'babel_helix',
      name: '螺旋巴別塔',
      subtitle: '雙螺旋拱道與天際觀星環',
      icon: '🌀',
      desc: '盤旋直上雲霄的雙螺旋通天長廊，無數懸空針橋與斜拉桁架構築出迷宮般的空間。',
      cameraTarget: [0, 13.0, 0],
      cameraDistance: 35,
      cameraPitch: 0.34,
      cameraYaw: 0.5,
      minY: 0,
      maxY: 30.5,
      maxRadius: 13.0
    }
  };

  const CAMPAIGN_STAGES = [
    { id: 1, title: '銀塔啟程', building: 'taipei_spire', difficulty: 'easy', needleCount: 16000, seed: 1011 },
    { id: 2, title: '金字塔曙光', building: 'stepped_pyramid', difficulty: 'easy', needleCount: 18500, seed: 2022 },
    { id: 3, title: '古羅馬微光', building: 'colosseum', difficulty: 'normal', needleCount: 28000, seed: 3033 },
    { id: 4, title: '飛簷尋影', building: 'five_pagoda', difficulty: 'normal', needleCount: 32000, seed: 4044 },
    { id: 5, title: '穹頂聖光', building: 'grand_cathedral', difficulty: 'hard', needleCount: 44000, seed: 5055 },
    { id: 6, title: '巴別迷旋', building: 'babel_helix', difficulty: 'hard', needleCount: 48000, seed: 6066 },
    { id: 7, title: '萬針競技場', building: 'colosseum', difficulty: 'master', needleCount: 62000, seed: 7077 },
    { id: 8, title: '終極金針聖殿', building: 'grand_cathedral', difficulty: 'master', needleCount: 66000, seed: 8088 }
  ];

  // Dynamic growable builder for tens of thousands of needles
  class NeedleBuilder {
    constructor(capacity, rng) {
      this.cap = Math.max(1024, Math.ceil(capacity * 1.15));
      this.count = 0;
      this.rng = rng;

      this.pos = new Float32Array(this.cap * 3);
      this.dir = new Float32Array(this.cap * 3);
      this.meta = new Float32Array(this.cap * 4); // [len, rad, matType, ao]
      this.region = new Uint8Array(this.cap);
      this.exposure = new Uint8Array(this.cap);
      this.regionNames = [];
      this.regionMap = new Map();
    }

    getRegionId(name) {
      let id = this.regionMap.get(name);
      if (id === undefined) {
        id = this.regionNames.length;
        this.regionNames.push(name);
        this.regionMap.set(name, id);
      }
      return id;
    }

    ensureCapacity(extra) {
      if (this.count + extra <= this.cap) return;
      const newCap = Math.max(this.cap * 2, this.count + extra + 1024);
      const grow = (arr, stride) => {
        const next = new arr.constructor(newCap * stride);
        next.set(arr.subarray(0, this.count * stride));
        return next;
      };
      this.pos = grow(this.pos, 3);
      this.dir = grow(this.dir, 3);
      this.meta = grow(this.meta, 4);
      this.region = grow(this.region, 1);
      this.exposure = grow(this.exposure, 1);
      this.cap = newCap;
    }

    add(x, y, z, dx, dy, dz, len, rad, ao, regionId, exposure) {
      this.ensureCapacity(1);
      const i = this.count++;
      const i3 = i * 3;
      const i4 = i * 4;

      const dLen = Math.hypot(dx, dy, dz) || 1;
      this.pos[i3] = x;
      this.pos[i3 + 1] = y;
      this.pos[i3 + 2] = z;

      this.dir[i3] = dx / dLen;
      this.dir[i3 + 1] = dy / dLen;
      this.dir[i3 + 2] = dz / dLen;

      this.meta[i4] = len;
      this.meta[i4 + 1] = rad;
      this.meta[i4 + 2] = 0.0; // material assigned after structure built
      this.meta[i4 + 3] = clamp(ao, 0.28, 1.0);

      this.region[i] = regionId;
      this.exposure[i] = exposure;
    }

    // Add a structured line of needles between two 3D points
    addLine(x0, y0, z0, x1, y1, z1, count, orientMode, len, rad, ao, regionId, exposure, jitter = 0.03) {
      if (count <= 0) return;
      const rx = x1 - x0, ry = y1 - y0, rz = z1 - z0;
      const rng = this.rng;
      for (let k = 0; k < count; k++) {
        const t = count === 1 ? 0.5 : k / (count - 1);
        const jx = (rng() - 0.5) * jitter;
        const jy = (rng() - 0.5) * jitter;
        const jz = (rng() - 0.5) * jitter;
        const px = x0 + rx * t + jx;
        const py = y0 + ry * t + jy;
        const pz = z0 + rz * t + jz;

        let dx = rx, dy = ry, dz = rz;
        if (orientMode === 'up') {
          dx = (rng() - 0.5) * 0.06;
          dy = 1;
          dz = (rng() - 0.5) * 0.06;
        } else if (orientMode === 'out') {
          dx = px; dy = 0.15; dz = pz;
        } else if (orientMode === 'out_flat') {
          dx = px; dy = 0; dz = pz;
        }
        const lVar = len * (0.9 + rng() * 0.2);
        this.add(px, py, pz, dx, dy, dz, lVar, rad, ao, regionId, exposure);
      }
    }

    // Add a circle or ellipse ring of needles
    addEllipseRing(cx, cy, cz, rx, rz, count, orientMode, tiltY, len, rad, ao, regionId, exposure, angleStart = 0, angleEnd = Math.PI * 2) {
      if (count <= 0) return;
      const rng = this.rng;
      const span = angleEnd - angleStart;
      const fullCircle = Math.abs(span - Math.PI * 2) < 0.01;
      for (let k = 0; k < count; k++) {
        const t = fullCircle ? k / count : (count === 1 ? 0.5 : k / (count - 1));
        const a = angleStart + span * t;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const px = cx + ca * rx + (rng() - 0.5) * 0.03;
        const py = cy + (rng() - 0.5) * 0.025;
        const pz = cz + sa * rz + (rng() - 0.5) * 0.03;

        let dx = 0, dy = 1, dz = 0;
        if (orientMode === 'tangent') {
          dx = -sa * rx;
          dy = tiltY;
          dz = ca * rz;
        } else if (orientMode === 'radial') {
          dx = ca;
          dy = tiltY;
          dz = sa;
        } else if (orientMode === 'vertical') {
          dx = ca * tiltY;
          dy = 1;
          dz = sa * tiltY;
        }
        this.add(px, py, pz, dx, dy, dz, len * (0.92 + rng() * 0.16), rad, ao, regionId, exposure);
      }
    }

    // Add a square/rectangular perimeter ring of needles
    addRectRing(cx, cy, cz, hx, hz, perSide, orientMode, len, rad, ao, regionId, exposure) {
      const n = Math.max(2, Math.round(perSide));
      const corners = [
        [cx - hx, cz - hz],
        [cx + hx, cz - hz],
        [cx + hx, cz + hz],
        [cx - hx, cz + hz]
      ];
      for (let s = 0; s < 4; s++) {
        const c0 = corners[s];
        const c1 = corners[(s + 1) % 4];
        this.addLine(c0[0], cy, c0[1], c1[0], cy, c1[1], n, orientMode, len, rad, ao, regionId, exposure, 0.025);
      }
    }

    // Add a semicircular or pointed Gothic arch in 3D space
    addArch(cx, cy, cz, halfSpan, archHeight, rotY, count, pointed, len, rad, ao, regionId, exposure) {
      if (count <= 0) return;
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      for (let k = 0; k < count; k++) {
        const t = count === 1 ? 0.5 : k / (count - 1);
        const angle = t * Math.PI;
        let lx, ly, tx, ty;
        if (pointed) {
          // Pointed Gothic arch
          const side = t < 0.5 ? -1 : 1;
          const u = t < 0.5 ? t * 2 : (1 - t) * 2; // 0 at base, 1 at apex
          lx = side * halfSpan * Math.pow(1 - u, 0.78);
          ly = archHeight * Math.sin(u * Math.PI * 0.5);
          tx = -side * halfSpan * 0.78;
          ty = archHeight * Math.cos(u * Math.PI * 0.5) * (t < 0.5 ? 1 : -1);
        } else {
          lx = -Math.cos(angle) * halfSpan;
          ly = Math.sin(angle) * archHeight;
          tx = Math.sin(angle) * halfSpan;
          ty = Math.cos(angle) * archHeight;
        }
        const px = cx + lx * cosR;
        const pz = cz - lx * sinR;
        const py = cy + ly;
        const dx = tx * cosR;
        const dz = -tx * sinR;
        const dy = ty;
        this.add(px, py, pz, dx, dy, dz, len, rad, ao, regionId, exposure);
      }
    }

    // Add a dense rectangular wall panel of needles
    addWallPanel(x0, z0, x1, z1, yBottom, yTop, cols, rows, orient, len, rad, ao, regionId, exposure) {
      const c = Math.max(2, Math.round(cols));
      const r = Math.max(2, Math.round(rows));
      const rng = this.rng;
      const dxWall = x1 - x0;
      const dzWall = z1 - z0;
      for (let j = 0; j < r; j++) {
        const ty = r === 1 ? 0.5 : j / (r - 1);
        const py = yBottom + (yTop - yBottom) * ty;
        for (let i = 0; i < c; i++) {
          const tx = c === 1 ? 0.5 : i / (c - 1);
          const px = x0 + dxWall * tx + (rng() - 0.5) * 0.03;
          const pz = z0 + dzWall * tx + (rng() - 0.5) * 0.03;
          let dx = 0, dy = 1, dz = 0;
          if (orient === 'horiz') {
            dx = dxWall; dy = 0; dz = dzWall;
          } else if (orient === 'diag') {
            dx = dxWall * 0.5; dy = (yTop - yBottom) * 0.5; dz = dzWall * 0.5;
          }
          this.add(px, py, pz, dx, dy, dz, len * (0.9 + rng() * 0.2), rad, ao, regionId, exposure);
        }
      }
    }
  }

  // =========================================================================
  // 1. TAIPEI SPIRE (台北針塔 - Bamboo Skyscraper)
  // =========================================================================
  function buildTaipeiSpire(b, targetCount) {
    const scale = Math.sqrt(targetCount / 11800);
    const rng = b.rng;

    const rBase = b.getRegionId('基座大廳與廣場');
    const rLowSeg = b.getRegionId('低層斗節（第 1–3 節）');
    const rMidSeg = b.getRegionId('中層斗節（第 4–6 節）');
    const rHighSeg = b.getRegionId('高層斗節（第 7–8 節）');
    const rCore = b.getRegionId('內部鋼骨核心筒');
    const rCrown = b.getRegionId('觀景台與針峰天線');

    // 1. Tapered pedestal podium (y: 0 -> 6.0)
    const baseLayers = Math.max(10, Math.round(16 * scale));
    for (let l = 0; l < baseLayers; l++) {
      const t = l / (baseLayers - 1);
      const y = 0.25 + t * 5.75;
      const half = 5.4 - t * 1.45;
      const perSide = Math.round(24 * scale);
      b.addRectRing(0, y, 0, half, half, perSide, l % 3 === 0 ? 'along' : 'up', 0.85, 1.0, 0.72 + t * 0.12, rBase, 2);
      // Inner recessed colonnade inside base
      if (l % 2 === 0) {
        b.addRectRing(0, y, 0, half * 0.78, half * 0.78, Math.round(14 * scale), 'up', 0.8, 0.92, 0.48, rCore, 0);
      }
    }

    // Corner diagonal buttresses on base
    for (let c = 0; c < 4; c++) {
      const sx = c === 0 || c === 3 ? -1 : 1;
      const sz = c < 2 ? -1 : 1;
      b.addLine(sx * 6.3, 0.2, sz * 6.3, sx * 4.0, 6.0, sz * 4.0, Math.round(34 * scale), 'along', 0.95, 1.1, 0.9, rBase, 2);
      // Entrance plaza colonnade rings
      b.addLine(sx * 7.8, 0.2, sz * 2.2, sx * 7.8, 2.2, sz * 2.2, Math.round(12 * scale), 'up', 0.75, 0.95, 0.85, rBase, 2);
    }

    // 2. Eight Iconic Flared Bamboo Segments (y: 6.0 -> 26.0)
    const segCount = 8;
    const segHeight = 2.5;
    for (let s = 0; s < segCount; s++) {
      const y0 = 6.0 + s * segHeight;
      const y1 = y0 + segHeight;
      const reg = s < 3 ? rLowSeg : (s < 6 ? rMidSeg : rHighSeg);
      const hBottom = 3.35 - s * 0.14;
      const hTop = hBottom + 0.72; // outward flare!

      const rows = Math.max(7, Math.round(10 * scale));
      const perSide = Math.max(12, Math.round((20 - s * 0.7) * scale));

      // Fluted curtain wall needles flaring upward
      for (let r = 0; r < rows; r++) {
        const ty = r / (rows - 1);
        const y = y0 + ty * segHeight;
        const hw = hBottom + (hTop - hBottom) * ty;
        const isEave = r === rows - 1;
        const orient = isEave ? 'along' : 'up';
        const exp = isEave ? 2 : (r === 0 ? 1 : 2);
        const ao = isEave ? 0.96 : (0.68 + ty * 0.24);
        b.addRectRing(0, y, 0, hw, hw, perSide, orient, isEave ? 0.78 : 0.72, isEave ? 1.08 : 0.94, ao, reg, exp);

        // Recessed shadow floor slab inside each segment
        if (r % 2 === 1) {
          b.addRectRing(0, y, 0, hw * 0.68, hw * 0.68, Math.round(perSide * 0.55), 'along', 0.75, 0.88, 0.42, rCore, 0);
        }
      }

      // Upturned corner ornament fans (如意雲紋針翼) at top of each bamboo segment
      for (let c = 0; c < 4; c++) {
        const sx = c === 0 || c === 3 ? -1 : 1;
        const sz = c < 2 ? -1 : 1;
        // Diagonal rib along flared corner
        b.addLine(sx * hBottom, y0, sz * hBottom, sx * (hTop + 0.22), y1 + 0.18, sz * (hTop + 0.22), Math.round(14 * scale), 'along', 0.85, 1.05, 0.95, reg, 2);
        // Radiating fan of needles at corner eave
        const fanN = Math.max(4, Math.round(6 * scale));
        for (let f = 0; f < fanN; f++) {
          const ft = f / Math.max(1, fanN - 1);
          const ox = sx * (hTop + 0.15 + ft * 0.55);
          const oz = sz * (hTop + 0.15 + ft * 0.55);
          const oy = y1 - 0.15 + ft * 0.55;
          b.add(ox, oy, oz, sx, 0.65 + ft * 0.5, sz, 0.75, 0.95, 0.98, reg, 2);
        }
      }

      // Central circular/diamond emblem on the 4 facades of every segment
      const midY = (y0 + y1) * 0.5;
      const midW = (hBottom + hTop) * 0.5 + 0.12;
      for (let f = 0; f < 4; f++) {
        const a = f * Math.PI * 0.5;
        const nx = Math.cos(a), nz = Math.sin(a);
        const tx = -nz, tz = nx;
        const emN = Math.max(6, Math.round(10 * scale));
        for (let e = 0; e < emN; e++) {
          const ea = (e / emN) * Math.PI * 2;
          const rEm = 0.58;
          const px = nx * midW + tx * Math.cos(ea) * rEm;
          const py = midY + Math.sin(ea) * rEm;
          const pz = nz * midW + tz * Math.cos(ea) * rEm;
          b.add(px, py, pz, tx * Math.cos(ea) + nx * 0.25, Math.sin(ea), tz * Math.cos(ea) + nz * 0.25, 0.55, 0.9, 0.92, reg, 1);
        }
      }
    }

    // 3. Internal Structural Core (visible via Cross-Section Slicer!)
    const coreHSteps = Math.max(24, Math.round(44 * scale));
    for (let h = 0; h < coreHSteps; h++) {
      const y = 1.0 + (h / coreHSteps) * 25.5;
      const rCoreRad = 1.45 - (y / 28) * 0.45;
      b.addEllipseRing(0, y, 0, rCoreRad, rCoreRad, Math.round(16 * scale), h % 3 === 0 ? 'tangent' : 'vertical', 0, 0.8, 0.88, 0.36, rCore, 0);
    }

    // 4. Crown Observatory & Towering Needle Spire (y: 26.0 -> 36.5)
    const crownLevels = Math.max(12, Math.round(20 * scale));
    for (let l = 0; l < crownLevels; l++) {
      const t = l / (crownLevels - 1);
      const y = 26.0 + t * 4.0;
      const hw = 2.4 * (1 - t * 0.52);
      b.addRectRing(0, y, 0, hw, hw, Math.round((16 - t * 6) * scale), l % 2 === 0 ? 'up' : 'along', 0.72, 0.95, 0.88 + t * 0.1, rCrown, 2);
    }

    // Tall tapered spire mast
    const spireLayers = Math.max(18, Math.round(32 * scale));
    for (let l = 0; l < spireLayers; l++) {
      const t = l / (spireLayers - 1);
      const y = 30.0 + t * 6.3;
      const r = Math.max(0.08, 0.95 * (1 - t * 0.92));
      const cnt = Math.max(4, Math.round((14 - t * 10) * scale));
      b.addEllipseRing(0, y, 0, r, r, cnt, 'vertical', -0.15, 0.85, 0.95, 0.94, rCrown, 2);
    }
    // Pinnacle needle cluster
    for (let k = 0; k < Math.round(16 * scale); k++) {
      const a = (k / Math.round(16 * scale)) * Math.PI * 2;
      b.add(Math.cos(a) * 0.12, 35.8 + rng() * 0.7, Math.sin(a) * 0.12, Math.cos(a) * 0.12, 1, Math.sin(a) * 0.12, 1.15, 1.05, 1.0, rCrown, 2);
    }
  }

  // =========================================================================
  // 2. GRAND STEPPED PYRAMID & OBELISKS (金字塔神殿)
  // =========================================================================
  function buildSteppedPyramid(b, targetCount) {
    const scale = Math.sqrt(targetCount / 12600);
    const rLow = b.getRegionId('神殿下層階梯');
    const rMid = b.getRegionId('神殿中層台座');
    const rTop = b.getRegionId('頂端聖壇神龕');
    const rStair = b.getRegionId('四面通天石階');
    const rObelisk = b.getRegionId('四角方尖碑');
    const rInner = b.getRegionId('神殿內部密室');

    const tiers = 12;
    const tierH = 1.28;
    for (let t = 0; t < tiers; t++) {
      const y0 = t * tierH;
      const half = 12.2 - t * 0.86;
      const reg = t < 4 ? rLow : (t < 9 ? rMid : rTop);
      const subRows = Math.max(3, Math.round(4.5 * scale));
      const perSide = Math.max(10, Math.round((half * 3.1) * scale));

      for (let sr = 0; sr < subRows; sr++) {
        const f = sr / subRows;
        const y = y0 + 0.18 + f * tierH;
        const hw = half - f * 0.18;
        const orient = sr === subRows - 1 ? 'along' : 'up';
        b.addRectRing(0, y, 0, hw, hw, perSide, orient, 0.78, 0.96, 0.66 + (t / tiers) * 0.28, reg, sr === subRows - 1 ? 2 : 1);
      }

      // Horizontal terrace deck needles stepping inward
      const deckSteps = Math.max(2, Math.round(2.5 * scale));
      for (let ds = 0; ds < deckSteps; ds++) {
        const hw = half - 0.25 - (ds / deckSteps) * 0.55;
        b.addRectRing(0, y0 + tierH, 0, hw, hw, Math.round(perSide * 0.8), 'along', 0.72, 0.9, 0.78, reg, 2);
      }

      // Internal chamber rings (for cross-section discovery!)
      if (t < 9) {
        const innerW = Math.max(1.8, half * 0.45);
        b.addRectRing(0, y0 + 0.6, 0, innerW, innerW, Math.round(perSide * 0.35), 'up', 0.8, 0.88, 0.38, rInner, 0);
      }
    }

    // 4 Grand Monumental Stairways climbing each cardinal face
    const stairSteps = Math.max(28, Math.round(46 * scale));
    for (let side = 0; side < 4; side++) {
      const a = side * Math.PI * 0.5;
      const nx = Math.cos(a), nz = Math.sin(a);
      const tx = -nz, tz = nx;
      for (let s = 0; s < stairSteps; s++) {
        const u = s / (stairSteps - 1);
        const y = 0.2 + u * (tiers * tierH);
        const dist = 13.0 - u * (13.0 - 2.3);
        const stairW = 1.95 - u * 0.45;
        const stepN = Math.max(6, Math.round(10 * scale));
        b.addLine(
          nx * dist - tx * stairW, y, nz * dist - tz * stairW,
          nx * dist + tx * stairW, y, nz * dist + tz * stairW,
          stepN, 'along', 0.68, 0.95, 0.88, rStair, 2, 0.02
        );
      }
      // Twin sloping balustrades flanking each staircase
      for (const sign of [-1, 1]) {
        b.addLine(
          nx * 13.2 + tx * sign * 2.1, 0.4, nz * 13.2 + tz * sign * 2.1,
          nx * 2.4 + tx * sign * 1.6, tiers * tierH + 0.4, nz * 2.4 + tz * sign * 1.6,
          Math.round(38 * scale), 'along', 0.88, 1.08, 0.95, rStair, 2
        );
      }
    }

    // Summit Sanctuary Temple (y: 15.4 -> 21.0)
    const sy0 = tiers * tierH;
    const colsPerSide = Math.max(6, Math.round(9 * scale));
    for (let r = 0; r < Math.max(6, Math.round(10 * scale)); r++) {
      const ty = r / Math.max(5, Math.round(10 * scale) - 1);
      b.addRectRing(0, sy0 + 0.3 + ty * 3.1, 0, 2.1, 2.1, colsPerSide, r % 2 === 0 ? 'up' : 'along', 0.72, 0.95, 0.88, rTop, 2);
    }
    // Pyramidion golden-ratio capstone roof
    const capLayers = Math.max(8, Math.round(12 * scale));
    for (let l = 0; l < capLayers; l++) {
      const u = l / (capLayers - 1);
      const hw = Math.max(0.08, 2.45 * (1 - u));
      b.addRectRing(0, sy0 + 3.4 + u * 2.5, 0, hw, hw, Math.max(4, Math.round((12 - u * 9) * scale)), 'along', 0.7, 0.95, 0.95, rTop, 2);
    }

    // 4 Corner Obelisks guarding the temple courtyard
    const obDist = 13.8;
    for (let c = 0; c < 4; c++) {
      const sx = c === 0 || c === 3 ? -1 : 1;
      const sz = c < 2 ? -1 : 1;
      const ox = sx * obDist;
      const oz = sz * obDist;
      const obH = 11.2;
      const obLayers = Math.max(14, Math.round(24 * scale));
      for (let l = 0; l < obLayers; l++) {
        const u = l / (obLayers - 1);
        const y = 0.25 + u * obH;
        const hw = u < 0.82 ? (0.95 - u * 0.42) : Math.max(0.05, 0.6 * (1 - (u - 0.82) / 0.18));
        b.addRectRing(ox, y, oz, hw, hw, Math.max(3, Math.round(6 * scale)), u < 0.82 ? 'up' : 'along', 0.78, 0.96, 0.86 + u * 0.12, rObelisk, 2);
      }
    }
  }

  // =========================================================================
  // 3. COLOSSEUM AMPHITHEATER (羅馬競技場)
  // =========================================================================
  function buildColosseum(b, targetCount) {
    const scale = Math.sqrt(targetCount / 7600);
    const rOuter = b.getRegionId('外層拱廊立面');
    const rCrown = b.getRegionId('頂層殘缺高牆');
    const rMidRing = b.getRegionId('中層環形迴廊');
    const rSeating = b.getRegionId('階梯觀眾席看台');
    const rArena = b.getRegionId('中央競技場與地下通道');

    const rxOut = 14.2, rzOut = 11.2;
    const stories = 4;
    const storyH = 2.85;
    const bayCount = 36;

    // 4 Stories of Elliptical Arcades (classic half-ruined 4th floor silhouette!)
    for (let st = 0; st < stories; st++) {
      const y0 = st * storyH;
      const isTopRuined = st === 3;
      const reg = isTopRuined ? rCrown : rOuter;
      const angleStart = isTopRuined ? -0.35 : 0;
      const angleEnd = isTopRuined ? Math.PI * 1.15 : Math.PI * 2;

      // Continuous elliptical cornice rings (bottom & top of each story)
      const ringN = Math.round((isTopRuined ? 140 : 220) * scale);
      b.addEllipseRing(0, y0 + 0.12, 0, rxOut, rzOut, ringN, 'tangent', 0, 0.82, 1.0, 0.82 + st * 0.04, reg, 2, angleStart, angleEnd);
      b.addEllipseRing(0, y0 + storyH - 0.12, 0, rxOut, rzOut, ringN, 'tangent', 0, 0.82, 1.02, 0.88 + st * 0.03, reg, 2, angleStart, angleEnd);
      // Inner fascia ring for thickness
      b.addEllipseRing(0, y0 + storyH * 0.5, 0, rxOut - 1.35, rzOut - 1.35, Math.round(ringN * 0.72), 'tangent', 0, 0.78, 0.9, 0.52, rMidRing, 1, angleStart, angleEnd);

      // Pillars & Arches around the ellipse
      for (let bay = 0; bay < bayCount; bay++) {
        const a0 = (bay / bayCount) * Math.PI * 2;
        const a1 = ((bay + 1) / bayCount) * Math.PI * 2;
        const aMid = (a0 + a1) * 0.5;
        if (isTopRuined && (aMid > Math.PI * 1.12 && aMid < Math.PI * 1.88)) continue;

        const px = Math.cos(a0) * rxOut;
        const pz = Math.sin(a0) * rzOut;
        // Outer engaged pillar
        b.addLine(px, y0 + 0.15, pz, px, y0 + storyH - 0.15, pz, Math.max(5, Math.round(8 * scale)), 'up', 0.75, 1.0, 0.85, reg, 2, 0.02);
        // Radial vault wall connecting outer arcade to inner corridor
        const ix = Math.cos(a0) * (rxOut - 1.5);
        const iz = Math.sin(a0) * (rzOut - 1.5);
        if (bay % 2 === 0) {
          b.addLine(px, y0 + storyH * 0.6, pz, ix, y0 + storyH * 0.6, iz, Math.max(3, Math.round(5 * scale)), 'along', 0.72, 0.88, 0.45, rMidRing, 0, 0.02);
        }

        // Semicircular arch spanning each bay (stories 0..2)
        if (!isTopRuined) {
          const cx = Math.cos(aMid) * rxOut;
          const cz = Math.sin(aMid) * rzOut;
          const tx = -Math.sin(aMid) * rxOut;
          const tz = Math.cos(aMid) * rzOut;
          const rotY = -Math.atan2(tz, tx);
          const chordHalf = Math.hypot(Math.cos(a1) * rxOut - px, Math.sin(a1) * rzOut - pz) * 0.46;
          b.addArch(cx, y0 + storyH * 0.48, cz, chordHalf, storyH * 0.42, rotY, Math.max(7, Math.round(11 * scale)), false, 0.62, 0.92, 0.88, reg, 2);
        } else {
          // Top attic wall pilasters & square windows
          const cx = Math.cos(aMid) * rxOut;
          const cz = Math.sin(aMid) * rzOut;
          b.addLine(cx, y0 + 0.35, cz, cx, y0 + storyH - 0.35, cz, Math.max(4, Math.round(6 * scale)), 'up', 0.7, 0.9, 0.84, rCrown, 2, 0.02);
        }
      }
    }

    // Sloping Interior Tiered Seating Bowl (Cavea)
    const seatTiers = Math.max(10, Math.round(15 * scale));
    for (let t = 0; t < seatTiers; t++) {
      const u = t / (seatTiers - 1);
      const y = 1.1 + u * 7.2;
      const rx = 6.8 + u * 5.7;
      const rz = 4.6 + u * 5.0;
      const cnt = Math.round((85 + u * 95) * scale);
      b.addEllipseRing(0, y, 0, rx, rz, cnt, 'tangent', 0, 0.76, 0.92, 0.56 + u * 0.25, rSeating, u > 0.35 ? 1 : 0);
    }

    // Radial structural ribs supporting seating tiers
    const ribCount = 24;
    for (let r = 0; r < ribCount; r++) {
      const a = (r / ribCount) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      b.addLine(ca * 6.8, 1.0, sa * 4.6, ca * 12.6, 8.3, sa * 9.7, Math.max(10, Math.round(16 * scale)), 'along', 0.85, 0.95, 0.64, rSeating, 1);
    }

    // Arena Perimeter Wall & Subterranean Hypogeum Maze Walls
    for (let h = 0; h < 3; h++) {
      b.addEllipseRing(0, 0.25 + h * 0.4, 0, 6.5, 4.3, Math.round(80 * scale), h === 1 ? 'vertical' : 'tangent', 0, 0.7, 0.92, 0.72, rArena, 1);
    }
    const hypoWalls = [-3.2, -1.6, 0, 1.6, 3.2];
    for (const zOff of hypoWalls) {
      const halfX = 5.8 * Math.sqrt(Math.max(0.05, 1 - (zOff * zOff) / (4.1 * 4.1)));
      b.addWallPanel(-halfX, zOff, halfX, zOff, 0.15, 0.95, Math.round(halfX * 4.2 * scale), Math.max(2, Math.round(3 * scale)), 'up', 0.62, 0.88, 0.62, rArena, 1);
    }
  }

  // =========================================================================
  // 4. FIVE-STORY PAGODA (東方五重寶塔)
  // =========================================================================
  function buildFivePagoda(b, targetCount) {
    const scale = Math.sqrt(targetCount / 8500);
    const rTerrace = b.getRegionId('基座台階與石欄');
    const rLowEave = b.getRegionId('一、二層飛簷與迴廊');
    const rMidEave = b.getRegionId('三、四層飛簷與斗拱');
    const rTopEave = b.getRegionId('五層頂蓋飛簷');
    const rCore = b.getRegionId('塔身心柱與內室');
    const rFinial = b.getRegionId('塔頂九輪相輪');

    // Raised stone terrace
    for (let l = 0; l < Math.max(4, Math.round(7 * scale)); l++) {
      const y = 0.2 + l * 0.34;
      const hw = 7.4 - l * 0.14;
      b.addRectRing(0, y, 0, hw, hw, Math.round(32 * scale), l % 2 === 0 ? 'along' : 'up', 0.8, 0.96, 0.76, rTerrace, 2);
    }
    // Terrace balustrade railing
    b.addRectRing(0, 2.75, 0, 6.4, 6.4, Math.round(34 * scale), 'up', 0.68, 0.9, 0.88, rTerrace, 2);
    b.addRectRing(0, 3.05, 0, 6.4, 6.4, Math.round(34 * scale), 'along', 0.72, 0.92, 0.92, rTerrace, 2);

    // 5 diminishing pagoda tiers (y: 2.5 -> 24.0)
    const stories = 5;
    let curY = 2.5;
    for (let s = 0; s < stories; s++) {
      const reg = s < 2 ? rLowEave : (s < 4 ? rMidEave : rTopEave);
      const shrink = 1 - s * 0.135;
      const bodyW = 4.5 * shrink;
      const bodyH = (s === 0 ? 4.3 : 3.7) * (1 - s * 0.04);
      const eaveOuter = bodyW + 2.45 * shrink;
      const roofRise = 1.65 * shrink;

      // Core walls & columns
      const wallRows = Math.max(6, Math.round(10 * scale));
      const perSide = Math.max(10, Math.round(18 * shrink * scale));
      for (let r = 0; r < wallRows; r++) {
        const ty = r / (wallRows - 1);
        const y = curY + ty * bodyH;
        b.addRectRing(0, y, 0, bodyW, bodyW, perSide, r % 3 === 0 ? 'along' : 'up', 0.76, 0.94, 0.62 + ty * 0.18, reg, 1);
      }
      // Balcony railing around each upper tier
      if (s > 0) {
        const balW = bodyW + 0.85 * shrink;
        b.addRectRing(0, curY + 0.55, 0, balW, balW, Math.round(perSide * 1.15), 'up', 0.62, 0.88, 0.84, reg, 2);
        b.addRectRing(0, curY + 0.85, 0, balW, balW, Math.round(perSide * 1.15), 'along', 0.65, 0.9, 0.9, reg, 2);
      }

      // Sweeping curved upturned Flying Eaves (飛簷)
      const roofLayers = Math.max(8, Math.round(14 * scale));
      for (let rl = 0; rl < roofLayers; rl++) {
        const u = rl / (roofLayers - 1); // 0 = outer eave tip, 1 = inner roof ridge
        const hw = eaveOuter * (1 - u) + (bodyW * 0.82) * u;
        const baseRoofY = curY + bodyH - 0.35 + Math.pow(u, 1.35) * roofRise;
        const nSide = Math.max(10, Math.round((24 * shrink * (1 - u * 0.35)) * scale));

        // 4 edges with graceful upward corner curve (飛簷翹角!)
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        for (let side = 0; side < 4; side++) {
          const c0 = corners[side];
          const c1 = corners[(side + 1) % 4];
          for (let k = 0; k < nSide; k++) {
            const t = k / (nSide - 1);
            const sx = c0[0] + (c1[0] - c0[0]) * t;
            const sz = c0[1] + (c1[1] - c0[1]) * t;
            const edgeFactor = Math.abs(t - 0.5) * 2.0; // 0 at center, 1 at corner
            const cornerCurl = Math.pow(edgeFactor, 2.4) * (1 - u) * 1.15 * shrink;
            const px = sx * hw;
            const pz = sz * hw;
            const py = baseRoofY + cornerCurl;
            // Radial rafter needle sloping from roof down-outward and curling up at corner
            const dx = px;
            const dz = pz;
            const dy = -0.38 * Math.hypot(px, pz) + cornerCurl * 1.2;
            b.add(px, py, pz, dx, dy, dz, 0.82 * (0.85 + 0.3 * shrink), 0.94, 0.74 + (1 - u) * 0.24, reg, u < 0.45 ? 2 : 1);
          }
        }
      }

      // 4 prominent diagonal hip ridges & corner wind-bells
      for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        b.addLine(
          cx * bodyW * 0.85, curY + bodyH + roofRise, cz * bodyW * 0.85,
          cx * (eaveOuter + 0.35), curY + bodyH + 0.65 * shrink, cz * (eaveOuter + 0.35),
          Math.max(8, Math.round(14 * scale)), 'along', 0.85, 1.05, 0.98, reg, 2
        );
        // Hanging corner bell needle drop
        b.add(cx * (eaveOuter + 0.22), curY + bodyH + 0.15 * shrink, cz * (eaveOuter + 0.22), 0, -1, 0, 0.72, 1.05, 0.95, reg, 2);
      }

      curY += bodyH + roofRise * 0.68;
    }

    // Central Heart Pillar (心柱) running through the entire pagoda interior
    const coreSteps = Math.max(24, Math.round(42 * scale));
    for (let k = 0; k < coreSteps; k++) {
      const y = 2.0 + (k / coreSteps) * (curY - 1.5);
      b.addEllipseRing(0, y, 0, 0.9, 0.9, Math.round(12 * scale), k % 2 === 0 ? 'vertical' : 'tangent', 0, 0.82, 0.9, 0.36, rCore, 0);
    }

    // Nine-Ring Spire Finial (相輪, curY -> curY + 7.5)
    const finialBase = curY + 0.4;
    b.addLine(0, finialBase, 0, 0, finialBase + 7.4, 0, Math.round(30 * scale), 'up', 0.95, 1.15, 0.98, rFinial, 2, 0.01);
    for (let ring = 0; ring < 9; ring++) {
      const ry = finialBase + 0.7 + ring * 0.62;
      const radR = 1.05 - ring * 0.075;
      b.addEllipseRing(0, ry, 0, radR, radR, Math.max(10, Math.round(18 * scale)), 'radial', 0.15, 0.65, 0.95, 0.96, rFinial, 2);
    }
  }

  // =========================================================================
  // 5. GRAND CATHEDRAL & DOME (穹頂大教堂)
  // =========================================================================
  function buildGrandCathedral(b, targetCount) {
    const scale = Math.sqrt(targetCount / 10000);
    const rNave = b.getRegionId('主殿拱廊與飛扶壁');
    const rTransept = b.getRegionId('南北翼廊聖殿');
    const rDome = b.getRegionId('中央肋骨穹頂與採光塔');
    const rTowers = b.getRegionId('西側雙鐘樓尖塔');
    const rRose = b.getRegionId('正門玫瑰窗');
    const rInterior = b.getRegionId('聖堂中殿內部柱列');

    // Stepped plinth base
    b.addRectRing(0, 0.3, 0, 14.5, 9.2, Math.round(42 * scale), 'along', 0.85, 0.98, 0.74, rNave, 2);

    // 1. Main Nave (x: -11 -> +11, z: -4.2 -> +4.2, height: 0 -> 9.2)
    const bayN = 10;
    for (let i = 0; i <= bayN; i++) {
      const x = -10.5 + (i / bayN) * 21.0;
      for (const sz of [-1, 1]) {
        // Outer aisle piers
        b.addLine(x, 0.4, sz * 4.4, x, 8.8, sz * 4.4, Math.max(8, Math.round(13 * scale)), 'up', 0.78, 0.98, 0.78, rNave, 2, 0.02);
        // Inner nave arcade columns (interior!)
        b.addLine(x, 0.4, sz * 2.2, x, 7.8, sz * 2.2, Math.max(6, Math.round(10 * scale)), 'up', 0.76, 0.9, 0.42, rInterior, 0, 0.02);
        // Gothic Flying Buttresses arcing from outer piers to upper nave wall
        if (Math.abs(x) > 3.6 && Math.abs(x) < 9.2) {
          b.addLine(x, 0.4, sz * 6.6, x, 6.2, sz * 6.6, Math.max(5, Math.round(8 * scale)), 'up', 0.75, 0.96, 0.85, rNave, 2, 0.02);
          b.addLine(x, 5.2, sz * 6.5, x, 8.4, sz * 4.3, Math.max(5, Math.round(8 * scale)), 'along', 0.76, 0.95, 0.9, rNave, 2, 0.02);
          b.addLine(x, 3.6, sz * 6.5, x, 6.6, sz * 4.3, Math.max(4, Math.round(7 * scale)), 'along', 0.72, 0.9, 0.82, rNave, 1, 0.02);
        }
        // Pointed arches along nave flank
        if (i < bayN && Math.abs(x + 1.05) > 2.5) {
          b.addArch(x + 1.05, 4.2, sz * 4.4, 0.95, 2.2, 0, Math.max(7, Math.round(10 * scale)), true, 0.62, 0.9, 0.82, rNave, 1);
        }
      }
      // Transverse pitched roof trusses
      if (Math.abs(x) > 4.2) {
        b.addLine(x, 8.8, -4.4, x, 12.2, 0, Math.max(6, Math.round(10 * scale)), 'along', 0.76, 0.92, 0.86, rNave, 2);
        b.addLine(x, 8.8, 4.4, x, 12.2, 0, Math.max(6, Math.round(10 * scale)), 'along', 0.76, 0.92, 0.86, rNave, 2);
      }
    }
    // Longitudinal cornice & roof ridge beams
    for (const sz of [-1, 1]) {
      b.addLine(-10.5, 8.8, sz * 4.4, 10.5, 8.8, sz * 4.4, Math.round(62 * scale), 'along', 0.8, 0.98, 0.86, rNave, 2);
      b.addLine(-10.5, 4.2, sz * 4.4, 10.5, 4.2, sz * 4.4, Math.round(52 * scale), 'along', 0.75, 0.92, 0.74, rNave, 1);
    }
    b.addLine(-10.5, 12.2, 0, -4.4, 12.2, 0, Math.round(24 * scale), 'along', 0.8, 1.0, 0.95, rNave, 2);
    b.addLine(4.4, 12.2, 0, 10.5, 12.2, 0, Math.round(24 * scale), 'along', 0.8, 1.0, 0.95, rNave, 2);

    // 2. North-South Transept Cross Arms (z: -10 -> +10, x: -3.6 -> +3.6)
    for (const sz of [-1, 1]) {
      for (const sx of [-1, 1]) {
        b.addLine(sx * 3.6, 0.4, sz * 4.5, sx * 3.6, 0.4, sz * 9.8, Math.round(22 * scale), 'along', 0.78, 0.95, 0.76, rTransept, 2);
        b.addLine(sx * 3.6, 8.6, sz * 4.5, sx * 3.6, 8.6, sz * 9.8, Math.round(22 * scale), 'along', 0.78, 0.95, 0.86, rTransept, 2);
      }
      // Transept gable walls & pitched roof
      for (let t = 0; t < 4; t++) {
        const z = sz * (5.2 + t * 1.45);
        b.addLine(-3.6, 0.4, z, -3.6, 8.6, z, Math.max(7, Math.round(11 * scale)), 'up', 0.75, 0.94, 0.78, rTransept, 2);
        b.addLine(3.6, 0.4, z, 3.6, 8.6, z, Math.max(7, Math.round(11 * scale)), 'up', 0.75, 0.94, 0.78, rTransept, 2);
        b.addLine(-3.6, 8.6, z, 0, 11.8, z, Math.max(5, Math.round(9 * scale)), 'along', 0.74, 0.92, 0.88, rTransept, 2);
        b.addLine(3.6, 8.6, z, 0, 11.8, z, Math.max(5, Math.round(9 * scale)), 'along', 0.74, 0.92, 0.88, rTransept, 2);
      }
      // End gable arch
      b.addArch(0, 4.4, sz * 9.8, 3.2, 4.0, 0, Math.round(18 * scale), true, 0.7, 0.98, 0.9, rTransept, 2);
    }

    // 3. Majestic Central Ribbed Dome & Lantern Cupola (y: 8.8 -> 26.0)
    const drumRows = Math.max(6, Math.round(10 * scale));
    for (let r = 0; r < drumRows; r++) {
      const y = 8.8 + (r / (drumRows - 1)) * 4.0;
      b.addEllipseRing(0, y, 0, 4.7, 4.7, Math.round(48 * scale), r % 2 === 0 ? 'vertical' : 'tangent', 0, 0.76, 0.95, 0.76 + r * 0.02, rDome, 2);
    }
    // Curved Dome Shell (horizontal latitudes + 24 meridian ribs)
    const domeRings = Math.max(12, Math.round(20 * scale));
    for (let r = 0; r < domeRings; r++) {
      const u = r / (domeRings - 1);
      const phi = u * Math.PI * 0.47;
      const rad = Math.cos(phi) * 4.75;
      const y = 12.8 + Math.sin(phi) * 7.8;
      const cnt = Math.max(12, Math.round((56 * Math.cos(phi) + 8) * scale));
      b.addEllipseRing(0, y, 0, rad, rad, cnt, 'tangent', 0, 0.74, 0.94, 0.8 + u * 0.16, rDome, 2);
    }
    const meridianRibs = 24;
    for (let m = 0; m < meridianRibs; m++) {
      const a = (m / meridianRibs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const ribSteps = Math.max(10, Math.round(16 * scale));
      for (let s = 0; s < ribSteps; s++) {
        const u = s / (ribSteps - 1);
        const phi = u * Math.PI * 0.47;
        const rad = Math.cos(phi) * 4.82;
        const y = 12.8 + Math.sin(phi) * 7.85;
        b.add(ca * rad, y, sa * rad, -ca * Math.sin(phi), Math.cos(phi), -sa * Math.sin(phi), 0.78, 1.0, 0.94, rDome, 2);
      }
    }
    // Lantern Cupola & Spire (y: 20.6 -> 26.2)
    for (let l = 0; l < Math.max(8, Math.round(13 * scale)); l++) {
      const u = l / Math.max(7, Math.round(13 * scale) - 1);
      const y = 20.6 + u * 5.4;
      const rad = u < 0.45 ? 1.15 : Math.max(0.06, 1.15 * (1 - (u - 0.45) / 0.55));
      b.addEllipseRing(0, y, 0, rad, rad, Math.max(6, Math.round((16 - u * 10) * scale)), u < 0.45 ? 'vertical' : 'tangent', 0, 0.74, 0.95, 0.96, rDome, 2);
    }

    // 4. Twin West Bell Towers (at x = +10.8, z = ±3.8, height 0 -> 23.0)
    for (const sz of [-1, 1]) {
      const tx = 10.8, tz = sz * 3.85;
      const towerRows = Math.max(18, Math.round(30 * scale));
      for (let r = 0; r < towerRows; r++) {
        const u = r / (towerRows - 1);
        const y = 0.4 + u * 15.0;
        const hw = 1.85 - u * 0.25;
        b.addRectRing(tx, y, tz, hw, hw, Math.max(6, Math.round(10 * scale)), r % 3 === 0 ? 'along' : 'up', 0.76, 0.94, 0.74 + u * 0.2, rTowers, 2);
      }
      // Pointed Gothic needle spire crowning each bell tower (y: 15.4 -> 23.2)
      const spireRows = Math.max(12, Math.round(18 * scale));
      for (let r = 0; r < spireRows; r++) {
        const u = r / (spireRows - 1);
        const y = 15.4 + u * 7.8;
        const hw = Math.max(0.06, 1.65 * (1 - u));
        b.addRectRing(tx, y, tz, hw, hw, Math.max(4, Math.round((10 - u * 7) * scale)), 'along', 0.74, 0.96, 0.94, rTowers, 2);
      }
    }

    // 5. West Facade Radial Rose Window (x = 11.4, y = 7.4, z = 0)
    const roseSpokes = Math.max(24, Math.round(36 * scale));
    for (let s = 0; s < roseSpokes; s++) {
      const a = (s / roseSpokes) * Math.PI * 2;
      for (let ring = 1; ring <= 3; ring++) {
        const r = ring * 0.75;
        const py = 7.4 + Math.sin(a) * r;
        const pz = Math.cos(a) * r;
        b.add(11.35, py, pz, 0, Math.sin(a), Math.cos(a), 0.65, 0.96, 0.96, rRose, 2);
      }
    }
    // Grand entrance portal arches under Rose Window
    b.addArch(11.35, 0.5, 0, 1.9, 3.8, Math.PI * 0.5, Math.round(16 * scale), true, 0.7, 1.0, 0.92, rRose, 2);
  }

  // =========================================================================
  // 6. HELICAL BABEL TOWER (螺旋巴別塔)
  // =========================================================================
  function buildBabelHelix(b, targetCount) {
    const scale = Math.sqrt(targetCount / 6600);
    const rBase = b.getRegionId('塔底環形基壇');
    const rRampLow = b.getRegionId('下層螺旋拱道');
    const rRampHigh = b.getRegionId('上層盤旋長廊');
    const rCore = b.getRegionId('中空豎琴核心筒');
    const rBridges = b.getRegionId('懸空斜拉針橋');
    const rCrown = b.getRegionId('天際觀星環頂');

    // Circular terraced foundation
    for (let l = 0; l < 4; l++) {
      b.addEllipseRing(0, 0.25 + l * 0.35, 0, 11.5 - l * 0.45, 11.5 - l * 0.45, Math.round(90 * scale), l % 2 === 0 ? 'tangent' : 'vertical', 0, 0.82, 0.98, 0.76, rBase, 2);
    }

    // Hollow fluted conical inner core (y: 0.5 -> 25.5)
    const coreRings = Math.max(24, Math.round(38 * scale));
    for (let r = 0; r < coreRings; r++) {
      const u = r / (coreRings - 1);
      const y = 0.6 + u * 25.0;
      const rad = 4.6 - u * 2.1;
      b.addEllipseRing(0, y, 0, rad, rad, Math.round((44 - u * 16) * scale), r % 3 === 0 ? 'tangent' : 'vertical', -0.08, 0.78, 0.9, 0.42 + u * 0.24, rCore, 0);
    }

    // Twin Sweeping Ascending Helical Ramps (3.5 full rotations!)
    const totalTurns = 3.5;
    const rampSteps = Math.max(260, Math.round(460 * scale));
    for (let strand = 0; strand < 2; strand++) {
      const phase = strand * Math.PI;
      for (let i = 0; i < rampSteps; i++) {
        const u = i / (rampSteps - 1);
        const angle = phase + u * totalTurns * Math.PI * 2;
        const y = 1.0 + u * 24.5;
        const outerR = 10.6 - u * 6.4;
        const innerR = outerR - (2.3 - u * 0.8);
        const reg = u < 0.5 ? rRampLow : rRampHigh;

        const ca = Math.cos(angle), sa = Math.sin(angle);
        const tx = -sa, tz = ca;

        // Outer promenade parapet (tangent needles)
        b.add(ca * outerR, y, sa * outerR, tx, 0.14, tz, 0.8, 0.98, 0.86 + u * 0.1, reg, 2);
        b.add(ca * outerR, y + 0.65, sa * outerR, tx, 0.14, tz, 0.75, 0.94, 0.92, reg, 2);

        // Ramp floor decking ribs (radial needles)
        if (i % 2 === 0) {
          const midR = (outerR + innerR) * 0.5;
          b.add(ca * midR, y - 0.1, sa * midR, ca, 0, sa, (outerR - innerR) * 0.92, 0.88, 0.68, reg, 1);
        }

        // Colonnade pillars & soaring spiral arches every N steps
        if (i % 5 === 0) {
          const pillarH = 2.6 - u * 0.65;
          b.addLine(ca * outerR, y, sa * outerR, ca * outerR, y + pillarH, sa * outerR, Math.max(4, Math.round(6 * scale)), 'up', 0.72, 0.96, 0.84, reg, 2, 0.02);
        }
        if (i % 10 === 0 && i + 10 < rampSteps) {
          // Arch spanning along the helix curve
          const uNext = (i + 5) / (rampSteps - 1);
          const aMid = phase + uNext * totalTurns * Math.PI * 2;
          const rMid = 10.6 - uNext * 6.4;
          const yMid = 1.0 + uNext * 24.5 + (1.4 - uNext * 0.35);
          const rotY = -Math.atan2(Math.cos(aMid), -Math.sin(aMid));
          b.addArch(Math.cos(aMid) * rMid, yMid, Math.sin(aMid) * rMid, 0.85 * (1 - u * 0.35), 1.05 * (1 - u * 0.3), rotY, Math.max(6, Math.round(9 * scale)), false, 0.6, 0.92, 0.88, reg, 2);
        }

        // Suspended sky-bridges connecting ramp to central core
        if (i % 24 === 0) {
          const coreR = 4.6 - u * 2.1;
          b.addLine(ca * coreR, y, sa * coreR, ca * innerR, y, sa * innerR, Math.max(5, Math.round(8 * scale)), 'along', 0.78, 0.92, 0.56, rBridges, 1, 0.02);
          // Diagonal suspension cable above bridge
          b.addLine(ca * coreR, y + 2.2, sa * coreR, ca * outerR, y + 0.3, sa * outerR, Math.max(6, Math.round(10 * scale)), 'along', 0.82, 0.88, 0.72, rBridges, 1, 0.02);
        }
      }
    }

    // Open Celestial Observatory Crown Rings (y: 25.5 -> 30.2)
    for (let ring = 0; ring < 3; ring++) {
      const tilt = (ring - 1) * 0.52;
      const radC = 3.2 - ring * 0.45;
      const cnt = Math.round(52 * scale);
      for (let k = 0; k < cnt; k++) {
        const a = (k / cnt) * Math.PI * 2;
        const lx = Math.cos(a) * radC;
        const lz = Math.sin(a) * radC;
        // Tilt ring in 3D space
        const py = 27.2 + lz * Math.sin(tilt);
        const pz = lz * Math.cos(tilt);
        const px = lx;
        const tx = -Math.sin(a);
        const ty = Math.cos(a) * Math.sin(tilt);
        const tz = Math.cos(a) * Math.cos(tilt);
        b.add(px, py, pz, tx, ty, tz, 0.76, 0.98, 0.96, rCrown, 2);
      }
    }
    // Summit central beacon spire
    b.addLine(0, 25.0, 0, 0, 30.4, 0, Math.round(22 * scale), 'up', 0.92, 1.08, 1.0, rCrown, 2, 0.015);
  }

  // =========================================================================
  // Master Generator Entrypoint
  // =========================================================================
  function generateLevel(options) {
    const buildingId = options.buildingId || 'taipei_spire';
    const diffId = options.difficultyId || 'easy';
    const diff = DIFFICULTIES[diffId] || DIFFICULTIES.easy;
    const building = BUILDINGS[buildingId] || BUILDINGS.taipei_spire;
    const targetCount = options.needleCount || diff.needleCount;
    const seedVal = typeof options.seed === 'number'
      ? options.seed
      : hashString(`${buildingId}:${diffId}:${options.seed || Date.now()}`);

    const rng = createRNG(seedVal);
    const builder = new NeedleBuilder(targetCount, rng);

    switch (buildingId) {
      case 'taipei_spire':
        buildTaipeiSpire(builder, targetCount);
        break;
      case 'stepped_pyramid':
        buildSteppedPyramid(builder, targetCount);
        break;
      case 'colosseum':
        buildColosseum(builder, targetCount);
        break;
      case 'five_pagoda':
        buildFivePagoda(builder, targetCount);
        break;
      case 'grand_cathedral':
        buildGrandCathedral(builder, targetCount);
        break;
      case 'babel_helix':
        buildBabelHelix(builder, targetCount);
        break;
      default:
        buildTaipeiSpire(builder, targetCount);
    }

    const total = builder.count;

    // Assign metallic material types across all needles
    // 0.0 = bright chrome steel, 0.16 = brushed silver, 0.32 = titanium/gunmetal
    // 0.50 = pale champagne, 0.68 = brushed brass decoy, 0.82 = antique bronze decoy
    // 1.0 = THE TRUE 24K GOLDEN NEEDLE
    for (let i = 0; i < total; i++) {
      const r = rng();
      let mat = 0.0;
      if (r < diff.decoyRatio * 0.55) {
        mat = 0.68; // brushed brass decoy
      } else if (r < diff.decoyRatio) {
        mat = 0.82; // antique bronze decoy
      } else if (r < diff.decoyRatio + diff.champagneRatio) {
        mat = 0.50; // champagne silver-warm decoy
      } else {
        // Cool architectural steel/silver variation
        const m = rng();
        if (m < 0.45) mat = 0.0;
        else if (m < 0.80) mat = 0.16;
        else mat = 0.32;
      }
      builder.meta[i * 4 + 2] = mat;
    }

    // Select the Golden Needle from candidates matching difficulty's preferred exposure
    // Also avoid bottom ground-clipping (y < 1.2) so it's always a rewarding architectural find!
    const candidates = [];
    for (const prefExp of diff.preferredExposures) {
      for (let i = 0; i < total; i++) {
        if (builder.exposure[i] === prefExp && builder.pos[i * 3 + 1] > 1.4) {
          candidates.push(i);
        }
      }
      if (candidates.length > 40) break;
    }

    let goldenIndex;
    if (candidates.length > 0) {
      goldenIndex = candidates[Math.floor(rng() * candidates.length)];
    } else {
      goldenIndex = Math.floor(rng() * total);
    }

    // Upgrade the chosen needle into THE 24K GOLDEN NEEDLE
    const g4 = goldenIndex * 4;
    builder.meta[g4] *= diff.goldScaleLen;
    builder.meta[g4 + 1] *= diff.goldScaleRad;
    builder.meta[g4 + 2] = 1.0; // TRUE GOLD!
    builder.meta[g4 + 3] = Math.max(0.88, builder.meta[g4 + 3]);

    const g3 = goldenIndex * 3;
    const goldenPos = new Float32Array([
      builder.pos[g3],
      builder.pos[g3 + 1],
      builder.pos[g3 + 2]
    ]);
    const goldenDir = new Float32Array([
      builder.dir[g3],
      builder.dir[g3 + 1],
      builder.dir[g3 + 2]
    ]);
    const goldenRegionName = builder.regionNames[builder.region[goldenIndex]] || '建築主體';

    // Compute directional compass hint for golden needle
    const gx = goldenPos[0], gy = goldenPos[1], gz = goldenPos[2];
    let compass = '中央軸線附近';
    if (Math.hypot(gx, gz) > 1.6) {
      const ang = Math.atan2(gz, gx); // radians
      const deg = ((ang * 180 / Math.PI) + 360) % 360;
      if (deg >= 337.5 || deg < 22.5) compass = '東側';
      else if (deg < 67.5) compass = '東南側';
      else if (deg < 112.5) compass = '南側';
      else if (deg < 157.5) compass = '西南側';
      else if (deg < 202.5) compass = '西側';
      else if (deg < 247.5) compass = '西北側';
      else if (deg < 292.5) compass = '北側';
      else compass = '東北側';
    }
    const heightRatio = clamp((gy - building.minY) / Math.max(1, building.maxY - building.minY), 0, 1);
    const heightText = heightRatio < 0.33 ? '低處' : (heightRatio < 0.68 ? '中段高度' : '高處');

    // Trim typed arrays to exact count
    return {
      building,
      difficulty: diff,
      seed: seedVal,
      count: total,
      positions: builder.pos.subarray(0, total * 3),
      directions: builder.dir.subarray(0, total * 3),
      meta: builder.meta.subarray(0, total * 4),
      regions: builder.region.subarray(0, total),
      regionNames: builder.regionNames,
      goldenIndex,
      goldenPos,
      goldenDir,
      goldenRegionName,
      goldenHintText: `位於【${goldenRegionName}】的${compass}（約${heightText}，離地 ${gy.toFixed(1)}m）`
    };
  }

  GN.Data = {
    DIFFICULTIES,
    BUILDINGS,
    CAMPAIGN_STAGES,
    generateLevel
  };
})(window.GoldenNeedle);
