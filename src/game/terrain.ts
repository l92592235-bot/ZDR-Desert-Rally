import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import { getStageDef, type StageDef, type StageId } from './types';

export interface TrackSample {
  point: THREE.Vector3;
  tangent: THREE.Vector3;
  normal: THREE.Vector3; // horizontal right-hand vector
  t: number;             // 0..1 progress along loop
  distance: number;      // meters from start along centerline
  lateral: number;       // signed distance from centerline (+ right)
  absLateral: number;
  halfWidth: number;
  height: number;
}

export interface WorldCollider {
  x: number;
  z: number;
  r: number;
  kind: 'rock' | 'wall' | 'post' | 'tree' | 'arch';
}

export interface CoinPickup {
  id: number;
  mesh: THREE.Group;
  position: THREE.Vector3;
  baseY: number;
  collected: boolean;
  respawnTimer: number;
}

export interface StageWorld {
  stage: StageDef;
  curve: THREE.CatmullRomCurve3;
  trackLength: number;
  halfWidth: number;
  barrierOffset: number;
  maxFence: number;
  samples: Array<{
    p: THREE.Vector3;
    tan: THREE.Vector3;
    right: THREE.Vector3;
    t: number;
    dist: number;
  }>;
  checkpoints: Array<{ t: number; pos: THREE.Vector3; yaw: number }>;
  coins: CoinPickup[];
  colliders: WorldCollider[];
  getGroundHeight: (x: number, z: number, hintT?: number) => number;
  getGroundNormal: (x: number, z: number, out: THREE.Vector3, hintT?: number) => THREE.Vector3;
  sampleTrack: (x: number, z: number, hintT?: number) => TrackSample;
  getPointAtT: (t: number, outPos: THREE.Vector3, outTan?: THREE.Vector3) => void;
  updateWorld: (dt: number, elapsed: number, focusPos: THREE.Vector3) => void;
  minimapPoints: Array<{ x: number; z: number }>;
  group: THREE.Group;
  dispose: () => void;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createSkyDome(stage: StageDef): THREE.Group {
  const skyGroup = new THREE.Group();
  const skyGeo = new THREE.SphereGeometry(780, 32, 20);

  let top = '#4a7ca6';
  let mid = '#d8b895';
  let horizon = '#f7d8a8';
  let sunColor = '#fff5d6';
  let sunDir = new THREE.Vector3(-0.32, 0.22, -0.92).normalize();
  let sunGlow = 0.38;

  if (stage.id === 'night_dunes') {
    top = '#02040f';
    mid = '#0b1736';
    horizon = '#1f355e';
    sunColor = '#cfe1ff';
    sunDir = new THREE.Vector3(0.35, 0.42, -0.84).normalize();
    sunGlow = 0.28;
  } else if (stage.id === 'snowy_peaks') {
    top = '#4f86b8';
    mid = '#b5d4ec';
    horizon = '#edf5fc';
    sunColor = '#ffffff';
    sunDir = new THREE.Vector3(-0.28, 0.42, -0.86).normalize();
    sunGlow = 0.34;
  } else if (stage.id === 'volcanic_canyon') {
    top = '#140808';
    mid = '#3d1510';
    horizon = '#b54316';
    sunColor = '#ff7b29';
    sunDir = new THREE.Vector3(0.25, 0.14, -0.95).normalize();
    sunGlow = 0.48;
  }

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(top) },
      midColor: { value: new THREE.Color(mid) },
      horizonColor: { value: new THREE.Color(horizon) },
      sunDir: { value: sunDir },
      sunColor: { value: new THREE.Color(sunColor) },
      sunGlow: { value: sunGlow },
      isNight: { value: stage.id === 'night_dunes' ? 1.0 : 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      uniform float sunGlow;
      uniform float isNight;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
        col = mix(col, topColor, smoothstep(0.22, 0.82, h));
        float sunAmt = max(dot(normalize(vWorldDir), normalize(sunDir)), 0.0);
        col += sunColor * pow(sunAmt, 12.0) * sunGlow;
        if (isNight > 0.5) {
          col += vec3(0.92, 0.96, 1.0) * smoothstep(0.9965, 0.9985, sunAmt) * 1.1;
        } else {
          col += vec3(1.0, 0.98, 0.9) * pow(sunAmt, 220.0) * 1.1;
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  skyGroup.add(new THREE.Mesh(skyGeo, skyMat));

  // Crisp starry night field for Night Dunes
  if (stage.id === 'night_dunes') {
    const rng = seededRandom(9991);
    const starCount = 520;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(0.18 + rng() * 0.82); // upper hemisphere only
      const rad = 700;
      starPos[i * 3] = rad * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = rad * Math.cos(phi);
      starPos[i * 3 + 2] = rad * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe2eeff,
      size: 2.2,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.92,
      fog: false,
    });
    skyGroup.add(new THREE.Points(starGeo, starMat));
  }

  return skyGroup;
}

function getControlPoints(stageId: StageId): THREE.Vector3[] {
  switch (stageId) {
    case 'night_dunes':
      return [
        new THREE.Vector3(0, 0.0, 20),
        new THREE.Vector3(4, 1.8, -82),
        new THREE.Vector3(-42, 5.2, -168),
        new THREE.Vector3(-125, 3.0, -238),
        new THREE.Vector3(-218, 6.4, -195),
        new THREE.Vector3(-258, 1.2, -108),
        new THREE.Vector3(-206, 4.8, -28),
        new THREE.Vector3(-215, 2.2, 72),
        new THREE.Vector3(-168, 5.6, 178),
        new THREE.Vector3(-82, 1.6, 224),
        new THREE.Vector3(18, 4.4, 198),
        new THREE.Vector3(68, 2.8, 122),
        new THREE.Vector3(32, 0.6, 62),
      ];
    case 'snowy_peaks':
      return [
        new THREE.Vector3(0, 0.0, 22),
        new THREE.Vector3(-6, 1.2, -72),
        new THREE.Vector3(-56, 5.8, -148),
        new THREE.Vector3(-134, 8.6, -214),
        new THREE.Vector3(-226, 6.2, -182),
        new THREE.Vector3(-242, 2.6, -86),
        new THREE.Vector3(-178, 5.0, -18),
        new THREE.Vector3(-214, 7.8, 76),
        new THREE.Vector3(-164, 4.4, 174),
        new THREE.Vector3(-72, 2.0, 212),
        new THREE.Vector3(24, 6.4, 166),
        new THREE.Vector3(60, 3.2, 92),
        new THREE.Vector3(18, 0.6, 52),
      ];
    case 'volcanic_canyon':
      // Tight technical S-bends and sharp switchbacks!
      return [
        new THREE.Vector3(0, 0.0, 22),
        new THREE.Vector3(0, 0.4, -52),
        new THREE.Vector3(-38, 2.2, -104),
        new THREE.Vector3(10, 3.6, -158),
        new THREE.Vector3(-62, 5.2, -212),
        new THREE.Vector3(-148, 3.4, -198),
        new THREE.Vector3(-172, 1.8, -124),
        new THREE.Vector3(-232, 4.6, -72),
        new THREE.Vector3(-210, 6.0, 12),
        new THREE.Vector3(-142, 3.0, 38),
        new THREE.Vector3(-188, 1.5, 118),
        new THREE.Vector3(-124, 3.2, 194),
        new THREE.Vector3(-42, 4.6, 178),
        new THREE.Vector3(8, 2.2, 122),
        new THREE.Vector3(58, 3.8, 86),
        new THREE.Vector3(34, 1.0, 48),
      ];
    case 'desert_canyon':
    default:
      return [
        new THREE.Vector3(0, 0.0, 20),
        new THREE.Vector3(0, 0.4, -75),
        new THREE.Vector3(-28, 3.2, -165),
        new THREE.Vector3(-105, 5.4, -225),
        new THREE.Vector3(-195, 2.2, -210),
        new THREE.Vector3(-245, 0.6, -135),
        new THREE.Vector3(-232, 4.0, -45),
        new THREE.Vector3(-175, 6.2, 35),
        new THREE.Vector3(-195, 2.5, 130),
        new THREE.Vector3(-145, 0.5, 205),
        new THREE.Vector3(-55, 2.8, 220),
        new THREE.Vector3(38, 4.6, 178),
        new THREE.Vector3(62, 1.8, 105),
        new THREE.Vector3(24, 0.4, 58),
      ];
  }
}

export function createStageWorld(stageId: StageId, textures: ProceduralTextureSet): StageWorld {
  const stage = getStageDef(stageId);
  const group = new THREE.Group();
  const seedMap: Record<StageId, number> = {
    desert_canyon: 707,
    night_dunes: 1409,
    snowy_peaks: 2203,
    volcanic_canyon: 3313,
  };
  const rng = seededRandom(seedMap[stageId]);

  group.add(createSkyDome(stage));

  const controlPoints = getControlPoints(stageId);
  const curve = new THREE.CatmullRomCurve3(controlPoints, true, 'catmullrom', 0.48);
  const trackLength = curve.getLength();
  const halfWidth = stage.trackHalfWidth;
  const barrierOffset = stage.barrierOffset;
  const maxFence = halfWidth + barrierOffset;
  const sampleCount = 340;

  const samples: StageWorld['samples'] = [];
  const minimapPoints: Array<{ x: number; z: number }> = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleCount;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).setY(0).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();
    samples.push({ p, tan, right, t, dist: t * trackLength });
    if (i % 4 === 0) minimapPoints.push({ x: p.x, z: p.z });
  }

  const findNearestSample = (x: number, z: number, hintT?: number) => {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintT !== undefined) {
      const centerIdx = Math.floor((((hintT % 1) + 1) % 1) * sampleCount);
      const searchWindow = 24;
      for (let off = -searchWindow; off <= searchWindow; off++) {
        const idx = (centerIdx + off + sampleCount) % sampleCount;
        const sp = samples[idx].p;
        const dx = x - sp.x;
        const dz = z - sp.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
      if (bestDistSq < 55 * 55) return { idx: bestIdx, distSq: bestDistSq };
    }

    for (let i = 0; i < sampleCount; i++) {
      const sp = samples[i].p;
      const dx = x - sp.x;
      const dz = z - sp.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    return { idx: bestIdx, distSq: bestDistSq };
  };

  const duneHeight = (x: number, z: number): number => {
    const amp = stageId === 'snowy_peaks' ? 5.2 : stageId === 'volcanic_canyon' ? 4.4 : 3.6;
    return (
      Math.sin(x * 0.022 + z * 0.014) * amp +
      Math.cos(z * 0.028 - x * 0.016) * (amp * 0.72) +
      Math.sin(x * 0.055 - z * 0.045) * 0.9
    );
  };

  const getGroundHeightFromSample = (x: number, z: number, idx: number, distSq: number): number => {
    const s = samples[idx];
    const d = Math.sqrt(distSq);
    const baseRoadY = s.p.y;

    if (d <= halfWidth + 1.0) {
      const edgeT = Math.max(0, (d - (halfWidth - 1.8)) / 2.8);
      const berm = edgeT * edgeT * 0.42;
      return baseRoadY + berm;
    }

    const outsideDist = d - (halfWidth + 1.0);
    const blend = Math.min(1, outsideDist / 24);
    const smooth = blend * blend * (3 - 2 * blend);

    // Slight lava trench dip just outside Volcanic Canyon walls
    const lavaDip = stageId === 'volcanic_canyon' && outsideDist > 0.4 && outsideDist < 12 ? -0.95 : 0;
    const dunes = duneHeight(x, z) + (stageId === 'volcanic_canyon' ? 0.5 : 1.4);
    const ridgeRise =
      outsideDist > 24
        ? Math.min(38, Math.pow((outsideDist - 24) * 0.145, 1.62) * (0.85 + 0.35 * Math.sin(x * 0.03 + z * 0.03)))
        : 0;

    return THREE.MathUtils.lerp(baseRoadY + 0.42, Math.max(-1.2, baseRoadY + dunes + ridgeRise + lavaDip), smooth);
  };

  const getGroundHeight = (x: number, z: number, hintT?: number): number => {
    const { idx, distSq } = findNearestSample(x, z, hintT);
    return getGroundHeightFromSample(x, z, idx, distSq);
  };

  const getGroundHeightNearIdx = (x: number, z: number, centerIdx: number): number => {
    let bestIdx = centerIdx;
    let bestDistSq = Infinity;
    for (let off = -3; off <= 3; off++) {
      const idx = (centerIdx + off + sampleCount) % sampleCount;
      const sp = samples[idx].p;
      const dx = x - sp.x;
      const dz = z - sp.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }
    return getGroundHeightFromSample(x, z, bestIdx, bestDistSq);
  };

  const getGroundNormal = (x: number, z: number, out: THREE.Vector3, hintT?: number): THREE.Vector3 => {
    const eps = 0.85;
    const { idx } = findNearestSample(x, z, hintT);
    const hL = getGroundHeightNearIdx(x - eps, z, idx);
    const hR = getGroundHeightNearIdx(x + eps, z, idx);
    const hD = getGroundHeightNearIdx(x, z - eps, idx);
    const hU = getGroundHeightNearIdx(x, z + eps, idx);
    out.set(hL - hR, 2 * eps, hD - hU).normalize();
    return out;
  };

  const sampleTrack = (x: number, z: number, hintT?: number): TrackSample => {
    const { idx, distSq } = findNearestSample(x, z, hintT);
    const s = samples[idx];
    const dx = x - s.p.x;
    const dz = z - s.p.z;
    const lateral = dx * s.right.x + dz * s.right.z;
    const height = getGroundHeightFromSample(x, z, idx, distSq);
    return {
      point: s.p,
      tangent: s.tan,
      normal: s.right,
      t: s.t,
      distance: s.dist,
      lateral,
      absLateral: Math.abs(lateral),
      halfWidth,
      height,
    };
  };

  const getPointAtT = (t: number, outPos: THREE.Vector3, outTan?: THREE.Vector3) => {
    const wrapped = ((t % 1) + 1) % 1;
    curve.getPointAt(wrapped, outPos);
    if (outTan) {
      curve.getTangentAt(wrapped, outTan).setY(0).normalize();
    }
  };

  // --- 1. Stage-Themed Terrain Mesh ---
  const terrainSize = 860;
  const terrainSegs = 112; // Slightly leaner for silky 60fps on mobile
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);

  let colLow = new THREE.Color('#c88e58');
  let colMid = new THREE.Color('#dfba87');
  let colHigh = new THREE.Color('#9a5233');
  if (stageId === 'night_dunes') {
    colLow = new THREE.Color('#27334e');
    colMid = new THREE.Color('#425374');
    colHigh = new THREE.Color('#1c2336');
  } else if (stageId === 'snowy_peaks') {
    colLow = new THREE.Color('#bfd6ea');
    colMid = new THREE.Color('#f1f6fb');
    colHigh = new THREE.Color('#64748b');
  } else if (stageId === 'volcanic_canyon') {
    colLow = new THREE.Color('#221c1a');
    colMid = new THREE.Color('#362b28');
    colHigh = new THREE.Color('#4c261d');
  }
  const tmpCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i) - 80;
    const vz = posAttr.getZ(i) - 5;
    const h = getGroundHeight(vx, vz);
    posAttr.setX(i, vx);
    posAttr.setY(i, h);
    posAttr.setZ(i, vz);

    if (h > 10) {
      tmpCol.copy(colLow).lerp(colHigh, Math.min(1, (h - 10) / 14));
    } else {
      tmpCol.copy(colLow).lerp(colMid, Math.min(1, Math.max(0, (h + 1) / 8)));
    }
    colors[i * 3] = tmpCol.r;
    colors[i * 3 + 1] = tmpCol.g;
    colors[i * 3 + 2] = tmpCol.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: stageId === 'snowy_peaks' ? null : textures.sandAlbedo,
    bumpMap: textures.sandBump,
    bumpScale: stageId === 'volcanic_canyon' ? 0.35 : 0.22,
    roughness: stageId === 'snowy_peaks' ? 0.85 : 0.94,
    metalness: stageId === 'volcanic_canyon' ? 0.08 : 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // --- 2. Graded Track Ribbon Overlay ---
  const ribbonVerts: number[] = [];
  const ribbonUvs: number[] = [];
  const ribbonIndices: number[] = [];
  const ribbonWidth = maxFence * 2.02;

  for (let i = 0; i <= sampleCount; i++) {
    const s = samples[i % sampleCount];
    const lx = s.p.x - s.right.x * (ribbonWidth / 2);
    const lz = s.p.z - s.right.z * (ribbonWidth / 2);
    const rx = s.p.x + s.right.x * (ribbonWidth / 2);
    const rz = s.p.z + s.right.z * (ribbonWidth / 2);
    ribbonVerts.push(lx, s.p.y + 0.1, lz, rx, s.p.y + 0.1, rz);
    const vCoord = i / sampleCount;
    ribbonUvs.push(0, vCoord, 1, vCoord);
    if (i < sampleCount) {
      const a = i * 2;
      ribbonIndices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const trackGeo = new THREE.BufferGeometry();
  trackGeo.setAttribute('position', new THREE.Float32BufferAttribute(ribbonVerts, 3));
  trackGeo.setAttribute('uv', new THREE.Float32BufferAttribute(ribbonUvs, 2));
  trackGeo.setIndex(ribbonIndices);
  trackGeo.computeVertexNormals();

  const trackTint =
    stageId === 'night_dunes'
      ? 0x627391
      : stageId === 'snowy_peaks'
      ? 0xdcebf7
      : stageId === 'volcanic_canyon'
      ? 0x453b38
      : 0xf4e3cf;

  const trackMat = new THREE.MeshStandardMaterial({
    color: trackTint,
    map: textures.trackAlbedo,
    bumpMap: textures.trackBump,
    bumpScale: 0.18,
    roughness: stageId === 'snowy_peaks' ? 0.56 : 0.9,
    metalness: stageId === 'snowy_peaks' ? 0.1 : 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const trackMesh = new THREE.Mesh(trackGeo, trackMat);
  trackMesh.receiveShadow = true;
  group.add(trackMesh);

  // --- 3. Solid 3D Track Border Curb Walls (sunk into terrain, exact visual match to maxFence) ---
  const colliders: WorldCollider[] = [];
  const wallVerts: number[] = [];
  const wallIndices: number[] = [];
  const wallHeight = stageId === 'volcanic_canyon' ? 1.15 : 0.92;
  const railThickness = 0.52;

  const lavaVerts: number[] = [];
  const lavaIndices: number[] = [];

  for (const side of [-1, 1]) {
    const baseVertOffset = wallVerts.length / 3;
    const lavaOffset = lavaVerts.length / 3;

    for (let i = 0; i <= sampleCount; i++) {
      const s = samples[i % sampleCount];
      // Inner face aligns just outside maxFence; top cap spans outward; outer face drops underground
      const ix = s.p.x + s.right.x * side * (maxFence + 0.08);
      const iz = s.p.z + s.right.z * side * (maxFence + 0.08);
      const ox = s.p.x + s.right.x * side * (maxFence + 0.08 + railThickness);
      const oz = s.p.z + s.right.z * side * (maxFence + 0.08 + railThickness);
      const yBottom = s.p.y - 1.8;
      const yTop = s.p.y + wallHeight;
      // 4 verts per cross-section: 0=innerBottom, 1=innerTop, 2=outerTop, 3=outerBottom
      wallVerts.push(ix, yBottom, iz, ix, yTop, iz, ox, yTop, oz, ox, yBottom, oz);

      if (i < sampleCount) {
        const a = baseVertOffset + i * 4;
        const b = a + 4;
        // Inner face
        wallIndices.push(a, a + 1, b, a + 1, b + 1, b);
        // Top cap
        wallIndices.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
        // Outer face
        wallIndices.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2);
      }

      if (stageId === 'volcanic_canyon') {
        const lix = s.p.x + s.right.x * side * (maxFence + 0.55);
        const liz = s.p.z + s.right.z * side * (maxFence + 0.55);
        const lox = s.p.x + s.right.x * side * (maxFence + 9.2);
        const loz = s.p.z + s.right.z * side * (maxFence + 9.2);
        const ly = s.p.y - 0.12;
        lavaVerts.push(lix, ly, liz, lox, ly, loz);
        if (i < sampleCount) {
          const la = lavaOffset + i * 2;
          lavaIndices.push(la, la + 2, la + 1, la + 1, la + 2, la + 3);
        }
      }
    }
  }

  const barrierGeo = new THREE.BufferGeometry();
  barrierGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallVerts, 3));
  barrierGeo.setIndex(wallIndices);
  barrierGeo.computeVertexNormals();

  const barrierColor =
    stageId === 'night_dunes'
      ? 0x1e293b
      : stageId === 'snowy_peaks'
      ? 0xe2e8f0
      : stageId === 'volcanic_canyon'
      ? 0x1f1918
      : 0x9c6540;
  const barrierEmissive =
    stageId === 'night_dunes'
      ? 0x0ea5e9
      : stageId === 'volcanic_canyon'
      ? 0x7c2d12
      : 0x000000;

  const barrierMat = new THREE.MeshStandardMaterial({
    color: barrierColor,
    emissive: barrierEmissive,
    emissiveIntensity: stageId === 'night_dunes' ? 0.35 : stageId === 'volcanic_canyon' ? 0.48 : 0,
    roughness: 0.72,
    metalness: 0.18,
    side: THREE.DoubleSide,
  });
  const barrierMesh = new THREE.Mesh(barrierGeo, barrierMat);
  barrierMesh.receiveShadow = true;
  group.add(barrierMesh);

  // Molten lava material reference for gentle pulse animation
  let lavaMat: THREE.MeshStandardMaterial | null = null;
  if (stageId === 'volcanic_canyon' && lavaVerts.length > 0) {
    const lavaGeo = new THREE.BufferGeometry();
    lavaGeo.setAttribute('position', new THREE.Float32BufferAttribute(lavaVerts, 3));
    lavaGeo.setIndex(lavaIndices);
    lavaGeo.computeVertexNormals();
    lavaMat = new THREE.MeshStandardMaterial({
      color: 0xff5a00,
      emissive: 0xff4500,
      emissiveIntensity: 1.9,
      roughness: 0.32,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const lavaMesh = new THREE.Mesh(lavaGeo, lavaMat);
    group.add(lavaMesh);
  }

  // --- 4. Towering Canyon Mesas / Alpine Peaks / Volcanic Spires (InstancedMesh + Solid Colliders) ---
  const mesaGeo =
    stageId === 'snowy_peaks'
      ? new THREE.ConeGeometry(1.0, 1.0, 7)
      : stageId === 'volcanic_canyon'
      ? new THREE.ConeGeometry(0.95, 1.0, 6)
      : new THREE.CylinderGeometry(0.68, 1.08, 1, 9, 3);
  const mp = mesaGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < mp.count; i++) {
    const px = mp.getX(i);
    const py = mp.getY(i);
    const pz = mp.getZ(i);
    const angle = Math.atan2(pz, px);
    const crag = 1 + Math.sin(angle * 5 + py * 3.5) * 0.12 + Math.cos(angle * 3 - py * 2) * 0.08;
    mp.setX(i, px * crag);
    mp.setZ(i, pz * crag);
    mp.setY(i, py + 0.5);
  }
  mesaGeo.computeVertexNormals();

  const mesaMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: stageId === 'snowy_peaks' ? null : textures.cliffAlbedo,
    bumpMap: textures.cliffBump,
    bumpScale: 0.75,
    roughness: 0.9,
    metalness: stageId === 'volcanic_canyon' ? 0.14 : 0.04,
  });

  const mesaTints =
    stageId === 'night_dunes'
      ? [0x334155, 0x26334a, 0x1e293b, 0x3b4d6b]
      : stageId === 'snowy_peaks'
      ? [0x64748b, 0x94a3b8, 0xcbd5e1, 0x7a8ea3]
      : stageId === 'volcanic_canyon'
      ? [0x29201f, 0x1f1918, 0x382520, 0x45221a]
      : [0xd1885e, 0xb86d46, 0x9e5938, 0xc77d55, 0xa8603e];

  const mesaMatrices: THREE.Matrix4[] = [];
  const mesaColors: THREE.Color[] = [];
  const dummy = new THREE.Object3D();

  const getMinFootprintY = (cx: number, cz: number, rx: number, rz: number): number => {
    const h0 = getGroundHeight(cx, cz);
    const h1 = getGroundHeight(cx + rx, cz);
    const h2 = getGroundHeight(cx - rx, cz);
    const h3 = getGroundHeight(cx, cz + rz);
    const h4 = getGroundHeight(cx, cz - rz);
    return Math.min(h0, h1, h2, h3, h4);
  };

  for (let i = 0; i < 60; i++) {
    const s = samples[Math.floor(rng() * sampleCount)];
    const side = rng() > 0.5 ? 1 : -1;
    const distOut = 40 + rng() * 140;
    const x = s.p.x + s.right.x * side * distOut;
    const z = s.p.z + s.right.z * side * distOut;
    if (sampleTrack(x, z).absLateral < 32) continue;

    const sx = 14 + rng() * 26;
    const sz = 14 + rng() * 24;
    const sy = (stageId === 'snowy_peaks' ? 28 + rng() * 52 : 18 + rng() * 44) + 14;
    const baseY = getMinFootprintY(x, z, sx * 0.9, sz * 0.9) - 14;
    dummy.position.set(x, baseY, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    mesaMatrices.push(dummy.matrix.clone());
    mesaColors.push(new THREE.Color(mesaTints[Math.floor(rng() * mesaTints.length)]));
    colliders.push({ x, z, r: Math.max(sx, sz) * 0.96, kind: 'wall' });
  }

  // Hero skyline landmarks (anchored deep into terrain)
  const heroMesas: Array<[number, number, number, number, number]> = [
    [-75, -290, 42, 62, 34],
    [85, -265, 36, 54, 28],
    [135, -125, 28, 46, 28],
    [-295, -280, 48, 68, 38],
  ];
  for (const [mx, mz, sx, sy, sz] of heroMesas) {
    const baseY = getMinFootprintY(mx, mz, sx * 0.9, sz * 0.9) - 16;
    dummy.position.set(mx, baseY, mz);
    dummy.rotation.set(0, rng() * Math.PI, 0);
    dummy.scale.set(sx, sy + 16, sz);
    dummy.updateMatrix();
    mesaMatrices.push(dummy.matrix.clone());
    mesaColors.push(new THREE.Color(mesaTints[0]));
    colliders.push({ x: mx, z: mz, r: Math.max(sx, sz) * 0.96, kind: 'wall' });
  }

  const mesaInst = new THREE.InstancedMesh(mesaGeo, mesaMat, mesaMatrices.length);
  mesaMatrices.forEach((m, idx) => {
    mesaInst.setMatrixAt(idx, m);
    mesaInst.setColorAt(idx, mesaColors[idx]);
  });
  mesaInst.instanceMatrix.needsUpdate = true;
  if (mesaInst.instanceColor) mesaInst.instanceColor.needsUpdate = true;
  mesaInst.receiveShadow = true;
  mesaInst.computeBoundingSphere();
  group.add(mesaInst);

  // --- 5. Scattered Rocks / Boulders (ALL with solid bounding sphere colliders) ---
  const rockGeo = new THREE.DodecahedronGeometry(1, 0); // Low-poly faceted look
  const rp = rockGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < rp.count; i++) {
    const rx = rp.getX(i);
    const ry = rp.getY(i);
    const rz = rp.getZ(i);
    const n = 0.88 + 0.22 * Math.sin(rx * 3.1 + ry * 2.4) * Math.cos(rz * 2.7);
    rp.setXYZ(i, rx * n, (ry * 0.72 + 0.35) * n, rz * n);
  }
  rockGeo.computeVertexNormals();
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: stageId === 'snowy_peaks' ? null : textures.cliffAlbedo,
    roughness: 0.9,
    metalness: stageId === 'volcanic_canyon' ? 0.14 : 0.04,
  });

  const rockMatrices: THREE.Matrix4[] = [];
  const rockColors: THREE.Color[] = [];
  for (let i = 0; i < 105; i++) {
    const s = samples[Math.floor(rng() * sampleCount)];
    const side = rng() > 0.5 ? 1 : -1;
    const lat = maxFence + 2.8 + rng() * 26;
    const x = s.p.x + s.right.x * side * lat;
    const z = s.p.z + s.right.z * side * lat;
    if (sampleTrack(x, z).absLateral < maxFence + 2.2) continue;

    const r = 1.2 + rng() * 2.2;
    const sx = r * (0.9 + rng() * 0.35);
    const sy = r * (0.65 + rng() * 0.55);
    const sz = r * (0.9 + rng() * 0.35);
    dummy.position.set(x, getGroundHeight(x, z) - r * 0.15, z);
    dummy.rotation.set(rng() * 0.35, rng() * Math.PI * 2, rng() * 0.35);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rockMatrices.push(dummy.matrix.clone());
    rockColors.push(new THREE.Color(mesaTints[Math.floor(rng() * mesaTints.length)]));
    colliders.push({ x, z, r: Math.max(sx, sz) * 0.96, kind: 'rock' });
  }
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockMatrices.length);
  rockMatrices.forEach((m, idx) => {
    rockInst.setMatrixAt(idx, m);
    rockInst.setColorAt(idx, rockColors[idx]);
  });
  rockInst.instanceMatrix.needsUpdate = true;
  if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  rockInst.computeBoundingSphere();
  group.add(rockInst);

  // --- 6. Stage Flora: Pine Trees (Snowy Peaks) or Desert Scrub Bushes ---
  if (stageId === 'snowy_peaks') {
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 2.2, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3324, roughness: 0.92 });
    const foliageGeo = new THREE.ConeGeometry(2.1, 5.2, 7);
    const foliageMat = new THREE.MeshStandardMaterial({ color: 0x1e4a3d, roughness: 0.88 });
    const capGeo = new THREE.ConeGeometry(1.42, 2.0, 7);
    const capMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.82 });

    const trunkMats: THREE.Matrix4[] = [];
    const folMats: THREE.Matrix4[] = [];
    const capMats: THREE.Matrix4[] = [];

    for (let i = 0; i < 130; i++) {
      const s = samples[Math.floor(rng() * sampleCount)];
      const side = rng() > 0.5 ? 1 : -1;
      const lat = maxFence + 3.2 + rng() * 36;
      const x = s.p.x + s.right.x * side * lat;
      const z = s.p.z + s.right.z * side * lat;
      if (sampleTrack(x, z).absLateral < maxFence + 2.6) continue;

      const sc = 0.85 + rng() * 0.95;
      const gy = getGroundHeight(x, z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);

      dummy.position.set(x, gy + 1.0 * sc, z);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunkMats.push(dummy.matrix.clone());

      dummy.position.set(x, gy + 3.8 * sc, z);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      folMats.push(dummy.matrix.clone());

      dummy.position.set(x, gy + 5.7 * sc, z);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      capMats.push(dummy.matrix.clone());

      colliders.push({ x, z, r: 0.85 * sc, kind: 'tree' });
    }

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, trunkMats.length);
    const folInst = new THREE.InstancedMesh(foliageGeo, foliageMat, folMats.length);
    const capInst = new THREE.InstancedMesh(capGeo, capMat, capMats.length);
    trunkMats.forEach((m, i) => trunkInst.setMatrixAt(i, m));
    folMats.forEach((m, i) => folInst.setMatrixAt(i, m));
    capMats.forEach((m, i) => capInst.setMatrixAt(i, m));
    trunkInst.instanceMatrix.needsUpdate = true;
    folInst.instanceMatrix.needsUpdate = true;
    capInst.instanceMatrix.needsUpdate = true;
    folInst.castShadow = true;
    group.add(trunkInst, folInst, capInst);
  } else if (stageId !== 'volcanic_canyon') {
    const bushGeo = new THREE.IcosahedronGeometry(0.65, 0);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0.0 });
    const bushMatrices: THREE.Matrix4[] = [];
    const bushColors: THREE.Color[] = [];
    const bushTints =
      stageId === 'night_dunes'
        ? [0x26383a, 0x1e2c32, 0x334142]
        : [0x6e7346, 0x7d7a4a, 0x5c633b, 0x8a7d50];
    for (let i = 0; i < 140; i++) {
      const s = samples[Math.floor(rng() * sampleCount)];
      const side = rng() > 0.5 ? 1 : -1;
      const lat = maxFence + 2.4 + rng() * 24;
      const x = s.p.x + s.right.x * side * lat;
      const z = s.p.z + s.right.z * side * lat;
      if (sampleTrack(x, z).absLateral < maxFence + 1.8) continue;

      const sc = 0.7 + rng() * 1.05;
      dummy.position.set(x, getGroundHeight(x, z) + 0.2 * sc, z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.scale.set(sc * 1.25, sc * 0.72, sc * 1.15);
      dummy.updateMatrix();
      bushMatrices.push(dummy.matrix.clone());
      bushColors.push(new THREE.Color(bushTints[Math.floor(rng() * bushTints.length)]));
    }
    const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, bushMatrices.length);
    bushMatrices.forEach((m, idx) => {
      bushInst.setMatrixAt(idx, m);
      bushInst.setColorAt(idx, bushColors[idx]);
    });
    bushInst.instanceMatrix.needsUpdate = true;
    if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
    bushInst.receiveShadow = true;
    bushInst.computeBoundingSphere();
    group.add(bushInst);
  }

  // --- 7. Trackside Marker Posts / Glowing Beacons (all with solid post colliders) ---
  const postGeo = new THREE.CylinderGeometry(0.14, 0.17, 2.35, 6);
  const postColor =
    stageId === 'night_dunes'
      ? 0x38bdf8
      : stageId === 'snowy_peaks'
      ? 0xef4444
      : stageId === 'volcanic_canyon'
      ? 0xf97316
      : 0xea580c;
  const postMat = new THREE.MeshStandardMaterial({
    color: postColor,
    emissive: stageId === 'night_dunes' || stageId === 'volcanic_canyon' ? postColor : 0x000000,
    emissiveIntensity: stageId === 'night_dunes' ? 1.5 : stageId === 'volcanic_canyon' ? 1.1 : 0,
    roughness: 0.45,
    metalness: 0.18,
  });

  const postMatrices: THREE.Matrix4[] = [];
  for (let i = 0; i < sampleCount; i += 8) {
    const s = samples[i];
    for (const side of [-1, 1]) {
      const x = s.p.x + s.right.x * side * (maxFence + 0.55);
      const z = s.p.z + s.right.z * side * (maxFence + 0.55);
      const y = s.p.y + 1.15;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, side * 0.04);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postMatrices.push(dummy.matrix.clone());
      colliders.push({ x, z, r: 0.42, kind: 'post' });
    }
  }
  const postInst = new THREE.InstancedMesh(postGeo, postMat, postMatrices.length);
  postMatrices.forEach((m, idx) => postInst.setMatrixAt(idx, m));
  postInst.instanceMatrix.needsUpdate = true;
  postInst.computeBoundingSphere();
  group.add(postInst);

  // --- 8. Checkpoint & Start/Finish Arches (solid leg colliders + glowing accents at night/volcanic) ---
  const checkpoints: StageWorld['checkpoints'] = [];
  const checkpointTs = [0.0, 0.25, 0.5, 0.75];
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x221f1c, roughness: 0.45, metalness: 0.72 });
  const bannerMat = new THREE.MeshStandardMaterial({
    map: textures.bannerTex,
    emissive: stageId === 'night_dunes' ? 0x0c4a6e : stageId === 'volcanic_canyon' ? 0x7c2d12 : 0x000000,
    emissiveIntensity: stageId === 'night_dunes' ? 0.85 : stageId === 'volcanic_canyon' ? 0.65 : 0,
    roughness: 0.55,
    metalness: 0.15,
    side: THREE.FrontSide,
  });

  const glowColor =
    stageId === 'night_dunes' ? 0x38bdf8 : stageId === 'snowy_peaks' ? 0xef4444 : stageId === 'volcanic_canyon' ? 0xff6b1a : 0xf59e0b;

  for (let idx = 0; idx < checkpointTs.length; idx++) {
    const ct = checkpointTs[idx];
    const pos = new THREE.Vector3();
    const tan = new THREE.Vector3();
    getPointAtT(ct, pos, tan);
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();
    const yaw = Math.atan2(tan.x, tan.z);

    const arch = new THREE.Group();
    arch.position.copy(pos);
    arch.rotation.y = yaw;

    const span = maxFence * 2.18;
    const h = 11.6;
    const legGeo = new THREE.CylinderGeometry(0.32, 0.4, h, 8);
    const legL = new THREE.Mesh(legGeo, trussMat);
    legL.position.set(-span / 2, h / 2, 0);
    legL.castShadow = true;
    arch.add(legL);

    const legR = new THREE.Mesh(legGeo, trussMat);
    legR.position.set(span / 2, h / 2, 0);
    legR.castShadow = true;
    arch.add(legR);

    // Exact world-space colliders for both arch legs
    for (const sx of [-1, 1]) {
      const lx = pos.x + right.x * sx * (span / 2);
      const lz = pos.z + right.z * sx * (span / 2);
      colliders.push({ x: lx, z: lz, r: 0.72, kind: 'arch' });
    }

    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(span + 1.2, 0.55, 0.65), trussMat);
    topBeam.position.set(0, h, 0);
    arch.add(topBeam);

    // Dual back-to-back single-sided banners positioned high above the camera sightline
    const bannerGeo = new THREE.PlaneGeometry(span * 0.88, 2.25);
    const bannerBack = new THREE.Mesh(bannerGeo, bannerMat);
    bannerBack.position.set(0, h - 1.25, -0.06);
    bannerBack.rotation.y = Math.PI;
    arch.add(bannerBack);

    const bannerFront = new THREE.Mesh(bannerGeo, bannerMat);
    bannerFront.position.set(0, h - 1.25, 0.06);
    arch.add(bannerFront);

    const flagMat = new THREE.MeshStandardMaterial({
      color: idx === 0 ? 0xfbbf24 : glowColor,
      emissive: stageId === 'night_dunes' || stageId === 'volcanic_canyon' ? (idx === 0 ? 0xf59e0b : glowColor) : 0x000000,
      emissiveIntensity: stageId === 'night_dunes' ? 1.85 : stageId === 'volcanic_canyon' ? 1.4 : 0,
      roughness: 0.4,
    });
    for (const sx of [-1, 1]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.0, 0.78), flagMat);
      f.position.set(sx * (span / 2 + 0.5), 3.2, 0);
      arch.add(f);
    }

    // Glowing overhead strip on Night Dunes & Volcanic Canyon
    if (stageId === 'night_dunes' || stageId === 'volcanic_canyon') {
      const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(span + 0.4, 0.22, 0.82), flagMat);
      neonStrip.position.set(0, h - 0.1, 0);
      arch.add(neonStrip);
    }

    group.add(arch);
    checkpoints.push({ t: ct, pos, yaw });
  }

  // --- 9. Collectible Golden Coins ---
  const coins: CoinPickup[] = [];
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: stageId === 'night_dunes' ? 1.05 : 0.48,
    metalness: 0.9,
    roughness: 0.16,
  });
  const coinRimMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    metalness: 0.92,
    roughness: 0.14,
  });
  const coinBodyGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.18, 16);
  coinBodyGeo.rotateX(Math.PI / 2);
  const coinRingGeo = new THREE.TorusGeometry(0.66, 0.08, 6, 16);

  const totalCoins = 28;
  for (let i = 0; i < totalCoins; i++) {
    const t = ((i + 0.45) / totalCoins) % 1;
    const s = samples[Math.floor(t * sampleCount) % sampleCount];
    const latOffset = Math.sin(i * 1.35) * (halfWidth * 0.48);
    const x = s.p.x + s.right.x * latOffset;
    const z = s.p.z + s.right.z * latOffset;
    const baseY = getGroundHeight(x, z) + 1.45;

    const cg = new THREE.Group();
    const disc = new THREE.Mesh(coinBodyGeo, coinMat);
    const rim = new THREE.Mesh(coinRingGeo, coinRimMat);
    rim.position.z = 0.08;
    const rimBack = new THREE.Mesh(coinRingGeo, coinRimMat);
    rimBack.position.z = -0.08;
    cg.add(disc, rim, rimBack);
    cg.position.set(x, baseY, z);
    group.add(cg);

    coins.push({
      id: i,
      mesh: cg,
      position: new THREE.Vector3(x, baseY, z),
      baseY,
      collected: false,
      respawnTimer: 0,
    });
  }

  // --- 10. Falling Snow Particle System (Snowy Peaks only, lightweight Points wrapping camera) ---
  let snowPoints: THREE.Points | null = null;
  const snowSpan = 64;
  const snowHeight = 28;
  if (stageId === 'snowy_peaks') {
    const snowCount = 480;
    const sp = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      sp[i * 3] = (rng() - 0.5) * snowSpan;
      sp[i * 3 + 1] = rng() * snowHeight;
      sp[i * 3 + 2] = (rng() - 0.5) * snowSpan;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const snowMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.42,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    snowPoints = new THREE.Points(snowGeo, snowMat);
    group.add(snowPoints);
  }

  const updateWorld = (dt: number, elapsed: number, focusPos: THREE.Vector3) => {
    for (let i = 0; i < coins.length; i++) {
      const c = coins[i];
      if (c.collected) {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          c.collected = false;
          c.mesh.visible = true;
        }
        continue;
      }
      c.mesh.rotation.y = elapsed * 2.4 + c.id * 0.4;
      c.mesh.position.y = c.baseY + Math.sin(elapsed * 3.1 + c.id) * 0.25;
    }

    if (lavaMat) {
      lavaMat.emissiveIntensity = 1.65 + Math.sin(elapsed * 2.4) * 0.45;
    }

    if (snowPoints && Number.isFinite(focusPos.x) && Number.isFinite(focusPos.y) && Number.isFinite(focusPos.z)) {
      const attr = snowPoints.geometry.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const halfSpan = snowSpan * 0.5;
      const fx = focusPos.x;
      const fy = focusPos.y;
      const fz = focusPos.z;
      const minY = fy - 2;
      for (let i = 0; i < arr.length; i += 3) {
        let sx = arr[i] + Math.sin(elapsed + i * 0.03) * dt * 1.1;
        let sy = arr[i + 1] - dt * 6.8;
        let sz = arr[i + 2] + dt * 1.8;

        // O(1) modular wrap tightly around player position (never loops/freezes)
        sy = minY + (((sy - minY) % snowHeight) + snowHeight) % snowHeight;
        sx = fx - halfSpan + ((((sx - (fx - halfSpan)) % snowSpan) + snowSpan) % snowSpan);
        sz = fz - halfSpan + ((((sz - (fz - halfSpan)) % snowSpan) + snowSpan) % snowSpan);

        arr[i] = sx;
        arr[i + 1] = sy;
        arr[i + 2] = sz;
      }
      attr.needsUpdate = true;
    }
  };

  const dispose = () => {
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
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
    stage,
    curve,
    trackLength,
    halfWidth,
    barrierOffset,
    maxFence,
    samples,
    checkpoints,
    coins,
    colliders,
    getGroundHeight,
    getGroundNormal,
    sampleTrack,
    getPointAtT,
    updateWorld,
    minimapPoints,
    group,
    dispose,
  };
}
