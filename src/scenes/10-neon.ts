import { ERAS } from '../timeline/eras';
import type { GhostState } from '../rig/ghostRig';
import { drawStyledGhost } from '../rig/ghostRenderer';
import { drawEraStampCard } from './eraPlateRenderer';
import { evaluateNeonChoreography } from './stage3Choreography';
import {
  applyNeonInteractionToChoreo,
  type NeonInteractiveEffects,
} from './neonInteraction';
import type { SceneModule, SceneRenderContext } from './types';

const era = ERAS.find((e) => e.slug === 'neon')!;

/**
 * Helper to draw a multi-layered authentic bent-glass neon tube stroke
 * (unlit dark glass -> wide ambient bloom -> vivid colored gas -> hot white glass core).
 */
function strokeNeonTube(
  ctx: CanvasRenderingContext2D,
  traceFn: () => void,
  glowColor: string,
  tubeColor: string,
  brightness: number,
  width: number,
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Unlit dark glass tube base (visible even when sputtering dim)
  traceFn();
  ctx.strokeStyle = 'rgba(46, 56, 80, 0.92)';
  ctx.lineWidth = width + 2;
  ctx.stroke();

  if (brightness > 0.05) {
    // Wide outer atmospheric neon halo
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 24 * brightness;
    ctx.strokeStyle = tubeColor;
    ctx.globalAlpha = Math.min(1, 0.36 + brightness * 0.64);
    ctx.lineWidth = width;
    traceFn();
    ctx.stroke();

    // Hot incandescent inner glass core
    ctx.shadowBlur = 8 * brightness;
    ctx.strokeStyle = '#FFFDF8';
    ctx.globalAlpha = Math.min(1, brightness * 0.95);
    ctx.lineWidth = Math.max(1.8, width * 0.34);
    traceFn();
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws the deep receding 1980s rainy back-alley canyon between the left tenement
 * and the right cafe building: misty urban glow, receding tenement silhouettes,
 * distant stacked neon signboards, glowing alley streetlamp, and soft traffic bokeh!
 */
function drawRecedingAlleyDepth(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  floorY: number,
  alleyLeft: number,
  alleyRight: number,
  signBrightness: number,
  t: number,
): void {
  const alleyW = alleyRight - alleyLeft;
  const alleyMid = (alleyLeft + alleyRight) * 0.5;
  ctx.save();

  // 1. Luminous Rainy Midnight Sky & Urban Neon Mist inside the Alley Opening
  const skyGrad = ctx.createLinearGradient(0, 0, 0, floorY);
  skyGrad.addColorStop(0, '#121E3E');
  skyGrad.addColorStop(0.38, '#1F2C56');
  skyGrad.addColorStop(0.74, '#363262');
  skyGrad.addColorStop(1, '#523C66');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(alleyLeft, 0, alleyW, floorY);

  // Soft volumetric city mist rising from the distant avenue intersection
  const mistGrad = ctx.createRadialGradient(alleyMid, floorY - 35, 14, alleyMid, floorY - 55, alleyW * 1.15);
  mistGrad.addColorStop(0, 'rgba(255, 184, 112, 0.44)');
  mistGrad.addColorStop(0.45, 'rgba(176, 98, 178, 0.28)');
  mistGrad.addColorStop(0.78, 'rgba(72, 136, 198, 0.16)');
  mistGrad.addColorStop(1, 'rgba(18, 28, 56, 0)');
  ctx.fillStyle = mistGrad;
  ctx.fillRect(alleyLeft, 0, alleyW, floorY);

  // 2. Receding Perspective Alley Side-Walls & Distant Neon-Lit Skyline Silhouettes
  ctx.fillStyle = '#182342';
  ctx.fillRect(alleyLeft + alleyW * 0.12, h * 0.14, alleyW * 0.25, floorY - h * 0.14);
  ctx.fillRect(alleyLeft + alleyW * 0.40, h * 0.20, alleyW * 0.26, floorY - h * 0.20);
  ctx.fillRect(alleyLeft + alleyW * 0.65, h * 0.10, alleyW * 0.25, floorY - h * 0.10);

  // Distant glowing apartment & office windows in deep alley towers
  for (let i = 0; i < 22; i++) {
    const wx = alleyLeft + alleyW * (0.16 + ((i * 37) % 68) / 100);
    const wy = h * (0.16 + ((i * 19) % 42) / 100);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(126, 236, 246, 0.46)' : 'rgba(255, 212, 132, 0.48)';
    ctx.fillRect(wx, wy, 7, 10);
  }

  // Left & Right perspective alley canyon walls converging toward horizon
  ctx.fillStyle = '#131C34';
  ctx.beginPath();
  ctx.moveTo(alleyLeft, 0);
  ctx.lineTo(alleyLeft + alleyW * 0.26, h * 0.24);
  ctx.lineTo(alleyLeft + alleyW * 0.26, floorY);
  ctx.lineTo(alleyLeft, floorY);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(alleyRight, 0);
  ctx.lineTo(alleyRight - alleyW * 0.22, h * 0.22);
  ctx.lineTo(alleyRight - alleyW * 0.22, floorY);
  ctx.lineTo(alleyRight, floorY);
  ctx.closePath();
  ctx.fill();

  // 3. Cleanly Spaced Distant Hanging Neon Signs (ZERO overlap with lanterns, VINYL sign, or ghost!)
  const distantSigns = [
    { x: alleyLeft + alleyW * 0.28, y: h * 0.30, bw: 44, bh: 21, glow: '#EB5D78', text: 'BAR', col: '#FFA2B6', vert: false },
    { x: alleyRight - alleyW * 0.22, y: h * 0.26, bw: 48, bh: 21, glow: '#4FE3EA', text: '24H', col: '#9BF7FC', vert: false },
    { x: alleyRight - alleyW * 0.18, y: h * 0.40, bw: 32, bh: 44, glow: '#F5B552', text: '影院', col: '#FFE09E', vert: true },
    { x: alleyLeft + alleyW * 0.48, y: h * 0.37, bw: 42, bh: 18, glow: '#B272FF', text: 'JAZZ', col: '#E3C8FF', vert: false },
  ];
  for (const ds of distantSigns) {
    ctx.save();
    ctx.translate(ds.x, ds.y);
    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, Math.max(ds.bw, ds.bh) * 1.6);
    halo.addColorStop(0, `${ds.glow}66`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(ds.bw, ds.bh) * 1.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(13, 19, 36, 0.90)';
    ctx.strokeStyle = ds.col;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-ds.bw * 0.5, -ds.bh * 0.5, ds.bw, ds.bh, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = ds.col;
    ctx.font = ds.vert ? '700 12px "Noto Serif SC", serif' : '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (ds.vert) {
      ctx.fillText(ds.text[0], 0, -9);
      ctx.fillText(ds.text[1], 0, 9);
    } else {
      ctx.fillText(ds.text, 0, 1);
    }
    ctx.restore();
  }

  // 4. Misty Alleyway Streetlamp Casting a Volumetric Rain Cone + Distant Bokeh Taillights
  const lampX = alleyMid + alleyW * 0.08;
  const lampY = h * 0.42;
  ctx.strokeStyle = '#243252';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lampX, floorY);
  ctx.lineTo(lampX, lampY);
  ctx.lineTo(lampX - 14, lampY + 4);
  ctx.stroke();

  // Luminous golden rain-cone beneath streetlamp
  const coneGrad = ctx.createLinearGradient(lampX - 14, lampY + 4, lampX - 14, floorY);
  coneGrad.addColorStop(0, 'rgba(255, 232, 166, 0.48)');
  coneGrad.addColorStop(0.55, 'rgba(248, 194, 108, 0.16)');
  coneGrad.addColorStop(1, 'rgba(248, 194, 108, 0.03)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(lampX - 18, lampY + 5);
  ctx.lineTo(lampX - 10, lampY + 5);
  ctx.lineTo(lampX + 46, floorY);
  ctx.lineTo(lampX - 74, floorY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FFF5D0';
  ctx.beginPath();
  ctx.arc(lampX - 14, lampY + 5, 4.2, 0, Math.PI * 2);
  ctx.fill();

  // Soft out-of-focus traffic bokeh orbs drifting near the distant avenue horizon!
  const bokehOrbs = [
    { x: alleyMid - 28 + Math.sin(t * 0.6) * 8, y: floorY - 18, r: 9, col: 'rgba(255, 86, 108, 0.55)' },
    { x: alleyMid - 12 + Math.sin(t * 0.6) * 8, y: floorY - 17, r: 7, col: 'rgba(255, 198, 96, 0.52)' },
    { x: alleyMid + 26 - Math.cos(t * 0.5) * 6, y: floorY - 22, r: 8, col: 'rgba(92, 236, 245, 0.45)' },
  ];
  for (const orb of bokehOrbs) {
    const bg = ctx.createRadialGradient(orb.x, orb.y, 1, orb.x, orb.y, orb.r);
    bg.addColorStop(0, orb.col);
    bg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Overhead Crisscrossing Power Cables & Warm Glowing Alley Paper Lanterns (high above signs!)
  ctx.strokeStyle = 'rgba(62, 82, 124, 0.82)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(alleyLeft - 10, h * 0.10);
  ctx.quadraticCurveTo(alleyMid, h * 0.19, alleyRight + 10, h * 0.08);
  ctx.moveTo(alleyLeft - 10, h * 0.16);
  ctx.quadraticCurveTo(alleyMid, h * 0.24, alleyRight + 10, h * 0.14);
  ctx.stroke();

  // Three warm glowing lanterns strung cleanly high across the misty alley
  for (let i = 0; i < 3; i++) {
    const frac = 0.24 + i * 0.26;
    const lx = alleyLeft + alleyW * frac;
    const sway = Math.sin(t * 2.1 + i * 1.4) * 2.5;
    const ly = h * (0.145 + Math.sin(frac * Math.PI) * 0.042);
    const lGlow = ctx.createRadialGradient(lx + sway, ly + 8, 2, lx + sway, ly + 8, 32);
    lGlow.addColorStop(0, 'rgba(255, 160, 98, 0.58)');
    lGlow.addColorStop(1, 'rgba(255, 152, 92, 0)');
    ctx.fillStyle = lGlow;
    ctx.beginPath();
    ctx.arc(lx + sway, ly + 8, 32, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = i === 1 ? '#FFA674' : '#FA6E82';
    ctx.beginPath();
    ctx.ellipse(lx + sway, ly + 8, 6.8, 9.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#141B2E';
    ctx.fillRect(lx + sway - 4, ly - 1, 8, 2.5);
    ctx.fillRect(lx + sway - 4, ly + 16, 8, 2.5);
  }

  // 6. Rising Backlit Street-Vent Steam Plumes emerging near alley curb!
  const ventX = alleyMid - alleyW * 0.08;
  for (let i = 0; i < 7; i++) {
    const phase = (t * 0.36 + i / 7) % 1;
    const sx = ventX + Math.sin(t * 1.6 + i * 2.1) * (10 + phase * 24);
    const sy = floorY - 6 - phase * 140;
    const sr = 18 + phase * 38;
    const alpha = Math.sin(phase * Math.PI) * (0.22 + signBrightness * 0.10);
    const sg = ctx.createRadialGradient(sx, sy, 2, sx, sy, sr);
    sg.addColorStop(0, i % 2 === 0 ? `rgba(164, 240, 250, ${alpha})` : `rgba(255, 198, 174, ${alpha})`);
    sg.addColorStop(1, 'rgba(20, 30, 52, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws the Left 1980s Tenement Facade (`x: -0.15w .. alleyLeft`):
 * weathered brick wall, warm upstairs apartment window with fire-escape balcony,
 * stacked neon signs (`夜曲唱片` + `OPEN →`), and a glowing mint-lit retro vending machine!
 */
function drawLeftTenementFacade(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  floorY: number,
  alleyLeft: number,
  t: number,
  effects?: NeonInteractiveEffects,
): void {
  ctx.save();

  // Solid brick building wall on left
  const wallGrad = ctx.createLinearGradient(0, 0, alleyLeft, 0);
  wallGrad.addColorStop(0, '#121A30');
  wallGrad.addColorStop(0.75, '#192340');
  wallGrad.addColorStop(1, '#202D4F');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(-w * 0.2, 0, alleyLeft + w * 0.2, floorY);

  // Cyan & amber ambient wash on left bricks
  const leftGlow = ctx.createRadialGradient(alleyLeft * 0.55, h * 0.44, 16, alleyLeft * 0.55, h * 0.44, alleyLeft * 1.15);
  leftGlow.addColorStop(0, 'rgba(79, 227, 234, 0.24)');
  leftGlow.addColorStop(0.55, 'rgba(245, 181, 82, 0.12)');
  leftGlow.addColorStop(1, 'rgba(14, 20, 38, 0)');
  ctx.fillStyle = leftGlow;
  ctx.fillRect(-w * 0.2, 0, alleyLeft + w * 0.2, floorY);

  // Subtle weathered brick courses on left building
  ctx.strokeStyle = 'rgba(76, 98, 144, 0.24)';
  ctx.lineWidth = 1.1;
  for (let y = 18; y < floorY; y += 22) {
    ctx.beginPath();
    ctx.moveTo(-w * 0.2, y);
    ctx.lineTo(alleyLeft, y);
    ctx.stroke();
    const shift = Math.floor(y / 22) % 2 === 0 ? 0 : 24;
    for (let x = -w * 0.18 + shift; x < alleyLeft; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 22);
      ctx.stroke();
    }
  }

  // Building corner trim & vertical drainpipe hugging the alley edge
  ctx.fillStyle = '#10172A';
  ctx.fillRect(alleyLeft - 12, 0, 12, floorY);
  ctx.strokeStyle = '#364A75';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(alleyLeft - 12, 0, 12, floorY);

  // 1. Warm Curtained Upstairs Apartment Window + Wrought-Iron Fire Escape Balcony
  const aptX = alleyLeft - 108;
  const aptY = h * 0.23;
  const aptW = 62;
  const aptH = 74;
  const aptGrad = ctx.createLinearGradient(aptX, aptY, aptX, aptY + aptH);
  aptGrad.addColorStop(0, '#8A5630');
  aptGrad.addColorStop(0.55, '#E4A85C');
  aptGrad.addColorStop(1, '#5E381E');
  ctx.fillStyle = aptGrad;
  ctx.fillRect(aptX, aptY, aptW, aptH);
  ctx.strokeStyle = '#1D2944';
  ctx.lineWidth = 3;
  ctx.strokeRect(aptX, aptY, aptW, aptH);
  // Window muntins & potted plant silhouette
  ctx.beginPath();
  ctx.moveTo(aptX + aptW * 0.5, aptY);
  ctx.lineTo(aptX + aptW * 0.5, aptY + aptH);
  ctx.moveTo(aptX, aptY + aptH * 0.52);
  ctx.lineTo(aptX + aptW, aptY + aptH * 0.52);
  ctx.stroke();

  // Iron fire-escape railing jutting into the alley edge
  ctx.strokeStyle = '#2A395B';
  ctx.lineWidth = 2;
  const balY = aptY + aptH + 4;
  ctx.strokeRect(aptX - 10, balY - 22, aptW + 32, 22);
  for (let bx = aptX - 2; bx < aptX + aptW + 20; bx += 9) {
    ctx.beginPath();
    ctx.moveTo(bx, balY - 22);
    ctx.lineTo(bx, balY);
    ctx.stroke();
  }

  // 2. Vertical Original Neon Sign ("夜曲唱片") Mounted on Left Facade
  ctx.save();
  ctx.translate(alleyLeft * 0.34, h * 0.42);
  ctx.fillStyle = '#0E1528';
  ctx.strokeStyle = '#31456E';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-34, -110, 68, 220, 10);
  ctx.fill();
  ctx.stroke();

  const surge = effects?.leftSignSurge ?? 0;
  const secFlicker = Math.min(1.18, 0.84 + 0.1 * Math.sin(t * 4.8) + surge * 0.34);
  strokeNeonTube(
    ctx,
    () => {
      ctx.beginPath();
      ctx.roundRect(-27, -102, 54, 204, 7);
    },
    '#4FE3EA',
    '#6DF0F8',
    secFlicker * 0.82,
    3.2 + surge * 1.4,
  );
  ctx.font = '700 22px "Noto Serif SC", serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = '#F5B552';
  ctx.shadowBlur = 14 + surge * 10;
  ctx.fillStyle = surge > 0.2 ? '#FFF6D4' : '#FFE4A8';
  for (const [idx, ch] of ['夜', '曲', '唱', '片'].entries()) {
    ctx.fillText(ch, 0, -62 + idx * 45);
  }
  ctx.restore();

  // 3. Projecting Coral-Pink Mini Neon Sign ("VINYL →") Jutting Cleanly Into the Alley (zero overlap!)
  ctx.save();
  ctx.translate(alleyLeft + 18, h * 0.46);
  // Steel mounting arm
  ctx.strokeStyle = '#33466E';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-28, -9);
  ctx.lineTo(-18, -9);
  ctx.moveTo(-28, 9);
  ctx.lineTo(-18, 9);
  ctx.stroke();

  ctx.fillStyle = '#11182C';
  ctx.beginPath();
  ctx.roundRect(-24, -20, 78, 40, 7);
  ctx.fill();
  const arrowPulse = Math.min(1.15, 0.78 + 0.22 * Math.sin(t * 3.4) + surge * 0.35);
  strokeNeonTube(
    ctx,
    () => {
      ctx.beginPath();
      ctx.roundRect(-19, -15, 68, 30, 5);
    },
    '#EB5D78',
    '#FF7D98',
    arrowPulse * 0.84,
    2.5 + surge * 1.1,
  );
  ctx.shadowColor = '#EB5D78';
  ctx.shadowBlur = 10 + surge * 8;
  ctx.fillStyle = '#FFD9E3';
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('VINYL →', 15, 4);
  ctx.restore();

  // 4. Glowing 1980s Retro Street Vending Machine on the Left Sidewalk!
  const vmW = Math.min(86, alleyLeft * 0.32);
  const vmH = 128;
  const vmX = alleyLeft - vmW - 22;
  const vmY = floorY - vmH;
  const vendProg = effects?.vendingDispense ?? 0;
  const vendFlash = vendProg > 0.01 && vendProg < 0.98 ? Math.sin(vendProg * Math.PI) : 0;

  ctx.save();
  // Luminous mint-white sidewalk glow radiating from vending machine display
  const vmGlow = ctx.createRadialGradient(vmX + vmW * 0.5, vmY + vmH * 0.45, 10, vmX + vmW * 0.5, vmY + vmH * 0.5, 115 + vendFlash * 35);
  vmGlow.addColorStop(0, `rgba(176, 248, 242, ${0.34 + vendFlash * 0.32})`);
  vmGlow.addColorStop(0.55, `rgba(84, 212, 224, ${0.14 + vendFlash * 0.16})`);
  vmGlow.addColorStop(1, 'rgba(16, 24, 44, 0)');
  ctx.fillStyle = vmGlow;
  ctx.fillRect(vmX - 60, vmY - 40, vmW + 120, vmH + 60);

  // Machine outer cabinet
  ctx.fillStyle = '#253554';
  ctx.strokeStyle = effects?.hoveredTarget === 'vending' ? '#9CF8EE' : '#4B6392';
  ctx.lineWidth = effects?.hoveredTarget === 'vending' ? 2.6 : 2;
  ctx.beginPath();
  ctx.roundRect(vmX, vmY, vmW, vmH, 5);
  ctx.fill();
  ctx.stroke();

  // Illuminated mint-white drink showcase window
  const dispX = vmX + 8;
  const dispY = vmY + 10;
  const dispW = vmW - 16;
  const dispH = 68;
  const dispGrad = ctx.createLinearGradient(dispX, dispY, dispX, dispY + dispH);
  dispGrad.addColorStop(0, '#E8FFFD');
  dispGrad.addColorStop(1, '#9FE8E8');
  ctx.fillStyle = dispGrad;
  ctx.fillRect(dispX, dispY, dispW, dispH);

  // 3 shelves of tiny colorful 1980s drink cans
  const canColors = ['#EB5D78', '#F5B552', '#3CBCD4', '#63C784', '#FF8E6E'];
  for (let row = 0; row < 3; row++) {
    const sy = dispY + 18 + row * 21;
    ctx.fillStyle = '#22334D';
    ctx.fillRect(dispX, sy, dispW, 2.5);
    const cols = Math.max(4, Math.floor(dispW / 12));
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = canColors[(row * 3 + c) % canColors.length];
      ctx.fillRect(dispX + 4 + c * ((dispW - 8) / cols), sy - 11, 7, 10.5);
    }
  }

  // Glowing coin slot & bottom pickup chute
  ctx.fillStyle = vendFlash > 0.1 ? '#FFF4A8' : '#F8CA62';
  ctx.fillRect(vmX + vmW - 18, vmY + 86, 8, 10);
  ctx.fillStyle = vendFlash > 0.1 ? '#1E3C56' : '#0D1324';
  ctx.fillRect(vmX + 10, vmY + 98, vmW - 20, 18);
  ctx.strokeStyle = vendFlash > 0.1 ? '#8AF4EA' : '#3C517A';
  ctx.strokeRect(vmX + 10, vmY + 98, vmW - 20, 18);

  // Popping retro soda can emerging from the illuminated pickup chute!
  if (vendFlash > 0.05) {
    const canColor = canColors[(effects?.vendingCanIndex ?? 0) % canColors.length];
    const canY = vmY + 104 - Math.sin(vendProg * Math.PI) * 18;
    const canX = vmX + vmW * 0.5 - 5;
    ctx.fillStyle = canColor;
    ctx.strokeStyle = '#FFFDF5';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(canX, canY, 10, 15, 2.5);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

/**
 * Draws the Right Brick Building & Cozy 1980s `CAFE · 24H` Shopfront (`x: alleyRight .. 1.2w`):
 * brick facade catching live neon bounce, conduit pipes, loft window, striped awning with
 * dripping rain highlights, and warm interior with 3 Edison pendants, espresso machine & stools!
 */
function drawRightCafeBuilding(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  floorY: number,
  alleyRight: number,
  signBrightness: number,
  t: number,
): void {
  const bldgW = w * 1.22 - alleyRight;
  ctx.save();

  // Brick building body (rich midnight indigo so brickwork reads warmly under neon bloom!)
  const wallGrad = ctx.createLinearGradient(alleyRight, 0, w, 0);
  wallGrad.addColorStop(0, '#202D50');
  wallGrad.addColorStop(0.55, '#192442');
  wallGrad.addColorStop(1, '#131C34');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(alleyRight, 0, bldgW, floorY);

  // Live warm & coral neon wash radiating onto brick mortar (synced strongly to signBrightness!)
  const cafeWash = ctx.createRadialGradient(w * 0.71, h * 0.39, 24, w * 0.71, h * 0.44, w * 0.44);
  cafeWash.addColorStop(0, `rgba(255, 128, 158, ${0.14 + signBrightness * 0.28})`);
  cafeWash.addColorStop(0.45, `rgba(248, 184, 96, ${0.10 + signBrightness * 0.18})`);
  cafeWash.addColorStop(1, 'rgba(18, 26, 48, 0)');
  ctx.fillStyle = cafeWash;
  ctx.fillRect(alleyRight, 0, bldgW, floorY);

  // Crisp weathered brick courses on right building
  ctx.strokeStyle = `rgba(104, 126, 176, ${0.26 + signBrightness * 0.14})`;
  ctx.lineWidth = 1.15;
  for (let y = 18; y < floorY; y += 22) {
    ctx.beginPath();
    ctx.moveTo(alleyRight, y);
    ctx.lineTo(w * 1.2, y);
    ctx.stroke();
    const shift = Math.floor(y / 22) % 2 === 0 ? 0 : 28;
    for (let x = alleyRight + shift; x < w * 1.2; x += 56) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 22);
      ctx.stroke();
    }
  }

  // Left masonry pilaster & industrial conduit pipe running up into the neon sign!
  ctx.fillStyle = '#121A2E';
  ctx.fillRect(alleyRight, 0, 14, floorY);
  ctx.strokeStyle = '#364A75';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(alleyRight, 0, 14, floorY);

  // Steel conduit pipe + junction box right next to the hero signboard
  const pipeX = alleyRight + 28;
  ctx.fillStyle = '#18223A';
  ctx.fillRect(pipeX, 0, 8, floorY);
  ctx.strokeRect(pipeX, 0, 8, floorY);
  for (let cy = 64; cy < floorY; cy += 108) {
    ctx.fillStyle = '#2F4168';
    ctx.fillRect(pipeX - 3, cy, 14, 6);
  }

  // Subtle upstairs dimly-lit loft window on far right
  const loftX = w * 0.87;
  const loftY = h * 0.14;
  ctx.fillStyle = 'rgba(42, 66, 108, 0.45)';
  ctx.strokeStyle = '#2E4068';
  ctx.lineWidth = 2.4;
  ctx.fillRect(loftX, loftY, 64, 88);
  ctx.strokeRect(loftX, loftY, 64, 88);
  ctx.beginPath();
  ctx.moveTo(loftX + 32, loftY);
  ctx.lineTo(loftX + 32, loftY + 88);
  ctx.moveTo(loftX, loftY + 46);
  ctx.lineTo(loftX + 64, loftY + 46);
  ctx.stroke();

  // Cozy 1980s Cafe Shopfront Window & Striped Awning Underneath Hero Signboard!
  const shopX = alleyRight + 24;
  const shopW = Math.min(w * 0.43, w - shopX - 24);
  const shopTop = h * 0.54;
  const shopH = floorY - shopTop;

  // Dark wood/steel storefront surround
  ctx.fillStyle = '#131A2C';
  ctx.strokeStyle = '#34476E';
  ctx.lineWidth = 2.6;
  ctx.fillRect(shopX, shopTop, shopW, shopH);
  ctx.strokeRect(shopX, shopTop, shopW, shopH);

  // Warm glowing interior cafe window panes
  const winPad = 14;
  const winX = shopX + winPad;
  const winY = shopTop + 28;
  const winW = shopW - winPad * 2;
  const winH = shopH - 36;

  const winGrad = ctx.createLinearGradient(0, winY, 0, floorY - 8);
  winGrad.addColorStop(0, '#6B4226');
  winGrad.addColorStop(0.45, '#BA7B3E');
  winGrad.addColorStop(0.85, '#784824');
  winGrad.addColorStop(1, '#3D2415');
  ctx.fillStyle = winGrad;
  ctx.fillRect(winX, winY, winW, winH);

  // 3 cozy warm hanging Edison pendant lamps inside cafe window!
  for (const frac of [0.22, 0.5, 0.78]) {
    const lx = winX + winW * frac;
    ctx.strokeStyle = '#24150B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, winY);
    ctx.lineTo(lx, winY + 26);
    ctx.stroke();

    const lampGlow = ctx.createRadialGradient(lx, winY + 34, 4, lx, winY + 40, 60);
    lampGlow.addColorStop(0, 'rgba(255, 245, 204, 0.92)');
    lampGlow.addColorStop(0.42, 'rgba(248, 186, 94, 0.44)');
    lampGlow.addColorStop(1, 'rgba(248, 186, 94, 0)');
    ctx.fillStyle = lampGlow;
    ctx.beginPath();
    ctx.arc(lx, winY + 40, 60, 0, Math.PI * 2);
    ctx.fill();

    // Brass pendant shade
    ctx.fillStyle = '#28180E';
    ctx.beginPath();
    ctx.moveTo(lx - 13, winY + 32);
    ctx.lineTo(lx - 5, winY + 22);
    ctx.lineTo(lx + 5, winY + 22);
    ctx.lineTo(lx + 13, winY + 32);
    ctx.closePath();
    ctx.fill();
  }

  // Silhouetted vintage espresso machine, mugs, bar stools & potted monstera inside window!
  ctx.fillStyle = 'rgba(28, 17, 12, 0.78)';
  const counterY = floorY - 38;
  ctx.fillRect(winX, counterY, winW, 30);
  // Espresso machine silhouette on left-center counter
  ctx.fillRect(winX + winW * 0.14, counterY - 26, 38, 26);
  ctx.fillRect(winX + winW * 0.14 + 6, counterY - 31, 26, 5);
  // Two curved café bar stool backs on right side
  for (const sx of [winX + winW * 0.62, winX + winW * 0.78]) {
    ctx.beginPath();
    ctx.arc(sx, counterY - 10, 12, Math.PI, 0);
    ctx.fill();
  }
  // Tiny ceramic mugs & glowing pastry dome on counter
  ctx.fillStyle = 'rgba(255, 224, 166, 0.35)';
  ctx.beginPath();
  ctx.arc(winX + winW * 0.42, counterY, 15, Math.PI, 0);
  ctx.fill();

  // Window mullions & subtle diagonal glass reflection sheen
  ctx.strokeStyle = 'rgba(255, 240, 210, 0.14)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(winX + winW * 0.18, winY + winH);
  ctx.lineTo(winX + winW * 0.34, winY);
  ctx.stroke();

  ctx.strokeStyle = '#1B253B';
  ctx.lineWidth = 4;
  ctx.strokeRect(winX, winY, winW, winH);
  ctx.beginPath();
  ctx.moveTo(winX + winW * 0.35, winY);
  ctx.lineTo(winX + winW * 0.35, winY + winH);
  ctx.moveTo(winX + winW * 0.7, winY);
  ctx.lineTo(winX + winW * 0.7, winY + winH);
  ctx.stroke();

  // Striped 1980s canvas cafe awning overhanging the window with glossy wet rain highlight!
  const stripes = 12;
  const stripeW = (shopW + 16) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#85293E' : '#243252';
    const sx = shopX - 8 + i * stripeW;
    ctx.beginPath();
    ctx.moveTo(sx, shopTop - 4);
    ctx.lineTo(sx + stripeW, shopTop - 4);
    ctx.lineTo(sx + stripeW + 3, shopTop + 26);
    ctx.arc(sx + stripeW * 0.5 + 1.5, shopTop + 26, stripeW * 0.5, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
  }
  // Wet neon specular sheen across top of awning synced to signBrightness!
  ctx.fillStyle = `rgba(255, 168, 192, ${0.08 + signBrightness * 0.22})`;
  ctx.fillRect(shopX - 6, shopTop - 4, shopW + 12, 7);

  // Glistening rain droplets falling off the scalloped awning valance
  ctx.fillStyle = 'rgba(182, 232, 250, 0.52)';
  for (let d = 0; d < 6; d++) {
    const dp = (t * 1.45 + d * 0.37) % 1;
    const dx = shopX + 20 + d * (shopW / 6);
    const dy = shopTop + 34 + dp * (shopH - 36);
    ctx.globalAlpha = (1 - dp) * 0.65;
    ctx.beginPath();
    ctx.ellipse(dx, dy, 1.4, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.restore();
}

/**
 * Draws the Vivid Rain-Slicked Asphalt Street & Multi-Source Mirror Reflections
 * directly beneath every light source (vending machine, left neon, alley bokeh, cafe window & hero sign!).
 */
function drawWetAsphaltReflections(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  floorY: number,
  alleyLeft: number,
  alleyRight: number,
  signBrightness: number,
  t: number,
): void {
  const streetH = h - floorY;
  ctx.save();

  // Deep wet indigo-navy asphalt base
  const streetGrad = ctx.createLinearGradient(0, floorY, 0, h);
  streetGrad.addColorStop(0, '#131D36');
  streetGrad.addColorStop(0.22, '#0C1426');
  streetGrad.addColorStop(1, '#060A15');
  ctx.fillStyle = streetGrad;
  ctx.fillRect(0, floorY, w, streetH);

  // Wet glistening sidewalk curb edge
  ctx.strokeStyle = 'rgba(154, 206, 240, 0.42)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, floorY);
  ctx.lineTo(w, floorY);
  ctx.stroke();

  // Subtle wet painted alley warning curb dashes
  ctx.fillStyle = 'rgba(245, 194, 88, 0.24)';
  for (let cx = alleyLeft + 8; cx < alleyRight - 14; cx += 26) {
    ctx.fillRect(cx, floorY + 2, 14, 3);
  }

  // Soft feathered elliptical wet-asphalt reflection pools (ZERO vertical rectangular seams!)
  const pools = [
    { x: alleyLeft * 0.34, rx: 95, ry: 125, c0: 'rgba(79, 227, 234, 0.38)', c1: 'rgba(245, 181, 82, 0.14)' },
    { x: alleyLeft - 56, rx: 88, ry: 115, c0: 'rgba(176, 248, 242, 0.36)', c1: 'rgba(92, 212, 228, 0.14)' },
    { x: (alleyLeft + alleyRight) * 0.5, rx: 135, ry: 130, c0: 'rgba(255, 186, 114, 0.32)', c1: 'rgba(235, 93, 120, 0.15)' },
    {
      x: w * 0.7,
      rx: 270,
      ry: 155,
      c0: `rgba(248, 186, 94, ${0.28 + 0.24 * signBrightness})`,
      c1: `rgba(235, 93, 120, ${0.14 + 0.28 * signBrightness})`,
    },
  ];
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, floorY, w, streetH);
  ctx.clip();
  for (const p of pools) {
    ctx.save();
    ctx.translate(p.x, floorY + 12);
    ctx.scale(1, p.ry / p.rx);
    const rg = ctx.createRadialGradient(0, 0, 8, 0, 0, p.rx);
    rg.addColorStop(0, p.c0);
    rg.addColorStop(0.52, p.c1);
    rg.addColorStop(1, 'rgba(7, 10, 21, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, p.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Horizontal rain-rippled liquid mirror streaks across every reflection band
  for (let i = 0; i < 36; i++) {
    const py = floorY + 8 + (i % 15) * 12;
    if (py > h - 6) continue;
    const band = i % 4;
    const cx =
      band === 0
        ? alleyLeft * 0.36
        : band === 1
          ? alleyLeft - 58
          : band === 2
            ? (alleyLeft + alleyRight) * 0.5
            : w * 0.69;
    const spread = band === 3 ? 118 : 42;
    const pw = (band === 3 ? 74 : 42) + Math.sin(t * 2.5 + i * 1.7) * 26;
    const ox = Math.sin(i * 3.1 + t * 0.8) * spread;
    ctx.fillStyle =
      band === 0
        ? 'rgba(86, 234, 242, 0.26)'
        : band === 1
          ? 'rgba(182, 250, 244, 0.24)'
          : band === 2
            ? 'rgba(255, 188, 114, 0.22)'
            : i % 2 === 0
              ? `rgba(255, 196, 106, ${0.14 + 0.24 * signBrightness})`
              : `rgba(255, 116, 148, ${0.12 + 0.28 * signBrightness})`;
    ctx.fillRect(cx + ox - pw * 0.5, py, pw, 2.6);
  }

  ctx.restore();
}

/**
 * Draws the upgraded sculpted 1980s Midnight Neon Coffee Signboard (`CAFE · 24H` + steaming cup)
 * with Art-Deco double-tube framing, chasing marquee bulbs, riveted truss brackets,
 * and electric arc + cascading spark bursts when the ghost taps it!
 */
function drawNeonCoffeeSign(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  scale: number,
  brightness: number,
  sparkBurst: number,
  t: number,
  hovered = false,
): { bracketX: number; bracketY: number } {
  const s = scale;
  ctx.save();
  ctx.translate(sx, sy);

  // Dark steel wall mounting truss brackets & high-voltage transformer box
  ctx.fillStyle = '#182238';
  ctx.strokeStyle = hovered ? '#7CF4FB' : '#3E527D';
  ctx.lineWidth = hovered ? 3 : 2.6;
  ctx.fillRect(-s * 1.18, -s * 0.16, s * 0.36, s * 0.19);
  ctx.strokeRect(-s * 1.18, -s * 0.16, s * 0.36, s * 0.19);
  // Diagonal steel support struts
  ctx.beginPath();
  ctx.moveTo(-s * 1.14, -s * 0.58);
  ctx.lineTo(-s * 0.88, -s * 0.24);
  ctx.moveTo(-s * 1.14, s * 0.3);
  ctx.lineTo(-s * 0.88, s * 0.04);
  ctx.stroke();

  // Dark matte signboard steel housing with corner rivets
  ctx.fillStyle = '#0C1222';
  ctx.strokeStyle = hovered ? '#7CF4FB' : '#354870';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-s * 0.9, -s * 0.98, s * 1.8, s * 1.68, 18);
  ctx.fill();
  ctx.stroke();

  // Ambient wall halo bloom radiated onto surrounding bricks
  if (brightness > 0.08) {
    const wash = ctx.createRadialGradient(0, -s * 0.12, s * 0.12, 0, -s * 0.12, s * 2.35);
    wash.addColorStop(0, `rgba(235, 93, 120, ${0.34 * brightness})`);
    wash.addColorStop(0.48, `rgba(245, 181, 82, ${0.18 * brightness})`);
    wash.addColorStop(1, 'rgba(17, 21, 36, 0)');
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.arc(0, -s * 0.12, s * 2.35, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outer Rounded Neon Frame Tube (warm coral-pink)
  strokeNeonTube(
    ctx,
    () => {
      ctx.beginPath();
      ctx.roundRect(-s * 0.82, -s * 0.9, s * 1.64, s * 1.52, 14);
    },
    '#EB5D78',
    '#FF7490',
    brightness,
    5.6,
  );

  // Inner Art-Deco Pinstripe Neon Accent Frame (electric cyan!)
  strokeNeonTube(
    ctx,
    () => {
      ctx.beginPath();
      ctx.roundRect(-s * 0.72, -s * 0.44, s * 1.44, s * 0.98, 9);
    },
    '#4FE3EA',
    '#74F2FA',
    brightness * 0.85,
    2.4,
  );

  // Subtle Warm Marquee Corner Bulbs (chasing gently when stabilized!)
  const cornerPts: [number, number][] = [
    [-s * 0.74, -s * 0.82],
    [s * 0.74, -s * 0.82],
    [s * 0.74, s * 0.54],
    [-s * 0.74, s * 0.54],
  ];
  for (let i = 0; i < cornerPts.length; i++) {
    const [bx, by] = cornerPts[i];
    const bulbPulse = brightness * (0.65 + 0.35 * Math.sin(t * 7.5 - i * 1.5));
    ctx.fillStyle = bulbPulse > 0.2 ? `rgba(255, 240, 186, ${bulbPulse})` : 'rgba(66, 78, 108, 0.7)';
    ctx.beginPath();
    ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bent-Glass Neon Steaming Coffee Cup Silhouette (warm golden amber!)
  strokeNeonTube(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, -s * 0.08);
      ctx.lineTo(s * 0.32, -s * 0.08);
      ctx.bezierCurveTo(s * 0.32, s * 0.32, s * 0.12, s * 0.42, -s * 0.04, s * 0.42);
      ctx.bezierCurveTo(-s * 0.2, s * 0.42, -s * 0.4, s * 0.32, -s * 0.4, -s * 0.08);
      ctx.moveTo(s * 0.32, s * 0.0);
      ctx.bezierCurveTo(s * 0.56, -s * 0.02, s * 0.56, s * 0.28, s * 0.28, s * 0.28);
      ctx.moveTo(-s * 0.5, s * 0.48);
      ctx.quadraticCurveTo(-s * 0.04, s * 0.56, s * 0.44, s * 0.48);
    },
    '#F5B552',
    '#FFD078',
    brightness,
    5.4,
  );

  // Three Rising Bent-Glass Neon Steam Ribbons (electric cyan!)
  const steamWave = Math.sin(t * 3.8) * s * 0.04;
  strokeNeonTube(
    ctx,
    () => {
      ctx.beginPath();
      for (const offsetX of [-s * 0.2, -s * 0.02, s * 0.16]) {
        ctx.moveTo(offsetX, -s * 0.16);
        ctx.bezierCurveTo(
          offsetX - s * 0.07 + steamWave,
          -s * 0.28,
          offsetX + s * 0.07 - steamWave,
          -s * 0.36,
          offsetX,
          -s * 0.42,
        );
      }
    },
    '#4FE3EA',
    '#78F3FA',
    brightness,
    4.1,
  );

  // Black rubber glass-tube electrode boots
  ctx.fillStyle = '#202940';
  for (const [ex, ey] of [
    [-s * 0.4, -s * 0.08],
    [s * 0.32, -s * 0.08],
    [-s * 0.5, s * 0.48],
    [s * 0.44, s * 0.48],
  ]) {
    ctx.beginPath();
    ctx.arc(ex, ey, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Neon "CAFE · 24H" typography glow bar along top
  ctx.save();
  ctx.font = `700 ${Math.round(s * 0.23)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  if (brightness > 0.05) {
    ctx.shadowColor = '#EB5D78';
    ctx.shadowBlur = 18 * brightness;
    ctx.fillStyle = `rgba(255, 228, 236, ${0.3 + brightness * 0.7})`;
  } else {
    ctx.fillStyle = 'rgba(84, 98, 128, 0.74)';
  }
  ctx.fillText('CAFE · 24H', 0, -s * 0.62);
  ctx.restore();

  // Electric Arc Filaments + Cascading Golden Spark Droplets when Ghost Taps the Bracket!
  if (sparkBurst > 0.06) {
    ctx.save();
    ctx.translate(-s * 0.92, -s * 0.06);
    // Bright contact flash core
    const flash = ctx.createRadialGradient(0, 0, 2, 0, 0, 28 * sparkBurst);
    flash.addColorStop(0, `rgba(255, 253, 230, ${sparkBurst * 0.9})`);
    flash.addColorStop(0.5, `rgba(123, 242, 250, ${sparkBurst * 0.5})`);
    flash.addColorStop(1, 'rgba(123, 242, 250, 0)');
    ctx.fillStyle = flash;
    ctx.beginPath();
    ctx.arc(0, 0, 28 * sparkBurst, 0, Math.PI * 2);
    ctx.fill();

    // Jagged crackling arc sparks + gravity-curved falling golden spark trails
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2 + t * 5.2;
      const dist = 16 + sparkBurst * 46;
      const midX = Math.cos(ang) * dist * 0.5 + Math.sin(t * 28 + i) * 4;
      const midY = Math.sin(ang) * dist * 0.5 + 5 * sparkBurst;
      const endX = Math.cos(ang) * dist;
      const endY = Math.sin(ang) * dist + 18 * sparkBurst;
      ctx.strokeStyle = i % 2 === 0 ? '#FFF7CC' : '#7BF2FA';
      ctx.globalAlpha = sparkBurst;
      ctx.lineWidth = i % 3 === 0 ? 2.6 : 1.8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 6, Math.sin(ang) * 6);
      ctx.lineTo(midX, midY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();

  return {
    bracketX: sx - s * 0.96,
    bracketY: sy - s * 0.06,
  };
}

export function createNeonScene(): SceneModule {
  return {
    era,
    init() {},

    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      const { ctx, width: w, height: h, eraLocalTime, timeline, panelOffsetX } = renderCtx;
      const baseChoreo = evaluateNeonChoreography(eraLocalTime, timeline.clampedTime);
      const { choreo, effects } = applyNeonInteractionToChoreo(
        baseChoreo,
        renderCtx.neonInteraction?.state,
        renderCtx.neonInteraction?.nowMs ?? 0,
      );

      const floorY = h * 0.74;
      const alleyLeft = w * 0.27;
      const alleyRight = w * 0.48;

      // 1. Deep Atmospheric Back-Alley Opening (Parallax Layer 0)
      ctx.save();
      ctx.translate(panelOffsetX * 0.28, 0);
      drawRecedingAlleyDepth(ctx, w, h, floorY, alleyLeft, alleyRight, choreo.signBrightness, eraLocalTime);
      ctx.restore();

      // 2. Flanking 1980s Tenement & Cozy Cafe Architecture + Wet Asphalt Mirror Street (Layer 1)
      ctx.save();
      ctx.translate(panelOffsetX * 0.46, 0);
      drawLeftTenementFacade(ctx, w, h, floorY, alleyLeft, eraLocalTime, effects);
      drawRightCafeBuilding(ctx, w, h, floorY, alleyRight, choreo.signBrightness, eraLocalTime);
      drawWetAsphaltReflections(ctx, w, h, floorY, alleyLeft, alleyRight, choreo.signBrightness, eraLocalTime);
      ctx.restore();

      // 3. Sculpted Bent-Glass Neon Coffee Signboard Perched Above the Cafe Awning (Layer 2)
      ctx.save();
      ctx.translate(panelOffsetX * 0.76, 0);
      const signScale = Math.min(w, h) * 0.21;
      const { bracketX, bracketY } = drawNeonCoffeeSign(
        ctx,
        w * 0.71,
        h * 0.35,
        signScale,
        choreo.signBrightness,
        choreo.sparkBurst,
        eraLocalTime,
        effects.hoveredTarget === 'cafe-sign',
      );
      ctx.restore();

      // 4. Hero Bent-Glass Cyan Neon Little Ghost tapping the sputtering bracket twice!
      if (ghost.visibleInCorridor) {
        const ghostR = Math.max(46, Math.min(72, Math.min(w, h) * 0.075));
        const ghostX = ghost.screenX * w;
        const ghostY = ghost.screenY * h - h * 0.04;

        const tap = Math.max(choreo.tap1, choreo.tap2);
        const worldBx = bracketX + panelOffsetX * 0.76;
        const targetDx = Math.max(0.75, Math.min(1.16, (worldBx - ghostX) / ghostR));
        const targetDy = Math.max(-0.5, Math.min(0.35, (bracketY - ghostY) / ghostR));

        const neonGhost: GhostState =
          tap > 0.02
            ? {
                ...ghost,
                expression: 'delighted',
                lookX: 0.75,
                rightHand: {
                  ...ghost.rightHand,
                  dx: ghost.rightHand.dx + (targetDx - ghost.rightHand.dx) * tap,
                  dy: ghost.rightHand.dy + (targetDy - ghost.rightHand.dy) * tap,
                  rotation: -0.35 * tap,
                },
              }
            : ghost;

        drawStyledGhost(ctx, ghostX, ghostY, neonGhost, {
          radius: ghostR,
          style: 'neon',
          time: eraLocalTime,
        });

        // Vivid cyan reflection directly beneath the neon ghost on the wet asphalt
        const ghostRefl = ctx.createRadialGradient(ghostX, floorY + 26, 6, ghostX, floorY + 34, ghostR * 1.7);
        ghostRefl.addColorStop(0, 'rgba(79, 227, 234, 0.38)');
        ghostRefl.addColorStop(1, 'rgba(79, 227, 234, 0)');
        ctx.fillStyle = ghostRefl;
        ctx.fillRect(ghostX - ghostR * 1.75, floorY, ghostR * 3.5, 92);
      }

      // 5. Two-Depth Slanted Midnight Rain Streaks & Puddle Splash Rings (Layer 3)
      ctx.save();
      // Fine background drizzle
      ctx.strokeStyle = 'rgba(164, 220, 248, 0.24)';
      ctx.lineWidth = 1.05;
      for (let i = 0; i < 42; i++) {
        const rx = ((i * 53 + eraLocalTime * 95) % (w + 100)) - 50;
        const ry = ((i * 79 + eraLocalTime * 410) % (h + 80)) - 40;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4.5, ry + 16);
        ctx.stroke();
      }
      // Brighter neon-catching foreground rain streaks
      ctx.lineWidth = 1.45;
      for (let i = 0; i < 32; i++) {
        const rx = ((i * 71 + eraLocalTime * 145) % (w + 120)) - 60;
        const ry = ((i * 97 + eraLocalTime * 560) % (h + 90)) - 45;
        ctx.strokeStyle =
          rx > w * 0.52 && choreo.signBrightness > 0.45
            ? 'rgba(255, 206, 220, 0.36)'
            : 'rgba(188, 238, 252, 0.34)';
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 7, ry + 26);
        ctx.stroke();
      }

      // Expanding puddle raindrop splash ripples on wet street
      ctx.strokeStyle = 'rgba(164, 226, 248, 0.28)';
      ctx.lineWidth = 1.15;
      for (let i = 0; i < 8; i++) {
        const phase = (eraLocalTime * 1.45 + i * 0.37) % 1;
        const rx = w * (0.1 + i * 0.115);
        const ry = floorY + 24 + (i % 3) * 32;
        ctx.globalAlpha = (1 - phase) * 0.58;
        ctx.beginPath();
        ctx.ellipse(rx, ry, 4 + phase * 20, 1.5 + phase * 6, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Interactive colorful neon puddle splash ripples on wet asphalt click
      const ripplePalette = ['#4FE3EA', '#FF7490', '#F5B552'];
      for (const rip of effects.activeRipples) {
        const col = ripplePalette[rip.colorIndex % ripplePalette.length];
        const rx = rip.nx * w;
        const ry = rip.ny * h;
        const fade = Math.pow(1 - rip.progress, 1.35);
        const splashGlow = ctx.createRadialGradient(rx, ry, 2, rx, ry, 34 + rip.progress * 54);
        splashGlow.addColorStop(0, `${col}4D`);
        splashGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = fade;
        ctx.fillStyle = splashGlow;
        ctx.beginPath();
        ctx.ellipse(rx, ry, 26 + rip.progress * 66, 9 + rip.progress * 22, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = col;
        for (let ring = 0; ring < 2; ring++) {
          const rp = Math.max(0, rip.progress - ring * 0.15);
          if (rp <= 0) continue;
          ctx.globalAlpha = fade * (ring === 0 ? 0.92 : 0.56);
          ctx.lineWidth = ring === 0 ? 2.8 : 1.7;
          ctx.beginPath();
          ctx.ellipse(rx, ry, 14 + rp * 82, 5 + rp * 26, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;

      // Special Neon -> Lowpoly Crossing Anticipation Wireframe Grid Shimmer!
      if (choreo.wireframeMorph > 0.05) {
        ctx.strokeStyle = `rgba(123, 232, 199, ${choreo.wireframeMorph * 0.44})`;
        ctx.lineWidth = 1.25;
        for (let i = -5; i <= 5; i++) {
          ctx.beginPath();
          ctx.moveTo(w * 0.5 + i * 48, floorY);
          ctx.lineTo(w * 0.5 + i * 210, h);
          ctx.stroke();
        }
      }
      ctx.restore();

      // 6. Corner Stamp Card
      ctx.save();
      ctx.translate(panelOffsetX, 0);
      drawEraStampCard(ctx, era, w, h);
      ctx.restore();
    },

    dispose() {},
  };
}
