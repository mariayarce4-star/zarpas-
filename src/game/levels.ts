import { PlatformDef, UniverseConfig, UniverseId } from './types';

export function getPlatformHillOffset(def: PlatformDef, worldZ: number): number {
  const amp = def.hillAmp ?? 0;
  if (amp === 0 || def.depth <= 0) return 0;

  // u goes 0 -> 1 from start edge (+Z) to far edge (-Z)
  const rawU = (def.z + def.depth * 0.5 - worldZ) / def.depth;
  const u = Math.max(0, Math.min(1, rawU));

  // Smoothly taper to 0 at platform ends so sections join cleanly
  const ramp = 0.12;
  const rampIn = u < ramp ? 0.5 - 0.5 * Math.cos((u / ramp) * Math.PI) : 1;
  const rampOut = u > 1 - ramp ? 0.5 - 0.5 * Math.cos(((1 - u) / ramp) * Math.PI) : 1;
  const env = rampIn * rampOut;

  const cycles = def.hillCycles ?? 1.5;
  const phase = def.hillPhase ?? 0;
  return amp * env * Math.sin(u * Math.PI * 2 * cycles + phase);
}

function makeStarArc(prefix: string, x: number, baseY: number, startZ: number, count: number, stepZ: number, arcHeight = 0) {
  return Array.from({ length: count }, (_, i) => {
    const t = count > 1 ? i / (count - 1) : 0;
    const y = baseY + Math.sin(t * Math.PI) * arcHeight;
    return {
      id: `${prefix}_${i}`,
      x,
      y,
      z: startZ - i * stepZ,
      value: 1,
    };
  });
}

export const UNIVERSES: Record<UniverseId, UniverseConfig> = {
  // =========================================================================
  // UNIVERSO 1: ISLA JUNGLA SOLAR (Tramo extendido · 340m)
  // =========================================================================
  0: {
    id: 0,
    name: 'Isla Jungla Solar',
    subtitle: 'Templos de madera, cajas y el primer Carrito Estelar',
    skyTop: '#0ea5e9',
    skyBottom: '#bae6fd',
    fogColor: 0x9be7ff,
    fogDensity: 0.01,
    keyLightColor: 0xfff3d1,
    keyLightIntensity: 2.2,
    hemiSkyColor: 0x7dd3fc,
    hemiGroundColor: 0x4d7c0f,
    accentColor: '#f59e0b',
    groundStyle: 'jungle',
    lengthZ: 340,
    cartUnlockZ: -138,
    cartEndZ: -336,
    chaserStartZ: null,
    cameraZones: [
      { startZ: 8, endZ: -74, mode: 'forward', label: 'Vista Clásica · Hacia el fondo' },
      { startZ: -74, endZ: -136, mode: 'lateral', label: 'Vista Lateral · Puente Colgante' },
      { startZ: -136, endZ: -350, mode: 'forward', label: 'Carrito Estelar · Vista al Frente' },
    ],
    platforms: [
      // Zona 1: A pie hacia el fondo con sube y bajas suaves
      { id: 'j_p1', x: 0, y: 0, z: -20, width: 9.2, height: 2.8, depth: 50, kind: 'ground', hillAmp: 1.55, hillCycles: 2.0, hillPhase: 0 },
      { id: 'j_p2', x: 0, y: 0.7, z: -60, width: 7.8, height: 2.8, depth: 24, kind: 'ground', hillAmp: 1.15, hillCycles: 1.0, hillPhase: 0.4 },
      // Zona 2: Puente colgante 2.5D con columpio y subida
      { id: 'j_b1', x: 0, y: 0.9, z: -84, width: 5.8, height: 1.4, depth: 18, kind: 'bridge', hillAmp: -0.95, hillCycles: 0.5, hillPhase: 0 },
      { id: 'j_b2', x: 0, y: 1.7, z: -106, width: 5.4, height: 1.2, depth: 16, kind: 'moving', moveAxis: 'y', moveAmp: 0.95, moveSpeed: 1.5, movePhase: 0 },
      { id: 'j_b3', x: 0, y: 1.4, z: -128, width: 7.0, height: 1.6, depth: 20, kind: 'bridge', hillAmp: 0.95, hillCycles: 1.0, hillPhase: 0 },
      // Zona 3: Gran pista montaña rusa de Carrito Estelar mirando al frente
      { id: 'j_c1', x: 0, y: 1.2, z: -168, width: 9.8, height: 3.2, depth: 62, kind: 'ground', hillAmp: 2.05, hillCycles: 2.5, hillPhase: 0 },
      { id: 'j_c2', x: 0, y: 1.4, z: -232, width: 9.8, height: 3.2, depth: 56, kind: 'ground', hillAmp: 2.25, hillCycles: 2.5, hillPhase: 0.8 },
      { id: 'j_c3', x: 0, y: 1.6, z: -292, width: 9.8, height: 3.2, depth: 54, kind: 'ground', hillAmp: 2.1, hillCycles: 2.0, hillPhase: 0.3 },
      { id: 'j_c4', x: 0, y: 1.4, z: -334, width: 9.8, height: 2.6, depth: 26, kind: 'ground', hillAmp: 0.85, hillCycles: 1.0, hillPhase: 0 },
    ],
    crates: [
      { id: 'jc_1', x: -2.2, y: 1.2, z: -12, kind: 'wood' },
      { id: 'jc_2', x: 2.2, y: 1.2, z: -12, kind: 'wood' },
      { id: 'jc_3', x: 0, y: 1.2, z: -30, kind: 'bounce' },
      { id: 'jc_4', x: -1.6, y: 1.7, z: -56, kind: 'wood' },
      { id: 'jc_5', x: 1.6, y: 1.7, z: -56, kind: 'starChest' },
      { id: 'jc_6', x: 0, y: 1.4, z: -86, kind: 'bounce' },
      { id: 'jc_cart', x: 0, y: 2.2, z: -138, kind: 'cartUnlock' },
      { id: 'jc_7', x: -2.6, y: 2.4, z: -164, kind: 'wood' },
      { id: 'jc_8', x: 2.6, y: 2.4, z: -190, kind: 'starChest' },
      { id: 'jc_9', x: 0, y: 2.4, z: -222, kind: 'wood' },
      { id: 'jc_10', x: -2.4, y: 2.6, z: -278, kind: 'starChest' },
      { id: 'jc_11', x: 2.4, y: 2.6, z: -310, kind: 'wood' },
    ],
    stars: [
      ...makeStarArc('js_a', 0, 2.0, -4, 5, 3.8, 0),
      ...makeStarArc('js_b', 0, 3.2, -30, 4, 2.5, 2.4),
      ...makeStarArc('js_c', 0, 2.5, -52, 4, 3.5, 0.5),
      ...makeStarArc('js_d', 0, 3.2, -78, 5, 4.2, 1.5),
      ...makeStarArc('js_e', 0, 3.2, -112, 4, 4.0, 1.2),
      ...makeStarArc('js_f', -2.5, 3.2, -148, 5, 5.2, 0),
      ...makeStarArc('js_g', 2.5, 3.2, -182, 5, 5.2, 0),
      ...makeStarArc('js_h', 0, 3.8, -216, 5, 5.0, 1.5),
      ...makeStarArc('js_i', -2.2, 3.4, -252, 5, 5.2, 0),
      ...makeStarArc('js_j', 2.2, 3.4, -288, 5, 5.2, 0),
      ...makeStarArc('js_k', 0, 3.6, -320, 4, 4.0, 1.2),
    ],
    hazards: [
      { id: 'jh_1', kind: 'fireball', x: 0, y: 2.1, z: -38, radius: 0.78, patrolAxis: 'x', patrolAmp: 3.1, patrolSpeed: 2.0, phase: 0 },
      { id: 'jh_2', kind: 'fireball', x: 0, y: 2.6, z: -64, radius: 0.78, patrolAxis: 'x', patrolAmp: 2.7, patrolSpeed: 2.3, phase: 1.5 },
      { id: 'jh_3', kind: 'meteor', x: 0, y: 3.4, z: -104, radius: 0.9, patrolAxis: 'fall', patrolAmp: 3.5, patrolSpeed: 1.5, phase: 0.4 },
      { id: 'jh_4', kind: 'fireball', x: -2.2, y: 3.1, z: -156, radius: 0.9, patrolAxis: 'z', patrolAmp: 4, patrolSpeed: 2.6, phase: 0 },
      { id: 'jh_5', kind: 'meteor', x: 2.0, y: 3.3, z: -178, radius: 1.05, patrolAxis: 'fall', patrolAmp: 4.5, patrolSpeed: 1.8, phase: 1.1 },
      { id: 'jh_6', kind: 'fireball', x: 0, y: 3.1, z: -206, radius: 0.95, patrolAxis: 'x', patrolAmp: 3.2, patrolSpeed: 2.6, phase: 2.0 },
      { id: 'jh_7', kind: 'meteor', x: -1.8, y: 3.4, z: -240, radius: 1.1, patrolAxis: 'fall', patrolAmp: 4.5, patrolSpeed: 1.9, phase: 0.2 },
      { id: 'jh_8', kind: 'fireball', x: 2.0, y: 3.3, z: -272, radius: 0.95, patrolAxis: 'x', patrolAmp: 3.0, patrolSpeed: 2.9, phase: 1.0 },
      { id: 'jh_9', kind: 'meteor', x: 0, y: 3.5, z: -302, radius: 1.1, patrolAxis: 'fall', patrolAmp: 4.5, patrolSpeed: 2.0, phase: 0.6 },
      { id: 'jh_10', kind: 'fireball', x: -1.5, y: 3.3, z: -322, radius: 0.95, patrolAxis: 'x', patrolAmp: 2.8, patrolSpeed: 2.7, phase: 1.4 },
    ],
    props: [
      { kind: 'palm', x: -6.8, y: -0.5, z: -8, scale: 1.15, rotY: 0.4 },
      { kind: 'palm', x: 6.8, y: -0.5, z: -20, scale: 1.25, rotY: -0.7 },
      { kind: 'totem', x: -6.2, y: 0, z: -42, scale: 1.0, rotY: 0.3 },
      { kind: 'palm', x: 6.5, y: 0, z: -64, scale: 1.1, rotY: 1.2 },
      { kind: 'totem', x: 6.2, y: 0.5, z: -86, scale: 1.0, rotY: -0.5 },
      { kind: 'palm', x: -7.5, y: 0.8, z: -120, scale: 1.3, rotY: 0.8 },
      { kind: 'arch', x: 0, y: 1.2, z: -138, scale: 1.1, rotY: 0 },
      { kind: 'palm', x: -7.2, y: 0.8, z: -165, scale: 1.2, rotY: 0.2 },
      { kind: 'totem', x: 7.0, y: 1.2, z: -195, scale: 1.1, rotY: -0.4 },
      { kind: 'palm', x: -7.2, y: 1.0, z: -230, scale: 1.25, rotY: 1.1 },
      { kind: 'totem', x: 7.2, y: 1.2, z: -270, scale: 1.15, rotY: 0.6 },
      { kind: 'palm', x: -7.2, y: 1.2, z: -310, scale: 1.3, rotY: -0.5 },
    ],
  },

  // =========================================================================
  // UNIVERSO 2: CAÑÓN VOLCÁNICO (Persecución a pie -> Lateral -> Carrito al frente · 360m)
  // =========================================================================
  1: {
    id: 1,
    name: 'Cañón Volcánico',
    subtitle: '¡Escapa hacia la cámara y acelera en el Carrito Estelar!',
    skyTop: '#2b0b1e',
    skyBottom: '#fb923c',
    fogColor: 0x7c2d12,
    fogDensity: 0.0115,
    keyLightColor: 0xffb36b,
    keyLightIntensity: 2.3,
    hemiSkyColor: 0xfdba74,
    hemiGroundColor: 0x450a0a,
    accentColor: '#fb7185',
    groundStyle: 'volcano',
    lengthZ: 360,
    cartUnlockZ: -152,
    cartEndZ: -355,
    chaserStartZ: 13,
    cameraZones: [
      { startZ: 8, endZ: -96, mode: 'towardCamera', label: '¡Persecución · Hacia la Cámara!' },
      { startZ: -96, endZ: -150, mode: 'lateral', label: 'Vista Lateral · Pilares de Magma' },
      { startZ: -150, endZ: -370, mode: 'forward', label: 'Carrito Estelar · Vista al Frente' },
    ],
    platforms: [
      // Escape a pie hacia la cámara con grandes lomas Crash-style
      { id: 'v_p1', x: 0, y: 0.2, z: -45, width: 9.2, height: 3.4, depth: 102, kind: 'ground', hillAmp: 1.95, hillCycles: 4.0, hillPhase: 0 },
      // Lateral sobre magma con puente ondulado
      { id: 'v_l1', x: 0, y: 0.9, z: -110, width: 6.2, height: 1.6, depth: 22, kind: 'bridge', hillAmp: -1.0, hillCycles: 0.5, hillPhase: 0 },
      { id: 'v_l2', x: 0, y: 1.5, z: -136, width: 6.2, height: 1.6, depth: 22, kind: 'moving', moveAxis: 'y', moveAmp: 0.9, moveSpeed: 1.6, movePhase: 0.5 },
      // Larga pista en Carrito mirando siempre al frente con sube y bajas volcánicos
      { id: 'v_p3', x: 0, y: 1.2, z: -182, width: 9.8, height: 3.2, depth: 62, kind: 'ground', hillAmp: 2.15, hillCycles: 2.5, hillPhase: 0.2 },
      { id: 'v_p4', x: 0, y: 1.5, z: -246, width: 9.8, height: 3.2, depth: 56, kind: 'ground', hillAmp: 2.3, hillCycles: 2.5, hillPhase: 1.1 },
      { id: 'v_p5', x: 0, y: 1.3, z: -308, width: 9.8, height: 3.2, depth: 56, kind: 'ground', hillAmp: 2.0, hillCycles: 2.0, hillPhase: 0.5 },
      { id: 'v_p6', x: 0, y: 1.4, z: -350, width: 9.8, height: 2.6, depth: 26, kind: 'ground', hillAmp: 0.9, hillCycles: 1.0, hillPhase: 0 },
    ],
    crates: [
      { id: 'vc_1', x: -2.4, y: 1.3, z: -22, kind: 'wood' },
      { id: 'vc_2', x: 2.4, y: 1.3, z: -42, kind: 'starChest' },
      { id: 'vc_3', x: 0, y: 1.3, z: -72, kind: 'bounce' },
      { id: 'vc_4', x: 0, y: 1.5, z: -108, kind: 'bounce' },
      { id: 'vc_cart', x: 0, y: 2.5, z: -152, kind: 'cartUnlock' },
      { id: 'vc_5', x: -2.2, y: 2.5, z: -182, kind: 'wood' },
      { id: 'vc_6', x: 2.2, y: 2.5, z: -224, kind: 'starChest' },
      { id: 'vc_7', x: -2.5, y: 2.7, z: -286, kind: 'wood' },
      { id: 'vc_8', x: 2.5, y: 2.7, z: -328, kind: 'starChest' },
    ],
    stars: [
      ...makeStarArc('vs_1', -2.2, 2.2, -12, 4, 4.5, 0),
      ...makeStarArc('vs_2', 2.2, 2.2, -34, 4, 4.5, 0),
      ...makeStarArc('vs_3', 0, 2.6, -60, 4, 4.2, 1.5),
      ...makeStarArc('vs_4', 0, 3.0, -102, 5, 4.8, 1.5),
      ...makeStarArc('vs_5', -2.5, 3.2, -162, 5, 5.2, 0),
      ...makeStarArc('vs_6', 2.5, 3.2, -198, 5, 5.2, 0),
      ...makeStarArc('vs_7', 0, 3.6, -236, 5, 5.0, 1.4),
      ...makeStarArc('vs_8', -2.2, 3.4, -274, 5, 5.2, 0),
      ...makeStarArc('vs_9', 2.2, 3.4, -310, 5, 5.2, 0),
      ...makeStarArc('vs_10', 0, 3.6, -340, 4, 4.2, 1.2),
    ],
    hazards: [
      { id: 'vh_1', kind: 'fireball', x: 2.0, y: 2.0, z: -22, radius: 0.9, patrolAxis: 'x', patrolAmp: 2.5, patrolSpeed: 2.3, phase: 0 },
      { id: 'vh_2', kind: 'meteor', x: -1.8, y: 2.4, z: -46, radius: 1.05, patrolAxis: 'fall', patrolAmp: 4.5, patrolSpeed: 1.9, phase: 0.7 },
      { id: 'vh_3', kind: 'fireball', x: 0, y: 2.0, z: -80, radius: 0.95, patrolAxis: 'x', patrolAmp: 2.8, patrolSpeed: 2.6, phase: 1.2 },
      { id: 'vh_4', kind: 'fireball', x: 0, y: 2.7, z: -114, radius: 0.9, patrolAxis: 'x', patrolAmp: 2.2, patrolSpeed: 2.4, phase: 0.4 },
      { id: 'vh_5', kind: 'meteor', x: -2.2, y: 3.3, z: -172, radius: 1.1, patrolAxis: 'fall', patrolAmp: 5.0, patrolSpeed: 2.0, phase: 0 },
      { id: 'vh_6', kind: 'fireball', x: 2.0, y: 3.1, z: -196, radius: 0.95, patrolAxis: 'x', patrolAmp: 3.2, patrolSpeed: 3.0, phase: 1.7 },
      { id: 'vh_7', kind: 'meteor', x: 0, y: 3.4, z: -228, radius: 1.15, patrolAxis: 'fall', patrolAmp: 5.0, patrolSpeed: 2.1, phase: 0.9 },
      { id: 'vh_8', kind: 'fireball', x: -1.5, y: 3.1, z: -260, radius: 1.0, patrolAxis: 'x', patrolAmp: 3.0, patrolSpeed: 2.8, phase: 0.2 },
      { id: 'vh_9', kind: 'meteor', x: 2.0, y: 3.5, z: -294, radius: 1.15, patrolAxis: 'fall', patrolAmp: 5.0, patrolSpeed: 2.2, phase: 1.1 },
      { id: 'vh_10', kind: 'fireball', x: 0, y: 3.3, z: -332, radius: 1.0, patrolAxis: 'x', patrolAmp: 3.1, patrolSpeed: 3.1, phase: 0.5 },
    ],
    props: [
      { kind: 'basaltSpire', x: -7.5, y: -1, z: -14, scale: 1.4, rotY: 0.3 },
      { kind: 'basaltSpire', x: 7.5, y: -1, z: -34, scale: 1.7, rotY: 1.2 },
      { kind: 'basaltSpire', x: -7.8, y: -1, z: -64, scale: 1.5, rotY: 2.1 },
      { kind: 'arch', x: 0, y: 0, z: -92, scale: 1.15, rotY: 0 },
      { kind: 'basaltSpire', x: 7.4, y: 0, z: -124, scale: 1.6, rotY: 0.7 },
      { kind: 'arch', x: 0, y: 1.2, z: -152, scale: 1.15, rotY: 0 },
      { kind: 'basaltSpire', x: -7.6, y: 0.5, z: -185, scale: 1.8, rotY: 1.5 },
      { kind: 'basaltSpire', x: 7.6, y: 0.5, z: -230, scale: 1.5, rotY: 2.6 },
      { kind: 'basaltSpire', x: -7.6, y: 0.5, z: -280, scale: 1.7, rotY: 0.9 },
      { kind: 'basaltSpire', x: 7.6, y: 0.5, z: -325, scale: 1.6, rotY: 1.8 },
    ],
  },

  // =========================================================================
  // UNIVERSO 3: CIUDADELA GALÁCTICA (Tramo épico extendido · 380m)
  // =========================================================================
  2: {
    id: 2,
    name: 'Ciudadela Galáctica',
    subtitle: 'Puentes de cristal cósmico y gran travesía final en Carrito',
    skyTop: '#090d24',
    skyBottom: '#312e81',
    fogColor: 0x1e1b4b,
    fogDensity: 0.01,
    keyLightColor: 0xe0f2fe,
    keyLightIntensity: 2.1,
    hemiSkyColor: 0x38bdf8,
    hemiGroundColor: 0x4c1d95,
    accentColor: '#38bdf8',
    groundStyle: 'galaxy',
    lengthZ: 380,
    cartUnlockZ: -196,
    cartEndZ: -376,
    chaserStartZ: -120,
    cameraZones: [
      { startZ: 8, endZ: -72, mode: 'forward', label: 'Vista Clásica · Calzada Estelar' },
      { startZ: -72, endZ: -132, mode: 'lateral', label: 'Vista Lateral · Cristales Flotantes' },
      { startZ: -132, endZ: -194, mode: 'towardCamera', label: '¡Escape Cósmico · Hacia la Cámara!' },
      { startZ: -194, endZ: -390, mode: 'forward', label: 'Carrito Estelar · Vista al Frente' },
    ],
    platforms: [
      { id: 'g_p1', x: 0, y: 0.2, z: -22, width: 9.2, height: 3.0, depth: 54, kind: 'ground', hillAmp: 1.65, hillCycles: 2.0, hillPhase: 0 },
      { id: 'g_p2', x: 0, y: 1.1, z: -62, width: 7.8, height: 2.2, depth: 20, kind: 'ground', hillAmp: 1.05, hillCycles: 1.0, hillPhase: 0.5 },
      { id: 'g_m1', x: 0, y: 1.5, z: -84, width: 5.8, height: 1.4, depth: 18, kind: 'moving', moveAxis: 'x', moveAmp: 2.0, moveSpeed: 1.4, movePhase: 0 },
      { id: 'g_m2', x: 0, y: 2.0, z: -108, width: 5.8, height: 1.4, depth: 20, kind: 'moving', moveAxis: 'y', moveAmp: 0.9, moveSpeed: 1.6, movePhase: 1.2 },
      // Escape a pie hacia la cámara con olas estelares
      { id: 'g_p3', x: 0, y: 1.6, z: -156, width: 8.8, height: 3.0, depth: 62, kind: 'ground', hillAmp: 2.0, hillCycles: 2.5, hillPhase: 0.3 },
      // Gran tramo final en Carrito siempre viendo al frente con sube y bajas cósmicos
      { id: 'g_c1', x: 0, y: 1.4, z: -226, width: 9.8, height: 3.2, depth: 68, kind: 'ground', hillAmp: 2.25, hillCycles: 3.0, hillPhase: 0 },
      { id: 'g_c2', x: 0, y: 1.6, z: -292, width: 9.8, height: 3.2, depth: 56, kind: 'ground', hillAmp: 2.35, hillCycles: 2.5, hillPhase: 0.9 },
      { id: 'g_c3', x: 0, y: 1.4, z: -352, width: 9.8, height: 3.0, depth: 56, kind: 'ground', hillAmp: 1.8, hillCycles: 2.0, hillPhase: 0.2 },
    ],
    crates: [
      { id: 'gc_1', x: -2.0, y: 1.1, z: -14, kind: 'wood' },
      { id: 'gc_2', x: 2.0, y: 1.1, z: -14, kind: 'starChest' },
      { id: 'gc_3', x: 0, y: 1.1, z: -38, kind: 'bounce' },
      { id: 'gc_4', x: 0, y: 2.1, z: -60, kind: 'wood' },
      { id: 'gc_5', x: -2.0, y: 2.7, z: -152, kind: 'starChest' },
      { id: 'gc_cart', x: 0, y: 2.7, z: -196, kind: 'cartUnlock' },
      { id: 'gc_6', x: -2.5, y: 2.6, z: -234, kind: 'starChest' },
      { id: 'gc_7', x: 2.5, y: 2.6, z: -276, kind: 'wood' },
      { id: 'gc_8', x: -2.2, y: 2.6, z: -318, kind: 'starChest' },
      { id: 'gc_9', x: 2.2, y: 2.6, z: -356, kind: 'wood' },
    ],
    stars: [
      ...makeStarArc('gs_1', 0, 2.0, -6, 5, 4.0, 0),
      ...makeStarArc('gs_2', 0, 3.3, -38, 4, 2.8, 2.2),
      ...makeStarArc('gs_3', 0, 3.6, -82, 5, 4.8, 1.5),
      ...makeStarArc('gs_4', 0, 3.4, -138, 5, 5.2, 1.2),
      ...makeStarArc('gs_5', -2.4, 3.2, -210, 5, 5.2, 0),
      ...makeStarArc('gs_6', 2.4, 3.2, -246, 5, 5.2, 0),
      ...makeStarArc('gs_7', 0, 3.6, -284, 5, 5.2, 1.4),
      ...makeStarArc('gs_8', -2.2, 3.4, -322, 5, 5.2, 0),
      ...makeStarArc('gs_9', 0, 3.6, -354, 4, 4.5, 1.2),
    ],
    hazards: [
      { id: 'gh_1', kind: 'fireball', x: 0, y: 2.0, z: -26, radius: 0.85, patrolAxis: 'x', patrolAmp: 3.1, patrolSpeed: 2.5, phase: 0 },
      { id: 'gh_2', kind: 'meteor', x: 1.6, y: 3.2, z: -58, radius: 1.0, patrolAxis: 'fall', patrolAmp: 4.0, patrolSpeed: 1.8, phase: 0.6 },
      { id: 'gh_3', kind: 'fireball', x: 0, y: 3.2, z: -102, radius: 0.9, patrolAxis: 'x', patrolAmp: 2.6, patrolSpeed: 2.5, phase: 1.1 },
      { id: 'gh_4', kind: 'fireball', x: 0, y: 3.3, z: -158, radius: 0.95, patrolAxis: 'x', patrolAmp: 3.0, patrolSpeed: 2.8, phase: 0.4 },
      { id: 'gh_5', kind: 'fireball', x: -2.2, y: 3.2, z: -214, radius: 0.95, patrolAxis: 'x', patrolAmp: 3.2, patrolSpeed: 2.9, phase: 0 },
      { id: 'gh_6', kind: 'meteor', x: 2.0, y: 3.5, z: -244, radius: 1.15, patrolAxis: 'fall', patrolAmp: 5.0, patrolSpeed: 2.2, phase: 0.8 },
      { id: 'gh_7', kind: 'fireball', x: 0, y: 3.2, z: -278, radius: 1.0, patrolAxis: 'x', patrolAmp: 3.4, patrolSpeed: 3.1, phase: 1.9 },
      { id: 'gh_8', kind: 'meteor', x: -1.8, y: 3.5, z: -312, radius: 1.15, patrolAxis: 'fall', patrolAmp: 5.0, patrolSpeed: 2.3, phase: 0.3 },
      { id: 'gh_9', kind: 'fireball', x: 1.5, y: 3.3, z: -346, radius: 1.0, patrolAxis: 'x', patrolAmp: 3.1, patrolSpeed: 3.0, phase: 1.2 },
    ],
    props: [
      { kind: 'crystal', x: -7.2, y: -0.4, z: -14, scale: 1.4, rotY: 0.4 },
      { kind: 'crystal', x: 7.2, y: -0.4, z: -34, scale: 1.6, rotY: 1.1 },
      { kind: 'crystal', x: -7.0, y: 0.5, z: -60, scale: 1.3, rotY: 2.0 },
      { kind: 'arch', x: 0, y: 1.6, z: -130, scale: 1.15, rotY: 0 },
      { kind: 'arch', x: 0, y: 1.6, z: -196, scale: 1.15, rotY: 0 },
      { kind: 'crystal', x: -7.6, y: 0.6, z: -224, scale: 1.7, rotY: 0.8 },
      { kind: 'crystal', x: 7.6, y: 0.6, z: -268, scale: 1.5, rotY: 1.9 },
      { kind: 'crystal', x: -7.4, y: 0.6, z: -312, scale: 1.8, rotY: 0.2 },
      { kind: 'crystal', x: 7.4, y: 0.6, z: -354, scale: 1.7, rotY: 1.3 },
    ],
  },
};
