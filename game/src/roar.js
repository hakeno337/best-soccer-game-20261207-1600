// HARBOUR ROAR — the Roar meter and the Thunderstrike. One job: charge
// the Roar when the team shapes a move (a completed pass, a won pressing
// tackle), spend it on a shot the keeper cannot hold, and make the crowd
// and the floodlights answer when the ball crosses the line.

export const ROAR_MAX = 100;
export const ROAR_PER_PASS = 7;
export const ROAR_PER_TACKLE = 12;
export const ROAR_PER_GOAL = 10;

export function makeRoar() {
  return {
    value: 0,
    full: false,
    strikes: 0, // Thunderstrikes scored this match.
    fills: 0, // Times the meter filled this season.
    flash: 0, // Floodlight flare timer (s).
    crowd: 0, // Crowd excitement 0..1, decays.
    banner: null, // { text, until } — the big banner on screen.
    particles: [], // Goal-eruption particles.
  };
}

export function addRoar(roar, amount, lightsBonus) {
  if (roar.full) return;
  roar.value = Math.min(ROAR_MAX, roar.value + amount * (1 + (lightsBonus || 0)));
  if (roar.value >= ROAR_MAX) {
    roar.value = ROAR_MAX;
    roar.full = true;
    roar.fills += 1;
    roar.banner = { text: 'ROAR FULL — NEXT SHOT IS A THUNDERSTRIKE', until: 3 };
  }
}

// Spend a full Roar on the shot. Returns true when the shot is a
// Thunderstrike; otherwise the shot is an ordinary one.
export function spendRoar(roar) {
  if (!roar.full) return false;
  roar.full = false;
  roar.value = 0;
  roar.strikes += 1;
  return true;
}

// The crowd erupts when the ball crosses the line: particles burst from
// the goal, the stands jump, the floodlights flare.
export function goalEruption(roar, gx, gy, thunder) {
  roar.crowd = 1;
  roar.flash = thunder ? 1.4 : 0.8;
  roar.banner = { text: thunder ? 'THUNDERSTRIKE!' : 'GOAL!', until: 2.6 };
  const colours = thunder ? ['#ffd65a', '#ffffff', '#f5a623'] : ['#ffffff', '#f5a623', '#7ec8e3'];
  for (let i = 0; i < (thunder ? 90 : 55); i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 90 + Math.random() * 320;
    roar.particles.push({
      x: gx, y: gy,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120,
      life: 0.9 + Math.random() * 0.9, max: 1.8,
      colour: colours[i % colours.length], size: 2 + Math.random() * 3.5,
    });
  }
}

export function stepRoar(roar, dt) {
  roar.crowd = Math.max(0, roar.crowd - dt * 0.45);
  roar.flash = Math.max(0, roar.flash - dt * 0.8);
  if (roar.banner && roar.banner.until > 0) roar.banner.until -= dt;
  for (const pt of roar.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 420 * dt;
  }
  roar.particles = roar.particles.filter((pt) => pt.life > 0);
}

export function drawRoarMeter(ctx, roar, x, y, w) {
  const h = 16;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  const frac = roar.value / ROAR_MAX;
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#f5a623');
  grad.addColorStop(1, '#ffd65a');
  ctx.fillStyle = '#26313f';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = roar.full ? '#ffd65a' : grad;
  ctx.fillRect(x, y, w * frac, h);
  if (roar.full) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
  }
  ctx.fillStyle = roar.full ? '#1d2b3a' : '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(roar.full ? 'ROAR FULL — THUNDERSTRIKE READY' : `ROAR ${Math.round(roar.value)}%`, x + w / 2, y + h / 2 + 0.5);
}

export function drawRoarFx(ctx, roar, t) {
  // Floodlight flare: a warm wash over the whole frame.
  if (roar.flash > 0) {
    ctx.fillStyle = `rgba(255,236,160,${roar.flash * 0.16})`;
    ctx.fillRect(0, 0, 1280, 720);
  }
  // Goal particles.
  for (const pt of roar.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.max);
    ctx.fillStyle = pt.colour;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;
  // Banner, centre screen.
  if (roar.banner && roar.banner.until > 0) {
    const pop = 1 + Math.max(0, roar.banner.until - 2.2) * 0.25;
    ctx.save();
    ctx.translate(640, 300);
    ctx.scale(pop, pop);
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const w = ctx.measureText(roar.banner.text).width;
    ctx.fillRect(-w / 2 - 18, -34, w + 36, 68);
    ctx.fillStyle = '#ffd65a';
    ctx.fillText(roar.banner.text, 0, 0);
    ctx.restore();
  }
  void t;
}
