const log    = require('../persistence/Logger');
const memory = require('../persistence/Memory');

class NetherManager {
  constructor(bot, inv, explorer, combat, builder, crafter) {
    this.bot     = bot;
    this.inv     = inv;
    this.explorer = explorer;
    this.combat  = combat;
    this.builder = builder;
    this.crafter = crafter;
  }

  isInNether() {
    return this.bot.game?.dimension === 'the_nether';
  }

  // ─── Entrar no Nether ─────────────────────────────────────────
  async enterNether() {
    if (this.isInNether()) return true;

    let portal = this.explorer.findBlock('nether_portal', 32);
    if (!portal) {
      log.nether('Portal do Nether não encontrado próximo — construindo');
      const ok = await this.builder.buildNetherPortal();
      if (!ok) return false;
      await this._sleep(1000);
      portal = this.explorer.findBlock('nether_portal', 32);
    }

    if (!portal) { log.nether('Portal não encontrado após construção'); return false; }
    log.nether('Entrando no portal do Nether');
    await this.explorer.moveToBlock(portal, 1);
    await this._sleep(5000); // esperar teleporte
    if (this.isInNether()) {
      memory.setProgress('has_entered_nether', true);
      memory.setWorld('netherEntryPos', this.explorer.position());
      log.nether('No Nether!');
      return true;
    }
    return false;
  }

  // ─── Explorar o Nether ────────────────────────────────────────
  async exploreNether() {
    log.nether('Explorando o Nether...');
    for (let i = 0; i < 5; i++) {
      await this.explorer.exploreRandom(200);
      const fortress = this._findFortress();
      if (fortress) {
        memory.setProgress('nether_explored', true);
        return true;
      }
    }
    memory.setProgress('nether_explored', true);
    return true;
  }

  // ─── Encontrar Nether Fortress ────────────────────────────────
  _findFortress() {
    // Nether Fortress blocks
    const blocks = ['nether_brick','nether_brick_fence','nether_brick_stairs'];
    for (const b of blocks) {
      const found = this.explorer.findBlock(b, 200);
      if (found) return found;
    }
    return null;
  }

  async findAndApproachFortress() {
    log.nether('Procurando Nether Fortress...');
    let attempts = 0;
    while (attempts < 20) {
      const f = this._findFortress();
      if (f) {
        log.nether(`Fortress encontrada em ${JSON.stringify(f.position)}`);
        await this.explorer.moveToBlock(f, 10);
        memory.setProgress('nether_fortress_found', true);
        memory.setWorld('fortressPos', f.position);
        return true;
      }
      await this.explorer.exploreRandom(300);
      attempts++;
    }
    log.nether('Fortress não encontrada após exploração extensa');
    return false;
  }

  // ─── Caçar Blazes ─────────────────────────────────────────────
  async huntBlazes(target = 10) {
    log.nether(`Caçando ${target} Blazes...`);
    let kills = memory.getWorld('blaze_kills') || 0;

    while (kills < target) {
      // Procurar spawner de blaze
      const spawner = this.explorer.findBlock('spawner', 32);
      if (spawner) await this.explorer.moveToBlock(spawner, 5);

      const blaze = this._nearestBlaze();
      if (blaze) {
        log.combat(`Atacando Blaze (${kills}/${target})`);
        await this.combat.attack(blaze);
        kills++;
        memory.setWorld('blaze_kills', kills);
      } else {
        // Procurar blaze andando pelo fortress
        await this.explorer.exploreRandom(50);
      }
      await this._sleep(500);
    }

    memory.setProgress('blaze_kills', kills);
    log.nether(`${kills} Blazes derrotados!`);
    return true;
  }

  _nearestBlaze() {
    for (const entity of Object.values(this.bot.entities)) {
      if (!entity || entity.type !== 'mob') continue;
      if (entity.name && entity.name.toLowerCase() === 'blaze') {
        const dist = this.bot.entity.position.distanceTo(entity.position);
        if (dist < 24) return entity;
      }
    }
    return null;
  }

  // ─── Retornar ao Overworld ────────────────────────────────────
  async returnToOverworld() {
    log.nether('Retornando ao Overworld...');
    const portal = this.explorer.findBlock('nether_portal', 32);
    if (portal) {
      await this.explorer.moveToBlock(portal, 1);
      await this._sleep(5000);
      if (!this.isInNether()) {
        memory.setProgress('returned_from_nether', true);
        log.nether('De volta ao Overworld');
        return true;
      }
    }
    log.nether('Portal de saída não encontrado — reconstruindo');
    // Tentar reconstruir com obsidiana do inventário
    return false;
  }

  _sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
}

module.exports = NetherManager;
