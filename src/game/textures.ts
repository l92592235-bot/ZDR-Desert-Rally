import * as THREE from 'three';

export interface ProceduralTextureSet {
  sandAlbedo: THREE.CanvasTexture;
  sandBump: THREE.CanvasTexture;
  trackAlbedo: THREE.CanvasTexture;
  trackBump: THREE.CanvasTexture;
  cliffAlbedo: THREE.CanvasTexture;
  cliffBump: THREE.CanvasTexture;
  tireTread: THREE.CanvasTexture;
  tireBump: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dustPuff: THREE.CanvasTexture;
  garageFloor: THREE.CanvasTexture;
  garageWall: THREE.CanvasTexture;
  diamondPlate: THREE.CanvasTexture;
  garageBackdrop: THREE.CanvasTexture;
  bannerTex: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  wrap: THREE.Wrapping = THREE.RepeatWrapping
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, anisotropy));
  tex.needsUpdate = true;
  return tex;
}

function createNoiseSeeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createNumberPlateTexture(numStr: string, accentHex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 160);
  // Dark carbon diagonal backing
  ctx.fillStyle = '#181411';
  ctx.fillRect(0, 0, 256, 160);

  // Diagonal racing stripe
  ctx.fillStyle = accentHex;
  ctx.beginPath();
  ctx.moveTo(0, 160);
  ctx.lineTo(130, 0);
  ctx.lineTo(176, 0);
  ctx.lineTo(46, 160);
  ctx.closePath();
  ctx.fill();

  // White plate box
  ctx.fillStyle = '#f5f2eb';
  ctx.fillRect(88, 22, 132, 116);
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 5;
  ctx.strokeRect(88, 22, 132, 116);

  // Number text
  ctx.fillStyle = '#14110f';
  ctx.font = 'italic 900 84px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(numStr, 154, 83);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const disposables: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    disposables.push(t);
    return t;
  };

  // 1. Desert Sand Albedo + Bump (wind-blown ripples + warm ochre grains)
  const [sandC, sandCtx] = makeCanvas(512, 512);
  const [sandBC, sandBCtx] = makeCanvas(512, 512);
  const rng1 = createNoiseSeeded(101);
  sandCtx.fillStyle = '#cfa06e';
  sandCtx.fillRect(0, 0, 512, 512);
  sandBCtx.fillStyle = '#808080';
  sandBCtx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin((y / 512) * Math.PI * 18) * 10;
    const shade = Math.round(wave);
    const r = Math.min(255, Math.max(0, 207 + shade));
    const g = Math.min(255, Math.max(0, 160 + shade));
    const b = Math.min(255, Math.max(0, 110 + Math.round(shade * 0.7)));
    sandCtx.fillStyle = `rgb(${r},${g},${b})`;
    sandCtx.fillRect(0, y, 512, 2);

    const bv = Math.min(255, Math.max(0, 128 + Math.round(wave * 3.8)));
    sandBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    sandBCtx.fillRect(0, y, 512, 2);
  }
  for (let i = 0; i < 6500; i++) {
    const x = rng1() * 512;
    const y = rng1() * 512;
    const bright = rng1() > 0.5;
    sandCtx.fillStyle = bright ? 'rgba(255,232,195,0.22)' : 'rgba(130,85,48,0.18)';
    sandCtx.fillRect(x, y, 2, 2);
    sandBCtx.fillStyle = bright ? 'rgba(220,220,220,0.2)' : 'rgba(40,40,40,0.2)';
    sandBCtx.fillRect(x, y, 2, 2);
  }
  const sandAlbedo = track(configureTexture(sandC, true, maxAnisotropy, 18, 18));
  const sandBump = track(configureTexture(sandBC, false, maxAnisotropy, 18, 18));

  // 2. Rally Track Surface (packed sand with parallel tire ruts & darker dusty shoulders)
  const [trkC, trkCtx] = makeCanvas(512, 512);
  const [trkBC, trkBCtx] = makeCanvas(512, 512);
  const rng2 = createNoiseSeeded(202);
  const grad = trkCtx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0.0, '#c89260');
  grad.addColorStop(0.12, '#b88150');
  grad.addColorStop(0.28, '#a67042');
  grad.addColorStop(0.5, '#c49060');
  grad.addColorStop(0.72, '#a67042');
  grad.addColorStop(0.88, '#b88150');
  grad.addColorStop(1.0, '#c89260');
  trkCtx.fillStyle = grad;
  trkCtx.fillRect(0, 0, 512, 512);
  trkBCtx.fillStyle = '#888888';
  trkBCtx.fillRect(0, 0, 512, 512);

  // Subtle carved tire ruts
  const rutPositions = [110, 146, 182, 330, 366, 402];
  for (const rx of rutPositions) {
    const rg = trkCtx.createLinearGradient(rx - 18, 0, rx + 18, 0);
    rg.addColorStop(0, 'rgba(90,54,28,0)');
    rg.addColorStop(0.5, 'rgba(84,49,24,0.38)');
    rg.addColorStop(1, 'rgba(90,54,28,0)');
    trkCtx.fillStyle = rg;
    trkCtx.fillRect(rx - 18, 0, 36, 512);

    const brg = trkBCtx.createLinearGradient(rx - 18, 0, rx + 18, 0);
    brg.addColorStop(0, 'rgba(136,136,136,0)');
    brg.addColorStop(0.5, 'rgba(40,40,40,0.65)');
    brg.addColorStop(1, 'rgba(136,136,136,0)');
    trkBCtx.fillStyle = brg;
    trkBCtx.fillRect(rx - 18, 0, 36, 512);
  }
  // Fine gravel & chevron ripples inside ruts
  for (let i = 0; i < 4500; i++) {
    const x = rng2() * 512;
    const y = rng2() * 512;
    const w = 1 + rng2() * 3;
    trkCtx.fillStyle = rng2() > 0.45 ? 'rgba(245,212,172,0.18)' : 'rgba(95,58,30,0.24)';
    trkCtx.fillRect(x, y, w, 2);
  }
  for (let y = 0; y < 512; y += 16) {
    trkBCtx.fillStyle = 'rgba(200,200,200,0.16)';
    for (const rx of [146, 366]) {
      trkBCtx.fillRect(rx - 14, y, 28, 3);
    }
  }
  const trackAlbedo = track(configureTexture(trkC, true, maxAnisotropy, 1, 24));
  const trackBump = track(configureTexture(trkBC, false, maxAnisotropy, 1, 24));

  // 3. Stratified Sandstone Cliff Albedo + Bump
  const [clfC, clfCtx] = makeCanvas(512, 512);
  const [clfBC, clfBCtx] = makeCanvas(512, 512);
  const rng3 = createNoiseSeeded(303);
  clfCtx.fillStyle = '#9d5939';
  clfCtx.fillRect(0, 0, 512, 512);
  clfBCtx.fillStyle = '#808080';
  clfBCtx.fillRect(0, 0, 512, 512);

  const bands = ['#8f4d30', '#a9623e', '#c07a4f', '#7d4128', '#b56e46', '#975335'];
  let yy = 0;
  while (yy < 512) {
    const bh = 10 + Math.floor(rng3() * 32);
    clfCtx.fillStyle = bands[Math.floor(rng3() * bands.length)];
    clfCtx.fillRect(0, yy, 512, bh);
    const bVal = 70 + Math.floor(rng3() * 120);
    clfBCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    clfBCtx.fillRect(0, yy, 512, bh);
    yy += bh;
  }
  // Vertical fissure cracks
  for (let i = 0; i < 42; i++) {
    const x = rng3() * 512;
    clfCtx.strokeStyle = 'rgba(48,22,12,0.38)';
    clfCtx.lineWidth = 1.5 + rng3() * 2.5;
    clfCtx.beginPath();
    clfCtx.moveTo(x, 0);
    let cx = x;
    for (let y = 0; y <= 512; y += 32) {
      cx += (rng3() - 0.5) * 14;
      clfCtx.lineTo(cx, y);
    }
    clfCtx.stroke();
  }
  const cliffAlbedo = track(configureTexture(clfC, true, maxAnisotropy, 2, 1));
  const cliffBump = track(configureTexture(clfBC, false, maxAnisotropy, 2, 1));

  // 4. Knobby Off-Road Tire Tread
  const [trC, trCtx] = makeCanvas(256, 256);
  const [trBC, trBCtx] = makeCanvas(256, 256);
  trCtx.fillStyle = '#1b1918';
  trCtx.fillRect(0, 0, 256, 256);
  trBCtx.fillStyle = '#202020';
  trBCtx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 32) {
    // Dusty sandy grooves + raised dark lugs
    trCtx.fillStyle = '#332d28';
    trCtx.fillRect(8, y + 4, 72, 18);
    trCtx.fillRect(176, y + 4, 72, 18);
    trCtx.fillRect(92, y + 14, 72, 16);

    trCtx.fillStyle = 'rgba(176,128,84,0.28)';
    trCtx.fillRect(0, y + 24, 256, 6);

    trBCtx.fillStyle = '#efefef';
    trBCtx.fillRect(8, y + 4, 72, 18);
    trBCtx.fillRect(176, y + 4, 72, 18);
    trBCtx.fillRect(92, y + 14, 72, 16);
  }
  const tireTread = track(configureTexture(trC, true, maxAnisotropy, 1, 3));
  const tireBump = track(configureTexture(trBC, false, maxAnisotropy, 1, 3));

  // 5. Soft Radial Contact Shadow
  const [shC, shCtx] = makeCanvas(256, 256);
  const shGrad = shCtx.createRadialGradient(128, 128, 16, 128, 128, 120);
  shGrad.addColorStop(0, 'rgba(12, 8, 5, 0.72)');
  shGrad.addColorStop(0.55, 'rgba(18, 11, 6, 0.34)');
  shGrad.addColorStop(1, 'rgba(18, 11, 6, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 256, 256);
  const contactShadow = track(configureTexture(shC, true, 1, 1, 1, THREE.ClampToEdgeWrapping));

  // 6. Soft Dust Puff Sprite
  const [dpC, dpCtx] = makeCanvas(128, 128);
  const dpGrad = dpCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  dpGrad.addColorStop(0, 'rgba(232, 198, 152, 0.92)');
  dpGrad.addColorStop(0.45, 'rgba(210, 168, 120, 0.55)');
  dpGrad.addColorStop(0.8, 'rgba(186, 140, 96, 0.16)');
  dpGrad.addColorStop(1, 'rgba(186, 140, 96, 0)');
  dpCtx.fillStyle = dpGrad;
  dpCtx.fillRect(0, 0, 128, 128);
  const dustPuff = track(configureTexture(dpC, true, 1, 1, 1, THREE.ClampToEdgeWrapping));

  // 7. Garage Concrete Floor with Yellow Safety Bay Lines
  const [gfC, gfCtx] = makeCanvas(512, 512);
  const rng4 = createNoiseSeeded(404);
  gfCtx.fillStyle = '#5c5b58';
  gfCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6000; i++) {
    const x = rng4() * 512;
    const y = rng4() * 512;
    const s = 2 + rng4() * 6;
    gfCtx.fillStyle = rng4() > 0.5 ? 'rgba(215,212,202,0.06)' : 'rgba(28,26,24,0.09)';
    gfCtx.fillRect(x, y, s, s);
  }
  // Expansion joints
  gfCtx.strokeStyle = 'rgba(30,28,26,0.45)';
  gfCtx.lineWidth = 3;
  gfCtx.strokeRect(2, 2, 508, 254);
  gfCtx.strokeRect(2, 256, 508, 254);
  // Subtle sandy tire tracks
  gfCtx.fillStyle = 'rgba(176,136,92,0.09)';
  gfCtx.fillRect(100, 0, 68, 512);
  gfCtx.fillRect(344, 0, 68, 512);
  // Yellow safety border lines
  gfCtx.fillStyle = 'rgba(234,179,8,0.58)';
  gfCtx.fillRect(42, 0, 10, 512);
  gfCtx.fillRect(460, 0, 10, 512);
  const garageFloor = track(configureTexture(gfC, true, maxAnisotropy, 3, 3));

  // 8. Garage Corrugated Metal Wall
  const [gwC, gwCtx] = makeCanvas(256, 256);
  gwCtx.fillStyle = '#484542';
  gwCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    gwCtx.fillStyle = 'rgba(255,255,255,0.06)';
    gwCtx.fillRect(x, 0, 6, 256);
    gwCtx.fillStyle = 'rgba(0,0,0,0.16)';
    gwCtx.fillRect(x + 8, 0, 6, 256);
  }
  // Subtle lower dust staining
  const wallDust = gwCtx.createLinearGradient(0, 150, 0, 256);
  wallDust.addColorStop(0, 'rgba(165,125,84,0)');
  wallDust.addColorStop(1, 'rgba(165,125,84,0.22)');
  gwCtx.fillStyle = wallDust;
  gwCtx.fillRect(0, 150, 256, 106);
  const garageWall = track(configureTexture(gwC, true, maxAnisotropy, 4, 2));

  // 9. Diamond Plate Steel Ramp Texture
  const [dmC, dmCtx] = makeCanvas(128, 128);
  dmCtx.fillStyle = '#3c3b3a';
  dmCtx.fillRect(0, 0, 128, 128);
  dmCtx.fillStyle = '#5c5b59';
  for (let y = 8; y < 128; y += 16) {
    for (let x = 8; x < 128; x += 16) {
      dmCtx.save();
      dmCtx.translate(x, y);
      dmCtx.rotate(((x + y) / 16) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
      dmCtx.fillRect(-5, -1.6, 10, 3.2);
      dmCtx.restore();
    }
  }
  const diamondPlate = track(configureTexture(dmC, true, maxAnisotropy, 2, 2));

  // 10. Garage Open-Bay Desert Mesa Panorama Backdrop
  const [gbC, gbCtx] = makeCanvas(1024, 512);
  const skyG = gbCtx.createLinearGradient(0, 0, 0, 320);
  skyG.addColorStop(0, '#9fc4dc');
  skyG.addColorStop(0.55, '#f2ddc0');
  skyG.addColorStop(1, '#fbe7c6');
  gbCtx.fillStyle = skyG;
  gbCtx.fillRect(0, 0, 1024, 340);
  // Warm sun glow
  const sunG = gbCtx.createRadialGradient(540, 175, 10, 540, 175, 220);
  sunG.addColorStop(0, 'rgba(255,250,235,0.95)');
  sunG.addColorStop(0.35, 'rgba(253,215,150,0.45)');
  sunG.addColorStop(1, 'rgba(253,215,150,0)');
  gbCtx.fillStyle = sunG;
  gbCtx.fillRect(0, 0, 1024, 360);
  // Distant hazy mesas
  gbCtx.fillStyle = '#c89b79';
  gbCtx.beginPath();
  gbCtx.moveTo(0, 320);
  gbCtx.lineTo(0, 210);
  gbCtx.lineTo(90, 200);
  gbCtx.lineTo(130, 145);
  gbCtx.lineTo(290, 140);
  gbCtx.lineTo(325, 225);
  gbCtx.lineTo(480, 240);
  gbCtx.lineTo(680, 220);
  gbCtx.lineTo(720, 145);
  gbCtx.lineTo(890, 148);
  gbCtx.lineTo(940, 195);
  gbCtx.lineTo(1024, 190);
  gbCtx.lineTo(1024, 320);
  gbCtx.closePath();
  gbCtx.fill();
  // Foreground sunlit dunes
  const duneG = gbCtx.createLinearGradient(0, 270, 0, 512);
  duneG.addColorStop(0, '#e3be8d');
  duneG.addColorStop(1, '#c38f5b');
  gbCtx.fillStyle = duneG;
  gbCtx.beginPath();
  gbCtx.moveTo(0, 512);
  gbCtx.lineTo(0, 310);
  gbCtx.quadraticCurveTo(260, 250, 540, 308);
  gbCtx.quadraticCurveTo(800, 345, 1024, 285);
  gbCtx.lineTo(1024, 512);
  gbCtx.closePath();
  gbCtx.fill();
  const garageBackdrop = track(configureTexture(gbC, true, maxAnisotropy, 1, 1, THREE.ClampToEdgeWrapping));

  // 11. Rally Checkpoint Gate Banner Texture
  const [bnC, bnCtx] = makeCanvas(512, 128);
  bnCtx.fillStyle = '#1a1410';
  bnCtx.fillRect(0, 0, 512, 128);
  // Checkered edges
  for (let y = 0; y < 128; y += 32) {
    for (let x = 0; x < 64; x += 32) {
      bnCtx.fillStyle = (x / 32 + y / 32) % 2 === 0 ? '#f8fafc' : '#ea580c';
      bnCtx.fillRect(x, y, 32, 32);
      bnCtx.fillRect(448 + x, y, 32, 32);
    }
  }
  // Center orange glow bar + ZDR text
  bnCtx.fillStyle = '#ea580c';
  bnCtx.fillRect(64, 10, 384, 8);
  bnCtx.fillRect(64, 110, 384, 8);
  bnCtx.fillStyle = '#fef08a';
  bnCtx.font = 'italic 900 58px "Chakra Petch", sans-serif';
  bnCtx.textAlign = 'center';
  bnCtx.textBaseline = 'middle';
  bnCtx.fillText('ZDR RALLY', 256, 66);
  const bannerTex = track(configureTexture(bnC, true, maxAnisotropy, 1, 1, THREE.ClampToEdgeWrapping));

  return {
    sandAlbedo,
    sandBump,
    trackAlbedo,
    trackBump,
    cliffAlbedo,
    cliffBump,
    tireTread,
    tireBump,
    contactShadow,
    dustPuff,
    garageFloor,
    garageWall,
    diamondPlate,
    garageBackdrop,
    bannerTex,
    dispose: () => {
      for (const t of disposables) t.dispose();
    },
  };
}
