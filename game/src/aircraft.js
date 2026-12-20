// The aircraft: a lantern-lit twin-float mail plane drawn in chase view.
// It banks, pitches, sheds rain off its wings and trails wingtip light.

function rounded(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawAircraft(ctx, plane, time) {
  const { x, y, roll, pitch, throttle, hull } = plane;
  const scale = plane.scale || 1;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(roll);
  ctx.scale(scale, scale * (1 - Math.abs(pitch) * 0.08));

  // Wingtip light trails.
  for (const side of [-1, 1]) {
    const grad = ctx.createLinearGradient(side * 205, 8, side * 300, 58);
    grad.addColorStop(0, side < 0 ? "rgba(248,113,113,.55)" : "rgba(74,222,128,.55)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.strokeStyle = grad;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(side * 202, 6);
    ctx.quadraticCurveTo(side * 252, 30, side * 302, 66);
    ctx.stroke();
  }

  // Main wing, swept and lantern-striped.
  const wing = ctx.createLinearGradient(-215, 0, 215, 0);
  wing.addColorStop(0, "#7c2d3e");
  wing.addColorStop(0.22, "#d97742");
  wing.addColorStop(0.5, "#f6c177");
  wing.addColorStop(0.78, "#d97742");
  wing.addColorStop(1, "#7c2d3e");
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-218, 16);
  ctx.quadraticCurveTo(-120, -22, -28, -18);
  ctx.lineTo(28, -18);
  ctx.quadraticCurveTo(120, -22, 218, 16);
  ctx.quadraticCurveTo(120, 30, 30, 24);
  ctx.lineTo(-30, 24);
  ctx.quadraticCurveTo(-120, 30, -218, 16);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(69,26,3,.55)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Wing ribs and registration stripes.
  ctx.strokeStyle = "rgba(255,243,214,.5)";
  ctx.lineWidth = 2;
  for (const offset of [-168, -118, -68, 68, 118, 168]) {
    ctx.beginPath();
    ctx.moveTo(offset, -8 + Math.abs(offset) * 0.045);
    ctx.lineTo(offset * 0.94, 20);
    ctx.stroke();
  }
  ctx.fillStyle = "#fff3d6";
  ctx.font = "900 17px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("LP-07", -128, 13);
  ctx.fillText("POS", 128, 13);

  // Tailplane behind the fuselage.
  ctx.fillStyle = "#9a3412";
  ctx.beginPath();
  ctx.moveTo(-72, 76);
  ctx.quadraticCurveTo(0, 58, 72, 76);
  ctx.quadraticCurveTo(0, 92, -72, 76);
  ctx.closePath();
  ctx.fill();

  // Fuselage: teak, brass and cream.
  const body = ctx.createLinearGradient(0, -62, 0, 96);
  body.addColorStop(0, "#fff1cf");
  body.addColorStop(0.35, "#e8a15c");
  body.addColorStop(0.72, "#9a4a24");
  body.addColorStop(1, "#5f2b16");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -72);
  ctx.bezierCurveTo(34, -58, 42, -8, 34, 44);
  ctx.bezierCurveTo(28, 80, 14, 98, 0, 100);
  ctx.bezierCurveTo(-14, 98, -28, 80, -34, 44);
  ctx.bezierCurveTo(-42, -8, -34, -58, 0, -72);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(69,26,3,.6)";
  ctx.stroke();

  // Lit cabin windows with a pilot silhouette.
  const glass = ctx.createLinearGradient(0, -58, 0, -8);
  glass.addColorStop(0, "#bae6fd");
  glass.addColorStop(1, "#164e7a");
  ctx.fillStyle = glass;
  rounded(ctx, -25, -60, 50, 42, 17);
  ctx.fill();
  ctx.strokeStyle = "#fbbf24";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "rgba(15,23,42,.88)";
  ctx.beginPath();
  ctx.arc(0, -38, 10, 0, Math.PI * 2);
  ctx.fill();
  rounded(ctx, -13, -29, 26, 15, 7);
  ctx.fill();
  ctx.fillStyle = "#fde68a";
  for (const wx of [-18, 18]) {
    ctx.beginPath();
    ctx.arc(wx, 8, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cargo crates slung under the belly.
  for (let i = 0; i < plane.cargoShown; i++) {
    const cx = (i - (plane.cargoShown - 1) / 2) * 30;
    ctx.fillStyle = i % 2 ? "#b45309" : "#92400e";
    rounded(ctx, cx - 13, 54, 26, 24, 4);
    ctx.fill();
    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 1.6;
    ctx.strokeRect(cx - 13, 54, 26, 24);
    ctx.beginPath();
    ctx.moveTo(cx - 13, 66); ctx.lineTo(cx + 13, 66);
    ctx.moveTo(cx, 54); ctx.lineTo(cx, 78);
    ctx.stroke();
  }

  // Floats and struts.
  ctx.strokeStyle = "#334155";
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 22, 42);
    ctx.lineTo(side * 58, 88);
    ctx.moveTo(side * 8, 70);
    ctx.lineTo(side * 58, 88);
    ctx.stroke();
    const floatGrad = ctx.createLinearGradient(side * 30, 84, side * 92, 104);
    floatGrad.addColorStop(0, "#f59e0b");
    floatGrad.addColorStop(1, "#7c2d12");
    ctx.fillStyle = floatGrad;
    rounded(ctx, side > 0 ? 28 : -94, 86, 66, 17, 9);
    ctx.fill();
  }

  // Propeller blur and spinner.
  ctx.save();
  ctx.translate(0, -76);
  ctx.rotate(time * (18 + throttle * 38));
  ctx.fillStyle = "rgba(226,232,240,.34)";
  for (let i = 0; i < 3; i++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.ellipse(0, -42, 9, 46, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.arc(0, -76, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#92400e";
  ctx.stroke();

  // Navigation lanterns, blinking in turn.
  const blink = Math.sin(time * 6) > 0;
  for (const [lx, color, on] of [[-214, "#f87171", blink], [214, "#4ade80", !blink], [0, "#fff7cc", true]]) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = on ? 22 : 5;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(lx, lx === 0 ? 98 : 13, lx === 0 ? 5 : 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Damage smoke when the hull is hurt.
  if (hull < 62) {
    ctx.fillStyle = "rgba(51,65,85,.5)";
    for (let i = 0; i < 5; i++) {
      const puff = (time * 0.7 + i / 5) % 1;
      ctx.beginPath();
      ctx.arc(18 + puff * 46, -44 - puff * 54, 7 + puff * 17, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawCrate(ctx, crate) {
  ctx.save();
  ctx.translate(crate.x, crate.y);
  ctx.rotate(crate.spin);
  ctx.fillStyle = "#b45309";
  ctx.fillRect(-13, -11, 26, 22);
  ctx.strokeStyle = "#fde68a";
  ctx.lineWidth = 2;
  ctx.strokeRect(-13, -11, 26, 22);
  ctx.beginPath();
  ctx.moveTo(-13, 0); ctx.lineTo(13, 0);
  ctx.moveTo(0, -11); ctx.lineTo(0, 11);
  ctx.stroke();
  // Little parachute canopy.
  ctx.fillStyle = "rgba(255,241,207,.92)";
  ctx.beginPath();
  ctx.arc(0, -24, 24, Math.PI, 0);
  ctx.quadraticCurveTo(0, -12, -24, -24);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,241,207,.75)";
  ctx.beginPath();
  ctx.moveTo(-22, -23); ctx.lineTo(-10, -10);
  ctx.moveTo(22, -23); ctx.lineTo(10, -10);
  ctx.stroke();
  ctx.restore();
}
