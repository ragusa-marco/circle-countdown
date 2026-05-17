const leftCanvas = document.querySelector("#leftCanvas");
const rightCanvas = document.querySelector("#rightCanvas");
const scoreLabel = document.querySelector(".label");
const scoreEl = document.querySelector("#score");
const messageEl = document.querySelector("#message");
const startButton = document.querySelector("#startButton");
const modeSelect = document.querySelector("#modeSelect");
const startCountSelect = document.querySelector("#startCount");
const levelSelect = document.querySelector("#levelSelect");
const panel = document.querySelector(".game-panel");

const TAU = Math.PI * 2;
const DEFAULT_STARTING_COUNT = 75;
const MIN_STARTING_COUNT = 20;
const MAX_STARTING_COUNT = 30000;
const BASE_LINE_SPEED = 2.15;
const FAST_LINE_SPEED = 2.95;
const FINAL_LINE_SPEED = 3.75;
const LEVELS = [
  { id: "original", label: "Original", thicknessRatio: 0.14, minHitWindow: 0.105, target: "dot" },
  { id: "level1", label: "Level 1", thicknessRatio: 0.105, minHitWindow: 0.083, target: "dot" },
  { id: "level2", label: "Level 2", thicknessRatio: 0.075, minHitWindow: 0.064, target: "dot" },
  { id: "level3", label: "Level 3", thicknessRatio: 0.048, minHitWindow: 0.044, target: "dot" },
  { id: "expert", label: "Expert", thicknessRatio: 0.018, minHitWindow: 0.024, target: "line" },
];

let startingCount = DEFAULT_STARTING_COUNT;
let currentLevel = LEVELS[0];
let gameMode = "solo";
let lastTime = performance.now();
let isRunning = false;
let isGameOver = false;

const players = [
  createPlayer("left", "Player Left", leftCanvas, "KeyA", 1),
  createPlayer("right", "Player Right", rightCanvas, "ArrowUp", -1),
];

function createPlayer(id, label, canvas, keyCode, initialDirection) {
  return {
    id,
    label,
    canvas,
    ctx: canvas.getContext("2d"),
    keyCode,
    initialDirection,
    count: startingCount,
    direction: initialDirection,
    lineAngle: id === "left" ? -Math.PI / 2 : Math.PI / 2,
    targetAngle: 0,
    flash: null,
    fireworks: [],
  };
}

function randomTargetAngle(player) {
  let nextAngle = Math.random() * TAU;

  while (angleDistance(nextAngle, player.lineAngle) < 0.65) {
    nextAngle = Math.random() * TAU;
  }

  return nextAngle;
}

function angleDistance(a, b) {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}

function clockwiseDistance(from, to) {
  return (to - from + TAU) % TAU;
}

function passedAngle(player, previousAngle, nextAngle, angle) {
  const stepDistance =
    player.direction > 0
      ? clockwiseDistance(previousAngle, nextAngle)
      : clockwiseDistance(nextAngle, previousAngle);
  const angleDistance =
    player.direction > 0
      ? clockwiseDistance(previousAngle, angle)
      : clockwiseDistance(angle, previousAngle);

  return angleDistance > 0.001 && angleDistance <= stepDistance;
}

function resizeCanvases() {
  getActivePlayers().forEach((player) => {
    const size = Math.round(player.canvas.getBoundingClientRect().width * window.devicePixelRatio);
    player.canvas.width = size;
    player.canvas.height = size;
  });
}

function setMessage(text, state = "") {
  panel.classList.remove("miss", "win");

  if (state) {
    panel.classList.add(state);
  }

  messageEl.textContent = text;
}

function getCountdownColor(count, isWinner = false) {
  if (isWinner) {
    return "#63e6be";
  }

  if (count <= 5) {
    return "#ff3030";
  }

  if (count <= 15) {
    return "#ff7a7a";
  }

  return "#f4f2ec";
}

function updateScoreDisplay(winner = null) {
  if (gameMode === "solo") {
    scoreEl.textContent = String(players[0].count);
    scoreEl.style.color = getCountdownColor(players[0].count, Boolean(winner));
    return;
  } else {
    scoreEl.textContent = players.map((player) => `${player.label}: ${player.count}`).join(" | ");
  }

  scoreEl.style.color = winner ? "#63e6be" : "#f4f2ec";
}

function getActivePlayers() {
  return gameMode === "solo" ? [players[0]] : players;
}

function clampStartCount(value) {
  const parsedValue = Number.parseInt(value, 10);

  if (Number.isNaN(parsedValue)) {
    return DEFAULT_STARTING_COUNT;
  }

  return Math.min(MAX_STARTING_COUNT, Math.max(MIN_STARTING_COUNT, parsedValue));
}

function syncStartCountInput() {
  startingCount = clampStartCount(startCountSelect.value);
  startCountSelect.value = String(startingCount);
}

function setupLevelOptions() {
  LEVELS.forEach((level) => {
    const option = document.createElement("option");
    option.value = level.id;
    option.textContent = level.label;
    levelSelect.append(option);
  });

  levelSelect.value = currentLevel.id;
}

function getLineSpeed(count) {
  if (count <= 5) {
    return FINAL_LINE_SPEED;
  }

  if (count <= 15) {
    return FAST_LINE_SPEED;
  }

  return BASE_LINE_SPEED;
}

function resetPlayer(player) {
  player.count = startingCount;
  player.direction = player.initialDirection;
  player.lineAngle = player.id === "left" ? -Math.PI / 2 : Math.PI / 2;
  player.targetAngle = randomTargetAngle(player);
  player.flash = null;
  player.fireworks = [];
}

function applyMode() {
  const leftHeader = document.querySelector('[data-player="left"] .player-header h2');
  const leftKey = document.querySelector('[data-player="left"] .player-header span');

  panel.classList.toggle("solo", gameMode === "solo");
  scoreLabel.textContent = gameMode === "solo" ? "Countdown" : "Scores";
  leftHeader.textContent = gameMode === "solo" ? "Solo" : "Player Left";
  leftKey.textContent = gameMode === "solo" ? "Space" : "A";
}

function getReadyMessage() {
  return gameMode === "solo"
    ? "Press Start. Use Space, Enter, click, or tap."
    : "Press Start. Left player uses A, right player uses Up Arrow.";
}

function resetMatch(message = getReadyMessage()) {
  players.forEach(resetPlayer);
  isRunning = false;
  isGameOver = false;
  startButton.disabled = false;
  startButton.textContent = "Start";
  updateScoreDisplay();
  setMessage(message);
}

function startMatch() {
  players.forEach(resetPlayer);
  isRunning = true;
  isGameOver = false;
  startButton.disabled = true;
  updateScoreDisplay();
  setMessage(gameMode === "solo" ? "Game on. Use Space, Enter, click, or tap." : "Game on. A for left, Up Arrow for right.");
}

function handleHit(player) {
  if (!isRunning || isGameOver) {
    return;
  }

  const ring = getRingGeometry(player.canvas);
  const hitWindow = getHitWindow(ring);
  const distance = angleDistance(player.lineAngle, player.targetAngle);

  if (distance <= hitWindow) {
    player.count -= 1;
    player.direction *= -1;
    player.targetAngle = randomTargetAngle(player);
    player.flash = { color: "rgba(99, 230, 190, 0.32)", startedAt: performance.now() };

    if (player.count <= 0) {
      player.count = 0;
      endMatch(player);
      return;
    }

    updateScoreDisplay();
    setMessage(`${player.label} hit. Direction reversed.`);
  } else {
    resetPlayer(player);
    player.flash = { color: "rgba(255, 107, 107, 0.24)", startedAt: performance.now() };
    updateScoreDisplay();
    setMessage(`${player.label} missed. Only ${player.label} is back to ${startingCount}.`, "miss");
  }
}

function endMatch(winner) {
  isRunning = false;
  isGameOver = true;
  startButton.disabled = false;
  startButton.textContent = "Play Again";
  launchFireworks(winner);
  updateScoreDisplay(winner);
  setMessage(gameMode === "solo" ? "You win. Ice-cold timing." : `${winner.label} wins. Ice-cold timing.`, "win");
}

function launchFireworks(player) {
  const colors = ["#ffd447", "#63e6be", "#ff7a7a", "#f4f2ec", "#7cc7ff"];
  const ring = getRingGeometry(player.canvas);
  const bursts = [
    { x: ring.center, y: ring.center },
    { x: ring.center * 0.72, y: ring.center * 0.68 },
    { x: ring.center * 1.28, y: ring.center * 0.72 },
    { x: ring.center, y: ring.center * 1.26 },
  ];

  player.fireworks = bursts.flatMap((burst, burstIndex) =>
    Array.from({ length: 34 }, (_, index) => {
      const angle = (index / 34) * TAU + burstIndex * 0.28;
      const speed = player.canvas.width * (0.0019 + Math.random() * 0.0026);

      return {
        x: burst.x,
        y: burst.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 5000,
        age: 0,
        size: player.canvas.width * (0.004 + Math.random() * 0.004),
        color: colors[(index + burstIndex) % colors.length],
      };
    }),
  );
}

function getRingGeometry(canvas) {
  const size = canvas.width;
  const outerRadius = size * 0.38;
  const thickness = size * currentLevel.thicknessRatio;
  const innerRadius = outerRadius - thickness;

  return {
    center: size / 2,
    innerRadius,
    outerRadius,
    midRadius: innerRadius + thickness / 2,
    thickness,
  };
}

function getHitWindow(ring) {
  return Math.max(currentLevel.minHitWindow, Math.asin((ring.thickness * 0.58) / ring.midRadius));
}

function getShakeOffset(player, timestamp) {
  if (player.count > 5 || player.count <= 0 || isGameOver) {
    return { x: 0, y: 0 };
  }

  const intensity = player.canvas.width * 0.006;

  return {
    x: Math.sin(timestamp * 0.095) * intensity + Math.sin(timestamp * 0.037) * intensity * 0.45,
    y: Math.cos(timestamp * 0.082) * intensity + Math.sin(timestamp * 0.051) * intensity * 0.45,
  };
}

function updatePlayer(player, delta) {
  if (!isRunning || isGameOver) {
    return;
  }

  const ring = getRingGeometry(player.canvas);
  const previousAngle = player.lineAngle;
  player.lineAngle = (player.lineAngle + player.direction * getLineSpeed(player.count) * delta + TAU) % TAU;
  const missAngle = (player.targetAngle + player.direction * getHitWindow(ring) + TAU) % TAU;

  if (passedAngle(player, previousAngle, player.lineAngle, missAngle)) {
    resetPlayer(player);
    player.flash = { color: "rgba(255, 107, 107, 0.24)", startedAt: performance.now() };
    updateScoreDisplay();
    setMessage(`${player.label} was too late. Only ${player.label} is back to ${startingCount}.`, "miss");
  }
}

function draw(timestamp) {
  const delta = Math.min(0.034, (timestamp - lastTime) / 1000);
  lastTime = timestamp;

  getActivePlayers().forEach((player) => {
    updatePlayer(player, delta);
    drawPlayer(player, timestamp);
  });

  requestAnimationFrame(draw);
}

function drawPlayer(player, timestamp) {
  const ring = getRingGeometry(player.canvas);
  const shake = getShakeOffset(player, timestamp);

  player.ctx.clearRect(0, 0, player.canvas.width, player.canvas.height);
  player.ctx.save();
  player.ctx.translate(shake.x, shake.y);
  drawBackground(player.ctx, player.canvas, ring);
  drawRing(player.ctx, player.canvas, ring);
  drawCenter(player.ctx, ring);
  drawCountdown(player.ctx, player, ring);
  player.ctx.restore();

  drawTarget(player.ctx, ring, player.targetAngle);
  drawLine(player.ctx, player.canvas, ring, player.lineAngle);
  drawFlash(player.ctx, player, ring, timestamp);
  drawFireworks(player.ctx, player);
}

function drawBackground(ctx, canvas, ring) {
  const gradient = ctx.createRadialGradient(
    ring.center,
    ring.center,
    ring.innerRadius * 0.2,
    ring.center,
    ring.center,
    ring.outerRadius * 1.24,
  );
  gradient.addColorStop(0, "#272d33");
  gradient.addColorStop(1, "#16191d");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function drawRing(ctx, canvas, ring) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(ring.center, ring.center, ring.outerRadius, 0, TAU);
  ctx.arc(ring.center, ring.center, ring.innerRadius, TAU, 0, true);
  ctx.fillStyle = "#27313a";
  ctx.fill();

  ctx.lineWidth = Math.max(2, canvas.width * 0.004);
  ctx.strokeStyle = "#5d6873";
  ctx.beginPath();
  ctx.arc(ring.center, ring.center, ring.outerRadius, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ring.center, ring.center, ring.innerRadius, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function drawTarget(ctx, ring, targetAngle) {
  const x = ring.center + Math.cos(targetAngle) * ring.midRadius;
  const y = ring.center + Math.sin(targetAngle) * ring.midRadius;
  const radius = ring.thickness / 2;

  ctx.save();
  ctx.shadowColor = "rgba(255, 212, 71, 0.62)";
  ctx.shadowBlur = Math.max(8, radius * 0.56);
  ctx.fillStyle = "#ffd447";

  if (currentLevel.target === "line") {
    const innerX = ring.center + Math.cos(targetAngle) * ring.innerRadius;
    const innerY = ring.center + Math.sin(targetAngle) * ring.innerRadius;
    const outerX = ring.center + Math.cos(targetAngle) * ring.outerRadius;
    const outerY = ring.center + Math.sin(targetAngle) * ring.outerRadius;

    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(3, ring.thickness * 0.9);
    ctx.strokeStyle = "#ffd447";
    ctx.beginPath();
    ctx.moveTo(innerX, innerY);
    ctx.lineTo(outerX, outerY);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
  }

  ctx.restore();
}

function drawLine(ctx, canvas, ring, lineAngle) {
  const startX = ring.center + Math.cos(lineAngle) * (ring.innerRadius * 0.72);
  const startY = ring.center + Math.sin(lineAngle) * (ring.innerRadius * 0.72);
  const endX = ring.center + Math.cos(lineAngle) * (ring.outerRadius * 1.07);
  const endY = ring.center + Math.sin(lineAngle) * (ring.outerRadius * 1.07);

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineWidth = Math.max(3, canvas.width * 0.006);
  ctx.strokeStyle = "#f4f2ec";
  ctx.shadowColor = "rgba(244, 242, 236, 0.4)";
  ctx.shadowBlur = canvas.width * 0.012;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.lineTo(endX, endY);
  ctx.stroke();
  ctx.restore();
}

function drawCenter(ctx, ring) {
  ctx.save();
  ctx.fillStyle = "#15181b";
  ctx.beginPath();
  ctx.arc(ring.center, ring.center, ring.innerRadius * 0.72, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawCountdown(ctx, player, ring) {
  const isWinner = isGameOver && player.count === 0;
  const text = String(player.count);
  const maxWidth = ring.innerRadius * 1.05;
  let fontSize = ring.innerRadius * 0.48;

  ctx.save();
  ctx.fillStyle = getCountdownColor(player.count, isWinner);
  ctx.font = `800 ${fontSize}px Inter, ui-sans-serif, system-ui, sans-serif`;

  while (ctx.measureText(text).width > maxWidth && fontSize > ring.innerRadius * 0.2) {
    fontSize *= 0.9;
    ctx.font = `800 ${fontSize}px Inter, ui-sans-serif, system-ui, sans-serif`;
  }

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, ring.center, ring.center + ring.innerRadius * 0.02);
  ctx.restore();
}

function drawFlash(ctx, player, ring, timestamp) {
  if (!player.flash) {
    return;
  }

  const age = timestamp - player.flash.startedAt;
  const progress = age / 260;

  if (progress >= 1) {
    player.flash = null;
    return;
  }

  ctx.save();
  ctx.globalAlpha = 1 - progress;
  ctx.fillStyle = player.flash.color;
  ctx.beginPath();
  ctx.arc(ring.center, ring.center, ring.outerRadius * (1 + progress * 0.12), 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawFireworks(ctx, player) {
  if (!player.fireworks.length) {
    return;
  }

  player.fireworks = player.fireworks.filter((particle) => particle.age < particle.life);

  ctx.save();
  player.fireworks.forEach((particle) => {
    particle.age += 16.7;
    particle.x += particle.vx * 16.7;
    particle.y += particle.vy * 16.7;
    particle.vy += player.canvas.width * 0.000004;

    const alpha = Math.max(0, 1 - particle.age / particle.life);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, TAU);
    ctx.fill();
  });
  ctx.restore();
}

window.addEventListener("resize", resizeCanvases);
startButton.addEventListener("click", startMatch);
leftCanvas.addEventListener("pointerdown", () => handleHit(players[0]));
rightCanvas.addEventListener("pointerdown", () => {
  if (gameMode === "multiplayer") {
    handleHit(players[1]);
  }
});
modeSelect.addEventListener("change", () => {
  gameMode = modeSelect.value;
  applyMode();
  resizeCanvases();
  resetMatch();
});
startCountSelect.addEventListener("change", () => {
  syncStartCountInput();
  resetMatch();
});
startCountSelect.addEventListener("input", () => {
  startingCount = clampStartCount(startCountSelect.value);
  if (!isRunning) {
    players.forEach((player) => {
      player.count = startingCount;
    });
  }
  updateScoreDisplay();
});
levelSelect.addEventListener("change", () => {
  currentLevel = LEVELS.find((level) => level.id === levelSelect.value) ?? LEVELS[0];
  resetMatch();
});

window.addEventListener("keydown", (event) => {
  if (gameMode === "solo" && (event.code === "Space" || event.code === "Enter")) {
    event.preventDefault();
    handleHit(players[0]);
  }

  if (gameMode === "multiplayer" && event.code === "KeyA") {
    event.preventDefault();
    handleHit(players[0]);
  }

  if (gameMode === "multiplayer" && event.code === "ArrowUp") {
    event.preventDefault();
    handleHit(players[1]);
  }
});

applyMode();
syncStartCountInput();
setupLevelOptions();
resizeCanvases();
resetMatch();
requestAnimationFrame(draw);
