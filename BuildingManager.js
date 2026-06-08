const Vec3 = require('vec3');
const log  = require('../persistence/Logger');

class BuildingManager {
  constructor(bot, inv, explorer) {
    this.bot      = bot;
    this.inv      = inv;
    this.explorer = explorer;
  }

  // ─── Colocar bloco em posição ─────────────────────────────────
  async placeBlock(blockName, refBlock, face) {
    const item = this.inv.getItem(blockName);
    if (!item) { log.info(`Sem ${blockName} para colocar`); return false; }
    try {
      await this.bot.equip(item, 'hand');
      await this.bot.placeBlock(refBlock, face);
      return true;
    } catch (e) {
      log.error(`Erro ao colocar bloco: ${e.message}`);
      return false;
    }
  }

  // ─── Construir abrigo de emergência ───────────────────────────
  async buildEmergencyShelter() {
    log.info('Construindo abrigo de emergência...');
    const pos  = this.bot.entity.position.floored();
    const mat  = this._getBuildMaterial();
    if (!mat) { log.info('Sem material para abrigo'); return false; }

    // Plataforma 3x3 e paredes simples
    const item = this.inv.getItem(mat);
    if (!item) return false;

    try {
      await this.bot.equip(item, 'hand');
      // Chão
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const ref = this.bot.blockAt(pos.offset(dx, -1, dz));
          if (ref && ref.name === 'air') {
            const below = this.bot.blockAt(pos.offset(dx, -2, dz));
            if (below) await this._tryPlace(below, new Vec3(0,1,0));
          }
        }
      }
      log.info('Abrigo básico construído');
      return true;
    } catch (e) {
      log.error('Erro no abrigo: ' + e.message);
      return false;
    }
  }

  // ─── Construir portal do Nether ───────────────────────────────
  async buildNetherPortal() {
    log.info('Construindo portal do Nether...');
    if (!this.inv.has('obsidian', 10)) {
      log.info('Obsidiana insuficiente para portal (mínimo 10)');
      return false;
    }
    const obs  = this.inv.getItem('obsidian');
    const pos  = this.bot.entity.position.floored();

    try {
      await this.bot.equip(obs, 'hand');
      // Frame: 4 colunas, 5 linhas — posicionado na frente do bot
      // Simplificado: coloca os blocos chave do frame
      const frames = [
        [0,-1,0],[0,0,0],[0,1,0],[0,2,0],[0,3,0], // coluna esquerda
        [1,-1,0],[2,-1,0],                          // base
        [1,3,0],[2,3,0],                            // topo
        [3,-1,0],[3,0,0],[3,1,0],[3,2,0],[3,3,0],  // coluna direita
      ];

      for (const [dx, dy, dz] of frames) {
        const ref = this.bot.blockAt(pos.offset(dx, dy - 1, dz));
        if (ref) await this._tryPlace(ref, new Vec3(0,1,0));
        await this._sleep(100);
      }

      // Acender com flint_and_steel
      const fns = this.inv.getItem('flint_and_steel');
      if (fns) {
        await this.bot.equip(fns, 'hand');
        const inner = this.bot.blockAt(pos.offset(1, 0, 0));
        if (inner) await this.bot.activateBlock(inner);
        log.info('Portal do Nether construído e aceso!');
        return true;
      } else {
        log.info('Sem flint_and_steel para acender o portal');
        return false;
      }
    } catch (e) {
      log.error('Erro ao construir portal: ' + e.message);
      return false;
    }
  }

  // ─── Colocar fornalha e fundir ────────────────────────────────
  async smeltItems(input, fuel, outputName, qty = 1) {
    let furnace = this._findFurnace();
    if (!furnace) {
      await this._placeFurnace();
      furnace = this._findFurnace();
    }
    if (!furnace) { log.craft('Sem fornalha disponível'); return false; }

    try {
      await this.explorer.moveToBlock(furnace, 2);
      const f = await this.bot.openFurnace(furnace);
      const inputItem = this.inv.getItem(input);
      const fuelItem  = this.inv.getItem(fuel);
      if (!inputItem || !fuelItem) { f.close(); return false; }

      await f.putInput(inputItem.type, null, qty);
      await f.putFuel(fuelItem.type,  null, qty * 2);
      f.close();
      log.craft(`Fundindo ${qty}x ${input} → ${outputName}`);

      // Esperar fusão
      await this._sleep(qty * 10000 + 2000);
      furnace = this._findFurnace();
      if (!furnace) return false;
      const f2 = await this.bot.openFurnace(furnace);
      await f2.takeOutput();
      f2.close();
      return true;
    } catch (e) {
      log.craft('Erro ao fundir: ' + e.message);
      return false;
    }
  }

  _findFurnace() {
    return this.bot.findBlock({
      matching: this.bot.registry.blocksByName.furnace?.id,
      maxDistance: 8,
    });
  }

  async _placeFurnace() {
    const item = this.inv.getItem('furnace');
    if (!item) return;
    const pos = this.bot.entity.position.floored();
    const ref = this.bot.blockAt(pos.offset(1, -1, 0));
    if (!ref) return;
    await this.bot.equip(item, 'hand');
    await this._tryPlace(ref, new Vec3(0,1,0));
  }

  async _tryPlace(ref, face) {
    try { await this.bot.placeBlock(ref, face); } catch {}
  }

  _getBuildMaterial() {
    const mats = ['cobblestone','stone','dirt','planks','sand'];
    for (const m of mats) {
      if (this.inv.has(m, 4)) return m;
    }
    return null;
  }

  _sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
}

module.exports = BuildingManager;
