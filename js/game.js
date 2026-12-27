// Golden Needle - Streamlined Controls, Multi-Touch Mobile Gestures & Game Controller
window.GoldenNeedle = window.GoldenNeedle || {};

(function (GN) {
  'use strict';

  const { clamp, lerp, Vec3 } = GN.Math;
  const { DIFFICULTIES, BUILDINGS, CAMPAIGN_STAGES, generateLevel } = GN.Data;
  const STORAGE_KEY = 'golden_needle_progress_v1';

  class GoldenNeedleGame {
    constructor() {
      this.canvas = document.getElementById('glCanvas');
      this.renderer = new GN.Renderer(this.canvas);

      // Gentle default pixel ratio for mobile performance
      const isTouchDevice = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      this.highQuality = !isTouchDevice;
      this.renderer.setQuality(this.highQuality);

      // Game State
      this.progress = this._loadProgress();
      this.currentLevel = null;
      this.currentStageId = null;
      this.customState = {
        buildingId: 'taipei_spire',
        difficultyId: 'normal',
        needleCount: 30000
      };

      this.elapsedSec = 0;
      this.clicks = 0;
      this.hintsLeft = 3;
      this.hintsUsed = 0;
      this.isWon = false;
      this.isPaused = true;
      this.autoSweepLight = false;

      // Camera spherical orbit + smooth damping
      this.cam = {
        yaw: 0.65,
        pitch: 0.28,
        dist: 36,
        target: new Float32Array([0, 15, 0]),
        goalYaw: 0.65,
        goalPitch: 0.28,
        goalDist: 36,
        goalTarget: new Float32Array([0, 15, 0]),
        pos: new Float32Array([0, 20, 35])
      };

      // Multi-pointer touch & mouse gesture state
      this.activePointers = new Map(); // pointerId -> { x, y, startX, startY, button, type }
      this.gesture = {
        moved: false,
        wasMultiTouch: false,
        prevPinchDist: 0,
        prevMidX: 0,
        prevMidY: 0,
        lastTapTime: 0,
        lastTapX: 0,
        lastTapY: 0,
        hoverThrottle: 0
      };

      // Continuous press zoom state (+ / - side buttons)
      this.zoomHoldDir = 0; // -1 zoom in, +1 zoom out, 0 none

      // Active UI state
      this.activePopover = null; // 'slice' | 'more' | null
      this.probeTimer = null;
      this.tipHidden = false;
      this.lastFrameTime = performance.now();

      this._bindDOM();
      this._renderStageModal();
      this._renderCustomBuilder();
      this._bindCanvasEvents();
      this._bindKeyboard();

      this.loadCampaignStage(1, false);
      requestAnimationFrame((t) => this._loop(t));
    }

    // =========================================================================
    // Progress Persistence
    // =========================================================================
    _loadProgress() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) return JSON.parse(raw);
      } catch (e) {}
      return { stages: {} };
    }

    _saveProgress() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
      } catch (e) {}
    }

    _dismissGestureTip() {
      if (this.tipHidden) return;
      this.tipHidden = true;
      this.el.gestureTip.classList.add('faded');
    }

    // =========================================================================
    // DOM Bindings
    // =========================================================================
    _bindDOM() {
      this.el = {
        stageTitle: document.getElementById('hudStageTitle'),
        stageMeta: document.getElementById('hudStageMeta'),
        buildingIcon: document.getElementById('hudBuildingIcon'),
        needleCount: document.getElementById('hudNeedleCount'),
        timer: document.getElementById('hudTimer'),
        hintsLeft: document.getElementById('hudHintsLeft'),
        gestureTip: document.getElementById('gestureTip'),

        btnOpenStages: document.getElementById('btnOpenStages'),
        btnZoomIn: document.getElementById('btnZoomIn'),
        btnZoomOut: document.getElementById('btnZoomOut'),
        btnResetCam: document.getElementById('btnResetCam'),

        btnHint: document.getElementById('btnHint'),
        btnSlice: document.getElementById('btnSlice'),
        btnMore: document.getElementById('btnMore'),

        btnSound: document.getElementById('btnSound'),
        btnQuality: document.getElementById('btnQuality'),
        btnNewSeed: document.getElementById('btnNewSeed'),
        btnHelp: document.getElementById('btnHelp'),

        hintBanner: document.getElementById('hintBanner'),
        hintText: document.getElementById('hintText'),
        probeToast: document.getElementById('probeToast'),
        probeMaterial: document.getElementById('probeMaterial'),
        probeTempBadge: document.getElementById('probeTempBadge'),
        probeBarFill: document.getElementById('probeBarFill'),
        probeSubtext: document.getElementById('probeSubtext'),
        clickRipple: document.getElementById('clickRipple'),

        toolPopover: document.getElementById('toolPopover'),
        popoverSlice: document.getElementById('popoverSlice'),
        popoverMore: document.getElementById('popoverMore'),
        sliderSliceY: document.getElementById('sliderSliceY'),
        valSliceY: document.getElementById('valSliceY'),
        sliderSliceAngle: document.getElementById('sliderSliceAngle'),
        valSliceAngle: document.getElementById('valSliceAngle'),
        btnResetSlice: document.getElementById('btnResetSlice'),

        chkAutoLight: document.getElementById('chkAutoLight'),
        sliderLightAngle: document.getElementById('sliderLightAngle'),
        valLightAngle: document.getElementById('valLightAngle'),

        stageModal: document.getElementById('stageModal'),
        btnCloseStageModal: document.getElementById('btnCloseStageModal'),
        campaignGrid: document.getElementById('campaignGrid'),
        buildingPicker: document.getElementById('buildingPicker'),
        difficultyPicker: document.getElementById('difficultyPicker'),
        sliderCustomCount: document.getElementById('sliderCustomCount'),
        valCustomCount: document.getElementById('valCustomCount'),
        inputCustomSeed: document.getElementById('inputCustomSeed'),
        btnLaunchCustom: document.getElementById('btnLaunchCustom'),

        victoryModal: document.getElementById('victoryModal'),
        victoryTitle: document.getElementById('victoryTitle'),
        victoryStars: document.getElementById('victoryStars'),
        victoryRegion: document.getElementById('victoryRegion'),
        vTime: document.getElementById('vTime'),
        vClicks: document.getElementById('vClicks'),
        vCount: document.getElementById('vCount'),
        btnNextStage: document.getElementById('btnNextStage'),
        btnReplaySame: document.getElementById('btnReplaySame'),
        btnInspectVictory: document.getElementById('btnInspectVictory'),
        btnVictoryMenu: document.getElementById('btnVictoryMenu'),

        helpModal: document.getElementById('helpModal'),
        btnCloseHelp: document.getElementById('btnCloseHelp'),
        btnGotIt: document.getElementById('btnGotIt'),
        loadingOverlay: document.getElementById('loadingOverlay'),
        loadingText: document.getElementById('loadingText')
      };

      // Reflect initial quality label
      this.el.btnQuality.textContent = this.highQuality ? '✨ 畫質：高' : '✨ 畫質：省電';

      // Top bar stage button
      this.el.btnOpenStages.addEventListener('click', () => {
        GN.Audio.playUIClick();
        this._closePopover();
        this._renderStageModal();
        this.el.stageModal.classList.remove('hidden');
        this.isPaused = true;
      });
      this.el.btnCloseStageModal.addEventListener('click', () => {
        GN.Audio.playUIClick();
        this.el.stageModal.classList.add('hidden');
        if (!this.isWon) this.isPaused = false;
      });

      // Right-side one-hand Zoom In / Out (supports both tap and press-and-hold!)
      const bindZoomHold = (btn, dir) => {
        const start = (e) => {
          e.preventDefault();
          this._dismissGestureTip();
          this.zoomHoldDir = dir;
          // Immediate responsive step on tap
          this.cam.goalDist = clamp(this.cam.goalDist * (dir < 0 ? 0.78 : 1.28), 1.35, 68.0);
        };
        const stop = () => {
          if (this.zoomHoldDir === dir) this.zoomHoldDir = 0;
        };
        btn.addEventListener('pointerdown', start);
        btn.addEventListener('pointerup', stop);
        btn.addEventListener('pointerleave', stop);
        btn.addEventListener('pointercancel', stop);
      };
      bindZoomHold(this.el.btnZoomIn, -1);
      bindZoomHold(this.el.btnZoomOut, 1);

      this.el.btnResetCam.addEventListener('click', () => {
        GN.Audio.playUIClick();
        this._dismissGestureTip();
        this.resetCamera();
      });

      // Bottom 3-Button Dock
      this.el.btnHint.addEventListener('click', () => {
        this._closePopover();
        this.useHint();
      });
      this.el.btnSlice.addEventListener('click', () => this._togglePopover('slice'));
      this.el.btnMore.addEventListener('click', () => this._togglePopover('more'));

      // More Menu Actions
      this.el.btnSound.addEventListener('click', () => {
        const next = !GN.Audio.enabled;
        GN.Audio.setEnabled(next);
        this.el.btnSound.textContent = next ? '🔊 音效：開' : '🔇 音效：關';
        if (next) GN.Audio.playUIClick();
      });

      this.el.btnQuality.addEventListener('click', () => {
        GN.Audio.playUIClick();
        this.highQuality = !this.highQuality;
        this.renderer.setQuality(this.highQuality);
        this.el.btnQuality.textContent = this.highQuality ? '✨ 畫質：高' : '✨ 畫質：省電';
      });

      this.el.btnNewSeed.addEventListener('click', () => {
        GN.Audio.playUIClick();
        this._closePopover();
        this.replayWithNewSeed();
      });

      this.el.btnHelp.addEventListener('click', () => {
        GN.Audio.playUIClick();
        this._closePopover();
        this.el.helpModal.classList.remove('hidden');
      });
      this.el.btnCloseHelp.addEventListener('click', () => this.el.helpModal.classList.add('hidden'));
      this.el.btnGotIt.addEventListener('click', () => {
        GN.Audio.playUIClick();
        this.el.helpModal.classList.add('hidden');
      });

      // Modal Tabs
      document.querySelectorAll('.tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          GN.Audio.playUIClick();
          const tab = btn.dataset.tab;
          document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
          document.getElementById('tabCampaign').classList.toggle('active', tab === 'campaign');
          document.getElementById('tabCustom').classList.toggle('active', tab === 'custom');
        });
      });

      // Custom density slider & launch
      this.el.sliderCustomCount.addEventListener('input', () => {
        const val = parseInt(this.el.sliderCustomCount.value, 10);
        this.customState.needleCount = val;
        this.el.valCustomCount.textContent = `${val.toLocaleString()} 隻針`;
      });

      this.el.btnLaunchCustom.addEventListener('click', () => {
        GN.Audio.playUIClick();
        const seedTxt = this.el.inputCustomSeed.value.trim();
        const seedVal = seedTxt ? seedTxt : Math.floor(Math.random() * 9999999);
        this.el.stageModal.classList.add('hidden');
        this.loadLevel({
          stageId: null,
          title: '自由訂製',
          buildingId: this.customState.buildingId,
          difficultyId: this.customState.difficultyId,
          needleCount: this.customState.needleCount,
          seed: seedVal
        }, true);
      });

      // Slicer sliders
      this.el.sliderSliceY.addEventListener('input', () => this._applySlicer());
      this.el.sliderSliceAngle.addEventListener('input', () => this._applySlicer());
      this.el.btnResetSlice.addEventListener('click', () => {
        GN.Audio.playUIClick();
        this.el.sliderSliceY.value = '100';
        this.el.sliderSliceAngle.value = '0';
        this._applySlicer();
      });

      // Light controls inside More popover
      this.el.chkAutoLight.addEventListener('change', () => {
        this.autoSweepLight = this.el.chkAutoLight.checked;
      });
      this.el.sliderLightAngle.addEventListener('input', () => {
        const deg = parseFloat(this.el.sliderLightAngle.value);
        this.renderer.lightAngle = (deg * Math.PI) / 180;
        this.el.valLightAngle.textContent = `${Math.round(deg)}°`;
      });

      // Victory buttons
      this.el.btnNextStage.addEventListener('click', () => {
        GN.Audio.playUIClick();
        this.el.victoryModal.classList.add('hidden');
        if (this.currentStageId && this.currentStageId < CAMPAIGN_STAGES.length) {
          this.loadCampaignStage(this.currentStageId + 1, true);
        } else {
          this.el.stageModal.classList.remove('hidden');
        }
      });
      this.el.btnReplaySame.addEventListener('click', () => {
        GN.Audio.playUIClick();
        this.el.victoryModal.classList.add('hidden');
        this.replayWithNewSeed();
      });
      this.el.btnInspectVictory.addEventListener('click', () => {
        GN.Audio.playUIClick();
        this.el.victoryModal.classList.add('hidden');
      });
      this.el.btnVictoryMenu.addEventListener('click', () => {
        GN.Audio.playUIClick();
        this.el.victoryModal.classList.add('hidden');
        this._renderStageModal();
        this.el.stageModal.classList.remove('hidden');
      });
    }

    _closePopover() {
      this.activePopover = null;
      this.el.toolPopover.classList.add('hidden');
      this.el.popoverSlice.classList.add('hidden');
      this.el.popoverMore.classList.add('hidden');
      this.el.btnSlice.classList.remove('active');
      this.el.btnMore.classList.remove('active');
    }

    _togglePopover(type) {
      GN.Audio.playUIClick();
      this._dismissGestureTip();
      if (this.activePopover === type) {
        this._closePopover();
        return;
      }
      this.activePopover = type;
      this.el.toolPopover.classList.remove('hidden');
      this.el.popoverSlice.classList.toggle('hidden', type !== 'slice');
      this.el.popoverMore.classList.toggle('hidden', type !== 'more');
      this.el.btnSlice.classList.toggle('active', type === 'slice');
      this.el.btnMore.classList.toggle('active', type === 'more');
    }

    _applySlicer() {
      if (!this.currentLevel) return;
      const b = this.currentLevel.building;
      const pctY = parseInt(this.el.sliderSliceY.value, 10);
      const deg = parseInt(this.el.sliderSliceAngle.value, 10);
      this.el.valSliceY.textContent = `${pctY}%`;
      this.el.valSliceAngle.textContent = `${deg}°`;

      this.renderer.sliceY = pctY >= 100
        ? b.maxY + 2.0
        : lerp(b.minY + 1.0, b.maxY, pctY / 100);
      this.renderer.sliceAngle = (deg * Math.PI) / 180;
    }

    // =========================================================================
    // Stage & Custom UI Renderers
    // =========================================================================
    _renderStageModal() {
      const grid = this.el.campaignGrid;
      grid.innerHTML = '';

      CAMPAIGN_STAGES.forEach((st) => {
        const b = BUILDINGS[st.building];
        const d = DIFFICULTIES[st.difficulty];
        const rec = this.progress.stages[st.id];
        const stars = rec ? rec.stars : 0;

        const card = document.createElement('button');
        card.className = 'stage-card' + (this.currentStageId === st.id ? ' active-stage' : '');
        const starStr = '★'.repeat(stars) + `<span class="stars-empty">${'★'.repeat(3 - stars)}</span>`;
        const bestStr = rec ? this._formatTime(rec.bestTime) : `${(st.needleCount / 1000).toFixed(1)}k 針`;

        card.innerHTML = `
          <div class="stage-card-top">
            <span class="stage-num">STAGE 0${st.id}</span>
            <span class="diff-pill diff-${d.id}">${d.shortName}</span>
          </div>
          <div class="stage-card-title"><span>${b.icon}</span><span>${st.title}</span></div>
          <div class="stage-card-sub">${b.name}</div>
          <div class="stage-card-foot">
            <span class="stars-mini">${starStr}</span>
            <span class="mono" style="color:var(--text-muted)">${bestStr}</span>
          </div>
        `;
        card.addEventListener('click', () => {
          GN.Audio.playUIClick();
          this.el.stageModal.classList.add('hidden');
          this.loadCampaignStage(st.id, true);
        });
        grid.appendChild(card);
      });
    }

    _renderCustomBuilder() {
      const bGrid = this.el.buildingPicker;
      bGrid.innerHTML = '';
      Object.values(BUILDINGS).forEach((b) => {
        const card = document.createElement('button');
        card.className = 'pick-card' + (this.customState.buildingId === b.id ? ' selected' : '');
        card.innerHTML = `
          <div class="pick-card-title">${b.icon} ${b.name}</div>
          <div class="pick-card-desc">${b.subtitle}</div>
        `;
        card.addEventListener('click', () => {
          GN.Audio.playUIClick();
          this.customState.buildingId = b.id;
          this._renderCustomBuilder();
        });
        bGrid.appendChild(card);
      });

      const dGrid = this.el.difficultyPicker;
      dGrid.innerHTML = '';
      Object.values(DIFFICULTIES).forEach((d) => {
        const card = document.createElement('button');
        card.className = 'pick-card' + (this.customState.difficultyId === d.id ? ' selected' : '');
        card.innerHTML = `
          <div class="pick-card-title"><span class="diff-pill diff-${d.id}">${d.shortName}</span></div>
          <div class="pick-card-desc" style="margin-top:5px">${d.desc}</div>
        `;
        card.addEventListener('click', () => {
          GN.Audio.playUIClick();
          this.customState.difficultyId = d.id;
          this.customState.needleCount = d.needleCount;
          this.el.sliderCustomCount.value = String(d.needleCount);
          this.el.valCustomCount.textContent = `${d.needleCount.toLocaleString()} 隻針`;
          this._renderCustomBuilder();
        });
        dGrid.appendChild(card);
      });
    }

    // =========================================================================
    // Level Loading
    // =========================================================================
    loadCampaignStage(stageId, unpause = true) {
      const st = CAMPAIGN_STAGES.find((s) => s.id === stageId) || CAMPAIGN_STAGES[0];
      this.loadLevel({
        stageId: st.id,
        title: `關卡 ${st.id} · ${st.title}`,
        buildingId: st.building,
        difficultyId: st.difficulty,
        needleCount: st.needleCount,
        seed: st.seed
      }, unpause);
    }

    replayWithNewSeed() {
      if (!this.currentLevel) return;
      const newSeed = Math.floor(Math.random() * 9999999);
      this.loadLevel({
        stageId: this.currentStageId,
        title: this.el.stageTitle.textContent,
        buildingId: this.currentLevel.building.id,
        difficultyId: this.currentLevel.difficulty.id,
        needleCount: this.currentLevel.count,
        seed: newSeed
      }, true);
    }

    loadLevel(opts, unpause = true) {
      this.el.loadingText.textContent = `正在構築「${BUILDINGS[opts.buildingId].name}」…`;
      this.el.loadingOverlay.classList.remove('hidden');

      setTimeout(() => {
        const level = generateLevel({
          buildingId: opts.buildingId,
          difficultyId: opts.difficultyId,
          needleCount: opts.needleCount,
          seed: opts.seed
        });

        this.currentLevel = level;
        this.currentStageId = opts.stageId;
        this.elapsedSec = 0;
        this.clicks = 0;
        this.hintsLeft = level.difficulty.maxHints;
        this.hintsUsed = 0;
        this.isWon = false;
        this.isPaused = !unpause;

        this.renderer.uploadLevel(level);

        // Reset slicer UI
        this.el.sliderSliceY.value = '100';
        this.el.sliderSliceAngle.value = '0';
        this.el.valSliceY.textContent = '100%';
        this.el.valSliceAngle.textContent = '0°';

        // Reset HUD banners
        this.el.hintBanner.classList.add('hidden');
        this.el.probeToast.classList.add('hidden');
        this.el.victoryModal.classList.add('hidden');

        // Update HUD info
        this.el.buildingIcon.textContent = level.building.icon;
        this.el.stageTitle.textContent = opts.title || level.building.name;
        this.el.stageMeta.textContent = `${level.building.name} · ${level.difficulty.shortName}`;
        this.el.needleCount.textContent = `${level.count.toLocaleString()} 隻`;
        this.el.timer.textContent = '00:00';
        this._updateHintButton();

        this.resetCamera(true);
        this.el.loadingOverlay.classList.add('hidden');
      }, 24);
    }

    resetCamera(instant = false) {
      if (!this.currentLevel) return;
      const b = this.currentLevel.building;
      // On narrow portrait phones, pull back slightly so the whole architecture frames nicely!
      const isPortrait = window.innerHeight > window.innerWidth;
      const distMult = isPortrait ? 1.32 : 1.0;

      this.cam.goalYaw = b.cameraYaw;
      this.cam.goalPitch = b.cameraPitch;
      this.cam.goalDist = b.cameraDistance * distMult;
      this.cam.goalTarget.set(b.cameraTarget);

      if (instant) {
        this.cam.yaw = this.cam.goalYaw;
        this.cam.pitch = this.cam.goalPitch;
        this.cam.dist = this.cam.goalDist;
        this.cam.target.set(this.cam.goalTarget);
      }
    }

    _updateHintButton() {
      this.el.hintsLeft.textContent = `(${this.hintsLeft})`;
      this.el.btnHint.disabled = this.hintsLeft <= 0 || this.isWon;
    }

    // =========================================================================
    // Hints & Sonar
    // =========================================================================
    useHint() {
      if (!this.currentLevel || this.hintsLeft <= 0 || this.isWon) return;
      this._dismissGestureTip();
      this.hintsLeft--;
      this.hintsUsed++;
      this._updateHintButton();
      GN.Audio.playSonar();

      const gPos = this.currentLevel.goldenPos;
      this.renderer.triggerSonar(gPos);

      let hintMsg = this.currentLevel.goldenHintText;
      if (gPos[1] > this.renderer.sliceY) {
        hintMsg += '（⚠️ 目前剖切已切掉金針，請調高高度！）';
      } else if (this.renderer.sliceAngle > 0.01) {
        const ang = (Math.atan2(gPos[2], gPos[0]) + Math.PI * 2) % (Math.PI * 2);
        if (ang < this.renderer.sliceAngle) {
          hintMsg += '（⚠️ 目前剖開已隱藏金針，請縮小角度！）';
        }
      }
      this.el.hintText.textContent = hintMsg;
      this.el.hintBanner.classList.remove('hidden');

      if (this.hintsUsed >= 2) {
        this.renderer.setHintBeacon(gPos);
        const angleToGold = Math.atan2(gPos[2], gPos[0]);
        if (Math.hypot(gPos[0], gPos[2]) > 0.5) {
          this.cam.goalYaw = angleToGold;
        }
        this.cam.goalTarget[1] = gPos[1];
        this.cam.goalDist = Math.min(this.cam.goalDist, 18);
      }
    }

    // =========================================================================
    // Needle Clicking & Hot/Cold Thermal Detection
    // =========================================================================
    _handleNeedleClick(clientX, clientY, isTouch = false) {
      if (!this.currentLevel || this.isWon) return;

      const id = this.renderer.pickAt(clientX, clientY, isTouch);
      if (id < 0) return;

      const r = this.el.clickRipple;
      r.style.left = `${clientX}px`;
      r.style.top = `${clientY}px`;
      r.classList.remove('active');
      void r.offsetWidth;
      r.classList.add('active');

      this.clicks++;

      if (id === this.currentLevel.goldenIndex) {
        this._triggerVictory();
        return;
      }

      const p3 = id * 3;
      const clickedPos = [
        this.currentLevel.positions[p3],
        this.currentLevel.positions[p3 + 1],
        this.currentLevel.positions[p3 + 2]
      ];
      const dist = Vec3.distance(clickedPos, this.currentLevel.goldenPos);
      const maxSpan = Math.max(18, this.currentLevel.building.maxY * 0.85);
      const warmth = clamp(1.0 - dist / maxSpan, 0.04, 1.0);

      const mat = this.currentLevel.meta[id * 4 + 2];
      let matName = '精鋼針';
      let isDecoy = false;
      if (mat > 0.74) { matName = '古銅誘餌針（非真金）'; isDecoy = true; }
      else if (mat > 0.58) { matName = '黃銅誘餌針（非常像！）'; isDecoy = true; }
      else if (mat > 0.42) { matName = '香檳銀針'; }
      else if (mat > 0.24) { matName = '鈦灰鋼針'; }
      else if (mat > 0.08) { matName = '拉絲銀針'; }

      const regName = this.currentLevel.regionNames[this.currentLevel.regions[id]] || '';

      let tempLabel, tempColor;
      if (dist < 2.6) {
        tempLabel = '🔥 極度炙熱！就在眼前';
        tempColor = '#ff5e3a';
      } else if (dist < 5.8) {
        tempLabel = '🟠 炙熱・非常接近';
        tempColor = '#ff982b';
      } else if (dist < 11.0) {
        tempLabel = '🟡 溫熱・方向對了';
        tempColor = '#f5c542';
      } else if (dist < 18.0) {
        tempLabel = '🔵 微涼・還有一段距離';
        tempColor = '#56ccf2';
      } else {
        tempLabel = '❄️ 冰冷・離金針很遠';
        tempColor = '#6b8cce';
      }

      GN.Audio.playNeedleTap(warmth, isDecoy);
      this.renderer.spawnTapSpark(clickedPos, dist < 8.5, isDecoy);

      this.el.probeMaterial.textContent = `${matName}${regName ? ' · ' + regName : ''}`;
      this.el.probeTempBadge.textContent = tempLabel;
      this.el.probeTempBadge.style.color = tempColor;
      this.el.probeBarFill.style.width = `${Math.round(warmth * 100)}%`;
      this.el.probeBarFill.style.background = tempColor;
      this.el.probeSubtext.textContent = `距金針約 ${dist.toFixed(1)}m · 連點兩下可拉近特寫`;

      this.el.probeToast.classList.remove('hidden');
      clearTimeout(this.probeTimer);
      this.probeTimer = setTimeout(() => {
        this.el.probeToast.classList.add('hidden');
      }, 3200);
    }

    _handleDoubleClick(clientX, clientY) {
      if (!this.currentLevel) return;
      const id = this.renderer.pickAt(clientX, clientY);
      if (id < 0) return;

      const p3 = id * 3;
      this.cam.goalTarget[0] = this.currentLevel.positions[p3];
      this.cam.goalTarget[1] = this.currentLevel.positions[p3 + 1];
      this.cam.goalTarget[2] = this.currentLevel.positions[p3 + 2];
      this.cam.goalDist = clamp(this.cam.goalDist * 0.45, 2.6, 12.0);
      GN.Audio.playUIClick();
    }

    _triggerVictory() {
      this.isWon = true;
      this.isPaused = true;
      this._closePopover();
      this.renderer.foundTime = 0.0;
      this.renderer.setHintBeacon(null);
      this.renderer.spawnVictoryBurst(this.currentLevel.goldenPos);
      GN.Audio.playGoldenFound();
      this._updateHintButton();

      const gPos = this.currentLevel.goldenPos;
      this.cam.goalTarget.set(gPos);
      this.cam.goalDist = 3.2;
      this.cam.goalPitch = clamp(this.cam.goalPitch, -0.15, 0.35);

      const [goldT, silverT] = this.currentLevel.difficulty.starTimes;
      let stars = 1;
      if (this.elapsedSec <= goldT && this.hintsUsed <= 1) stars = 3;
      else if (this.elapsedSec <= silverT) stars = 2;

      if (this.currentStageId) {
        const prev = this.progress.stages[this.currentStageId];
        this.progress.stages[this.currentStageId] = {
          stars: Math.max(stars, prev ? prev.stars : 0),
          bestTime: prev ? Math.min(this.elapsedSec, prev.bestTime) : this.elapsedSec
        };
        this._saveProgress();
      }

      this.el.victoryTitle.textContent = this.currentStageId
        ? `關卡 ${this.currentStageId} 過關！`
        : `${this.currentLevel.building.name} 尋金成功！`;
      this.el.victoryStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      this.el.victoryRegion.textContent = `發現位置：${this.currentLevel.goldenHintText}`;
      this.el.vTime.textContent = this._formatTime(this.elapsedSec);
      this.el.vClicks.textContent = String(this.clicks);
      this.el.vCount.textContent = this.currentLevel.count.toLocaleString();

      const hasNext = this.currentStageId && this.currentStageId < CAMPAIGN_STAGES.length;
      this.el.btnNextStage.classList.toggle('hidden', !hasNext);

      setTimeout(() => {
        if (this.isWon) {
          this.el.victoryModal.classList.remove('hidden');
        }
      }, 1150);
    }

    // =========================================================================
    // Unified Mouse + Multi-Touch (Orbit, Pinch-Zoom, Two-Finger Pan, Tap)
    // =========================================================================
    _panByDelta(dx, dy) {
      const panSpeed = this.cam.goalDist * 0.00145;
      const sinY = Math.sin(this.cam.yaw);
      const cosY = Math.cos(this.cam.yaw);
      this.cam.goalTarget[0] -= (sinY * dx) * panSpeed;
      this.cam.goalTarget[2] += (cosY * dx) * panSpeed;
      this.cam.goalTarget[1] = clamp(this.cam.goalTarget[1] + dy * panSpeed, 0.5, 42.0);
    }

    _bindCanvasEvents() {
      const c = this.canvas;
      c.addEventListener('contextmenu', (e) => e.preventDefault());

      c.addEventListener('pointerdown', (e) => {
        c.setPointerCapture(e.pointerId);
        this._dismissGestureTip();
        if (this.activePopover) this._closePopover();

        this.activePointers.set(e.pointerId, {
          x: e.clientX,
          y: e.clientY,
          startX: e.clientX,
          startY: e.clientY,
          button: e.button,
          type: e.pointerType
        });

        if (this.activePointers.size === 1) {
          this.gesture.moved = false;
          this.gesture.wasMultiTouch = false;
        } else if (this.activePointers.size === 2) {
          this.gesture.wasMultiTouch = true;
          this.gesture.moved = true;
          const pts = Array.from(this.activePointers.values());
          this.gesture.prevPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          this.gesture.prevMidX = (pts[0].x + pts[1].x) * 0.5;
          this.gesture.prevMidY = (pts[0].y + pts[1].y) * 0.5;
        }
      });

      c.addEventListener('pointermove', (e) => {
        const p = this.activePointers.get(e.pointerId);
        if (p) {
          const dx = e.clientX - p.x;
          const dy = e.clientY - p.y;
          p.x = e.clientX;
          p.y = e.clientY;

          if (this.activePointers.size === 2) {
            // Two-finger Pinch-Zoom + Two-finger Pan!
            const pts = Array.from(this.activePointers.values());
            const curDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
            const midX = (pts[0].x + pts[1].x) * 0.5;
            const midY = (pts[0].y + pts[1].y) * 0.5;

            if (this.gesture.prevPinchDist > 10 && curDist > 10) {
              const zoomRatio = this.gesture.prevPinchDist / curDist;
              this.cam.goalDist = clamp(this.cam.goalDist * zoomRatio, 1.35, 68.0);
            }
            this._panByDelta(midX - this.gesture.prevMidX, midY - this.gesture.prevMidY);

            this.gesture.prevPinchDist = curDist;
            this.gesture.prevMidX = midX;
            this.gesture.prevMidY = midY;
            return;
          }

          if (this.activePointers.size === 1 && !this.gesture.wasMultiTouch) {
            const dragThreshold = p.type === 'touch' ? 9 : 5;
            if (Math.hypot(e.clientX - p.startX, e.clientY - p.startY) > dragThreshold) {
              this.gesture.moved = true;
            }
            if (p.button === 2 || e.shiftKey) {
              this._panByDelta(dx, dy);
            } else {
              const sens = p.type === 'touch' ? 0.0072 : 0.0058;
              this.cam.goalYaw += dx * sens;
              this.cam.goalPitch = clamp(this.cam.goalPitch + dy * (sens * 0.9), -0.35, 1.48);
            }
          }
          return;
        }

        // Desktop mouse hover highlight (skip on touch)
        if (e.pointerType === 'mouse' && !this.isPaused) {
          const now = performance.now();
          if (now - this.gesture.hoverThrottle > 55) {
            this.gesture.hoverThrottle = now;
            const hoverId = this.renderer.pickAt(e.clientX, e.clientY);
            this.renderer.hoverIndex = hoverId;
            c.classList.toggle('hover-needle', hoverId >= 0);
          }
        }
      });

      const handlePointerEnd = (e) => {
        const p = this.activePointers.get(e.pointerId);
        if (!p) return;
        this.activePointers.delete(e.pointerId);

        if (this.activePointers.size === 0) {
          if (!this.gesture.moved && !this.gesture.wasMultiTouch && (p.button === 0 || p.type === 'touch')) {
            const now = performance.now();
            const nearLast = Math.hypot(e.clientX - this.gesture.lastTapX, e.clientY - this.gesture.lastTapY) < 36;
            if (now - this.gesture.lastTapTime < 300 && nearLast) {
              this._handleDoubleClick(e.clientX, e.clientY);
              this.gesture.lastTapTime = 0;
            } else {
              this.gesture.lastTapTime = now;
              this.gesture.lastTapX = e.clientX;
              this.gesture.lastTapY = e.clientY;
              this._handleNeedleClick(e.clientX, e.clientY, p.type === 'touch');
            }
          }
          this.gesture.wasMultiTouch = false;
        }
      };

      c.addEventListener('pointerup', handlePointerEnd);
      c.addEventListener('pointercancel', handlePointerEnd);

      // Mouse wheel & trackpad pinch zoom
      c.addEventListener('wheel', (e) => {
        e.preventDefault();
        this._dismissGestureTip();
        const factor = Math.exp(e.deltaY * 0.00115);
        this.cam.goalDist = clamp(this.cam.goalDist * factor, 1.35, 68.0);
      }, { passive: false });
    }

    _bindKeyboard() {
      window.addEventListener('keydown', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
        if (e.code === 'Escape') {
          this.el.stageModal.classList.add('hidden');
          this.el.helpModal.classList.add('hidden');
          this._closePopover();
          if (!this.isWon) this.isPaused = false;
        }
      });
    }

    // =========================================================================
    // Main Render Loop
    // =========================================================================
    _formatTime(sec) {
      const s = Math.floor(sec);
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
    }

    _loop(now) {
      const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
      this.lastFrameTime = now;
      const timeSec = now * 0.001;

      if (!this.isPaused && !this.isWon && this.currentLevel) {
        this.elapsedSec += dt;
        this.el.timer.textContent = this._formatTime(this.elapsedSec);
      }

      // Press-and-hold smooth zoom from + / - buttons
      if (this.zoomHoldDir !== 0) {
        const rate = this.zoomHoldDir < 0 ? Math.exp(-dt * 1.45) : Math.exp(dt * 1.45);
        this.cam.goalDist = clamp(this.cam.goalDist * rate, 1.35, 68.0);
      }

      if (this.isPaused || this.isWon) {
        this.cam.goalYaw += dt * (this.isWon ? 0.35 : 0.14);
      }

      if (this.autoSweepLight) {
        this.renderer.lightAngle = (this.renderer.lightAngle + dt * 0.72) % (Math.PI * 2);
        const deg = Math.round((this.renderer.lightAngle * 180) / Math.PI) % 360;
        this.el.sliderLightAngle.value = String(deg);
        this.el.valLightAngle.textContent = `${deg}°`;
      }

      const damp = 1.0 - Math.exp(-dt * 9.5);
      this.cam.yaw = lerp(this.cam.yaw, this.cam.goalYaw, damp);
      this.cam.pitch = lerp(this.cam.pitch, this.cam.goalPitch, damp);
      this.cam.dist = lerp(this.cam.dist, this.cam.goalDist, damp);
      Vec3.lerp(this.cam.target, this.cam.target, this.cam.goalTarget, damp);

      const cosP = Math.cos(this.cam.pitch);
      this.cam.pos[0] = this.cam.target[0] + Math.cos(this.cam.yaw) * cosP * this.cam.dist;
      this.cam.pos[1] = Math.max(0.4, this.cam.target[1] + Math.sin(this.cam.pitch) * this.cam.dist);
      this.cam.pos[2] = this.cam.target[2] + Math.sin(this.cam.yaw) * cosP * this.cam.dist;

      this.renderer.updateCamera(this.cam.pos, this.cam.target);
      this.renderer.render(timeSec, dt);

      requestAnimationFrame((t) => this._loop(t));
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    try {
      GN.Instance = new GoldenNeedleGame();
    } catch (err) {
      document.body.innerHTML = `
        <div style="padding:40px;color:#fff;font-family:sans-serif;text-align:center;">
          <h2>無法啟動 3D 渲染引擎</h2>
          <p style="margin-top:12px;color:#aaa">${err.message}</p>
        </div>
      `;
    }
  });
})(window.GoldenNeedle);
