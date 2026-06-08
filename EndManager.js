const log    = require('../persistence/Logger');
const memory = require('../persistence/Memory');

class EndManager {
  constructor(bot, inv, explorer, combat, builder) {
    this.bot      = bot;
    this.inv      = inv;
    this.explorer = explorer;
    this.combat   = combat;
    this.builder  = builder;
  }

  isInEnd() {
    return this.bot.game?.dimension === 'the_end';
  }

  // ─── Rastrear Stronghold com Eyes of Ender ────────────────────
  async trackStronghold() {
    log.end('Rastreando Stronghold com Eye of Ender...');
    const eye = this.inv.getItem('ender_eye');
    if (!eye) { log.end('Sem Eyes of Ender'); return false; }

    try {
      await this.bot.equip(eye, 'hand');
      this.bot.activateItem();
      await this._sleep(2000);
      memory.setProgress('stronghold_tracking', true);
      log.end('Eye of Ender lançado — movendo na direção indicada');
      // Move em direção ao ponto de impacto (simplificado)
      await this.explorer.exploreRandom(500);
      return true;
    } catch (e) {
      log.end('Erro ao lançar Eye: ' + e.message);
      return false;
    }
  }

  // ─── Encontrar Stronghold ─────────────────────────────────────
  async findStronghold() {
    log.end('Procurando Stronghold...');
    let attempts = 0;

    while (attempts < 30) {
      // Blocos característicos do Stronghold
      const blocks = ['stone_bricks','stone_brick_stairs','iron_door','end_portal_frame'];
      for (const b of blocks) {
        const found = this.explorer.findBlock(b, 64);
        if (found) {
          log.end(`Stronghold localizado em ${JSON.stringify(found.position)}`);
          memory.setProgress('stronghold_found', true);
          memory.setWorld('strongholdPos', found.position);
          return true;
        }
      }
      await this.explorer.exploreRandom(200);
      // Lançar mais Eyes
      const eye = this.inv.getItem('ender_eye');
      if (eye) {
        try {
          await this.bot.equip(eye, 'hand');
          this.bot.activateItem();
          await this._sleep(2000);
        } catch {}
      }
      attempts++;
    }
    return false;
  }

  // ─── Encontrar sala do End Portal ─────────────────────────────
  async findEndPortalRoom() {
    log.end('Procurando sala do End Portal...');
    const frame = this.explorer.findBlock('end_portal_frame', 100);
    if (frame) {
      await this.explorer.moveToBlock(frame, 5);
      memory.setProgress('end_portal_room_found', true);
      log.end('Sala do End Portal encontrada!');
      return frame;
    }
    // Explorar o Stronghold
    for (let i = 0; i < 20; i++) {
      await this.explorer.exploreRandom(30);
      const f = this.explorer.findBlock('end_portal_frame', 50);
      if (f) {
        await this.explorer.moveToBlock(f, 5);
        memory.setProgress('end_portal_room_found', true);
        return f;
      }
    }
    return null;
  }

  // ─── Ativar End Portal ────────────────────────────────────────
  async activateEndPortal() {
    log.end('Ativando End Portal...');
    if (!this.inv.has('ender_eye', 3)) {
      log.end('Sem Eyes of Ender suficientes para ativar portal');
      return false;
    }

    const eye = this.inv.getItem('ender_eye');
    if (!eye) return false;

    // Encontrar frames e preenchê-los
    const frames = this.explorer.findBlocks('end_portal_frame', 10, 12);
    for (const pos of frames) {
      const block = this.bot.blockAt(pos);
      if (!block) continue;
      try {
        await this.explorer.moveTo(pos.x, pos.y, pos.z, 3);
        await this.bot.equip(eye, 'hand');
        await this.bot.activateBlock(block);
        log.end('Frame ativado');
        await this._sleep(300);
      } catch (e) {
        log.end('Erro ao ativar frame: ' + e.message);
      }
    }

    await this._sleep(1000);
    const portal = this.explorer.findBlock('end_portal', 16);
    if (portal) {
      memory.setProgress('end_portal_activated', true);
      log.end('End Portal ativado!');
      return true;
    }
    return false;
  }

  // ─── Entrar no End ────────────────────────────────────────────
  async enterEnd() {
    if (this.isInEnd()) return true;
    const portal = this.explorer.findBlock('end_portal', 16);
    if (!portal) { log.end('Portal do End não encontrado'); return false; }

    log.end('Entrando no End...');
    await this.explorer.moveToBlock(portal, 1);
    await this._sleep(5000);
    if (this.isInEnd()) {
      memory.setProgress('has_entered_end', true);
      log.end('No End!');
      return true;
    }
    return false;
  }

  // ─── Destruir End Crystals ────────────────────────────────────
  async destroyEndCrystals() {
    log.end('Destruindo End Crystals...');
    let destroyed = 0;

    while (true) {
      const crystal = this._findEndCrystal();
      if (!crystal) break;

      log.end(`End Crystal em ${JSON.stringify(crystal.position)} — distância: ${this.bot.entity.position.distanceTo(crystal.position).toFixed(1)}`);

      // Tentar chegar até o cristal (no topo da pillar)
      const dist = this.bot.entity.position.distanceTo(crystal.position);
      if (dist > 6) {
        // Usar arco se disponível
        const bow = this.inv.getItem('bow');
        if (bow) {
          try {
            await this.bot.equip(bow, 'hand');
            await this.bot.lookAt(crystal.position);
            this.bot.activateItem();
            await this._sleep(1200);
            this.bot.deactivateItem();
          } catch {}
        } else {
          // Subir pilar
          await this.explorer.moveTo(crystal.position.x, crystal.position.y, crystal.position.z, 3);
        }
      }

      // Atacar cristal
      try {
        await this.bot.lookAt(crystal.position);
        await this.bot.attack(crystal);
        destroyed++;
        log.end(`Crystal destruído (${destroyed})`);
      } catch {}
      await this._sleep(500);
    }

    if (destroyed > 0) memory.setProgress('end_crystals_destroyed', true);
    log.end(`${destroyed} End Crystals destruídos`);
    return true;
  }

  _findEndCrystal() {
    for (const entity of Object.values(this.bot.entities)) {
      if (!entity) continue;
      if (entity.name && entity.name.toLowerCase().includes('end_crystal')) {
        return entity;
      }
    }
    return null;
  }

  // ─── Derrotar Ender Dragon ────────────────────────────────────
  async fightEnderDragon() {
    log.end('🐉 COMBATE FINAL: ENDER DRAGON');
    const weapon = this.inv.bestWeapon();
    if (weapon) {
      try { await this.bot.equip(weapon, 'hand'); } catch {}
    }

    let phase = 'flying'; // flying | perched
    let attempts = 0;

    while (true) {
      const dragon = this._findDragon();
      if (!dragon) {
        log.end('Ender Dragon não encontrado — verificando vitória');
        break;
      }

      const dist = this.bot.entity.position.distanceTo(dragon.position);
      log.end(`Dragon HP estimado — distância: ${dist.toFixed(1)} — fase: ${phase}`);

      if (dragon.position.y < 70) {
        phase = 'perched';
        log.end('Dragon pousou! Atacando o portal!');
        // Atacar a cabeça do dragon
        try {
          await this.bot.lookAt(dragon.position.offset(0, 2, 0));
          await this.bot.attack(dragon);
        } catch {}
      } else {
        phase = 'flying';
        // Usar arco contra o dragon voando
        const bow = this.inv.getItem('bow');
        if (bow) {
          try {
            await this.bot.equip(bow, 'hand');
            await this.bot.lookAt(dragon.position);
            this.bot.activateItem();
            await this._sleep(1000);
            this.bot.deactivateItem();
          } catch {}
        }
      }

      attempts++;
      if (attempts > 600) { log.end('Timeout na luta — continuando...'); break; }
      await this._sleep(500);
    }

    // Checar se dragon foi derrotado (portal da saída aparece)
    await this._sleep(3000);
    const exitPortal = this.explorer.findBlock('end_gateway', 64);
    if (exitPortal) {
      memory.setProgress('ender_dragon_defeated', true);
      log.end('🎉 ENDER DRAGON DERROTADO! VITÓRIA!');
      return true;
    }

    log.end('Verificando morte do dragon...');
    if (!this._findDragon()) {
      memory.setProgress('ender_dragon_defeated', true);
      log.end('🎉 ENDER DRAGON DERROTADO!');
      return true;
    }
    return false;
  }

  _findDragon() {
    for (const entity of Object.values(this.bot.entities)) {
      if (!entity) continue;
      if (entity.name && entity.name.toLowerCase().includes('ender_dragon')) return entity;
    }
    return null;
  }

  _sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
}

module.exports = EndManager;
