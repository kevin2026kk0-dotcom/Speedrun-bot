const log    = require('../persistence/Logger');
const memory = require('../persistence/Memory');
const config = require('../../config');

const HOSTILE = ['zombie','skeleton','spider','creeper','enderman','blaze',
                 'witch','piglin','wither_skeleton','ghast','phantom','drowned',
                 'husk','stray','cave_spider','silverfish','endermite'];

const FLEE_FROM = ['creeper']; // sempre fugir se perto

class CombatManager {
  constructor(bot, inv) {
    this.bot     = bot;
    this.inv     = inv;
    this.pvp     = null; // será injetado após init
    this.fighting = false;
  }

  setPvp(pvpPlugin) { this.pvp = pvpPlugin; }

  // ─── Detectar mobs hostis próximos ────────────────────────────
  nearestHostile(maxDist = 16) {
    let best = null, bestDist = Infinity;
    for (const entity of Object.values(this.bot.entities)) {
      if (!entity || entity.type !== 'mob') continue;
      if (!HOSTILE.some(h => entity.name && entity.name.toLowerCase().includes(h))) continue;
      const dist = this.bot.entity.position.distanceTo(entity.position);
      if (dist < maxDist && dist < bestDist) { best = entity; bestDist = dist; }
    }
    return best;
  }

  // ─── Deveria fugir? ───────────────────────────────────────────
  shouldFlee() {
    const health = this.bot.health;
    const food   = this.bot.food;
    if (health <= config.fleeHealthThreshold) return true;
    if (food   <= config.fleeHungerThreshold) return true;
    return false;
  }

  // ─── Atacar entidade ─────────────────────────────────────────
  async attack(entity) {
    if (!entity || !entity.isValid) return;
    const weapon = this.inv.bestWeapon();
    if (weapon) {
      try { await this.bot.equip(weapon, 'hand'); } catch {}
    }

    const stratName = `attack_${entity.name}`;
    this.fighting = true;

    try {
      if (this.pvp) {
        this.pvp.attack(entity);
        // Esperar até mob morrer ou bot fugir
        await this._waitForFight(entity, stratName);
      } else {
        await this._manualAttack(entity, stratName);
      }
      memory.recordStrategy(stratName, true);
      log.combat(`Derrotado: ${entity.name}`);
    } catch (e) {
      memory.recordStrategy(stratName, false);
      log.combat(`Falha no combate contra ${entity.name}: ${e.message}`);
    } finally {
      this.fighting = false;
    }
  }

  async _waitForFight(entity, stratName) {
    return new Promise((res) => {
      const check = setInterval(() => {
        if (!entity.isValid || this.shouldFlee()) {
          clearInterval(check);
          if (this.pvp) this.pvp.stop();
          res();
        }
      }, 500);
      setTimeout(() => { clearInterval(check); if(this.pvp) this.pvp.stop(); res(); }, 30000);
    });
  }

  async _manualAttack(entity, stratName) {
    for (let i = 0; i < 40; i++) {
      if (!entity.isValid) break;
      if (this.shouldFlee()) { log.combat('Fugindo do combate'); break; }
      try {
        await this.bot.lookAt(entity.position.offset(0, entity.height * 0.9, 0));
        await this.bot.attack(entity);
      } catch {}
      await this._sleep(600);
    }
  }

  // ─── Vigília passiva: atacar o que se aproximar ───────────────
  startPassiveGuard() {
    this._guardInterval = setInterval(async () => {
      if (this.fighting) return;
      const mob = this.nearestHostile(8);
      if (mob) {
        log.combat(`Mob hostil próximo: ${mob.name} — atacando`);
        await this.attack(mob);
      }
    }, 1500);
  }

  stopPassiveGuard() {
    if (this._guardInterval) clearInterval(this._guardInterval);
  }

  // ─── Auto-comer ───────────────────────────────────────────────
  startAutoEat() {
    this._eatInterval = setInterval(async () => {
      if (this.bot.food < 18) {
        const food = this.inv.foodItem();
        if (food) {
          try {
            await this.bot.equip(food, 'hand');
            await this.bot.consume();
            log.survival(`Comeu: ${food.name} (fome: ${this.bot.food})`);
          } catch {}
        }
      }
    }, 3000);
  }

  stopAutoEat() {
    if (this._eatInterval) clearInterval(this._eatInterval);
  }

  _sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
}

module.exports = CombatManager;
