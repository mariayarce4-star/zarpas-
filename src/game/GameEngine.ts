import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import { getPlatformHillOffset, UNIVERSES } from './levels';
import {
  CartRig,
  CatRig,
  createCatCharacter,
  createContactShadow,
  createFireballMesh,
  createMeteorMesh,
  createPortalMesh,
  createPropMesh,
  createStarCart,
  createStarMesh,
  resetSharedModelCaches,
} from './models';
import { createGameTextures, GameTextureSet } from './textures';
import {
  CameraMode,
  DifficultyMode,
  GameHudState,
  GamePhase,
  GameSettings,
  PlatformDef,
  UniverseConfig,
  UniverseId,
} from './types';

interface RuntimePlatform {
  def: PlatformDef;
  mesh: THREE.Mesh;
  curX: number;
  curY: number;
  curZ: number;
}

interface RuntimeCrate {
  id: string;
  kind: 'wood' | 'bounce' | 'cartUnlock' | 'starChest';
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  broken: boolean;
  bounceAnim: number;
}

interface RuntimeStar {
  id: string;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  value: number;
  collected: boolean;
  phase: number;
}

interface RuntimeHazard {
  id: string;
  kind: 'fireball' | 'meteor' | 'rollingBoulder';
  mesh: THREE.Group;
  shadow: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  patrolAxis: 'x' | 'z' | 'fall';
  patrolAmp: number;
  patrolSpeed: number;
  phase: number;
  deflected: boolean;
  defeated: boolean;
  vx: number;
  vy: number;
  vz: number;
  respawnTimer: number;
}

interface StarWave {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vz: number;
  life: number;
  active: boolean;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

export interface VirtualInputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  analogX: number;
  analogY: number;
  jumpPressed: boolean;
  actionPressed: boolean;
}

const _camTargetPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _camLookCurrent = new THREE.Vector3();
const _tmpVec = new THREE.Vector3();
const _islandDummy = new THREE.Object3D();

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (hud: GameHudState) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: GameTextureSet;
  private isSoftwareGl: boolean;

  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private levelGroup = new THREE.Group();
  private particleGroup = new THREE.Group();
  private skyMesh: THREE.Mesh;
  private lavaOrSeaPlane: THREE.Mesh;

  private kato: CatRig;
  private luna: CatRig;
  private cart: CartRig;
  private chaserMeteor: THREE.Group;
  private portalMesh: THREE.Group;

  private platforms: RuntimePlatform[] = [];
  private crates: RuntimeCrate[] = [];
  private stars: RuntimeStar[] = [];
  private hazards: RuntimeHazard[] = [];
  private starWaves: StarWave[] = [];
  private particles: BurstParticle[] = [];
  private particlePool: THREE.Mesh[] = [];

  private universe: UniverseConfig = UNIVERSES[0];
  private universeIndex: UniverseId = 0;
  private phase: GamePhase = 'title';

  // Player physics
  private px = 0;
  private py = 1.25;
  private pz = 4;
  private vx = 0;
  private vy = 0;
  private vz = 0;
  private facingYaw = Math.PI; // Facing -Z
  private grounded = true;
  private coyoteTimer = 0;
  private jumpsUsed = 0;
  private squashX = 1;
  private squashY = 1;
  private spinTimer = 0;
  private shieldActiveTimer = 0;
  private shieldCharge = 100;
  private invulnTimer = 0;
  private shakeTimer = 0;
  private walkCycle = 0;

  // Companion Luna state
  private lx = 1.4;
  private ly = 1.25;
  private lz = 4.6;
  private lvy = 0;

  // Cart & Chaser state
  private cartUnlocked = false;
  private inCart = false;
  private chaserZ = 18;

  // Stats & Settings
  private difficulty: DifficultyMode = 'medio';
  private hazardSpeedMul = 1.0;
  private shieldRegenRate = 26;
  private coyoteMax = 0.12;
  private cartCruiseRatio = 0.82;
  private fovOffset = 0;
  private particleScaleCount = 1;
  private starsCollected = 0;
  private totalStarsCollected = 0;
  private lives = 5;
  private maxLives = 5;
  private deflectedCount = 0;
  private starCombo = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;

  // Camera
  private currentCameraMode: CameraMode = 'forward';
  private currentCameraLabel = 'Vista Clásica · Hacia el fondo';
  private manualCameraOverride: CameraMode | null = null;

  // Input
  private keys = new Set<string>();
  private virtualInput: VirtualInputState = {
    left: false,
    right: false,
    up: false,
    down: false,
    analogX: 0,
    analogY: 0,
    jumpPressed: false,
    actionPressed: false,
  };
  private jumpQueued = false;
  private actionQueued = false;
  private resizeObserver: ResizeObserver | null = null;

  private frameId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private disposed = false;
  private hudThrottle = 0;
  private lastHudSignature = '';

  constructor(container: HTMLElement, onHudUpdate: (hud: GameHudState) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    // 1. Detect software WebGL
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // 2. Renderer (capped pixel ratio + fast PCFShadowMap for smooth 60 FPS across devices)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    container.appendChild(this.renderer.domElement);

    // 3. Scene & Camera
    this.scene = new THREE.Scene();
    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.2, 650);

    // Studio RoomEnvironment PMREM on hardware GPUs (skip on software WebGL for speed)
    if (!this.isSoftwareGl) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }

    // 4. Three-point lighting
    this.hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x4d7c0f, 1.0);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff3d1, 2.2);
    this.keyLight.position.set(16, 28, 16);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(512, 512);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 80;
    const d = 22;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0xbae6fd, 0.75);
    this.rimLight.position.set(-14, 12, -18);
    this.scene.add(this.rimLight);

    // 5. Textures & Backdrop
    this.textures = createGameTextures(Math.min(4, this.renderer.capabilities.getMaxAnisotropy()));

    const skyGeo = new THREE.SphereGeometry(480, 18, 12);
    const skyMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      side: THREE.BackSide,
      fog: false,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyMesh);

    const seaGeo = new THREE.PlaneGeometry(900, 900);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = new THREE.MeshLambertMaterial({
      color: 0x0284c7,
    });
    this.lavaOrSeaPlane = new THREE.Mesh(seaGeo, seaMat);
    this.lavaOrSeaPlane.position.y = -7.5;
    this.lavaOrSeaPlane.receiveShadow = false;
    this.scene.add(this.lavaOrSeaPlane);

    this.scene.add(this.levelGroup);
    this.scene.add(this.particleGroup);

    // 6. Characters, Cart, Chaser Meteor & Portal
    this.kato = createCatCharacter('kato', this.textures);
    this.luna = createCatCharacter('luna', this.textures);
    this.cart = createStarCart(this.textures);
    this.cart.root.visible = false;

    this.chaserMeteor = createMeteorMesh(3.4, this.textures);
    this.chaserMeteor.visible = false;

    this.portalMesh = createPortalMesh();

    this.scene.add(this.kato.root);
    this.scene.add(this.luna.root);
    this.scene.add(this.cart.root);
    this.scene.add(this.chaserMeteor);
    this.scene.add(this.portalMesh);

    // Pre-allocate particle pool (no GC during gameplay)
    const partGeo = new THREE.OctahedronGeometry(0.18, 0);
    for (let i = 0; i < 64; i++) {
      const m = new THREE.Mesh(
        partGeo,
        new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 1 })
      );
      m.visible = false;
      this.particleGroup.add(m);
      this.particlePool.push(m);
    }

    // Pre-allocate Star-Energy Wave pool for deflecting incoming meteorites ahead
    const waveGeo = new THREE.TorusGeometry(1.35, 0.16, 10, 24);
    for (let i = 0; i < 6; i++) {
      const wMesh = new THREE.Mesh(
        waveGeo,
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
      );
      wMesh.visible = false;
      this.particleGroup.add(wMesh);
      this.starWaves.push({
        mesh: wMesh,
        x: 0,
        y: 0,
        z: 0,
        vz: -34,
        life: 0,
        active: false,
      });
    }

    // Load Universe 0
    this.loadUniverse(0, false);

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTime = performance.now();
    this.tick();
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }
    if (!this.keys.has(code)) {
      if (code === 'Space') this.jumpQueued = true;
      if (code === 'KeyE' || code === 'KeyX' || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyJ') {
        this.actionQueued = true;
      }
      if (code === 'Escape' || code === 'KeyP') {
        if (this.phase === 'playing') this.setPhase('paused');
        else if (this.phase === 'paused') this.setPhase('playing');
      }
    }
    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  public setVirtualInput(partial: Partial<VirtualInputState>) {
    if (partial.jumpPressed && !this.virtualInput.jumpPressed) {
      this.jumpQueued = true;
    }
    if (partial.actionPressed && !this.virtualInput.actionPressed) {
      this.actionQueued = true;
    }
    Object.assign(this.virtualInput, partial);
  }

  public setCameraOverride(mode: CameraMode | null) {
    this.manualCameraOverride = mode;
    this.emitHud();
  }

  public setMuted(muted: boolean) {
    soundEngine.setMuted(muted);
    this.emitHud();
  }

  public applySettings(settings: GameSettings) {
    const prevDiff = this.difficulty;
    this.difficulty = settings.difficulty;

    if (settings.difficulty === 'facil') {
      this.maxLives = 7;
      this.hazardSpeedMul = 0.72;
      this.shieldRegenRate = 42;
      this.coyoteMax = 0.18;
      this.cartCruiseRatio = 0.74;
    } else if (settings.difficulty === 'dificil') {
      this.maxLives = 3;
      this.hazardSpeedMul = 1.34;
      this.shieldRegenRate = 17;
      this.coyoteMax = 0.09;
      this.cartCruiseRatio = 0.92;
    } else {
      this.maxLives = 5;
      this.hazardSpeedMul = 1.0;
      this.shieldRegenRate = 26;
      this.coyoteMax = 0.12;
      this.cartCruiseRatio = 0.82;
    }

    if (this.phase === 'title' || prevDiff !== settings.difficulty) {
      this.lives = Math.min(this.lives, this.maxLives);
      if (this.phase === 'title') this.lives = this.maxLives;
    }

    soundEngine.configure({
      masterVolume: settings.masterVolume,
      sfxEnabled: settings.sfxEnabled,
      musicEnabled: settings.musicEnabled,
    });

    // Graphics & Camera settings (capped DPR for consistently smooth frame times)
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio : 1;
    if (this.isSoftwareGl || settings.graphicsQuality === 'baja') {
      this.renderer.setPixelRatio(1);
      this.particleScaleCount = 0.5;
    } else if (settings.graphicsQuality === 'media') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.15));
      this.particleScaleCount = 0.75;
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.particleScaleCount = 1.0;
    }

    const allowShadows = !this.isSoftwareGl && settings.shadowsEnabled && settings.graphicsQuality !== 'baja';
    this.renderer.shadowMap.enabled = allowShadows;
    this.keyLight.castShadow = allowShadows;
    this.renderer.toneMappingExposure = settings.brightness;
    this.fovOffset = settings.fovOffset;

    this.emitHud();
  }

  public startNewGame() {
    soundEngine.unlock();
    soundEngine.playStartFanfare();
    this.lives = this.maxLives;
    this.totalStarsCollected = 0;
    this.deflectedCount = 0;
    this.loadUniverse(0, true);
  }

  public selectUniverse(id: UniverseId, startPlaying = true) {
    soundEngine.unlock();
    if (startPlaying) {
      soundEngine.playStartFanfare();
    } else {
      soundEngine.playBoing(false);
    }
    this.lives = this.maxLives;
    this.loadUniverse(id, startPlaying);
  }

  public nextUniverse() {
    soundEngine.unlock();
    if (this.universeIndex < 2) {
      this.loadUniverse((this.universeIndex + 1) as UniverseId, true);
    } else {
      this.setPhase('victory');
    }
  }

  public restartUniverse() {
    soundEngine.unlock();
    this.lives = this.maxLives;
    this.loadUniverse(this.universeIndex, true);
  }

  public setPhase(phase: GamePhase) {
    this.phase = phase;
    this.emitHud();
  }

  private showBanner(text: string, duration = 2.6) {
    this.bannerText = text;
    this.bannerTimer = duration;
    this.emitHud();
  }

  private loadUniverse(id: UniverseId, startPlaying: boolean) {
    this.universeIndex = id;
    this.universe = UNIVERSES[id];
    this.manualCameraOverride = null;

    // Clear previous level meshes
    while (this.levelGroup.children.length > 0) {
      const child = this.levelGroup.children[0];
      this.levelGroup.remove(child);
    }
    this.platforms = [];
    this.crates = [];
    this.stars = [];
    this.hazards = [];

    // Update atmosphere & lighting (distant horizon fog so upcoming stretches stay clear!)
    this.scene.background = new THREE.Color(this.universe.fogColor);
    this.scene.fog = new THREE.Fog(this.universe.fogColor, 130, 360);
    (this.skyMesh.material as THREE.MeshBasicMaterial).color.set(this.universe.skyTop);
    this.keyLight.color.setHex(this.universe.keyLightColor);
    this.keyLight.intensity = this.universe.keyLightIntensity;
    this.hemiLight.color.setHex(this.universe.hemiSkyColor);
    this.hemiLight.groundColor.setHex(this.universe.hemiGroundColor);

    const seaMat = this.lavaOrSeaPlane.material as THREE.MeshLambertMaterial;
    if (this.universe.groundStyle === 'jungle') {
      seaMat.color.setHex(0x0284c7);
      seaMat.emissive.setHex(0x000000);
    } else if (this.universe.groundStyle === 'volcano') {
      seaMat.color.setHex(0x9a3412);
      seaMat.emissive.setHex(0xea580c);
      seaMat.emissiveIntensity = 0.55;
    } else {
      seaMat.color.setHex(0x0f172a);
      seaMat.emissive.setHex(0x1e1b4b);
      seaMat.emissiveIntensity = 0.4;
    }

    // Build platforms
    const groundMap =
      this.universe.groundStyle === 'jungle'
        ? this.textures.jungleGroundMap
        : this.universe.groundStyle === 'volcano'
        ? this.textures.volcanoGroundMap
        : this.textures.galaxyGroundMap;

    const groundMat = new THREE.MeshStandardMaterial({
      map: groundMap,
      roughness: 0.82,
      metalness: 0.04,
      envMapIntensity: 0.12,
    });
    const bridgeMat = new THREE.MeshStandardMaterial({
      map: this.textures.plankBridgeMap,
      roughness: 0.86,
      metalness: 0.04,
      envMapIntensity: 0.12,
    });
    const movingMat = new THREE.MeshStandardMaterial({
      color: this.universe.groundStyle === 'galaxy' ? 0x38bdf8 : 0xf59e0b,
      roughness: 0.35,
      metalness: 0.35,
      envMapIntensity: 0.35,
    });

    for (const p of this.universe.platforms) {
      const hasHills = (p.hillAmp ?? 0) !== 0;
      const zSegs = hasHills ? Math.max(12, Math.round(p.depth / 2.2)) : 1;
      const geo = new THREE.BoxGeometry(p.width, p.height, p.depth, 1, 1, zSegs);
      if (hasHills) {
        const pos = geo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const localZ = pos.getZ(i);
          const hillY = getPlatformHillOffset(p, p.z + localZ);
          pos.setY(i, pos.getY(i) + hillY);
        }
        geo.computeVertexNormals();
      }
      const mat = p.kind === 'bridge' ? bridgeMat : p.kind === 'moving' ? movingMat : groundMat;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(p.x, p.y, p.z);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      this.levelGroup.add(mesh);
      this.platforms.push({ def: p, mesh, curX: p.x, curY: p.y, curZ: p.z });
    }

    // Build crates (snapped flush onto sculpted hills)
    const crateGeo = new THREE.BoxGeometry(1.35, 1.35, 1.35);
    const woodCrateMat = new THREE.MeshStandardMaterial({ map: this.textures.woodCrateMap, roughness: 0.72, envMapIntensity: 0.15 });
    const bounceCrateMat = new THREE.MeshStandardMaterial({ map: this.textures.bounceCrateMap, roughness: 0.58, envMapIntensity: 0.15 });
    const cartCrateMat = new THREE.MeshStandardMaterial({
      map: this.textures.cartCrateMap,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.3,
      roughness: 0.35,
      metalness: 0.25,
    });

    for (const c of this.universe.crates) {
      const mat =
        c.kind === 'bounce'
          ? bounceCrateMat
          : c.kind === 'cartUnlock'
          ? cartCrateMat
          : woodCrateMat;
      const surfY = this.getStaticSurfaceYAt(c.x, c.z) ?? c.y;
      const cy = surfY + 0.68;
      const mesh = new THREE.Mesh(crateGeo, mat);
      mesh.position.set(c.x, cy, c.z);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      this.levelGroup.add(mesh);
      this.crates.push({
        id: c.id,
        kind: c.kind,
        mesh,
        x: c.x,
        y: cy,
        z: c.z,
        broken: false,
        bounceAnim: 0,
      });
    }

    // Build stars (following the rolling hills & valleys)
    for (let i = 0; i < this.universe.stars.length; i++) {
      const s = this.universe.stars[i];
      const sy = s.y + this.getStaticHillOffsetAt(s.x, s.z);
      const mesh = createStarMesh();
      mesh.position.set(s.x, sy, s.z);
      this.levelGroup.add(mesh);
      this.stars.push({
        id: s.id,
        mesh,
        x: s.x,
        y: sy,
        z: s.z,
        value: s.value,
        collected: false,
        phase: i * 0.5,
      });
    }

    // Build hazards (fireballs & meteors aligned to rolling hill height)
    for (const h of this.universe.hazards) {
      const hy = h.y + this.getStaticHillOffsetAt(h.x, h.z);
      const mesh = h.kind === 'fireball' ? createFireballMesh(h.radius) : createMeteorMesh(h.radius, this.textures);
      mesh.position.set(h.x, hy, h.z);
      this.levelGroup.add(mesh);
      const shadow = createContactShadow(this.textures, h.radius * 1.1);
      shadow.position.set(h.x, (this.getStaticSurfaceYAt(h.x, h.z) ?? 1.25) + 0.04, h.z);
      this.levelGroup.add(shadow);

      this.hazards.push({
        id: h.id,
        kind: h.kind,
        mesh,
        shadow,
        baseX: h.x,
        baseY: hy,
        baseZ: h.z,
        x: h.x,
        y: hy,
        z: h.z,
        radius: h.radius,
        patrolAxis: h.patrolAxis || 'x',
        patrolAmp: h.patrolAmp || 2.5,
        patrolSpeed: h.patrolSpeed || 2.0,
        phase: h.phase || 0,
        deflected: false,
        defeated: false,
        vx: 0,
        vy: 0,
        vz: 0,
        respawnTimer: 0,
      });
    }

    // Build environmental props
    for (const pr of this.universe.props) {
      const propMesh = createPropMesh(pr.kind, this.textures);
      const py = pr.kind === 'arch' ? (this.getStaticSurfaceYAt(pr.x, pr.z) ?? pr.y) : pr.y;
      propMesh.position.set(pr.x, py, pr.z);
      if (pr.scale) propMesh.scale.setScalar(pr.scale);
      if (pr.rotY) propMesh.rotation.y = pr.rotY;
      this.levelGroup.add(propMesh);
    }

    // Distant floating background islands rendered in 1 draw call via InstancedMesh
    const islandGeo = new THREE.CylinderGeometry(3.2, 1.4, 3.8, 7);
    const islandMat = new THREE.MeshLambertMaterial({ map: groundMap });
    const islandInst = new THREE.InstancedMesh(islandGeo, islandMat, 28);
    for (let i = 0; i < 28; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const distX = side * (18 + (i % 4) * 9);
      const distZ = -i * 15;
      _islandDummy.position.set(distX, -2.5 + (i % 3) * 1.8, distZ);
      _islandDummy.updateMatrix();
      islandInst.setMatrixAt(i, _islandDummy.matrix);
    }
    islandInst.instanceMatrix.needsUpdate = true;
    this.levelGroup.add(islandInst);

    // Position Finish Portal at end of universe
    const portalY = this.getStaticSurfaceYAt(0, -this.universe.lengthZ) ?? 1.25;
    this.portalMesh.position.set(0, portalY, -this.universe.lengthZ);

    // Reset player, Luna, Cart & Chaser cleanly atop the sculpted path
    const startSurfY = this.getStaticSurfaceYAt(0, 2) ?? 1.4;
    this.px = 0;
    this.py = startSurfY;
    this.pz = 2;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.facingYaw = Math.PI;
    this.grounded = true;
    this.jumpsUsed = 0;
    this.lx = 1.4;
    this.lz = 2.6;
    this.ly = this.getStaticSurfaceYAt(this.lx, this.lz) ?? startSurfY;
    this.lvy = 0;

    this.cartUnlocked = false;
    this.inCart = false;
    this.cart.root.visible = false;
    this.cart.root.rotation.set(0, 0, 0);
    this.cart.chassis.rotation.set(0, 0, 0);
    this.kato.root.visible = true;
    this.luna.root.visible = true;
    if (this.kato.root.parent !== this.scene) this.scene.add(this.kato.root);
    if (this.luna.root.parent !== this.scene) this.scene.add(this.luna.root);
    this.kato.root.scale.setScalar(1);
    this.luna.root.scale.setScalar(1);
    this.kato.root.rotation.set(0, 0, 0);
    this.luna.root.rotation.set(0, 0, 0);
    this.kato.bodyGroup.rotation.set(0, this.facingYaw, 0);
    this.luna.bodyGroup.rotation.set(0, this.facingYaw, 0);
    this.kato.bodyGroup.scale.set(1, 1, 1);
    this.luna.bodyGroup.scale.set(1, 1, 1);
    this.kato.leftLeg.rotation.set(0, 0, 0);
    this.kato.rightLeg.rotation.set(0, 0, 0);
    this.kato.leftArm.rotation.set(0, 0, 0);
    this.kato.rightArm.rotation.set(0, 0, 0);
    this.luna.leftLeg.rotation.set(0, 0, 0);
    this.luna.rightLeg.rotation.set(0, 0, 0);
    this.luna.leftArm.rotation.set(0, 0, 0);
    this.luna.rightArm.rotation.set(0, 0, 0);
    this.kato.shadowPlane.visible = true;
    this.luna.shadowPlane.visible = true;

    this.starsCollected = 0;
    this.starCombo = 0;
    this.shieldCharge = 100;
    this.shieldActiveTimer = 0;
    this.spinTimer = 0;
    this.invulnTimer = 0;

    if (this.universe.chaserStartZ !== null) {
      this.chaserZ = this.universe.chaserStartZ;
      this.chaserMeteor.visible = true;
      this.chaserMeteor.position.set(0, 4.2, this.chaserZ);
    } else {
      this.chaserMeteor.visible = false;
    }

    // Snap camera immediately on universe load
    this.updateCameraZone();
    _camLookCurrent.set(this.px, this.py + 1.5, this.pz - 3);
    this.camera.position.set(this.px, this.py + 4.5, this.pz + 10.5);
    this.camera.lookAt(_camLookCurrent);

    for (const w of this.starWaves) {
      w.active = false;
      w.mesh.visible = false;
    }

    this.phase = startPlaying ? 'playing' : 'title';
    if (startPlaying) {
      this.showBanner(`${this.universe.name} · ${this.universe.subtitle}`, 3.0);
    } else {
      this.bannerText = null;
    }
    this.emitHud();
  }

  private launchStarWave(isCart: boolean) {
    for (const w of this.starWaves) {
      if (w.active) continue;
      w.active = true;
      w.x = this.px;
      w.y = this.py + (isCart ? 1.2 : 1.0);
      w.z = this.pz - 1.2;
      w.vz = isCart ? -38 : -26;
      w.life = isCart ? 0.85 : 0.45;
      w.mesh.visible = true;
      w.mesh.position.set(w.x, w.y, w.z);
      w.mesh.scale.setScalar(isCart ? 1.1 : 0.8);
      (w.mesh.material as THREE.MeshBasicMaterial).color.setHex(isCart ? 0x38bdf8 : 0xfacc15);
      return;
    }
  }

  private spawnBurst(x: number, y: number, z: number, colorHex: number, count = 14) {
    const targetCount = Math.max(4, Math.round(count * this.particleScaleCount));
    let spawned = 0;
    for (const mesh of this.particlePool) {
      if (mesh.visible) continue;
      mesh.visible = true;
      mesh.position.set(x, y, z);
      (mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
      (mesh.material as THREE.MeshBasicMaterial).opacity = 1;
      mesh.scale.setScalar(1);
      const angle = (spawned / targetCount) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 3 + Math.random() * 6;
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * speed,
        vy: 3.5 + Math.random() * 5.5,
        vz: Math.sin(angle) * speed,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.25,
      });
      spawned++;
      if (spawned >= targetCount) break;
    }
  }

  private mountCart() {
    if (this.inCart) return;
    this.cartUnlocked = true;
    this.inCart = true;
    this.cart.root.visible = true;
    this.cart.root.position.set(this.px, this.py, this.pz);

    // Seat Kato & Luna properly on the twin cushions facing straight ahead (-Z)
    this.cart.katoSeatAnchor.add(this.kato.root);
    this.kato.root.position.set(0, -0.36, 0);
    this.kato.root.rotation.set(0, Math.PI, 0);
    this.kato.root.scale.setScalar(0.86);
    this.kato.bodyGroup.rotation.set(0, 0, 0);
    this.kato.bodyGroup.scale.set(1, 1, 1);
    this.kato.leftLeg.rotation.set(-1.15, 0, 0);
    this.kato.rightLeg.rotation.set(-1.15, 0, 0);
    this.kato.leftArm.rotation.set(-0.85, 0, 0);
    this.kato.rightArm.rotation.set(-0.85, 0, 0);
    this.kato.shadowPlane.visible = false;

    this.cart.lunaSeatAnchor.add(this.luna.root);
    this.luna.root.position.set(0, -0.36, 0);
    this.luna.root.rotation.set(0, Math.PI, 0);
    this.luna.root.scale.setScalar(0.82);
    this.luna.bodyGroup.rotation.set(0, 0, 0);
    this.luna.bodyGroup.scale.set(1, 1, 1);
    this.luna.leftLeg.rotation.set(-1.15, 0, 0);
    this.luna.rightLeg.rotation.set(-1.15, 0, 0);
    this.luna.leftArm.rotation.set(-0.7, 0, 0);
    this.luna.rightArm.rotation.set(-0.7, 0, 0);
    this.luna.shadowPlane.visible = false;

    soundEngine.playCartUnlock();
    this.spawnBurst(this.px, this.py + 1.2, this.pz, 0x38bdf8, 22);
    this.showBanner('¡Carrito Estelar Activado! Usa E / Shift para el Escudo Deflector', 3.4);
    this.emitHud();
  }

  private dismountCart() {
    if (!this.inCart) return;
    this.inCart = false;
    this.cart.root.visible = false;

    this.scene.add(this.kato.root);
    this.kato.root.scale.setScalar(1);
    this.kato.shadowPlane.visible = true;

    this.scene.add(this.luna.root);
    this.luna.root.scale.setScalar(1);
    this.luna.shadowPlane.visible = true;
  }

  private updateCameraZone() {
    if (this.manualCameraOverride) {
      this.currentCameraMode = this.manualCameraOverride;
      this.currentCameraLabel =
        this.manualCameraOverride === 'forward'
          ? 'Cámara Manual · Hacia el fondo'
          : this.manualCameraOverride === 'towardCamera'
          ? 'Cámara Manual · Hacia la cámara'
          : 'Cámara Manual · Lateral 2.5D';
      return;
    }

    // When driving the Cart, always keep the camera looking forward ahead of Kato & Luna
    if (this.inCart) {
      this.currentCameraMode = 'forward';
      this.currentCameraLabel = 'Carrito Estelar · Vista al Frente';
      return;
    }

    for (const z of this.universe.cameraZones) {
      if (this.pz <= z.startZ && this.pz >= z.endZ) {
        if (this.currentCameraMode !== z.mode) {
          this.currentCameraMode = z.mode;
          this.currentCameraLabel = z.label;
          this.showBanner(z.label, 2.0);
        } else {
          this.currentCameraLabel = z.label;
        }
        return;
      }
    }
  }

  private getStaticHillOffsetAt(x: number, z: number): number {
    for (const p of this.platforms) {
      const halfW = p.def.width * 0.5 + 0.35;
      const halfD = p.def.depth * 0.5 + 0.35;
      if (Math.abs(x - p.curX) <= halfW && Math.abs(z - p.curZ) <= halfD) {
        return getPlatformHillOffset(p.def, z);
      }
    }
    return 0;
  }

  private getStaticSurfaceYAt(x: number, z: number): number | null {
    let bestY: number | null = null;
    for (const p of this.platforms) {
      const halfW = p.def.width * 0.5 + 0.35;
      const halfD = p.def.depth * 0.5 + 0.35;
      if (Math.abs(x - p.curX) <= halfW && Math.abs(z - p.curZ) <= halfD) {
        const topY = p.curY + p.def.height * 0.5 + getPlatformHillOffset(p.def, z);
        if (bestY === null || topY > bestY) {
          bestY = topY;
        }
      }
    }
    return bestY;
  }

  private getGroundHeightAt(x: number, z: number, curY: number): number | null {
    let bestY: number | null = null;
    for (const p of this.platforms) {
      const halfW = p.def.width * 0.5 + 0.35;
      const halfD = p.def.depth * 0.5 + 0.35;
      if (Math.abs(x - p.curX) <= halfW && Math.abs(z - p.curZ) <= halfD) {
        const topY = p.curY + p.def.height * 0.5 + getPlatformHillOffset(p.def, z);
        if (topY <= curY + 1.25) {
          if (bestY === null || topY > bestY) {
            bestY = topY;
          }
        }
      }
    }
    return bestY;
  }

  private triggerHurt() {
    if (this.invulnTimer > 0) return;
    soundEngine.playHit();
    this.lives -= 1;
    this.invulnTimer = 1.6;
    this.shakeTimer = 0.35;
    this.vy = 8.5;
    this.spawnBurst(this.px, this.py + 1.0, this.pz, 0xef4444, 16);

    if (this.lives <= 0) {
      this.lives = 0;
      this.setPhase('gameOver');
    } else {
      this.showBanner('¡Cuidado con los meteoros! Usa E / Shift para defenderte', 2.0);
      this.emitHud();
    }
  }

  private respawnAtSafePlatform() {
    this.lives -= 1;
    soundEngine.playHit();
    if (this.lives <= 0) {
      this.lives = 0;
      this.setPhase('gameOver');
      return;
    }
    // Find nearest platform behind or at player Z
    let safe = this.platforms[0];
    let bestDist = Infinity;
    for (const p of this.platforms) {
      const d = Math.abs(p.curZ - this.pz);
      if (p.curZ >= this.pz - 6 && d < bestDist) {
        bestDist = d;
        safe = p;
      }
    }
    this.px = safe.curX;
    this.pz = Math.min(safe.curZ + safe.def.depth * 0.25, safe.curZ + 4);
    this.py = safe.curY + safe.def.height * 0.5 + getPlatformHillOffset(safe.def, this.pz) + 1.5;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.invulnTimer = 1.5;
    this.emitHud();
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.elapsed += dt;

    this.updateScene(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 4);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 16);
      }
    };
    this.frameId = window.setTimeout(poll, 4);
  }

  private updateScene(dt: number) {
    // Animate portal & nearby visible stars
    this.portalMesh.children[0].rotation.z += dt * 1.4;
    this.portalMesh.children[1].rotation.z -= dt * 2.2;

    const isPlaying = this.phase === 'playing';
    for (const s of this.stars) {
      if (!s.collected && (!isPlaying || Math.abs(s.z - this.pz) < 95)) {
        s.mesh.rotation.y += dt * 2.6;
        s.mesh.position.y = s.y + Math.sin(this.elapsed * 3.2 + s.phase) * 0.22;
      }
    }

    // Update moving platforms
    for (const p of this.platforms) {
      if (p.def.kind === 'moving') {
        const offset = Math.sin(this.elapsed * (p.def.moveSpeed || 1.5) + (p.def.movePhase || 0)) * (p.def.moveAmp || 1.2);
        if (p.def.moveAxis === 'x') p.curX = p.def.x + offset;
        else p.curY = p.def.y + offset;
        p.mesh.position.set(p.curX, p.curY, p.curZ);
      }
    }

    if (this.phase === 'title') {
      // Orbit showcase cleanly framed above the sculpted path around Kato, Luna & Cart
      const titleSurfY = this.getStaticSurfaceYAt(0, 1.5) ?? 1.4;
      const camAng = Math.sin(this.elapsed * 0.45) * 0.45;
      this.camera.position.set(Math.sin(camAng) * 7.5, titleSurfY + 3.1, 9.8);
      this.camera.lookAt(0.15, titleSurfY + 1.15, 0.4);
      this.animateCatsIdle(dt);
      return;
    }

    if (this.phase !== 'playing') {
      return;
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
        this.emitHud();
      }
    }

    // 1. Update camera zone & movement input mapped cleanly to active perspective
    this.updateCameraZone();
    const rawLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.virtualInput.left;
    const rawRight = this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.virtualInput.right;
    const rawUp = this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.virtualInput.up;
    const rawDown = this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.virtualInput.down;

    let inputX = 0;
    let inputY = 0;
    if (rawLeft) inputX -= 1;
    if (rawRight) inputX += 1;
    if (rawUp) inputY -= 1;
    if (rawDown) inputY += 1;

    if (Math.abs(this.virtualInput.analogX) > 0.08 || Math.abs(this.virtualInput.analogY) > 0.08) {
      inputX = THREE.MathUtils.clamp(inputX + this.virtualInput.analogX, -1, 1);
      inputY = THREE.MathUtils.clamp(inputY + this.virtualInput.analogY, -1, 1);
    }

    let moveX = 0;
    let moveZ = 0;

    if (this.currentCameraMode === 'lateral') {
      // On lateral 2.5D view: Right/Up advances along -Z, Left/Down moves back +Z
      moveZ = -inputX + inputY * 0.65;
    } else if (this.currentCameraMode === 'towardCamera') {
      // Camera looks back (+Z) while player advances toward camera (-Z):
      moveX = -inputX;
      moveZ = inputY;
    } else {
      // Classic Forward view:
      moveX = inputX;
      moveZ = inputY;
    }

    // In Cart mode, give a thrilling forward turbo cruise while still letting player accelerate/brake!
    const topSpeed = this.inCart ? 14.5 : 10.5;
    if (this.inCart && inputY <= 0.15 && Math.abs(moveZ) < 0.15) {
      moveZ = -this.cartCruiseRatio;
    }

    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    const accel = this.grounded ? 16 : 9;
    this.vx = THREE.MathUtils.damp(this.vx, moveX * topSpeed, accel, dt);
    this.vz = THREE.MathUtils.damp(this.vz, moveZ * topSpeed, accel, dt);

    // 2. Jump & Double Jump
    if (this.grounded) {
      this.coyoteTimer = this.coyoteMax;
      this.jumpsUsed = 0;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpQueued) {
      this.jumpQueued = false;
      if (this.coyoteTimer > 0) {
        this.vy = this.inCart ? 13.5 : 12.6;
        this.grounded = false;
        this.coyoteTimer = 0;
        this.jumpsUsed = 1;
        this.squashX = 0.8;
        this.squashY = 1.26;
        soundEngine.playJump(false);
      } else if (!this.inCart && this.jumpsUsed < 2) {
        this.vy = 11.4;
        this.jumpsUsed = 2;
        this.squashX = 0.82;
        this.squashY = 1.22;
        this.spinTimer = Math.max(this.spinTimer, 0.25);
        soundEngine.playJump(true);
      }
    }

    // 3. Spin Attack (on foot) OR Star-Deflector Shield Blast (in Cart)
    this.shieldCharge = Math.min(100, this.shieldCharge + dt * this.shieldRegenRate);
    if (this.actionQueued) {
      this.actionQueued = false;
      if (this.inCart) {
        if (this.shieldCharge >= 15) {
          this.shieldCharge -= 15;
          this.shieldActiveTimer = 0.95;
          this.launchStarWave(true);
          soundEngine.playSpin();
        }
      } else if (this.spinTimer <= 0.08) {
        this.spinTimer = 0.55;
        this.launchStarWave(false);
        soundEngine.playSpin();
      }
    }

    if (this.spinTimer > 0) this.spinTimer = Math.max(0, this.spinTimer - dt);
    if (this.shieldActiveTimer > 0) this.shieldActiveTimer = Math.max(0, this.shieldActiveTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    // 4. Integrate player motion & platform collisions
    this.vy -= 30 * dt;
    this.px += this.vx * dt;
    this.pz += this.vz * dt;
    this.px = THREE.MathUtils.clamp(this.px, -4.4, 4.4);
    this.pz = Math.min(this.pz, 6);

    const prevGrounded = this.grounded;
    this.py += this.vy * dt;

    const floorY = this.getGroundHeightAt(this.px, this.pz, this.py);
    if (floorY !== null && this.vy <= 0 && (this.py <= floorY || (prevGrounded && this.py - floorY <= 0.52))) {
      const wasAirborneDrop = !prevGrounded && this.py <= floorY;
      const impactVel = Math.abs(this.vy);
      this.py = floorY;
      this.vy = 0;
      this.grounded = true;
      if (wasAirborneDrop) {
        this.squashX = 1.24;
        this.squashY = 0.76;
        if (impactVel > 4.5) soundEngine.playLand();
      }
    } else {
      this.grounded = false;
    }

    // Fall into abyss check
    if (this.py < -5.8) {
      this.respawnAtSafePlatform();
    }

    // 5. Squash & Stretch recovery + facing yaw
    this.squashX = THREE.MathUtils.damp(this.squashX, 1, 14, dt);
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 14, dt);

    const horizSpeed = Math.hypot(this.vx, this.vz);
    if (horizSpeed > 0.5) {
      const targetYaw = Math.atan2(this.vx, this.vz);
      let diff = targetYaw - this.facingYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.facingYaw += diff * Math.min(1, dt * 12);
    }

    // 6. Auto-mount Cart when reaching Cart Unlock Z (if crate wasn't already smashed)
    if (this.universe.cartUnlockZ !== null && !this.cartUnlocked && this.pz <= this.universe.cartUnlockZ) {
      this.mountCart();
    }

    // 7. Update Crates collisions
    for (const c of this.crates) {
      if (c.broken) continue;
      if (c.bounceAnim > 0) {
        c.bounceAnim = Math.max(0, c.bounceAnim - dt);
        c.mesh.scale.y = 1 + Math.sin(c.bounceAnim * 22) * 0.22;
      }
      const dx = this.px - c.x;
      const dy = this.py - (c.y - 0.68);
      const dz = this.pz - c.z;
      const distXZ = Math.hypot(dx, dz);

      const spinHit = this.spinTimer > 0 && distXZ < 1.95 && Math.abs(dy) < 1.6;
      const stompHit = this.vy < -1 && distXZ < 1.3 && this.py >= c.y + 0.25 && this.py <= c.y + 1.25;
      const cartHit = this.inCart && distXZ < 1.9 && Math.abs(dy) < 1.6;

      if (c.kind === 'bounce' && distXZ < 1.35 && Math.abs(dy) < 1.4) {
        this.vy = 16.5;
        this.grounded = false;
        this.jumpsUsed = 1;
        c.bounceAnim = 0.4;
        soundEngine.playBounce();
      } else if (spinHit || stompHit || cartHit) {
        c.broken = true;
        c.mesh.visible = false;
        soundEngine.playCrateBreak();
        this.spawnBurst(c.x, c.y, c.z, c.kind === 'cartUnlock' ? 0x38bdf8 : 0xd97706, 16);

        if (c.kind === 'cartUnlock') {
          this.mountCart();
        } else if (c.kind === 'starChest') {
          this.starsCollected += 3;
          this.totalStarsCollected += 3;
          soundEngine.playStar(3);
          this.spawnBurst(c.x, c.y + 0.5, c.z, 0xfacc15, 18);
        } else {
          this.starsCollected += 1;
          this.totalStarsCollected += 1;
          soundEngine.playStar(1);
        }
        if (stompHit) {
          this.vy = 10.5;
        }
        this.emitHud();
      }
    }

    // 8. Collect Stars
    for (const s of this.stars) {
      if (s.collected) continue;
      const d = Math.hypot(this.px - s.x, this.py + 0.9 - s.y, this.pz - s.z);
      if (d < (this.inCart ? 2.15 : 1.55)) {
        s.collected = true;
        s.mesh.visible = false;
        this.starsCollected += s.value;
        this.totalStarsCollected += s.value;
        this.starCombo = (this.starCombo + 1) % 9;
        this.shieldCharge = Math.min(100, this.shieldCharge + 25);
        soundEngine.playStar(this.starCombo);
        this.spawnBurst(s.x, s.y, s.z, 0xfacc15, 10);
        this.emitHud();
      }
    }

    // Update active Star-Energy Waves launched ahead to shatter meteorites
    for (const w of this.starWaves) {
      if (!w.active) continue;
      w.life -= dt;
      w.z += w.vz * dt;
      w.mesh.position.set(w.x, w.y, w.z);
      w.mesh.rotation.z += dt * 10;
      const scaleGrow = 1 + (0.85 - w.life) * 0.9;
      w.mesh.scale.setScalar(scaleGrow);
      if (w.life <= 0) {
        w.active = false;
        w.mesh.visible = false;
      }
    }

    // 9. Update Fireballs & Meteors + Deflection Defense!
    const activeDefend = this.spinTimer > 0 || this.shieldActiveTimer > 0;
    const defendRadius = this.inCart ? 4.1 : 3.2;

    for (const h of this.hazards) {
      if (h.defeated) {
        continue;
      }
      if (h.deflected) {
        h.respawnTimer -= dt;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.z += h.vz * dt;
        h.vy -= 14 * dt;
        h.mesh.position.set(h.x, h.y, h.z);
        h.mesh.rotation.x += dt * 12;
        h.mesh.rotation.z += dt * 10;
        h.shadow.visible = false;
        if (h.respawnTimer <= 0) {
          h.deflected = false;
          h.defeated = true;
          h.mesh.visible = false;
        }
        continue;
      }

      const t = this.elapsed * h.patrolSpeed * this.hazardSpeedMul + h.phase;
      if (h.patrolAxis === 'x') {
        h.x = h.baseX + Math.sin(t) * h.patrolAmp;
        h.y = h.baseY + Math.abs(Math.cos(t * 2)) * 0.35;
        h.z = h.baseZ;
      } else if (h.patrolAxis === 'z') {
        h.x = h.baseX;
        h.y = h.baseY;
        h.z = h.baseZ + Math.sin(t) * h.patrolAmp;
      } else {
        // Falling meteor loop
        const cycle = (t % (Math.PI * 2)) / (Math.PI * 2);
        h.x = h.baseX;
        h.z = h.baseZ;
        h.y = h.baseY + (1 - cycle) * 7.5 - 1.2;
      }

      h.mesh.position.set(h.x, h.y, h.z);
      h.mesh.rotation.y += dt * 3.5;
      h.mesh.rotation.x += dt * 2.2;
      h.shadow.visible = true;
      const hazardGroundY = this.getStaticSurfaceYAt(h.x, h.z) ?? Math.max(this.py, 1.26);
      h.shadow.position.set(h.x, hazardGroundY + 0.04, h.z);
      const shadowScale = THREE.MathUtils.clamp(1.2 - (h.y - hazardGroundY) * 0.08, 0.35, 1.2);
      h.shadow.scale.setScalar(shadowScale);

      // Check StarWave projectile hit OR close Spin/Shield deflection
      let hitByWave = false;
      for (const w of this.starWaves) {
        if (!w.active) continue;
        const wd = Math.hypot(w.x - h.x, w.y - h.y, w.z - h.z);
        if (wd < 2.6 + h.radius) {
          hitByWave = true;
          break;
        }
      }

      const dist = Math.hypot(this.px - h.x, this.py + 0.9 - h.y, this.pz - h.z);
      const distLuna = !this.inCart ? Math.hypot(this.lx - h.x, this.ly + 0.9 - h.y, this.lz - h.z) : 999;

      if (hitByWave || (activeDefend && (dist < defendRadius + h.radius || distLuna < defendRadius + h.radius))) {
        // Deflect fireball/meteor away!
        h.deflected = true;
        h.respawnTimer = 1.3;
        h.vx = (h.x - this.px) * 7 + (Math.random() - 0.5) * 6;
        h.vy = 12;
        h.vz = -22;
        this.deflectedCount += 1;
        this.starsCollected += 1;
        this.totalStarsCollected += 1;
        soundEngine.playDeflect();
        this.spawnBurst(h.x, h.y, h.z, 0x38bdf8, 16);
        this.emitHud();
      } else if (!activeDefend && dist < h.radius + (this.inCart ? 0.9 : 0.6)) {
        this.triggerHurt();
      }
    }

    // 10. Giant Chasing Mega-Meteor (in towardCamera escape zones!)
    if (this.chaserMeteor.visible) {
      const targetChaserZ = this.pz + 11.5;
      if (this.currentCameraMode === 'towardCamera') {
        // Pursues steadily along -Z!
        this.chaserZ = Math.min(this.chaserZ - dt * 9.5 * this.hazardSpeedMul, targetChaserZ + 12);
        this.chaserZ = Math.max(this.chaserZ, this.pz + 5.2);
      } else {
        this.chaserZ = THREE.MathUtils.damp(this.chaserZ, this.pz + 16, 2, dt);
      }
      this.chaserMeteor.position.set(
        Math.sin(this.elapsed * 2.4) * 1.4,
        4.2 + Math.abs(Math.sin(this.elapsed * 5)) * 0.6,
        this.chaserZ
      );
      this.chaserMeteor.rotation.x -= dt * 4.5;
      this.chaserMeteor.rotation.z += dt * 1.8;
    }

    // 11. Update Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        pt.mesh.visible = false;
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= 18 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      const alpha = 1 - pt.life / pt.maxLife;
      (pt.mesh.material as THREE.MeshBasicMaterial).opacity = alpha;
      pt.mesh.scale.setScalar(alpha * 1.15);
    }

    // 12. Update Character & Cart Transforms
    this.updateCharactersAndCart(dt, horizSpeed);

    // 13. Keep sea/lava & sky centered near player, update key light & camera
    this.lavaOrSeaPlane.position.z = this.pz - 60;
    this.skyMesh.position.z = this.pz;
    this.keyLight.position.set(this.px + 16, this.py + 26, this.pz + 14);
    this.keyLight.target.position.set(this.px, this.py, this.pz - 4);
    this.updateCamera(dt);

    // 14. Check Finish Portal
    if (this.pz <= -this.universe.lengthZ + 2.6 && Math.abs(this.px) < 3.4) {
      soundEngine.playVictory();
      if (this.universeIndex < 2) {
        this.setPhase('levelComplete');
      } else {
        this.setPhase('victory');
      }
    }

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.14) {
      this.hudThrottle = 0;
      this.emitHud(false);
    }
  }

  private animateCatsIdle(dt: number) {
    const t = this.elapsed;
    const katoSurfY = this.getStaticSurfaceYAt(-1.15, 1.7) ?? 1.4;
    const lunaSurfY = this.getStaticSurfaceYAt(1.15, 1.4) ?? 1.4;
    const cartSurfY = this.getStaticSurfaceYAt(0.1, -2.0) ?? 1.4;

    this.kato.root.position.set(-1.15, katoSurfY, 1.7);
    this.kato.root.rotation.set(0, 0.28, 0);
    this.kato.bodyGroup.rotation.set(0, 0, 0);
    this.kato.bodyGroup.position.y = Math.sin(t * 2.6) * 0.04;
    this.kato.headGroup.rotation.y = Math.sin(t * 1.5) * 0.14;
    this.kato.leftLeg.rotation.set(0, 0, 0);
    this.kato.rightLeg.rotation.set(0, 0, 0);
    this.kato.leftArm.rotation.set(0, 0, 0);
    this.kato.rightArm.rotation.set(0, 0, 0);

    this.luna.root.position.set(1.15, lunaSurfY, 1.4);
    this.luna.root.rotation.set(0, -0.32, 0);
    this.luna.bodyGroup.rotation.set(0, 0, 0);
    this.luna.bodyGroup.position.y = Math.sin(t * 2.6 + 0.8) * 0.04;
    this.luna.headGroup.rotation.y = Math.sin(t * 1.5 + 1.0) * 0.16;
    this.luna.leftLeg.rotation.set(0, 0, 0);
    this.luna.rightLeg.rotation.set(0, 0, 0);
    this.luna.leftArm.rotation.set(0, 0, 0);
    this.luna.rightArm.rotation.set(0, 0, 0);

    this.kato.tailSegments.forEach((seg, idx) => {
      seg.rotation.z = Math.sin(t * 4.5 + idx * 0.6) * 0.18;
    });
    this.luna.tailSegments.forEach((seg, idx) => {
      seg.rotation.z = Math.sin(t * 4.8 + idx * 0.6 + 1) * 0.2;
    });

    const cAhead = this.getStaticSurfaceYAt(0.1, -2.8) ?? cartSurfY;
    const cBehind = this.getStaticSurfaceYAt(0.1, -1.2) ?? cartSurfY;
    this.cart.root.visible = true;
    this.cart.root.position.set(0.1, cartSurfY, -2.0);
    this.cart.root.rotation.set(0, -0.38, 0);
    this.cart.chassis.rotation.set(Math.atan2(cAhead - cBehind, 1.6) * 0.75, 0, 0);
    this.cart.exhaustFlames.forEach((f) => {
      f.scale.y = 0.8 + Math.sin(t * 18) * 0.25;
    });
    void dt;
  }

  private updateCharactersAndCart(dt: number, horizSpeed: number) {
    const blinkVisible = this.invulnTimer <= 0 || Math.floor(this.invulnTimer * 16) % 2 === 0;

    if (this.inCart) {
      this.cart.root.visible = blinkVisible;
      this.cart.root.position.set(this.px, this.py, this.pz);
      // Keep the Cart, Kato, and Luna always facing forward (-Z) with steering lean & hill pitch!
      const steerYaw = THREE.MathUtils.clamp(-this.vx * 0.03, -0.32, 0.32);
      const yAhead = this.getStaticSurfaceYAt(this.px, this.pz - 0.8);
      const yBehind = this.getStaticSurfaceYAt(this.px, this.pz + 0.8);
      const targetPitch =
        this.grounded && yAhead !== null && yBehind !== null
          ? THREE.MathUtils.clamp(Math.atan2(yAhead - yBehind, 1.6), -0.45, 0.45)
          : THREE.MathUtils.clamp(this.vy * 0.025, -0.35, 0.35);

      this.cart.root.rotation.y = THREE.MathUtils.damp(this.cart.root.rotation.y, steerYaw, 10, dt);
      this.cart.chassis.rotation.x = THREE.MathUtils.damp(this.cart.chassis.rotation.x, targetPitch, 10, dt);
      this.cart.chassis.rotation.z = THREE.MathUtils.damp(this.cart.chassis.rotation.z, -this.vx * 0.025, 10, dt);
      this.cart.chassis.scale.set(this.squashX, this.squashY, this.squashX);

      // Spin cart wheels
      this.cart.wheels.forEach((w) => {
        w.rotation.x -= (horizSpeed + 4) * dt * 1.2;
      });
      this.cart.exhaustFlames.forEach((f) => {
        f.scale.y = 0.85 + Math.sin(this.elapsed * 24) * 0.3;
      });

      // Shield dome opacity
      const shieldMat = this.cart.shieldDome.material as THREE.MeshBasicMaterial;
      if (this.shieldActiveTimer > 0) {
        shieldMat.opacity = 0.42 + Math.sin(this.elapsed * 30) * 0.12;
        this.cart.shieldDome.rotation.y += dt * 8;
      } else {
        shieldMat.opacity = 0;
      }

      // Kato & Luna bounce happily inside their seats
      const seatBob = Math.sin(this.elapsed * 14) * 0.03;
      this.kato.headGroup.position.y = 1.46 + seatBob;
      this.luna.headGroup.position.y = 1.46 - seatBob;
      this.kato.spinTornado.visible = false;
      this.luna.spinTornado.visible = false;
      return;
    }

    // On foot: Kato
    this.kato.root.visible = blinkVisible;
    this.kato.root.position.set(this.px, this.py, this.pz);
    this.kato.bodyGroup.position.y = 0;
    this.kato.bodyGroup.scale.set(this.squashX, this.squashY, this.squashX);
    this.kato.shadowPlane.position.y = 0.05;

    if (this.spinTimer > 0) {
      this.kato.bodyGroup.rotation.y += dt * 32;
      this.kato.spinTornado.visible = true;
      this.kato.spinTornado.rotation.y -= dt * 24;
    } else {
      this.kato.bodyGroup.rotation.y = this.facingYaw;
      this.kato.spinTornado.visible = false;
    }

    this.walkCycle += dt * (horizSpeed * 1.45 + 2.5);
    const swing = horizSpeed > 0.6 && this.grounded ? Math.sin(this.walkCycle) * 0.72 : 0;
    this.kato.leftLeg.rotation.x = swing;
    this.kato.rightLeg.rotation.x = -swing;
    this.kato.leftArm.rotation.x = -swing * 0.85;
    this.kato.rightArm.rotation.x = swing * 0.85;
    this.kato.tailSegments.forEach((seg, i) => {
      seg.rotation.z = Math.sin(this.elapsed * 6 + i * 0.7) * 0.18;
    });

    // Companion Luna follows smoothly beside Kato right atop the slope!
    const targetLX = THREE.MathUtils.clamp(this.px + 1.35, -4.1, 4.1);
    const targetLZ = this.pz + 0.65;
    this.lx = THREE.MathUtils.damp(this.lx, targetLX, 6.5, dt);
    this.lz = THREE.MathUtils.damp(this.lz, targetLZ, 6.5, dt);
    const lunaFloor = this.getGroundHeightAt(this.lx, this.lz, Math.max(this.ly, this.py) + 1.8);
    const lunaSurf = this.getStaticSurfaceYAt(this.lx, this.lz);
    let targetLY = this.py;
    if (this.grounded) {
      const groundAtLuna = lunaFloor ?? lunaSurf;
      if (groundAtLuna !== null) {
        targetLY = groundAtLuna;
      }
    }
    this.ly = THREE.MathUtils.damp(this.ly, targetLY, 14, dt);

    this.luna.root.position.set(this.lx, this.ly, this.lz);
    this.luna.bodyGroup.position.y = 0;
    this.luna.shadowPlane.position.y = 0.05;
    if (this.spinTimer > 0) {
      this.luna.bodyGroup.rotation.y += dt * 30;
      this.luna.spinTornado.visible = true;
      this.luna.spinTornado.rotation.y -= dt * 22;
    } else {
      this.luna.bodyGroup.rotation.y = this.facingYaw;
      this.luna.spinTornado.visible = false;
    }
    this.luna.leftLeg.rotation.x = -swing;
    this.luna.rightLeg.rotation.x = swing;
    this.luna.leftArm.rotation.x = swing * 0.8;
    this.luna.rightArm.rotation.x = -swing * 0.8;
    this.luna.tailSegments.forEach((seg, i) => {
      seg.rotation.z = Math.sin(this.elapsed * 6.5 + i * 0.7 + 1.2) * 0.2;
    });
  }

  private updateCamera(dt: number) {
    const mode = this.currentCameraMode;
    // Widen FOV slightly on narrow portrait phone screens so side lanes stay visible
    const portraitBoost = this.camera.aspect < 1 ? Math.min(16, (1 - this.camera.aspect) * 28) : 0;
    const targetFov = THREE.MathUtils.clamp((this.inCart ? 66 : 58) + portraitBoost + this.fovOffset, 48, 86);
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
      this.camera.updateProjectionMatrix();
    }

    if (mode === 'forward') {
      _camTargetPos.set(this.px * 0.5, this.py + 5.8, this.pz + (this.inCart ? 11.4 : 10.2));
      _camLookTarget.set(this.px * 0.35, this.py + 1.5, this.pz - 15.0);
    } else if (mode === 'towardCamera') {
      _camTargetPos.set(this.px * 0.45 + 3.6, this.py + 6.2, this.pz - 13.5);
      _camLookTarget.set(this.px * 0.35, this.py + 1.7, this.pz + 3.5);
    } else {
      // Angled 2.5D Lateral perspective so upcoming platforms & next section ahead remain clearly visible
      _camTargetPos.set(13.2, this.py + 5.2, this.pz + 4.5);
      _camLookTarget.set(-0.5, this.py + 1.4, this.pz - 11.0);
    }

    if (this.shakeTimer > 0) {
      _camTargetPos.x += (Math.random() - 0.5) * 0.55;
      _camTargetPos.y += (Math.random() - 0.5) * 0.55;
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 7.5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 6.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 8.5, dt);

    _camLookCurrent.x = THREE.MathUtils.damp(_camLookCurrent.x, _camLookTarget.x, 9, dt);
    _camLookCurrent.y = THREE.MathUtils.damp(_camLookCurrent.y, _camLookTarget.y, 8, dt);
    _camLookCurrent.z = THREE.MathUtils.damp(_camLookCurrent.z, _camLookTarget.z, 9, dt);

    _tmpVec.copy(_camLookCurrent);
    this.camera.lookAt(_tmpVec);
  }

  private emitHud(force = true) {
    const progressPct = Math.round(THREE.MathUtils.clamp((-this.pz / this.universe.lengthZ) * 100, 0, 100));
    const shieldRounded = Math.round(this.shieldCharge);
    const sig = `${this.phase}|${this.universeIndex}|${this.difficulty}|${this.starsCollected}|${this.lives}|${this.inCart}|${shieldRounded}|${this.deflectedCount}|${this.currentCameraMode}|${progressPct}|${this.bannerText ?? ''}|${soundEngine.muted}`;
    if (!force && sig === this.lastHudSignature) {
      return;
    }
    this.lastHudSignature = sig;

    this.onHudUpdate({
      phase: this.phase,
      universeIndex: this.universeIndex,
      universeName: this.universe.name,
      universeSubtitle: this.universe.subtitle,
      difficulty: this.difficulty,
      stars: this.starsCollected,
      totalUniverseStars: this.universe.stars.length,
      totalStarsCollected: this.totalStarsCollected,
      lives: this.lives,
      maxLives: this.maxLives,
      inCart: this.inCart,
      cartUnlocked: this.cartUnlocked,
      shieldCharge: shieldRounded,
      deflectedCount: this.deflectedCount,
      cameraMode: this.currentCameraMode,
      cameraLabel: this.currentCameraLabel,
      progressPct,
      bannerText: this.bannerText,
      muted: soundEngine.muted,
    });
  }

  public dispose() {
    this.disposed = true;
    soundEngine.stopMusic();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
        else mesh.material?.dispose();
      }
    });

    this.textures.dispose();
    resetSharedModelCaches();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
