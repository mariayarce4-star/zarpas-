import * as THREE from 'three';

export interface GameTextureSet {
  katoFurMap: THREE.CanvasTexture;
  lunaFurMap: THREE.CanvasTexture;
  furBumpMap: THREE.CanvasTexture;
  denimMap: THREE.CanvasTexture;
  denimBumpMap: THREE.CanvasTexture;
  jacketFabricMap: THREE.CanvasTexture;
  woodCrateMap: THREE.CanvasTexture;
  bounceCrateMap: THREE.CanvasTexture;
  cartCrateMap: THREE.CanvasTexture;
  jungleGroundMap: THREE.CanvasTexture;
  volcanoGroundMap: THREE.CanvasTexture;
  galaxyGroundMap: THREE.CanvasTexture;
  plankBridgeMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  meteorRockMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createFurTexture(
  baseHex: string,
  stripeHex: string,
  highlightHex: string,
  maxAniso: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle tabby/calico bands
  for (let y = 0; y < 256; y += 32) {
    const grad = ctx.createLinearGradient(0, y, 0, y + 22);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, stripeHex);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, 256, 22);
  }
  ctx.globalAlpha = 1;

  // Fine directional fur strands for tactile look
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 2800; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const len = 5 + rand() * 8;
    const tilt = (rand() - 0.5) * 2.2;
    const pick = rand();
    ctx.strokeStyle = pick > 0.65 ? highlightHex : pick > 0.28 ? baseHex : stripeHex;
    ctx.globalAlpha = 0.38 + rand() * 0.45;
    ctx.lineWidth = 1 + rand() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + tilt, y + len);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return finalizeTexture(c, maxAniso, true);
}

function createFurBumpTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 3000; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const len = 5 + rand() * 8;
    const v = Math.floor(90 + rand() * 155);
    ctx.strokeStyle = `rgb(${v},${v},${v})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.5) * 1.8, y + len);
    ctx.stroke();
  }
  return finalizeTexture(c, maxAniso, false);
}

function createFabricTexture(
  baseColor: string,
  weaveColor: string,
  stitchColor: string,
  isDenim: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);

  // Diagonal twill / denim weave
  ctx.strokeStyle = weaveColor;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.26;
  for (let i = -256; i < 512; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
    if (!isDenim) {
      ctx.beginPath();
      ctx.moveTo(i + 256, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 0.16;
  for (let y = 0; y < 256; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? '#ffffff' : '#000000';
    ctx.fillRect(0, y, 256, 1);
  }
  ctx.globalAlpha = 1;

  // Tailored seam stitching lines
  ctx.strokeStyle = stitchColor;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.strokeRect(10, 10, 236, 236);
  ctx.setLineDash([]);

  return finalizeTexture(c, maxAniso, true, 2, 2);
}

function createFabricBump(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#7c7c7c';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#b8b8b8';
  ctx.lineWidth = 2;
  for (let i = -256; i < 512; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
  }
  return finalizeTexture(c, maxAniso, false, 2, 2);
}

function createCrateTexture(
  kind: 'wood' | 'bounce' | 'cart',
  maxAniso: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const bg = kind === 'cart' ? '#f59e0b' : kind === 'bounce' ? '#2563eb' : '#b4692c';
  const border = kind === 'cart' ? '#78350f' : kind === 'bounce' ? '#1e3a8a' : '#6c3812';
  const plank = kind === 'cart' ? '#fbbf24' : kind === 'bounce' ? '#3b82f6' : '#cf7f3a';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal wood planks
  for (let y = 0; y < 256; y += 64) {
    ctx.fillStyle = plank;
    ctx.fillRect(14, y + 4, 228, 56);
    ctx.strokeStyle = border;
    ctx.lineWidth = 3;
    ctx.strokeRect(14, y + 4, 228, 56);
  }

  // Diagonal brace
  ctx.strokeStyle = border;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(22, 22);
  ctx.lineTo(234, 234);
  ctx.stroke();

  // Outer wooden frame
  ctx.strokeStyle = border;
  ctx.lineWidth = 24;
  ctx.strokeRect(12, 12, 232, 232);

  // Corner brass rivets
  const corners = [
    [22, 22],
    [234, 22],
    [22, 234],
    [234, 234],
  ];
  corners.forEach(([cx, cy]) => {
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();
  });

  // Center emblem
  ctx.save();
  ctx.translate(128, 128);
  ctx.fillStyle = '#fffbeb';
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 5;
  ctx.font = 'bold 86px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const glyph = kind === 'cart' ? '⚡' : kind === 'bounce' ? '▲' : '★';
  ctx.strokeText(glyph, 0, 4);
  ctx.fillText(glyph, 0, 4);
  ctx.restore();

  return finalizeTexture(c, maxAniso, true);
}

function createGroundTexture(style: 'jungle' | 'volcano' | 'galaxy', maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  if (style === 'jungle') {
    ctx.fillStyle = '#3f7d2b';
    ctx.fillRect(0, 0, 512, 512);
    // Warm sunlit stone path down the middle + lush grass edges
    ctx.fillStyle = '#c49a6c';
    ctx.fillRect(88, 0, 336, 512);
    // Paving stone tiles
    ctx.strokeStyle = '#8b6239';
    ctx.lineWidth = 4;
    for (let y = 0; y < 512; y += 64) {
      for (let x = 96; x < 410; x += 80) {
        const offset = (y / 64) % 2 === 0 ? 0 : 20;
        ctx.fillStyle = (x + y) % 128 === 0 ? '#d2aa7d' : '#b88c5e';
        ctx.fillRect(x + offset, y + 4, 72, 54);
        ctx.strokeRect(x + offset, y + 4, 72, 54);
      }
    }
    // Grass tufts along borders
    for (let y = 0; y < 512; y += 24) {
      ctx.fillStyle = '#5bb338';
      ctx.beginPath();
      ctx.arc(78, y, 16, 0, Math.PI * 2);
      ctx.arc(434, y + 10, 16, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'volcano') {
    ctx.fillStyle = '#292228';
    ctx.fillRect(0, 0, 512, 512);
    // Basalt blocks + glowing magma seams
    ctx.strokeStyle = '#ff5a1f';
    ctx.lineWidth = 3;
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        ctx.fillStyle = (x + y) % 128 === 0 ? '#3a2d34' : '#2e242a';
        ctx.fillRect(x + 3, y + 3, 58, 58);
        if ((x * 3 + y) % 192 === 0) {
          ctx.strokeRect(x + 3, y + 3, 58, 58);
        }
      }
    }
    // Heat edge rails
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(0, 0, 22, 512);
    ctx.fillRect(490, 0, 22, 512);
  } else {
    ctx.fillStyle = '#1d1b4b';
    ctx.fillRect(0, 0, 512, 512);
    // Starlight crystal grid
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        ctx.fillStyle = (x + y) % 128 === 0 ? '#2e2a6f' : '#242159';
        ctx.fillRect(x + 2, y + 2, 60, 60);
        ctx.strokeRect(x + 2, y + 2, 60, 60);
      }
    }
    // Glowing gold trim lines
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(20, 0, 10, 512);
    ctx.fillRect(482, 0, 10, 512);
  }
  return finalizeTexture(c, maxAniso, true, 1, 4);
}

function createPlankBridgeTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#7c4a21';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? '#a1622e' : '#8f5526';
    ctx.fillRect(4, y + 2, 248, 26);
    ctx.fillStyle = '#3b210d';
    ctx.fillRect(0, y + 28, 256, 4);
  }
  // Rope rails
  ctx.fillStyle = '#d9b382';
  ctx.fillRect(10, 0, 12, 256);
  ctx.fillRect(234, 0, 12, 256);
  return finalizeTexture(c, maxAniso, true, 1, 3);
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(8, 10, 18, 0.72)');
  grad.addColorStop(0.55, 'rgba(8, 10, 18, 0.32)');
  grad.addColorStop(1, 'rgba(8, 10, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createMeteorTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#3b1d1a';
  ctx.fillRect(0, 0, 256, 256);
  // Magma veins
  ctx.strokeStyle = '#ff6a00';
  ctx.lineWidth = 5;
  for (let i = 0; i < 18; i++) {
    ctx.beginPath();
    const sx = (i * 47) % 256;
    const sy = (i * 83) % 256;
    ctx.moveTo(sx, sy);
    ctx.lineTo((sx + 55) % 256, (sy + 38) % 256);
    ctx.stroke();
  }
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath();
    const sx = (i * 67) % 256;
    const sy = (i * 39) % 256;
    ctx.moveTo(sx, sy);
    ctx.lineTo((sx + 30) % 256, (sy + 24) % 256);
    ctx.stroke();
  }
  return finalizeTexture(c, maxAniso, true);
}

export function createGameTextures(maxAnisotropy: number): GameTextureSet {
  const katoFurMap = createFurTexture('#f97316', '#9a3412', '#fed7aa', maxAnisotropy);
  const lunaFurMap = createFurTexture('#f5ede2', '#c4b5fd', '#ffffff', maxAnisotropy);
  const furBumpMap = createFurBumpTexture(maxAnisotropy);
  const denimMap = createFabricTexture('#1d4ed8', '#60a5fa', '#fbbf24', true, maxAnisotropy);
  const denimBumpMap = createFabricBump(maxAnisotropy);
  const jacketFabricMap = createFabricTexture('#0f766e', '#5eead4', '#fda4af', false, maxAnisotropy);
  const woodCrateMap = createCrateTexture('wood', maxAnisotropy);
  const bounceCrateMap = createCrateTexture('bounce', maxAnisotropy);
  const cartCrateMap = createCrateTexture('cart', maxAnisotropy);
  const jungleGroundMap = createGroundTexture('jungle', maxAnisotropy);
  const volcanoGroundMap = createGroundTexture('volcano', maxAnisotropy);
  const galaxyGroundMap = createGroundTexture('galaxy', maxAnisotropy);
  const plankBridgeMap = createPlankBridgeTexture(maxAnisotropy);
  const contactShadowMap = createContactShadowTexture();
  const meteorRockMap = createMeteorTexture(maxAnisotropy);

  const all = [
    katoFurMap,
    lunaFurMap,
    furBumpMap,
    denimMap,
    denimBumpMap,
    jacketFabricMap,
    woodCrateMap,
    bounceCrateMap,
    cartCrateMap,
    jungleGroundMap,
    volcanoGroundMap,
    galaxyGroundMap,
    plankBridgeMap,
    contactShadowMap,
    meteorRockMap,
  ];

  return {
    katoFurMap,
    lunaFurMap,
    furBumpMap,
    denimMap,
    denimBumpMap,
    jacketFabricMap,
    woodCrateMap,
    bounceCrateMap,
    cartCrateMap,
    jungleGroundMap,
    volcanoGroundMap,
    galaxyGroundMap,
    plankBridgeMap,
    contactShadowMap,
    meteorRockMap,
    dispose: () => all.forEach((t) => t.dispose()),
  };
}
