import * as THREE from 'three';

function makeCanvas(width = 256, height = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createVillageTextures(maxAnisotropy: number) {
  // 1. Dusty village earth + grass patches
  const groundC = makeCanvas(512, 512);
  groundC.ctx.fillStyle = '#8C744E';
  groundC.ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 4;
    const roll = Math.random();
    groundC.ctx.fillStyle =
      roll < 0.35
        ? 'rgba(90, 114, 54, 0.38)'
        : roll < 0.7
          ? 'rgba(116, 92, 56, 0.35)'
          : 'rgba(166, 141, 96, 0.25)';
    groundC.ctx.fillRect(x, y, r, r);
  }
  const groundMap = finalizeColorTexture(groundC.canvas, maxAnisotropy, 24, 24);

  // 2. Red-terracotta Bihar brick wall texture
  const brickC = makeCanvas(256, 256);
  brickC.ctx.fillStyle = '#9D8C7A'; // mortar
  brickC.ctx.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 4;
  const bh = 256 / rows;
  const bw = 256 / cols;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 140 + Math.floor(Math.random() * 38);
      const g = 62 + Math.floor(Math.random() * 24);
      const b = 42 + Math.floor(Math.random() * 18);
      brickC.ctx.fillStyle = `rgb(${shade},${g},${b})`;
      brickC.ctx.fillRect(c * bw + offset + 2, r * bh + 2, bw - 4, bh - 4);
    }
  }
  const brickMap = finalizeColorTexture(brickC.canvas, maxAnisotropy, 3, 2);

  // 3. Khaprail clay-tile roof texture
  const roofC = makeCanvas(256, 256);
  roofC.ctx.fillStyle = '#7A3824';
  roofC.ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    roofC.ctx.fillStyle = x % 32 === 0 ? '#91432B' : '#632B1A';
    roofC.ctx.fillRect(x, 0, 14, 256);
    for (let y = 0; y < 256; y += 24) {
      roofC.ctx.fillStyle = 'rgba(0,0,0,0.2)';
      roofC.ctx.fillRect(x, y, 16, 3);
    }
  }
  const roofMap = finalizeColorTexture(roofC.canvas, maxAnisotropy, 3, 2);

  // 4. Sandstone Ganga Ghat steps texture
  const stoneC = makeCanvas(256, 256);
  stoneC.ctx.fillStyle = '#C9AE86';
  stoneC.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1200; i++) {
    stoneC.ctx.fillStyle =
      Math.random() > 0.5 ? 'rgba(130, 102, 72, 0.22)' : 'rgba(232, 214, 180, 0.2)';
    stoneC.ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 2);
  }
  stoneC.ctx.strokeStyle = 'rgba(92, 70, 48, 0.35)';
  stoneC.ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 64) {
    stoneC.ctx.beginPath();
    stoneC.ctx.moveTo(0, y);
    stoneC.ctx.lineTo(256, y);
    stoneC.ctx.stroke();
  }
  const stoneMap = finalizeColorTexture(stoneC.canvas, maxAnisotropy, 4, 4);

  // 5. Ganga water ripple texture
  const waterC = makeCanvas(256, 256);
  waterC.ctx.fillStyle = '#1E5463';
  waterC.ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 10) {
    waterC.ctx.fillStyle = y % 20 === 0 ? 'rgba(72, 162, 184, 0.25)' : 'rgba(15, 52, 64, 0.25)';
    waterC.ctx.fillRect(0, y, 256, 4);
  }
  const waterMap = finalizeColorTexture(waterC.canvas, maxAnisotropy, 8, 8);

  // 6. Gamcha check pattern texture
  const gamchaC = makeCanvas(128, 128);
  gamchaC.ctx.fillStyle = '#FFFFFF';
  gamchaC.ctx.fillRect(0, 0, 128, 128);
  gamchaC.ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = 0; i < 128; i += 16) {
    gamchaC.ctx.fillRect(i, 0, 6, 128);
    gamchaC.ctx.fillRect(0, i, 128, 6);
  }
  const gamchaMap = finalizeColorTexture(gamchaC.canvas, maxAnisotropy, 2, 2);

  return {
    groundMap,
    brickMap,
    roofMap,
    stoneMap,
    waterMap,
    gamchaMap,
  };
}
