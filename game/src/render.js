// Drawing only: the world's state in, pixels out. The 1280x720 logical field is scaled
// to fit the window and centred. Neon vector sprites are drawn from code with shadowBlur
// glow and trails; the striped mines are the brightest thing on the field. A scanline and
// vignette pass gives the whole cabinet its signature CRT look.

import {
  ARENA,
  ARENA_CENTER,
  CHAIN,
  COLORS,
  CORE,
  FIELD,
  FONT,
  LIVES,
  MONO,
  PHASE,
  POLARITY,
  PULSE_RING,
} from './config.js';
import { TYPE, polarityColor, TAU } from './entities.js';

const formatNumber = (value) => Math.round(value).toLocaleString('en-US');
const padScore = (value) => String(Math.max(0, Math.round(value))).padStart(6, '0');
/** Cap the backing store: a 4x phone display buys no visible sharpness on vector neon. */
const MAX_PIXEL_RATIO = 3;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** World-space callouts belong to live play only: title and game-over are framed cards. */
function worldLabelsVisible(state) {
  return state.phase !== PHASE.start && state.phase !== PHASE.gameover;
}

function withAlpha(hex, alpha) {
  let value = hex.replace('#', '');
  if (value.length === 3) value = value.split('').map((digit) => digit + digit).join('');
  const r = Number.parseInt(value.slice(0, 2), 16);
  const g = Number.parseInt(value.slice(2, 4), 16);
  const b = Number.parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  if (ctx === null) throw new Error('POLARITY PULSE: this browser did not provide a 2D canvas context.');
  const view = { scale: 1, x: 0, y: 0, ratio: 1 };

  function resize() {
    const ratio = Math.min(MAX_PIXEL_RATIO, Math.max(1, window.devicePixelRatio || 1));
    const width = Math.max(1, Math.round(window.innerWidth * ratio));
    const height = Math.max(1, Math.round(window.innerHeight * ratio));
    canvas.width = width;
    canvas.height = height;
    view.ratio = ratio;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  resize();
  window.addEventListener('resize', resize);

  function baseTransform() {
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  }

  function text(value, x, y, size, color, options = {}) {
    const {
      align = 'center',
      baseline = 'alphabetic',
      font = FONT,
      weight = 600,
      glow = 0,
      glowColor = color,
      alpha = 1,
      spacing = 0,
    } = options;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    if (spacing !== 0) ctx.letterSpacing = `${spacing}px`;
    if (glow > 0) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = glow;
    }
    ctx.fillText(value, x, y);
    ctx.restore();
  }

  // ---------------------------------------------------------------- field

  function drawField(state) {
    const gradient = ctx.createRadialGradient(ARENA_CENTER.x, ARENA_CENTER.y, 40, ARENA_CENTER.x, ARENA_CENTER.y, 760);
    gradient.addColorStop(0, '#12122a');
    gradient.addColorStop(0.55, '#0d0d1a');
    gradient.addColorStop(1, '#08080f');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    ctx.save();
    ctx.strokeStyle = 'rgba(52, 56, 102, 0.24)';
    ctx.lineWidth = 1;
    for (let x = 64; x < FIELD.width; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, FIELD.height);
      ctx.stroke();
    }
    for (let y = 64; y < FIELD.height; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(FIELD.width, y);
      ctx.stroke();
    }

    // Polar rings and spokes: the arena's own quiet map.
    ctx.translate(ARENA_CENTER.x, ARENA_CENTER.y);
    ctx.strokeStyle = 'rgba(126, 116, 214, 0.12)';
    ctx.setLineDash([2, 12]);
    for (let radius = 120; radius <= 600; radius += 120) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, TAU);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(126, 116, 214, 0.07)';
    for (let spoke = 0; spoke < 12; spoke += 1) {
      const angle = (spoke / 12) * TAU + state.time * 0.01;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 120, Math.sin(angle) * 120);
      ctx.lineTo(Math.cos(angle) * 580, Math.sin(angle) * 580);
      ctx.stroke();
    }
    ctx.restore();

    // Frame around the arena, half violet and half amber, with brackets at the corners.
    const bx = ARENA.left - 20;
    const by = ARENA.top - 18;
    const bw = ARENA.right - ARENA.left + 40;
    const bh = ARENA.bottom - ARENA.top + 36;
    const frame = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
    frame.addColorStop(0, withAlpha(COLORS.violet, 0.55));
    frame.addColorStop(0.5, 'rgba(120, 126, 170, 0.24)');
    frame.addColorStop(1, withAlpha(COLORS.amber, 0.55));
    ctx.save();
    ctx.strokeStyle = frame;
    ctx.lineWidth = 2;
    roundedRect(ctx, bx, by, bw, bh, 18);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(244, 246, 255, 0.32)';
    ctx.lineWidth = 3;
    const corner = 24;
    const corners = [
      [bx + 18, by + 18, 1, 1],
      [bx + bw - 18, by + 18, -1, 1],
      [bx + 18, by + bh - 18, 1, -1],
      [bx + bw - 18, by + bh - 18, -1, -1],
    ];
    for (const [x, y, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x, y + sy * corner);
      ctx.lineTo(x, y);
      ctx.lineTo(x + sx * corner, y);
      ctx.stroke();
    }
    ctx.restore();

    if (state.ringWarn > 0) {
      const pulse = 0.45 + 0.55 * Math.abs(Math.sin(state.time * 12));
      ctx.save();
      ctx.strokeStyle = withAlpha(COLORS.danger, 0.35 + pulse * 0.4);
      ctx.shadowColor = COLORS.danger;
      ctx.shadowBlur = 24;
      ctx.lineWidth = 4;
      roundedRect(ctx, bx, by, bw, bh, 18);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------- trails and sprites

  function drawTrail(entity, color, width, alpha) {
    const trail = entity.trail;
    if (trail === undefined || trail.length < 2) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    for (let index = 1; index < trail.length; index += 1) {
      const t = index / trail.length;
      ctx.globalAlpha = alpha * t;
      ctx.lineWidth = Math.max(0.5, width * t);
      ctx.beginPath();
      ctx.moveTo(trail[index - 1].x, trail[index - 1].y);
      ctx.lineTo(trail[index].x, trail[index].y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawDart(enemy) {
    drawTrail(enemy, COLORS.dart, 2.4, 0.22);
    const angle = Math.atan2(enemy.vy, enemy.vx) + Math.sin(enemy.age * 2 + enemy.phase) * 0.15;
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(angle);
    ctx.shadowColor = COLORS.dart;
    ctx.shadowBlur = 6;
    ctx.fillStyle = withAlpha(COLORS.dart, 0.86);
    ctx.strokeStyle = 'rgba(244, 246, 255, 0.6)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(enemy.radius * 1.9, 0);
    ctx.lineTo(0, enemy.radius * 0.55);
    ctx.lineTo(-enemy.radius * 0.75, 0);
    ctx.lineTo(0, -enemy.radius * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawSeeker(enemy) {
    drawTrail(enemy, COLORS.violet, 3, 0.3);
    const rotation = enemy.age * 1.5 + enemy.spin;
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(rotation);
    ctx.shadowColor = COLORS.violet;
    ctx.shadowBlur = 17;
    ctx.beginPath();
    for (let point = 0; point < 8; point += 1) {
      const angle = (point / 8) * TAU;
      const radius = point % 2 === 0 ? enemy.radius * 1.6 : enemy.radius * 0.62;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (point === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(30, 15, 52, 0.94)';
    ctx.fill();
    ctx.strokeStyle = COLORS.violet;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.strokeStyle = COLORS.white;
    ctx.shadowColor = COLORS.violet;
    ctx.shadowBlur = 8;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(5, 0);
    ctx.moveTo(0, -5);
    ctx.lineTo(0, 5);
    ctx.stroke();
    ctx.restore();
  }

  function drawWasp(enemy) {
    drawTrail(enemy, COLORS.amber, 3, 0.3);
    const angle = Math.atan2(enemy.vy, enemy.vx) + Math.sin(enemy.age * 6 + enemy.phase) * 0.08;
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.rotate(angle);
    ctx.shadowColor = COLORS.amber;
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.moveTo(enemy.radius * 1.75, 0);
    ctx.lineTo(-enemy.radius * 0.9, enemy.radius);
    ctx.lineTo(-enemy.radius * 0.35, 0);
    ctx.lineTo(-enemy.radius * 0.9, -enemy.radius);
    ctx.closePath();
    ctx.fillStyle = 'rgba(46, 26, 7, 0.94)';
    ctx.fill();
    ctx.strokeStyle = COLORS.amber;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.strokeStyle = withAlpha(COLORS.amber, 0.55);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-enemy.radius * 1.45, enemy.radius * 0.75);
    ctx.moveTo(0, 0);
    ctx.lineTo(-enemy.radius * 1.45, -enemy.radius * 0.75);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.strokeStyle = COLORS.white;
    ctx.shadowColor = COLORS.amber;
    ctx.shadowBlur = 8;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-5, 0);
    ctx.lineTo(5, 0);
    ctx.stroke();
    ctx.restore();
  }

  function drawMine(enemy) {
    drawTrail(enemy, COLORS.white, 3, 0.18);
    const color = polarityColor(enemy.polarity);
    ctx.save();
    ctx.translate(enemy.x, enemy.y);

    ctx.globalCompositeOperation = 'lighter';
    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 50);
    halo.addColorStop(0, 'rgba(255, 255, 255, 0.38)');
    halo.addColorStop(0.42, withAlpha(COLORS.danger, 0.22));
    halo.addColorStop(1, 'rgba(255, 77, 90, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 50, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    ctx.rotate(enemy.age * 0.8 + enemy.spin);
    const segments = 14;
    for (let index = 0; index < segments; index += 1) {
      const start = (index / segments) * TAU;
      const end = start + (TAU / segments) * 0.86;
      const light = index % 2 === 0;
      ctx.strokeStyle = light ? '#ffffff' : COLORS.danger;
      ctx.shadowColor = light ? '#ffffff' : COLORS.danger;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, enemy.radius, start, end);
      ctx.stroke();
    }
    ctx.rotate(-(enemy.age * 0.8 + enemy.spin));

    // The outer warning ring makes a mine readable even at the arena edge.
    const warning = 0.5 + 0.5 * Math.abs(Math.sin(enemy.age * 2.6 + enemy.phase));
    ctx.strokeStyle = withAlpha(COLORS.danger, 0.4 + warning * 0.35);
    ctx.shadowColor = COLORS.danger;
    ctx.shadowBlur = 22;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius + 10 + warning * 4, 0, TAU);
    ctx.stroke();

    ctx.shadowBlur = 12;
    ctx.shadowColor = color;
    ctx.fillStyle = '#08080f';
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius - 7, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.strokeStyle = COLORS.white;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    if (enemy.polarity === POLARITY.violet) {
      ctx.moveTo(0, -6);
      ctx.lineTo(0, 6);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawBullet(enemy) {
    const color = polarityColor(enemy.polarity);
    drawTrail(enemy, color, 3.5, 0.4);
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    if (enemy.arm > 0) {
      // The visible fuse: three closing rings plus a blinking core.
      const fuse = 1 - enemy.arm / enemy.maxArm;
      ctx.globalAlpha = 0.45 + 0.55 * fuse;
      ctx.strokeStyle = COLORS.white;
      ctx.shadowColor = color;
      ctx.shadowBlur = 20;
      ctx.lineWidth = 2;
      for (let ring = 0; ring < 3; ring += 1) {
        const t = (fuse + ring / 3) % 1;
        ctx.globalAlpha = 0.2 + 0.7 * (1 - t);
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius + 8 + t * 20, 0, TAU);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.rotate(enemy.age * 9 + enemy.spin);
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = COLORS.white;
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius * 0.45, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawPulseRing(state) {
    const mine = state.nearestMine;
    if (mine === null || mine === undefined || mine.dead || !worldLabelsVisible(state)) {
      return;
    }
    const color = polarityColor(mine.polarity);
    const close = state.book.closeCall > 0;
    const inside = Math.hypot(state.core.x - mine.x, state.core.y - mine.y) <= PULSE_RING.radius;
    const hot = inside || close;
    const pulse = 0.5 + 0.5 * Math.abs(Math.sin(state.time * 6));

    ctx.save();
    ctx.translate(mine.x, mine.y);
    // A soft additive wash makes the danger zone readable before the dashed line.
    ctx.globalCompositeOperation = 'lighter';
    const wash = ctx.createRadialGradient(0, 0, PULSE_RING.radius - 26, 0, 0, PULSE_RING.radius + 18);
    wash.addColorStop(0, withAlpha(color, hot ? 0.13 : 0.05));
    wash.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.arc(0, 0, PULSE_RING.radius + 18, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    ctx.rotate(state.time * 0.35);
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = hot ? 24 : 8;
    ctx.globalAlpha = hot ? 0.95 : 0.5;
    ctx.lineWidth = hot ? 3.2 : 1.8;
    ctx.setLineDash([12, 13]);
    ctx.beginPath();
    ctx.arc(0, 0, PULSE_RING.radius, 0, TAU);
    ctx.stroke();

    if (hot) {
      // A second, brighter ring pulses when you are actually in the payout zone.
      ctx.globalAlpha = (inside ? 0.85 : 0.45) * (0.55 + pulse * 0.45);
      ctx.shadowBlur = 18;
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 9]);
      ctx.beginPath();
      ctx.arc(0, 0, PULSE_RING.radius - 13, 0, TAU);
      ctx.stroke();
    }

    ctx.rotate(-state.time * 0.7);
    ctx.globalAlpha *= 0.55;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 18]);
    ctx.beginPath();
    ctx.arc(0, 0, PULSE_RING.radius - 10, 0, TAU);
    ctx.stroke();
    ctx.restore();

    // Keep the ring label inside the arena on both axes so it never clips the frame edge.
    const labelX = clamp(mine.x, ARENA.left + 86, ARENA.right - 86);
    const labelY = clamp(mine.y + PULSE_RING.radius + 18, ARENA.top + 18, ARENA.bottom - 10);
    text('PULSE RING ×2', labelX, labelY, 11, hot ? COLORS.white : color, {
      weight: 700,
      spacing: 2,
      glow: hot ? 14 : 8,
      glowColor: color,
      alpha: hot ? 1 : 0.8,
    });
  }

  function drawCore(state) {
    const core = state.core;
    const color = polarityColor(core.polarity);
    const trail = core.trail;
    for (let index = 0; index < trail.length; index += 1) {
      const t = (index + 1) / trail.length;
      ctx.save();
      ctx.globalAlpha = t * t * 0.3;
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(trail[index].x, trail[index].y, 1.5 + t * 6, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(core.x, core.y);
    ctx.rotate(core.fieldPhase * 0.6);
    ctx.strokeStyle = withAlpha(color, 0.22);
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 9]);
    ctx.beginPath();
    ctx.arc(0, 0, CORE.fieldRadius, 0, TAU);
    ctx.stroke();
    ctx.restore();

    // Chain timer arc around the core.
    if (state.book.chain > 0) {
      const fraction = Math.max(0, Math.min(1, state.book.chainTimer / CHAIN.window));
      ctx.save();
      ctx.translate(core.x, core.y);
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.7;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 30, -Math.PI / 2, -Math.PI / 2 + TAU * fraction);
      ctx.stroke();
      ctx.restore();
    }

    const blink = core.invuln > 0 ? 0.4 + 0.6 * Math.abs(Math.sin(state.time * 22)) : 1;
    ctx.save();
    ctx.translate(core.x, core.y);
    ctx.globalAlpha = blink;

    ctx.shadowColor = color;
    ctx.shadowBlur = 26;
    ctx.fillStyle = withAlpha(color, 0.32);
    ctx.beginPath();
    ctx.arc(0, 0, core.radius * 1.85, 0, TAU);
    ctx.fill();

    const orb = ctx.createRadialGradient(-3, -4, 1, 0, 0, core.radius);
    orb.addColorStop(0, '#ffffff');
    orb.addColorStop(0.38, color);
    orb.addColorStop(1, withAlpha(color, 0.35));
    ctx.fillStyle = orb;
    ctx.shadowBlur = 30;
    ctx.beginPath();
    ctx.arc(0, 0, core.radius, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 246, 255, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, core.radius + 2, 0, TAU);
    ctx.stroke();

    ctx.strokeStyle = COLORS.white;
    ctx.shadowColor = COLORS.white;
    ctx.shadowBlur = 8;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    if (core.polarity === POLARITY.violet) {
      ctx.moveTo(0, -6);
      ctx.lineTo(0, 6);
    }
    ctx.stroke();
    ctx.restore();

    // Three little satellites tell where the core is heading.
    ctx.save();
    ctx.translate(core.x, core.y);
    for (let index = 0; index < 3; index += 1) {
      const angle = core.spin * 2.4 + (index / 3) * TAU;
      const x = Math.cos(angle) * 27;
      const y = Math.sin(angle) * 27;
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    if (core.invuln > 0) {
      ctx.save();
      ctx.translate(core.x, core.y);
      ctx.strokeStyle = 'rgba(244, 246, 255, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    // The flip cooldown doubles as a readable burst: a fresh polarity ring snaps out
    // from the core on the same frame the key is pressed, then fades by the next flip.
    if (core.flipTimer > 0) {
      const t = 1 - core.flipTimer / CORE.flipCooldown;
      ctx.save();
      ctx.translate(core.x, core.y);
      ctx.globalAlpha = (1 - t) * 0.75;
      ctx.strokeStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, core.radius + 4 + t * 30, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawParticles(state) {
    for (const particle of state.particles) {
      const alpha = Math.max(0, particle.life / particle.max);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      ctx.shadowColor = particle.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * alpha, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    for (const shock of state.shocks) {
      const alpha = Math.max(0, shock.life / shock.max);
      ctx.save();
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = shock.color;
      ctx.shadowColor = shock.color;
      ctx.shadowBlur = 16;
      ctx.lineWidth = shock.width * alpha + 0.5;
      ctx.beginPath();
      ctx.arc(shock.x, shock.y, shock.r, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPopulation(state) {
    drawPulseRing(state);
    drawParticles(state);
    for (const bullet of state.bullets) drawBullet(bullet);
    for (const enemy of state.enemies) {
      if (enemy.type === TYPE.seeker) drawSeeker(enemy);
      else if (enemy.type === TYPE.wasp) drawWasp(enemy);
      else drawDart(enemy);
    }
    for (const mine of state.mines) drawMine(mine);
  }

  function drawWorldText(state) {
    // Pulse-ring labels, score popups and the chain pill are world-space callouts. They
    // are painted only while the arena is live, so neither the title nor the game-over
    // card ever has a stray label touching the frame border.
    if (!worldLabelsVisible(state)) return;
    for (const popup of state.book.popups) {
      const alpha = Math.max(0, popup.life / popup.max);
      const rise = (1 - alpha) * 22;
      const x = clamp(popup.x, ARENA.left + 46, ARENA.right - 46);
      const y = clamp(popup.y - rise, ARENA.top + 26, ARENA.bottom - 16);
      text(popup.text, x, y, popup.size, popup.color, {
        weight: 800,
        glow: 10,
        alpha,
        font: MONO,
      });
    }
    if (state.book.chain > 1) {
      const color = polarityColor(state.core.polarity);
      const label = `×${state.book.chain} CHAIN`;
      const size = 20;
      // Follow the core but stay a comfortable margin inside the arena frame.
      const x = clamp(state.core.x, ARENA.left + 86, ARENA.right - 86);
      const y = clamp(state.core.y - 48, ARENA.top + 36, ARENA.bottom - 22);
      ctx.save();
      ctx.font = `800 ${size}px ${FONT}`;
      ctx.letterSpacing = '1px';
      const width = ctx.measureText(label).width + 26;
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = 'rgba(8, 8, 15, 0.84)';
      roundedRect(ctx, x - width / 2, y - 19, width, 29, 7);
      ctx.fill();
      ctx.strokeStyle = withAlpha(color, 0.9);
      ctx.lineWidth = 1.3;
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.restore();
      text(label, x, y, size, COLORS.white, {
        weight: 800,
        spacing: 1,
        glow: 12,
        glowColor: color,
      });
      const fraction = clamp(state.book.chainTimer / CHAIN.window, 0, 1);
      ctx.save();
      ctx.fillStyle = 'rgba(42, 44, 68, 0.85)';
      ctx.fillRect(x - width / 2 + 4, y + 6, width - 8, 2);
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 6;
      ctx.fillRect(x - width / 2 + 4, y + 6, (width - 8) * fraction, 2);
      ctx.restore();
    }
    if (state.book.closeCall > 0) {
      const close = state.book.closeCall;
      const alpha = Math.min(1, close / 0.25);
      const progress = 1 - close / PULSE_RING.closeCall;
      const cx = state.core.x;
      const cy = state.core.y;

      // A short white/amber burst at the instant of the payout, then two expanding rings.
      const burst = clamp((close - (PULSE_RING.closeCall - 0.16)) / 0.16, 0, 1);
      if (burst > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const flash = ctx.createRadialGradient(cx, cy, 8, cx, cy, 180);
        flash.addColorStop(0, `rgba(255, 255, 255, ${0.24 * burst})`);
        flash.addColorStop(0.45, `rgba(255, 179, 71, ${0.12 * burst})`);
        flash.addColorStop(1, 'rgba(255, 179, 71, 0)');
        ctx.fillStyle = flash;
        ctx.beginPath();
        ctx.arc(cx, cy, 180, 0, TAU);
        ctx.fill();
        ctx.restore();
      }

      // A shockwave and a high-contrast plate: the close-call payout is the best beat
      // in the game, so it gets the loudest non-lethal feedback.
      ctx.save();
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = COLORS.white;
      ctx.shadowColor = COLORS.danger;
      ctx.shadowBlur = 22;
      ctx.lineWidth = 3 * alpha + 0.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 36 + progress * 80, 0, TAU);
      ctx.stroke();
      ctx.strokeStyle = withAlpha(COLORS.amber, 0.7 * alpha);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 52 + progress * 56, 0, TAU);
      ctx.stroke();
      ctx.restore();

      const label = state.book.closeCallText === '' ? 'CLOSE CALL ×2' : state.book.closeCallText;
      const size = 21;
      ctx.save();
      ctx.font = `800 ${size}px ${FONT}`;
      ctx.letterSpacing = '2px';
      const width = ctx.measureText(label).width + 40;
      const plateX = clamp(cx, ARENA.left + width / 2 + 10, ARENA.right - width / 2 - 10);
      const plateY = clamp(cy - 104, ARENA.top + 40, ARENA.bottom - 26);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(8, 8, 15, 0.9)';
      roundedRect(ctx, plateX - width / 2, plateY - 22, width, 32, 8);
      ctx.fill();
      ctx.strokeStyle = withAlpha(COLORS.amber, 0.95);
      ctx.lineWidth = 1.4;
      ctx.shadowColor = COLORS.amber;
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.restore();
      text(label, plateX, plateY, size, COLORS.white, {
        weight: 800,
        spacing: 2,
        glow: 18,
        glowColor: COLORS.danger,
        alpha,
      });
    }
  }

  // ---------------------------------------------------------------- HUD

  function drawTopGradient() {
    const top = ctx.createLinearGradient(0, 0, 0, 148);
    top.addColorStop(0, 'rgba(10, 10, 18, 0.94)');
    top.addColorStop(1, 'rgba(10, 10, 18, 0)');
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, FIELD.width, 148);
    const bottom = ctx.createLinearGradient(0, FIELD.height - 64, 0, FIELD.height);
    bottom.addColorStop(0, 'rgba(10, 10, 18, 0)');
    bottom.addColorStop(1, 'rgba(10, 10, 18, 0.92)');
    ctx.fillStyle = bottom;
    ctx.fillRect(0, FIELD.height - 64, FIELD.width, 64);
  }

  function drawLifePips(state) {
    const color = polarityColor(state.core.polarity);
    for (let index = 0; index < LIVES; index += 1) {
      const alive = index < state.lives;
      const x = 1240 - index * 36;
      const y = 62;
      ctx.save();
      ctx.translate(x, y);
      // Each pip is a miniature version of the player's core: a glowing orb inside a
      // ring. When a life is gone the orb goes dark but the socket stays, so the row
      // still reads as "three cores, two left" at a glance.
      ctx.strokeStyle = alive ? withAlpha(color, 0.95) : 'rgba(86, 90, 124, 0.45)';
      ctx.lineWidth = alive ? 2 : 1.4;
      if (alive) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 14;
      }
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, TAU);
      ctx.stroke();
      if (alive) {
        const orb = ctx.createRadialGradient(-2, -3, 1, 0, 0, 7);
        orb.addColorStop(0, '#ffffff');
        orb.addColorStop(0.42, color);
        orb.addColorStop(1, withAlpha(color, 0.28));
        ctx.fillStyle = orb;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, TAU);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(8, 8, 15, 0.72)';
        ctx.lineWidth = 1.4;
        const plus = state.core.polarity === POLARITY.violet;
        ctx.beginPath();
        ctx.moveTo(-3, 0);
        ctx.lineTo(3, 0);
        if (plus) {
          ctx.moveTo(0, -3);
          ctx.lineTo(0, 3);
        }
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(86, 90, 124, 0.38)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-4.5, 4.5);
        ctx.lineTo(4.5, -4.5);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawHud(state) {
    const book = state.book;
    drawTopGradient();

    text('WAVE', 36, 34, 11, COLORS.muted, { align: 'left', weight: 700, spacing: 4 });
    text(String(state.wave).padStart(2, '0'), 36, 78, 40, COLORS.white, {
      align: 'left',
      font: MONO,
      weight: 800,
      glow: 10,
      glowColor: COLORS.violet,
    });
    // Wave progress at a glance: the fill is the spawn window, the red tick is a dart
    // storm's warning point. It makes escalation readable without a second panel.
    const waveWindow = Math.max(0.001, state.plan.window);
    const progress = state.phase === PHASE.gameover ? 1 : Math.min(1, Math.max(0, state.waveTime / waveWindow));
    ctx.save();
    ctx.fillStyle = 'rgba(42, 44, 68, 0.7)';
    ctx.fillRect(36, 90, 108, 3);
    ctx.fillStyle = COLORS.violet;
    ctx.shadowColor = COLORS.violet;
    ctx.shadowBlur = 7;
    ctx.fillRect(36, 90, 108 * progress, 3);
    if (state.plan.ringAt !== null && state.plan.ringAt !== undefined) {
      const tick = Math.min(1, state.plan.ringAt / waveWindow);
      ctx.fillStyle = COLORS.danger;
      ctx.shadowColor = COLORS.danger;
      ctx.shadowBlur = 8;
      ctx.fillRect(36 + 108 * tick, 86, 2, 11);
    }
    ctx.restore();

    text('SCORE', 640, 28, 11, COLORS.muted, { weight: 700, spacing: 5 });
    const bump = 1 + book.bump * 0.06;
    text(padScore(book.score), 640, 76, 46 * bump, COLORS.white, {
      font: MONO,
      weight: 800,
      glow: 14,
      glowColor: COLORS.violet,
    });
    text(`HIGH ${formatNumber(Math.max(book.best, book.score))}`, 640, 99, 13, COLORS.muted, {
      font: MONO,
      weight: 600,
      spacing: 1,
    });

    // The chain itself lives beside the core (drawWorldText), where the player is looking.
    text('CORES', 1238, 34, 11, COLORS.muted, { align: 'right', weight: 700, spacing: 4 });
    drawLifePips(state);

    text(
      state.muted
        ? 'WASD / ARROWS MOVE   ·   SPACE / CLICK FLIP   ·   M SOUND OFF'
        : 'WASD / ARROWS MOVE   ·   SPACE / CLICK FLIP   ·   M MUTE',
      36,
      692,
      10,
      state.muted ? COLORS.amber : COLORS.muted,
      { align: 'left', spacing: 1 },
    );
    text('NEAREST MINE DRAWS THE PULSE RING · ABSORB INSIDE FOR ×2', 1244, 692, 10, COLORS.muted, {
      align: 'right',
      spacing: 1,
    });
    if (state.lastDeath !== '' && state.phase !== PHASE.gameover) {
      // During live play the reason stays on the bottom line; the game-over card repeats
      // it in its own panel, so it is not painted twice there.
      const fresh = Math.min(1, Math.max(0, state.deathLife / 1.6));
      text(state.lastDeath, 640, 714, 15, COLORS.danger, {
        weight: 800,
        spacing: 2,
        glow: 10 + fresh * 10,
        alpha: 0.82 + fresh * 0.18,
      });
    }

    if (state.banner.life > 0) {
      const alpha = Math.min(1, state.banner.life / 0.4) * Math.min(1, (state.banner.max - state.banner.life) / 0.18 + 0.2);
      text(state.banner.title, 640, 226, 48, COLORS.white, {
        font: MONO,
        weight: 800,
        spacing: 6,
        glow: 18,
        glowColor: COLORS.violet,
        alpha,
      });
      text(state.banner.sub, 640, 252, 13, COLORS.muted, {
        weight: 700,
        spacing: 4,
        alpha,
      });
    }

    if (state.ringWarn > 0) {
      const pulse = 0.45 + 0.55 * Math.abs(Math.sin(state.time * 12));
      text('DART STORM INBOUND', 640, 376, 24, COLORS.danger, {
        weight: 800,
        spacing: 5,
        glow: 16,
        alpha: pulse,
      });
    }

    if (book.flash.life > 0) {
      const alpha = Math.min(1, book.flash.life / 0.3);
      text(book.flash.text, 640, 202, 22, book.flash.color, {
        weight: 800,
        spacing: 3,
        glow: 14,
        alpha,
      });
    }
  }

  // ---------------------------------------------------------------- overlays

  function drawPanel(x, y, width, height, accent) {
    ctx.save();
    ctx.shadowColor = withAlpha(accent, 0.55);
    ctx.shadowBlur = 34;
    ctx.fillStyle = 'rgba(10, 10, 22, 0.95)';
    roundedRect(ctx, x, y, width, height, 18);
    ctx.fill();
    ctx.shadowBlur = 0;
    const edge = ctx.createLinearGradient(x, y, x + width, y + height);
    edge.addColorStop(0, withAlpha(COLORS.violet, 0.7));
    edge.addColorStop(0.55, withAlpha(accent, 0.45));
    edge.addColorStop(1, withAlpha(COLORS.amber, 0.7));
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function drawSpark(x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-size, 0);
    ctx.lineTo(size, 0);
    ctx.moveTo(0, -size);
    ctx.lineTo(0, size);
    ctx.stroke();
    ctx.restore();
  }

  function drawCard(x, y, width, height, accent, kind, title, lineOne, lineTwo, state) {
    ctx.save();
    ctx.fillStyle = 'rgba(14, 14, 28, 0.9)';
    roundedRect(ctx, x, y, width, height, 14);
    ctx.fill();
    ctx.strokeStyle = withAlpha(accent, 0.55);
    ctx.lineWidth = 1.6;
    ctx.shadowColor = withAlpha(accent, 0.4);
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = withAlpha(accent, 0.08);
    roundedRect(ctx, x, y, width, 3, 2);
    ctx.fill();
    ctx.restore();

    const iconX = x + 50;
    const iconY = y + height / 2;
    if (kind === 'seeker') {
      drawSeeker({ x: iconX, y: iconY, radius: 15, vx: 60, vy: 0, age: state.time, spin: 0, phase: 0, trail: [] });
    } else if (kind === 'wasp') {
      drawWasp({ x: iconX, y: iconY, radius: 15, vx: 60, vy: 0, age: state.time, spin: 0, phase: 0, trail: [] });
    } else {
      drawMine({
        x: iconX,
        y: iconY,
        radius: 15,
        vx: 0,
        vy: 0,
        age: state.time,
        spin: 0,
        phase: 0,
        polarity: 1,
        trail: [],
      });
    }

    text(title, x + 92, y + 42, 16, COLORS.white, {
      align: 'left',
      weight: 800,
      spacing: 2,
      glow: 8,
      glowColor: accent,
    });
    text(lineOne, x + 92, y + 70, 11.5, withAlpha(accent, 0.95), {
      align: 'left',
      weight: 700,
      spacing: 1,
    });
    text(lineTwo, x + 92, y + 92, 11.5, COLORS.muted, {
      align: 'left',
      weight: 600,
      spacing: 1,
    });
  }

  function drawStart(state) {
    ctx.fillStyle = 'rgba(8, 8, 15, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    ctx.save();
    ctx.font = `800 84px ${FONT}`;
    const left = 'POLARITY';
    const right = 'PULSE';
    const gap = 22;
    const leftWidth = ctx.measureText(left).width;
    const rightWidth = ctx.measureText(right).width;
    const total = leftWidth + gap + rightWidth;
    const startX = 640 - total / 2;
    ctx.restore();
    text(left, startX, 178, 84, COLORS.violet, {
      align: 'left',
      weight: 800,
      glow: 30,
      spacing: 2,
    });
    text(right, startX + leftWidth + gap, 178, 84, COLORS.amber, {
      align: 'left',
      weight: 800,
      glow: 30,
      spacing: 2,
    });

    const pulse = 0.55 + 0.45 * Math.sin(state.time * 3);
    const line = ctx.createLinearGradient(360, 0, 920, 0);
    line.addColorStop(0, 'rgba(180, 107, 255, 0)');
    line.addColorStop(0.5, withAlpha(COLORS.white, 0.55 * pulse));
    line.addColorStop(1, 'rgba(255, 179, 71, 0)');
    ctx.save();
    ctx.fillStyle = line;
    ctx.fillRect(360, 202, 560, 2);
    ctx.restore();

    text('FLIP THE FIELD.  ABSORB THE INVERSION.', 640, 232, 14, COLORS.muted, {
      weight: 700,
      spacing: 4,
    });

    const cardY = 258;
    const cardW = 322;
    const cardH = 136;
    const cardX = [133, 479, 825];
    drawCard(cardX[0], cardY, cardW, cardH, COLORS.violet, 'seeker', 'VIOLET SEEKER', 'SAME POLARITY ATTRACTS', 'ABSORB WHILE AMBER', state);
    drawCard(cardX[1], cardY, cardW, cardH, COLORS.amber, 'wasp', 'AMBER WASP', 'SAME POLARITY ATTRACTS', 'ABSORB WHILE VIOLET', state);
    drawCard(cardX[2], cardY, cardW, cardH, COLORS.danger, 'mine', 'NEUTRON MINE', 'MATCH TO DETONATE', 'WRONG POLARITY KILLS', state);

    // Controls panel.
    ctx.save();
    ctx.fillStyle = 'rgba(14, 14, 28, 0.9)';
    roundedRect(ctx, 200, 420, 880, 90, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(124, 130, 178, 0.32)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
    text('MOVE', 340, 446, 10, COLORS.muted, { weight: 700, spacing: 3 });
    text('WASD · ARROWS', 340, 476, 16, COLORS.white, { weight: 700, font: MONO });
    text('FLIP POLARITY', 640, 446, 10, COLORS.muted, { weight: 700, spacing: 3 });
    text('SPACE · LEFT CLICK', 640, 476, 16, COLORS.white, { weight: 700, font: MONO });
    text('SOUND · PAUSE', 940, 446, 10, COLORS.muted, { weight: 700, spacing: 3 });
    text('M · P', 940, 476, 16, COLORS.white, { weight: 700, font: MONO });
    text('DETONATE A MINE AT MATCHING POLARITY FOR THE BIGGEST PAYOUT', 640, 540, 12, COLORS.muted, {
      weight: 600,
      spacing: 2,
    });
    text('ABOVE ALL: THE PULSE RING DOUBLES AN ABSORB · CHAIN TO ×8', 640, 562, 12, COLORS.muted, {
      weight: 600,
      spacing: 2,
    });

    const blink = 0.55 + 0.45 * Math.sin(state.time * 4.2);
    text('PRESS ENTER OR CLICK TO START', 640, 608, 23, COLORS.white, {
      weight: 800,
      spacing: 3,
      glow: 18,
      glowColor: COLORS.amber,
      alpha: blink,
    });
    text(`HIGH ${formatNumber(state.book.best)}`, 640, 642, 14, COLORS.muted, {
      font: MONO,
      weight: 700,
      spacing: 2,
    });
    text(state.muted ? 'M · SOUND OFF' : 'M · SOUND ON', 1244, 692, 10, COLORS.muted, {
      align: 'right',
      weight: 600,
      spacing: 1,
    });
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(4, 4, 10, 0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPanel(440, 250, 400, 220, COLORS.violet);
    text('PAUSED', 640, 330, 46, COLORS.white, { weight: 800, spacing: 6, glow: 18, glowColor: COLORS.violet });
    text('PRESS P TO RESUME', 640, 386, 16, COLORS.amber, { weight: 700, spacing: 3 });
    text('THE FIELD WAITS FOR YOU', 640, 424, 11, COLORS.muted, { weight: 600, spacing: 2 });
  }

  function drawGameOver(state) {
    const book = state.book;
    ctx.fillStyle = 'rgba(5, 5, 12, 0.76)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    drawPanel(260, 118, 760, 476, COLORS.danger);

    text('SIGNAL LOST', 640, 164, 12, COLORS.danger, { weight: 800, spacing: 6, glow: 12 });
    text('GAME OVER', 640, 218, 50, COLORS.white, {
      weight: 800,
      spacing: 6,
      glow: 20,
      glowColor: COLORS.danger,
    });

    text('FINAL SCORE', 640, 262, 12, COLORS.muted, { weight: 700, spacing: 5 });
    text(formatNumber(book.score), 640, 336, 78, COLORS.white, {
      font: MONO,
      weight: 800,
      glow: 22,
      glowColor: COLORS.violet,
    });
    if (book.newBest) {
      text('NEW HIGH SCORE', 640, 362, 13, COLORS.amber, { weight: 800, spacing: 4, glow: 10 });
    }

    const stats = [
      ['HIGH SCORE', formatNumber(Math.max(book.best, book.score))],
      ['WAVE REACHED', String(state.wave).padStart(2, '0')],
      ['CHAIN RECORD', `×${book.peak}`],
    ];
    const statX = [404, 640, 876];
    for (let index = 0; index < stats.length; index += 1) {
      text(stats[index][0], statX[index], 404, 10, COLORS.muted, { weight: 700, spacing: 3 });
      text(stats[index][1], statX[index], 436, 24, COLORS.white, { font: MONO, weight: 800, glow: 8, glowColor: COLORS.violet });
    }

    ctx.save();
    ctx.fillStyle = 'rgba(42, 44, 68, 0.6)';
    ctx.fillRect(340, 462, 600, 1);
    ctx.restore();
    text('LAST COLLISION', 640, 486, 9, COLORS.muted, { weight: 700, spacing: 4 });
    text(state.lastDeath === '' ? '—' : state.lastDeath, 640, 510, 15, COLORS.danger, {
      weight: 800,
      spacing: 2,
      glow: 10,
    });

    const blink = 0.55 + 0.45 * Math.sin(state.time * 4.2);
    text('PRESS ENTER TO RESTART', 640, 552, 19, COLORS.white, {
      weight: 800,
      spacing: 3,
      glow: 14,
      glowColor: COLORS.amber,
      alpha: blink,
    });
    text('CLICK ALSO RESTARTS · ONE PRESS, NO WAIT', 640, 574, 10, COLORS.muted, {
      weight: 600,
      spacing: 2,
    });
  }

  // ---------------------------------------------------------------- CRT pass

  function drawScanlines(state) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const ratio = view.ratio;
    ctx.save();
    ctx.globalAlpha = 0.065;
    ctx.fillStyle = '#000000';
    const step = Math.max(2, Math.round(3 * ratio));
    const thickness = Math.max(1, Math.round(ratio));
    for (let y = 0; y < canvas.height; y += step) {
      ctx.fillRect(0, y, canvas.width, thickness);
    }
    ctx.restore();

    // A slow, faint refresh band drifting down the glass: movement keeps the CRT from
    // reading as a flat texture, and it never competes with the sprites for attention.
    const sweepY = ((state.time * 56) % (canvas.height + 260)) - 130;
    const band = ctx.createLinearGradient(0, sweepY - 90, 0, sweepY + 90);
    band.addColorStop(0, 'rgba(180, 107, 255, 0)');
    band.addColorStop(0.5, 'rgba(180, 107, 255, 0.035)');
    band.addColorStop(1, 'rgba(180, 107, 255, 0)');
    ctx.fillStyle = band;
    ctx.fillRect(0, sweepY - 90, canvas.width, 180);

    const vignette = ctx.createRadialGradient(
      canvas.width / 2,
      canvas.height / 2,
      Math.min(canvas.width, canvas.height) * 0.32,
      canvas.width / 2,
      canvas.height / 2,
      Math.max(canvas.width, canvas.height) * 0.74,
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(0, 0, 0, 0.52)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  /** A red edge flash on a lost core: the slow-mo and shake explain the hit, this sells it. */
  function drawDamageFlash(state) {
    if (state.damageFlash <= 0 || state.phase !== PHASE.playing) return;
    const alpha = Math.min(1, state.damageFlash);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const flash = ctx.createRadialGradient(
      cx,
      cy,
      Math.min(canvas.width, canvas.height) * 0.22,
      cx,
      cy,
      Math.max(canvas.width, canvas.height) * 0.72,
    );
    flash.addColorStop(0, 'rgba(255, 77, 90, 0)');
    flash.addColorStop(0.62, `rgba(255, 77, 90, ${0.1 * alpha})`);
    flash.addColorStop(1, `rgba(255, 77, 90, ${0.52 * alpha})`);
    ctx.fillStyle = flash;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // ---------------------------------------------------------------- frame

  function draw(state) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLORS.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const shakeX = state.shake > 0 ? (Math.sin(state.time * 83.7) + Math.sin(state.time * 47.3) * 0.5) * state.shake * 0.6 : 0;
    const shakeY = state.shake > 0 ? (Math.cos(state.time * 71.1) + Math.sin(state.time * 39.7) * 0.5) * state.shake * 0.6 : 0;
    ctx.setTransform(
      view.scale,
      0,
      0,
      view.scale,
      view.x + shakeX * view.scale,
      view.y + shakeY * view.scale,
    );
    drawField(state);
    drawPopulation(state);
    if (state.phase !== PHASE.start) drawCore(state);
    drawWorldText(state);

    baseTransform();
    if (state.phase === PHASE.start) {
      drawStart(state);
    } else {
      drawHud(state);
      if (state.phase === PHASE.paused) drawPaused();
      else if (state.phase === PHASE.gameover) drawGameOver(state);
    }

    drawDamageFlash(state);
    drawScanlines(state);
  }

  return { draw, resize };
}
