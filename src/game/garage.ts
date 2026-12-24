import * as THREE from 'three';
import { createRallyBuggy, type BuggyRig } from './buggy';
import type { ProceduralTextureSet } from './textures';
import type { PlayerUpgrades } from './types';

export interface GarageStage {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  buggy: BuggyRig;
  applyConfig: (paintHex: string, upgrades: PlayerUpgrades) => void;
  update: (dt: number, isDragging: boolean) => void;
  dispose: () => void;
}

export function createGarageStage(
  textures: ProceduralTextureSet,
  envTexture: THREE.Texture,
  initialPaintHex: string,
  initialUpgrades: PlayerUpgrades,
  aspect: number
): GarageStage {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2b2520');
  scene.environment = envTexture;
  scene.fog = new THREE.Fog('#c9a684', 18, 52);

  const camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 100);
  camera.position.set(4.8, 2.3, -5.6);

  // Warm sunlight pouring through open bay doors + cool workshop fill
  const hemi = new THREE.HemisphereLight(0xdce8f2, 0x8b6e50, 0.9);
  scene.add(hemi);

  const sunKey = new THREE.DirectionalLight(0xffe5b8, 2.35);
  sunKey.position.set(-4.5, 6.5, 11.5);
  sunKey.castShadow = true;
  sunKey.shadow.mapSize.set(1024, 1024);
  sunKey.shadow.camera.near = 1;
  sunKey.shadow.camera.far = 32;
  sunKey.shadow.camera.left = -8;
  sunKey.shadow.camera.right = 8;
  sunKey.shadow.camera.top = 8;
  sunKey.shadow.camera.bottom = -8;
  sunKey.shadow.bias = -0.0004;
  sunKey.shadow.normalBias = 0.02;
  scene.add(sunKey);

  const shopFill = new THREE.DirectionalLight(0xc7dcf2, 0.95);
  shopFill.position.set(6, 5, -7);
  scene.add(shopFill);

  const rimLight = new THREE.PointLight(0xffcf88, 18, 22, 1.4);
  rimLight.position.set(0, 5.2, -1.8);
  scene.add(rimLight);

  // --- Concrete Workshop Floor ---
  const floorMat = new THREE.MeshStandardMaterial({
    map: textures.garageFloor,
    roughness: 0.72,
    metalness: 0.12,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 28), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -2;
  floor.receiveShadow = true;
  scene.add(floor);

  // --- Back Wall with Twin Open Bay Doors Looking Into Desert ---
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.garageWall,
    roughness: 0.8,
    metalness: 0.25,
  });
  const steelBeamMat = new THREE.MeshStandardMaterial({
    color: 0x35322e,
    roughness: 0.5,
    metalness: 0.68,
  });

  // Backdrop desert mesa panorama behind the open garage doors
  const backdropMat = new THREE.MeshBasicMaterial({
    map: textures.garageBackdrop,
    fog: false,
  });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(28, 12), backdropMat);
  backdrop.position.set(0, 4.6, 13.5);
  backdrop.rotation.y = Math.PI;
  scene.add(backdrop);

  // Structural columns & side walls
  const pillarGeo = new THREE.BoxGeometry(0.65, 6.2, 0.65);
  for (const px of [-7.5, -0.2, 7.5]) {
    const p = new THREE.Mesh(pillarGeo, steelBeamMat);
    p.position.set(px, 3.1, 7.8);
    p.castShadow = true;
    scene.add(p);
  }
  const topHeader = new THREE.Mesh(new THREE.BoxGeometry(16.5, 1.8, 0.7), wallMat);
  topHeader.position.set(0, 5.5, 7.8);
  scene.add(topHeader);

  // Rolled-up garage door drums
  const drumGeo = new THREE.CylinderGeometry(0.45, 0.45, 6.6, 14);
  drumGeo.rotateZ(Math.PI / 2);
  const drumMat = new THREE.MeshStandardMaterial({ color: 0x76736e, roughness: 0.48, metalness: 0.62 });
  for (const dx of [-3.8, 3.6]) {
    const drum = new THREE.Mesh(drumGeo, drumMat);
    drum.position.set(dx, 4.5, 7.4);
    scene.add(drum);
  }

  // Left & Right workshop corrugated walls
  const sideWallGeo = new THREE.PlaneGeometry(24, 6.4);
  const leftWall = new THREE.Mesh(sideWallGeo, wallMat);
  leftWall.position.set(-7.8, 3.2, -2.5);
  leftWall.rotation.y = Math.PI / 2;
  scene.add(leftWall);

  const rightWall = new THREE.Mesh(sideWallGeo, wallMat);
  rightWall.position.set(7.8, 3.2, -2.5);
  rightWall.rotation.y = -Math.PI / 2;
  scene.add(rightWall);

  // Enclosed front wall (visible when orbiting 180° behind the buggy, set back for portrait cameras)
  const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(16.5, 6.4), wallMat);
  frontWall.position.set(0, 3.2, -13.2);
  scene.add(frontWall);

  // Decorative shutter framing & warm accent stripe on front wall
  const shutterMat = new THREE.MeshStandardMaterial({ color: 0x2f2c29, roughness: 0.52, metalness: 0.55 });
  const frontShutter = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.1, 0.16), shutterMat);
  frontShutter.position.set(0, 2.05, -13.1);
  scene.add(frontShutter);
  const accentBar = new THREE.Mesh(
    new THREE.BoxGeometry(15.6, 0.18, 0.18),
    new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4, metalness: 0.35 })
  );
  accentBar.position.set(0, 4.55, -13.08);
  scene.add(accentBar);

  // Ceiling rafters + warm-white shop light fixtures
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(16.5, 22.4),
    new THREE.MeshStandardMaterial({ color: 0x3b3835, roughness: 0.85, metalness: 0.2 })
  );
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 6.3, -2.8);
  scene.add(ceiling);

  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff3d6,
    emissiveIntensity: 1.8,
  });
  for (const lz of [-3.5, 1.5, 5.2]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.32, 0.38), steelBeamMat);
    beam.position.set(0, 6.05, lz);
    scene.add(beam);
    const tube = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 0.26), lampMat);
    tube.position.set(0, 5.88, lz);
    scene.add(tube);
  }

  // --- Hydraulic Steel Vehicle Lift Platform ---
  const liftDeckY = 0.22;
  const liftMat = new THREE.MeshStandardMaterial({
    map: textures.diamondPlate,
    roughness: 0.45,
    metalness: 0.72,
  });
  const liftBase = new THREE.Mesh(new THREE.BoxGeometry(3.55, liftDeckY, 5.2), liftMat);
  liftBase.position.set(0, liftDeckY / 2, 0);
  liftBase.receiveShadow = true;
  liftBase.castShadow = true;
  scene.add(liftBase);

  // Yellow safety trim rails along lift edges
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.42, metalness: 0.35 });
  for (const sx of [-1.74, 1.74]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 5.24), yellowMat);
    rail.position.set(sx, liftDeckY + 0.03, 0);
    scene.add(rail);
  }

  // Front & rear angled diamond-plate entry ramps
  const rampGeo = new THREE.BoxGeometry(1.12, 0.08, 1.35);
  for (const rx of [-1.15, 1.15]) {
    const rFront = new THREE.Mesh(rampGeo, liftMat);
    rFront.position.set(rx, liftDeckY * 0.42, -3.18);
    rFront.rotation.x = 0.19;
    rFront.receiveShadow = true;
    scene.add(rFront);

    const rBack = new THREE.Mesh(rampGeo, liftMat);
    rBack.position.set(rx, liftDeckY * 0.42, 3.18);
    rBack.rotation.x = -0.19;
    rBack.receiveShadow = true;
    scene.add(rBack);
  }

  // --- Workshop Props: Spare Tire Rack & Rolling Tool Cabinet ---
  const rackGroup = new THREE.Group();
  rackGroup.position.set(-5.6, 0, 2.2);
  rackGroup.rotation.y = Math.PI * 0.12;
  const rackPostGeo = new THREE.BoxGeometry(0.12, 2.6, 0.12);
  for (const px of [-1.1, 1.1]) {
    for (const pz of [-0.45, 0.45]) {
      const post = new THREE.Mesh(rackPostGeo, steelBeamMat);
      post.position.set(px, 1.3, pz);
      rackGroup.add(post);
    }
  }
  const spareGeo = new THREE.TorusGeometry(0.42, 0.2, 10, 18);
  const spareMat = new THREE.MeshStandardMaterial({ color: 0x1d1b19, roughness: 0.9, metalness: 0.05 });
  for (let row = 0; row < 2; row++) {
    for (let col = -0.7; col <= 0.72; col += 0.48) {
      const st = new THREE.Mesh(spareGeo, spareMat);
      st.position.set(col, 0.72 + row * 1.18, 0);
      st.rotation.y = Math.PI / 2;
      rackGroup.add(st);
    }
  }
  scene.add(rackGroup);

  // Rolling tool cabinet on right side
  const cabGroup = new THREE.Group();
  cabGroup.position.set(5.4, 0, 0.8);
  cabGroup.rotation.y = -Math.PI * 0.18;
  const cabBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 1.25, 0.68),
    new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.4, metalness: 0.65 })
  );
  cabBody.position.y = 0.72;
  cabBody.castShadow = true;
  cabGroup.add(cabBody);
  const drawerMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.35, metalness: 0.48 });
  for (let d = 0; d < 4; d++) {
    const dr = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.18, 0.04), drawerMat);
    dr.position.set(0, 0.32 + d * 0.24, -0.35);
    cabGroup.add(dr);
  }
  scene.add(cabGroup);

  // --- Player Buggy mounted flush on the Hydraulic Lift ---
  const buggy = createRallyBuggy(textures, {
    paintHex: initialPaintHex,
    numberLabel: '07',
    upgrades: initialUpgrades,
    isPlayer: true,
  });
  buggy.root.position.set(0, liftDeckY, 0);
  buggy.root.rotation.y = 0.08;
  scene.add(buggy.root);

  const applyConfig = (paintHex: string, upgrades: PlayerUpgrades) => {
    buggy.applyConfig(paintHex, upgrades);
  };

  let idleTime = 0;
  const update = (dt: number, _isDragging: boolean) => {
    idleTime += dt;
    // Very subtle engine idle vibration on the buggy shell
    buggy.bodyGroup.rotation.z = Math.sin(idleTime * 22) * 0.0018;
  };

  const dispose = () => {
    buggy.dispose();
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    scene.traverse((obj) => {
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

  return { scene, camera, buggy, applyConfig, update, dispose };
}
