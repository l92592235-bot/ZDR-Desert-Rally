import * as THREE from 'three';
import { createNumberPlateTexture, type ProceduralTextureSet } from './textures';
import type { PlayerUpgrades } from './types';

export interface BuggyOptions {
  paintHex: string;
  accentHex?: string;
  numberLabel: string;
  upgrades?: PlayerUpgrades;
  isPlayer?: boolean;
}

export interface BuggyRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheelPivots: {
    fl: THREE.Group;
    fr: THREE.Group;
    rl: THREE.Group;
    rr: THREE.Group;
  };
  wheelSpinners: {
    fl: THREE.Group;
    fr: THREE.Group;
    rl: THREE.Group;
    rr: THREE.Group;
  };
  bodyPaintMat: THREE.MeshPhysicalMaterial;
  tailLightMat: THREE.MeshStandardMaterial;
  beadlockMat: THREE.MeshStandardMaterial;
  shockCoilMat: THREE.MeshStandardMaterial;
  spoilerGroup: THREE.Group;
  turboGroup: THREE.Group;
  contactShadow: THREE.Mesh;
  setBoostFlames: (active: boolean, elapsed: number) => void;
  setHeadlights: (active: boolean, brightBeam?: boolean) => void;
  applyConfig: (paintHex: string, upgrades: PlayerUpgrades) => void;
  dispose: () => void;
}

function addStrut(
  parent: THREE.Object3D,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
  castShadow = true
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, 8);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(p1).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = castShadow;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

function buildWheelMesh(
  radius: number,
  width: number,
  textures: ProceduralTextureSet,
  beadlockMat: THREE.MeshStandardMaterial,
  isSpare = false
): THREE.Group {
  const g = new THREE.Group();

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.tireTread,
    bumpMap: textures.tireBump,
    bumpScale: 0.045,
    roughness: 0.88,
    metalness: 0.06,
  });

  // Main knobby tire carcass (slightly rounded shoulder profile via LatheGeometry)
  const hw = width / 2;
  const rInner = radius * 0.52;
  const profile: THREE.Vector2[] = [
    new THREE.Vector2(rInner, -hw * 0.88),
    new THREE.Vector2(radius * 0.84, -hw),
    new THREE.Vector2(radius * 0.98, -hw * 0.78),
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius * 0.98, hw * 0.78),
    new THREE.Vector2(radius * 0.84, hw),
    new THREE.Vector2(rInner, hw * 0.88),
  ];
  const tireGeo = new THREE.LatheGeometry(profile, 22);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMesh = new THREE.Mesh(tireGeo, tireMat);
  tireMesh.castShadow = !isSpare;
  tireMesh.receiveShadow = true;
  g.add(tireMesh);

  // Dark matte alloy wheel barrel
  const rimBarrelMat = new THREE.MeshStandardMaterial({
    color: 0x22201e,
    roughness: 0.42,
    metalness: 0.78,
  });
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(rInner * 1.01, rInner * 1.01, width * 0.76, 18),
    rimBarrelMat
  );
  barrel.rotation.z = Math.PI / 2;
  g.add(barrel);

  // Beadlock rings (left & right faces)
  const ringGeo = new THREE.TorusGeometry(rInner * 0.93, 0.032, 8, 20);
  ringGeo.rotateY(Math.PI / 2);
  const ringOut = new THREE.Mesh(ringGeo, beadlockMat);
  ringOut.position.x = width * 0.37;
  g.add(ringOut);

  const ringIn = new THREE.Mesh(ringGeo, beadlockMat);
  ringIn.position.x = -width * 0.37;
  g.add(ringIn);

  // Center hub & 6 spokes on outer & inner side
  const spokeGeo = new THREE.BoxGeometry(width * 0.12, rInner * 1.68, 0.055);
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimBarrelMat);
    spoke.position.x = width * 0.25;
    spoke.rotation.x = (i * Math.PI) / 3;
    g.add(spoke);
  }
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(rInner * 0.28, rInner * 0.32, width * 0.84, 12),
    beadlockMat
  );
  hub.rotation.z = Math.PI / 2;
  g.add(hub);

  return g;
}

export function createRallyBuggy(
  textures: ProceduralTextureSet,
  options: BuggyOptions
): BuggyRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const upgrades: PlayerUpgrades = options.upgrades ?? { turbo: 1, tires: 1, suspension: 1 };

  // Materials with strong roughness/metalness contrast
  const bodyPaintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(options.paintHex),
    roughness: 0.26,
    metalness: 0.35,
    clearcoat: 0.92,
    clearcoatRoughness: 0.14,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x1d1b19,
    roughness: 0.52,
    metalness: 0.32,
  });

  const cageMat = new THREE.MeshStandardMaterial({
    color: 0x262422,
    roughness: 0.38,
    metalness: 0.72,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.18,
    metalness: 0.92,
  });

  const beadlockMat = new THREE.MeshStandardMaterial({
    color: 0x57534e,
    roughness: 0.34,
    metalness: 0.82,
  });

  const shockCoilMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    roughness: 0.26,
    metalness: 0.85,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff7e6,
    emissive: 0xffe4a8,
    emissiveIntensity: 1.4,
    roughness: 0.15,
  });

  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xef4444,
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });

  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x171514,
    roughness: 0.88,
    metalness: 0.05,
  });

  const plateTex = createNumberPlateTexture(options.numberLabel, options.paintHex);
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    roughness: 0.42,
    metalness: 0.2,
  });

  // --- 1. Lower Chassis Skid Tub (forward = -Z so Three.js lookAt aligns naturally!) ---
  const chassisShape = new THREE.Shape();
  chassisShape.moveTo(-0.82, -1.85);
  chassisShape.lineTo(0.82, -1.85);
  chassisShape.lineTo(0.92, 0.2);
  chassisShape.lineTo(0.76, 1.95);
  chassisShape.lineTo(-0.76, 1.95);
  chassisShape.lineTo(-0.92, 0.2);
  chassisShape.closePath();
  const chassisGeo = new THREE.ExtrudeGeometry(chassisShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  chassisGeo.rotateX(Math.PI / 2);
  const chassis = new THREE.Mesh(chassisGeo, carbonMat);
  chassis.position.set(0, 0.62, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // --- 2. Sculpted Nose Hood & Side Livery Panels ---
  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(-0.56, 0);
  hoodShape.lineTo(0.56, 0);
  hoodShape.lineTo(0.78, 1.38);
  hoodShape.lineTo(-0.78, 1.38);
  hoodShape.closePath();
  const hoodGeo = new THREE.ExtrudeGeometry(hoodShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  hoodGeo.rotateX(Math.PI / 2 + 0.2);
  const hood = new THREE.Mesh(hoodGeo, bodyPaintMat);
  hood.position.set(0, 0.96, -1.96);
  hood.castShadow = true;
  hood.receiveShadow = true;
  bodyGroup.add(hood);

  // Dark hood intake scoop
  const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.62), carbonMat);
  scoop.position.set(0, 0.92, -1.32);
  scoop.rotation.x = 0.2;
  bodyGroup.add(scoop);

  // Side aerodynamic body panels (left & right)
  const sidePanelShape = new THREE.Shape();
  sidePanelShape.moveTo(-1.1, 0);
  sidePanelShape.lineTo(1.25, 0);
  sidePanelShape.lineTo(1.55, 0.44);
  sidePanelShape.lineTo(0.55, 0.52);
  sidePanelShape.lineTo(-0.72, 0.36);
  sidePanelShape.lineTo(-1.15, 0.18);
  sidePanelShape.closePath();
  const sidePanelGeo = new THREE.ExtrudeGeometry(sidePanelShape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  sidePanelGeo.rotateY(Math.PI / 2);

  const rightPanel = new THREE.Mesh(sidePanelGeo, bodyPaintMat);
  rightPanel.position.set(0.76, 0.58, 0.15);
  rightPanel.castShadow = true;
  bodyGroup.add(rightPanel);

  const leftPanel = new THREE.Mesh(sidePanelGeo, bodyPaintMat);
  leftPanel.position.set(-0.84, 0.58, 0.15);
  leftPanel.castShadow = true;
  bodyGroup.add(leftPanel);

  // Side number plates (#07 etc.)
  const plateGeo = new THREE.PlaneGeometry(0.78, 0.48);
  const rightPlate = new THREE.Mesh(plateGeo, plateMat);
  rightPlate.position.set(0.875, 0.85, 0.35);
  rightPlate.rotation.y = Math.PI / 2;
  bodyGroup.add(rightPlate);

  const leftPlate = new THREE.Mesh(plateGeo, plateMat);
  leftPlate.position.set(-0.875, 0.85, 0.35);
  leftPlate.rotation.y = -Math.PI / 2;
  bodyGroup.add(leftPlate);

  // Rear haunch painted fenders
  const fenderGeo = new THREE.BoxGeometry(0.32, 0.12, 1.05);
  const rf = new THREE.Mesh(fenderGeo, bodyPaintMat);
  rf.position.set(0.82, 1.12, 1.28);
  rf.rotation.x = -0.14;
  rf.castShadow = true;
  bodyGroup.add(rf);

  const lf = new THREE.Mesh(fenderGeo, bodyPaintMat);
  lf.position.set(-0.82, 1.12, 1.28);
  lf.rotation.x = -0.14;
  lf.castShadow = true;
  bodyGroup.add(lf);

  // Roof cap panel
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.06, 1.18), bodyPaintMat);
  roof.position.set(0, 1.56, 0.08);
  roof.castShadow = true;
  bodyGroup.add(roof);

  const roofStripe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.072, 1.2), carbonMat);
  roofStripe.position.set(0, 1.565, 0.08);
  bodyGroup.add(roofStripe);

  // --- 3. Front Bull Bar, Skid Plate & LED Headlights ---
  addStrut(bodyGroup, new THREE.Vector3(-0.68, 0.56, -2.02), new THREE.Vector3(0.68, 0.56, -2.02), 0.042, cageMat);
  addStrut(bodyGroup, new THREE.Vector3(-0.46, 0.84, -1.96), new THREE.Vector3(0.46, 0.84, -1.96), 0.036, cageMat);
  addStrut(bodyGroup, new THREE.Vector3(-0.68, 0.56, -2.02), new THREE.Vector3(-0.46, 0.84, -1.96), 0.036, cageMat);
  addStrut(bodyGroup, new THREE.Vector3(0.68, 0.56, -2.02), new THREE.Vector3(0.46, 0.84, -1.96), 0.036, cageMat);

  const frontSkid = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.65), chromeMat);
  frontSkid.position.set(0, 0.44, -1.78);
  frontSkid.rotation.x = 0.52;
  bodyGroup.add(frontSkid);

  // Dual front LED headlights
  const hlGeo = new THREE.BoxGeometry(0.28, 0.09, 0.06);
  const hlL = new THREE.Mesh(hlGeo, headlightMat);
  hlL.position.set(-0.48, 0.86, -1.93);
  hlL.rotation.y = 0.14;
  bodyGroup.add(hlL);
  const hlR = new THREE.Mesh(hlGeo, headlightMat);
  hlR.position.set(0.48, 0.86, -1.93);
  hlR.rotation.y = -0.14;
  bodyGroup.add(hlR);

  // Roof LED Light Bar
  const lightBarHousing = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.08, 0.1), carbonMat);
  lightBarHousing.position.set(0, 1.62, -0.5);
  bodyGroup.add(lightBarHousing);
  const lightBarLens = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.045, 0.025), headlightMat);
  lightBarLens.position.set(0, 1.62, -0.555);
  bodyGroup.add(lightBarLens);

  // Working headlights (volumetric additive cones + SpotLight on player buggy for night stages)
  const beamGroup = new THREE.Group();
  beamGroup.visible = false;
  bodyGroup.add(beamGroup);

  const beamConeGeo = new THREE.ConeGeometry(2.1, 15, 14, 1, true);
  beamConeGeo.rotateX(Math.PI / 2);
  beamConeGeo.translate(0, 0, -7.6);
  const beamConeMat = new THREE.MeshBasicMaterial({
    color: 0xfff3c4,
    transparent: true,
    opacity: 0.13,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const bx of [-0.52, 0.52]) {
    const cone = new THREE.Mesh(beamConeGeo, beamConeMat);
    cone.position.set(bx, 0.84, -1.93);
    // Negative rotation.x tilts forward (-Z) beam steeply downward (~23 deg) onto the road surface
    cone.rotation.x = -0.4;
    beamGroup.add(cone);
  }

  let spotLight: THREE.SpotLight | null = null;
  let spotTarget: THREE.Object3D | null = null;
  if (options.isPlayer) {
    spotLight = new THREE.SpotLight(0xfff1cc, 125, 58, Math.PI * 0.18, 0.6, 1.25);
    spotLight.position.set(0, 1.05, -1.9);
    spotLight.visible = false;
    spotTarget = new THREE.Object3D();
    // dy = -6.05 over dz = -8.6 => ~35 degrees downward onto the ground directly in front of the front wheels
    spotTarget.position.set(0, -5.0, -10.5);
    bodyGroup.add(spotLight, spotTarget);
    spotLight.target = spotTarget;
  }

  const setHeadlights = (active: boolean, brightBeam = true) => {
    headlightMat.emissiveIntensity = active ? 3.8 : 1.4;
    beamGroup.visible = active && brightBeam;
    if (spotLight) {
      spotLight.visible = active && brightBeam;
    }
  };

  // --- 4. Tubular Roll-Cage & Rear Engine Bay Frame ---
  const cagePairs: Array<[THREE.Vector3, THREE.Vector3, number]> = [
    // A-pillars
    [new THREE.Vector3(-0.72, 0.94, -0.92), new THREE.Vector3(-0.58, 1.56, -0.45), 0.042],
    [new THREE.Vector3(0.72, 0.94, -0.92), new THREE.Vector3(0.58, 1.56, -0.45), 0.042],
    // Roof rails
    [new THREE.Vector3(-0.58, 1.56, -0.45), new THREE.Vector3(-0.58, 1.56, 0.65), 0.042],
    [new THREE.Vector3(0.58, 1.56, -0.45), new THREE.Vector3(0.58, 1.56, 0.65), 0.042],
    // Front & rear roof crossbars
    [new THREE.Vector3(-0.58, 1.56, -0.45), new THREE.Vector3(0.58, 1.56, -0.45), 0.038],
    [new THREE.Vector3(-0.58, 1.56, 0.65), new THREE.Vector3(0.58, 1.56, 0.65), 0.038],
    // B-pillars
    [new THREE.Vector3(-0.78, 0.72, 0.56), new THREE.Vector3(-0.58, 1.56, 0.65), 0.042],
    [new THREE.Vector3(0.78, 0.72, 0.56), new THREE.Vector3(0.58, 1.56, 0.65), 0.042],
    // Rear fastback diagonal struts
    [new THREE.Vector3(-0.58, 1.56, 0.65), new THREE.Vector3(-0.62, 1.02, 1.88), 0.04],
    [new THREE.Vector3(0.58, 1.56, 0.65), new THREE.Vector3(0.62, 1.02, 1.88), 0.04],
    // Rear bumper cage frame
    [new THREE.Vector3(-0.68, 0.56, 1.98), new THREE.Vector3(0.68, 0.56, 1.98), 0.046],
    [new THREE.Vector3(-0.62, 1.02, 1.88), new THREE.Vector3(0.62, 1.02, 1.88), 0.04],
    [new THREE.Vector3(-0.68, 0.56, 1.98), new THREE.Vector3(-0.62, 1.02, 1.88), 0.038],
    [new THREE.Vector3(0.68, 0.56, 1.98), new THREE.Vector3(0.62, 1.02, 1.88), 0.038],
    // X-brace behind rear engine
    [new THREE.Vector3(-0.62, 1.02, 1.88), new THREE.Vector3(0.68, 0.56, 1.98), 0.028],
    [new THREE.Vector3(0.62, 1.02, 1.88), new THREE.Vector3(-0.68, 0.56, 1.98), 0.028],
    // Lower side door bars
    [new THREE.Vector3(-0.78, 0.88, -0.82), new THREE.Vector3(-0.78, 0.92, 0.56), 0.034],
    [new THREE.Vector3(0.78, 0.88, -0.82), new THREE.Vector3(0.78, 0.92, 0.56), 0.034],
  ];
  for (const [p1, p2, r] of cagePairs) {
    addStrut(bodyGroup, p1, p2, r, cageMat);
  }

  // --- 5. Interior Seats & Helmeted Driver ---
  const seatGeo = new THREE.BoxGeometry(0.46, 0.62, 0.14);
  const seatL = new THREE.Mesh(seatGeo, seatMat);
  seatL.position.set(-0.34, 0.98, 0.25);
  seatL.rotation.x = -0.22;
  bodyGroup.add(seatL);

  const seatR = new THREE.Mesh(seatGeo, seatMat);
  seatR.position.set(0.34, 0.98, 0.25);
  seatR.rotation.x = -0.22;
  bodyGroup.add(seatR);

  // Driver torso + helmet in left seat
  const driverSuitMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.85 });
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.24), driverSuitMat);
  torso.position.set(-0.34, 0.96, 0.08);
  bodyGroup.add(torso);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), bodyPaintMat);
  helmet.position.set(-0.34, 1.3, 0.08);
  bodyGroup.add(helmet);

  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.09, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.12, metalness: 0.9 })
  );
  visor.position.set(-0.34, 1.3, -0.055);
  bodyGroup.add(visor);

  // Steering wheel
  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 8, 16), carbonMat);
  steeringWheel.position.set(-0.34, 0.98, -0.45);
  steeringWheel.rotation.x = -0.35;
  bodyGroup.add(steeringWheel);

  // --- 6. Exposed Rear Engine Bay, Exhaust & Twin Shock Reservoirs ---
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.44, 0.86), carbonMat);
  engineBlock.position.set(0, 0.78, 1.24);
  engineBlock.castShadow = true;
  bodyGroup.add(engineBlock);

  const valveCoverGeo = new THREE.BoxGeometry(0.22, 0.14, 0.68);
  const vcL = new THREE.Mesh(valveCoverGeo, chromeMat);
  vcL.position.set(-0.28, 1.02, 1.24);
  bodyGroup.add(vcL);
  const vcR = new THREE.Mesh(valveCoverGeo, chromeMat);
  vcR.position.set(0.28, 1.02, 1.24);
  bodyGroup.add(vcR);

  // Twin angled bypass shock reservoirs on rear roll cage
  for (const sx of [-0.52, 0.52]) {
    addStrut(
      bodyGroup,
      new THREE.Vector3(sx, 1.44, 0.72),
      new THREE.Vector3(sx * 1.18, 0.62, 1.56),
      0.052,
      chromeMat
    );
    addStrut(
      bodyGroup,
      new THREE.Vector3(sx * 1.04, 1.22, 0.94),
      new THREE.Vector3(sx * 1.12, 0.82, 1.35),
      0.088,
      shockCoilMat
    );
  }

  // Front coilover shocks visible behind front wheels
  for (const sx of [-0.72, 0.72]) {
    addStrut(
      bodyGroup,
      new THREE.Vector3(sx * 0.78, 1.04, -1.24),
      new THREE.Vector3(sx * 1.16, 0.46, -1.32),
      0.052,
      shockCoilMat
    );
    // Upper/lower control arms (A-arms)
    addStrut(
      bodyGroup,
      new THREE.Vector3(sx * 0.62, 0.44, -1.08),
      new THREE.Vector3(sx * 1.42, 0.44, -1.32),
      0.036,
      cageMat
    );
    addStrut(
      bodyGroup,
      new THREE.Vector3(sx * 0.62, 0.44, -1.56),
      new THREE.Vector3(sx * 1.42, 0.44, -1.32),
      0.036,
      cageMat
    );
  }

  // Turbo Engine Upgrade Group (dual large exhausts + nitro exhaust flames)
  const turboGroup = new THREE.Group();
  bodyGroup.add(turboGroup);
  const exhaustGeo = new THREE.CylinderGeometry(0.065, 0.055, 0.62, 12);
  exhaustGeo.rotateX(Math.PI / 2 - 0.16);
  const exL = new THREE.Mesh(exhaustGeo, chromeMat);
  exL.position.set(-0.24, 0.74, 1.88);
  turboGroup.add(exL);
  const exR = new THREE.Mesh(exhaustGeo, chromeMat);
  exR.position.set(0.24, 0.74, 1.88);
  turboGroup.add(exR);

  // Dual Nitro Exhaust Flame Cones (hidden unless boosting)
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameOuterGeo = new THREE.ConeGeometry(0.11, 0.95, 10);
  flameOuterGeo.rotateX(Math.PI / 2 - 0.16);
  const flameInnerGeo = new THREE.ConeGeometry(0.06, 0.56, 8);
  flameInnerGeo.rotateX(Math.PI / 2 - 0.16);

  const flameMeshes: THREE.Group[] = [];
  for (const fx of [-0.24, 0.24]) {
    const fg = new THREE.Group();
    fg.position.set(fx, 0.68, 2.38);
    fg.visible = false;
    fg.add(new THREE.Mesh(flameOuterGeo, flameOuterMat), new THREE.Mesh(flameInnerGeo, flameInnerMat));
    turboGroup.add(fg);
    flameMeshes.push(fg);
  }

  const setBoostFlames = (active: boolean, elapsed: number) => {
    for (let i = 0; i < flameMeshes.length; i++) {
      const fg = flameMeshes[i];
      fg.visible = active;
      if (active) {
        const flicker = 0.82 + Math.sin(elapsed * 48 + i * 2.1) * 0.28;
        fg.scale.set(0.95 + flicker * 0.1, 0.95 + flicker * 0.1, flicker * 1.25);
      }
    }
  };

  // Rear LED Taillight Bar (brightens under braking)
  const tailBarGeo = new THREE.BoxGeometry(0.36, 0.075, 0.06);
  const tailL = new THREE.Mesh(tailBarGeo, tailLightMat);
  tailL.position.set(-0.46, 0.94, 1.94);
  bodyGroup.add(tailL);
  const tailR = new THREE.Mesh(tailBarGeo, tailLightMat);
  tailR.position.set(0.46, 0.94, 1.94);
  bodyGroup.add(tailR);

  // --- 7. Rear Dual-Blade Rally Spoiler ---
  const spoilerGroup = new THREE.Group();
  spoilerGroup.position.set(0, 1.32, 1.72);
  bodyGroup.add(spoilerGroup);

  const wingMain = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.05, 0.34), carbonMat);
  wingMain.rotation.x = 0.22;
  wingMain.castShadow = true;
  spoilerGroup.add(wingMain);

  const wingEdgeL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.28, 0.42), bodyPaintMat);
  wingEdgeL.position.set(-0.88, -0.02, 0.02);
  spoilerGroup.add(wingEdgeL);
  const wingEdgeR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.28, 0.42), bodyPaintMat);
  wingEdgeR.position.set(0.88, -0.02, 0.02);
  spoilerGroup.add(wingEdgeR);

  // Spoiler uprights
  addStrut(spoilerGroup, new THREE.Vector3(-0.42, -0.32, -0.1), new THREE.Vector3(-0.42, 0, 0), 0.03, cageMat);
  addStrut(spoilerGroup, new THREE.Vector3(0.42, -0.32, -0.1), new THREE.Vector3(0.42, 0, 0), 0.03, cageMat);

  // Angled spare wheel tucked behind the cockpit
  const spareWheel = buildWheelMesh(0.46, 0.3, textures, beadlockMat, true);
  spareWheel.position.set(0, 1.34, 1.02);
  spareWheel.rotation.z = Math.PI / 2;
  spareWheel.rotation.y = 0.42;
  bodyGroup.add(spareWheel);

  // --- 8. Four Articulated Off-Road Wheels ---
  const wheelPivots = {
    fl: new THREE.Group(),
    fr: new THREE.Group(),
    rl: new THREE.Group(),
    rr: new THREE.Group(),
  };
  const wheelSpinners = {
    fl: new THREE.Group(),
    fr: new THREE.Group(),
    rl: new THREE.Group(),
    rr: new THREE.Group(),
  };

  const frontWheelGeoR = 0.49;
  const rearWheelGeoR = 0.54;

  const flMesh = buildWheelMesh(frontWheelGeoR, 0.38, textures, beadlockMat);
  const frMesh = buildWheelMesh(frontWheelGeoR, 0.38, textures, beadlockMat);
  const rlMesh = buildWheelMesh(rearWheelGeoR, 0.46, textures, beadlockMat);
  const rrMesh = buildWheelMesh(rearWheelGeoR, 0.46, textures, beadlockMat);

  // Rotate left-side wheels slightly so spoke/beadlock mirrors symmetrically
  flMesh.rotation.y = Math.PI;
  rlMesh.rotation.y = Math.PI;

  wheelSpinners.fl.add(flMesh);
  wheelSpinners.fr.add(frMesh);
  wheelSpinners.rl.add(rlMesh);
  wheelSpinners.rr.add(rrMesh);

  wheelPivots.fl.position.set(-1.14, frontWheelGeoR, -1.32);
  wheelPivots.fr.position.set(1.14, frontWheelGeoR, -1.32);
  wheelPivots.rl.position.set(-1.18, rearWheelGeoR, 1.3);
  wheelPivots.rr.position.set(1.18, rearWheelGeoR, 1.3);

  wheelPivots.fl.add(wheelSpinners.fl);
  wheelPivots.fr.add(wheelSpinners.fr);
  wheelPivots.rl.add(wheelSpinners.rl);
  wheelPivots.rr.add(wheelSpinners.rr);

  root.add(wheelPivots.fl, wheelPivots.fr, wheelPivots.rl, wheelPivots.rr);

  // --- 9. Grounded Soft Radial Contact Shadow ---
  const shadowGeo = new THREE.PlaneGeometry(3.4, 5.1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.04;
  root.add(contactShadow);

  const applyConfig = (paintHex: string, nextUpgrades: PlayerUpgrades) => {
    bodyPaintMat.color.set(paintHex);
    // Refresh number plate stripe accent subtly via material tint
    const nextPlateTex = createNumberPlateTexture(options.numberLabel, paintHex);
    plateMat.map?.dispose();
    plateMat.map = nextPlateTex;
    plateMat.needsUpdate = true;

    // Visual Turbo upgrade: bigger wing & thicker exhausts
    const wingScale = 0.96 + (nextUpgrades.turbo - 1) * 0.06;
    spoilerGroup.scale.set(wingScale, wingScale, 1 + (nextUpgrades.turbo - 1) * 0.08);
    turboGroup.scale.setScalar(0.95 + (nextUpgrades.turbo - 1) * 0.12);

    // Visual Sand Tires upgrade: wider stance & bronze/gold beadlock rims
    const tireScaleW = 0.96 + (nextUpgrades.tires - 1) * 0.09;
    wheelSpinners.fl.scale.set(tireScaleW, 1, 1);
    wheelSpinners.fr.scale.set(tireScaleW, 1, 1);
    wheelSpinners.rl.scale.set(tireScaleW, 1, 1);
    wheelSpinners.rr.scale.set(tireScaleW, 1, 1);
    if (nextUpgrades.tires >= 4) {
      beadlockMat.color.setHex(0xf59e0b);
    } else if (nextUpgrades.tires >= 2) {
      beadlockMat.color.setHex(0xc28a48);
    } else {
      beadlockMat.color.setHex(0x6b6660);
    }

    // Visual Suspension upgrade: slightly raised body ride height & gold anodized coils
    const lift = (nextUpgrades.suspension - 1) * 0.045;
    bodyGroup.position.y = lift;
    if (nextUpgrades.suspension >= 3) {
      shockCoilMat.color.setHex(0xf59e0b);
    } else if (nextUpgrades.suspension === 2) {
      shockCoilMat.color.setHex(0xea580c);
    } else {
      shockCoilMat.color.setHex(0x9ca3af);
    }
  };

  applyConfig(options.paintHex, upgrades);

  const dispose = () => {
    plateMat.map?.dispose();
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        geometries.add(obj.geometry);
        if (Array.isArray(obj.material)) {
          for (let i = 0; i < obj.material.length; i++) {
            materials.add(obj.material[i]);
          }
        } else if (obj.material) {
          materials.add(obj.material);
        }
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return {
    root,
    bodyGroup,
    wheelPivots,
    wheelSpinners,
    bodyPaintMat,
    tailLightMat,
    beadlockMat,
    shockCoilMat,
    spoilerGroup,
    turboGroup,
    contactShadow,
    setBoostFlames,
    setHeadlights,
    applyConfig,
    dispose,
  };
}
