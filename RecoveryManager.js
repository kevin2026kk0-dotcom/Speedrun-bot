const log    = require('../persistence/Logger');
const memory = require('../persistence/Memory');

class RecoveryManager {
  constructor(bot, inv, explorer, builder) {
    this.bot      = bot;
    this.inv      = inv;
    this.explorer = explorer;
    this.builder  = builder;
    this._onDeath = this._onDeath.bind(this);
    this._onSpawn = this._onSpawn.bind(this);
    this.recovering = false;
  }

  attach() {
    this.bot.on('death', this._onDeath);
    this.bot.on('spawn', this._onSpawn);
  }

  detach() {
    this.bot.removeListener('death', this._onDeath);
    this.bot.removeListener('spawn', this._onSpawn);
  }

  _onDeath() {
    const pos = this.explorer.position();
    const dim = this.explorer.dimension();
    const inv = this.inv.summary();

    const deathRecord = {
      x: pos.x, y: pos.y, z: pos.z,
      dimension: dim,
      inventory: inv,
    };

    memory.recordDeath(deathRecord);
    memory.setWorld('lastDeathPos', deathRecord);
    log.recovery(`Morte registrada em ${dim} (${pos.x}, ${pos.y}, ${pos.z})`);
  }

  _onSpawn() {
    if (this.recovering) return;
    const last = memory.getWorld('lastDeathPos');
    if (last) {
      log.recovery('Respawnado — iniciando recuperação de itens');
      this.recovering = true;
      setTimeout(() => this.recoverItems(last), 3000);
    }
  }

  async recoverItems(deathPos) {
    const currentDim = this.explorer.dimension();

    try {
      log.recovery(`Tentando recuperar itens em ${deathPos.dimension}`);

      // Se morreu em dimensão diferente, precisamos de portal
      if (deathPos.dimension === 'the_nether' && currentDim === 'overworld') {
        log.recovery('Morte no Nether — precisamos de portal');
        await this.builder.buildNetherPortal().catch(() => {});
        await this._sleep(3000);
        const portal = this.explorer.findBlock('nether_portal', 32);
        if (portal) {
          await this.explorer.moveToBlock(portal, 1);
          await this._sleep(5000);
        }
      }

      // Mover até local da morte
      log.recovery(`Movendo para local da morte: (${deathPos.x}, ${deathPos.y}, ${deathPos.z})`);
      const ok = await this.explorer.moveTo(deathPos.x, deathPos.y, deathPos.z, 3);

      if (ok) {
        // Coletar itens no chão próximos
        await this._collectDroppedItems();
        log.recovery('Itens recuperados!');
      } else {
        log.recovery('Não conseguiu chegar ao local da morte');
      }

    } catch (e) {
      log.error('Erro na recuperação: ' + e.message);
    } finally {
      this.recovering = false;
      memory.setWorld('lastDeathPos', null);
    }
  }

  async _collectDroppedItems() {
    // Os itens caídos são entidades do tipo 'object'
    for (const entity of Object.values(this.bot.entities)) {
      if (!entity || entity.type !== 'object') continue;
      const dist = this.bot.entity.position.distanceTo(entity.position);
      if (dist < 8) {
        await this.explorer.moveTo(
          entity.position.x, entity.position.y, entity.position.z, 1
        );
        await this._sleep(300);
      }
    }
  }

  _sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
}

module.exports = RecoveryManager;
