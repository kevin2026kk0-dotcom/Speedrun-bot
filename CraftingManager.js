const log = require('../persistence/Logger');

// Receitas simples (sem bancada) e com bancada
// Cada entrada: { output, amount, shapeless, ingredients }
// Para shaped: grid 3x3 como array de 9 entradas (null = vazio)

const RECIPES = {
  // ── Básicos ────────────────────────────────────────────────
  oak_planks:          { input: 'oak_log',           each: 4, bench: false },
  birch_planks:        { input: 'birch_log',          each: 4, bench: false },
  spruce_planks:       { input: 'spruce_log',         each: 4, bench: false },
  jungle_planks:       { input: 'jungle_log',         each: 4, bench: false },
  acacia_planks:       { input: 'acacia_log',         each: 4, bench: false },
  dark_oak_planks:     { input: 'dark_oak_log',       each: 4, bench: false },
  stick:               { input: 'planks',             each: 4, cost: 2, bench: false },
  crafting_table:      { input: 'planks',             each: 1, cost: 4, bench: false },
  // ── Ferramentas de madeira ─────────────────────────────────
  wooden_pickaxe:      { bench: true, pattern: ['PPP','_S_','_S_'], P:'planks', S:'stick' },
  wooden_sword:        { bench: true, pattern: ['_P_','_P_','_S_'], P:'planks', S:'stick' },
  wooden_axe:          { bench: true, pattern: ['PP_','PS_','_S_'], P:'planks', S:'stick' },
  wooden_shovel:       { bench: true, pattern: ['_P_','_S_','_S_'], P:'planks', S:'stick' },
  // ── Pedra ─────────────────────────────────────────────────
  stone_pickaxe:       { bench: true, pattern: ['CCC','_S_','_S_'], C:'cobblestone', S:'stick' },
  stone_sword:         { bench: true, pattern: ['_C_','_C_','_S_'], C:'cobblestone', S:'stick' },
  stone_axe:           { bench: true, pattern: ['CC_','CS_','_S_'], C:'cobblestone', S:'stick' },
  stone_shovel:        { bench: true, pattern: ['_C_','_S_','_S_'], C:'cobblestone', S:'stick' },
  furnace:             { bench: true, pattern: ['CCC','C_C','CCC'], C:'cobblestone' },
  // ── Ferro ─────────────────────────────────────────────────
  iron_pickaxe:        { bench: true, pattern: ['III','_S_','_S_'], I:'iron_ingot', S:'stick' },
  iron_sword:          { bench: true, pattern: ['_I_','_I_','_S_'], I:'iron_ingot', S:'stick' },
  iron_axe:            { bench: true, pattern: ['II_','IS_','_S_'], I:'iron_ingot', S:'stick' },
  iron_shovel:         { bench: true, pattern: ['_I_','_S_','_S_'], I:'iron_ingot', S:'stick' },
  iron_helmet:         { bench: true, pattern: ['III','I_I','___'], I:'iron_ingot' },
  iron_chestplate:     { bench: true, pattern: ['I_I','III','III'], I:'iron_ingot' },
  iron_leggings:       { bench: true, pattern: ['III','I_I','I_I'], I:'iron_ingot' },
  iron_boots:          { bench: true, pattern: ['___','I_I','I_I'], I:'iron_ingot' },
  iron_door:           { bench: true, pattern: ['II_','II_','II_'], I:'iron_ingot' },
  bucket:              { bench: true, pattern: ['I_I','_I_','___'], I:'iron_ingot' },
  flint_and_steel:     { bench: true, pattern: ['I__','_F_','___'], I:'iron_ingot', F:'flint' },
  shears:              { bench: true, pattern: ['_I_','I__','___'], I:'iron_ingot' },
  // ── Diamante ──────────────────────────────────────────────
  diamond_pickaxe:     { bench: true, pattern: ['DDD','_S_','_S_'], D:'diamond', S:'stick' },
  diamond_sword:       { bench: true, pattern: ['_D_','_D_','_S_'], D:'diamond', S:'stick' },
  diamond_axe:         { bench: true, pattern: ['DD_','DS_','_S_'], D:'diamond', S:'stick' },
  diamond_helmet:      { bench: true, pattern: ['DDD','D_D','___'], D:'diamond' },
  diamond_chestplate:  { bench: true, pattern: ['D_D','DDD','DDD'], D:'diamond' },
  diamond_leggings:    { bench: true, pattern: ['DDD','D_D','D_D'], D:'diamond' },
  diamond_boots:       { bench: true, pattern: ['___','D_D','D_D'], D:'diamond' },
  // ── Especiais ─────────────────────────────────────────────
  torch:               { bench: false, pattern: null, note: 'coal+stick → 4 torches' },
  blaze_powder:        { bench: false, note: 'blaze_rod → 2 blaze_powder' },
  ender_eye:           { bench: false, note: 'ender_pearl+blaze_powder → 1 ender_eye' },
  bow:                 { bench: true, pattern: ['_S_','S_I','_S_'], S:'stick', I:'string' },
  arrow:               { bench: true, note: 'flint+stick+feather → 4 arrows' },
  bread:               { bench: true, note: '3x wheat → 1 bread' },
};

class CraftingManager {
  constructor(bot) {
    this.bot = bot;
  }

  // Tenta craftar usando a API do mineflayer
  async craft(itemName, qty = 1) {
    const mcData  = require('minecraft-data')(this.bot.version);
    const item    = mcData.itemsByName[itemName];
    if (!item) { log.craft(`Item desconhecido: ${itemName}`); return false; }

    const recipes = this.bot.recipesFor(item.id);
    if (!recipes || !recipes.length) {
      log.craft(`Sem receita para: ${itemName}`);
      return false;
    }

    // Tentar sem bancada primeiro
    let recipe = recipes.find(r => !r.requiresTable);
    if (!recipe) recipe = recipes[0]; // precisa de bancada

    const table = recipe.requiresTable ? this._findCraftingTable() : null;
    if (recipe.requiresTable && !table) {
      log.craft(`Bancada necessária para ${itemName} — colocando bancada...`);
      const placed = await this._placeCraftingTable();
      if (!placed) return false;
    }

    try {
      await this.bot.craft(recipe, qty, recipe.requiresTable ? this._findCraftingTable() : null);
      log.craft(`Craftado: ${qty}x ${itemName}`);
      return true;
    } catch (e) {
      log.craft(`Erro ao craftar ${itemName}: ${e.message}`);
      return false;
    }
  }

  _findCraftingTable() {
    return this.bot.findBlock({
      matching: this.bot.registry.blocksByName.crafting_table.id,
      maxDistance: 6,
    });
  }

  async _placeCraftingTable() {
    const inv = this.bot.inventory.items().find(i => i.name === 'crafting_table');
    if (!inv) {
      log.craft('Sem crafting_table no inventário — tentando craftar uma');
      await this.craft('crafting_table');
    }
    const tableItem = this.bot.inventory.items().find(i => i.name === 'crafting_table');
    if (!tableItem) return false;

    try {
      const pos  = this.bot.entity.position.floored();
      const ref  = this.bot.blockAt(pos.offset(1, -1, 0));
      if (!ref) return false;
      await this.bot.equip(tableItem, 'hand');
      await this.bot.placeBlock(ref, new (require('vec3'))(0, 1, 0));
      log.craft('Bancada colocada');
      return true;
    } catch (e) {
      log.craft('Erro ao colocar bancada: ' + e.message);
      return false;
    }
  }

  // ─── Craftar planks de qualquer madeira ───────────────────────
  async craftPlanks() {
    const logs = ['oak_log','birch_log','spruce_log','jungle_log','acacia_log','dark_oak_log',
                  'mangrove_log','cherry_log'];
    for (const l of logs) {
      const count = this.bot.inventory.items().filter(i => i.name === l).reduce((s,i)=>s+i.count,0);
      if (count > 0) {
        await this.craft(l.replace('_log','_planks'), Math.floor(count / 1));
        return true;
      }
    }
    return false;
  }

  // ─── Craftar stick ────────────────────────────────────────────
  async craftSticks() {
    const planks = this.bot.inventory.items()
      .filter(i => i.name.includes('planks'))
      .reduce((s, i) => s + i.count, 0);
    if (planks >= 2) {
      await this.craft('stick', Math.floor(planks / 2));
      return true;
    }
    return false;
  }

  // ─── Receitário de necessidade ────────────────────────────────
  async ensureHave(itemName, qty = 1) {
    const have = this.bot.inventory.items()
      .filter(i => i.name === itemName)
      .reduce((s, i) => s + i.count, 0);
    if (have >= qty) return true;
    const need = qty - have;
    return await this.craft(itemName, need);
  }

  // ─── Blaze Powder ─────────────────────────────────────────────
  async craftBlazePowder() {
    return await this.craft('blaze_powder');
  }

  // ─── Eyes of Ender ────────────────────────────────────────────
  async craftEyesOfEnder() {
    return await this.craft('ender_eye');
  }
}

module.exports = CraftingManager;
