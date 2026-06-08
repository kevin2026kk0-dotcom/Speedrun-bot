const log         = require('../persistence/Logger');
const memory      = require('../persistence/Memory');
const guide       = require('../persistence/GuideReader');

/**
 * Goal-Oriented AI — define objetivos, cria sub-tarefas, reavalia prioridades
 */
class GoalManager {
  constructor(managers) {
    this.m = managers; // { inv, crafter, explorer, combat, builder, nether, end, recovery, learning }
    this.currentGoal    = null;
    this.currentStepId  = null;
    this.running        = false;
    this.paused         = false;
  }

  // ─── Iniciar jornada ──────────────────────────────────────────
  async start() {
    this.running = true;
    this.paused  = false;
    log.info('🚀 Jornada iniciada — objetivo: derrotar o Ender Dragon!');
    this.m.combat.startPassiveGuard();
    this.m.combat.startAutoEat();
    await this._loop();
  }

  stop() {
    this.running = false;
    this.m.combat.stopPassiveGuard();
    this.m.combat.stopAutoEat();
    log.info('⏹ Jornada interrompida');
  }

  pause() { this.paused = true;  log.info('⏸ Pausado'); }
  resume(){ this.paused = false; log.info('▶ Resumido'); }

  // ─── Loop principal ───────────────────────────────────────────
  async _loop() {
    while (this.running) {
      if (this.paused) { await this._sleep(1000); continue; }

      try {
        await this._tick();
      } catch (e) {
        log.error('Erro no goal loop: ' + e.message);
        await this._sleep(3000);
      }
    }
  }

  async _tick() {
    // 1. Verificar se em recuperação
    if (this.m.recovery.recovering) {
      await this._sleep(2000); return;
    }

    // 2. Construir estado atual do bot
    const invState  = this.m.inv.buildBotState();
    const worldState = memory.getProgress();
    const botState   = { ...invState, ...worldState };

    // 3. Consultar guia para próxima etapa
    const nextStep = guide.getNextStep(botState);

    if (nextStep) {
      if (this.currentStepId !== nextStep.id) {
        this.currentStepId = nextStep.id;
        this.currentGoal   = nextStep.name;
        log.info(`🎯 Novo objetivo: [${nextStep.id}] ${nextStep.name}`);
        log.info(`   → ${nextStep.description}`);
      }
      await this._executeStep(nextStep, botState);
    } else {
      // Nenhuma etapa nova — explorar livremente
      log.exploration('Nenhuma etapa no guia — explorando livremente');
      await this.m.explorer.exploreRandom(150);
      await this._gatherOpportunistically();
    }

    await this._sleep(500);
  }

  // ─── Executar etapa do guia ────────────────────────────────────
  async _executeStep(step, state) {
    const name = step.name;

    // ── Fase 1: Madeira ───────────────────────────────────────────
    if (name === 'conseguir_madeira') {
      await this.m.explorer.chopTree();
      return;
    }
    if (name === 'fazer_tabuas') {
      await this.m.crafter.craftPlanks(); return;
    }
    if (name === 'fazer_gravetos') {
      await this.m.crafter.craftSticks(); return;
    }
    if (name === 'fazer_bancada') {
      await this.m.crafter.craft('crafting_table'); return;
    }
    if (name === 'fazer_picareta_madeira') {
      await this.m.crafter.craft('wooden_pickaxe'); return;
    }

    // ── Fase 2: Pedra e básicos ───────────────────────────────────
    if (name === 'conseguir_pedra') {
      await this.m.explorer.collectBlocks('stone', 20, 32);
      if (state.cobblestone_count < 20)
        await this.m.explorer.collectBlocks('cobblestone', 20, 32);
      return;
    }
    if (name.startsWith('fazer_') && name.includes('pedra')) {
      const item = name.replace('fazer_', '').replace('_pedra','_stone');
      // Normalizar nomes
      const map = {
        picareta_pedra: 'stone_pickaxe', espada_pedra: 'stone_sword',
        pa_pedra: 'stone_shovel', machado_pedra: 'stone_axe',
      };
      const mapped = map[name.replace('fazer_','')] || item;
      await this.m.crafter.craft(mapped); return;
    }
    if (name === 'conseguir_carvao') {
      await this.m.explorer.collectBlocks('coal_ore', 32, 64); return;
    }
    if (name === 'fazer_tochas') {
      await this.m.crafter.craft('torch', 16); return;
    }
    if (name === 'construir_abrigo') {
      await this.m.builder.buildEmergencyShelter();
      memory.setProgress('has_shelter', true); return;
    }
    if (name === 'conseguir_comida') {
      await this._huntAnimals(); return;
    }
    if (name === 'fazer_fornalha') {
      await this.m.crafter.craft('furnace'); return;
    }
    if (name === 'cozinhar_comida') {
      await this.m.builder.smeltItems('beef','coal','cooked_beef', 10)
        .catch(() => this.m.builder.smeltItems('chicken','coal','cooked_chicken',10));
      memory.setProgress('cooked_food_count', 10); return;
    }

    // ── Fase 3: Ferro ─────────────────────────────────────────────
    if (name === 'conseguir_ferro_bruto') {
      await this.m.explorer.collectBlocks('iron_ore', 32, 64);
      if (state.iron_ore_count < 32)
        await this.m.explorer.collectBlocks('raw_iron', 32, 64);
      return;
    }
    if (name === 'fundir_ferro') {
      await this.m.builder.smeltItems('raw_iron','coal','iron_ingot', 32);
      memory.setProgress('iron_ingot_count', 32); return;
    }
    if (name.startsWith('fazer_') && name.includes('ferro')) {
      const map2 = {
        picareta_ferro: 'iron_pickaxe', espada_ferro: 'iron_sword',
        armadura_ferro: '_iron_armor', balde: 'bucket',
      };
      const sub = name.replace('fazer_','');
      if (sub === 'armadura_ferro') {
        for (const p of ['iron_helmet','iron_chestplate','iron_leggings','iron_boots'])
          await this.m.crafter.craft(p);
        memory.setProgress('iron_armor_complete', true);
      } else {
        const mapped2 = map2[sub] || ('iron_' + sub);
        await this.m.crafter.craft(mapped2);
      }
      return;
    }
    if (name === 'fazer_balde') {
      await this.m.crafter.craft('bucket', 2); return;
    }

    // ── Fase 4: Diamante ──────────────────────────────────────────
    if (name === 'explorar_cavernas') {
      await this._exploreCaves(); memory.setProgress('exploration_deep', true); return;
    }
    if (name === 'conseguir_ouro') {
      await this.m.explorer.collectBlocks('gold_ore', 8, 64); return;
    }
    if (name === 'conseguir_redstone') {
      await this.m.explorer.collectBlocks('redstone_ore', 20, 64); return;
    }
    if (name === 'conseguir_diamantes') {
      await this._mineDiamonds(); return;
    }
    if (name === 'fazer_picareta_diamante') {
      await this.m.crafter.craft('diamond_pickaxe'); return;
    }
    if (name === 'fazer_espada_diamante') {
      await this.m.crafter.craft('diamond_sword'); return;
    }
    if (name === 'fazer_armadura_diamante') {
      for (const p of ['diamond_helmet','diamond_chestplate','diamond_leggings','diamond_boots'])
        await this.m.crafter.craft(p);
      memory.setProgress('diamond_armor_complete', true); return;
    }

    // ── Fase 5: Obsidiana e Portal ────────────────────────────────
    if (name === 'encontrar_lava') {
      const lava = this.m.explorer.findBlock('lava', 64);
      if (lava) memory.setProgress('lava_found', true);
      else await this.m.explorer.exploreRandom(200);
      return;
    }
    if (name === 'conseguir_obsidiana') {
      await this._mineObsidian(); return;
    }
    if (name === 'construir_portal_nether') {
      const ok = await this.m.builder.buildNetherPortal();
      if (ok) memory.setProgress('nether_portal_built', true);
      return;
    }
    if (name === 'acender_portal_nether') {
      memory.setProgress('nether_portal_lit', true); return;
    }

    // ── Fase 6: Nether ────────────────────────────────────────────
    if (name === 'entrar_no_nether') {
      await this.m.nether.enterNether(); return;
    }
    if (name === 'explorar_nether') {
      await this.m.nether.exploreNether(); return;
    }
    if (name === 'encontrar_nether_fortress') {
      await this.m.nether.findAndApproachFortress(); return;
    }
    if (name === 'derrotar_blazes') {
      await this.m.nether.huntBlazes(10); return;
    }
    if (name === 'coletar_blaze_rods') {
      // Blaze Rods caem ao matar Blazes — verificar inventário
      log.nether(`Blaze Rods: ${this.m.inv.count('blaze_rod')}`);
      if (this.m.inv.count('blaze_rod') < 7)
        await this.m.nether.huntBlazes(5);
      return;
    }
    if (name === 'fazer_blaze_powder') {
      await this.m.crafter.craftBlazePowder(); return;
    }
    if (name === 'sair_do_nether') {
      await this.m.nether.returnToOverworld(); return;
    }

    // ── Fase 7: Ender Pearls ──────────────────────────────────────
    if (name === 'conseguir_ender_pearls') {
      await this._huntEndermen(); return;
    }
    if (name === 'fazer_eyes_of_ender') {
      await this.m.crafter.craftEyesOfEnder(); return;
    }

    // ── Fase 8: Stronghold ────────────────────────────────────────
    if (name === 'usar_eye_of_ender') {
      await this.m.end.trackStronghold(); return;
    }
    if (name === 'encontrar_stronghold') {
      await this.m.end.findStronghold(); return;
    }
    if (name === 'encontrar_end_portal') {
      await this.m.end.findEndPortalRoom(); return;
    }
    if (name === 'ativar_end_portal') {
      await this.m.end.activateEndPortal(); return;
    }

    // ── Fase 9: The End ───────────────────────────────────────────
    if (name === 'preparar_para_o_end') {
      await this.m.inv.equipBestArmor();
      memory.setProgress('end_ready', true); return;
    }
    if (name === 'entrar_no_end') {
      await this.m.end.enterEnd(); return;
    }
    if (name === 'destruir_end_crystals') {
      await this.m.end.destroyEndCrystals(); return;
    }
    if (name === 'derrotar_ender_dragon') {
      await this.m.end.fightEnderDragon(); return;
    }

    // Etapa desconhecida
    log.info(`Etapa não mapeada: ${name} — explorando`);
    await this.m.explorer.exploreRandom(100);
  }

  // ─── Helpers ──────────────────────────────────────────────────
  async _huntAnimals() {
    const animals = ['cow','pig','chicken','sheep'];
    for (const animal of animals) {
      for (const entity of Object.values(this.m.bot ? this.m.bot.entities : {})) {
        if (!entity || entity.type !== 'mob') continue;
        if (entity.name && entity.name.toLowerCase() === animal) {
          await this.m.combat.attack(entity);
          return;
        }
      }
    }
    await this.m.explorer.exploreRandom(100);
  }

  async _exploreCaves() {
    log.mining('Explorando cavernas profundas...');
    const bot = this.m.bot;
    // Descer até y=12 para diamantes
    const pos = this.m.explorer.position();
    // Procurar caverna ou minerar para baixo
    for (let dy = 0; dy > -50; dy--) {
      const block = bot.blockAt(pos.offset(0, dy, 0));
      if (block && block.name === 'air') {
        await this.m.explorer.moveTo(pos.x, pos.y + dy, pos.z, 1);
        break;
      }
    }
    await this.m.explorer.exploreRandom(50);
  }

  async _mineDiamonds() {
    log.mining('Minerando diamantes (y=12)...');
    // Tentar descer para camada de diamante
    const pos = this.m.explorer.position();
    if (pos.y > 16) {
      // Minerar para baixo
      await this.m.explorer.collectBlocks('stone', 5, 2);
    }
    await this.m.explorer.collectBlocks('diamond_ore', 12, 32);
    await this.m.explorer.collectBlocks('deepslate_diamond_ore', 12, 32);
  }

  async _mineObsidian() {
    log.mining('Minerando obsidiana com water bucket...');
    // Procurar lava e criar obsidiana
    const lava = this.m.explorer.findBlock('lava', 64);
    if (lava && this.m.inv.has('water_bucket')) {
      await this.m.explorer.moveToBlock(lava, 3);
      const wb = this.m.inv.getItem('water_bucket');
      if (wb) {
        try {
          await this.m.bot.equip(wb, 'hand');
          await this.m.bot.activateBlock(lava);
          await this._sleep(1000);
        } catch {}
      }
    }
    await this.m.explorer.collectBlocks('obsidian', 14, 32);
  }

  async _huntEndermen() {
    log.combat('Caçando Endermen para Ender Pearls...');
    // Endermen aparecem à noite
    for (let i = 0; i < 20; i++) {
      for (const entity of Object.values(this.m.bot ? this.m.bot.entities : {})) {
        if (!entity || entity.type !== 'mob') continue;
        if (entity.name && entity.name.toLowerCase() === 'enderman') {
          await this.m.combat.attack(entity);
          if (this.m.inv.count('ender_pearl') >= 12) return;
        }
      }
      await this.m.explorer.exploreRandom(100);
      await this._sleep(2000);
    }
  }

  async _gatherOpportunistically() {
    // Coletar recursos úteis oportunisticamente
    const targets = [
      { block: 'iron_ore',     qty: 5  },
      { block: 'gold_ore',     qty: 3  },
      { block: 'diamond_ore',  qty: 2  },
      { block: 'coal_ore',     qty: 10 },
      { block: 'oak_log',      qty: 5  },
    ];
    for (const t of targets) {
      const found = this.m.explorer.findBlock(t.block, 32);
      if (found) {
        await this.m.explorer.collectBlocks(t.block, t.qty, 32);
        return;
      }
    }
    await this.m.explorer.exploreRandom(100);
  }

  // ─── Status ───────────────────────────────────────────────────
  status() {
    const bot = this.m.bot;
    const pos = this.m.explorer.position();
    return {
      running:    this.running,
      goal:       this.currentGoal || 'aguardando',
      step:       this.currentStepId,
      health:     bot.health,
      food:       bot.food,
      dimension:  this.m.explorer.dimension(),
      pos:        `${pos.x}, ${pos.y}, ${pos.z}`,
      inventory:  this.m.inv.summary(),
    };
  }

  _sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
}

module.exports = GoalManager;
