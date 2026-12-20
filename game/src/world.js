// The world renderer: a dusk-to-night archipelago in chase view.
// Sea, island silhouettes with lit villages, beacon rings, a runway with
// approach lights, storm cells, birds and rain — all drawn, no image files.

function seeded(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

const STARS = (() => {
  const rand = seeded(20261220);
  return Array.from({ length: 170 }, () => ({
    x: rand(), y: rand() * 0.52, r: 0.6 + rand() * 1.7, tw: rand() * 6.28,
  }));
})();

const ISLAND_SHAPES = (() => {
  const rand = seeded(77031);
  return Array.from({ length: 7 }, (_, i) => ({
    offset: i / 7 + rand() * 0.05,
    width: 0.17 + rand() * 0.16,
    height: 0.065 + rand() * 0.105,
    peak: 0.3 + rand() * 0.4,
    lights: Array.from({ length: 16 }, () => ({ x: rand(), y: rand(), warm: rand() })),
  }));
})();

export function drawSky(ctx, w, h, state, time) {
  const horizon = h * 0.62 + state.pitchView * h * 0.10;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, "#08122e");
  sky.addColorStop(0.42, "#26336b");
  sky.addColorStop(0.74, "#8b4a6b");
  sky.addColorStop(1, "#f59e5c");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 2);

  for (const star of STARS) {
    const alpha = 0.35 + 0.45 * Math.abs(Math.sin(time * 1.4 + star.tw));
    ctx.fillStyle = `rgba(255,246,214,${alpha * (1 - star.y)})`;
    ctx.beginPath();
    ctx.arc(star.x * w, star.y * h, star.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Moon with a lantern halo.
  const moonX = w * 0.79 - state.headingDrift * 30;
  const moonY = h * 0.16;
  const halo = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 110);
  halo.addColorStop(0, "rgba(255,240,196,.55)");
  halo.addColorStop(1, "rgba(255,240,196,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(moonX - 115, moonY - 115, 230, 230);
  ctx.fillStyle = "#fff3cf";
  ctx.beginPath(); ctx.arc(moonX, moonY, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(217,180,120,.5)";
  for (const [dx, dy, r] of [[-9, -5, 6], [10, 8, 8], [4, -14, 4]]) {
    ctx.beginPath(); ctx.arc(moonX + dx, moonY + dy, r, 0, Math.PI * 2); ctx.fill();
  }

  // Sunset band on the horizon.
  const glow = ctx.createRadialGradient(w * 0.5, horizon, 20, w * 0.5, horizon, w * 0.55);
  glow.addColorStop(0, "rgba(255,183,92,.62)");
  glow.addColorStop(1, "rgba(255,183,92,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, horizon - h * 0.34, w, h * 0.36);
  return horizon;
}

export function drawSea(ctx, w, h, horizon, state, time) {
  const sea = ctx.createLinearGradient(0, horizon, 0, h);
  sea.addColorStop(0, "#31517d");
  sea.addColorStop(0.25, "#17365e");
  sea.addColorStop(1, "#071a33");
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon, w, h - horizon);

  // Moon glitter path.
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    const y = horizon + 8 + t * t * (h - horizon - 14);
    const spread = 14 + t * 150;
    const x = w * 0.68 + Math.sin(i * 12.9898 + time * 1.7) * spread * 0.45;
    ctx.strokeStyle = `rgba(255,226,161,${0.10 + t * 0.30})`;
    ctx.lineWidth = 1 + t * 2.4;
    ctx.beginPath();
    ctx.moveTo(x - spread * 0.32, y);
    ctx.lineTo(x + spread * 0.32, y);
    ctx.stroke();
  }
  ctx.restore();

  // Speed lines on the water: perspective rows rushing toward the camera.
  ctx.strokeStyle = "rgba(147,197,253,.20)";
  for (let row = 0; row < 12; row++) {
    const phase = (row / 12 + (state.distance * 0.012) % (1 / 12)) % 1;
    const y = horizon + Math.pow(phase, 1.8) * (h - horizon);
    ctx.lineWidth = 0.7 + phase * 2.2;
    ctx.beginPath();
    for (let seg = 0; seg < 7; seg++) {
      const x = ((seg + (row % 2) * 0.5) / 7) * w + Math.sin(time + row * 2 + seg) * 9;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 34 + phase * 90, y);
    }
    ctx.stroke();
  }
}

export function drawIslands(ctx, w, h, horizon, state, time) {
  const layers = [
    { par: 0.16, lift: 0.018, color: "#2b3a6e", alpha: 0.75 },
    { par: 0.34, lift: 0.05, color: "#1d2c52", alpha: 0.92 },
    { par: 0.58, lift: 0.105, color: "#12233f", alpha: 1 },
  ];
  layers.forEach((layer, li) => {
    ISLAND_SHAPES.forEach((shape, i) => {
      const travel = (shape.offset - state.distance * 0.0016 * layer.par - state.headingDrift * layer.par * 0.12) % 1.35;
      const cx = ((travel + 1.35) % 1.35 - 0.17) * w;
      const iw = shape.width * w * (0.75 + li * 0.34);
      const ih = shape.height * h * (0.62 + li * 0.34);
      const base = horizon + layer.lift * h;
      if (cx + iw < -40 || cx - iw > w + 40) return;
      ctx.save();
      ctx.globalAlpha = layer.alpha;
      const grad = ctx.createLinearGradient(0, base - ih, 0, base + 18);
      grad.addColorStop(0, layer.color);
      grad.addColorStop(1, "#081426");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx - iw, base + 14);
      ctx.quadraticCurveTo(cx - iw * 0.55, base - ih * 0.55, cx - iw * (0.5 - shape.peak * 0.4), base - ih);
      ctx.quadraticCurveTo(cx + iw * 0.18, base - ih * 0.72, cx + iw * 0.52, base - ih * 0.38);
      ctx.quadraticCurveTo(cx + iw * 0.82, base - ih * 0.12, cx + iw, base + 14);
      ctx.closePath();
      ctx.fill();
      // Rim light from the sunset.
      ctx.strokeStyle = "rgba(255,183,92,.5)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - iw * (0.5 - shape.peak * 0.4), base - ih);
      ctx.quadraticCurveTo(cx + iw * 0.18, base - ih * 0.72, cx + iw * 0.52, base - ih * 0.38);
      ctx.stroke();
      // Village lanterns.
      if (li > 0) {
        for (const light of shape.lights) {
          const lx = cx - iw * 0.62 + light.x * iw * 1.24;
          const ly = base - light.y * ih * 0.52 - 3;
          const flicker = 0.65 + 0.35 * Math.sin(time * 3 + light.warm * 20 + i);
          ctx.fillStyle = `rgba(255,${190 + Math.floor(light.warm * 40)},110,${flicker})`;
          ctx.beginPath(); ctx.arc(lx, ly, 1.8 + li * 0.7, 0, Math.PI * 2); ctx.fill();
        }
      }
      // Lighthouse beam on the nearest island.
      if (li === 2 && i === 1) {
        const lx = cx - iw * 0.12;
        const ly = base - ih - 8;
        ctx.fillStyle = "#f8e7c3";
        ctx.fillRect(lx - 5, ly, 10, 30);
        ctx.fillStyle = "#dc2626";
        ctx.fillRect(lx - 5, ly + 8, 10, 7);
        ctx.save();
        ctx.translate(lx, ly + 2);
        ctx.rotate(Math.sin(time * 0.55) * 0.5 - 0.12);
        const beam = ctx.createLinearGradient(0, 0, 340, 0);
        beam.addColorStop(0, "rgba(255,240,190,.5)");
        beam.addColorStop(1, "rgba(255,240,190,0)");
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(340, -34); ctx.lineTo(340, 40); ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    });
  });
}

export function drawClouds(ctx, w, h, state, time, stormAmount) {
  const rand = seeded(4451);
  for (let i = 0; i < 11; i++) {
    const speed = 0.004 + rand() * 0.01;
    const x = (((rand() + time * speed - state.headingDrift * 0.05) % 1.25) - 0.12) * w;
    const y = (0.06 + rand() * 0.34) * h + state.pitchView * 26;
    const s = 34 + rand() * 72;
    const dark = stormAmount > 0.4 && i % 3 === 0;
    ctx.fillStyle = dark ? "rgba(30,36,64,.58)" : "rgba(255,214,190,.16)";
    for (const [dx, dy, r] of [[0, 0, 1], [-0.62, 0.16, 0.68], [0.62, 0.14, 0.74], [0.2, -0.3, 0.62]]) {
      ctx.beginPath();
      ctx.ellipse(x + dx * s, y + dy * s * 0.42, s * r, s * r * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (dark && Math.sin(time * 2.2 + i * 7) > 0.93) {
      ctx.strokeStyle = "rgba(253,224,71,.9)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      let lx = x, ly = y + 18;
      ctx.moveTo(lx, ly);
      for (let seg = 0; seg < 4; seg++) {
        lx += (rand() - 0.5) * 34; ly += 26;
        ctx.lineTo(lx, ly);
      }
      ctx.stroke();
    }
  }
}

export function drawRing(ctx, ring, time) {
  if (!ring.visible) return;
  const { x, y, radius, active, passed } = ring;
  ctx.save();
  ctx.shadowColor = active ? "#ffd166" : "rgba(147,197,253,.8)";
  ctx.shadowBlur = active ? 30 : 14;
  ctx.strokeStyle = passed ? "rgba(74,222,128,.9)" : active ? "#ffd166" : "rgba(147,197,253,.85)";
  ctx.lineWidth = Math.max(3, radius * 0.075);
  ctx.setLineDash(active ? [] : [radius * 0.24, radius * 0.16]);
  ctx.lineDashOffset = -time * 46;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  // Lanterns around the ring.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + time * 0.35;
    ctx.fillStyle = i % 2 ? "#fff3cf" : "#ffb347";
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * radius, y + Math.sin(a) * radius, Math.max(2.4, radius * 0.045), 0, Math.PI * 2);
    ctx.fill();
  }
  if (active) {
    ctx.fillStyle = "rgba(255,243,214,.95)";
    ctx.font = `900 ${Math.max(13, radius * 0.24)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(ring.label, x, y - radius - 14);
    ctx.font = `700 ${Math.max(11, radius * 0.17)}px system-ui, sans-serif`;
    ctx.fillText(`${Math.max(0, Math.round(ring.distance))} m`, x, y + radius + 24);
  }
  ctx.restore();
}

export function drawRunway(ctx, w, h, horizon, state, time) {
  const approach = state.landing;
  if (!approach.visible) return;
  const cx = w * 0.5 + approach.offsetX * w * 0.30;
  const nearY = h * 1.02;
  const farY = horizon + h * 0.055;
  const nearHalf = w * 0.30 * approach.scale;
  const farHalf = w * 0.035 * approach.scale;
  // Island apron.
  ctx.fillStyle = "#14301f";
  ctx.beginPath();
  ctx.moveTo(cx - nearHalf * 1.7, nearY);
  ctx.lineTo(cx - farHalf * 4.6, farY - 8);
  ctx.lineTo(cx + farHalf * 4.6, farY - 8);
  ctx.lineTo(cx + nearHalf * 1.7, nearY);
  ctx.closePath();
  ctx.fill();
  // Strip.
  const strip = ctx.createLinearGradient(0, farY, 0, nearY);
  strip.addColorStop(0, "#334155");
  strip.addColorStop(1, "#111827");
  ctx.fillStyle = strip;
  ctx.beginPath();
  ctx.moveTo(cx - nearHalf, nearY);
  ctx.lineTo(cx - farHalf, farY);
  ctx.lineTo(cx + farHalf, farY);
  ctx.lineTo(cx + nearHalf, nearY);
  ctx.closePath();
  ctx.fill();
  // Centreline dashes rushing past.
  ctx.fillStyle = "#fef9c3";
  for (let i = 0; i < 9; i++) {
    const t = ((i / 9 + state.distance * 0.02) % 1);
    const y = farY + Math.pow(t, 1.7) * (nearY - farY);
    const half = farHalf + t * (nearHalf - farHalf);
    ctx.fillRect(cx - half * 0.035, y, half * 0.07, 4 + t * 30);
  }
  // Threshold bars and numbers.
  ctx.fillStyle = "#fff";
  for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    ctx.fillRect(cx + i * farHalf * 0.24 - 3, farY + 8, 6, 20);
  }
  ctx.font = `900 ${Math.max(15, farHalf * 0.8)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("07", cx, farY + 58);
  // Edge and approach lights, sequenced like a rabbit.
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const y = farY + Math.pow(t, 1.65) * (nearY - farY);
    const half = farHalf + t * (nearHalf - farHalf);
    const chase = Math.floor(time * 5 - i) % 4 === 0;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.shadowColor = "#fde68a";
      ctx.shadowBlur = chase ? 20 : 8;
      ctx.fillStyle = chase ? "#fff7cc" : "#fbbf24";
      ctx.beginPath();
      ctx.arc(cx + side * half * 1.08, y, 2.6 + t * 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  // PAPI lights: two white, two red means on the glide path.
  const papiY = farY + (nearY - farY) * 0.30;
  const papiX = cx - (farHalf + 0.3 * (nearHalf - farHalf)) * 1.28;
  const whites = state.glide > 0.18 ? 4 : state.glide > -0.1 ? 2 : 0;
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.shadowBlur = 14;
    ctx.shadowColor = i < whites ? "#ffffff" : "#ef4444";
    ctx.fillStyle = i < whites ? "#ffffff" : "#ef4444";
    ctx.beginPath();
    ctx.arc(papiX + i * 17, papiY, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawDropTarget(ctx, target, time) {
  if (!target.visible) return;
  const { x, y, radius } = target;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.34);
  for (const [r, color] of [[1, "rgba(248,113,113,.85)"], [0.66, "rgba(255,243,214,.9)"], [0.34, "rgba(74,222,128,.95)"]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, radius * r * (1 + Math.sin(time * 4) * 0.03), 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = "#fff3d6";
  ctx.font = "900 17px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(target.label, x, y - radius * 0.42 - 12);
  // Flare smoke column.
  ctx.strokeStyle = "rgba(251,146,60,.75)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 18, y - 70, x + 6, y - 128);
  ctx.stroke();
}

export function drawBirds(ctx, birds, time) {
  ctx.strokeStyle = "rgba(15,23,42,.85)";
  ctx.lineWidth = 2.6;
  ctx.lineCap = "round";
  for (const bird of birds) {
    const flap = Math.sin(time * 11 + bird.phase) * 7;
    ctx.beginPath();
    ctx.moveTo(bird.x - bird.size, bird.y + flap);
    ctx.quadraticCurveTo(bird.x - bird.size * 0.35, bird.y - 4, bird.x, bird.y);
    ctx.quadraticCurveTo(bird.x + bird.size * 0.35, bird.y - 4, bird.x + bird.size, bird.y + flap);
    ctx.stroke();
  }
}

export function drawRain(ctx, w, h, amount, time, speed) {
  if (amount <= 0.02) return;
  ctx.strokeStyle = `rgba(191,219,254,${0.16 + amount * 0.3})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  const drops = Math.floor(90 * amount);
  for (let i = 0; i < drops; i++) {
    const x = ((i * 137.5 + time * (260 + speed * 2)) % (w + 120)) - 60;
    const y = ((i * 89.3 + time * 760) % (h + 80)) - 40;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 9, y + 24);
  }
  ctx.stroke();
}

export function drawObjectiveMarker(ctx, marker, time) {
  if (!marker.visible) return;
  const { x, y, label, distance, color } = marker;
  const bob = Math.sin(time * 3.2) * 5;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 18); ctx.lineTo(-13, -8); ctx.lineTo(13, -8); ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(7,19,40,.86)";
  const text = `${label} · ${Math.max(0, Math.round(distance))} m`;
  ctx.font = "800 14px system-ui, sans-serif";
  const tw = ctx.measureText(text).width + 22;
  ctx.beginPath();
  ctx.roundRect(-tw / 2, -42, tw, 27, 13);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.fillStyle = "#fff7e6";
  ctx.textAlign = "center";
  ctx.fillText(text, 0, -24);
  ctx.restore();
}
