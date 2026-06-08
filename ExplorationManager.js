const { goals, Movements } = require('mineflayer-pathfinder');
const Vec3   = require('vec3');
const log    = require('../persistence/Logger');
const memory = require('../persistence/Memory');
const config = require('../../config');

class ExplorationManager {
  constructor(bot, inv) {
    this.bot = bot;
    this.inv = inv;
  }

  // ─── Mover até posição ────────────────────────────────────────
  async moveTo(x, y, z, range = 1) {
    const movements = new Movements(this.bot);
    movements.allowSprinting = true;
    this.bot.pathfinder.setMovements(movements);

    return new Promise((resolve, reject) => {
      const goal = new goals.GoalNear(x, y, z, range);
      const timeout = setTimeout(() => {
        this.bot.pathfinder.stop();
        resolve(false);
      }, config.movementTimeout);

      this.bot.pathfinder.setGoal(goal);
      this.bot.once('goal_reached', () => { clearTimeout(timeout); resolve(true); });
      this.bot.once('path_update', (r) => {
        if (r.status === 'noPath') { clearTimeout(timeout); resolve(false); }
      });
    });
  }

  // ─── Mover até bloco ─────────────────────────────────────────
  async moveToBlock(block, range = 2) {
    if (!block) return false;
    return this.moveTo(block.position.x, block.position.y, block.position.z, range);
  }

  // ─── Ir ao spawn ──────────────────────────────────────────────
  async returnToSpawn() {
    log.exploration('Retornando ao spawn');
    const sp = this.bot.spawnPoint;
    if (sp) return this.moveTo(sp.x, sp.y, sp.z, 3);
    return false;
  }

  // ─── Encontrar bloco próximo ──────────────────────────────────
  findBlock(blockName, maxDist = 64) {
    try {
      const id = this.bot.registry.blocksByName[blockName]?.id;
      if (!id) return null;
      return this.bot.findBlock({ matching: id, maxDistance: maxDist });
    } catch { return null; }
  }

  findBlocks(blockName, maxDist = 64, count = 10) {
    try {
      const id = this.bot.registry.blocksByName[blockName]?.id;
      if (!id) return [];
      return this.bot.findBlocks({ matching: id, maxDistance: maxDist, count });
    } catch { return []; }
  }

  // ─── Explorar aleatoriamente ──────────────────────────────────
  async exploreRandom(radius = 100) {
    const pos = this.bot.entity.position;
    const tx  = pos.x + (Math.random() - 0.5) * radius * 2;
    const tz  = pos.z + (Math.random() - 0.5) * radius * 2;
    log.exploration(`Explorando para (${Math.round(tx)}, ?, ${Math.round(tz)})`);
    return this.moveTo(tx, pos.y, tz, 5);
  }

  // ─── Minerar bloco ────────────────────────────────────────────
  async mineBlock(block) {
    if (!block) return false;
    try {
      await this.moveToBlock(block, 3);
      await this.bot.dig(block);
      return true;
    } catch (e) {
      log.mining('Erro ao minerar: ' + e.message);
      return false;
    }
  }

  // ─── Coletar blocos de um tipo ────────────────────────────────
  async collectBlocks(blockName, qty = 10, maxDist = 64) {
    let collected = 0;
    for (let attempt = 0; attempt < qty * 3 && collected < qty; attempt++) {
      const block = this.findBlock(blockName, maxDist);
      if (!block) break;
      const ok = await this.mineBlock(block);
      if (ok) { collected++; log.mining(`${blockName}: ${collected}/${qty}`); }
      await this._sleep(200);
    }
    return collected;
  }

  // ─── Procurar e cortar árvore ─────────────────────────────────
  async chopTree() {
    const logs = ['oak_log','birch_log','spruce_log','jungle_log','acacia_log','dark_oak_log','mangrove_log'];
    for (const log_type of logs) {
      const block = this.findBlock(log_type, 32);
      if (block) {
        log.mining(`Cortando árvore: ${log_type}`);
        return await this.collectBlocks(log_type, 10, 32);
      }
    }
    return 0;
  }

  // ─── Construir pilar para subir ───────────────────────────────
  async pillarUp(height = 4) {
    const block = this.inv.getItem('cobblestone') || this.inv.getItem('dirt') || this.inv.getItem('planks');
    if (!block) { log.exploration('Sem blocos para pilar'); return false; }
    for (let i = 0; i < height; i++) {
      try {
        await this.bot.equip(block, 'hand');
        const under = this.bot.blockAt(this.bot.entity.position.offset(0, -1, 0));
        if (under) await this.bot.placeBlock(under, new Vec3(0, 1, 0));
        await this.bot.setControlState('jump', true);
        await this._sleep(300);
        await this.bot.setControlState('jump', false);
      } catch {}
    }
    return true;
  }

  // ─── Posição atual ────────────────────────────────────────────
  position() { return this.bot.entity.position.floored(); }
  dimension() { return this.bot.game?.dimension || 'overworld'; }

  _sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
}

module.exports = ExplorationManager;
