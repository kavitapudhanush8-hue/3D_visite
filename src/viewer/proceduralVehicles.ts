import * as THREE from 'three';
import { ComponentPart, ModelLoadReport, VehicleDefinition } from '../types/vehicle';

const PALETTE = {
  metal: 0x9ab3c2,
  alloyDark: 0x2a3b47,
  bright: 0x28d9ff,
  dark: 0x14222e,
  carbon: 0x101820,
  rubber: 0x0e141b,
  body: 0x117fa8,
  bodyAccent: 0x18a8d8,
  engine: 0x627a89,
  goldFork: 0xc29e57,
  light: 0x9cf0ff,
  tailRed: 0xff3b5c,
  rotor: 0xc6d8e3,
  caliper: 0x26bfe8,
};

interface MaterialOptions {
  metalness?: number;
  roughness?: number;
  transparent?: boolean;
  opacity?: number;
  wireframe?: boolean;
  emissive?: number;
  emissiveIntensity?: number;
  depthWrite?: boolean;
}

function makeMaterial(color: number, opts: MaterialOptions = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: opts.metalness ?? 0.58,
    roughness: opts.roughness ?? 0.34,
    transparent: Boolean(opts.transparent),
    opacity: opts.opacity ?? 1,
    wireframe: Boolean(opts.wireframe),
    emissive: opts.emissive ?? 0,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    depthWrite: opts.depthWrite ?? true,
  });
}

function addTube(
  a: [number, number, number],
  b: [number, number, number],
  radius: number,
  material: THREE.Material,
  group: THREE.Group,
  radialSegments = 12
): THREE.Mesh {
  const v1 = new THREE.Vector3(...a);
  const v2 = new THREE.Vector3(...b);
  const delta = v2.clone().sub(v1);
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, delta.length(), radialSegments),
    material
  );
  mesh.position.copy(v1).add(v2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  group.add(mesh);
  return mesh;
}

function addCurvedTube(
  points: Array<[number, number, number]>,
  radius: number,
  material: THREE.Material,
  group: THREE.Group,
  tubularSegments = 28,
  radialSegments = 10
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(...p))
  );
  const geom = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  const mesh = new THREE.Mesh(geom, material);
  group.add(mesh);
  return mesh;
}

function addCylinderBetween(
  a: [number, number, number],
  b: [number, number, number],
  r1: number,
  r2: number,
  material: THREE.Material,
  group: THREE.Group
): THREE.Mesh {
  const v1 = new THREE.Vector3(...a);
  const v2 = new THREE.Vector3(...b);
  const delta = v2.clone().sub(v1);
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(r2, r1, delta.length(), 18),
    material
  );
  mesh.position.copy(v1).add(v2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  group.add(mesh);
  return mesh;
}

function addExtrudedProfile(
  coords: Array<[number, number]>,
  depth: number,
  material: THREE.Material,
  group: THREE.Group,
  opts: { bevelThickness?: number; bevelSize?: number; zOffset?: number; pos?: [number, number, number]; rotY?: number } = {}
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(coords[0][0], coords[0][1]);
  for (let i = 1; i < coords.length; i++) {
    shape.lineTo(coords[i][0], coords[i][1]);
  }
  shape.closePath();

  const bevelThickness = opts.bevelThickness ?? 0.04;
  const bevelSize = opts.bevelSize ?? 0.035;
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelThickness > 0,
    bevelSegments: 3,
    steps: 1,
    bevelSize,
    bevelThickness,
  });
  geom.translate(0, 0, -depth / 2 + (opts.zOffset ?? 0));
  const mesh = new THREE.Mesh(geom, material);
  if (opts.pos) mesh.position.set(...opts.pos);
  if (opts.rotY) mesh.rotation.y = opts.rotY;
  group.add(mesh);
  return mesh;
}

function addBox(
  pos: [number, number, number],
  size: [number, number, number],
  material: THREE.Material,
  group: THREE.Group,
  rotZ = 0,
  rotX = 0
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...pos);
  mesh.rotation.z = rotZ;
  mesh.rotation.x = rotX;
  group.add(mesh);
  return mesh;
}

function createSportTireGeometry(outerR: number, rimR: number, width: number): THREE.LatheGeometry {
  const halfW = width * 0.5;
  const midR = rimR + (outerR - rimR) * 0.65;
  // Profile in XY (X = radius from axle, Y = axial half-width), Lathe rotates around Y axis.
  const pts = [
    new THREE.Vector2(rimR, -halfW * 0.72),
    new THREE.Vector2(midR, -halfW),
    new THREE.Vector2(outerR * 0.96, -halfW * 0.58),
    new THREE.Vector2(outerR, 0),
    new THREE.Vector2(outerR * 0.96, halfW * 0.58),
    new THREE.Vector2(midR, halfW),
    new THREE.Vector2(rimR, halfW * 0.72),
  ];
  const geom = new THREE.LatheGeometry(pts, 44);
  geom.rotateX(Math.PI / 2); // Align wheel axis along Z
  return geom;
}

function createPartGroups(
  parts: ComponentPart[],
  root: THREE.Group
): Record<string, THREE.Group> {
  const groups: Record<string, THREE.Group> = {};
  parts.forEach((part) => {
    const g = new THREE.Group();
    g.name = part.name;
    g.userData.partId = part.id;
    g.userData.basePosition = g.position.clone();
    groups[part.id] = g;
    root.add(g);
  });
  return groups;
}

function buildSportbikeWheel(
  group: THREE.Group,
  x: number,
  y: number,
  width: number,
  outerR: number,
  rimR: number,
  tireMat: THREE.Material,
  rimMat: THREE.Material,
  hubMat: THREE.Material,
  isRear: boolean
): void {
  const tire = new THREE.Mesh(createSportTireGeometry(outerR, rimR, width), tireMat);
  tire.position.set(x, y, 0);
  group.add(tire);

  const rimLip = new THREE.Mesh(new THREE.TorusGeometry(rimR, 0.032, 12, 42), rimMat);
  rimLip.rotation.y = Math.PI / 2;
  rimLip.position.set(x, y, 0);
  group.add(rimLip);

  addCylinderBetween([x, y, -width * 0.34], [x, y, width * 0.34], 0.1, 0.1, hubMat, group);

  // 5 twin-Y alloy spokes
  for (let i = 0; i < 5; i++) {
    const baseA = (i * Math.PI * 2) / 5;
    [-0.14, 0.14].forEach((spread) => {
      const a = baseA + spread;
      addTube(
        [x + Math.cos(baseA) * 0.09, y + Math.sin(baseA) * 0.09, 0],
        [x + Math.cos(a) * (rimR - 0.02), y + Math.sin(a) * (rimR - 0.02), 0],
        0.016,
        rimMat,
        group,
        8
      );
    });
  }

  if (isRear) {
    const sprocket = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.19, 0.02, 24),
      rimMat
    );
    sprocket.rotation.x = Math.PI / 2;
    sprocket.position.set(x, y, -width * 0.44);
    group.add(sprocket);
  }
}

function buildMotorcycleGeometry(groups: Record<string, THREE.Group>): void {
  const tireMat = makeMaterial(PALETTE.rubber, { roughness: 0.85, metalness: 0.12 });
  const rimMat = makeMaterial(PALETTE.metal, { metalness: 0.78, roughness: 0.24 });
  const alloyMat = makeMaterial(PALETTE.alloyDark, { metalness: 0.72, roughness: 0.3 });
  const cyanMat = makeMaterial(PALETTE.bright, { metalness: 0.65, roughness: 0.25 });
  const frameMat = makeMaterial(PALETTE.metal, { metalness: 0.75, roughness: 0.28 });
  const bodyMat = makeMaterial(PALETTE.body, { metalness: 0.72, roughness: 0.2 });
  const accentBodyMat = makeMaterial(PALETTE.bodyAccent, { metalness: 0.68, roughness: 0.24 });
  const seatMat = makeMaterial(0x16222c, { roughness: 0.88, metalness: 0.08 });
  const engineMat = makeMaterial(PALETTE.engine, { metalness: 0.68, roughness: 0.32 });
  const darkMat = makeMaterial(PALETTE.dark, { metalness: 0.45, roughness: 0.5 });
  const carbonMat = makeMaterial(PALETTE.carbon, { metalness: 0.35, roughness: 0.42 });
  const goldMat = makeMaterial(PALETTE.goldFork, { metalness: 0.82, roughness: 0.2 });
  const rotorMat = makeMaterial(PALETTE.rotor, { metalness: 0.85, roughness: 0.2 });
  const caliperMat = makeMaterial(PALETTE.caliper, { metalness: 0.7, roughness: 0.28 });
  const glassMat = makeMaterial(PALETTE.light, {
    metalness: 0.1,
    roughness: 0.1,
    emissive: 0x25bfff,
    emissiveIntensity: 0.9,
  });
  const windscreenMat = makeMaterial(0x52c4e8, {
    metalness: 0.1,
    roughness: 0.08,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const tailMat = makeMaterial(PALETTE.tailRed, {
    emissive: 0xd91c3c,
    emissiveIntensity: 0.85,
  });

  // Wheels (17-inch sportbike stance, wheelbase ~2.92 units)
  buildSportbikeWheel(groups.frontWheel, 1.46, 0.64, 0.24, 0.64, 0.44, tireMat, rimMat, cyanMat, false);
  buildSportbikeWheel(groups.rearWheel, -1.46, 0.66, 0.34, 0.66, 0.44, tireMat, rimMat, cyanMat, true);

  // Braking system: twin front drilled rotors + radial calipers, rear disc + caliper
  const br = groups.brakingSystem;
  [-0.145, 0.145].forEach((z) => {
    const fRotor = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.34, 32), rotorMat);
    fRotor.material.side = THREE.DoubleSide;
    fRotor.position.set(1.46, 0.64, z);
    br.add(fRotor);
    addBox([1.22, 0.79, z + (z > 0 ? 0.015 : -0.015)], [0.11, 0.16, 0.06], caliperMat, br, 0.55);
  });
  const rRotor = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.24, 28), rotorMat);
  rRotor.position.set(-1.46, 0.66, 0.19);
  br.add(rRotor);
  addBox([-1.32, 0.82, 0.2], [0.1, 0.12, 0.055], caliperMat, br, -0.4);

  // Main twin-spar & trellis perimeter frame + rear subframe
  const fr = groups.frame;
  [-0.22, 0.22].forEach((z) => {
    addCurvedTube(
      [
        [0.95, 1.56, z * 0.45],
        [0.45, 1.48, z],
        [-0.28, 1.32, z * 0.95],
        [-0.58, 0.86, z * 0.85],
      ],
      0.048,
      frameMat,
      fr
    );
    addTube([0.92, 1.44, z * 0.45], [0.22, 1.15, z * 0.92], 0.032, cyanMat, fr);
    addTube([0.22, 1.15, z * 0.92], [-0.52, 0.86, z * 0.85], 0.036, frameMat, fr);
    // Rear trellis subframe
    addTube([-0.32, 1.32, z * 0.85], [-1.32, 1.56, z * 0.55], 0.028, alloyMat, fr);
    addTube([-0.58, 0.9, z * 0.85], [-1.05, 1.48, z * 0.6], 0.024, alloyMat, fr);
  });
  // Steering head tube
  addCylinderBetween([0.92, 1.42, 0], [1.04, 1.68, 0], 0.075, 0.075, alloyMat, fr);

  // Gull-wing sculpted swingarm
  const sw = groups.swingarm;
  [-0.19, 0.19].forEach((z) => {
    addExtrudedProfile(
      [
        [-0.56, 0.88],
        [-0.56, 0.74],
        [-1.48, 0.6],
        [-1.48, 0.7],
        [-0.95, 0.82],
      ],
      0.055,
      alloyMat,
      sw,
      { bevelThickness: 0.012, bevelSize: 0.01, zOffset: z }
    );
  });
  addBox([-0.74, 0.8, 0], [0.24, 0.12, 0.36], cyanMat, sw);

  // Detailed multi-cylinder sport engine + crankcase + radiator
  const en = groups.engine;
  // Crankcase & gearbox housing
  addBox([-0.08, 0.86, 0], [0.68, 0.34, 0.52], alloyMat, en);
  addCylinderBetween([-0.15, 0.82, 0.25], [-0.15, 0.82, 0.33], 0.15, 0.14, darkMat, en);
  addCylinderBetween([0.08, 0.88, -0.25], [0.08, 0.88, -0.32], 0.12, 0.12, cyanMat, en);
  // Forward-canted cylinder block + finned head
  addBox([0.1, 1.12, 0], [0.42, 0.34, 0.48], engineMat, en, -0.22);
  addBox([0.14, 1.29, 0], [0.44, 0.09, 0.5], darkMat, en, -0.22);
  for (let i = 0; i < 4; i++) {
    addBox([0.1 + i * 0.02, 1.04 + i * 0.055, 0.255], [0.38, 0.018, 0.025], frameMat, en, -0.22);
  }
  // Curved front radiator + cooling core
  addBox([0.62, 1.05, 0], [0.09, 0.42, 0.48], darkMat, en, -0.26);
  addBox([0.66, 1.05, 0], [0.02, 0.36, 0.42], frameMat, en, -0.26);

  // Swept 4-into-1 exhaust header + underbelly collector + angled muffler
  const ex = groups.exhaust;
  [-0.14, 0.14].forEach((z) => {
    addCurvedTube(
      [
        [0.24, 1.08, z],
        [0.44, 0.84, z * 1.15],
        [0.26, 0.52, z * 0.85],
        [-0.18, 0.48, 0.16],
      ],
      0.036,
      rimMat,
      ex
    );
  });
  addCurvedTube(
    [
      [-0.18, 0.48, 0.18],
      [-0.48, 0.5, 0.24],
      [-0.95, 0.72, 0.27],
    ],
    0.055,
    rimMat,
    ex
  );
  addCylinderBetween([-0.72, 0.58, 0.26], [-1.18, 0.84, 0.29], 0.075, 0.095, carbonMat, ex);
  addCylinderBetween([-1.18, 0.84, 0.29], [-1.24, 0.88, 0.295], 0.088, 0.072, cyanMat, ex);

  // Sculpted sportbike fuel tank + side cowls
  const tk = groups.tank;
  addExtrudedProfile(
    [
      [-0.36, 1.38],
      [0.05, 1.42],
      [0.48, 1.56],
      [0.58, 1.72],
      [0.25, 1.84],
      [-0.22, 1.74],
      [-0.42, 1.5],
    ],
    0.48,
    bodyMat,
    tk,
    { bevelThickness: 0.08, bevelSize: 0.06 }
  );
  // Side aerodynamic fairings
  [-0.27, 0.27].forEach((z) => {
    addExtrudedProfile(
      [
        [0.2, 1.16],
        [0.78, 1.02],
        [1.12, 1.42],
        [0.92, 1.66],
        [0.42, 1.54],
      ],
      0.05,
      accentBodyMat,
      tk,
      { bevelThickness: 0.025, bevelSize: 0.02, zOffset: z }
    );
  });
  // Fuel cap accent
  addCylinderBetween([0.16, 1.84, 0], [0.16, 1.88, 0], 0.07, 0.07, rimMat, tk);

  // Stepped sport saddle + sculpted tail cowl + LED taillight
  const st = groups.seat;
  addExtrudedProfile(
    [
      [-0.94, 1.44],
      [-0.42, 1.38],
      [-0.36, 1.47],
      [-0.78, 1.52],
    ],
    0.34,
    seatMat,
    st,
    { bevelThickness: 0.03, bevelSize: 0.03 }
  );
  addExtrudedProfile(
    [
      [-1.56, 1.68],
      [-0.94, 1.46],
      [-0.86, 1.6],
      [-1.38, 1.76],
    ],
    0.32,
    bodyMat,
    st,
    { bevelThickness: 0.04, bevelSize: 0.03 }
  );
  addBox([-1.54, 1.68, 0], [0.06, 0.05, 0.22], tailMat, st, -0.2);

  // Inverted USD front fork + triple clamps + front mudguard
  const fk = groups.fork;
  [-0.16, 0.16].forEach((z) => {
    addCylinderBetween([1.0, 1.68, z], [1.24, 1.14, z], 0.046, 0.046, goldMat, fk);
    addCylinderBetween([1.24, 1.14, z], [1.46, 0.64, z], 0.034, 0.034, rimMat, fk);
  });
  addBox([0.99, 1.66, 0], [0.12, 0.045, 0.42], alloyMat, fk, -0.4);
  addBox([1.1, 1.42, 0], [0.12, 0.05, 0.42], alloyMat, fk, -0.4);
  // Front fender arching over wheel
  addCurvedTube(
    [
      [1.12, 1.14, 0],
      [1.46, 1.32, 0],
      [1.78, 1.15, 0],
    ],
    0.11,
    carbonMat,
    fk,
    18,
    8
  );

  // Clip-on handlebars + levers + bar-end mirrors + TFT dash
  const hb = groups.handlebar;
  [-1, 1].forEach((side) => {
    addTube([0.98, 1.68, side * 0.16], [0.88, 1.64, side * 0.46], 0.025, alloyMat, hb);
    addTube([0.9, 1.645, side * 0.33], [0.87, 1.635, side * 0.49], 0.034, carbonMat, hb);
    addTube([0.96, 1.63, side * 0.36], [0.99, 1.61, side * 0.48], 0.01, rimMat, hb);
    // Stalk mirror
    addTube([1.02, 1.72, side * 0.22], [1.14, 1.9, side * 0.36], 0.012, alloyMat, hb);
    addBox([1.14, 1.92, side * 0.39], [0.06, 0.07, 0.11], carbonMat, hb);
  });
  // TFT dash screen
  addBox([1.08, 1.72, 0], [0.05, 0.1, 0.18], glassMat, hb, -0.5);

  // Monoshock rear suspension with helical spring
  const rs = groups.rearSuspension;
  addCylinderBetween([-0.58, 1.24, 0], [-0.88, 0.82, 0], 0.048, 0.042, goldMat, rs);
  const coilPts: Array<[number, number, number]> = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const ang = t * Math.PI * 10;
    const cx = -0.62 - t * 0.22;
    const cy = 1.18 - t * 0.32;
    coilPts.push([cx + Math.cos(ang) * 0.065, cy, Math.sin(ang) * 0.065]);
  }
  addCurvedTube(coilPts, 0.015, cyanMat, rs, 40, 6);

  // Aggressive twin-LED front cowl + windscreen
  const hd = groups.headlight;
  addExtrudedProfile(
    [
      [0.86, 1.56],
      [1.26, 1.46],
      [1.42, 1.6],
      [1.18, 1.76],
    ],
    0.34,
    bodyMat,
    hd,
    { bevelThickness: 0.03, bevelSize: 0.025 }
  );
  [-0.1, 0.1].forEach((z) => {
    addBox([1.34, 1.6, z], [0.05, 0.05, 0.11], glassMat, hd, -0.25);
  });
  addBox([1.06, 1.84, 0], [0.28, 0.04, 0.28], windscreenMat, hd, 0.62);
}

function buildCarGeometry(groups: Record<string, THREE.Group>): void {
  const tireMat = makeMaterial(PALETTE.rubber, { roughness: 0.85, metalness: 0.12 });
  const rimMat = makeMaterial(PALETTE.metal, { metalness: 0.8, roughness: 0.22 });
  const cyanMat = makeMaterial(PALETTE.bright, { metalness: 0.65, roughness: 0.25 });
  const frameMat = makeMaterial(PALETTE.metal, { metalness: 0.72, roughness: 0.3 });
  const bodyMat = makeMaterial(PALETTE.body, { metalness: 0.76, roughness: 0.18 });
  const carbonMat = makeMaterial(PALETTE.carbon, { metalness: 0.38, roughness: 0.4 });
  const engineMat = makeMaterial(PALETTE.engine, { metalness: 0.68, roughness: 0.3 });
  const darkMat = makeMaterial(PALETTE.dark);
  const rotorMat = makeMaterial(PALETTE.rotor, { metalness: 0.85, roughness: 0.2 });
  const caliperMat = makeMaterial(PALETTE.caliper, { metalness: 0.72, roughness: 0.25 });
  const canopyMat = makeMaterial(0x52c4e8, {
    metalness: 0.2,
    roughness: 0.08,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const glassMat = makeMaterial(PALETTE.light, {
    metalness: 0.1,
    roughness: 0.12,
    emissive: 0x25bfff,
    emissiveIntensity: 0.9,
  });
  const tailMat = makeMaterial(PALETTE.tailRed, {
    emissive: 0xd91c3c,
    emissiveIntensity: 0.85,
  });

  // Skateboard structural chassis
  const ch = groups.chassis;
  addBox([0, 0.34, 0], [3.8, 0.08, 1.56], frameMat, ch);
  [-0.74, 0.74].forEach((z) => {
    addTube([-1.95, 0.38, z], [1.95, 0.38, z], 0.05, cyanMat, ch);
  });

  // Underfloor battery pack with cooling cells
  const bat = groups.batteryPack;
  addBox([0, 0.28, 0], [2.25, 0.14, 1.36], darkMat, bat);
  for (let i = -4; i <= 4; i++) {
    addBox([i * 0.24, 0.37, 0], [0.16, 0.035, 1.24], cyanMat, bat);
  }

  // Front & rear e-axle drive units
  addBox([1.42, 0.46, 0], [0.46, 0.34, 0.66], engineMat, groups.frontDrive);
  addBox([-1.42, 0.46, 0], [0.54, 0.38, 0.74], engineMat, groups.rearDrive);

  // 4 Sport GT wheels with curved tire profiles & multi-spoke rims
  const wheelCoords: Array<[THREE.Group, number, number]> = [
    [groups.frontWheels, 1.42, -0.95],
    [groups.frontWheels, 1.42, 0.95],
    [groups.rearWheels, -1.42, -0.95],
    [groups.rearWheels, -1.42, 0.95],
  ];
  wheelCoords.forEach(([grp, x, z]) => {
    const tire = new THREE.Mesh(createSportTireGeometry(0.42, 0.28, 0.26), tireMat);
    tire.position.set(x, 0.44, z);
    grp.add(tire);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.028, 10, 32), rimMat);
    rim.position.set(x, 0.44, z);
    grp.add(rim);
    addCylinderBetween([x, 0.44, z - 0.08], [x, 0.44, z + 0.08], 0.08, 0.08, cyanMat, grp);
    for (let s = 0; s < 7; s++) {
      const a = (s * Math.PI * 2) / 7;
      addTube(
        [x, 0.44, z],
        [x + Math.cos(a) * 0.27, 0.44 + Math.sin(a) * 0.27, z],
        0.015,
        rimMat,
        grp,
        8
      );
    }
  });

  // Double-wishbone & multi-link suspension
  [-0.82, 0.82].forEach((z) => {
    addTube([1.42, 0.44, z * 0.5], [1.42, 0.44, z], 0.036, cyanMat, groups.frontSuspension);
    addTube([1.26, 0.42, z * 0.5], [1.42, 0.76, z * 0.75], 0.032, frameMat, groups.frontSuspension);
    addTube([-1.42, 0.44, z * 0.5], [-1.42, 0.44, z], 0.036, cyanMat, groups.rearSuspension);
    addTube([-1.26, 0.42, z * 0.5], [-1.42, 0.76, z * 0.75], 0.032, frameMat, groups.rearSuspension);
  });

  // Drilled discs & calipers at 4 corners
  [
    [1.42, -0.86],
    [1.42, 0.86],
    [-1.42, -0.86],
    [-1.42, 0.86],
  ].forEach(([x, z]) => {
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.035, 24), rotorMat);
    rotor.rotation.x = Math.PI / 2;
    rotor.position.set(x, 0.44, z);
    groups.brakingSystem.add(rotor);
    addBox([x - 0.14, 0.54, z], [0.09, 0.13, 0.06], caliperMat, groups.brakingSystem, 0.35);
  });

  // Steering rack, column & flat-bottom sport steering wheel
  const st = groups.steeringRack;
  addTube([1.36, 0.44, -0.64], [1.36, 0.44, 0.64], 0.035, cyanMat, st);
  addTube([1.36, 0.46, 0.38], [0.5, 0.92, 0.38], 0.03, frameMat, st);
  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 10, 24), carbonMat);
  wheelRing.rotation.y = Math.PI / 2;
  wheelRing.rotation.z = -0.35;
  wheelRing.position.set(0.48, 0.94, 0.38);
  st.add(wheelRing);

  // Sculpted fastback GT sports coupe silhouette (narrowed cleanly inside wheel track)
  const bs = groups.bodyShell;
  addExtrudedProfile(
    [
      [-2.18, 0.42],
      [-2.14, 0.98],
      [-1.75, 1.12],
      [-0.7, 1.38],
      [0.25, 1.36],
      [0.95, 0.96],
      [2.12, 0.72],
      [2.24, 0.46],
      [2.12, 0.36],
      [-2.08, 0.36],
    ],
    1.54,
    bodyMat,
    bs,
    { bevelThickness: 0.06, bevelSize: 0.05 }
  );
  // Front carbon splitter & rear diffuser + side skirts
  addBox([2.18, 0.34, 0], [0.28, 0.06, 1.88], carbonMat, bs);
  addBox([-2.16, 0.38, 0], [0.26, 0.14, 1.84], carbonMat, bs);
  [-0.92, 0.92].forEach((z) => {
    addBox([0, 0.34, z], [2.05, 0.08, 0.08], carbonMat, bs);
  });
  // Panoramic glass cabin roof & windshield
  addExtrudedProfile(
    [
      [-1.12, 1.12],
      [-0.55, 1.42],
      [0.2, 1.4],
      [0.82, 0.98],
    ],
    1.36,
    canopyMat,
    bs,
    { bevelThickness: 0.03, bevelSize: 0.02 }
  );

  // Sleek front DRL blades & full-width rear light bar
  const lt = groups.headlightCluster;
  [-0.64, 0.64].forEach((z) => {
    addBox([2.18, 0.68, z], [0.08, 0.06, 0.38], glassMat, lt, -0.2);
  });
  addBox([-2.18, 0.96, 0], [0.06, 0.055, 1.66], tailMat, lt);
}

export function buildProceduralVehicle(
  vehicle: VehicleDefinition
): {
  root: THREE.Group;
  partGroups: Record<string, THREE.Group>;
  report: ModelLoadReport;
} {
  const root = new THREE.Group();
  root.name = vehicle.id;
  const partGroups = createPartGroups(vehicle.parts, root);

  if (vehicle.category === 'car') {
    buildCarGeometry(partGroups);
  } else {
    buildMotorcycleGeometry(partGroups);
  }

  let totalMeshes = 0;
  Object.entries(partGroups).forEach(([partId, group]) => {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        totalMeshes += 1;
        const mesh = obj as THREE.Mesh;
        mesh.userData.partId = partId;
        mesh.userData.baseMat = mesh.material;
      }
    });
  });

  const report: ModelLoadReport = {
    vehicleId: vehicle.id,
    format: 'procedural',
    totalMeshes,
    mappedPartIds: Object.keys(partGroups),
    unmappedMeshNames: [],
    isSingleFusedMesh: false,
    warnings: [
      'Procedural conceptual geometry: dimensions and internal structure are illustrative.',
    ],
  };

  return { root, partGroups, report };
}
