const scenarioProfiles = {
  peak: {
    label: "Peak Hour Mode",
    delayBase: 28,
    emergencyBase: 35,
    zones: [
      { name: "Zone 1", type: "Residential", score: 0.56, buses: 2, ambulances: 0, bias: 0.01 },
      { name: "Zone 2", type: "Hospital + School", score: 0.72, buses: 3, ambulances: 1, bias: 0.03 },
      { name: "Zone 3", type: "Market", score: 0.77, buses: 4, ambulances: 0, bias: 0.04 },
      { name: "Zone 4", type: "IT Corridor", score: 0.62, buses: 3, ambulances: 0, bias: 0.02 }
    ]
  },
  rain: {
    label: "Rain Surge Mode",
    delayBase: 22,
    emergencyBase: 31,
    zones: [
      { name: "Zone 1", type: "Residential", score: 0.42, buses: 2, ambulances: 0, bias: -0.01 },
      { name: "Zone 2", type: "Hospital + School", score: 0.74, buses: 2, ambulances: 1, bias: 0.04 },
      { name: "Zone 3", type: "Market", score: 0.71, buses: 3, ambulances: 0, bias: 0.02 },
      { name: "Zone 4", type: "IT Corridor", score: 0.58, buses: 3, ambulances: 0, bias: 0.01 }
    ]
  },
  event: {
    label: "Event Overflow Mode",
    delayBase: 30,
    emergencyBase: 29,
    zones: [
      { name: "Zone 1", type: "Residential", score: 0.38, buses: 1, ambulances: 0, bias: -0.02 },
      { name: "Zone 2", type: "Hospital + School", score: 0.55, buses: 2, ambulances: 1, bias: 0.01 },
      { name: "Zone 3", type: "Market", score: 0.83, buses: 5, ambulances: 0, bias: 0.05 },
      { name: "Zone 4", type: "IT Corridor", score: 0.63, buses: 4, ambulances: 0, bias: 0.02 }
    ]
  },
  night: {
    label: "Night Recovery Mode",
    delayBase: 17,
    emergencyBase: 38,
    zones: [
      { name: "Zone 1", type: "Residential", score: 0.24, buses: 1, ambulances: 0, bias: -0.03 },
      { name: "Zone 2", type: "Hospital + School", score: 0.46, buses: 1, ambulances: 1, bias: 0.01 },
      { name: "Zone 3", type: "Market", score: 0.49, buses: 2, ambulances: 0, bias: 0.00 },
      { name: "Zone 4", type: "IT Corridor", score: 0.32, buses: 1, ambulances: 0, bias: -0.01 }
    ]
  }
};

const elements = {
  zoneGrid: document.getElementById("zoneGrid"),
  zoneOpsTable: document.getElementById("zoneOpsTable"),
  emergencyBoard: document.getElementById("emergencyBoard"),
  transitBoard: document.getElementById("transitBoard"),
  decisionFeed: document.getElementById("decisionFeed"),
  forecastChart: document.getElementById("forecastChart"),
  kpiStrip: document.getElementById("kpiStrip"),
  scenarioSelect: document.getElementById("scenarioSelect"),
  goalSelect: document.getElementById("goalSelect"),
  simulateButton: document.getElementById("simulateButton"),
  corridorButton: document.getElementById("corridorButton"),
  autoLiveButton: document.getElementById("autoLiveButton"),
  stepButton: document.getElementById("stepButton"),
  liveClock: document.getElementById("liveClock"),
  liveStatusText: document.getElementById("liveStatusText"),
  delayReduction: document.getElementById("delayReduction"),
  emergencyGain: document.getElementById("emergencyGain"),
  signalCount: document.getElementById("signalCount"),
  waitMetric: document.getElementById("waitMetric"),
  fuelMetric: document.getElementById("fuelMetric"),
  safetyMetric: document.getElementById("safetyMetric"),
  busMetric: document.getElementById("busMetric"),
  modeBadge: document.getElementById("modeBadge"),
  homeSummary: document.getElementById("homeSummary"),
  miniZones: document.getElementById("miniZones")
};

const storageKey = "flowmind-live-state";
const liveState = {
  scenario: "peak",
  goal: "balanced",
  autoLive: true,
  tick: 0,
  forcedEmergencyZone: null,
  zones: []
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function safeText(element, value) {
  if (element) {
    element.textContent = value;
  }
}

function vehicleSpec(type) {
  if (type === "bus") return { speed: 4.3 };
  if (type === "ambulance") return { speed: 7.4 };
  return { speed: 5.7 };
}

function getLevel(zone) {
  if (zone.ambulances > 0) return "emergency";
  if (zone.score >= 0.72) return "high";
  if (zone.score >= 0.5) return "medium";
  return "low";
}

function buildVehicles(zoneIndex, score, buses, ambulances) {
  const cars = Math.max(5, Math.round(score * 10) + 3);
  const vehicles = [];

  for (let i = 0; i < cars; i += 1) {
    vehicles.push({ id: `${zoneIndex}-car-${i}`, type: "car", lane: i % 3, progress: randomBetween(4, 96) });
  }
  for (let i = 0; i < buses; i += 1) {
    vehicles.push({ id: `${zoneIndex}-bus-${i}`, type: "bus", lane: (i + 1) % 3, progress: randomBetween(4, 96) });
  }
  for (let i = 0; i < ambulances; i += 1) {
    vehicles.push({ id: `${zoneIndex}-ambulance-${i}`, type: "ambulance", lane: i % 3, progress: randomBetween(6, 42) });
  }
  return vehicles;
}

function hydrateScenario(scenario) {
  const profile = scenarioProfiles[scenario];
  liveState.zones = profile.zones.map((zone, index) => ({
    ...zone,
    index,
    speed: Math.round(42 - zone.score * 26),
    queue: Math.round(90 + zone.score * 380),
    signal: Math.round(32 + zone.score * 40),
    cars: Math.max(10, Math.round(zone.score * 26)),
    vehicles: buildVehicles(index, zone.score, zone.buses, zone.ambulances)
  }));
}

function saveState() {
  localStorage.setItem(storageKey, JSON.stringify(liveState));
}

function restoreState() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      hydrateScenario(liveState.scenario);
      return;
    }
    const parsed = JSON.parse(raw);
    liveState.scenario = parsed.scenario || "peak";
    liveState.goal = parsed.goal || "balanced";
    liveState.autoLive = parsed.autoLive !== false;
    liveState.tick = parsed.tick || 0;
    liveState.forcedEmergencyZone = parsed.forcedEmergencyZone ?? null;
    liveState.zones = Array.isArray(parsed.zones) && parsed.zones.length ? parsed.zones : [];
    if (!liveState.zones.length) {
      hydrateScenario(liveState.scenario);
    }
  } catch {
    hydrateScenario(liveState.scenario);
  }
}

function syncControls() {
  if (elements.scenarioSelect) elements.scenarioSelect.value = liveState.scenario;
  if (elements.goalSelect) elements.goalSelect.value = liveState.goal;
  if (elements.autoLiveButton) elements.autoLiveButton.textContent = liveState.autoLive ? "Pause Live" : "Resume Live";
}

function applyGoalModifiers(zone) {
  if (liveState.goal === "emergency") zone.signal += zone.ambulances > 0 ? 12 : -2;
  if (liveState.goal === "public") zone.signal += zone.buses >= 3 ? 8 : 0;
  if (liveState.goal === "sustainability") zone.queue = Math.max(70, zone.queue - 12);
}

function recalcZone(zone) {
  const profileZone = scenarioProfiles[liveState.scenario].zones[zone.index];
  const noise = randomBetween(-0.035, 0.035);
  const emergencyBoost = liveState.forcedEmergencyZone === zone.index ? 0.09 : 0;
  zone.score = clamp(zone.score + noise + profileZone.bias + emergencyBoost, 0.18, 0.92);
  zone.ambulances = liveState.forcedEmergencyZone === zone.index ? 1 : (zone.type.includes("Hospital") && Math.random() > 0.76 ? 1 : 0);
  zone.buses = clamp(Math.round(zone.buses + randomBetween(-1, 1)), 1, 6);
  zone.cars = clamp(Math.round(8 + zone.score * 30 + randomBetween(-2, 2)), 6, 34);
  zone.speed = Math.round(clamp(46 - zone.score * 30 + randomBetween(-3, 3), 12, 45));
  zone.queue = Math.round(clamp(80 + zone.score * 420 + randomBetween(-20, 20), 60, 480));
  zone.signal = Math.round(clamp(28 + zone.score * 55 + randomBetween(-2, 2), 20, 110));
  applyGoalModifiers(zone);

  const desiredVehicles = zone.cars + zone.buses + zone.ambulances;
  while (zone.vehicles.length < desiredVehicles) {
    const type = zone.vehicles.length % 5 === 0 ? "bus" : "car";
    zone.vehicles.push({ id: `${zone.index}-extra-${zone.vehicles.length}`, type, lane: zone.vehicles.length % 3, progress: randomBetween(0, 40) });
  }
  zone.vehicles = zone.vehicles.slice(0, desiredVehicles);
  if (zone.ambulances === 0) {
    zone.vehicles = zone.vehicles.filter((vehicle) => vehicle.type !== "ambulance");
  } else if (!zone.vehicles.some((vehicle) => vehicle.type === "ambulance")) {
    zone.vehicles.push({ id: `${zone.index}-amb-live`, type: "ambulance", lane: 0, progress: randomBetween(6, 28) });
  }

  zone.vehicles.forEach((vehicle, index) => {
    const slowdown = 1 - zone.score * 0.35;
    vehicle.progress += vehicleSpec(vehicle.type).speed * slowdown;
    if (vehicle.progress > 102) {
      vehicle.progress = randomBetween(-10, 8);
      vehicle.lane = index % 3;
    }
  });
}

function tickLiveState() {
  liveState.tick += 1;
  liveState.zones.forEach(recalcZone);
  if (liveState.forcedEmergencyZone !== null && liveState.tick % 6 === 0) {
    liveState.forcedEmergencyZone = null;
  }
}

function formatClock() {
  const totalSeconds = liveState.tick * 3;
  const hh = String(Math.floor(totalSeconds / 3600)).padStart(2, "0");
  const mm = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
  const ss = String(totalSeconds % 60).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

function buildZoneAction(zone) {
  if (zone.ambulances > 0) return "Emergency green corridor active";
  if (zone.score > 0.75) return "Reroute vehicles to neighboring zone";
  if (zone.buses >= 4) return "Public transport priority enabled";
  if (zone.type.includes("Hospital")) return "Pedestrian safety mode active";
  return "Adaptive monitoring active";
}

function renderZoneCards() {
  if (!elements.zoneGrid) return;
  elements.zoneGrid.innerHTML = liveState.zones.map((zone) => {
    const level = getLevel(zone);
    const lanes = [0, 1, 2].map((laneIndex) => {
      const laneVehicles = zone.vehicles.filter((vehicle) => vehicle.lane === laneIndex);
      return `
        <div class="lane">
          ${laneVehicles.map((vehicle) => `
            <span class="vehicle ${vehicle.type}" style="left:${clamp(vehicle.progress, 0, 100)}%" title="${vehicle.type}"></span>
          `).join("")}
        </div>
      `;
    }).join("");

    return `
      <article class="zone-card" data-level="${level}">
        <div class="zone-topline">
          <div>
            <strong>${zone.name}</strong>
            <div class="zone-type">${zone.type}</div>
          </div>
          <div class="zone-score">${Math.round(zone.score * 100)}</div>
        </div>
        <div class="zone-metrics">
          <span>Signal ${zone.signal}s</span>
          <span>Speed ${zone.speed} km/h</span>
        </div>
        <div class="zone-stats">
          <span>Queue ${zone.queue} m</span>
          <span>Congestion ${Math.round(zone.score * 100)}%</span>
        </div>
        <div class="zone-counts">
          <span>Cars ${zone.cars}</span>
          <span>Buses ${zone.buses}</span>
          <span>Emergency ${zone.ambulances}</span>
        </div>
        <div class="zone-road">${lanes}</div>
        <div class="zone-action">${buildZoneAction(zone)}</div>
      </article>
    `;
  }).join("");
}

function renderOpsBoard() {
  if (!elements.zoneOpsTable) return;
  const header = `
    <div class="ops-header">
      <span>Zone</span>
      <span>Signal</span>
      <span>Speed</span>
      <span>Queue</span>
      <span>Vehicles</span>
      <span>Action</span>
    </div>
  `;

  const rows = liveState.zones.map((zone) => `
    <div class="ops-row">
      <div class="ops-cells">
        <div class="ops-cell"><strong>${zone.name}</strong><span class="ops-muted">${zone.type}</span></div>
        <div class="ops-cell"><strong>${zone.signal}s</strong><span class="ops-muted">adaptive green</span></div>
        <div class="ops-cell"><strong>${zone.speed} km/h</strong><span class="ops-muted">live speed</span></div>
        <div class="ops-cell"><strong>${zone.queue} m</strong><span class="ops-muted">queue length</span></div>
        <div class="ops-cell"><strong>${zone.cars + zone.buses + zone.ambulances}</strong><span class="ops-muted">total flow</span></div>
        <div class="ops-cell"><strong>${buildZoneAction(zone)}</strong><span class="ops-muted">ai response</span></div>
      </div>
    </div>
  `).join("");
  elements.zoneOpsTable.innerHTML = `${header}${rows}`;
}

function renderEmergencyBoard() {
  if (!elements.emergencyBoard) return;
  const emergencyZones = liveState.zones.filter((zone) => zone.ambulances > 0);
  const topZone = emergencyZones[0] || [...liveState.zones].sort((a, b) => b.score - a.score)[0];
  const cards = [
    {
      title: emergencyZones.length ? "Active emergency corridor" : "Standby corridor",
      body: emergencyZones.length
        ? `${topZone.name} has ambulance priority. Signals ahead stay green for ${topZone.signal}s.`
        : `${topZone.name} remains the fastest pre-cleared route for emergency access.`
    },
    {
      title: "Dispatch advice",
      body: `Route suggestion: ${topZone.name} -> Zone 4 connector -> nearest hospital lane. Recomputed every 3 seconds.`
    },
    {
      title: "Incident confidence",
      body: `${Math.round(topZone.score * 100)}% pressure in ${topZone.name}. Manual override advised if queue exceeds ${topZone.queue + 40} m.`
    }
  ];
  elements.emergencyBoard.innerHTML = cards.map((card) => `
    <article class="board-card">
      <strong>${card.title}</strong>
      <span>${card.body}</span>
    </article>
  `).join("");
}

function renderTransitBoard() {
  if (!elements.transitBoard) return;
  const sorted = [...liveState.zones].sort((a, b) => b.buses - a.buses);
  const primary = sorted[0];
  const secondary = sorted[1];
  const cards = [
    {
      title: "Primary bus corridor",
      body: `${primary.name} leads with ${primary.buses} buses. Signal bias adjusted to reduce bus delay.`
    },
    {
      title: "Secondary support corridor",
      body: `${secondary.name} follows with ${secondary.buses} buses. Current bus movement is ${secondary.speed} km/h.`
    },
    {
      title: "Transit mode",
      body: liveState.goal === "public"
        ? "Express public transport mode active across all 4 zones."
        : "Balanced mode active. Bus priority triggers only on heavier load corridors."
    }
  ];
  elements.transitBoard.innerHTML = cards.map((card) => `
    <article class="board-card">
      <strong>${card.title}</strong>
      <span>${card.body}</span>
    </article>
  `).join("");
}

function renderDecisionFeed() {
  if (!elements.decisionFeed) return;
  const busiest = [...liveState.zones].sort((a, b) => b.score - a.score)[0];
  const safest = [...liveState.zones].sort((a, b) => a.score - b.score)[0];
  const emergencyZone = liveState.zones.find((zone) => zone.ambulances > 0);
  const items = [
    {
      title: `${busiest.name} congestion prediction`,
      body: `AI predicts overflow in ${busiest.name}. Route balancing can divert traffic to ${safest.name} before saturation.`
    },
    {
      title: emergencyZone ? `${emergencyZone.name} emergency handling` : "Emergency watch",
      body: emergencyZone ? "Ambulance detected. Green wave is active across connected junctions." : "No active ambulance. Hospital access stays buffered for override."
    },
    {
      title: "Signal fairness check",
      body: "System balances throughput with road fairness so one branch is not starved too long."
    },
    {
      title: "Low-emission insight",
      body: `Current adaptive plan reduces stop-go idling, especially around ${safest.name}.`
    }
  ];
  elements.decisionFeed.innerHTML = items.map((item) => `
    <article class="decision-item">
      <strong>${item.title}</strong>
      <span>${item.body}</span>
    </article>
  `).join("");
}

function renderForecast() {
  if (!elements.forecastChart) return;
  const avgScore = liveState.zones.reduce((sum, zone) => sum + zone.score, 0) / liveState.zones.length;
  const series = Array.from({ length: 12 }, (_, index) => {
    const wave = Math.sin((liveState.tick + index) / 2.5) * 0.08;
    return Math.round(clamp(avgScore + wave + index * 0.01, 0.18, 0.95) * 100);
  });
  const maxValue = Math.max(...series);
  elements.forecastChart.innerHTML = series.map((value, index) => `
    <div class="chart-bar" style="height:${Math.max((value / maxValue) * 100, 12)}%; animation-delay:${index * 35}ms" title="${value}%"></div>
  `).join("");
}

function renderKpis() {
  if (!elements.kpiStrip) return;
  const avgScore = liveState.zones.reduce((sum, zone) => sum + zone.score, 0) / liveState.zones.length;
  const totalVehicles = liveState.zones.reduce((sum, zone) => sum + zone.cars + zone.buses + zone.ambulances, 0);
  const emergencyCount = liveState.zones.reduce((sum, zone) => sum + zone.ambulances, 0);
  const cards = [
    { label: "Network congestion", value: `${Math.round(avgScore * 100)}%` },
    { label: "Live vehicles", value: `${totalVehicles}` },
    { label: "Emergency alerts", value: `${emergencyCount}` }
  ];
  elements.kpiStrip.innerHTML = cards.map((card) => `
    <article class="kpi-card">
      <span>${card.label}</span>
      <strong>${card.value}</strong>
    </article>
  `).join("");
}

function renderMetrics() {
  const profile = scenarioProfiles[liveState.scenario];
  const avgScore = liveState.zones.reduce((sum, zone) => sum + zone.score, 0) / liveState.zones.length;
  const avgSpeed = liveState.zones.reduce((sum, zone) => sum + zone.speed, 0) / liveState.zones.length;
  const emergencyZones = liveState.zones.filter((zone) => zone.ambulances > 0).length;

  const delayReduction = profile.delayBase + (liveState.goal === "public" ? 3 : liveState.goal === "sustainability" ? 2 : 0);
  const emergencyGain = profile.emergencyBase + (liveState.goal === "emergency" ? 6 : emergencyZones ? 3 : 0);
  const fuelSaved = Math.round((1 - avgScore) * 18 + (liveState.goal === "sustainability" ? 8 : 0));
  const safety = Math.round(84 + (liveState.goal === "emergency" ? 5 : 0) + (liveState.scenario === "night" ? 7 : 0) - avgScore * 6);
  const busMode = liveState.goal === "public" ? "Express" : liveState.zones.some((zone) => zone.buses >= 4) ? "Active" : "Moderate";
  const wait = (8.5 - avgSpeed * 0.08 + avgScore * 2.2).toFixed(1);

  safeText(elements.delayReduction, `${delayReduction}%`);
  safeText(elements.emergencyGain, `${emergencyGain}%`);
  safeText(elements.signalCount, `${liveState.zones.length * 4}`);
  safeText(elements.waitMetric, `${wait} min`);
  safeText(elements.fuelMetric, `${fuelSaved}%`);
  safeText(elements.safetyMetric, `${safety}/100`);
  safeText(elements.busMetric, busMode);
  safeText(elements.modeBadge, profile.label);
  safeText(elements.liveClock, formatClock());
  safeText(elements.liveStatusText, liveState.autoLive ? "Auto live stream running" : "Live stream paused");
}

function renderHomeSummary() {
  if (!elements.homeSummary) return;
  const avgScore = Math.round(liveState.zones.reduce((sum, zone) => sum + zone.score, 0) / liveState.zones.length * 100);
  const totalVehicles = liveState.zones.reduce((sum, zone) => sum + zone.cars + zone.buses + zone.ambulances, 0);
  const emergencies = liveState.zones.reduce((sum, zone) => sum + zone.ambulances, 0);
  const rows = [
    { title: "Scenario", value: scenarioProfiles[liveState.scenario].label },
    { title: "Average congestion", value: `${avgScore}%` },
    { title: "Live vehicles", value: `${totalVehicles}` },
    { title: "Emergency count", value: `${emergencies}` }
  ];
  elements.homeSummary.innerHTML = rows.map((row) => `
    <article class="summary-row">
      <strong>${row.title}</strong>
      <span>${row.value}</span>
    </article>
  `).join("");
}

function renderMiniZones() {
  if (!elements.miniZones) return;
  elements.miniZones.innerHTML = liveState.zones.map((zone) => `
    <article class="mini-zone-item">
      <div class="summary-inline">
        <strong>${zone.name}</strong>
        <span>${Math.round(zone.score * 100)}%</span>
      </div>
      <span>${zone.cars} cars | ${zone.buses} buses | ${zone.ambulances} emergency</span>
    </article>
  `).join("");
}

function renderAll() {
  renderZoneCards();
  renderOpsBoard();
  renderEmergencyBoard();
  renderTransitBoard();
  renderDecisionFeed();
  renderForecast();
  renderKpis();
  renderMetrics();
  renderHomeSummary();
  renderMiniZones();
  syncControls();
  saveState();
}

function runSimulationStep() {
  tickLiveState();
  renderAll();
}

function resetScenario() {
  liveState.scenario = elements.scenarioSelect ? elements.scenarioSelect.value : liveState.scenario;
  liveState.goal = elements.goalSelect ? elements.goalSelect.value : liveState.goal;
  liveState.tick = 0;
  liveState.forcedEmergencyZone = null;
  hydrateScenario(liveState.scenario);
  renderAll();
}

function triggerEmergencyCorridor() {
  const hospitalZone = liveState.zones.find((zone) => zone.type.includes("Hospital"));
  liveState.forcedEmergencyZone = hospitalZone ? hospitalZone.index : 1;
  liveState.goal = "emergency";
  renderAll();
}

function toggleLive() {
  liveState.autoLive = !liveState.autoLive;
  renderAll();
}

restoreState();
renderAll();

setInterval(() => {
  if (liveState.autoLive) {
    runSimulationStep();
  }
}, 1200);

if (elements.scenarioSelect) elements.scenarioSelect.addEventListener("change", resetScenario);
if (elements.goalSelect) elements.goalSelect.addEventListener("change", () => {
  liveState.goal = elements.goalSelect.value;
  renderAll();
});
if (elements.simulateButton) elements.simulateButton.addEventListener("click", resetScenario);
if (elements.corridorButton) elements.corridorButton.addEventListener("click", triggerEmergencyCorridor);
if (elements.autoLiveButton) elements.autoLiveButton.addEventListener("click", toggleLive);
if (elements.stepButton) elements.stepButton.addEventListener("click", runSimulationStep);
