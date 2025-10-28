/* ===================== Constants & Helpers ===================== */
const BOARD_COLS = 40;
const BOARD_ROWS = 40;
const HEX_SIZE = 18; // radius in px
const MAX_ROUNDS = 8;
const SQRT3 = Math.sqrt(3);

const PLAYER_COLORS = {
  P1: '#38bdf8',
  P2: '#f472b6'
};

const DIRECTIONS = [
  { q: 0, r: -1 },   // 0: North
  { q: +1, r: -1 },  // 1: North-East
  { q: +1, r: 0 },   // 2: South-East
  { q: 0, r: +1 },   // 3: South
  { q: -1, r: +1 },  // 4: South-West
  { q: -1, r: 0 }    // 5: North-West
];

const FACING_NAMES = ['North', 'North-East', 'South-East', 'South', 'South-West', 'North-West'];

const SUPERPOWERS = {
  none: {
    id: 'none',
    title: 'None',
    description: 'No special ability. Play with standard rules.'
  },
  doubleStandard: {
    id: 'doubleStandard',
    title: 'Double Standard',
    description: 'Once per turn, you can re-activate a Standard unit to take another turn.'
  },
  vampireElite: {
    id: 'vampireElite',
    title: 'Vampire Elite',
    description: 'If an Elite causes damage, it gains a life point (can exceed starting life).'
  },
  drunkGeneral: {
    id: 'drunkGeneral',
    title: 'Drunk General',
    description: 'On hold/rotate, the General can choose any direction without rotation limits.'
  },
  upset: {
    id: 'upset',
    title: 'Upset',
    description: 'A one-use ability per game - force the opponent to skip their turn.'
  },
  artillery: {
    id: 'artillery',
    title: 'Artillery',
    description: 'General has range 2-4 hexes in front arc but cannot attack adjacent. Cannot charge.'
  },
  ghostElites: {
    id: 'ghostElites',
    title: 'Ghost Elites',
    description: 'Your Elites can move and charge through allies, but cannot stop on their hex.'
  },
  firstStrike: {
    id: 'firstStrike',
    title: 'First Strike',
    description: 'Once per turn, one Standard unit will attack first if attacked by an enemy in its front arc and in contact.'
  }
};

let BOARD_OFFSET_X = 0;
let BOARD_OFFSET_Y = 0;

const UNIT_TYPES = {
  General: {
    label: 'General',
    move: 5,
    facingChanges: 1,
    attack: 6,
    defense: 8,
    life: 3
  },
  Elite: {
    label: 'Elite',
    move: 6,
    facingChanges: 2,
    attack: 8,
    defense: 4,
    life: 2
  },
  Standard: {
    label: 'Standard',
    move: 8,
    facingChanges: 3,
    attack: 5,
    defense: 5,
    life: 1
  }
};

function uniqueId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `log-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function buildRoster(player) {
  const prefix = player === 'P1' ? 'A' : 'B';
  return [
    { id: `${player}-GEN`, type: 'General', label: `${prefix} General` },
    { id: `${player}-EL1`, type: 'Elite', label: `${prefix} Elite 1` },
    { id: `${player}-EL2`, type: 'Elite', label: `${prefix} Elite 2` },
    { id: `${player}-STD1`, type: 'Standard', label: `${prefix} Standard 1` },
    { id: `${player}-STD2`, type: 'Standard', label: `${prefix} Standard 2` },
    { id: `${player}-STD3`, type: 'Standard', label: `${prefix} Standard 3` },
    { id: `${player}-STD4`, type: 'Standard', label: `${prefix} Standard 4` }
  ];
}

function makeKey(col, row) {
  return `${col},${row}`;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function modulo(a, n) {
  return ((a % n) + n) % n;
}

function rotationSteps(from, to) {
  const diff = Math.abs(from - to);
  return Math.min(diff, 6 - diff);
}

function axialToPixelRaw(q, r) {
  const x = HEX_SIZE * 1.5 * q;
  const y = HEX_SIZE * SQRT3 * (r + q / 2);
  return { x, y };
}

function axialToPixel(q, r) {
  return axialToPixelRaw(q, r);
}

function directionAngleDegrees(index) {
  const dir = DIRECTIONS[index];
  if (!dir) return 0;
  const origin = axialToPixelRaw(0, 0);
  const neighbor = axialToPixelRaw(dir.q, dir.r);
  const dx = neighbor.x - origin.x;
  const dy = neighbor.y - origin.y;
  return Math.atan2(dy, dx) * (180 / Math.PI);
}

// Flat-top, odd-q vertical layout (column offset):
// q = col; r = row - floor(col/2)
function offsetToAxial(col, row) {
  const q = col;
  const r = row - Math.floor(col / 2);
  return { q, r };
}

function axialToOffset(q, r) {
  const col = q;
  const row = r + Math.floor(q / 2);
  return { col, row };
}

function axialRound(q, r) {
  let x = q;
  let z = r;
  let y = -x - z;

  let rx = Math.round(x);
  let ry = Math.round(y);
  let rz = Math.round(z);

  const xDiff = Math.abs(rx - x);
  const yDiff = Math.abs(ry - y);
  const zDiff = Math.abs(rz - z);

  if (xDiff > yDiff && xDiff > zDiff) {
    rx = -ry - rz;
  } else if (yDiff > zDiff) {
    ry = -rx - rz;
  } else {
    rz = -rx - ry;
  }

  return { q: rx, r: rz };
}

// No board padding/offset needed with direct odd-q pixel mapping.

function offsetToPixel(col, row) {
  const hexWidth = HEX_SIZE * 2;
  const hexHeight = SQRT3 * HEX_SIZE;
  const horiz = hexWidth * 0.75; // 3/4 width between columns
  const x = col * horiz + hexWidth / 2;
  const y = row * hexHeight + hexHeight / 2 + (col % 2) * (hexHeight / 2);
  return { x, y };
}

function neighborsOf(col, row) {
  const { q, r } = offsetToAxial(col, row);
  return DIRECTIONS.map(({ q: dq, r: dr }) => axialToOffset(q + dq, r + dr));
}

function directionIndex(fromCol, fromRow, toCol, toRow) {
  const fromAxial = offsetToAxial(fromCol, fromRow);
  const toAxial = offsetToAxial(toCol, toRow);
  const dq = toAxial.q - fromAxial.q;
  const dr = toAxial.r - fromAxial.r;
  for (let i = 0; i < DIRECTIONS.length; i += 1) {
    if (DIRECTIONS[i].q === dq && DIRECTIONS[i].r === dr) {
      return i;
    }
  }
  return null;
}

function pixelToOffset(x, y) {
  // Convert pixel -> axial via flat-top formulas around the origin at (col=0,row=0)
  const origin = offsetToPixel(0, 0);
  const px = x - origin.x;
  const py = y - origin.y;
  const qf = (2 / 3) * (px / HEX_SIZE);
  const rf = ((-1 / 3) * (px / HEX_SIZE)) + ((SQRT3 / 3) * (py / HEX_SIZE));
  const rounded = axialRound(qf, rf);
  const { col, row } = axialToOffset(rounded.q, rounded.r);
  if (col < 0 || col >= BOARD_COLS || row < 0 || row >= BOARD_ROWS) return null;
  return { col, row };
}

/* ========================= Game Logic ========================= */
class Unit {
  constructor(definition, owner, col, row, facing) {
    this.id = definition.id;
    this.type = definition.type;
    this.owner = owner;
    this.stats = UNIT_TYPES[definition.type];
    this.label = definition.label;
    this.col = col;
    this.row = row;
    this.facing = facing;
    this.currentLife = this.stats.life;
    this.alive = true;
    this.activatedRound = false;
    this.performedAction = null;
  }

  resetForRound() {
    this.activatedRound = false;
    this.performedAction = null;
  }
}

class GameState {
  constructor() {
    this.phase = 'powerSelect'; // powerSelect -> setup -> p1Bonus -> main -> ended
    this.currentPlayer = 'P1';
    this.round = 0;
    this.boardRevision = 0;
    this.units = [];
    this.reserve = {
      P1: buildRoster('P1'),
      P2: buildRoster('P2')
    };
    this.occupancy = new Map();
    this.scores = { P1: 0, P2: 0 };
    this.log = [];
    this.selectedUnitId = null;
    this.pendingAction = null;
    this.powers = { P1: null, P2: null };
    this.powerUsed = { P1: {}, P2: {} };
  }

  reset() {
    this.phase = 'powerSelect';
    this.currentPlayer = 'P1';
    this.round = 0;
    this.boardRevision = 0;
    this.units = [];
    this.reserve = {
      P1: buildRoster('P1'),
      P2: buildRoster('P2')
    };
    this.occupancy.clear();
    this.scores = { P1: 0, P2: 0 };
    this.log = [];
    this.selectedUnitId = null;
    this.pendingAction = null;
    this.powers = { P1: null, P2: null };
    this.powerUsed = { P1: {}, P2: {} };
    this.logEvent('Select superpowers to begin.');
  }

  bumpBoardRevision() {
    this.boardRevision += 1;
  }

  selectPower(player, powerId) {
    if (this.phase !== 'powerSelect') throw new Error('Power selection is not available.');
    this.powers[player] = powerId;
    this.logEvent(`${player} selected ${SUPERPOWERS[powerId].title}.`);
    
    if (this.powers.P1 && this.powers.P2) {
      this.phase = 'setup';
      this.currentPlayer = 'P1';
      this.logEvent('Powers selected. P1 deploys first.');
    }
  }

  hasPower(player, powerId) {
    return this.powers[player] === powerId;
  }

  canUsePower(player, powerId) {
    if (!this.hasPower(player, powerId)) return false;
    const power = SUPERPOWERS[powerId];
    if (!power) return false;
    
    // Check if it's a one-use power that's been used
    if (powerId === 'upset') {
      return !this.powerUsed[player].upset;
    }
    if (powerId === 'doubleStandard') {
      return !this.powerUsed[player].doubleStandardThisTurn;
    }
    if (powerId === 'firstStrike') {
      return !this.powerUsed[player].firstStrikeThisTurn;
    }
    
    return true;
  }

  usePower(player, powerId) {
    if (powerId === 'upset') {
      this.powerUsed[player].upset = true;
    } else if (powerId === 'doubleStandard') {
      this.powerUsed[player].doubleStandardThisTurn = true;
    } else if (powerId === 'firstStrike') {
      this.powerUsed[player].firstStrikeThisTurn = true;
    }
  }

  resetTurnPowers(player) {
    this.powerUsed[player].doubleStandardThisTurn = false;
    this.powerUsed[player].firstStrikeThisTurn = false;
  }

  logEvent(text) {
    this.log.push({ id: uniqueId(), text, timestamp: Date.now() });
    if (this.log.length > 50) {
      this.log.shift();
    }
  }

  isWithinBoard(col, row) {
    return col >= 0 && col < BOARD_COLS && row >= 0 && row < BOARD_ROWS;
  }

  isOccupied(col, row) {
    return this.occupancy.has(makeKey(col, row));
  }

  reserveFor(player) {
    return this.reserve[player];
  }

  getUnitById(id) {
    return this.units.find((u) => u.id === id) || null;
  }

  unitsFor(player) {
    return this.units.filter((u) => u.owner === player && u.alive);
  }

  unactivatedUnits(player) {
    return this.unitsFor(player).filter((u) => !u.activatedRound);
  }

  placeUnit(reserveId, col, row, facing) {
    if (this.phase !== 'setup') throw new Error('Deployment complete.');
    if (this.currentPlayer === 'P2' && this.reserve.P2.length === 0) throw new Error('P2 has no units to place.');
    if (!this.isWithinBoard(col, row)) throw new Error('Out of bounds.');
    if (this.isOccupied(col, row)) throw new Error('Hex occupied.');
    const pool = this.reserve[this.currentPlayer];
    const index = pool.findIndex((item) => item.id === reserveId);
    if (index === -1) throw new Error('Select a unit to deploy.');
    const definition = pool.splice(index, 1)[0];
    const unit = new Unit(definition, this.currentPlayer, col, row, facing);
    this.units.push(unit);
    this.occupancy.set(makeKey(col, row), unit.id);
    this.bumpBoardRevision();
    this.logEvent(`${this.currentPlayer} deployed ${unit.label} at (${col}, ${row}) facing ${facing}.`);
    this.advanceSetupTurn(unit.owner);
    return unit;
  }

  advanceSetupTurn(lastPlayer) {
    const other = lastPlayer === 'P1' ? 'P2' : 'P1';
    const remainingCurrent = this.reserve[lastPlayer].length;
    const remainingOther = this.reserve[other].length;
    if (remainingOther > 0) {
      this.currentPlayer = other;
    } else if (remainingCurrent > 0) {
      this.currentPlayer = lastPlayer;
    }
    if (this.reserve.P1.length === 0 && this.reserve.P2.length === 0) {
      this.phase = 'p1Bonus';
      this.currentPlayer = 'P1';
      this.logEvent('Deployment finished. P1 may rotate one unit for the initiative bonus.');
    }
  }

  applyInitiativeBonus(unitId, facing) {
    if (this.phase !== 'p1Bonus') throw new Error('Bonus already used.');
    const unit = this.getUnitById(unitId);
    if (!unit || unit.owner !== 'P1') throw new Error('Select a P1 unit.');
    unit.facing = facing;
    this.phase = 'main';
    this.round = 1;
    this.currentPlayer = 'P1';
    this.units.forEach((u) => u.resetForRound());
    this.logEvent(`P1 rotated ${unit.label} to facing ${facing}. Battle begins.`);
  }

  startWithoutBonus() {
    if (this.phase === 'p1Bonus') {
      this.phase = 'main';
      this.round = 1;
      this.currentPlayer = 'P1';
      this.units.forEach((u) => u.resetForRound());
      this.logEvent('Battle begins without bonus rotation.');
    }
  }

  moveUnit(unit, path, facing) {
    const startKey = makeKey(unit.col, unit.row);
    this.occupancy.delete(startKey);
    const lastStep = path[path.length - 1];
    unit.col = lastStep.col;
    unit.row = lastStep.row;
    unit.facing = facing;
    unit.performedAction = 'move';
    this.occupancy.set(makeKey(unit.col, unit.row), unit.id);
    this.bumpBoardRevision();
  }

  processDamage(attacker, defender, damage) {
    defender.currentLife -= damage;
    this.scores[attacker.owner] += damage;
    this.logEvent(`${attacker.label} dealt ${damage} damage to ${defender.label}.`);
    
    // Vampire Elite: Elite gains life when dealing damage
    if (damage > 0 && attacker.type === 'Elite' && this.hasPower(attacker.owner, 'vampireElite')) {
      attacker.currentLife += 1;
      this.logEvent(`${attacker.label} gains 1 life from Vampire Elite (now ${attacker.currentLife}).`);
    }
    
    if (defender.currentLife <= 0) {
      defender.alive = false;
      this.occupancy.delete(makeKey(defender.col, defender.row));
      this.bumpBoardRevision();
      this.logEvent(`${defender.label} was defeated.`);
    }
  }

  finishActivation(unit) {
    unit.activatedRound = true;
    const opponent = unit.owner === 'P1' ? 'P2' : 'P1';
    const opponentReady = this.unactivatedUnits(opponent).length > 0;
    const selfReady = this.unactivatedUnits(unit.owner).length > 0;
    if (opponentReady) {
      this.currentPlayer = opponent;
      this.resetTurnPowers(opponent);
    } else if (selfReady) {
      this.currentPlayer = unit.owner;
    } else {
      this.currentPlayer = null;
      this.advanceRound();
    }
  }

  advanceRound() {
    if (this.phase !== 'main') return;
    if (this.round >= MAX_ROUNDS) {
      this.finishGame('Reached round limit.');
      return;
    }
    this.round += 1;
    this.units.forEach((u) => {
      if (u.alive) u.resetForRound();
    });
    this.resetTurnPowers('P1');
    this.resetTurnPowers('P2');
    const p1Alive = this.unitsFor('P1').length > 0;
    const p2Alive = this.unitsFor('P2').length > 0;
    if (!p1Alive || !p2Alive) {
      this.finishGame('A side has no units remaining.');
      return;
    }
    this.currentPlayer = p1Alive ? 'P1' : 'P2';
    this.logEvent(`Round ${this.round} begins. ${this.currentPlayer} activates first.`);
  }

  finishGame(reason) {
    this.phase = 'ended';
    this.currentPlayer = null;
    if (!reason) reason = 'Game finished.';
    const winner = this.scores.P1 === this.scores.P2 ? 'Draw' : (this.scores.P1 > this.scores.P2 ? 'P1' : 'P2');
    this.logEvent(`${reason} Result: ${winner === 'Draw' ? 'Draw' : winner + ' wins'} (${this.scores.P1} - ${this.scores.P2}).`);
  }
}

/* ========================= Pathfinding ========================= */
class Pathfinder {
  static search(unit, options, gameState) {
    const { maxSteps, maxFacingChanges, restrictRotationsToStart = false } = options;
    const queue = [];
    const visited = new Map();
    const startState = {
      col: unit.col,
      row: unit.row,
      facing: unit.facing,
      steps: 0,
      rotations: 0,
      parent: null
    };
    const startKey = Pathfinder.stateKey(startState);
    queue.push(startState);
    visited.set(startKey, startState);

    const bestByCell = new Map();

    while (queue.length) {
      const current = queue.shift();
      const currentKey = Pathfinder.stateKey(current);

      if (current.steps > 0) {
        const cellFacingKey = `${makeKey(current.col, current.row)}|${current.facing}`;
        const existing = bestByCell.get(cellFacingKey);
        if (!existing || current.steps < existing.steps || (current.steps === existing.steps && current.rotations < existing.rotations)) {
          bestByCell.set(cellFacingKey, { ...current, stateKey: currentKey });
        }
      }

      if (current.steps < maxSteps) {
        const forward = Pathfinder.forwardPosition(current.col, current.row, current.facing);
        if (forward) {
          const canEnterResult = Pathfinder.canEnter(forward, gameState, unit);
          if (canEnterResult === true) {
            const forwardState = {
              col: forward.col,
              row: forward.row,
              facing: current.facing,
              steps: current.steps + 1,
              rotations: current.rotations,
              parent: currentKey
            };
            const fKey = Pathfinder.stateKey(forwardState);
            if (!visited.has(fKey)) {
              visited.set(fKey, forwardState);
              queue.push(forwardState);
            }
          } else if (canEnterResult === 'passThrough') {
            // Can pass through but not stop - only add if we can move further
            if (current.steps + 1 < maxSteps) {
              const forwardState = {
                col: forward.col,
                row: forward.row,
                facing: current.facing,
                steps: current.steps + 1,
                rotations: current.rotations,
                parent: currentKey
              };
              const fKey = Pathfinder.stateKey(forwardState);
              if (!visited.has(fKey)) {
                visited.set(fKey, forwardState);
                queue.push(forwardState);
              }
            }
          }
        }
      }

      const canRotateHere = current.rotations < maxFacingChanges && (!restrictRotationsToStart || current.steps === 0);
      if (canRotateHere) {
        const rightState = {
          col: current.col,
          row: current.row,
          facing: (current.facing + 1) % 6,
          steps: current.steps,
          rotations: current.rotations + 1,
          parent: currentKey
        };
        const leftState = {
          col: current.col,
          row: current.row,
          facing: (current.facing + 5) % 6,
          steps: current.steps,
          rotations: current.rotations + 1,
          parent: currentKey
        };
        [rightState, leftState].forEach((candidate) => {
          const candidateKey = Pathfinder.stateKey(candidate);
          const seen = visited.get(candidateKey);
          if (!seen || candidate.rotations < seen.rotations) {
            visited.set(candidateKey, candidate);
            queue.push(candidate);
          }
        });
      }
    }

    return Array.from(bestByCell.values()).map((entry) => ({
      col: entry.col,
      row: entry.row,
      facing: entry.facing,
      steps: entry.steps,
      rotationsUsed: entry.rotations,
      path: Pathfinder.reconstruct(entry.stateKey, visited)
    }));
  }

  static stateKey(state) {
    return `${state.col}|${state.row}|${state.facing}|${state.rotations}`;
  }

  static forwardPosition(col, row, facing) {
    const direction = DIRECTIONS[facing];
    const { q, r } = offsetToAxial(col, row);
    const destination = axialToOffset(q + direction.q, r + direction.r);
    if (destination.col < 0 || destination.col >= BOARD_COLS || destination.row < 0 || destination.row >= BOARD_ROWS) return null;
    return destination;
  }

  static canEnter(pos, gameState, unit = null) {
    const occupant = gameState.occupancy.get(makeKey(pos.col, pos.row));
    if (!occupant) return true;
    
    // Ghost Elites: Elites can pass through allies
    if (unit && unit.type === 'Elite' && gameState.hasPower(unit.owner, 'ghostElites')) {
      const occupantUnit = gameState.getUnitById(occupant);
      if (occupantUnit && occupantUnit.owner === unit.owner) {
        return 'passThrough'; // Special flag indicating can pass but not stop
      }
    }
    
    return false;
  }

  static reconstruct(stateKey, visited) {
    const path = [];
    let cursor = visited.get(stateKey);
    while (cursor && cursor.parent) {
      if (!path.length || path[0].col !== cursor.col || path[0].row !== cursor.row) {
        path.unshift({ col: cursor.col, row: cursor.row });
      }
      cursor = visited.get(cursor.parent);
    }
    if (!path.length) {
      const fallback = visited.get(stateKey);
      if (fallback) {
        path.push({ col: fallback.col, row: fallback.row });
      }
    }
    return path;
  }
}

/* ========================= Rendering ========================= */
class HexRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hexWidth = HEX_SIZE * 2;
    this.hexHeight = Math.sqrt(3) * HEX_SIZE;
    this.horiz = this.hexWidth * 0.75;
    this.cachedPolygons = new Map();
  }

  draw(gameState, overlay) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.drawGrid();
    if (overlay && overlay.highlights) {
      overlay.highlights.forEach((highlight) => this.drawHighlight(highlight));
    }
    if (overlay && overlay.path) {
      this.drawPath(overlay.path);
    }
    gameState.units.filter((u) => u.alive).forEach((unit) => this.drawUnit(unit, unit.id === gameState.selectedUnitId));
  }

  drawGrid() {
    const ctx = this.ctx;
    ctx.lineWidth = 0.5;
    ctx.strokeStyle = 'rgba(148,163,184,0.3)';
    for (let row = 0; row < BOARD_ROWS; row += 1) {
      for (let col = 0; col < BOARD_COLS; col += 1) {
        const key = makeKey(col, row);
        let polygon = this.cachedPolygons.get(key);
        if (!polygon) {
          polygon = this.computePolygon(col, row);
          this.cachedPolygons.set(key, polygon);
        }
        ctx.beginPath();
        polygon.forEach((point, index) => {
          if (index === 0) ctx.moveTo(point.x, point.y);
          else ctx.lineTo(point.x, point.y);
        });
        ctx.closePath();
        ctx.stroke();
      }
    }
  }

  computePolygon(col, row) {
    const center = offsetToPixel(col, row);
    const points = [];
    for (let i = 0; i < 6; i += 1) {
      const angle = Math.PI / 180 * (60 * i);
      points.push({
        x: center.x + HEX_SIZE * Math.cos(angle),
        y: center.y + HEX_SIZE * Math.sin(angle)
      });
    }
    return points;
  }

  drawHighlight(highlight) {
    const { col, row, color, facings, dotColor } = highlight;
    const polygon = this.cachedPolygons.get(makeKey(col, row)) || this.computePolygon(col, row);
    const ctx = this.ctx;
    ctx.beginPath();
    polygon.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (facings && facings.length) {
      this.drawFacingDots(col, row, facings, dotColor);
    }
  }

  drawFacingDots(col, row, facings, dotColor = '#fef9c3') {
    const ctx = this.ctx;
    ctx.fillStyle = dotColor;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    facings.forEach((dir) => {
      const point = this.sideCenter(col, row, dir);
      ctx.beginPath();
      ctx.arc(point.x, point.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }

  drawPath(path) {
    if (!path || path.length === 0) return;
    const ctx = this.ctx;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    path.forEach((step, index) => {
      const { x, y } = offsetToPixel(step.col, step.row);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  drawUnit(unit, isSelected) {
    const ctx = this.ctx;
    const center = offsetToPixel(unit.col, unit.row);
    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.fillStyle = PLAYER_COLORS[unit.owner];
    ctx.strokeStyle = isSelected ? '#fbbf24' : '#0f172a';
    ctx.lineWidth = isSelected ? 3 : 2;
    ctx.beginPath();
    if (unit.type === 'General') {
      ctx.rect(-12, -12, 24, 24);
    } else if (unit.type === 'Elite') {
      ctx.moveTo(0, -15);
      ctx.lineTo(14, 12);
      ctx.lineTo(-14, 12);
      ctx.closePath();
    } else {
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
    
    // Add grey overlay for activated units
    if (unit.activatedRound && gameState.phase === 'main') {
      ctx.fillStyle = 'rgba(100, 116, 139, 0.6)';
      ctx.beginPath();
      if (unit.type === 'General') {
        ctx.rect(-12, -12, 24, 24);
      } else if (unit.type === 'Elite') {
        ctx.moveTo(0, -15);
        ctx.lineTo(14, 12);
        ctx.lineTo(-14, 12);
        ctx.closePath();
      } else {
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    
    ctx.restore();

    this.drawFacingDot(unit);

    // Life text
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${unit.currentLife}/${unit.stats.life}`, center.x, center.y + 24);
  }

  drawFacingDot(unit) {
    const ctx = this.ctx;
    const { x, y } = this.sideCenter(unit.col, unit.row, unit.facing);
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#fde68a';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.fill();
    ctx.stroke();
  }

  sideCenter(col, row, facing) {
    const center = offsetToPixel(col, row);
    const { q, r } = offsetToAxial(col, row);
    const dirVec = DIRECTIONS[facing];
    const neighbor = axialToOffset(q + dirVec.q, r + dirVec.r);
    const neighborCenter = offsetToPixel(neighbor.col, neighbor.row);
    return {
      x: center.x + (neighborCenter.x - center.x) / 2,
      y: center.y + (neighborCenter.y - center.y) / 2
    };
  }
}

/* ========================= AI Logic ========================= */
class HexAI {
  static async makeMove(gameState) {
    if (aiThinking) return;
    aiThinking = true;
    
    // Add a small delay for visual feedback
    await new Promise(resolve => setTimeout(resolve, 600));
    
    if (gameState.phase === 'setup') {
      this.handleSetup(gameState);
    } else if (gameState.phase === 'main') {
      this.handleMainPhase(gameState);
    }
    
    aiThinking = false;
  }
  
  static handleSetup(gameState) {
    const reserve = gameState.reserveFor('P2');
    if (reserve.length === 0) return;
    
    // Pick a random unit to deploy
    const unit = reserve[Math.floor(Math.random() * reserve.length)];
    
    // Find a valid placement - prefer edges and corners
    const validSpots = [];
    for (let col = 0; col < BOARD_COLS; col++) {
      for (let row = 0; row < BOARD_ROWS; row++) {
        if (gameState.isWithinBoard(col, row) && !gameState.isOccupied(col, row)) {
          const score = this.evaluatePlacementPosition(col, row);
          validSpots.push({ col, row, score });
        }
      }
    }
    
    if (validSpots.length === 0) return;
    
    // Sort by score and pick from top candidates
    validSpots.sort((a, b) => b.score - a.score);
    const topCandidates = validSpots.slice(0, Math.min(15, validSpots.length));
    const spot = topCandidates[Math.floor(Math.random() * topCandidates.length)];
    
    // Choose a facing - prefer facing toward center or toward enemy units
    const facing = this.chooseFacing(spot.col, spot.row, gameState);
    
    try {
      gameState.placeUnit(unit.id, spot.col, spot.row, facing);
      renderAll();
    } catch (err) {
      console.error('AI placement error:', err);
    }
  }
  
  static evaluatePlacementPosition(col, row) {
    const centerCol = BOARD_COLS / 2;
    const centerRow = BOARD_ROWS / 2;
    const distToCenter = Math.abs(col - centerCol) + Math.abs(row - centerRow);
    
    // Prefer positions not too close to center but not at extreme edges
    let score = 0;
    if (distToCenter > 10 && distToCenter < 40) {
      score += 50;
    }
    
    // Small random factor for variety
    score += Math.random() * 20;
    
    return score;
  }
  
  static chooseFacing(col, row, gameState) {
    const centerCol = BOARD_COLS / 2;
    const centerRow = BOARD_ROWS / 2;
    
    // Find direction toward center
    const { q, r } = offsetToAxial(col, row);
    const centerAxial = offsetToAxial(Math.floor(centerCol), Math.floor(centerRow));
    
    const dq = centerAxial.q - q;
    const dr = centerAxial.r - r;
    
    // Find closest direction to center
    let bestDir = 0;
    let bestDot = -Infinity;
    
    for (let dir = 0; dir < 6; dir++) {
      const dirVec = DIRECTIONS[dir];
      const dot = dirVec.q * dq + dirVec.r * dr;
      if (dot > bestDot) {
        bestDot = dot;
        bestDir = dir;
      }
    }
    
    return bestDir;
  }
  
  static handleMainPhase(gameState) {
    const availableUnits = gameState.unactivatedUnits('P2');
    if (availableUnits.length === 0) return;
    
    // Evaluate all possible actions for all units
    const actions = [];
    
    for (const unit of availableUnits) {
      // Consider attack if possible
      const attackTargets = getFrontTargets(unit);
      if (attackTargets.length > 0) {
        for (const target of attackTargets) {
          const value = this.evaluateAttack(unit, target.unit, true);
          actions.push({
            type: 'attack',
            unit,
            target: target.unit,
            value
          });
        }
      }
      
      // Consider move + attack (charge)
      const chargeNodes = getMovementNodes(unit, 'charge');
      for (const node of chargeNodes) {
        const tempUnit = { ...unit, col: node.col, row: node.row, facing: node.facing };
        const chargeTargets = this.getFrontTargetsForPosition(tempUnit, gameState);
        if (chargeTargets.length > 0) {
          for (const target of chargeTargets) {
            const value = this.evaluateAttack(tempUnit, target, false) + 10; // Bonus for aggressive move
            actions.push({
              type: 'charge',
              unit,
              node,
              target,
              value
            });
          }
        }
      }
      
      // Consider defensive moves
      const moveNodes = getMovementNodes(unit, 'move');
      if (moveNodes.length > 0) {
        const sortedNodes = moveNodes.sort((a, b) => {
          const scoreA = this.evaluateMovePosition(a.col, a.row, unit, gameState);
          const scoreB = this.evaluateMovePosition(b.col, b.row, unit, gameState);
          return scoreB - scoreA;
        });
        
        if (sortedNodes.length > 0) {
          const bestMove = sortedNodes[0];
          actions.push({
            type: 'move',
            unit,
            node: bestMove,
            value: this.evaluateMovePosition(bestMove.col, bestMove.row, unit, gameState)
          });
        }
      }
      
      // Always have the option to hold
      actions.push({
        type: 'hold',
        unit,
        value: 5 // Base value for holding
      });
    }
    
    // Sort by value and pick the best action
    actions.sort((a, b) => b.value - a.value);
    
    if (actions.length === 0) return;
    
    const bestAction = actions[0];
    this.executeAction(bestAction, gameState);
  }
  
  static getFrontTargetsForPosition(unit, gameState) {
    const arcs = [unit.facing, (unit.facing + 1) % 6, (unit.facing + 5) % 6];
    const targets = [];
    
    arcs.forEach((dir) => {
      const next = Pathfinder.forwardPosition(unit.col, unit.row, dir);
      if (!next) return;
      const occupantId = gameState.occupancy.get(makeKey(next.col, next.row));
      if (!occupantId) return;
      const occupant = gameState.getUnitById(occupantId);
      if (occupant && occupant.owner !== unit.owner && occupant.alive) {
        targets.push(occupant);
      }
    });
    
    return targets;
  }
  
  static evaluateAttack(attacker, defender, stationary) {
    const AV = attacker.stats.attack - defender.stats.defense;
    let bonus = stationary ? 2 : 0;
    const baseChance = 65 + AV * 5 + bonus;
    
    // Higher value for killing blows
    const killBonus = (defender.currentLife === 1) ? 30 : 0;
    
    // Value target by their stats
    const targetValue = defender.stats.attack + defender.stats.life * 10;
    
    return baseChance + killBonus + targetValue;
  }
  
  static evaluateMovePosition(col, row, unit, gameState) {
    let score = 0;
    
    // Check proximity to enemies
    const neighbors = neighborsOf(col, row);
    for (const neighbor of neighbors) {
      const occupantId = gameState.occupancy.get(makeKey(neighbor.col, neighbor.row));
      if (occupantId) {
        const occupant = gameState.getUnitById(occupantId);
        if (occupant && occupant.owner !== unit.owner && occupant.alive) {
          score += 5; // Slight bonus for being near enemies
        }
      }
    }
    
    // Check proximity to allies
    for (const neighbor of neighbors) {
      const occupantId = gameState.occupancy.get(makeKey(neighbor.col, neighbor.row));
      if (occupantId) {
        const occupant = gameState.getUnitById(occupantId);
        if (occupant && occupant.owner === unit.owner && occupant.alive) {
          score += 3; // Bonus for staying near allies
        }
      }
    }
    
    return score;
  }
  
  static executeAction(action, gameState) {
    gameState.selectedUnitId = action.unit.id;
    setSelectedUnit(action.unit);
    
    setTimeout(() => {
      if (action.type === 'attack') {
        resolveAttack(action.unit, action.target, { stationaryBonus: true });
        gameState.finishActivation(action.unit);
        setSelectedUnit(null);
        renderAll();
      } else if (action.type === 'charge') {
        const facing = action.node.availableFacings[0] || action.node.facing;
        gameState.moveUnit(action.unit, action.node.path, facing);
        gameState.logEvent(`${action.unit.label} moved ${action.node.steps} hexes.`);
        warmMovementCache(action.unit);
        
        setTimeout(() => {
          resolveAttack(action.unit, action.target, { stationaryBonus: false });
          gameState.finishActivation(action.unit);
          setSelectedUnit(null);
          renderAll();
        }, 400);
      } else if (action.type === 'move') {
        const facing = action.node.availableFacings[0] || action.node.facing;
        gameState.moveUnit(action.unit, action.node.path, facing);
        gameState.logEvent(`${action.unit.label} moved ${action.node.steps} hexes.`);
        warmMovementCache(action.unit);
        gameState.finishActivation(action.unit);
        setSelectedUnit(null);
        renderAll();
      } else if (action.type === 'hold') {
        gameState.logEvent(`${action.unit.label} holds position.`);
        gameState.finishActivation(action.unit);
        setSelectedUnit(null);
        renderAll();
      }
    }, 300);
  }
}

/* ========================= UI Wiring ========================= */
const elements = {
  phaseLabel: document.getElementById('phaseLabel'),
  activePlayerLabel: document.getElementById('activePlayerLabel'),
  roundLabel: document.getElementById('roundLabel'),
  reserveList: document.getElementById('reserveUnits'),
  facingValue: document.getElementById('facingValue'),
  facingArrow: document.getElementById('facingArrow'),
  facingDirLabel: document.getElementById('facingDirLabel'),
  selectedUnitInfo: document.getElementById('selectedUnitInfo'),
  actionButtons: document.querySelectorAll('.action-buttons button'),
  endActivation: document.getElementById('endActivationBtn'),
  logList: document.getElementById('logList'),
  scoreP1: document.getElementById('scoreP1'),
  scoreP2: document.getElementById('scoreP2'),
  canvas: document.getElementById('boardCanvas'),
  resetBtn: document.getElementById('resetGameBtn'),
  aiToggle: document.getElementById('aiToggle'),
  prevUnitBtn: document.getElementById('prevUnitBtn'),
  nextUnitBtn: document.getElementById('nextUnitBtn'),
  powerModal: document.getElementById('powerSelectModal'),
  p1PowerCards: document.getElementById('p1PowerCards'),
  p2PowerCards: document.getElementById('p2PowerCards'),
  confirmPowersBtn: document.getElementById('confirmPowersBtn'),
  specialPowersPanel: document.getElementById('specialPowersPanel'),
  doubleStandardBtn: document.getElementById('doubleStandardBtn'),
  upsetBtn: document.getElementById('upsetBtn'),
  powersDisplay: document.getElementById('powersDisplay'),
  p1PowerLabel: document.getElementById('p1PowerLabel'),
  p2PowerLabel: document.getElementById('p2PowerLabel')
};

let currentFacingValue = 0;

const gameState = new GameState();
const renderer = new HexRenderer(elements.canvas);
const movementCache = new Map();
const interaction = {
  selectedAction: null,
  selectedReserve: null,
  moveTargets: new Map(),
  highlightCells: [],
  pathPreview: null,
  attackTargets: new Map(),
  selectedPowers: { P1: null, P2: null }
};

let aiEnabled = false;
let aiThinking = false;

gameState.reset();
movementCache.clear();
renderAll();
initPowerSelection();

/* ------ Power Selection ------ */
function initPowerSelection() {
  const powers = Object.values(SUPERPOWERS);
  
  // Create cards for P1
  elements.p1PowerCards.innerHTML = '';
  powers.forEach(power => {
    const card = createPowerCard(power, 'P1');
    elements.p1PowerCards.appendChild(card);
  });
  
  // Create cards for P2
  elements.p2PowerCards.innerHTML = '';
  powers.forEach(power => {
    const card = createPowerCard(power, 'P2');
    elements.p2PowerCards.appendChild(card);
  });
  
  elements.confirmPowersBtn.addEventListener('click', confirmPowers);
  
  if (gameState.phase === 'powerSelect') {
    elements.powerModal.classList.add('active');
  }
}

function createPowerCard(power, player) {
  const card = document.createElement('div');
  card.className = 'power-card';
  card.dataset.powerId = power.id;
  card.dataset.player = player;
  
  card.innerHTML = `
    <div class="power-card-title">${power.title}</div>
    <div class="power-card-description">${power.description}</div>
  `;
  
  card.addEventListener('click', () => selectPower(player, power.id, card));
  
  return card;
}

function selectPower(player, powerId, card) {
  // Deselect previous selection for this player
  const playerCards = player === 'P1' ? elements.p1PowerCards : elements.p2PowerCards;
  playerCards.querySelectorAll('.power-card').forEach(c => c.classList.remove('selected'));
  
  // Select this card
  card.classList.add('selected');
  interaction.selectedPowers[player] = powerId;
  
  // Enable confirm button if both players selected
  if (interaction.selectedPowers.P1 && interaction.selectedPowers.P2) {
    elements.confirmPowersBtn.disabled = false;
  }
}

function confirmPowers() {
  if (!interaction.selectedPowers.P1 || !interaction.selectedPowers.P2) return;
  
  gameState.selectPower('P1', interaction.selectedPowers.P1);
  gameState.selectPower('P2', interaction.selectedPowers.P2);
  
  elements.powerModal.classList.remove('active');
  renderAll();
}

/* ------ UI helpers ------ */
function updateFacingLabel() {
  const dir = currentFacingValue;
  const name = FACING_NAMES[dir] || 'North';
  elements.facingValue.textContent = `Dir ${dir} – ${name}`;
  if (elements.facingDirLabel) {
    elements.facingDirLabel.textContent = name;
  }
  if (elements.facingArrow) {
    const angle = directionAngleDegrees(dir);
    elements.facingArrow.style.transform = `translate(-50%, -50%) rotate(${angle}deg)`;
  }
}

updateFacingLabel();

// Add facing button controls
const facingLeftBtn = document.getElementById('facingLeft');
const facingRightBtn = document.getElementById('facingRight');

if (facingLeftBtn) {
  facingLeftBtn.addEventListener('click', () => {
    currentFacingValue = (currentFacingValue + 5) % 6; // Rotate left
    updateFacingLabel();
  });
}

if (facingRightBtn) {
  facingRightBtn.addEventListener('click', () => {
    currentFacingValue = (currentFacingValue + 1) % 6; // Rotate right
    updateFacingLabel();
  });
}

// Add keyboard shortcuts for facing control
document.addEventListener('keydown', (e) => {
  // Only handle keys when not in an input field
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
    e.preventDefault();
    currentFacingValue = (currentFacingValue + 5) % 6; // Rotate left
    updateFacingLabel();
  } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
    e.preventDefault();
    currentFacingValue = (currentFacingValue + 1) % 6; // Rotate right
    updateFacingLabel();
  } else if (e.key === 'q' || e.key === 'Q') {
    e.preventDefault();
    cycleToPreviousUnit();
  } else if (e.key === 'e' || e.key === 'E') {
    e.preventDefault();
    cycleToNextUnit();
  }
});

function refreshSidebar() {
  elements.phaseLabel.textContent = gameState.phase;
  elements.activePlayerLabel.textContent = gameState.currentPlayer ?? '—';
  elements.roundLabel.textContent = gameState.round || '–';
  elements.scoreP1.textContent = gameState.scores.P1;
  elements.scoreP2.textContent = gameState.scores.P2;
  
  // Show powers
  if (gameState.powers.P1 && gameState.powers.P2) {
    elements.powersDisplay.style.display = 'block';
    elements.p1PowerLabel.textContent = SUPERPOWERS[gameState.powers.P1]?.title || '—';
    elements.p2PowerLabel.textContent = SUPERPOWERS[gameState.powers.P2]?.title || '—';
  } else {
    elements.powersDisplay.style.display = 'none';
  }
  
  // Show AI thinking indicator
  const aiThinkingEl = document.getElementById('aiThinking');
  if (aiThinkingEl) {
    aiThinkingEl.style.display = (aiEnabled && aiThinking && gameState.currentPlayer === 'P2') ? 'inline' : 'none';
  }

  const reserve = gameState.phase === 'setup' ? gameState.reserveFor(gameState.currentPlayer) : [];
  elements.reserveList.innerHTML = '';
  if (reserve.length) {
    reserve.forEach((unit) => {
      const btn = document.createElement('button');
      btn.textContent = unit.label;
      btn.dataset.unitId = unit.id;
      btn.addEventListener('click', () => {
        elements.reserveList.querySelectorAll('button').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        interaction.selectedReserve = unit.id;
      });
      elements.reserveList.appendChild(btn);
    });
  } else if (gameState.phase === 'setup') {
    const span = document.createElement('span');
    span.textContent = 'No units remaining for this player.';
    span.style.fontSize = '0.85rem';
    elements.reserveList.appendChild(span);
  } else {
    elements.reserveList.innerHTML = '<small>Setup complete.</small>';
  }

  elements.actionButtons.forEach((btn) => {
    btn.disabled = !canUseAction(btn.dataset.action);
  });

  elements.endActivation.disabled = !canEndActivation();
  
  // Update unit navigation buttons
  updateUnitNavigationButtons();
  
  // Update special powers panel
  updateSpecialPowersPanel();
  
  renderLog();
}

function updateSpecialPowersPanel() {
  if (gameState.phase !== 'main') {
    elements.specialPowersPanel.style.display = 'none';
    return;
  }
  
  const player = gameState.currentPlayer;
  let showPanel = false;
  
  // Double Standard power
  if (elements.doubleStandardBtn) {
    if (gameState.hasPower(player, 'doubleStandard') && gameState.canUsePower(player, 'doubleStandard')) {
      elements.doubleStandardBtn.style.display = 'block';
      elements.doubleStandardBtn.disabled = false;
      showPanel = true;
    } else {
      elements.doubleStandardBtn.style.display = 'none';
    }
  }
  
  // Upset power
  if (elements.upsetBtn) {
    if (gameState.hasPower(player, 'upset') && gameState.canUsePower(player, 'upset')) {
      elements.upsetBtn.style.display = 'block';
      elements.upsetBtn.disabled = false;
      showPanel = true;
    } else if (gameState.hasPower(player, 'upset')) {
      elements.upsetBtn.style.display = 'block';
      elements.upsetBtn.disabled = true;
      showPanel = true;
    } else {
      elements.upsetBtn.style.display = 'none';
    }
  }
  
  elements.specialPowersPanel.style.display = showPanel ? 'block' : 'none';
}

function updateUnitNavigationButtons() {
  if (!elements.prevUnitBtn || !elements.nextUnitBtn) return;
  
  const currentUnit = getSelectedUnit();
  if (!currentUnit || gameState.phase !== 'main') {
    elements.prevUnitBtn.disabled = true;
    elements.nextUnitBtn.disabled = true;
    return;
  }
  
  const myUnits = gameState.unitsFor(currentUnit.owner).filter(u => u.alive);
  elements.prevUnitBtn.disabled = myUnits.length <= 1;
  elements.nextUnitBtn.disabled = myUnits.length <= 1;
}

function cycleToPreviousUnit() {
  cycleUnit(-1);
}

function cycleToNextUnit() {
  cycleUnit(1);
}

function cycleUnit(direction) {
  const currentUnit = getSelectedUnit();
  if (!currentUnit || gameState.phase !== 'main') return;
  
  const myUnits = gameState.unitsFor(currentUnit.owner).filter(u => u.alive);
  if (myUnits.length <= 1) return;
  
  const currentIndex = myUnits.findIndex(u => u.id === currentUnit.id);
  if (currentIndex === -1) return;
  
  const nextIndex = (currentIndex + direction + myUnits.length) % myUnits.length;
  const nextUnit = myUnits[nextIndex];
  
  setSelectedUnit(nextUnit);
}

if (elements.prevUnitBtn) {
  elements.prevUnitBtn.addEventListener('click', cycleToPreviousUnit);
}

if (elements.nextUnitBtn) {
  elements.nextUnitBtn.addEventListener('click', cycleToNextUnit);
}

function renderLog() {
  elements.logList.innerHTML = '';
  gameState.log.slice(-12).forEach((entry) => {
    const li = document.createElement('li');
    li.textContent = entry.text;
    elements.logList.appendChild(li);
  });
}

function canUseAction(action) {
  const unit = getSelectedUnit();
  if (!unit || gameState.phase !== 'main' || gameState.currentPlayer !== unit.owner || unit.activatedRound) {
    return false;
  }
  if (action === 'attack') {
    return hasAttackTargets(unit);
  }
  // Artillery Generals cannot charge
  if (action === 'charge' && unit.type === 'General' && gameState.hasPower(unit.owner, 'artillery')) {
    return false;
  }
  return true;
}

function canEndActivation() {
  const unit = getSelectedUnit();
  return Boolean(unit && gameState.phase === 'main' && gameState.currentPlayer === unit.owner && !unit.activatedRound);
}

function getSelectedUnit() {
  if (!gameState.selectedUnitId) return null;
  return gameState.getUnitById(gameState.selectedUnitId);
}

function setSelectedUnit(unit) {
  gameState.selectedUnitId = unit ? unit.id : null;
  if (unit) {
    elements.selectedUnitInfo.innerHTML = `
      <div><strong>${unit.label}</strong> (${unit.owner})</div>
      <div>Type: ${unit.type}</div>
      <div>Life: ${unit.currentLife}/${unit.stats.life}</div>
      <div>Facing: ${unit.facing}</div>
      <div>Stats: M${unit.stats.move} | FC${unit.stats.facingChanges} | ATK${unit.stats.attack} | DEF${unit.stats.defense}</div>
    `;
  } else {
    elements.selectedUnitInfo.textContent = 'No unit selected.';
  }
  cancelAction();
  renderAll();
  if (unit && gameState.phase === 'main' && unit.owner === gameState.currentPlayer && !unit.activatedRound) {
    warmMovementCache(unit);
  }
}

function hasAttackTargets(unit) {
  const targets = getFrontTargets(unit);
  return targets.length > 0;
}

function getFrontTargets(unit) {
  // Artillery power: General attacks at range 2-4 in front arc
  if (unit.type === 'General' && gameState.hasPower(unit.owner, 'artillery')) {
    return getArtilleryTargets(unit);
  }
  
  const arcs = [unit.facing, (unit.facing + 1) % 6, (unit.facing + 5) % 6];
  const targets = [];
  arcs.forEach((dir) => {
    const next = Pathfinder.forwardPosition(unit.col, unit.row, dir);
    if (!next) return;
    const occupantId = gameState.occupancy.get(makeKey(next.col, next.row));
    if (!occupantId) return;
    const occupant = gameState.getUnitById(occupantId);
    if (occupant && occupant.owner !== unit.owner && occupant.alive) {
      targets.push({ unit: occupant, dir });
    }
  });
  return targets;
}

function getArtilleryTargets(unit) {
  const arcs = [unit.facing, (unit.facing + 1) % 6, (unit.facing + 5) % 6];
  const targets = [];
  
  arcs.forEach((dir) => {
    // Check range 2-4 in each arc direction
    let currentCol = unit.col;
    let currentRow = unit.row;
    
    for (let range = 1; range <= 4; range++) {
      const next = Pathfinder.forwardPosition(currentCol, currentRow, dir);
      if (!next) break;
      currentCol = next.col;
      currentRow = next.row;
      
      // Artillery can only attack at range 2-4
      if (range >= 2) {
        const occupantId = gameState.occupancy.get(makeKey(currentCol, currentRow));
        if (occupantId) {
          const occupant = gameState.getUnitById(occupantId);
          if (occupant && occupant.owner !== unit.owner && occupant.alive) {
            targets.push({ unit: occupant, dir, range });
          }
        }
      }
    }
  });
  
  return targets;
}

function cancelAction() {
  interaction.selectedAction = null;
  interaction.moveTargets.clear?.();
  interaction.moveTargets = new Map();
  interaction.highlightCells = [];
  interaction.pathPreview = null;
  interaction.attackTargets.clear?.();
  interaction.attackTargets = new Map();
}

function movementSignature(unit) {
  return `${unit.col},${unit.row},${unit.facing}`;
}

function movementCacheKey(unit, action) {
  return `${unit.id}|${action}`;
}

function computeMovementNodes(unit, action) {
  const options = {
    maxSteps: action === 'move' ? unit.stats.move : unit.stats.move * 2,
    maxFacingChanges: action === 'move' ? unit.stats.facingChanges : 1,
    restrictRotationsToStart: action === 'charge'
  };
  const rotationBudget = options.maxFacingChanges;
  return Pathfinder.search(unit, options, gameState).map((node) => {
    const remainingRotations = rotationBudget - node.rotationsUsed;
    const availableFacings = [];
    for (let dir = 0; dir < 6; dir += 1) {
      if (rotationSteps(node.facing, dir) <= remainingRotations) {
        availableFacings.push(dir);
      }
    }
    return { ...node, availableFacings };
  });
}

function getMovementNodes(unit, action) {
  const key = movementCacheKey(unit, action);
  const signature = movementSignature(unit);
  const entry = movementCache.get(key);
  if (entry && entry.revision === gameState.boardRevision && entry.signature === signature) {
    return entry.nodes;
  }
  const nodes = computeMovementNodes(unit, action);
  movementCache.set(key, {
    revision: gameState.boardRevision,
    signature,
    nodes
  });
  return nodes;
}

function warmMovementCache(unit) {
  if (!unit || !unit.alive) return;
  ['move', 'charge'].forEach((action) => {
    const task = () => {
      const nodes = computeMovementNodes(unit, action);
      movementCache.set(movementCacheKey(unit, action), {
        revision: gameState.boardRevision,
        signature: movementSignature(unit),
        nodes
      });
    };
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(task);
    } else {
      setTimeout(task, 0);
    }
  });
}

function renderAll() {
  renderer.draw(gameState, {
    highlights: interaction.highlightCells,
    path: interaction.pathPreview
  });
  refreshSidebar();
  
  // Trigger AI if enabled and it's P2's turn
  if (aiEnabled && !aiThinking && gameState.currentPlayer === 'P2') {
    if (gameState.phase === 'setup' || gameState.phase === 'main') {
      setTimeout(() => {
        HexAI.makeMove(gameState);
      }, 500);
    }
  }
}

/* ------ Actions ------ */

elements.actionButtons.forEach((btn) => {
  btn.addEventListener('click', () => handleAction(btn.dataset.action));
});

elements.endActivation.addEventListener('click', () => {
  const unit = getSelectedUnit();
  if (!unit) return;
  gameState.logEvent(`${unit.label} ends activation.`);
  gameState.finishActivation(unit);
  setSelectedUnit(null);
});

elements.resetBtn.addEventListener('click', () => {
  gameState.reset();
  movementCache.clear();
  interaction.selectedReserve = null;
  interaction.selectedPowers = { P1: null, P2: null };
  setSelectedUnit(null);
  elements.confirmPowersBtn.disabled = true;
  elements.p1PowerCards.querySelectorAll('.power-card').forEach(c => c.classList.remove('selected'));
  elements.p2PowerCards.querySelectorAll('.power-card').forEach(c => c.classList.remove('selected'));
  elements.powerModal.classList.add('active');
});

if (elements.aiToggle) {
  elements.aiToggle.addEventListener('change', (e) => {
    aiEnabled = e.target.checked;
    if (aiEnabled && gameState.currentPlayer === 'P2' && !aiThinking) {
      HexAI.makeMove(gameState);
    }
  });
}

// Special power button handlers
if (elements.doubleStandardBtn) {
  elements.doubleStandardBtn.addEventListener('click', () => {
    useDoubleStandard();
  });
}

if (elements.upsetBtn) {
  elements.upsetBtn.addEventListener('click', () => {
    useUpset();
  });
}

function useDoubleStandard() {
  const player = gameState.currentPlayer;
  if (!gameState.canUsePower(player, 'doubleStandard')) return;
  
  const standardUnits = gameState.unitsFor(player).filter(u => u.type === 'Standard' && u.activatedRound);
  
  if (standardUnits.length === 0) {
    alert('No activated Standard units to re-activate.');
    return;
  }
  
  // Let player pick which Standard to re-activate
  const unitLabels = standardUnits.map(u => u.label).join('\n');
  const choice = prompt(`Select Standard unit to re-activate:\n${standardUnits.map((u, i) => `${i + 1}. ${u.label}`).join('\n')}\n\nEnter number:`);
  
  if (!choice) return;
  const index = parseInt(choice) - 1;
  if (index < 0 || index >= standardUnits.length) {
    alert('Invalid selection.');
    return;
  }
  
  const unit = standardUnits[index];
  unit.activatedRound = false;
  unit.performedAction = null;
  gameState.usePower(player, 'doubleStandard');
  gameState.logEvent(`${player} used Double Standard to re-activate ${unit.label}.`);
  setSelectedUnit(unit);
  renderAll();
}

function useUpset() {
  const player = gameState.currentPlayer;
  if (!gameState.canUsePower(player, 'upset')) return;
  
  const opponent = player === 'P1' ? 'P2' : 'P1';
  gameState.usePower(player, 'upset');
  gameState.logEvent(`${player} used Upset! ${opponent} must skip their next turn.`);
  
  // Skip the opponent's next turn
  gameState.currentPlayer = player;
  gameState.resetTurnPowers(player);
  
  alert(`${opponent} will skip their next turn!`);
  renderAll();
}

function handleAction(action) {
  const unit = getSelectedUnit();
  if (!unit) return;

  if (action === 'nothing') {
    applyHoldAction(unit);
    return;
  }

  if (action === 'attack') {
    const targets = getFrontTargets(unit);
    if (!targets.length) {
      alert('No enemies in the front arc.');
      return;
    }
    interaction.selectedAction = 'attack';
    interaction.attackTargets = new Map();
    interaction.moveTargets.clear();
    interaction.pathPreview = null;
    interaction.highlightCells = targets.map((target) => {
      interaction.attackTargets.set(makeKey(target.unit.col, target.unit.row), target.unit);
      return { col: target.unit.col, row: target.unit.row, color: 'rgba(248,113,113,0.35)' };
    });
    renderAll();
    return;
  }

  if (action === 'move' || action === 'charge') {
    // Artillery Generals cannot charge
    if (action === 'charge' && unit.type === 'General' && gameState.hasPower(unit.owner, 'artillery')) {
      alert('Artillery Generals cannot charge.');
      return;
    }
    beginMovementAction(unit, action);
  }
}

function applyHoldAction(unit) {
  const desiredFacing = currentFacingValue;
  
  // Drunk General: Can rotate to any direction without limit
  if (unit.type === 'General' && gameState.hasPower(unit.owner, 'drunkGeneral')) {
    unit.facing = desiredFacing;
    gameState.logEvent(`${unit.label} holds position and rotates to ${desiredFacing} (Drunk General).`);
    warmMovementCache(unit);
    gameState.finishActivation(unit);
    setSelectedUnit(null);
    renderAll();
    return;
  }
  
  const allowed = unit.stats.facingChanges;
  const needed = rotationSteps(unit.facing, desiredFacing);
  if (needed > allowed) {
    alert(`Exceeds facing change limit (${allowed}).`);
    return;
  }
  unit.facing = desiredFacing;
  gameState.logEvent(`${unit.label} holds position and rotates to ${desiredFacing}.`);
  warmMovementCache(unit);
  gameState.finishActivation(unit);
  setSelectedUnit(null);
  renderAll();
}

function beginMovementAction(unit, type) {
  interaction.selectedAction = type;
  const nodes = getMovementNodes(unit, type);
  const grouped = new Map();
  nodes.forEach((node) => {
    const key = makeKey(node.col, node.row);
    if (!grouped.has(key)) {
      grouped.set(key, { nodes: [], facings: new Set() });
    }
    const entry = grouped.get(key);
    entry.nodes.push(node);
    node.availableFacings.forEach((dir) => entry.facings.add(dir));
  });
  grouped.forEach((entry) => {
    entry.nodes.sort((a, b) => {
      if (a.steps !== b.steps) return a.steps - b.steps;
      return a.rotationsUsed - b.rotationsUsed;
    });
  });
  interaction.moveTargets = grouped;
  interaction.highlightCells = Array.from(grouped.entries()).map(([key, entry]) => {
    const [col, row] = key.split(',').map(Number);
    return {
      col,
      row,
      color: type === 'move' ? 'rgba(56,189,248,0.25)' : 'rgba(244,114,182,0.3)',
      facings: Array.from(entry.facings).sort((a, b) => a - b),
      dotColor: type === 'move' ? '#bae6fd' : '#fbcfe8'
    };
  });
  interaction.pathPreview = null;
  renderAll();
}

function concludeMove(unit, destinationNode) {
  const desiredFacing = currentFacingValue;
  if (!destinationNode.availableFacings.includes(desiredFacing)) {
    alert('Selected facing not available on that destination. Adjust the facing slider to one of the highlighted dots.');
    return;
  }
  const remainingRotations = (interaction.selectedAction === 'move' ? unit.stats.facingChanges : 1) - destinationNode.rotationsUsed;
  const required = rotationSteps(destinationNode.facing, desiredFacing);
  if (required > remainingRotations) {
    alert('Not enough facing changes left for that direction.');
    return;
  }
  gameState.moveUnit(unit, destinationNode.path, desiredFacing);
  gameState.logEvent(`${unit.label} moved ${destinationNode.steps} hexes.`);
  warmMovementCache(unit);
  if (interaction.selectedAction === 'charge') {
    const attackTargets = getFrontTargets(unit);
    if (attackTargets.length === 1) {
      resolveAttack(unit, attackTargets[0].unit, { stationaryBonus: false });
    } else if (attackTargets.length > 1) {
      promptChargeAttack(unit, attackTargets);
      return;
    }
  }
  gameState.finishActivation(unit);
  cancelAction();
  setSelectedUnit(null);
  renderAll();
}

function resolveAttack(attacker, defender, { stationaryBonus = false } = {}) {
  // First Strike: Defender strikes first if conditions are met
  let firstStrikeUsed = false;
  if (shouldUseFirstStrike(defender, attacker)) {
    gameState.logEvent(`${defender.label} uses First Strike!`);
    gameState.usePower(defender.owner, 'firstStrike');
    firstStrikeUsed = true;
    
    // Defender attacks first
    const defenderAV = defender.stats.attack - attacker.stats.defense;
    const defenderArcBonus = computeArcBonus(defender, attacker);
    const defenderAllyBonus = adjacentAllyBonus(defender, attacker);
    const defenderBonus = defenderArcBonus + defenderAllyBonus;
    const defenderChance = clamp(65 + defenderAV * 5 + defenderBonus, 5, 130);
    const defenderRoll = Math.random() * 100;
    
    if (defenderChance > 100) {
      gameState.processDamage(defender, attacker, 2);
    } else if (defenderRoll <= defenderChance) {
      gameState.processDamage(defender, attacker, 1);
    } else {
      gameState.logEvent(`${defender.label} missed with First Strike (${defenderChance.toFixed(0)}% vs roll ${defenderRoll.toFixed(1)}).`);
    }
    
    // Check if attacker is still alive
    if (!attacker.alive) {
      gameState.logEvent(`${attacker.label} was defeated by First Strike before attacking!`);
      return;
    }
  }
  
  // Normal attack proceeds
  const AV = attacker.stats.attack - defender.stats.defense;
  let bonus = 0;
  if (stationaryBonus) bonus += 2;
  const arcBonus = computeArcBonus(attacker, defender);
  bonus += arcBonus;
  bonus += adjacentAllyBonus(attacker, defender);
  const chance = clamp(65 + AV * 5 + bonus, 5, 130);
  const hitRoll = Math.random() * 100;
  if (chance > 100) {
    gameState.processDamage(attacker, defender, 2);
  } else if (hitRoll <= chance) {
    gameState.processDamage(attacker, defender, 1);
  } else {
    gameState.logEvent(`${attacker.label} missed (${chance.toFixed(0)}% vs roll ${hitRoll.toFixed(1)}).`);
  }
}

function shouldUseFirstStrike(defender, attacker) {
  // Must have First Strike power and not used this turn
  if (!gameState.canUsePower(defender.owner, 'firstStrike')) {
    return false;
  }
  
  // Defender must be a Standard unit
  if (defender.type !== 'Standard') {
    return false;
  }
  
  // Attacker must be in contact (adjacent hex)
  const neighbors = neighborsOf(defender.col, defender.row);
  const isAdjacent = neighbors.some(n => n.col === attacker.col && n.row === attacker.row);
  
  return isAdjacent;
}

function promptChargeAttack(unit, targets) {
  interaction.selectedAction = 'charge-attack';
  interaction.attackTargets = new Map();
  interaction.highlightCells = targets.map((target) => {
    interaction.attackTargets.set(makeKey(target.unit.col, target.unit.row), target.unit);
    return { col: target.unit.col, row: target.unit.row, color: 'rgba(248,113,113,0.4)' };
  });
  interaction.moveTargets.clear();
  interaction.pathPreview = null;
  renderAll();
  gameState.logEvent(`${unit.label} completed the charge. Select an enemy to attack.`);
}

function computeArcBonus(attacker, defender) {
  const dir = directionIndex(defender.col, defender.row, attacker.col, attacker.row);
  if (dir === null) return 0;
  const delta = modulo(dir - defender.facing, 6);
  if (delta === 3) return 4; // direct rear
  if (delta === 2 || delta === 4) return 2; // rear quadrants
  return 0;
}

function adjacentAllyBonus(attacker, defender) {
  return neighborsOf(defender.col, defender.row)
    .map(({ col, row }) => gameState.occupancy.get(makeKey(col, row)))
    .filter(Boolean)
    .map((id) => gameState.getUnitById(id))
    .filter((unit) => unit && unit.owner === attacker.owner && unit.id !== attacker.id)
    .length;
}

function selectMovementNode(targetInfo) {
  if (!targetInfo || !targetInfo.nodes.length) return null;
  const desiredFacing = currentFacingValue;
  const exact = targetInfo.nodes.find((node) => node.availableFacings.includes(desiredFacing));
  if (exact) return exact;
  return targetInfo.nodes[0];
}

/* ------ Canvas interactions ------ */
elements.canvas.addEventListener('click', (event) => {
  const rect = elements.canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const hex = pixelToOffset(x, y);
  if (!hex) return;

  if (gameState.phase === 'setup') {
    handleSetupClick(hex);
    return;
  }
  if (gameState.phase === 'p1Bonus') {
    handleBonusClick(hex);
    return;
  }
  if (gameState.phase === 'main') {
    handleMainPhaseClick(hex);
  }
});

function handleSetupClick(hex) {
  const reserveId = interaction.selectedReserve;
  if (!reserveId) {
    alert('Select a unit to deploy from the list.');
    return;
  }
  try {
    const unit = gameState.placeUnit(reserveId, hex.col, hex.row, currentFacingValue);
    interaction.selectedReserve = null;
    elements.reserveList.querySelectorAll('button').forEach((btn) => btn.classList.remove('selected'));
    setSelectedUnit(unit);
  } catch (err) {
    alert(err.message);
  }
}

function handleBonusClick(hex) {
  const occupantId = gameState.occupancy.get(makeKey(hex.col, hex.row));
  if (!occupantId) return;
  const unit = gameState.getUnitById(occupantId);
  if (!unit || unit.owner !== 'P1') return;
  try {
    gameState.applyInitiativeBonus(unit.id, currentFacingValue);
    setSelectedUnit(unit);
  } catch (err) {
    alert(err.message);
  }
}

function handleMainPhaseClick(hex) {
  const occupantId = gameState.occupancy.get(makeKey(hex.col, hex.row));
  const key = makeKey(hex.col, hex.row);
  if (interaction.selectedAction === 'attack' || interaction.selectedAction === 'charge-attack') {
    const targetUnit = interaction.attackTargets.get(key);
    if (targetUnit) {
      const unit = getSelectedUnit();
      resolveAttack(unit, targetUnit, { stationaryBonus: interaction.selectedAction === 'attack' });
      gameState.finishActivation(unit);
      cancelAction();
      setSelectedUnit(null);
      renderAll();
    }
    return;
  }
  if (interaction.selectedAction && interaction.moveTargets.has(key)) {
    const unit = getSelectedUnit();
    if (!unit) return;
    const targetInfo = interaction.moveTargets.get(key);
    const node = selectMovementNode(targetInfo);
    if (node) concludeMove(unit, node);
    return;
  }
  if (occupantId) {
    const unit = gameState.getUnitById(occupantId);
    if (unit && unit.owner === gameState.currentPlayer && !unit.activatedRound) {
      setSelectedUnit(unit);
    } else {
      setSelectedUnit(unit);
    }
  } else {
    setSelectedUnit(null);
  }
}

/* ------ Hover path preview ------ */
elements.canvas.addEventListener('mousemove', (event) => {
  if (!interaction.selectedAction) return;
  const rect = elements.canvas.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const hex = pixelToOffset(x, y);
  if (!hex) {
    interaction.pathPreview = null;
    renderAll();
    return;
  }
  const key = makeKey(hex.col, hex.row);
  const targetInfo = interaction.moveTargets.get(key);
  if (targetInfo) {
    const node = selectMovementNode(targetInfo);
    interaction.pathPreview = [{ col: getSelectedUnit().col, row: getSelectedUnit().row }, ...node.path];
    renderAll();
  } else {
    if (interaction.pathPreview) {
      interaction.pathPreview = null;
      renderAll();
    }
  }
});

elements.canvas.addEventListener('mouseleave', () => {
  if (interaction.pathPreview) {
    interaction.pathPreview = null;
    renderAll();
  }
});
