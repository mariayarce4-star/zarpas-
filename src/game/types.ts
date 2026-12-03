export type CameraMode = 'forward' | 'towardCamera' | 'lateral';

export type GamePhase = 'title' | 'playing' | 'paused' | 'levelComplete' | 'gameOver' | 'victory';

export type UniverseId = 0 | 1 | 2;

export type DifficultyMode = 'facil' | 'medio' | 'dificil';

export type GraphicsQuality = 'baja' | 'media' | 'alta';

export interface GameSettings {
  difficulty: DifficultyMode;
  masterVolume: number; // 0..1
  sfxEnabled: boolean;
  musicEnabled: boolean;
  graphicsQuality: GraphicsQuality;
  shadowsEnabled: boolean;
  brightness: number; // 0.8..1.45
  fovOffset: number; // -6..10
}

export interface CameraZone {
  startZ: number;
  endZ: number;
  mode: CameraMode;
  label: string;
}

export interface PlatformDef {
  id: string;
  x: number;
  y: number;
  z: number; // Note: level progresses toward -Z
  width: number;
  height: number;
  depth: number;
  kind: 'ground' | 'bridge' | 'moving' | 'pillar';
  moveAxis?: 'x' | 'y';
  moveAmp?: number;
  moveSpeed?: number;
  movePhase?: number;
  hillAmp?: number;
  hillCycles?: number;
  hillPhase?: number;
}

export interface CrateDef {
  id: string;
  x: number;
  y: number;
  z: number;
  kind: 'wood' | 'bounce' | 'cartUnlock' | 'starChest';
}

export interface StarDef {
  id: string;
  x: number;
  y: number;
  z: number;
  value: number;
}

export interface HazardDef {
  id: string;
  kind: 'fireball' | 'meteor' | 'rollingBoulder';
  x: number;
  y: number;
  z: number;
  radius: number;
  patrolAxis?: 'x' | 'z' | 'fall';
  patrolAmp?: number;
  patrolSpeed?: number;
  phase?: number;
}

export interface PropDef {
  kind: 'palm' | 'totem' | 'crystal' | 'basaltSpire' | 'arch';
  x: number;
  y: number;
  z: number;
  scale?: number;
  rotY?: number;
}

export interface UniverseConfig {
  id: UniverseId;
  name: string;
  subtitle: string;
  skyTop: string;
  skyBottom: string;
  fogColor: number;
  fogDensity: number;
  keyLightColor: number;
  keyLightIntensity: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  accentColor: string;
  groundStyle: 'jungle' | 'volcano' | 'galaxy';
  lengthZ: number; // Positive distance along -Z
  cartUnlockZ: number | null; // Z coordinate where cart is obtained/mounted
  cartEndZ: number | null;
  chaserStartZ: number | null; // For giant chasing mega-meteor in towardCamera zones
  cameraZones: CameraZone[];
  platforms: PlatformDef[];
  crates: CrateDef[];
  stars: StarDef[];
  hazards: HazardDef[];
  props: PropDef[];
}

export interface GameHudState {
  phase: GamePhase;
  universeIndex: UniverseId;
  universeName: string;
  universeSubtitle: string;
  difficulty: DifficultyMode;
  stars: number;
  totalUniverseStars: number;
  totalStarsCollected: number;
  lives: number;
  maxLives: number;
  inCart: boolean;
  cartUnlocked: boolean;
  shieldCharge: number; // 0 to 100
  deflectedCount: number;
  cameraMode: CameraMode;
  cameraLabel: string;
  progressPct: number;
  bannerText: string | null;
  muted: boolean;
}
