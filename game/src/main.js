// Lentera Pos — a 12-night night-mail and rescue flight campaign.
// Fly beacon rings, drop crates on flare-lit targets and land on island
// strips; between nights, spend credits on the aircraft and grow the route.

import {
  SEASON_NIGHTS, SEASON_GOAL, ISLANDS, UPGRADES,
  weatherForNight, contractsForNight, gradeFor, seasonVerdict, compassName,
} from "./campaign.js";
import {
  drawSky, drawSea, drawIslands, drawClouds, drawRing, drawRunway,
  drawDropTarget, drawBirds, drawRain, drawObjectiveMarker,
} from "./world.js";
import { drawAircraft, drawCrate } from "./aircraft.js";
import { LanternAudio } from "./audio.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const minimap = document.getElementById("minimap");
const mapCtx = minimap.getContext("2d");
const panel = document.getElementById("panel");
const audio = new LanternAudio();
const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");

const $ = (id) => document.getElementById(id);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

const game = {
  mode: "menu", // menu | contract | flight | debrief | hangar | season
  paused: false,
  time: 0,
  night: 1,
  credits: 420,
  reputation: 12,
  delivered: 0,
  seasonScore: 0,
  upgrades: { engine: 0, tank: 0, wings: 0, radar: 0, hull: 0, cargo: 0 },
  contract: null,
  weather: weatherForNight(1, "mail"),
  contracts: contractsForNight(1),
  lastResult: null,
  bannerUntil: 0,
};

const plane = {
  x: 0.5, y: 0.66, roll: 0, pitch: 0, throttle: 0.68,
  speed: 118, altitude: 1240, heading: 42, vertical: 320,
  fuel: 82, hull: 96, cargo: 3, distance: 0, shake: 0,
};

const flight = {
  objectives: [],
  index: 0,
  timer: 360,
  ringsHit: 0, ringsTotal: 0,
  dropsHit: 0, dropsTotal: 0,
  crates: [],
  birds: [],
  birdTimer: 7,
  scoreEvents: [],
  landingQuality: 0,
  startedAt: 0,
};

const keys = new Set();
let mouseSteer = null;
let lastFrame = performance.now();

function upgradeLevel(id) { return game.upgrades[id] || 0; }
function fuelCapacity() { return 100 + upgradeLevel("tank") * 22; }
function stallSpeed() { return 64 - upgradeLevel("engine") * 4 - upgradeLevel("wings") * 2; }

function currentObjective() {
  return flight.objectives[flight.index] || null;
}

function makeObjectives(contract) {
  const list = [];
  for (let i = 0; i < contract.rings; i++) {
    list.push({
      kind: "ring", label: `Beacon ring ${i + 1}`,
      distance: 1050 - i * 90, errorX: (i % 2 ? -0.42 : 0.38), errorY: (i % 3 - 1) * 0.24,
      drift: 0.05 + game.night * 0.008,
    });
  }
  for (let i = 0; i < contract.drops; i++) {
    list.push({
      kind: "drop", label: contract.id === "rescue" ? "Rescue flare" : "Drop target",
      distance: 980, errorX: i % 2 ? 0.3 : -0.3, errorY: 0.18,
      drift: 0.035,
    });
  }
  list.push({
    kind: "landing", label: `Land at ${contract.to}`,
    distance: 1500, errorX: 0.22, errorY: 0.1, drift: 0.02,
  });
  return list;
}

function startNight(contract) {
  game.contract = contract;
  game.weather = weatherForNight(game.night, contract.id);
  game.mode = "flight";
  game.paused = false;
  plane.speed = 112;
  plane.altitude = 1180;
  plane.heading = 35 + game.night * 7;
  plane.throttle = 0.68;
  plane.roll = 0;
  plane.pitch = 0;
  plane.cargo = contract.drops + 1;
  plane.fuel = Math.min(plane.fuel, fuelCapacity());
  flight.objectives = makeObjectives(contract);
  flight.index = 0;
  flight.timer = 330;
  flight.ringsHit = 0;
  flight.ringsTotal = contract.rings;
  flight.dropsHit = 0;
  flight.dropsTotal = contract.drops;
  flight.crates = [];
  flight.birds = [];
  flight.scoreEvents = [];
  flight.startedAt = game.time;
  panel.innerHTML = "";
  showBanner(contract.title, `${contract.from} → ${contract.to} · ${game.weather.name}`);
  updateHud();
}

function showBanner(title, sub) {
  $("banner-title").textContent = title;
  $("banner-sub").textContent = sub;
  $("banner").classList.remove("hidden");
  game.bannerUntil = game.time + 2.6;
}

function islandRouteSvg() {
  const dots = ISLANDS.map((isle, i) => {
    const reached = i <= Math.min(ISLANDS.length - 1, Math.floor(game.night / 2));
    return `<g><circle cx="${isle.x * 100}" cy="${isle.y * 56}" r="${reached ? 2.6 : 1.8}"
      fill="${reached ? "#ffd166" : "#64748b"}"/>
      <text x="${isle.x * 100}" y="${isle.y * 56 - 4}" text-anchor="middle"
      font-size="3.4" fill="#dbeafe">${isle.name}</text></g>`;
  }).join("");
  const path = ISLANDS.map((isle, i) => `${i ? "L" : "M"}${isle.x * 100},${isle.y * 56}`).join(" ");
  return `<svg viewBox="0 0 100 56" style="width:100%;border-radius:16px;background:linear-gradient(160deg,#0b2447,#132a52);border:1px solid rgba(147,197,253,.35)" role="img" aria-label="Archipelago route map">
    <path d="${path}" fill="none" stroke="#ffd166" stroke-width="0.7" stroke-dasharray="2 1.6"/>${dots}</svg>`;
}

function showMenu() {
  game.mode = "menu";
  panel.innerHTML = `
    <div class="kicker">A 12-night campaign · season goal ${SEASON_GOAL.toLocaleString()} pts</div>
    <h1>Deliver the light,<br>before dawn.</h1>
    <p>You fly <b>LP-07</b>, the last lantern mail plane of the archipelago. Thread beacon rings,
    drop medicine and rescue crates on flare-lit targets, and put her down on island strips —
    then spend your earnings on engines, wings, radar and hull before the next night.</p>
    <div class="scoregrid">
      <div class="score"><label>Campaign</label><b>12 nights</b></div>
      <div class="score"><label>Contracts</label><b>Mail · Rescue</b></div>
      <div class="score"><label>Upgrades</label><b>6 systems</b></div>
      <div class="score"><label>Grades</label><b>S – E</b></div>
    </div>
    <div class="row">
      <button class="btn" id="btn-start">Choose tonight's contract →</button>
      <button class="btn secondary" id="btn-how">How to fly</button>
    </div>
    <p id="how" class="hidden">Bank with ← →, pitch with ↑ ↓, throttle W/S. Steer the glowing marker to the
    centre reticle. Press <b>Space</b> over a drop target. Land slow, centred and gentle — the PAPI lights
    beside the strip show your glide path: two white, two red is perfect.</p>`;
  $("btn-start").onclick = () => { audio.ensure(); showContracts(); };
  $("btn-how").onclick = () => $("how").classList.toggle("hidden");
  updateHud();
}

function showContracts() {
  game.mode = "contract";
  game.contracts = contractsForNight(game.night);
  const cards = game.contracts.map((contract, i) => {
    const weather = weatherForNight(game.night, contract.id);
    return `<button class="card" data-contract="${i}">
      <span class="pill gold">${contract.risk}</span> <span class="pill">${weather.name}</span>
      <h3>${contract.title}</h3><p>${contract.blurb}</p>
      <div class="meta">
        <span class="pill">${contract.from} → ${contract.to}</span>
        <span class="pill">${contract.rings} rings</span>
        <span class="pill">${contract.drops} drops</span>
        <span class="pill gold">${contract.pay} credits</span>
        <span class="pill">★ +${contract.rep}</span>
      </div></button>`;
  }).join("");
  panel.innerHTML = `
    <div class="kicker">Night ${game.night} of ${SEASON_NIGHTS} · credits ${game.credits} · reputation ★ ${game.reputation}</div>
    <h2>Tonight's contracts</h2>
    ${islandRouteSvg()}
    <div class="cards">${cards}</div>
    <p>Fuel ${Math.round(plane.fuel)}% · Hull ${Math.round(plane.hull)}% — refuel and repair in the hangar between nights.</p>`;
  panel.querySelectorAll("[data-contract]").forEach((button) => {
    button.onclick = () => { audio.ensure(); startNight(game.contracts[Number(button.dataset.contract)]); };
  });
  updateHud();
}

function finishNight(reason) {
  const contract = game.contract;
  const ringShare = flight.ringsTotal ? flight.ringsHit / flight.ringsTotal : 1;
  const dropShare = flight.dropsTotal ? flight.dropsHit / flight.dropsTotal : 1;
  const timeBonus = clamp(flight.timer / 330, 0, 1);
  const hullShare = clamp(plane.hull / 100, 0, 1);
  let score = Math.round(
    ringShare * 34 + dropShare * 34 + flight.landingQuality * 20 + timeBonus * 6 + hullShare * 6,
  );
  if (reason === "crashed") score = Math.min(score, 34);
  if (reason === "timeout") score = Math.min(score, 48);
  const grade = gradeFor(score);
  const earned = Math.round(contract.pay * (0.35 + 0.65 * (score / 100)))
    + flight.dropsHit * upgradeLevel("cargo") * 18;
  const fuelCost = Math.round((fuelCapacity() - plane.fuel) * 0.55);
  const repairCost = Math.round((100 - plane.hull) * 1.15);
  game.credits += earned;
  game.reputation += Math.round(contract.rep * (score / 100));
  game.delivered += flight.dropsHit;
  game.seasonScore += score * 10 + earned;
  game.lastResult = { score, grade, earned, fuelCost, repairCost, reason };
  flight.index = flight.objectives.length;
  game.mode = "debrief";
  audio.fanfare();
  panel.innerHTML = `
    <div class="kicker">Night ${game.night} debrief · ${contract.title}</div>
    <div class="row" style="align-items:flex-end;gap:22px">
      <div class="grade">${grade.letter}</div>
      <div><h2 style="margin:0">${grade.label}</h2>
      <p style="margin:6px 0 0">${reason === "landed" ? `Touchdown at ${contract.to}.` :
        reason === "crashed" ? "LP-07 came down hard. The islanders dragged her ashore." :
        "Dawn caught you still airborne; the route closed early."}</p></div>
    </div>
    <div class="scoregrid">
      <div class="score"><label>Rings</label><b>${flight.ringsHit}/${flight.ringsTotal}</b></div>
      <div class="score"><label>Drops</label><b>${flight.dropsHit}/${flight.dropsTotal}</b></div>
      <div class="score"><label>Landing</label><b>${Math.round(flight.landingQuality * 100)}%</b></div>
      <div class="score"><label>Score</label><b>${score} / 100</b></div>
      <div class="score"><label>Earned</label><b>+${earned} cr</b></div>
      <div class="score"><label>Fuel bill</label><b>${fuelCost} cr</b></div>
      <div class="score"><label>Repairs</label><b>${repairCost} cr</b></div>
      <div class="score"><label>Season</label><b>${game.seasonScore} pts</b></div>
    </div>
    <div class="row">
      <button class="btn" id="btn-hangar">${game.night >= SEASON_NIGHTS ? "Season verdict →" : "To the hangar →"}</button>
    </div>`;
  $("btn-hangar").onclick = () => {
    if (game.night >= SEASON_NIGHTS) showSeason();
    else { game.night += 1; showHangar(); }
  };
  updateHud();
}

function showHangar() {
  game.mode = "hangar";
  const rows = UPGRADES.map((upgrade) => {
    const level = upgradeLevel(upgrade.id);
    const cost = upgrade.costs[level];
    const pips = "●".repeat(level) + "○".repeat(3 - level);
    return `<div class="upgrade">
      <div><h3>${upgrade.icon} ${upgrade.name} <span class="pips">${pips}</span></h3><p>${upgrade.blurb}</p></div>
      <button class="btn ${cost && game.credits >= cost ? "" : "secondary"}" data-upgrade="${upgrade.id}"
        ${!cost || game.credits < cost ? "disabled" : ""}>${cost ? `${cost} cr` : "MAX"}</button>
    </div>`;
  }).join("");
  panel.innerHTML = `
    <div class="kicker">Hangar · before night ${game.night} · credits ${game.credits}</div>
    <h2>Make LP-07 stronger</h2>
    ${rows}
    <div class="row" style="margin-top:16px">
      <button class="btn secondary" id="btn-refuel" ${game.credits < 60 ? "disabled" : ""}>Refuel · 60 cr</button>
      <button class="btn secondary" id="btn-repair" ${game.credits < 90 ? "disabled" : ""}>Repair hull · 90 cr</button>
      <button class="btn" id="btn-next">Tonight's contracts →</button>
    </div>
    <p>Fuel ${Math.round(plane.fuel)}% of ${fuelCapacity()} · Hull ${Math.round(plane.hull)}% ·
    Season ${game.seasonScore} / ${SEASON_GOAL} pts</p>`;
  panel.querySelectorAll("[data-upgrade]").forEach((button) => {
    button.onclick = () => {
      const upgrade = UPGRADES.find((u) => u.id === button.dataset.upgrade);
      const cost = upgrade.costs[upgradeLevel(upgrade.id)];
      if (cost && game.credits >= cost) {
        game.credits -= cost;
        game.upgrades[upgrade.id] += 1;
        audio.ring();
        showHangar();
      }
    };
  });
  $("btn-refuel").onclick = () => { game.credits -= 60; plane.fuel = fuelCapacity(); showHangar(); };
  $("btn-repair").onclick = () => { game.credits -= 90; plane.hull = 100; showHangar(); };
  $("btn-next").onclick = showContracts;
  updateHud();
}

function showSeason() {
  game.mode = "season";
  const verdict = seasonVerdict(game.credits, game.reputation, game.delivered);
  panel.innerHTML = `
    <div class="kicker">Season complete · 12 nights</div>
    <h1>${game.seasonScore >= SEASON_GOAL ? "Lantern Route secured." : "Dawn, at last."}</h1>
    <p>${verdict}</p>
    <div class="scoregrid">
      <div class="score"><label>Season score</label><b>${game.seasonScore}</b></div>
      <div class="score"><label>Credits</label><b>${game.credits}</b></div>
      <div class="score"><label>Reputation</label><b>★ ${game.reputation}</b></div>
      <div class="score"><label>Crates delivered</label><b>${game.delivered}</b></div>
    </div>
    ${islandRouteSvg()}
    <div class="row" style="margin-top:16px"><button class="btn" id="btn-again">Fly a new season</button></div>`;
  $("btn-again").onclick = () => location.reload();
  updateHud();
}

function dropCrate() {
  if (game.mode !== "flight" || plane.cargo <= 0) return;
  const objective = currentObjective();
  plane.cargo -= 1;
  flight.crates.push({
    x: canvas.width * plane.x, y: canvas.height * plane.y + 70,
    vx: (objective ? -objective.errorX : 0) * 60, vy: 26, spin: 0,
  });
  audio.drop();
  if (objective && objective.kind === "drop") {
    const windowSize = 260 + upgradeLevel("cargo") * 70;
    const aligned = Math.abs(objective.errorX) < 0.30 + upgradeLevel("cargo") * 0.05
      && Math.abs(objective.errorY) < 0.34;
    if (objective.distance < windowSize && aligned) {
      flight.dropsHit += 1;
      showBanner("Crate away — on target", `+${90 + upgradeLevel("cargo") * 18} credits · flare crew cheering`);
      audio.ring();
      flight.index += 1;
    } else {
      showBanner("Crate away — wide", "Steer the flare to the reticle, drop inside the window");
    }
  }
  updateHud();
}

function completeObjective(objective) {
  if (objective.kind === "ring") {
    const aligned = Math.abs(objective.errorX) < 0.30 && Math.abs(objective.errorY) < 0.30;
    if (aligned) {
      flight.ringsHit += 1;
      showBanner("Beacon ring clear", `${flight.ringsHit}/${flight.ringsTotal} rings · +80 credits`);
      game.credits += 0; // ring pay is settled in the debrief
      audio.ring();
      flight.index += 1;
    } else {
      objective.distance = 620;
      objective.errorX = clamp(objective.errorX * 0.55, -0.5, 0.5);
      showBanner("Ring missed — loop back", "Centre the ring on the reticle");
      audio.alarm();
    }
  } else if (objective.kind === "drop") {
    showBanner("Target overflown", "The crate stays aboard; the island waits");
    audio.alarm();
    flight.index += 1;
  } else if (objective.kind === "landing") {
    const centred = 1 - clamp(Math.abs(objective.errorX) / 0.55, 0, 1);
    const glide = 1 - clamp(Math.abs(objective.errorY) / 0.5, 0, 1);
    const speedScore = plane.speed >= 72 && plane.speed <= 128
      ? 1 - Math.abs(plane.speed - 98) / 60 : 0.25;
    const descent = plane.vertical < -650 ? 0.3 : 1 - clamp(Math.abs(plane.vertical + 260) / 900, 0, 0.7);
    flight.landingQuality = clamp(centred * 0.38 + glide * 0.24 + speedScore * 0.22 + descent * 0.16, 0, 1);
    if (flight.landingQuality < 0.28 || plane.speed > 150) {
      plane.hull = Math.max(8, plane.hull - 34);
      audio.thud();
      plane.shake = 1;
      finishNight("crashed");
    } else {
      if (flight.landingQuality < 0.55) plane.hull = Math.max(10, plane.hull - 14);
      audio.thud();
      finishNight("landed");
    }
  }
}

function updateFlight(dt) {
  const objective = currentObjective();
  flight.timer -= dt;
  if (flight.timer <= 0) { finishNight("timeout"); return; }

  const rollInput = (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0);
  const pitchInput = (keys.has("up") ? 1 : 0) - (keys.has("down") ? 1 : 0);
  let targetRoll = rollInput * 0.62;
  let targetPitch = pitchInput * 0.55;
  if (mouseSteer && game.time - mouseSteer.at < 2.5 && !rollInput && !pitchInput) {
    targetRoll = clamp(mouseSteer.x * 1.15, -0.68, 0.68);
    targetPitch = clamp(-mouseSteer.y * 1.0, -0.58, 0.58);
  }
  const wingAuthority = 2.6 + upgradeLevel("wings") * 0.55;
  plane.roll = lerp(plane.roll, targetRoll, 1 - Math.exp(-dt * wingAuthority));
  plane.pitch = lerp(plane.pitch, targetPitch, 1 - Math.exp(-dt * 2.4));

  if (keys.has("throttleUp")) plane.throttle = clamp(plane.throttle + dt * 0.45, 0, 1);
  if (keys.has("throttleDown")) plane.throttle = clamp(plane.throttle - dt * 0.45, 0, 1);

  const heavy = game.contract && game.contract.id === "cargo" ? 9 : 0;
  const maxSpeed = 158 + upgradeLevel("engine") * 9 - heavy;
  const targetSpeed = 42 + plane.throttle * (maxSpeed - 42) - plane.pitch * 26;
  plane.speed = lerp(plane.speed, targetSpeed, 1 - Math.exp(-dt * 0.55));
  const lift = clamp((plane.speed - stallSpeed()) / 46, -0.7, 1.25);
  plane.vertical = lerp(plane.vertical, plane.pitch * 980 * lift - (plane.speed < stallSpeed() ? 720 : 0), 1 - Math.exp(-dt * 1.8));
  plane.altitude = clamp(plane.altitude + plane.vertical * dt / 60, 0, 5200);
  plane.heading = (plane.heading + plane.roll * dt * 34 + 360) % 360;
  plane.distance += plane.speed * dt * 0.514;
  plane.fuel = Math.max(0, plane.fuel - dt * (0.16 + plane.throttle * 0.34) * (100 / fuelCapacity()));
  if (plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 0.2);

  // Weather pushes the objective around; radar and wings fight it.
  const gust = game.weather.gust * (1 - upgradeLevel("wings") * 0.13);
  const turbulence = Math.sin(game.time * 2.7) * gust + Math.sin(game.time * 6.1) * gust * 0.4;
  plane.shake = lerp(plane.shake, Math.abs(turbulence) * 0.35, dt * 3);
  if (objective) {
    const steer = 0.85 + upgradeLevel("wings") * 0.14;
    objective.errorX += (-plane.roll * steer + turbulence * 0.16) * dt;
    objective.errorY += (-plane.pitch * steer * 0.8 + Math.cos(game.time * 3.4) * gust * 0.05) * dt;
    objective.errorX = clamp(objective.errorX, -0.95, 0.95);
    objective.errorY = clamp(objective.errorY, -0.8, 0.8);
    objective.distance -= plane.speed * dt * 0.514;
    if (objective.distance <= 0) completeObjective(objective);
  }

  // Birds cross the nose; a startled flock costs hull if you hold course.
  flight.birdTimer -= dt;
  if (flight.birdTimer <= 0) {
    flight.birdTimer = 6 + Math.random() * 7;
    const baseY = canvas.height * (0.3 + Math.random() * 0.3);
    for (let i = 0; i < 5; i++) {
      flight.birds.push({
        x: canvas.width + 40 + i * 34, y: baseY + Math.abs(i - 2) * 16,
        size: 13 + Math.random() * 8, phase: Math.random() * 6,
      });
    }
  }
  for (const bird of flight.birds) bird.x -= dt * (190 + plane.speed * 1.5);
  flight.birds = flight.birds.filter((bird) => bird.x > -60);
  const birdHit = flight.birds.some((bird) =>
    Math.abs(bird.x - canvas.width * 0.5) < 26 && Math.abs(bird.y - canvas.height * 0.58) < 30);
  if (birdHit && Math.abs(plane.roll) < 0.08 && Math.abs(plane.pitch) < 0.08) {
    plane.hull = Math.max(5, plane.hull - dt * 9);
    plane.shake = 0.8;
  }

  for (const crate of flight.crates) {
    crate.x += crate.vx * dt;
    crate.y += crate.vy * dt;
    crate.vy = Math.min(88, crate.vy + dt * 46);
    crate.spin = Math.sin(game.time * 3 + crate.x) * 0.16;
  }
  flight.crates = flight.crates.filter((crate) => crate.y < canvas.height + 60);

  if (plane.altitude <= 4 && plane.vertical < -500) {
    plane.hull = Math.max(5, plane.hull - 30);
    finishNight("crashed");
    return;
  }
  if (plane.hull <= 5) { finishNight("crashed"); return; }
  audio.setEngine(plane.throttle, plane.speed, game.weather.rain);
}

function objectiveChecklist() {
  return flight.objectives.map((objective, i) => {
    const cls = i < flight.index ? "done" : i === flight.index ? "now" : "";
    return `<li class="${cls}">${objective.label}</li>`;
  }).join("");
}

function updateHud() {
  $("ui-night").textContent = `${game.night} / ${SEASON_NIGHTS}`;
  $("ui-credits").textContent = game.credits.toLocaleString();
  $("ui-rep").textContent = `★ ${game.reputation}`;
  $("ui-island").textContent = game.contract ? game.contract.to : ISLANDS[0].name;
  $("ui-weather").textContent = game.weather.name;
  $("ui-alt").textContent = Math.round(plane.altitude).toLocaleString();
  $("ui-spd").textContent = Math.round(plane.speed);
  $("ui-hdg").textContent = `${String(Math.round(plane.heading)).padStart(3, "0")}°`;
  $("ui-hdg").nextElementSibling.textContent = compassName(plane.heading);
  $("ui-vs").textContent = `${plane.vertical >= 0 ? "+" : ""}${Math.round(plane.vertical)}`;
  $("ui-throttle").textContent = `${Math.round(plane.throttle * 100)}%`;
  $("ui-fuel").textContent = `${Math.round(plane.fuel)}%`;
  $("ui-hull").textContent = `${Math.round(plane.hull)}%`;
  $("bar-throttle").style.width = `${plane.throttle * 100}%`;
  $("bar-fuel").style.width = `${clamp(plane.fuel / fuelCapacity() * 100, 0, 100)}%`;
  $("bar-hull").style.width = `${plane.hull}%`;
  $("ui-wind").textContent = `${compassName(plane.heading + 55)} ${game.weather.wind} kt`;
  $("ui-cargo").textContent = `Cargo ${plane.cargo} crates`;
  const minutes = Math.max(0, Math.floor(flight.timer / 60));
  const seconds = Math.max(0, Math.floor(flight.timer % 60));
  $("ui-timer").textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  const objective = currentObjective();
  if (game.mode === "flight" && objective) {
    $("ui-phase").textContent = objective.kind === "ring" ? "BEACON RING"
      : objective.kind === "drop" ? "DROP WINDOW" : "FINAL APPROACH";
    $("ui-objective").textContent = objective.label;
    $("ui-detail").textContent = objective.kind === "ring"
      ? "Centre the lantern ring on the reticle before you reach it."
      : objective.kind === "drop"
        ? "Line up the flare, then press Space inside the drop window."
        : "Slow to 72–128 kt, centre the strip, ride the PAPI glide path down.";
    $("ui-checklist").innerHTML = objectiveChecklist();
  } else if (game.mode === "menu") {
    $("ui-phase").textContent = "CAMPAIGN";
    $("ui-objective").textContent = "12 nights over the archipelago";
    $("ui-detail").textContent = "Mail, medicine and rescue contracts. Earn, upgrade, deliver.";
    $("ui-checklist").innerHTML = "<li>Choose a contract</li><li>Fly the rings</li><li>Drop the crates</li><li>Land before dawn</li>";
  } else if (game.mode === "hangar") {
    $("ui-phase").textContent = "HANGAR";
    $("ui-objective").textContent = "Upgrade LP-07";
    $("ui-detail").textContent = "Engine, tank, wings, radar, hull and rescue bay.";
    $("ui-checklist").innerHTML = objectiveChecklist();
  } else {
    $("ui-phase").textContent = game.mode.toUpperCase();
    $("ui-objective").textContent = game.contract ? game.contract.title : "Tonight's route";
    $("ui-detail").textContent = game.contract
      ? `${game.contract.from} → ${game.contract.to} · ${game.weather.name}` : "";
    $("ui-checklist").innerHTML = objectiveChecklist();
  }
  $("warning").classList.toggle("hidden",
    !(game.mode === "flight" && plane.speed < stallSpeed() + 4));
  if (game.time > game.bannerUntil) $("banner").classList.add("hidden");
}

function drawMinimap() {
  const w = minimap.width, h = minimap.height;
  mapCtx.clearRect(0, 0, w, h);
  const grad = mapCtx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#0d2a52");
  grad.addColorStop(1, "#071a33");
  mapCtx.fillStyle = grad;
  mapCtx.fillRect(0, 0, w, h);
  mapCtx.strokeStyle = "rgba(147,197,253,.18)";
  for (let i = 1; i < 5; i++) {
    mapCtx.beginPath(); mapCtx.moveTo(w * i / 5, 0); mapCtx.lineTo(w * i / 5, h); mapCtx.stroke();
    mapCtx.beginPath(); mapCtx.moveTo(0, h * i / 5); mapCtx.lineTo(w, h * i / 5); mapCtx.stroke();
  }
  mapCtx.strokeStyle = "#ffd166";
  mapCtx.setLineDash([5, 4]);
  mapCtx.beginPath();
  ISLANDS.forEach((isle, i) => {
    const x = isle.x * w, y = isle.y * h;
    if (i) mapCtx.lineTo(x, y); else mapCtx.moveTo(x, y);
  });
  mapCtx.stroke();
  mapCtx.setLineDash([]);
  for (const isle of ISLANDS) {
    mapCtx.fillStyle = "#f6c177";
    mapCtx.beginPath();
    mapCtx.ellipse(isle.x * w, isle.y * h, 13, 6, -0.4, 0, Math.PI * 2);
    mapCtx.fill();
    mapCtx.fillStyle = "#ffe9b8";
    mapCtx.beginPath(); mapCtx.arc(isle.x * w, isle.y * h - 2, 2.4, 0, Math.PI * 2); mapCtx.fill();
  }
  const progress = clamp(flight.index / Math.max(1, flight.objectives.length), 0, 1);
  const seg = progress * (ISLANDS.length - 1);
  const a = ISLANDS[Math.floor(seg)], b = ISLANDS[Math.min(ISLANDS.length - 1, Math.ceil(seg))];
  const px = lerp(a.x, b.x, seg % 1) * w, py = lerp(a.y, b.y, seg % 1) * h;
  mapCtx.save();
  mapCtx.translate(px, py);
  mapCtx.rotate((plane.heading - 90) * Math.PI / 180);
  mapCtx.fillStyle = "#fff";
  mapCtx.beginPath();
  mapCtx.moveTo(9, 0); mapCtx.lineTo(-7, -6); mapCtx.lineTo(-3, 0); mapCtx.lineTo(-7, 6);
  mapCtx.closePath(); mapCtx.fill();
  mapCtx.restore();
}

function drawReticle(w, h) {
  if (game.mode !== "flight") return;
  const x = w / 2, y = h * 0.46;
  ctx.save();
  ctx.strokeStyle = "rgba(255,243,214,.92)";
  ctx.lineWidth = 2.4;
  ctx.shadowColor = "#ffd166";
  ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.arc(x, y, 27, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 46, y); ctx.lineTo(x - 34, y);
  ctx.moveTo(x + 34, y); ctx.lineTo(x + 46, y);
  ctx.moveTo(x, y - 46); ctx.lineTo(x, y - 34);
  ctx.moveTo(x, y + 34); ctx.lineTo(x, y + 46);
  ctx.stroke();
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function render() {
  const w = canvas.width, h = canvas.height;
  const objective = currentObjective();
  const view = {
    pitchView: plane.pitch,
    headingDrift: Math.sin(plane.heading * Math.PI / 180),
    distance: plane.distance,
    glide: objective && objective.kind === "landing" ? -objective.errorY : 0,
    landing: {
      visible: game.mode !== "menu" && objective && objective.kind === "landing"
        || shotMode === "debrief",
      offsetX: objective && objective.kind === "landing" ? objective.errorX : 0.04,
      scale: objective && objective.kind === "landing"
        ? clamp(1.25 - objective.distance / 1500, 0.35, 1.25) : 0.95,
    },
  };
  ctx.save();
  if (plane.shake > 0.02 && game.mode === "flight") {
    ctx.translate((Math.random() - 0.5) * plane.shake * 9, (Math.random() - 0.5) * plane.shake * 7);
  }
  const horizon = drawSky(ctx, w, h, view, game.time);
  drawClouds(ctx, w, h, view, game.time, game.weather.storm);
  drawSea(ctx, w, h, horizon, view, game.time);
  drawIslands(ctx, w, h, horizon, view, game.time);
  drawRunway(ctx, w, h, horizon, view, game.time);

  if (objective && game.mode === "flight") {
    const markerX = w / 2 + objective.errorX * w * 0.34;
    const markerY = h * 0.46 + objective.errorY * h * 0.34;
    if (objective.kind === "ring") {
      const radius = clamp(190 - objective.distance * 0.11, 52, 168);
      drawRing(ctx, {
        visible: true, x: markerX, y: markerY, radius,
        active: true, passed: false, label: objective.label, distance: objective.distance,
      }, game.time);
      // The next ring waits beyond, smaller and blue.
      const next = flight.objectives[flight.index + 1];
      if (next && next.kind === "ring") {
        drawRing(ctx, {
          visible: true, x: w / 2 + next.errorX * w * 0.2, y: h * 0.42 + next.errorY * h * 0.2,
          radius: 44, active: false, passed: false, label: "", distance: next.distance,
        }, game.time);
      }
    } else if (objective.kind === "drop") {
      drawDropTarget(ctx, {
        visible: true, x: markerX, y: h * 0.84 + objective.errorY * 46,
        radius: clamp(128 - objective.distance * 0.07, 46, 112), label: objective.label,
      }, game.time);
      drawObjectiveMarker(ctx, {
        visible: true, x: markerX, y: markerY - 70, label: "DROP",
        distance: objective.distance, color: "#4ade80",
      }, game.time);
    } else {
      drawObjectiveMarker(ctx, {
        visible: true, x: w / 2 + objective.errorX * w * 0.3, y: h * 0.34,
        label: objective.label, distance: objective.distance, color: "#ffd166",
      }, game.time);
    }
  }

  drawBirds(ctx, flight.birds, game.time);
  for (const crate of flight.crates) drawCrate(ctx, crate);

  const planeScale = clamp(Math.min(w, h) / 720, 0.62, 1.12);
  drawAircraft(ctx, {
    x: w * plane.x + plane.roll * w * 0.045,
    y: h * plane.y - plane.pitch * h * 0.045,
    roll: plane.roll * 0.82,
    pitch: plane.pitch,
    throttle: plane.throttle,
    hull: plane.hull,
    cargoShown: clamp(plane.cargo, 0, 3),
    scale: planeScale,
  }, game.time);

  drawRain(ctx, w, h, game.weather.rain, game.time, plane.speed);
  drawReticle(w, h);
  ctx.restore();
  drawMinimap();
}

function frame(now) {
  const dt = clamp((now - lastFrame) / 1000, 0, 0.05);
  lastFrame = now;
  game.time += dt;
  if (game.mode === "flight" && !game.paused && !shotMode) updateFlight(dt);
  if (shotMode) {
    plane.roll = Math.sin(game.time * 0.8) * 0.16;
    plane.pitch = Math.sin(game.time * 0.6) * 0.08;
    plane.distance += dt * 42;
  }
  render();
  updateHud();
  requestAnimationFrame(frame);
}

const KEYMAP = {
  ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down",
  KeyA: "left", KeyD: "right", KeyW: "throttleUp", KeyS: "throttleDown",
};
addEventListener("keydown", (event) => {
  audio.ensure();
  if (KEYMAP[event.code]) { keys.add(KEYMAP[event.code]); event.preventDefault(); }
  if (event.code === "Space") { dropCrate(); event.preventDefault(); }
  if (event.code === "KeyP" && game.mode === "flight") {
    game.paused = !game.paused;
    showBanner(game.paused ? "Paused" : "Flying", game.paused ? "Press P to resume" : "");
  }
  if (event.code === "KeyM") showBanner(audio.toggleMute() ? "Sound off" : "Sound on", "");
  if (event.code === "Enter" && game.mode === "menu") showContracts();
});
addEventListener("keyup", (event) => {
  if (KEYMAP[event.code]) keys.delete(KEYMAP[event.code]);
});
canvas.addEventListener("pointermove", (event) => {
  const rect = canvas.getBoundingClientRect();
  mouseSteer = {
    x: ((event.clientX - rect.left) / rect.width - 0.5) * 2,
    y: ((event.clientY - rect.top) / rect.height - 0.5) * 2,
    at: game.time,
  };
});
canvas.addEventListener("pointerdown", () => audio.ensure());
document.querySelectorAll("#touch button").forEach((button) => {
  const key = button.dataset.key;
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    audio.ensure();
    if (key === "drop") dropCrate();
    else keys.add(key);
  });
  button.addEventListener("pointerup", () => keys.delete(key));
  button.addEventListener("pointerleave", () => keys.delete(key));
});

function resize() {
  const ratio = innerWidth / innerHeight;
  if (ratio >= 1.25) {
    canvas.width = 1280;
    canvas.height = clamp(Math.round(1280 / ratio), 600, 960);
  } else {
    canvas.width = 640;
    canvas.height = clamp(Math.round(640 / ratio), 760, 1180);
  }
}
addEventListener("resize", resize);
resize();

// Screenshot staging: deterministic, rich scenes for the dossier cover set.
function stageShot(name) {
  game.night = 4;
  game.credits = 1180;
  game.reputation = 38;
  game.upgrades = { engine: 1, tank: 1, wings: 2, radar: 1, hull: 1, cargo: 1 };
  plane.fuel = 76;
  plane.hull = 92;
  const contract = contractsForNight(4)[1];
  if (name === "cover") {
    startNight(contract);
    flight.ringsHit = 2;
    flight.index = 2;
    const objective = currentObjective();
    objective.distance = 430;
    objective.errorX = 0.3;
    objective.errorY = 0.17;
    plane.roll = -0.18;
    showBanner(`${contract.title} — Night 4`, `${contract.from} → ${contract.to} · beacon ring ahead`);
    game.bannerUntil = Infinity;
  } else if (name === "hangar") {
    game.contract = contract;
    flight.objectives = makeObjectives(contract);
    showHangar();
  } else if (name === "storm") {
    const rescue = { ...contractsForNight(7)[2], id: "rescue" };
    game.night = 7;
    startNight(rescue);
    flight.index = rescue.rings;
    const objective = currentObjective();
    objective.distance = 240;
    objective.errorX = -0.1;
    objective.errorY = 0.08;
    plane.hull = 74;
    plane.speed = 126;
    plane.altitude = 860;
    showBanner("Storm Rescue — drop window", "Flare sighted · press Space over the target");
    game.bannerUntil = Infinity;
  } else if (name === "debrief") {
    startNight(contract);
    flight.index = flight.objectives.length - 1;
    const objective = currentObjective();
    objective.distance = 180;
    objective.errorX = 0.03;
    objective.errorY = 0.02;
    flight.ringsHit = flight.ringsTotal;
    flight.dropsHit = flight.dropsTotal;
    flight.landingQuality = 0.94;
    plane.speed = 96;
    plane.altitude = 420;
    plane.y = 0.85;
    finishNight("landed");
    game.bannerUntil = 0;
    $("banner").classList.add("hidden");
  }
  updateHud();
}

if (shotMode) stageShot(shotMode);
else showMenu();
requestAnimationFrame(frame);
