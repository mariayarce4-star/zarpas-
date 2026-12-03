import * as THREE from 'three';
import { GameTextureSet } from './textures';

export interface CatRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  tailSegments: THREE.Group[];
  spinTornado: THREE.Group;
  shadowPlane: THREE.Mesh;
}

export interface CartRig {
  root: THREE.Group;
  chassis: THREE.Group;
  wheels: THREE.Group[];
  shieldDome: THREE.Mesh;
  exhaustFlames: THREE.Mesh[];
  katoSeatAnchor: THREE.Object3D;
  lunaSeatAnchor: THREE.Object3D;
}

let _sharedContactGeo: THREE.PlaneGeometry | null = null;
let _sharedContactMat: THREE.MeshBasicMaterial | null = null;
let _sharedStarGeo: THREE.ExtrudeGeometry | null = null;
let _sharedStarMat: THREE.MeshStandardMaterial | null = null;
let _sharedStarHaloGeo: THREE.RingGeometry | null = null;
let _sharedStarHaloMat: THREE.MeshBasicMaterial | null = null;
let _sharedFireCoreGeo: THREE.SphereGeometry | null = null;
let _sharedFireCoreMat: THREE.MeshStandardMaterial | null = null;
let _sharedFireShellGeo: THREE.IcosahedronGeometry | null = null;
let _sharedFireShellMat: THREE.MeshBasicMaterial | null = null;
let _sharedFireAuraGeo: THREE.SphereGeometry | null = null;
let _sharedFireAuraMat: THREE.MeshBasicMaterial | null = null;

export function createContactShadow(textures: GameTextureSet, radius = 1.1): THREE.Mesh {
  if (!_sharedContactGeo) {
    _sharedContactGeo = new THREE.PlaneGeometry(2, 2);
    _sharedContactGeo.rotateX(-Math.PI / 2);
  }
  if (!_sharedContactMat) {
    _sharedContactMat = new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    });
  }
  const mesh = new THREE.Mesh(_sharedContactGeo, _sharedContactMat);
  mesh.scale.setScalar(radius);
  mesh.position.y = 0.03;
  return mesh;
}

export function resetSharedModelCaches() {
  _sharedContactGeo = null;
  _sharedContactMat = null;
  _sharedStarGeo = null;
  _sharedStarMat = null;
  _sharedStarHaloGeo = null;
  _sharedStarHaloMat = null;
  _sharedFireCoreGeo = null;
  _sharedFireCoreMat = null;
  _sharedFireShellGeo = null;
  _sharedFireShellMat = null;
  _sharedFireAuraGeo = null;
  _sharedFireAuraMat = null;
}

export function createCatCharacter(
  variant: 'kato' | 'luna',
  textures: GameTextureSet
): CatRig {
  const isKato = variant === 'kato';
  const root = new THREE.Group();

  const shadowPlane = createContactShadow(textures, 0.95);
  root.add(shadowPlane);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Realistic fur material with strand texture + bump map (fast MeshStandardMaterial)
  const furMat = new THREE.MeshStandardMaterial({
    map: isKato ? textures.katoFurMap : textures.lunaFurMap,
    bumpMap: textures.furBumpMap,
    bumpScale: 0.04,
    roughness: 0.72,
    metalness: 0.0,
    envMapIntensity: 0.65,
  });

  const creamFurMat = new THREE.MeshStandardMaterial({
    color: isKato ? 0xfff3df : 0xffffff,
    bumpMap: textures.furBumpMap,
    bumpScale: 0.03,
    roughness: 0.78,
    envMapIntensity: 0.55,
  });

  // Textured clothing materials (woven fabric + bump)
  const clothesPrimaryMat = new THREE.MeshStandardMaterial({
    map: isKato ? textures.denimMap : textures.jacketFabricMap,
    bumpMap: textures.denimBumpMap,
    bumpScale: 0.035,
    roughness: 0.85,
    metalness: 0.02,
    envMapIntensity: 0.45,
  });

  const clothesSecondaryMat = new THREE.MeshStandardMaterial({
    color: isKato ? 0xdc2626 : 0xf472b6,
    bumpMap: textures.denimBumpMap,
    bumpScale: 0.025,
    roughness: 0.82,
    envMapIntensity: 0.45,
  });

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.85,
    roughness: 0.25,
  });

  const shoeMat = new THREE.MeshStandardMaterial({
    color: isKato ? 0xef4444 : 0xfb7185,
    roughness: 0.55,
    metalness: 0.05,
  });

  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.75,
  });

  // 1. Torso & Textured Outfit (bottom-center pivot at y=0)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.42, 6, 12), furMat);
  torso.position.y = 0.96;
  torso.scale.set(1.05, 1.0, 0.92);
  torso.castShadow = true;
  bodyGroup.add(torso);

  const bellyPatch = new THREE.Mesh(new THREE.SphereGeometry(0.31, 12, 10), creamFurMat);
  bellyPatch.position.set(0, 0.96, 0.14);
  bellyPatch.scale.set(0.85, 1.12, 0.72);
  bodyGroup.add(bellyPatch);

  // Clothing: Kato wears textured denim overalls/shorts; Luna wears textured adventure vest + denim skirt
  if (isKato) {
    const shorts = new THREE.Mesh(
      new THREE.CylinderGeometry(0.41, 0.39, 0.42, 12),
      clothesPrimaryMat
    );
    shorts.position.y = 0.74;
    bodyGroup.add(shorts);

    // Overall straps + brass buttons
    [-0.17, 0.17].forEach((sx) => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.46, 0.42), clothesPrimaryMat);
      strap.position.set(sx, 1.02, 0.02);
      bodyGroup.add(strap);

      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10), brassMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(sx, 0.92, 0.34);
      bodyGroup.add(btn);
    });

    // Red explorer bandana
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.075, 8, 16), clothesSecondaryMat);
    scarf.rotation.x = Math.PI / 2 + 0.15;
    scarf.position.set(0, 1.32, 0.02);
    bodyGroup.add(scarf);
  } else {
    // Luna's textured teal adventure jacket & pleated skirt
    const jacket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.41, 0.46, 12),
      clothesPrimaryMat
    );
    jacket.position.y = 1.04;
    bodyGroup.add(jacket);

    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.49, 0.34, 12),
      new THREE.MeshStandardMaterial({
        map: textures.denimMap,
        bumpMap: textures.denimBumpMap,
        bumpScale: 0.03,
        roughness: 0.85,
        envMapIntensity: 0.45,
      })
    );
    skirt.position.y = 0.72;
    bodyGroup.add(skirt);

    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.07, 8, 16), clothesSecondaryMat);
    scarf.rotation.x = Math.PI / 2 + 0.1;
    scarf.position.set(0, 1.31, 0.02);
    bodyGroup.add(scarf);
  }

  // 2. Expressive Looney-Tunes Cartoon Head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.46, 0.02);
  bodyGroup.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 20), furMat);
  cranium.position.y = 0.28;
  cranium.scale.set(1.12, 0.98, 1.02);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Fluffy cartoon cheek ruffs
  [-0.44, 0.44].forEach((cx) => {
    const cheek = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.28, 8), furMat);
    cheek.position.set(cx, 0.2, 0.05);
    cheek.rotation.z = cx > 0 ? -Math.PI / 2.2 : Math.PI / 2.2;
    headGroup.add(cheek);
  });

  // Cream muzzle puffs
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 14), creamFurMat);
  muzzle.position.set(0, 0.19, 0.34);
  muzzle.scale.set(1.22, 0.78, 0.82);
  headGroup.add(muzzle);

  // Pink cartoon cat nose
  const noseMat = new THREE.MeshStandardMaterial({
    color: isKato ? 0xfb7185 : 0xf43f5e,
    roughness: 0.35,
  });
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.1, 3), noseMat);
  nose.rotation.x = Math.PI / 2;
  nose.rotation.z = Math.PI;
  nose.position.set(0, 0.26, 0.56);
  headGroup.add(nose);

  // Whiskers (3 per side)
  const whiskerMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
  [-1, 1].forEach((side) => {
    [-0.12, 0, 0.12].forEach((ang, idx) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.005, 0.36, 6), whiskerMat);
      w.rotation.z = side * (Math.PI / 2 - ang * 1.4);
      w.position.set(side * 0.34, 0.19 + (idx - 1) * 0.03, 0.42);
      headGroup.add(w);
    });
  });

  // Big Looney Tunes Cartoon Eyes + Brows
  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const irisMat = new THREE.MeshStandardMaterial({
    color: isKato ? 0x16a34a : 0x0ea5e9,
    roughness: 0.25,
  });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 });
  const browMat = new THREE.MeshStandardMaterial({
    color: isKato ? 0x7c2d12 : 0x6d28d9,
    roughness: 0.7,
  });

  [-0.17, 0.17].forEach((ex, idx) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(ex, 0.36, 0.38);
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), scleraMat);
    sclera.scale.set(0.95, 1.25, 0.58);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), irisMat);
    iris.position.set(ex > 0 ? -0.02 : 0.02, -0.01, 0.065);
    iris.scale.set(0.9, 1.15, 0.5);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), pupilMat);
    pupil.position.set(ex > 0 ? -0.02 : 0.02, -0.01, 0.09);
    pupil.scale.set(0.85, 1.1, 0.45);
    eyeGroup.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), scleraMat);
    glint.position.set(ex > 0 ? 0.01 : -0.01, 0.035, 0.11);
    eyeGroup.add(glint);

    // Expressive cartoon eyebrow
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.14, 4, 8), browMat);
    brow.rotation.z = Math.PI / 2 + (idx === 0 ? 0.22 : -0.22);
    brow.position.set(0, 0.19, 0.05);
    eyeGroup.add(brow);

    headGroup.add(eyeGroup);
  });

  // Cat Ears with inner pink ear + ear tufts
  const innerEarMat = new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.65 });
  [-1, 1].forEach((side) => {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.32, 0.66, 0.02);
    earGroup.rotation.z = -side * 0.28;

    const outerEar = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.44, 6), furMat);
    outerEar.castShadow = true;
    earGroup.add(outerEar);

    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 6), innerEarMat);
    innerEar.position.set(0, -0.03, 0.075);
    earGroup.add(innerEar);

    headGroup.add(earGroup);
  });

  // Head fur crest or Luna's star hairclip
  if (isKato) {
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.28, 7), furMat);
    crest.position.set(0, 0.78, 0.08);
    crest.rotation.x = -0.3;
    headGroup.add(crest);
  } else {
    const clip = new THREE.Mesh(new THREE.OctahedronGeometry(0.1, 0), brassMat);
    clip.position.set(-0.28, 0.64, 0.22);
    headGroup.add(clip);
  }

  // 3. Articulated Arms & Paws
  const makeArm = (side: number) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.42, 1.18, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.34, 6, 10), furMat);
    upper.position.y = -0.2;
    upper.castShadow = true;
    armGroup.add(upper);

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), creamFurMat);
    paw.position.y = -0.44;
    paw.scale.set(1.0, 0.9, 1.15);
    armGroup.add(paw);
    return armGroup;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyGroup.add(leftArm, rightArm);

  // 4. Articulated Legs & Textured Sneakers
  const makeLeg = (side: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.2, 0.56, 0);

    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.28, 6, 10), furMat);
    leg.position.y = -0.18;
    leg.castShadow = true;
    legGroup.add(leg);

    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), shoeMat);
    shoe.position.set(0, -0.42, 0.08);
    shoe.scale.set(0.95, 0.72, 1.45);
    shoe.castShadow = true;
    legGroup.add(shoe);

    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.07, 14), soleMat);
    sole.position.set(0, -0.51, 0.08);
    sole.scale.set(0.95, 1.0, 1.45);
    legGroup.add(sole);

    return legGroup;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyGroup.add(leftLeg, rightLeg);

  // 5. Multi-segment Fluffy Curved Tail
  const tailSegments: THREE.Group[] = [];
  let parentTail: THREE.Object3D = bodyGroup;
  for (let i = 0; i < 4; i++) {
    const segGroup = new THREE.Group();
    if (i === 0) {
      segGroup.position.set(0, 0.72, -0.34);
      segGroup.rotation.x = 0.65;
    } else {
      segGroup.position.set(0, 0.24, 0);
      segGroup.rotation.x = -0.25;
    }
    const radius = i === 3 ? 0.12 : 0.09 - i * 0.008;
    const segMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(radius, 0.2, 6, 10),
      i === 3 ? creamFurMat : furMat
    );
    segMesh.position.y = 0.12;
    segMesh.castShadow = true;
    segGroup.add(segMesh);
    parentTail.add(segGroup);
    tailSegments.push(segGroup);
    parentTail = segGroup;
  }

  // 6. Crash-Style Tornado Spin Swirl (hidden unless spinning)
  const spinTornado = new THREE.Group();
  spinTornado.visible = false;
  const swirlMat = new THREE.MeshBasicMaterial({
    color: isKato ? 0xfbbf24 : 0x38bdf8,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75 + i * 0.16, 0.06, 8, 24), swirlMat);
    ring.rotation.x = Math.PI / 2 + (i - 1) * 0.18;
    ring.position.y = 0.65 + i * 0.38;
    spinTornado.add(ring);
  }
  root.add(spinTornado);

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    tailSegments,
    spinTornado,
    shadowPlane,
  };
}

export function createStarCart(textures: GameTextureSet): CartRig {
  const root = new THREE.Group();
  const chassis = new THREE.Group();
  root.add(chassis);

  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.plankBridgeMap,
    roughness: 0.75,
    metalness: 0.08,
  });
  const bodyPaintMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.25,
    metalness: 0.35,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.85,
    roughness: 0.22,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.88,
    metalness: 0.05,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    map: textures.denimMap,
    bumpMap: textures.denimBumpMap,
    bumpScale: 0.03,
    roughness: 0.85,
  });

  // Main wooden-and-lacquer hull (bottom-center pivot)
  const baseHull = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.55, 2.85), woodMat);
  baseHull.position.y = 0.72;
  baseHull.castShadow = true;
  baseHull.receiveShadow = true;
  chassis.add(baseHull);

  // Curved front hood
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.42, 0.85), bodyPaintMat);
  hood.position.set(0, 0.92, -1.05);
  hood.rotation.x = 0.18;
  hood.castShadow = true;
  chassis.add(hood);

  // Brass side trim rails
  [-1.06, 1.06].forEach((sx) => {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.75, 10), brassMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(sx, 0.96, 0);
    chassis.add(rail);
  });

  // Front Brass Bumper
  const bumper = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 10, 20, Math.PI), brassMat);
  bumper.rotation.x = Math.PI / 2;
  bumper.rotation.z = Math.PI;
  bumper.position.set(0, 0.65, -1.2);
  chassis.add(bumper);

  // Twin seats (Kato & Luna sit side by side)
  [-0.48, 0.48].forEach((sx) => {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.72), seatMat);
    cushion.position.set(sx, 0.98, 0.28);
    chassis.add(cushion);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.62, 0.16), seatMat);
    backrest.position.set(sx, 1.25, 0.62);
    backrest.rotation.x = -0.15;
    chassis.add(backrest);
  });

  // Steering Wheel
  const steerCol = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.55, 8), brassMat);
  steerCol.position.set(-0.48, 1.25, -0.35);
  steerCol.rotation.x = -0.6;
  chassis.add(steerCol);

  const steerWheel = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 8, 18), tireMat);
  steerWheel.position.set(-0.48, 1.46, -0.2);
  steerWheel.rotation.x = -0.6;
  chassis.add(steerWheel);

  // Twin Rear Turbo Thrusters + Flame Cones
  const exhaustFlames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
  });
  [-0.55, 0.55].forEach((ex) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.68, 12), brassMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.95, 1.52);
    chassis.add(pipe);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.85, 10), flameMat);
    flame.rotation.x = Math.PI / 2;
    flame.position.set(ex, 0.95, 2.2);
    chassis.add(flame);
    exhaustFlames.push(flame);
  });

  // 4 Spoked Wheels
  const wheels: THREE.Group[] = [];
  const wheelCoords: [number, number][] = [
    [-1.16, -0.95],
    [1.16, -0.95],
    [-1.16, 0.95],
    [1.16, 0.95],
  ];
  wheelCoords.forEach(([wx, wz]) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(wx, 0.44, wz);

    const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.28, 18), tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wGroup.add(tire);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.31, 12), brassMat);
    hub.rotation.z = Math.PI / 2;
    wGroup.add(hub);

    root.add(wGroup);
    wheels.push(wGroup);
  });

  // Star-Deflector Energy Shield Dome
  const shieldGeo = new THREE.SphereGeometry(2.25, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.65);
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.0,
    wireframe: false,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const shieldDome = new THREE.Mesh(shieldGeo, shieldMat);
  shieldDome.position.set(0, 0.95, -0.35);
  shieldDome.rotation.x = -Math.PI / 3;
  root.add(shieldDome);

  // Seat anchors for Kato & Luna
  const katoSeatAnchor = new THREE.Object3D();
  katoSeatAnchor.position.set(-0.48, 0.72, 0.22);
  chassis.add(katoSeatAnchor);

  const lunaSeatAnchor = new THREE.Object3D();
  lunaSeatAnchor.position.set(0.48, 0.72, 0.22);
  chassis.add(lunaSeatAnchor);

  return {
    root,
    chassis,
    wheels,
    shieldDome,
    exhaustFlames,
    katoSeatAnchor,
    lunaSeatAnchor,
  };
}

export function createStarMesh(): THREE.Group {
  const group = new THREE.Group();
  if (!_sharedStarGeo) {
    const shape = new THREE.Shape();
    const spikes = 5;
    const outerR = 0.58;
    const innerR = 0.27;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const angle = (i * Math.PI) / spikes - Math.PI / 2;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();

    _sharedStarGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 1,
    });
    _sharedStarGeo.center();
  }
  if (!_sharedStarMat) {
    _sharedStarMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.55,
      metalness: 0.82,
      roughness: 0.2,
    });
  }
  if (!_sharedStarHaloGeo) {
    _sharedStarHaloGeo = new THREE.RingGeometry(0.62, 0.72, 16);
  }
  if (!_sharedStarHaloMat) {
    _sharedStarHaloMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
  }

  const star = new THREE.Mesh(_sharedStarGeo, _sharedStarMat);
  group.add(star);

  const halo = new THREE.Mesh(_sharedStarHaloGeo, _sharedStarHaloMat);
  group.add(halo);

  return group;
}

export function createFireballMesh(radius = 0.8): THREE.Group {
  const group = new THREE.Group();
  if (!_sharedFireCoreGeo) _sharedFireCoreGeo = new THREE.SphereGeometry(0.65, 12, 10);
  if (!_sharedFireCoreMat) {
    _sharedFireCoreMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xff6a00,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
  }
  if (!_sharedFireShellGeo) _sharedFireShellGeo = new THREE.IcosahedronGeometry(0.92, 1);
  if (!_sharedFireShellMat) {
    _sharedFireShellMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.58,
    });
  }
  if (!_sharedFireAuraGeo) _sharedFireAuraGeo = new THREE.SphereGeometry(1.15, 10, 8);
  if (!_sharedFireAuraMat) {
    _sharedFireAuraMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.25,
    });
  }

  group.add(new THREE.Mesh(_sharedFireCoreGeo, _sharedFireCoreMat));
  group.add(new THREE.Mesh(_sharedFireShellGeo, _sharedFireShellMat));
  group.add(new THREE.Mesh(_sharedFireAuraGeo, _sharedFireAuraMat));
  group.scale.setScalar(radius);
  return group;
}

export function createMeteorMesh(radius: number, textures: GameTextureSet): THREE.Group {
  const group = new THREE.Group();
  const rockGeo = new THREE.IcosahedronGeometry(radius, 1);
  const pos = rockGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = 0.86 + ((Math.sin(vx * 5 + vy * 3) + Math.cos(vz * 4)) * 0.08);
    pos.setXYZ(i, vx * n, vy * n, vz * n);
  }
  rockGeo.computeVertexNormals();

  const rockMat = new THREE.MeshStandardMaterial({
    map: textures.meteorRockMap,
    emissive: 0xdc2626,
    emissiveIntensity: 0.35,
    roughness: 0.85,
    metalness: 0.1,
  });
  const rock = new THREE.Mesh(rockGeo, rockMat);
  group.add(rock);

  const flameTail = new THREE.Mesh(
    new THREE.ConeGeometry(radius * 1.1, radius * 2.4, 8),
    new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.42,
    })
  );
  flameTail.position.y = radius * 1.1;
  group.add(flameTail);

  return group;
}

export function createPropMesh(
  kind: 'palm' | 'totem' | 'crystal' | 'basaltSpire' | 'arch',
  textures: GameTextureSet
): THREE.Group {
  const group = new THREE.Group();

  if (kind === 'palm') {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.88 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.65, side: THREE.DoubleSide });
    for (let i = 0; i < 5; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.28 - i * 0.03, 0.33 - i * 0.03, 1.25, 7), trunkMat);
      seg.position.set(i * 0.14, 0.6 + i * 1.1, 0);
      seg.rotation.z = -0.09 * i;
      group.add(seg);
    }
    const crown = new THREE.Group();
    crown.position.set(0.6, 5.7, 0);
    for (let a = 0; a < 6; a++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.6, 4), leafMat);
      frond.rotation.z = Math.PI / 2.3;
      frond.rotation.y = (a * Math.PI * 2) / 6;
      frond.position.set(Math.cos((a * Math.PI * 2) / 6) * 1.0, 0, Math.sin((a * Math.PI * 2) / 6) * 1.0);
      crown.add(frond);
    }
    group.add(crown);
  } else if (kind === 'totem') {
    const wood = new THREE.MeshStandardMaterial({ map: textures.plankBridgeMap, roughness: 0.8 });
    const gold = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.6, roughness: 0.3 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 3.6, 8), wood);
    base.position.y = 1.8;
    group.add(base);
    const mask = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.9, 0.6), gold);
    mask.position.set(0, 2.7, 0.45);
    group.add(mask);
  } else if (kind === 'crystal') {
    const crysMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.45,
      roughness: 0.15,
      metalness: 0.3,
    });
    const main = new THREE.Mesh(new THREE.ConeGeometry(0.85, 4.4, 6), crysMat);
    main.position.y = 2.2;
    group.add(main);
    const side = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.8, 6), crysMat);
    side.position.set(0.7, 1.3, 0.3);
    side.rotation.z = -0.35;
    group.add(side);
  } else if (kind === 'basaltSpire') {
    const rockMat = new THREE.MeshStandardMaterial({
      map: textures.meteorRockMap,
      roughness: 0.85,
    });
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.3, 6.2, 6), rockMat);
    spire.position.y = 3.1;
    group.add(spire);
  } else {
    // Dimensional Arch (Cart Station / Checkpoint)
    const archMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.78, roughness: 0.25 });
    [-4.3, 4.3].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 5.2, 8), archMat);
      pillar.position.set(px, 2.6, 0);
      group.add(pillar);
    });
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.65, 0.8), archMat);
    topBar.position.set(0, 5.3, 0);
    group.add(topBar);
  }

  return group;
}

export function createPortalMesh(): THREE.Group {
  const group = new THREE.Group();
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    metalness: 0.88,
    roughness: 0.2,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.28, 14, 36), ringMat);
  ring.position.y = 3.0;
  group.add(ring);

  const vortexMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
  });
  const vortex = new THREE.Mesh(new THREE.CircleGeometry(2.6, 28), vortexMat);
  vortex.position.y = 3.0;
  group.add(vortex);

  return group;
}
