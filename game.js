(() => {
  const canvas = document.querySelector('#game-canvas');
  const startButton = document.querySelector('#start-game');
  const pauseButton = document.querySelector('#pause-game');
  const restartButton = document.querySelector('#restart-game');
  const status = document.querySelector('#game-status');
  const scoreElement = document.querySelector('#score');
  const highScoreElement = document.querySelector('#high-score');
  const directionButtons = document.querySelectorAll('[data-direction]');

  if (!canvas || !startButton || !pauseButton || !restartButton || !status || !scoreElement || !highScoreElement) return;

  const context = canvas.getContext('2d');
  const gridSize = 20;
  const cellSize = canvas.width / gridSize;
  const highScoreKey = 'bh-snake-high-score';
  let tickTimer = null;
  let enemyTimer = null;
  let enemySpawnTimer = null;
  let state = createState();

  function createState() {
    return {
      snake: [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }],
      direction: { x: 1, y: 0 },
      nextDirection: { x: 1, y: 0 },
      food: { x: 15, y: 10 },
      enemies: [],
      score: 0,
      highScore: readHighScore(),
      running: false,
      paused: false
    };
  }

  function readHighScore() {
    try { return Number.parseInt(localStorage.getItem(highScoreKey) || '0', 10) || 0; } catch { return 0; }
  }

  function saveHighScore() {
    try { localStorage.setItem(highScoreKey, String(state.highScore)); } catch { /* Storage may be unavailable. */ }
  }

  function setStatus(message) { status.textContent = message; }

  function isSameCell(first, second) { return first.x === second.x && first.y === second.y; }

  function isOccupied(cell) {
    return state.snake.some((segment) => isSameCell(segment, cell)) ||
      state.enemies.some((enemy) => isSameCell(enemy, cell)) ||
      isSameCell(state.food, cell);
  }

  function randomFreeCell() {
    const freeCells = [];
    for (let y = 0; y < gridSize; y += 1) {
      for (let x = 0; x < gridSize; x += 1) {
        if (!isOccupied({ x, y })) freeCells.push({ x, y });
      }
    }
    return freeCells.length ? freeCells[Math.floor(Math.random() * freeCells.length)] : { x: 0, y: 0 };
  }

  function updateScore() {
    scoreElement.textContent = String(state.score);
    highScoreElement.textContent = String(state.highScore);
  }

  function drawCell(cell, color) {
    context.fillStyle = color;
    context.fillRect(cell.x * cellSize + 1, cell.y * cellSize + 1, cellSize - 2, cellSize - 2);
  }

  function draw() {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = '#dce8d8';
    for (let index = 0; index <= gridSize; index += 1) {
      const position = index * cellSize;
      context.beginPath(); context.moveTo(position, 0); context.lineTo(position, canvas.height); context.stroke();
      context.beginPath(); context.moveTo(0, position); context.lineTo(canvas.width, position); context.stroke();
    }
    drawCell(state.food, '#ef6c5b');
    state.enemies.forEach((enemy) => drawCell(enemy, '#7c5cfc'));
    state.snake.forEach((segment, index) => drawCell(segment, index === 0 ? '#1d8f58' : '#55b978'));
  }

  function setDirection(direction) {
    const directions = {
      up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 }
    };
    const next = directions[direction];
    if (!next || (next.x === -state.nextDirection.x && next.y === -state.nextDirection.y)) return;
    state.nextDirection = next;
  }

  function handleKey(event) {
    const keyMap = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
    if (keyMap[event.key]) { event.preventDefault(); setDirection(keyMap[event.key]); }
    if (event.key === 'p' || event.key === 'P' || event.key === ' ') { event.preventDefault(); togglePause(); }
  }

  function moveEnemies() {
    if (!state.running || state.paused) return;
    state.enemies = state.enemies.map((enemy) => {
      const options = [{ x: enemy.x + 1, y: enemy.y }, { x: enemy.x - 1, y: enemy.y }, { x: enemy.x, y: enemy.y + 1 }, { x: enemy.x, y: enemy.y - 1 }]
        .filter((cell) => cell.x >= 0 && cell.x < gridSize && cell.y >= 0 && cell.y < gridSize);
      return options[Math.floor(Math.random() * options.length)] || enemy;
    });
    if (state.enemies.some((enemy) => state.snake.some((segment) => isSameCell(enemy, segment)))) endGame('적과 충돌했습니다.');
    draw();
  }

  function spawnEnemy() {
    if (state.running && !state.paused && state.enemies.length < 5) state.enemies.push(randomFreeCell());
    draw();
  }

  function tick() {
    if (!state.running || state.paused) return;
    state.direction = state.nextDirection;
    const head = state.snake[0];
    const nextHead = { x: head.x + state.direction.x, y: head.y + state.direction.y };
    const hitsWall = nextHead.x < 0 || nextHead.x >= gridSize || nextHead.y < 0 || nextHead.y >= gridSize;
    const hitsSelf = state.snake.some((segment) => isSameCell(segment, nextHead));
    const hitsEnemy = state.enemies.some((enemy) => isSameCell(enemy, nextHead));
    if (hitsWall || hitsSelf || hitsEnemy) { endGame(hitsEnemy ? '적과 충돌했습니다.' : '게임 오버입니다.'); return; }
    state.snake.unshift(nextHead);
    if (isSameCell(nextHead, state.food)) {
      state.score += 10;
      if (state.score > state.highScore) { state.highScore = state.score; saveHighScore(); }
      state.food = randomFreeCell();
      setStatus('맛있게 먹었습니다! 계속 이동하세요.');
      updateScore();
    } else state.snake.pop();
    draw();
  }

  function clearTimers() {
    if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
    if (enemyTimer) { clearInterval(enemyTimer); enemyTimer = null; }
    if (enemySpawnTimer) { clearInterval(enemySpawnTimer); enemySpawnTimer = null; }
  }

  function startGame() {
    clearTimers();
    state = createState();
    state.running = true;
    startButton.disabled = true;
    pauseButton.disabled = false;
    restartButton.disabled = false;
    pauseButton.textContent = '일시정지';
    setStatus('게임 중입니다.');
    updateScore();
    draw();
    tickTimer = setInterval(tick, 180);
    enemyTimer = setInterval(moveEnemies, 1000);
    enemySpawnTimer = setInterval(spawnEnemy, 10000);
  }

  function endGame(message) {
    state.running = false;
    clearTimers();
    startButton.disabled = true;
    pauseButton.disabled = true;
    restartButton.disabled = false;
    setStatus(`${message} 재시작 버튼으로 다시 시작하세요.`);
  }

  function togglePause() {
    if (!state.running) return;
    state.paused = !state.paused;
    pauseButton.textContent = state.paused ? '계속하기' : '일시정지';
    setStatus(state.paused ? '일시정지 중입니다.' : '게임 중입니다.');
  }

  startButton.addEventListener('click', startGame);
  restartButton.addEventListener('click', startGame);
  pauseButton.addEventListener('click', togglePause);
  directionButtons.forEach((button) => button.addEventListener('click', () => setDirection(button.dataset.direction)));
  document.addEventListener('keydown', handleKey);
  updateScore();
  draw();
})();
