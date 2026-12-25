import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RallyAudio } from './audio';
import { createRallyBuggy, type BuggyRig } from './buggy';
import { createGarageStage, type GarageStage } from './garage';
import { createStageWorld, type StageWorld } from './terrain';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import {
  type CameraMode,
  type GameMode,
  type HudSnapshot,
  PAINT_OPTIONS,
  type PlayerUpgrades,
  type SavedState,
  type StageId,
  type TouchInputState,
} from './types';
import { getActiveTranslations } from '../i18n';

interface RivalAgent {
  rig: BuggyRig;
  t: number;
  lap: number;
  totalProgress: number;
  latOffset: number;
  targetLat: number;
  latTimer: number;
  baseSpeed: number;
  speed: number;
  yaw: number;
  wheelSpin: number;
  pos: THREE.Vector3;
}

interface DustParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  sizeStart: number;
  sizeEnd: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onCoinsEarned: (amount: number, source: 'coin' | 'drift' | 'lap') => void;
  onProgressTick: (
    deltaDistM: number,
    currentDriftMult: number,
    speedKmh: number,
    lapWin: boolean,
    completedLapSec: number | null
  ) => void;
  onContextLost: (lost: boolean) => void;
}

// Module-scope reusable math helpers (zero GC inside render loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _groundNormal = new THREE.Vector3(0, 1, 0);
const _up = new THREE.Vector3(0, 1, 0);
const _quatA = new THREE.Quaternion();
const _quatB = new THREE.Quaternion();

const CAR_COLLISION_RADIUS = 1.62;
const RIVAL_DEFS = [
  { color: '#1f2937', num: '12', t: 0.026, lat: 3.0, speed: 41.5 },
  { color: '#0284c7', num: '24', t: 0.036, lat: -2.8, speed: 39.2 },
  { color: '#b91c1c', num: '88', t: 0.021, lat: -3.1, speed: 37.6 },
  { color: '#d97706', num: '33', t: 0.046, lat: 2.0, speed: 40.0 },
  { color: '#0f766e', num: '46', t: 0.055, lat: -3.6, speed: 36.2 },
  { color: '#7c2d12', num: '55', t: 0.063, lat: 3.4, speed: 34.8 },
  { color: '#475569', num: '71', t: 0.071, lat: -1.6, speed: 33.4 },
];

export class ZdrGameEngine {
  private container: HTMLElement;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private isSoftwareGl: boolean;
  private raceScene: THREE.Scene;
  private raceCamera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  private envTexture: THREE.Texture;
  private world: StageWorld;
  private currentStageId: StageId;
  private playerBuggy: BuggyRig;
  private rivals: RivalAgent[] = [];
  private garage: GarageStage;
  private orbitControls: OrbitControls;
  private audio = new RallyAudio();

  // Lighting
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimFill: THREE.DirectionalLight;

  // Pooled particle sprites (sand / snow spray / volcanic ash)
  private dustPool: DustParticle[] = [];
  private dustSprites: THREE.Sprite[] = [];
  private dustCursor = 0;

  // Pooled golden glow/flash burst sprites for coin pickup shimmer
  private coinFlashPool: DustParticle[] = [];
  private coinFlashSprites: THREE.Sprite[] = [];
  private coinFlashCursor = 0;

  // Game state
  private mode: GameMode = 'title';
  private cameraMode: CameraMode = 'chase';
  private upgrades: PlayerUpgrades;
  private paintHex: string;
  private stageCycle = 0;

  // Player physics state
  private playerPos = new THREE.Vector3(0, 0.5, 16);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private playerSpeed = 0; // m/s signed
  private playerSteer = 0;
  private playerWheelSpin = 0;
  private playerTrackT = 0.0;
  private playerLastTrackT = 0.0;
  private playerLap = 1;
  private lapTimeSec = 0;
  private bestLapSec: number | null = null;
  private playerTotalProgress = 0;
  private playerDistanceM = 0;
  private playerGrounded = true;
  private playerVerticalVel = 0;
  private playerPitch = 0;
  private playerRoll = 0;
  private slipAngle = 0;
  private driftVisualYaw = 0;
  private driftTime = 0;
  private driftMult = 1.0;
  private driftBankScore = 0;
  private driftCoinTimer = 0;
  private isDrifting = false;
  private isGarageDragging = false;
  private boostCharge = 1.0;
  private boostActive = false;
  private boostRamp = 0;
  private throttleSmooth = 0;
  private surfaceSpeedMul = 1.0;
  private currentGear = 1;
  private currentRpmRatio = 0.08;
  private offRoad = false;
  private wrongWay = false;
  private checkpointMask = 0;
  private rank = 8;
  private impactCooldown = 0;

  // Banner / toast notifications
  private bannerMessage: string | null = null;
  private bannerTimer = 0;
  private bannerKey = 0;
  private driftBonusToast: { amount: number; key: number } | null = null;
  private toastSeq = 0;

  // Input state
  private keys = new Set<string>();
  private touch: TouchInputState = { left: false, right: false, steerAxis: null, gas: false, brake: false, boost: false };
  private autoGas = false;
  private inputBlocked = false;

  // Camera state
  private camCurrentPos = new THREE.Vector3(0, 5.2, 27);
  private camCurrentLook = new THREE.Vector3(0, 1.5, 5);
  private camRoll = 0;
  private camShakeIntensity = 0;

  // Loop timing
  private frameId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hudTimer = 0;
  private dustEmitTimer = 0;
  private disposed = false;

  // Listeners bound for cleanup
  private resizeObserver: ResizeObserver | null = null;
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;
  private onVisibilityBound: () => void;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  constructor(
    container: HTMLElement,
    initialSaved: SavedState,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.upgrades = { ...initialSaved.upgrades };
    this.paintHex = PAINT_OPTIONS.find((p) => p.id === initialSaved.paintId)?.hex ?? '#ea580c';
    this.currentStageId = initialSaved.selectedStageId ?? 'desert_canyon';
    this.stageCycle = Math.max(0, Math.floor(initialSaved.stageCycle ?? 0));
    this.bestLapSec = initialSaved.stageBestLaps?.[this.currentStageId] ?? null;

    // 1. Detect software WebGL cleanly from GPU renderer string
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const initRect = container.getBoundingClientRect();
    const width = Math.max(1, Math.round(initRect.width || container.clientWidth || window.innerWidth));
    const height = Math.max(1, Math.round(initRect.height || container.clientHeight || window.innerHeight));

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.maxWidth = '100%';
    this.renderer.domElement.style.maxHeight = '100%';
    container.appendChild(this.renderer.domElement);

    // 2. Procedural Studio Environment Reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 3. Procedural PBR Textures
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // 4. Race Scene & Dynamic Lighting
    this.raceScene = new THREE.Scene();
    this.raceScene.environment = this.envTexture;
    this.raceCamera = new THREE.PerspectiveCamera(62, width / height, 0.25, 920);

    this.hemiLight = new THREE.HemisphereLight(0xb9d7f0, 0xc98b55, 0.85);
    this.raceScene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffdfb0, 2.25);
    this.sunLight.position.set(-48, 52, -120);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 220;
    const sd = 48;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.raceScene.add(this.sunLight);
    this.raceScene.add(this.sunLight.target);

    this.rimFill = new THREE.DirectionalLight(0x9fc0de, 0.55);
    this.rimFill.position.set(45, 28, 65);
    this.raceScene.add(this.rimFill);

    // 5. Build Initial Stage World
    this.world = createStageWorld(this.currentStageId, this.textures);
    this.raceScene.add(this.world.group);

    // 6. Player Hero Buggy (#07)
    this.playerBuggy = createRallyBuggy(this.textures, {
      paintHex: this.paintHex,
      numberLabel: '07',
      upgrades: this.upgrades,
      isPlayer: true,
    });
    this.raceScene.add(this.playerBuggy.root);

    // 7. Seven AI Rival Buggies
    for (const def of RIVAL_DEFS) {
      const rig = createRallyBuggy(this.textures, {
        paintHex: def.color,
        numberLabel: def.num,
        upgrades: { turbo: 2, tires: 2, suspension: 2 },
      });
      this.raceScene.add(rig.root);
      this.rivals.push({
        rig,
        t: def.t,
        lap: 1,
        totalProgress: def.t,
        latOffset: def.lat,
        targetLat: def.lat,
        latTimer: 2 + Math.random() * 3,
        baseSpeed: def.speed,
        speed: def.speed * 0.4,
        yaw: 0,
        wheelSpin: 0,
        pos: new THREE.Vector3(),
      });
    }

    // 8. Pooled Dust / Snow Spray / Ash Sprites
    const maxParticles = 58;
    for (let i = 0; i < maxParticles; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.dustPuff,
        color: 0xe8c494,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.raceScene.add(sprite);
      this.dustSprites.push(sprite);
      this.dustPool.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.7,
        sizeStart: 1.0,
        sizeEnd: 3.4,
      });
    }

    // 8b. Pooled Golden Shimmer Burst Sprites for Coin Touch Glow
    const maxCoinFlashes = 18;
    for (let i = 0; i < maxCoinFlashes; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.dustPuff,
        color: i % 3 === 0 ? 0xfff7b8 : 0xffd02e,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.raceScene.add(sprite);
      this.coinFlashSprites.push(sprite);
      this.coinFlashPool.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.45,
        sizeStart: 1.4,
        sizeEnd: 4.8,
      });
    }

    // 9. Apply Stage Atmosphere, Headlights & Starting Grid
    this.applyStageAtmosphere();
    this.resetRivalsToStart();
    this.resetPlayerToStart();

    // 10. Separate 3D Garage Scene + OrbitControls
    this.garage = createGarageStage(
      this.textures,
      this.envTexture,
      this.paintHex,
      this.upgrades,
      width / height
    );
    this.orbitControls = new OrbitControls(this.garage.camera, this.renderer.domElement);
    this.orbitControls.enableDamping = !this.isSoftwareGl;
    this.orbitControls.dampingFactor = 0.08;
    this.orbitControls.enablePan = false;
    this.orbitControls.minDistance = 4.6;
    this.orbitControls.maxDistance = 11.8;
    this.orbitControls.minPolarAngle = 0.38;
    this.orbitControls.maxPolarAngle = Math.PI * 0.48;
    this.orbitControls.autoRotate = !this.isSoftwareGl;
    this.orbitControls.autoRotateSpeed = 1.4;
    this.orbitControls.enabled = false;
    this.orbitControls.addEventListener('start', () => {
      this.isGarageDragging = true;
    });
    this.orbitControls.addEventListener('end', () => {
      this.isGarageDragging = false;
    });
    this.applyGarageCameraFraming(width / height);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.raceScene, this.raceCamera);
    }

    // Bind events
    this.onResizeBound = () => this.handleResize();
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.handleKeyUp(e);
    this.onBlurBound = () => this.clearAllInputs();
    this.onVisibilityBound = () => {
      if (document.hidden) this.clearAllInputs();
    };
    this.onContextLostBound = (e) => {
      e.preventDefault();
      this.callbacks.onContextLost(true);
    };
    this.onContextRestoredBound = () => {
      this.callbacks.onContextLost(false);
    };

    window.addEventListener('resize', this.onResizeBound);
    window.visualViewport?.addEventListener('resize', this.onResizeBound);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    this.handleResize();
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
    document.addEventListener('visibilitychange', this.onVisibilityBound);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    this.lastTime = performance.now();
    this.loop();
  }

  private applyStageAtmosphere(): void {
    const stage = this.world.stage;
    this.raceScene.background = new THREE.Color(stage.bgColor);
    this.raceScene.fog = new THREE.FogExp2(stage.fogColor, stage.fogDensity);
    this.hemiLight.color.set(stage.hemiSky);
    this.hemiLight.groundColor.set(stage.hemiGround);
    this.hemiLight.intensity = stage.hemiIntensity;
    this.sunLight.color.set(stage.sunColor);
    this.sunLight.intensity = stage.sunIntensity;
    this.rimFill.color.set(stage.rimColor);
    this.rimFill.intensity = stage.rimIntensity;
    this.renderer.toneMappingExposure = stage.exposure;

    // Update particle tint to match sand / night dust / snow spray / volcanic ash
    const dustColor = new THREE.Color(stage.dustColor);
    for (let i = 0; i < this.dustSprites.length; i++) {
      (this.dustSprites[i].material as THREE.SpriteMaterial).color.copy(dustColor);
      this.dustPool[i].active = false;
      this.dustSprites[i].visible = false;
    }
    for (let i = 0; i < this.coinFlashSprites.length; i++) {
      this.coinFlashPool[i].active = false;
      this.coinFlashSprites[i].visible = false;
    }

    // Working SpotLight + volumetric beam cones on player buggy for night/volcanic stages
    this.playerBuggy.setHeadlights(stage.headlightsOn, true);
    for (let i = 0; i < this.rivals.length; i++) {
      this.rivals[i].rig.setHeadlights(stage.headlightsOn, false);
    }
  }

  private getPortraitFactor(aspect: number): number {
    return aspect < 1.0 ? THREE.MathUtils.clamp((1.0 - aspect) / 0.52, 0, 1) : 0;
  }

  private snapRaceCameraToPlayer(): void {
    const portraitFactor = this.getPortraitFactor(this.raceCamera.aspect);
    const wideFactor = this.raceCamera.aspect > 1.85 ? THREE.MathUtils.clamp((this.raceCamera.aspect - 1.85) / 0.6, 0, 1) : 0;
    const dist = 7.8 + portraitFactor * 4.6;
    const height = 3.1 + portraitFactor * 1.9;
    this.raceCamera.fov = 62 + portraitFactor * 22 + wideFactor * 4;
    this.raceCamera.updateProjectionMatrix();
    _fwd.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    this.camCurrentPos.copy(this.playerPos).addScaledVector(_fwd, -dist);
    this.camCurrentPos.y = Math.max(
      this.world.getGroundHeight(this.camCurrentPos.x, this.camCurrentPos.z) + 1.8,
      this.playerPos.y + height
    );
    this.camCurrentLook.copy(this.playerPos).addScaledVector(_fwd, 10.5 - portraitFactor * 1.0);
    this.camCurrentLook.y = this.playerPos.y + 1.35 - portraitFactor * 0.45;
    this.raceCamera.position.copy(this.camCurrentPos);
    this.raceCamera.lookAt(this.camCurrentLook);
  }

  public setStage(stageId: StageId, bestLapSec: number | null, cycle?: number): void {
    if (typeof cycle === 'number' && Number.isFinite(cycle)) {
      this.stageCycle = Math.max(0, Math.floor(cycle));
    }
    if (stageId === this.currentStageId) return;

    // Pause active animation loop & clear inputs before swapping scenes
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.clearAllInputs();

    this.currentStageId = stageId;
    this.bestLapSec = bestLapSec;

    // Cleanly remove & dispose previous track meshes, geometries, and materials
    this.raceScene.remove(this.world.group);
    this.world.dispose();
    this.world.group.clear();
    this.renderer.renderLists?.dispose();

    // Build and mount new stage world
    this.world = createStageWorld(stageId, this.textures);
    this.raceScene.add(this.world.group);
    this.applyStageAtmosphere();

    // Reset race state & entities cleanly
    this.lapTimeSec = 0;
    this.boostCharge = 1.0;
    this.boostActive = false;
    this.boostRamp = 0;
    this.throttleSmooth = 0;
    this.surfaceSpeedMul = 1.0;
    this.currentGear = 1;
    this.currentRpmRatio = 0.08;
    this.isDrifting = false;
    this.driftMult = 1.0;
    this.driftTime = 0;
    this.driftBankScore = 0;
    this.driftCoinTimer = 0;
    this.driftVisualYaw = 0;
    this.slipAngle = 0;
    this.playerSteer = 0;
    this.playerPitch = 0;
    this.playerRoll = 0;
    this.playerVerticalVel = 0;
    this.playerGrounded = true;
    this.camShakeIntensity = 0;
    this.camRoll = 0;
    this.impactCooldown = 0;
    this.playerBuggy.setBoostFlames(false, this.elapsed);

    this.resetRivalsToStart();
    this.resetPlayerToStart();
    this.snapRaceCameraToPlayer();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.raceScene, this.raceCamera);
    }

    if (this.mode === 'race') {
      this.drawMinimap();
      const activeT = getActiveTranslations();
      this.showBanner(activeT.banners.go(activeT.stages.names[stageId].primary));
    }
    this.emitHud();

    // Restart loop cleanly with fresh timestamp so dt never spikes after track load
    this.lastTime = performance.now();
    this.hudTimer = 0;
    if (!this.disposed) {
      this.scheduleNext();
    }
  }

  private getRivalCycleMul(): number {
    return 1 + Math.min(0.45, this.stageCycle * 0.06);
  }

  private resetRivalsToStart(): void {
    const cycleMul = this.getRivalCycleMul();
    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      const def = RIVAL_DEFS[i];
      const maxLat = this.world.halfWidth * 0.72;
      r.t = def.t;
      r.lap = 1;
      r.totalProgress = def.t;
      r.latOffset = THREE.MathUtils.clamp(def.lat, -maxLat, maxLat);
      r.targetLat = r.latOffset;
      r.speed = def.speed * cycleMul * 0.4;
      this.world.getPointAtT(def.t, r.pos, _vecB);
      _vecC.crossVectors(_vecB, _up).normalize();
      r.pos.addScaledVector(_vecC, r.latOffset);
      r.pos.y = this.world.getGroundHeight(r.pos.x, r.pos.z);
      r.yaw = Math.atan2(-_vecB.x, -_vecB.z);
      this.updateBuggyTransform(r.rig, r.pos, r.yaw, 0, 0, 0, 0, false);
    }
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
  }

  public clearInputs(): void {
    this.clearAllInputs();
  }

  public setAutoGas(enabled: boolean): void {
    this.autoGas = enabled;
  }

  public setInputBlocked(blocked: boolean): void {
    this.inputBlocked = blocked;
    if (blocked) {
      this.clearAllInputs();
    }
  }

  private clearAllInputs(): void {
    this.keys.clear();
    this.touch.left = false;
    this.touch.right = false;
    this.touch.steerAxis = null;
    this.touch.gas = false;
    this.touch.brake = false;
    this.touch.boost = false;
  }

  public showToastBanner(msg: string, duration = 2.8): void {
    this.showBanner(msg, duration);
  }

  private applyGarageCameraFraming(aspect: number): void {
    const isPortrait = aspect < 0.92;
    if (isPortrait) {
      this.garage.camera.fov = THREE.MathUtils.clamp(48 + (0.92 - aspect) * 24, 48, 60);
      this.garage.camera.position.set(5.4, 2.85, -7.8);
      this.orbitControls.target.set(0, 0.15, 0);
      this.orbitControls.minDistance = 6.4;
    } else {
      this.garage.camera.fov = 42;
      this.garage.camera.position.set(4.9, 2.25, -5.8);
      this.orbitControls.target.set(0, 0.72, 0);
      this.orbitControls.minDistance = 4.6;
    }
    this.garage.camera.aspect = aspect;
    this.garage.camera.updateProjectionMatrix();
    this.orbitControls.update();
  }

  public setMode(next: GameMode): void {
    if (this.mode === next) return;
    this.audio.unlock();
    this.clearAllInputs();
    this.mode = next;
    this.orbitControls.enabled = next === 'garage';
    if (next === 'garage') {
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      this.applyGarageCameraFraming(w / h);
    } else if (next === 'race') {
      const activeT = getActiveTranslations();
      const stageName = activeT.stages.names[this.currentStageId].primary;
      this.boostActive = false;
      this.showBanner(activeT.banners.go(stageName));
      this.snapRaceCameraToPlayer();
      this.drawMinimap();
      this.emitHud();
      this.lastTime = performance.now();
    }
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
  }

  public cycleCamera(): void {
    const order: CameraMode[] = ['chase', 'far', 'hood'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    this.emitHud();
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.muted);
    this.emitHud();
    return this.audio.muted;
  }

  public unlockAudio(): void {
    this.audio.unlock();
  }

  public playUpgradeSound(): void {
    this.audio.unlock();
    this.audio.playUpgrade();
  }

  public playStageUnlockSound(): void {
    this.audio.unlock();
    this.audio.playStageUnlock();
  }

  public applyCustomization(paintHex: string, upgrades: PlayerUpgrades): void {
    this.paintHex = paintHex;
    this.upgrades = { ...upgrades };
    this.playerBuggy.applyConfig(paintHex, this.upgrades);
    this.garage.applyConfig(paintHex, this.upgrades);
  }

  public setTouchInput(partial: Partial<TouchInputState>): void {
    this.audio.unlock();
    Object.assign(this.touch, partial);
  }

  public resetPlayerOnTrack(): void {
    if (!Number.isFinite(this.playerPos.x) || !Number.isFinite(this.playerPos.z)) {
      this.resetPlayerToStart();
      return;
    }
    const s = this.world.sampleTrack(this.playerPos.x, this.playerPos.z, this.playerTrackT);
    this.playerPos.set(s.point.x, this.world.getGroundHeight(s.point.x, s.point.z, s.t), s.point.z);
    this.playerYaw = Math.atan2(-s.tangent.x, -s.tangent.z);
    this.playerSpeed = 0;
    this.playerVel.set(0, 0, 0);
    this.playerSteer = 0;
    this.playerPitch = 0;
    this.playerRoll = 0;
    this.playerVerticalVel = 0;
    this.playerGrounded = true;
    this.slipAngle = 0;
    this.driftVisualYaw = 0;
    this.driftMult = 1.0;
    this.driftTime = 0;
    this.driftBankScore = 0;
    this.driftCoinTimer = 0;
    this.isDrifting = false;
    this.boostActive = false;
    this.boostRamp = 0;
    this.throttleSmooth = 0;
    this.surfaceSpeedMul = 1.0;
    this.currentGear = 1;
    this.currentRpmRatio = 0.08;
    this.camShakeIntensity = 0;
    this.playerBuggy.setBoostFlames(false, this.elapsed);
    this.showBanner(getActiveTranslations().banners.resetToTrack);
  }

  private resetPlayerToStart(): void {
    // Spawn cleanly ahead of the t=0 starting line gate so the banner never blocks the camera
    const startT = 0.012;
    const pos = new THREE.Vector3();
    const tan = new THREE.Vector3();
    this.world.getPointAtT(startT, pos, tan);
    const right = new THREE.Vector3().crossVectors(tan, _up).normalize();
    pos.addScaledVector(right, Math.min(2.4, this.world.halfWidth * 0.25));
    pos.y = this.world.getGroundHeight(pos.x, pos.z);
    this.playerPos.copy(pos);
    this.playerYaw = Math.atan2(-tan.x, -tan.z);
    this.playerSpeed = 0;
    this.playerVel.set(0, 0, 0);
    this.currentGear = 1;
    this.currentRpmRatio = 0.08;
    this.boostActive = false;
    this.boostRamp = 0;
    this.throttleSmooth = 0;
    this.surfaceSpeedMul = 1.0;
    this.playerTrackT = startT;
    this.playerLastTrackT = startT;
    this.playerLap = 1;
    this.playerTotalProgress = 0;
    this.checkpointMask = 0;
    this.updateBuggyTransform(this.playerBuggy, this.playerPos, this.playerYaw, 0, 0, 0, 0, false);
    this.snapRaceCameraToPlayer();
  }

  private showBanner(msg: string, duration = 2.0): void {
    this.bannerMessage = msg;
    this.bannerTimer = duration;
    this.bannerKey++;
  }

  private handleResize(): void {
    if (this.disposed) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || this.container.clientWidth));
    const h = Math.max(1, Math.round(rect.height || this.container.clientHeight));
    const aspect = w / h;
    const portraitFactor = this.getPortraitFactor(aspect);
    const wideFactor = aspect > 1.85 ? THREE.MathUtils.clamp((aspect - 1.85) / 0.6, 0, 1) : 0;
    this.raceCamera.aspect = aspect;
    this.raceCamera.fov = 62 + portraitFactor * 22 + wideFactor * 4;
    this.raceCamera.updateProjectionMatrix();
    this.applyGarageCameraFraming(aspect);
    this.renderer.setSize(w, h, false);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (this.inputBlocked) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    this.keys.add(code);
    this.audio.unlock();

    if (code === 'KeyC' && this.mode === 'race') {
      this.cycleCamera();
    } else if (code === 'KeyM') {
      this.toggleMute();
    } else if (code === 'KeyR' && this.mode === 'race') {
      this.resetPlayerOnTrack();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private triggerImpact(strength: number): void {
    this.camShakeIntensity = Math.min(0.65, Math.max(this.camShakeIntensity, strength * 0.42));
    if (this.impactCooldown <= 0) {
      this.impactCooldown = 0.16;
      this.audio.playImpact(Math.min(1, strength));
    }
  }

  private spawnDust(pos: THREE.Vector3, velX: number, velY: number, velZ: number, sizeStart: number, sizeEnd: number): void {
    const p = this.dustPool[this.dustCursor];
    const sp = this.dustSprites[this.dustCursor];
    this.dustCursor = (this.dustCursor + 1) % this.dustPool.length;
    p.active = true;
    p.pos.copy(pos);
    p.vel.set(velX, velY, velZ);
    p.life = 0;
    p.maxLife = 0.55 + Math.random() * 0.35;
    p.sizeStart = sizeStart;
    p.sizeEnd = sizeEnd;
    sp.visible = true;
    sp.position.copy(p.pos);
    sp.scale.setScalar(sizeStart);
    (sp.material as THREE.SpriteMaterial).opacity = 0.54;
  }

  private spawnCoinFlash(pos: THREE.Vector3): void {
    // Central bright golden halo flash
    const halo = this.coinFlashPool[this.coinFlashCursor];
    const haloSp = this.coinFlashSprites[this.coinFlashCursor];
    this.coinFlashCursor = (this.coinFlashCursor + 1) % this.coinFlashPool.length;
    halo.active = true;
    halo.pos.copy(pos);
    halo.vel.set(0, 1.4, 0);
    halo.life = 0;
    halo.maxLife = 0.42;
    halo.sizeStart = 2.0;
    halo.sizeEnd = 6.2;
    haloSp.visible = true;
    haloSp.position.copy(halo.pos);
    haloSp.scale.setScalar(halo.sizeStart);
    (haloSp.material as THREE.SpriteMaterial).opacity = 0.96;

    // Radiating golden sparkle puffs
    for (let s = 0; s < 5; s++) {
      const p = this.coinFlashPool[this.coinFlashCursor];
      const sp = this.coinFlashSprites[this.coinFlashCursor];
      this.coinFlashCursor = (this.coinFlashCursor + 1) % this.coinFlashPool.length;
      const angle = (s / 5) * Math.PI * 2 + Math.random() * 0.5;
      const spd = 3.2 + Math.random() * 2.8;
      p.active = true;
      p.pos.copy(pos);
      p.vel.set(Math.cos(angle) * spd, 2.5 + Math.random() * 3.0, Math.sin(angle) * spd);
      p.life = 0;
      p.maxLife = 0.46 + Math.random() * 0.16;
      p.sizeStart = 0.85;
      p.sizeEnd = 1.95;
      sp.visible = true;
      sp.position.copy(p.pos);
      sp.scale.setScalar(p.sizeStart);
      (sp.material as THREE.SpriteMaterial).opacity = 0.92;
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.dustPool.length; i++) {
      const p = this.dustPool[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.dustSprites[i].visible = false;
        continue;
      }
      const k = p.life / p.maxLife;
      p.pos.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(Math.pow(0.28, dt));
      const sp = this.dustSprites[i];
      sp.position.copy(p.pos);
      const sz = THREE.MathUtils.lerp(p.sizeStart, p.sizeEnd, k);
      sp.scale.setScalar(sz);
      (sp.material as THREE.SpriteMaterial).opacity = (1 - k) * (1 - k) * 0.52;
    }

    for (let i = 0; i < this.coinFlashPool.length; i++) {
      const p = this.coinFlashPool[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.coinFlashSprites[i].visible = false;
        continue;
      }
      const k = p.life / p.maxLife;
      p.pos.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(Math.pow(0.22, dt));
      const sp = this.coinFlashSprites[i];
      sp.position.copy(p.pos);
      const sz = THREE.MathUtils.lerp(p.sizeStart, p.sizeEnd, k);
      sp.scale.setScalar(sz);
      (sp.material as THREE.SpriteMaterial).opacity = (1 - k) * (1 - k) * 0.95;
    }
  }

  private updateBuggyTransform(
    rig: BuggyRig,
    pos: THREE.Vector3,
    yaw: number,
    steer: number,
    wheelSpin: number,
    bodyRoll: number,
    bodyPitch: number,
    braking: boolean,
    hintT?: number
  ): void {
    this.world.getGroundNormal(pos.x, pos.z, _groundNormal, hintT);
    rig.root.position.copy(pos);

    _quatA.setFromAxisAngle(_up, yaw);
    _quatB.setFromUnitVectors(_up, _groundNormal);
    rig.root.quaternion.copy(_quatB).multiply(_quatA);

    rig.bodyGroup.rotation.z = bodyRoll;
    rig.bodyGroup.rotation.x = bodyPitch;

    rig.wheelPivots.fl.rotation.y = steer * 0.45;
    rig.wheelPivots.fr.rotation.y = steer * 0.45;
    rig.wheelSpinners.fl.rotation.x = wheelSpin;
    rig.wheelSpinners.fr.rotation.x = wheelSpin;
    rig.wheelSpinners.rl.rotation.x = wheelSpin;
    rig.wheelSpinners.rr.rotation.x = wheelSpin;

    rig.tailLightMat.emissiveIntensity = braking ? 4.2 : 1.45;
  }

  private getMaxSpeedMs(): number {
    // Maximum arcade rally top speed (~259 km/h base, ~396 km/h fully upgraded; Nitro pushes past 415–630 km/h)
    return 72.0 + (this.upgrades.turbo - 1) * 7.5 + (this.upgrades.tires - 1) * 2.0;
  }

  private updateGearAndRpm(speedKmh: number, dt: number): boolean {
    const baseMaxKmh = Math.max(150, this.getMaxSpeedMs() * 3.6);
    const thresholds = [
      0,
      Math.round(baseMaxKmh * 0.21),
      Math.round(baseMaxKmh * 0.42),
      Math.round(baseMaxKmh * 0.64),
      Math.round(baseMaxKmh * 0.86),
      Math.round(baseMaxKmh * 1.6),
    ];

    const prevGear = this.currentGear;
    let nextGear = prevGear;
    // Smooth upshift right at threshold, subtle hysteresis on downshift to avoid flickering
    while (nextGear < 5 && speedKmh >= thresholds[nextGear]) {
      nextGear++;
    }
    while (nextGear > 1 && speedKmh < Math.max(0, thresholds[nextGear - 1] - 4)) {
      nextGear--;
    }
    this.currentGear = nextGear;

    const gMin = thresholds[nextGear - 1];
    const gMax = thresholds[nextGear];
    const span = Math.max(18, gMax - gMin);
    const baseFloor = nextGear === 1 ? 0.08 : 0.44;
    const rawRatio = THREE.MathUtils.clamp((speedKmh - gMin) / span, 0, 1);
    const targetRpm = nextGear === 1
      ? 0.08 + rawRatio * 0.88
      : baseFloor + rawRatio * (0.98 - baseFloor);

    this.currentRpmRatio = THREE.MathUtils.damp(this.currentRpmRatio, Math.min(1, targetRpm), 12.5, dt);
    return nextGear > prevGear;
  }

  // Strictly resolve all solid barriers, rocks, walls, trees, posts, and arch pillars
  private resolveSolidCollisions(): void {
    const trk = this.world.sampleTrack(this.playerPos.x, this.playerPos.z, this.playerTrackT);
    this.offRoad = trk.absLateral > trk.halfWidth + 0.4;

    // 1. Solid continuous track border barrier (strictly keeps tires off the solid rail face)
    const maxCarLat = this.world.maxFence - CAR_COLLISION_RADIUS * 0.85;
    if (trk.absLateral > maxCarLat) {
      const sign = Math.sign(trk.lateral) || 1;
      const pushBack = trk.absLateral - maxCarLat;
      const nx = -trk.normal.x * sign;
      const nz = -trk.normal.z * sign;

      this.playerPos.x += nx * pushBack;
      this.playerPos.z += nz * pushBack;

      const vn = this.playerVel.x * nx + this.playerVel.z * nz;
      if (vn < 0) {
        const impactStrength = Math.min(1, Math.abs(vn) / 22);
        // Arcade bounce-back + minimal speed loss on light wall scrapes so speed stays thrilling
        this.playerVel.x -= nx * vn * 1.38;
        this.playerVel.z -= nz * vn * 1.38;
        const speedRetention =
          impactStrength <= 0.14
            ? 0.985
            : THREE.MathUtils.clamp(0.95 - impactStrength * 0.2, 0.74, 0.95);
        this.playerVel.x *= speedRetention;
        this.playerVel.z *= speedRetention;
        this.playerSpeed *= speedRetention;
        if (impactStrength > 0.16) {
          this.triggerImpact(0.35 + impactStrength * 0.65);
        }
      }
    }

    // 2. Circle collider relaxation against rocks, cliffs, trees, posts, & arch legs (skip pass 2 if pass 1 had no hit)
    const colliders = this.world.colliders;
    for (let pass = 0; pass < 2; pass++) {
      let hitAny = false;
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        const minD = c.r + CAR_COLLISION_RADIUS;
        const dx = this.playerPos.x - c.x;
        if (dx > minD || dx < -minD) continue;
        const dz = this.playerPos.z - c.z;
        if (dz > minD || dz < -minD) continue;

        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD) {
          hitAny = true;
          const d = dSq > 0.0001 ? Math.sqrt(dSq) : 0.0001;
          const nx = dx / d;
          const nz = dz / d;
          // Push strictly outside obstacle surface
          this.playerPos.x = c.x + nx * (minD + 0.02);
          this.playerPos.z = c.z + nz * (minD + 0.02);

          const vn = this.playerVel.x * nx + this.playerVel.z * nz;
          if (vn < 0) {
            const impactStrength = Math.min(1, Math.abs(vn) / 16);
            this.playerVel.x -= nx * vn * 1.48;
            this.playerVel.z -= nz * vn * 1.48;
            const keep = c.kind === 'post' ? 0.78 : 0.62;
            this.playerVel.x *= keep;
            this.playerVel.z *= keep;
            this.playerSpeed *= keep;
            if (impactStrength > 0.12) {
              this.triggerImpact(0.4 + impactStrength * 0.6);
            }
          }
        }
      }
      if (!hitAny) break;
    }
  }

  private updatePlayerPhysics(dt: number): void {
    this.impactCooldown = Math.max(0, this.impactCooldown - dt);

    const manualGas = this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touch.gas;
    const brakeIn =
      this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touch.brake ? 1 : 0;
    const accelIn = manualGas || (this.autoGas && brakeIn === 0) ? 1 : 0;
    const leftIn =
      this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touch.left ? 1 : 0;
    const rightIn =
      this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touch.right ? 1 : 0;
    const boostIn = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('Space') || this.touch.boost;

    // Crisp, progressive steering: keyboard takes priority, otherwise smooth proportional touch-drag or buttons
    const keySteer = leftIn - rightIn;
    const steerTarget =
      keySteer !== 0
        ? keySteer
        : this.touch.steerAxis !== null
        ? THREE.MathUtils.clamp(this.touch.steerAxis, -1, 1)
        : 0;
    const isCentering = steerTarget === 0;
    const isCounterSteering = !isCentering && Math.sign(steerTarget) !== Math.sign(this.playerSteer);
    const steerDamp = isCentering ? 22 : isCounterSteering ? 26 : 22;
    this.playerSteer = THREE.MathUtils.damp(this.playerSteer, steerTarget, steerDamp, dt);

    // Maximum arcade acceleration & top speed derived from upgrades
    const baseMaxSpeed = this.getMaxSpeedMs();
    const accelPower = 54.0 + (this.upgrades.turbo - 1) * 8.0 + (this.upgrades.suspension - 1) * 2.0;
    const gripFactor = (0.88 + (this.upgrades.tires - 1) * 0.14) * this.world.stage.gripMultiplier;
    const suspensionStability = 1.0 + (this.upgrades.suspension - 1) * 0.12;

    // Ultra-crisp silky throttle response right off the line
    this.throttleSmooth = THREE.MathUtils.damp(
      this.throttleSmooth,
      accelIn > 0 ? 1 : 0,
      accelIn > 0 ? 22.0 : 9.0,
      dt
    );

    // Nitro boost works immediately on gas OR while rolling forward
    const prevBoost = this.boostActive;
    this.boostActive = boostIn && this.boostCharge > 0.05 && (accelIn > 0 || this.playerSpeed > 4);
    if (this.boostActive) {
      this.boostCharge = Math.max(0, this.boostCharge - dt * 0.34);
    } else {
      this.boostCharge = Math.min(1, this.boostCharge + dt * (this.isDrifting ? 0.26 : 0.09));
    }

    // Smooth Nitro ramp & generous off-road retention so speed never feels choked
    this.boostRamp = THREE.MathUtils.damp(this.boostRamp, this.boostActive ? 1 : 0, this.boostActive ? 16 : 6.5, dt);
    this.surfaceSpeedMul = THREE.MathUtils.damp(this.surfaceSpeedMul, this.offRoad ? 0.88 : 1.0, 5.5, dt);

    // Explosive +60% extra velocity ceiling during Nitro, blended smoothly
    const maxSpeed = baseMaxSpeed * (1.0 + this.boostRamp * 0.6) * this.surfaceSpeedMul;

    if (this.boostActive && !prevBoost) {
      // Subtle punchy ignition impulse felt through camera without teleporting speed
      this.camShakeIntensity = Math.max(this.camShakeIntensity, 0.22);
    }

    // High-torque progressive curve: rockets instantly off the line & pulls hard all the way to redline
    const driveInput = Math.max(this.throttleSmooth, this.boostRamp);
    if (driveInput > 0.01) {
      const forwardRatio = THREE.MathUtils.clamp(Math.max(0, this.playerSpeed) / Math.max(1, maxSpeed), 0, 1);
      const torqueCurve = 0.78 + 0.42 * (1 - Math.pow(forwardRatio, 1.6));
      const boostMul = 1.0 + this.boostRamp * 1.6;
      this.playerSpeed += accelPower * driveInput * torqueCurve * boostMul * dt;
    }

    if (brakeIn > 0) {
      if (this.playerSpeed > 1.5) {
        this.playerSpeed -= 62 * dt;
      } else {
        this.playerSpeed -= 20 * dt;
      }
    }

    // Minimal rolling drag under throttle so nothing fights acceleration
    const drag = driveInput > 0.05 ? (this.offRoad ? 0.22 : 0.06) : (this.offRoad ? 1.25 : 0.72);
    this.playerSpeed *= Math.max(0, 1 - drag * dt);
    if (this.playerSpeed > maxSpeed) {
      this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, maxSpeed, 7.0, dt);
    } else if (this.playerSpeed < -20) {
      this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, -20, 8.0, dt);
    }

    // Crisp steering & balanced high-speed rally grip (tracks finger input accurately without ice-skating)
    const speedRatio = Math.min(1, Math.abs(this.playerSpeed) / Math.max(40, baseMaxSpeed));
    const reverseSign = this.playerSpeed >= -0.2 ? 1 : -1;
    const iceTurnBoost = this.world.stage.id === 'snowy_peaks' ? 1.12 : 1.0;
    const turnRate =
      (2.48 + (this.upgrades.tires - 1) * 0.16) *
      iceTurnBoost *
      (0.68 + 0.32 * speedRatio) *
      (1 - 0.08 * Math.max(0, speedRatio - 0.78));
    this.playerYaw += this.playerSteer * turnRate * reverseSign * dt;

    _fwd.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    _right.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));

    // Decompose velocity so forward acceleration is nearly instantaneous & lateral grip bites cleanly through corners
    const curFwd = this.playerVel.x * _fwd.x + this.playerVel.z * _fwd.z;
    const curLat = this.playerVel.x * _right.x + this.playerVel.z * _right.z;
    const lateralGrip = this.offRoad ? 4.4 * gripFactor : 6.8 * gripFactor;
    const slideFactor = Math.abs(this.playerSteer) > 0.25 && Math.abs(this.playerSpeed) > 16 ? 0.72 : 1.0;

    const nextFwd = THREE.MathUtils.damp(curFwd, this.playerSpeed, 26.0, dt);
    const nextLat = THREE.MathUtils.damp(curLat, 0, lateralGrip * slideFactor, dt);

    this.playerVel.x = _fwd.x * nextFwd + _right.x * nextLat;
    this.playerVel.z = _fwd.z * nextFwd + _right.z * nextLat;

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    if (horizSpeed > 6) {
      const sideSlip = this.playerVel.x * _right.x + this.playerVel.z * _right.z;
      this.slipAngle = THREE.MathUtils.clamp(sideSlip / horizSpeed, -1, 1);
    } else {
      this.slipAngle = 0;
    }

    // --- Sub-stepped movement & collision resolution (capped at 10 for steady 60 FPS on mobile) ---
    const prevX = this.playerPos.x;
    const prevZ = this.playerPos.z;
    const totalDisp = Math.hypot(this.playerVel.x * dt, this.playerVel.z * dt);
    const subSteps = Math.max(1, Math.min(10, Math.ceil(totalDisp / 1.1)));
    const subDt = dt / subSteps;

    for (let s = 0; s < subSteps; s++) {
      this.playerPos.x += this.playerVel.x * subDt;
      this.playerPos.z += this.playerVel.z * subDt;
      this.resolveSolidCollisions();
    }

    const stepDist = Math.hypot(this.playerPos.x - prevX, this.playerPos.z - prevZ);
    if (this.mode === 'race') {
      this.playerDistanceM += stepDist;
    }

    // Re-sample track post-collision for accurate wrong-way, ground height, & lap checks
    const trk = this.world.sampleTrack(this.playerPos.x, this.playerPos.z, this.playerTrackT);
    const alignDot = _fwd.x * trk.tangent.x + _fwd.z * trk.tangent.z;
    this.wrongWay = this.mode === 'race' && horizSpeed > 8 && alignDot < -0.35;

    // Ground height & dune crest air-time physics (reuse trk.height directly)
    const groundY = trk.height;
    if (this.playerGrounded) {
      const drop = this.playerPos.y - groundY;
      if (drop > 0.35 && horizSpeed > 18) {
        this.playerGrounded = false;
        this.playerVerticalVel = Math.max(-2, (groundY - this.playerPos.y) / Math.max(dt, 0.016)) * 0.2;
      } else {
        this.playerPos.y = groundY;
        this.playerVerticalVel = 0;
      }
    } else {
      this.playerVerticalVel -= 22 * dt;
      this.playerPos.y += this.playerVerticalVel * dt;
      if (this.playerPos.y <= groundY) {
        this.playerPos.y = groundY;
        if (Math.abs(this.playerVerticalVel) > 6) {
          this.triggerImpact(0.32);
          this.playerPitch = -0.065 / suspensionStability;
        }
        this.playerVerticalVel = 0;
        this.playerGrounded = true;
      }
    }

    // Drift multiplier: only active when on-track, grounded, >120 KM/H, AND actively steering/sliding
    const speedKmhNow = horizSpeed * 3.6;
    const canDrift = this.mode === 'race' && this.playerGrounded && !this.offRoad && speedKmhNow > 120;
    const driftingNow = canDrift && (Math.abs(this.playerSteer) > 0.2 || Math.abs(this.slipAngle) > 0.12);

    if (driftingNow) {
      this.isDrifting = true;
      this.driftTime += dt;
      this.driftMult = Math.min(3.5, this.driftMult + dt * 0.65);
      this.driftBankScore += horizSpeed * (Math.abs(this.slipAngle) + Math.abs(this.playerSteer) * 0.2) * dt * 2.2;
      const targetDriftYaw = this.playerSteer * (this.world.stage.id === 'snowy_peaks' ? 0.38 : 0.32);
      this.driftVisualYaw = THREE.MathUtils.damp(this.driftVisualYaw, targetDriftYaw, 8.2, dt);

      this.driftCoinTimer += dt * this.driftMult;
      if (this.driftCoinTimer >= 1.5) {
        this.driftCoinTimer = 0;
        this.callbacks.onCoinsEarned(5, 'drift');
      }
    } else {
      this.driftVisualYaw = THREE.MathUtils.damp(this.driftVisualYaw, 0, 10, dt);
      if (this.isDrifting) {
        // Reset immediately with no payout if player slowed <= 120 KM/H or went off-track
        if (canDrift && this.driftTime > 0.45 && this.driftBankScore >= 12) {
          const bonus = Math.min(180, Math.round((this.driftBankScore * this.driftMult) / 14));
          if (bonus >= 5) {
            this.toastSeq++;
            this.driftBonusToast = { amount: bonus, key: this.toastSeq };
            this.callbacks.onCoinsEarned(bonus, 'drift');
          }
        }
        this.isDrifting = false;
        this.driftTime = 0;
        this.driftMult = 1.0;
        this.driftBankScore = 0;
        this.driftCoinTimer = 0;
      }
    }

    // Golden Coin Collection
    if (this.mode === 'race') {
      for (let i = 0; i < this.world.coins.length; i++) {
        const c = this.world.coins[i];
        if (c.collected) continue;
        const dx = this.playerPos.x - c.position.x;
        const dz = this.playerPos.z - c.position.z;
        if (dx * dx + dz * dz < 3.4 * 3.4) {
          c.collected = true;
          c.respawnTimer = 28;
          c.mesh.visible = false;
          this.audio.playCoin();
          this.spawnCoinFlash(c.position);
          this.callbacks.onCoinsEarned(25, 'coin');
          for (let p = 0; p < 3; p++) {
            this.spawnDust(c.position, (Math.random() - 0.5) * 4, 2 + Math.random() * 2, (Math.random() - 0.5) * 4, 0.7, 1.8);
          }
        }
      }
    }

    // Track lap / checkpoint progression
    this.playerLastTrackT = this.playerTrackT;
    this.playerTrackT = trk.t;

    if (this.playerTrackT > 0.22 && this.playerTrackT < 0.32) this.checkpointMask |= 1;
    if (this.playerTrackT > 0.48 && this.playerTrackT < 0.58) this.checkpointMask |= 2;
    if (this.playerTrackT > 0.73 && this.playerTrackT < 0.84) this.checkpointMask |= 4;

    let lapWon = false;
    let completedLapSec: number | null = null;
    if (this.playerLastTrackT > 0.85 && this.playerTrackT < 0.15 && this.checkpointMask === 7) {
      completedLapSec = this.lapTimeSec;
      if (this.bestLapSec === null || this.lapTimeSec < this.bestLapSec) {
        this.bestLapSec = this.lapTimeSec;
      }
      this.lapTimeSec = 0;
      this.playerLap++;
      this.checkpointMask = 0;
      const lapBonus = this.rank === 1 ? 250 : 120;
      this.audio.playCheckpoint();
      this.callbacks.onCoinsEarned(lapBonus, 'lap');
      const activeT = getActiveTranslations();
      this.showBanner(
        this.rank === 1
          ? activeT.banners.lapFirst(this.playerLap, lapBonus)
          : activeT.banners.lapBonus(this.playerLap, lapBonus),
        2.6
      );
      if (this.rank === 1) lapWon = true;
    }

    this.playerTotalProgress =
      (this.playerLap - 1) + (this.playerTrackT > 0.9 && this.checkpointMask === 0 ? this.playerTrackT - 1 : this.playerTrackT);

    // Visual body tilt/roll on turning + squat/dive + wheels + nitro flames
    this.playerWheelSpin -= this.playerSpeed * dt * 1.9;
    const targetRoll =
      THREE.MathUtils.clamp(-this.playerSteer * 0.105 * speedRatio - this.slipAngle * 0.1, -0.17, 0.17) /
      suspensionStability;
    const targetPitch = (accelIn > 0 || this.boostActive ? (this.boostActive ? 0.068 : 0.048) : brakeIn > 0 ? -0.062 : 0) / suspensionStability;
    this.playerRoll = THREE.MathUtils.damp(this.playerRoll, targetRoll, 11, dt);
    this.playerPitch = THREE.MathUtils.damp(this.playerPitch, targetPitch, 9, dt);

    this.playerBuggy.setBoostFlames(this.boostActive, this.elapsed);

    this.updateBuggyTransform(
      this.playerBuggy,
      this.playerPos,
      this.playerYaw + this.driftVisualYaw,
      this.playerSteer,
      this.playerWheelSpin,
      this.playerRoll,
      this.playerPitch,
      brakeIn > 0,
      this.playerTrackT
    );

    // Rear tire plumes (sand / snow spray / ash)
    this.dustEmitTimer -= dt;
    if (this.playerGrounded && horizSpeed > 5 && this.dustEmitTimer <= 0) {
      this.dustEmitTimer = this.isDrifting ? 0.03 : 0.065;
      const intensity = this.isDrifting ? 1.6 : this.offRoad ? 1.3 : 0.85;
      for (const side of [-1.15, 1.15]) {
        _vecA.copy(this.playerPos).addScaledVector(_fwd, -1.45).addScaledVector(_right, side);
        _vecA.y += 0.35;
        this.spawnDust(
          _vecA,
          -this.playerVel.x * 0.18 + (Math.random() - 0.5) * 1.8,
          1.2 + Math.random() * 1.4,
          -this.playerVel.z * 0.18 + (Math.random() - 0.5) * 1.8,
          0.95 * intensity,
          3.4 * intensity
        );
      }
    }

    const speedKmh = Math.round(horizSpeed * 3.6);
    const didUpshift = this.updateGearAndRpm(speedKmh, dt);
    if (didUpshift && this.mode === 'race' && speedKmh > 25) {
      this.audio.playGearShift(true);
    }
    this.audio.updateTelemetry(
      speedKmh,
      this.currentGear,
      this.currentRpmRatio,
      accelIn > 0,
      this.boostActive,
      this.isDrifting ? Math.abs(this.slipAngle) * 1.8 : 0,
      this.mode === 'race'
    );
    if (this.mode === 'race' && (stepDist > 0.02 || lapWon || completedLapSec !== null)) {
      this.callbacks.onProgressTick(stepDist, this.driftMult, speedKmh, lapWon, completedLapSec);
    }
  }

  private updateRivals(dt: number): void {
    const safeLatRange = Math.max(2.5, this.world.halfWidth * 0.82);
    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      r.latTimer -= dt;
      if (r.latTimer <= 0) {
        r.latTimer = 2.5 + Math.random() * 3.5;
        r.targetLat = (Math.random() - 0.5) * (safeLatRange * 1.6);
      }
      r.latOffset = THREE.MathUtils.damp(r.latOffset, r.targetLat, 1.4, dt);

      const cycleMul = this.getRivalCycleMul();
      let targetSpd = r.baseSpeed * cycleMul;
      if (this.mode === 'race') {
        const diff = this.playerTotalProgress - r.totalProgress;
        if (diff > 0.1) targetSpd *= 1.09;
        else if (diff < -0.14) targetSpd *= 0.85;
      } else {
        targetSpd = r.baseSpeed * cycleMul * 0.45;
      }

      r.speed = THREE.MathUtils.damp(r.speed, targetSpd, 2.5, dt);
      const prevT = r.t;
      r.t = (r.t + (r.speed * dt) / this.world.trackLength) % 1;
      if (prevT > 0.8 && r.t < 0.2) {
        r.lap++;
      }
      r.totalProgress = (r.lap - 1) + r.t;

      this.world.getPointAtT(r.t, _vecA, _vecB);
      _vecC.crossVectors(_vecB, _up).normalize();
      _vecA.addScaledVector(_vecC, r.latOffset);
      _vecA.y = this.world.getGroundHeight(_vecA.x, _vecA.z, r.t);

      const desiredYaw = Math.atan2(-_vecB.x, -_vecB.z);
      let dYaw = desiredYaw - r.yaw;
      if (Number.isFinite(dYaw)) {
        dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));
      } else {
        dYaw = 0;
      }
      r.yaw += dYaw * Math.min(1, dt * 6);
      r.pos.copy(_vecA);
      r.wheelSpin -= r.speed * dt * 1.85;

      this.updateBuggyTransform(
        r.rig,
        r.pos,
        r.yaw,
        THREE.MathUtils.clamp(dYaw * 2.5, -0.7, 0.7),
        r.wheelSpin,
        -dYaw * 0.12,
        0.03,
        false,
        r.t
      );

      // Solid rival-to-player collision response
      if (this.mode === 'race') {
        const dx = this.playerPos.x - r.pos.x;
        const dz = this.playerPos.z - r.pos.z;
        const distSq = dx * dx + dz * dz;
        const minD = CAR_COLLISION_RADIUS * 2;
        if (distSq < minD * minD && distSq > 0.001) {
          const d = Math.sqrt(distSq);
          const nx = dx / d;
          const nz = dz / d;
          const push = (minD - d) * 0.72;
          this.playerPos.x += nx * push;
          this.playerPos.z += nz * push;
          this.playerVel.x += nx * 5.8;
          this.playerVel.z += nz * 5.8;
          this.playerSpeed *= 0.9;
          const latPush = -(nx * _vecC.x + nz * _vecC.z) * 2.0;
          r.latOffset = THREE.MathUtils.clamp(r.latOffset + latPush, -safeLatRange, safeLatRange);
          r.speed *= 0.86;
          this.triggerImpact(0.5);
        }
      }

      if (Math.random() < dt * 8) {
        _fwd.set(-Math.sin(r.yaw), 0, -Math.cos(r.yaw));
        _vecA.copy(r.pos).addScaledVector(_fwd, -1.6);
        _vecA.y += 0.35;
        this.spawnDust(_vecA, (Math.random() - 0.5) * 1.5, 1.1, (Math.random() - 0.5) * 1.5, 0.85, 2.9);
      }
    }

    let ahead = 0;
    for (let i = 0; i < this.rivals.length; i++) {
      if (this.rivals[i].totalProgress > this.playerTotalProgress) ahead++;
    }
    this.rank = ahead + 1;
  }

  private updateCamera(dt: number): void {
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const speedNorm = Math.min(1.55, horizSpeed / this.getMaxSpeedMs());
    const clampedNorm = Math.min(1, speedNorm);
    _fwd.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw));
    _right.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw));

    const portraitFactor = this.getPortraitFactor(this.raceCamera.aspect);
    const wideFactor = this.raceCamera.aspect > 1.85 ? THREE.MathUtils.clamp((this.raceCamera.aspect - 1.85) / 0.6, 0, 1) : 0;

    if (this.mode === 'title') {
      const sway = Math.sin(this.elapsed * 0.32) * 3.4;
      _vecA.copy(this.playerPos).addScaledVector(_fwd, -(7.8 + portraitFactor * 4.2)).addScaledVector(_right, sway + 1.8);
      _vecA.y = this.playerPos.y + 2.85 + portraitFactor * 1.6 + Math.sin(this.elapsed * 0.5) * 0.35;
      _vecB.copy(this.playerPos).addScaledVector(_fwd, 14);
      _vecB.y = this.playerPos.y + 1.55;
      this.camCurrentPos.lerp(_vecA, Math.min(1, dt * 3));
      this.camCurrentLook.lerp(_vecB, Math.min(1, dt * 4));
      this.raceCamera.fov = THREE.MathUtils.damp(this.raceCamera.fov, 56 + portraitFactor * 20, 4, dt);
      this.raceCamera.updateProjectionMatrix();
      this.raceCamera.position.copy(this.camCurrentPos);
      this.raceCamera.lookAt(this.camCurrentLook);
      return;
    }

    if (this.cameraMode === 'hood') {
      _vecA.copy(this.playerPos).addScaledVector(_fwd, -0.15);
      _vecA.y = this.playerPos.y + 1.72;
      _vecB.copy(this.playerPos).addScaledVector(_fwd, 18);
      _vecB.y = this.playerPos.y + 1.3;
      this.camCurrentPos.copy(_vecA);
      this.camCurrentLook.lerp(_vecB, Math.min(1, dt * 15));
    } else {
      const nitroPull = this.boostActive ? 1.05 : 0;
      const baseDist = this.cameraMode === 'far' ? 10.6 + nitroPull : 7.5 + clampedNorm * 1.45 + nitroPull;
      const dist = baseDist + portraitFactor * 4.6;
      const baseHeight = this.cameraMode === 'far' ? 4.4 : 3.05 + clampedNorm * 0.28;
      const height = baseHeight + portraitFactor * 1.9;
      _vecA.copy(this.playerPos).addScaledVector(_fwd, -dist).addScaledVector(_right, this.slipAngle * 1.55);
      const minCamY = this.world.getGroundHeight(_vecA.x, _vecA.z) + 1.65;
      _vecA.y = Math.max(minCamY, this.playerPos.y + height);

      // Look lower/nearer in portrait mode so the full buggy + road ahead + horizon stay framed cleanly
      _vecB.copy(this.playerPos).addScaledVector(_fwd, 10.5 - portraitFactor * 1.0);
      _vecB.y = this.playerPos.y + 1.35 - portraitFactor * 0.45;

      const dampK = this.cameraMode === 'far' ? 6.8 : 9.2;
      this.camCurrentPos.x = THREE.MathUtils.damp(this.camCurrentPos.x, _vecA.x, dampK, dt);
      this.camCurrentPos.y = THREE.MathUtils.damp(this.camCurrentPos.y, _vecA.y, dampK, dt);
      this.camCurrentPos.z = THREE.MathUtils.damp(this.camCurrentPos.z, _vecA.z, dampK, dt);

      this.camCurrentLook.x = THREE.MathUtils.damp(this.camCurrentLook.x, _vecB.x, 12.5, dt);
      this.camCurrentLook.y = THREE.MathUtils.damp(this.camCurrentLook.y, _vecB.y, 12.5, dt);
      this.camCurrentLook.z = THREE.MathUtils.damp(this.camCurrentLook.z, _vecB.z, 12.5, dt);
    }

    // Dramatic dynamic FOV widening with real speed + Nitro warp zoom + Portrait compensation
    const baseFov = 62 + portraitFactor * 22 + wideFactor * 4;
    const speedFovAdd = Math.pow(clampedNorm, 1.15) * 16;
    const nitroFovAdd = this.boostActive ? 12.5 : Math.max(0, speedNorm - 1) * 10;
    const targetFov = Math.min(108, baseFov + speedFovAdd + nitroFovAdd);
    this.raceCamera.fov = THREE.MathUtils.damp(this.raceCamera.fov, targetFov, this.boostActive ? 9 : 7, dt);
    this.raceCamera.updateProjectionMatrix();

    // Subtle impact shake + Nitro high-frequency engine rumble
    this.camShakeIntensity = THREE.MathUtils.damp(this.camShakeIntensity, 0, 8.5, dt);
    const nitroShake = this.boostActive ? 0.11 : clampedNorm > 0.88 ? 0.025 : 0;
    const totalShake = this.camShakeIntensity + nitroShake;
    if (totalShake > 0.005) {
      const sx = (Math.random() - 0.5) * totalShake * 0.9;
      const sy = (Math.random() - 0.5) * totalShake * 0.65;
      this.raceCamera.position.set(this.camCurrentPos.x + sx, this.camCurrentPos.y + sy, this.camCurrentPos.z);
    } else {
      this.raceCamera.position.copy(this.camCurrentPos);
    }
    this.raceCamera.lookAt(this.camCurrentLook);

    this.camRoll = THREE.MathUtils.damp(this.camRoll, -this.playerSteer * 0.042 * clampedNorm, 7, dt);
    this.raceCamera.rotation.z += this.camRoll;

    // Move shadow camera centered on player
    this.sunLight.position.set(this.playerPos.x - 36, this.playerPos.y + 42, this.playerPos.z - 55);
    this.sunLight.target.position.copy(this.playerPos);
    this.sunLight.target.updateMatrixWorld();
  }

  private drawMinimap(): void {
    const canvas = this.minimapCanvas;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 0.25;
    const stage = this.world.stage;

    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, cx - 1, 0, Math.PI * 2);
    ctx.clip();

    const bg = ctx.createRadialGradient(cx, cy, 4, cx, cy, cx);
    bg.addColorStop(0, stage.minimapBg[0]);
    bg.addColorStop(0.65, stage.minimapBg[1]);
    bg.addColorStop(1, stage.minimapBg[2]);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.playerYaw);

    const pts = this.world.minimapPoints;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const px = (pts[i].x - this.playerPos.x) * scale;
      const py = (pts[i].z - this.playerPos.z) * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = stage.minimapBorder;
    ctx.lineWidth = 10;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.strokeStyle = stage.minimapTrack;
    ctx.lineWidth = 6;
    ctx.stroke();

    for (let ci = 0; ci < this.world.checkpoints.length; ci++) {
      const cp = this.world.checkpoints[ci].pos;
      ctx.fillStyle = ci === 0 ? stage.minimapAccent : 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc((cp.x - this.playerPos.x) * scale, (cp.z - this.playerPos.z) * scale, ci === 0 ? 4.2 : 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    let leaderIdx = -1;
    let bestProg = this.playerTotalProgress;
    for (let i = 0; i < this.rivals.length; i++) {
      if (this.rivals[i].totalProgress > bestProg) {
        bestProg = this.rivals[i].totalProgress;
        leaderIdx = i;
      }
    }

    for (let i = 0; i < this.rivals.length; i++) {
      const r = this.rivals[i];
      ctx.fillStyle = i === leaderIdx ? '#fbbf24' : '#1f2937';
      ctx.strokeStyle = i === leaderIdx ? '#7c2d12' : '#fef3c7';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc((r.pos.x - this.playerPos.x) * scale, (r.pos.z - this.playerPos.z) * scale, i === leaderIdx ? 4.2 : 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#f97316';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  private emitHud(): void {
    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    const speedKmh = Math.round(horizSpeed * 3.6);
    const maxSpeedKmh = Math.round(this.getMaxSpeedMs() * 3.6);

    this.callbacks.onHudUpdate({
      stageId: this.currentStageId,
      stageName: this.world.stage.nameEn,
      speedKmh,
      maxSpeedKmh,
      rpmRatio: this.currentRpmRatio,
      gear: this.currentGear,
      rank: this.rank,
      totalRacers: this.rivals.length + 1,
      lap: this.playerLap,
      lapTimeSec: this.lapTimeSec,
      bestLapSec: this.bestLapSec,
      totalDistanceM: Math.round(this.playerDistanceM),
      isDrifting: this.isDrifting,
      driftMult: this.driftMult,
      driftScoreBanked: Math.round(this.driftBankScore),
      boostCharge: this.boostCharge,
      boostActive: this.boostActive,
      offRoad: this.offRoad,
      wrongWay: this.wrongWay,
      cameraMode: this.cameraMode,
      muted: this.audio.muted,
      bannerMessage: this.bannerTimer > 0 ? this.bannerMessage : null,
      bannerKey: this.bannerKey,
      driftBonusToast: this.driftBonusToast,
    });
  }

  private scheduleNext(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            this.frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            this.frameId = window.setTimeout(() => this.loop(), 80);
          }
        };
        this.frameId = window.setTimeout(poll, 5);
      } else {
        this.frameId = window.setTimeout(() => this.loop(), 90);
      }
    } else {
      this.frameId = requestAnimationFrame(() => this.loop());
    }
  }

  private loop(): void {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    }

    if (this.mode === 'title') {
      this.audio.updateTelemetry(0, 1, 0.08, false, false, 0, false);
    } else if (this.mode === 'garage') {
      this.audio.updateTelemetry(0, 1, 0.08, false, false, 0, false);
      this.orbitControls.update();
      this.garage.update(dt, this.isGarageDragging);
      this.renderer.render(this.garage.scene, this.garage.camera);
    } else {
      if (this.mode === 'race') {
        this.lapTimeSec += dt;
        this.updatePlayerPhysics(dt);
      } else {
        this.audio.updateTelemetry(0, 1, 0.08, false, false, 0, false);
      }
      this.updateRivals(dt);
      this.world.updateWorld(dt, this.elapsed, this.playerPos);
      this.updateParticles(dt);
      this.updateCamera(dt);
      this.renderer.render(this.raceScene, this.raceCamera);

      this.hudTimer += dt;
      if (this.hudTimer >= 0.066) {
        this.hudTimer = 0;
        if (this.mode === 'race') this.drawMinimap();
        this.emitHud();
      }
    }

    this.scheduleNext();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResizeBound);
    window.visualViewport?.removeEventListener('resize', this.onResizeBound);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
    document.removeEventListener('visibilitychange', this.onVisibilityBound);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);

    for (let i = 0; i < this.dustSprites.length; i++) {
      this.dustSprites[i].material.dispose();
    }
    for (let i = 0; i < this.coinFlashSprites.length; i++) {
      this.coinFlashSprites[i].material.dispose();
    }
    this.orbitControls.dispose();
    this.audio.dispose();
    this.playerBuggy.dispose();
    this.rivals.forEach((r) => r.rig.dispose());
    this.world.dispose();
    this.garage.dispose();
    this.textures.dispose();
    this.envTexture.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
