$(document).ready(function () {
  const WIDTH = 40;
  const HEIGHT = 24;
  const DIRECTIONS = [
    { x: 0, y: -1 }, // up
    { x: 1, y: 0 }, // right
    { x: 0, y: 1 }, // down
    { x: -1, y: 0 }, // left
  ];

  let gameState = {
    map: [],
    hero: {
      x: 0,
      y: 0,
      health: 100,
      maxHealth: 100,
      attack: 10,
      xp: 0,
      level: 1,
      xpToNextLevel: 100,
    },
    enemies: [],
    swords: [],
    potions: [],
    portals: [], // порталы
    lastEnemyMove: 0,
    turnBased: false, // Флаг пошагового режима
    turnCount: 0,
    gameLevel: 1, // текущий уровень игры
  };

  // Создание UI элементов
  function createUI() {
    // Создаем контейнер для элементов управления
    const $controls = $('<div class="game-controls"></div>');

    // Создаем ползунок
    const $sliderContainer = $('<div class="slider-container"></div>');
    const $slider = $(
      '<input type="range" id="modeSlider" min="0" max="1" value="0">'
    );
    const $sliderLabels = $(
      '<div class="slider-labels"><span>ПК режим</span><span>мобильный режим</span></div>'
    );

    $sliderContainer.append($slider, $sliderLabels);
    $controls.append($sliderContainer);

    // Создаем джойстик (изначально скрыт)
    const $joystick = $(`
          <div class="joystick-container" style="display: none;">
              <div class="joystick-pad">
                  <button class="joystick-btn up">↑</button>
                  <div class="joystick-row">
                      <button class="joystick-btn left">←</button>
                      <button class="joystick-btn right">→</button>
                  </div>
                  <button class="joystick-btn down">↓</button>
              </div>
              <div class="joystick-actions">
                  <button class="action-btn">⚔️ Атака</button>
                  <button class="end-turn-btn">🔄 Конец хода</button>
              </div>
          </div>
      `);

    // Добавляем элементы в DOM
    $('body').prepend($controls);
    $('body').append($joystick);

    // Обработчики событий для ползунка
    $slider.on('input', function () {
      gameState.turnBased = $(this).val() === '1';
      if (gameState.turnBased) {
        $('.joystick-container').show();
        showTurnIndicator();
      } else {
        $('.joystick-container').hide();
        $('.turn-indicator').remove();
      }
    });

    // Обработчики для кнопок джойстика
    $('.joystick-btn.up').on('click', () => moveHero(0, -1));
    $('.joystick-btn.down').on('click', () => moveHero(0, 1));
    $('.joystick-btn.left').on('click', () => moveHero(-1, 0));
    $('.joystick-btn.right').on('click', () => moveHero(1, 0));
    $('.action-btn').on('click', handleAction);
    $('.end-turn-btn').on('click', endTurn);
  }

  // Показать индикатор хода
  function showTurnIndicator() {
    $('.turn-indicator').remove();
    const $indicator = $(
      `<div class="turn-indicator">
        Уровень игры: ${gameState.gameLevel} | 
        Герой: ${gameState.hero.level} (${gameState.hero.xp}/${gameState.hero.xpToNextLevel} XP) | 
        Ход: ${gameState.turnCount}
      </div>`
    );
    $('.game-controls').append($indicator);
  }

  // Обработка действия (атака)
  function handleAction() {
    attackAdjacentEnemies();
    render();
  }

  // Завершить ход в пошаговом режиме
  function endTurn() {
    if (gameState.turnBased) {
      moveEnemies();
      gameState.turnCount++;
      showTurnIndicator();
      render();
    }
  }

  // Повышение уровня героя
  function levelUp() {
    gameState.hero.level++;
    gameState.hero.maxHealth += 20;
    gameState.hero.health = gameState.hero.maxHealth;
    gameState.hero.attack += 5;
    gameState.hero.xpToNextLevel = Math.floor(
      gameState.hero.xpToNextLevel * 1.5
    );

    // Визуальный эффект повышения уровня
    console.log(`Герой достиг уровня ${gameState.hero.level}!`);
  }

  // Получение XP
  function gainXP(amount) {
    gameState.hero.xp += amount;

    // Проверка на повышение уровня
    while (gameState.hero.xp >= gameState.hero.xpToNextLevel) {
      levelUp();
    }

    showTurnIndicator();
  }

  // Инициализация карты
  function initMap() {
    gameState.map = Array(HEIGHT)
      .fill()
      .map(() => Array(WIDTH).fill(1)); // 1 = стена
    gameState.portals = []; // очищаем порталы
  }

  // Генерация комнат
  function generateRooms() {
    const roomCount = Math.floor(Math.random() * 6) + 5; // 5-10 комнат

    for (let i = 0; i < roomCount; i++) {
      const roomWidth = Math.floor(Math.random() * 6) + 3; // 3-8
      const roomHeight = Math.floor(Math.random() * 6) + 3;
      const startX = Math.floor(Math.random() * (WIDTH - roomWidth - 2)) + 1;
      const startY = Math.floor(Math.random() * (HEIGHT - roomHeight - 2)) + 1;

      for (let y = startY; y < startY + roomHeight; y++) {
        for (let x = startX; x < startX + roomWidth; x++) {
          gameState.map[y][x] = 0; // 0 = пол
        }
      }
    }
  }

  // Проходы на всю карту
  function generateFullPassages() {
    // Горизонтальные проходы на всю ширину
    const hCount = Math.floor(Math.random() * 3) + 3; // 3-5
    for (let i = 0; i < hCount; i++) {
      const y = Math.floor(Math.random() * (HEIGHT - 2)) + 1; // Не на краях
      for (let x = 0; x < WIDTH; x++) {
        gameState.map[y][x] = 0;
      }
    }

    // Вертикальные проходы на всю высоту
    const vCount = Math.floor(Math.random() * 3) + 3; // 3-5
    for (let i = 0; i < vCount; i++) {
      const x = Math.floor(Math.random() * (WIDTH - 2)) + 1; // Не на краях
      for (let y = 0; y < HEIGHT; y++) {
        gameState.map[y][x] = 0;
      }
    }
  }

  // Получить свободные клетки
  function getEmptyTiles() {
    let tiles = [];
    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        if (gameState.map[y][x] === 0 && !isOccupied(x, y)) {
          tiles.push({ x, y });
        }
      }
    }
    return tiles;
  }

  // Проверка занятости
  function isOccupied(x, y) {
    if (gameState.hero.x === x && gameState.hero.y === y) return true;
    if (gameState.enemies.some((e) => e.x === x && e.y === y)) return true;
    if (gameState.swords.some((s) => s.x === x && s.y === y)) return true;
    if (gameState.potions.some((p) => p.x === x && p.y === y)) return true;
    if (gameState.portals.some((p) => p.x === x && p.y === y)) return true;
    return false;
  }

  // Размещение предметов
  function placeItems(count, list, type) {
    const empty = getEmptyTiles();
    if (empty.length < count) return;

    for (let i = 0; i < count; i++) {
      const idx = Math.floor(Math.random() * empty.length);
      const tile = empty.splice(idx, 1)[0];
      list.push({ x: tile.x, y: tile.y, type });
    }
  }

  // Создание портала
  function createPortal() {
    const empty = getEmptyTiles();
    if (empty.length > 0) {
      const portalPos = empty[Math.floor(Math.random() * empty.length)];
      gameState.portals = [{ x: portalPos.x, y: portalPos.y, type: 'portal' }];
    }
  }

  // Отрисовка карты
  function render() {
    const $field = $('.field').empty();

    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        const $tile = $('<div class="tile"></div>');
        if (gameState.map[y][x] === 1) {
          $tile.addClass('wall');
        } else {
          $tile.addClass('floor');
        }

        // Герой
        if (gameState.hero.x === x && gameState.hero.y === y) {
          $tile.addClass('hero');
          $tile.append(
            `<div class="health-bar" style="width: ${gameState.hero.health}%;"></div>`
          );
          $tile.append(
            `<div class="health-text">${Math.ceil(gameState.hero.health)}</div>`
          );
        }

        // Противники
        const enemy = gameState.enemies.find((e) => e.x === x && e.y === y);
        if (enemy) {
          $tile.addClass('enemy');
          $tile.append(
            `<div class="health-bar" style="width: ${enemy.health}%;"></div>`
          );
          $tile.append(
            `<div class="health-text">${Math.ceil(enemy.health)}</div>`
          );
          // Отображаем уровень врага
          $tile.append(`<div class="enemy-level">${enemy.level}</div>`);
        }

        // Мечи
        if (gameState.swords.some((s) => s.x === x && s.y === y)) {
          $tile.addClass('sword');
        }

        // Зелья
        if (gameState.potions.some((p) => p.x === x && p.y === y)) {
          $tile.addClass('potion');
        }

        // Порталы
        if (gameState.portals.some((p) => p.x === x && p.y === y)) {
          $tile.addClass('portal');
        }

        $field.append($tile);
      }
    }
  }

  // Перемещение героя
  function moveHero(dx, dy) {
    const newX = gameState.hero.x + dx;
    const newY = gameState.hero.y + dy;

    // Проверка выхода за границы карты
    if (newX < 0 || newX >= WIDTH || newY < 0 || newY >= HEIGHT) {
      // Перегенерировать уровень
      gameState.gameLevel++;
      initGame();
      return;
    }

    // Проверка стен
    if (gameState.map[newY][newX] === 1) return;

    // Проверка на портал
    const portalIdx = gameState.portals.findIndex(
      (p) => p.x === newX && p.y === newY
    );
    if (portalIdx !== -1) {
      // Переход на следующий уровень
      gameState.gameLevel++;
      initGame();
      return;
    }

    // Проверка на зелье
    const potionIdx = gameState.potions.findIndex(
      (p) => p.x === newX && p.y === newY
    );
    if (potionIdx !== -1) {
      gameState.hero.health = Math.min(
        gameState.hero.maxHealth,
        gameState.hero.health + 20
      );
      gameState.potions.splice(potionIdx, 1);
    }

    // Проверка на меч
    const swordIdx = gameState.swords.findIndex(
      (s) => s.x === newX && s.y === newY
    );
    if (swordIdx !== -1) {
      gameState.hero.attack += 3;
      gameState.swords.splice(swordIdx, 1);
    }

    // Перемещение героя
    gameState.hero.x = newX;
    gameState.hero.y = newY;

    // Атака соседних врагов
    attackAdjacentEnemies();

    // Проверка на победу (все враги убиты)
    checkVictory();

    // В пошаговом режиме враги двигаются только по команде "Конец хода"
    if (!gameState.turnBased) {
      // Реал-тайм логика
      gameState.lastEnemyMove++;
      if (gameState.lastEnemyMove > 3) {
        moveEnemies();
        gameState.lastEnemyMove = 0;
      }
    }

    render();
  }

  // Атака соседей
  function attackAdjacentEnemies() {
    for (let i = gameState.enemies.length - 1; i >= 0; i--) {
      const enemy = gameState.enemies[i];

      for (let dir of DIRECTIONS) {
        const ex = gameState.hero.x + dir.x;
        const ey = gameState.hero.y + dir.y;

        if (enemy.x === ex && enemy.y === ey) {
          enemy.health -= gameState.hero.attack;

          if (enemy.health <= 0) {
            // Получение XP за убийство врага (зависит от уровня врага и уровня игры)
            const xpGained = Math.floor(
              10 * enemy.level * (1 + gameState.gameLevel * 0.1)
            );
            gainXP(xpGained);

            gameState.enemies.splice(i, 1);
            // Проверка на победу после убийства врага
            checkVictory();
          }
          break;
        }
      }
    }
  }

  // Проверка на победу
  function checkVictory() {
    if (gameState.enemies.length === 0 && gameState.portals.length === 0) {
      createPortal();
      render();
    }
  }

  // Движение врагов
  function moveEnemies() {
    for (let enemy of gameState.enemies) {
      const tries = [...DIRECTIONS].sort(() => Math.random() - 0.5);
      let moved = false;

      for (let dir of tries) {
        const newX = enemy.x + dir.x;
        const newY = enemy.y + dir.y;

        if (
          newX >= 0 &&
          newX < WIDTH &&
          newY >= 0 &&
          newY < HEIGHT &&
          gameState.map[newY][newX] === 0 &&
          !isOccupiedExceptEnemy(newX, newY, enemy)
        ) {
          enemy.x = newX;
          enemy.y = newY;
          moved = true;
          break;
        }
      }

      // Атака, если рядом
      if (
        Math.abs(enemy.x - gameState.hero.x) <= 1 &&
        Math.abs(enemy.y - gameState.hero.y) <= 1 &&
        (enemy.x !== gameState.hero.x || enemy.y !== gameState.hero.y)
      ) {
        // Урон зависит от уровня врага и уровня игры
        const damage = Math.floor(3 + enemy.level + gameState.gameLevel * 0.5);
        gameState.hero.health -= damage;
        if (gameState.hero.health <= 0) {
          alert(
            `Вас убили! Достигнут уровень: ${gameState.gameLevel}, уровень героя: ${gameState.hero.level}`
          );
          location.reload();
        }
      }
    }
  }

  // Проверка занятости, кроме врага
  function isOccupiedExceptEnemy(x, y, exceptEnemy) {
    if (gameState.hero.x === x && gameState.hero.y === y) return true;
    if (
      gameState.enemies.some((e) => e !== exceptEnemy && e.x === x && e.y === y)
    )
      return true;
    if (gameState.swords.some((s) => s.x === x && s.y === y)) return true;
    if (gameState.potions.some((p) => p.x === x && p.y === y)) return true;
    if (gameState.portals.some((p) => p.x === x && p.y === y)) return true;
    return false;
  }

  // Инициализация
  function initGame() {
    let attempts = 0;
    const MAX_ATTEMPTS = 10;

    while (attempts < MAX_ATTEMPTS) {
      initMap();
      generateRooms();
      generateFullPassages();

      const empty = getEmptyTiles();
      if (empty.length === 0) {
        attempts++;
        continue;
      }

      const heroPos = empty[Math.floor(Math.random() * empty.length)];
      gameState.hero.x = heroPos.x;
      gameState.hero.y = heroPos.y;
      gameState.hero.health = gameState.hero.maxHealth; // восстанавливаем здоровье при новом уровне

      gameState.enemies = [];
      placeItems(
        Math.min(15, 5 + gameState.gameLevel),
        gameState.enemies,
        'enemy'
      );

      // Устанавливаем уровни врагов в зависимости от уровня игры
      gameState.enemies.forEach((e) => {
        e.level = Math.max(
          1,
          Math.floor(
            gameState.gameLevel * 0.5 +
              Math.random() * gameState.gameLevel * 0.5
          )
        );
        e.health = 20 + e.level * 5;
      });

      gameState.swords = [];
      gameState.potions = [];
      placeItems(
        Math.max(1, Math.floor(3 - gameState.gameLevel * 0.1)),
        gameState.swords,
        'sword'
      );
      placeItems(
        Math.max(3, Math.floor(8 - gameState.gameLevel * 0.2)),
        gameState.potions,
        'potion'
      );

      gameState.portals = []; // очищаем порталы

      // Проверяем достижимость всех предметов
      if (validateMap()) {
        render();
        showTurnIndicator();
        return;
      }

      attempts++;
    }

    // Если не удалось создать достижимую карту, создаем простую
    initMap();
    // Создаем сетку проходов
    for (let y = 0; y < HEIGHT; y += 2) {
      for (let x = 0; x < WIDTH; x++) {
        gameState.map[y][x] = 0;
      }
    }
    for (let x = 0; x < WIDTH; x += 2) {
      for (let y = 0; y < HEIGHT; y++) {
        gameState.map[y][x] = 0;
      }
    }

    const empty = getEmptyTiles();
    const heroPos = empty[Math.floor(Math.random() * empty.length)];
    gameState.hero.x = heroPos.x;
    gameState.hero.y = heroPos.y;

    gameState.enemies = [];
    placeItems(10, gameState.enemies, 'enemy');
    gameState.enemies.forEach((e) => {
      e.level = Math.max(1, Math.floor(gameState.gameLevel * 0.3));
      e.health = 20 + e.level * 5;
    });

    gameState.swords = [];
    gameState.potions = [];
    placeItems(2, gameState.swords, 'sword');
    placeItems(10, gameState.potions, 'potion');

    gameState.portals = [];

    render();
    showTurnIndicator();
  }

  // BFS для проверки достижимости
  function isReachable(start, targets) {
    const visited = new Set();
    const queue = [start];
    visited.add(`${start.x},${start.y}`);

    while (queue.length > 0) {
      const current = queue.shift();

      if (targets.some((t) => t.x === current.x && t.y === current.y)) {
        return true;
      }

      for (let dir of DIRECTIONS) {
        const newX = current.x + dir.x;
        const newY = current.y + dir.y;
        const key = `${newX},${newY}`;

        if (
          newX >= 0 &&
          newX < WIDTH &&
          newY >= 0 &&
          newY < HEIGHT &&
          gameState.map[newY][newX] === 0 &&
          !visited.has(key)
        ) {
          visited.add(key);
          queue.push({ x: newX, y: newY });
        }
      }
    }

    return false;
  }

  function validateMap() {
    const allItems = [
      ...gameState.enemies,
      ...gameState.swords,
      ...gameState.potions,
    ];
    if (allItems.length === 0) return false;
    return isReachable({ x: gameState.hero.x, y: gameState.hero.y }, allItems);
  }

  // Клавиши
  $(document).on('keydown', function (e) {
    // В пошаговом режиме используем только джойстик
    if (gameState.turnBased) {
      switch (e.key.toLowerCase()) {
        case 'arrowup':
        case 'w':
          moveHero(0, -1);
          e.preventDefault();
          break;
        case 'arrowdown':
        case 's':
          moveHero(0, 1);
          e.preventDefault();
          break;
        case 'arrowleft':
        case 'a':
          moveHero(-1, 0);
          e.preventDefault();
          break;
        case 'arrowright':
        case 'd':
          moveHero(1, 0);
          e.preventDefault();
          break;
        case ' ':
          handleAction();
          e.preventDefault();
          break;
        case 'e':
          endTurn();
          e.preventDefault();
          break;
      }
    } else {
      // В реал-тайме обычное управление
      switch (e.key.toLowerCase()) {
        case 'w':
        case 'arrowup':
          moveHero(0, -1);
          e.preventDefault();
          break;
        case 'a':
        case 'arrowleft':
          moveHero(-1, 0);
          e.preventDefault();
          break;
        case 's':
        case 'arrowdown':
          moveHero(0, 1);
          e.preventDefault();
          break;
        case 'd':
        case 'arrowright':
          moveHero(1, 0);
          e.preventDefault();
          break;
        case ' ':
          attackAdjacentEnemies();
          render();
          e.preventDefault();
          break;
      }
    }
  });

  // Создаем UI и запускаем игру
  createUI();
  initGame();
});

// Добавляем CSS стили
const styles = `
  .game-controls {
      margin-bottom: 10px;
      padding: 10px;
      background: #f0f0f0;
      border-radius: 5px;
      text-align: center;
  }
  
  .slider-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
  }
  
  #modeSlider {
      width: 200px;
      height: 20px;
  }
  
  .slider-labels {
      display: flex;
      justify-content: space-between;
      width: 200px;
      font-size: 14px;
      font-weight: bold;
      color: #333;
  }
  
  .turn-indicator {
      margin-top: 10px;
      padding: 5px 15px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      border-radius: 20px;
      font-weight: bold;
      display: inline-block;
      box-shadow: 0 2px 5px rgba(0,0,0,0.2);
      font-size: 12px;
  }
  
  .joystick-container {
      position: fixed;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      align-items: flex-end;
      gap: 20px;
      z-index: 1000;
      background: rgba(255, 255, 255, 0.9);
      padding: 15px;
      border-radius: 15px;
      box-shadow: 0 -2px 10px rgba(0,0,0,0.3);
  }
  
  .joystick-pad {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
  }
  
  .joystick-row {
      display: flex;
      gap: 8px;
  }
  
  .joystick-btn {
      width: 50px;
      height: 50px;
      border: 2px solid #333;
      background: #fff;
      border-radius: 10px;
      font-size: 20px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      user-select: none;
      transition: all 0.1s;
  }
  
  .joystick-btn:active {
      background: #e0e0e0;
      transform: scale(0.95);
  }
  
  .joystick-actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
  }
  
  .action-btn, .end-turn-btn {
      width: 100px;
      height: 40px;
      border: 2px solid #333;
      border-radius: 8px;
      font-size: 12px;
      font-weight: bold;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      user-select: none;
      transition: all 0.1s;
  }
  
  .action-btn {
      background: linear-gradient(135deg, #ff6b6b, #ee5a52);
      color: white;
  }
  
  .end-turn-btn {
      background: linear-gradient(135deg, #4ecdc4, #44a08d);
      color: white;
  }
  
  .joystick-btn:active, .action-btn:active, .end-turn-btn:active {
      transform: scale(0.95);
  }
  
  /* Стили для портала */
  .portal {
      background: linear-gradient(135deg, #00c9ff, #92fe9d) !important;
      border-radius: 50%;
      position: relative;
  }
  
  .portal::before {
      content: "🌀";
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      font-size: 20px;
  }
  
  /* Стили для уровня врага */
  .enemy-level {
      position: absolute;
      top: 2px;
      right: 2px;
      background: #ff0000;
      color: white;
      font-size: 10px;
      font-weight: bold;
      padding: 1px 3px;
      border-radius: 3px;
      z-index: 2;
  }
  
  @media (max-width: 768px) {
      .field {
          margin-bottom: 200px;
      }
      
      .joystick-btn {
          width: 45px;
          height: 45px;
          font-size: 18px;
      }
      
      .action-btn, .end-turn-btn {
          width: 90px;
          height: 35px;
          font-size: 11px;
      }
      
      #modeSlider {
          width: 150px;
      }
      
      .slider-labels {
          width: 150px;
          font-size: 12px;
      }
      
      .turn-indicator {
          font-size: 10px;
          padding: 3px 10px;
      }
  }
  
  @media (max-width: 480px) {
      .field {
          margin-bottom: 220px;
      }
      
      .joystick-container {
          flex-direction: column;
          align-items: center;
          gap: 10px;
      }
      
      .joystick-actions {
          flex-direction: row;
      }
      
      .action-btn, .end-turn-btn {
          width: 80px;
          height: 35px;
          font-size: 10px;
      }
  }
`;

// Добавляем стили в документ
$('<style>').text(styles).appendTo('head');
